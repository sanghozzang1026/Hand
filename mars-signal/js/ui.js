// DOM UI layer: menu, HUD, crew cards, Mars map, PHASE 01 spec markdown viewer, settings, toasts.
import { CREW, REGIONS, CHAPTERS, REF_BOARD, OBJECTIVES } from './data.js?v=3.1';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------- tiny markdown renderer (headings, tables, lists, code, quotes) ----------------
function inlineMd(s) {
  let t = esc(s);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return t;
}
export function mdToHtml(md) {
  const fences = [];
  md = md.replace(/```([\w-]*)\n([\s\S]*?)```/g, (m, lang, code) => {
    fences.push('<pre><code>' + esc(code.replace(/\s+$/, '')) + '</code></pre>');
    return '\n\u0000F' + (fences.length - 1) + '\u0000\n';
  });
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0, h2n = 0;
  const special = (l) => /^(#{1,4}\s|```|\u0000F|\||\s*[-*]\s|\s*\d+\.\s|>\s?|---+\s*$)/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if ((m = l.match(/^\u0000F(\d+)\u0000\s*$/))) { out.push(fences[+m[1]]); i++; continue; }
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {
      const lvl = m[1].length;
      if (lvl === 2) { h2n++; out.push(`<h2 id="sec-${h2n}">${inlineMd(m[2])}</h2>`); }
      else out.push(`<h${lvl}>${inlineMd(m[2])}</h${lvl}>`);
      i++; continue;
    }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      let html = '<table>';
      let first = true;
      for (const r of rows) {
        if (/^\|[\s:|-]+\|\s*$/.test(r)) continue;
        const cells = r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const tag = first ? 'th' : 'td';
        html += '<tr>' + cells.map(c => `<${tag}>${inlineMd(c)}</${tag}>`).join('') + '</tr>';
        first = false;
      }
      html += '</table>';
      out.push(html); continue;
    }
    if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push('<blockquote><p>' + buf.map(inlineMd).join('<br>') + '</p></blockquote>'); continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
      out.push('<ul>' + items.map(t => `<li>${inlineMd(t)}</li>`).join('') + '</ul>'); continue;
    }
    if (/^\s*\d+\.\s+/.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
      out.push('<ol>' + items.map(t => `<li>${inlineMd(t)}</li>`).join('') + '</ol>'); continue;
    }
    if (l.trim() === '') { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() !== '' && !special(lines[i])) { buf.push(lines[i]); i++; }
    if (buf.length) out.push('<p>' + buf.map(inlineMd).join(' ') + '</p>');
    else { i++; }
  }
  return out.join('\n');
}

const SAVE_KEY = 'mars-save-v1';
const SETTINGS_KEY = 'mars-settings-v1';

export function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; }
}
export function writeSave(obj) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) { /* private mode */ }
}
export function loadSettings() {
  const d = { quality: (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 'mid' : 'high', sens: 1.0, fov: 65, vol: 85, invertY: false };
  try { return Object.assign(d, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { return d; }
}
export function writeSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* noop */ } }

export function initUI(handlers) {
  const api = { handlers, panel: null, specLoaded: false, specHtml: '', selectedCrew: 0, selectedSuit: 'eva', selectedRegion: 0 };
  const h = handlers;

  // ---------- loading ----------
  api.setLoading = (pct, text) => {
    const f = $('load-fill'), t = $('load-text');
    if (f) f.style.width = pct + '%';
    if (t && text) t.textContent = text;
  };
  api.hideLoading = () => { const el = $('loading'); if (el) el.classList.add('hidden'); };

  // ---------- menu / hud toggles ----------
  api.showMenu = (hasSave) => { $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('visor').classList.add('hidden'); $('btn-continue').classList.toggle('hidden', !hasSave); };
  api.hideMenu = () => $('menu').classList.add('hidden');
  api.showHUD = (on) => $('hud').classList.toggle('hidden', !on);
  api.showTouch = (on) => $('touch').classList.toggle('hidden', !on);
  api.showVisor = (on) => $('visor').classList.toggle('hidden', !on);

  // ---------- menu buttons ----------
  $('btn-new').onclick = () => h.onNewGame();
  $('btn-continue').onclick = () => h.onContinue();
  $('btn-crew').onclick = () => api.openPanel('panel-crew');
  $('btn-map').onclick = () => api.openPanel('panel-map');
  $('btn-spec').onclick = () => api.openPanel('panel-spec');
  $('btn-settings').onclick = () => api.openPanel('panel-settings');
  $('btn-p-crew').onclick = () => { api.closePanel(); api.openPanel('panel-crew'); };
  $('btn-p-map').onclick = () => { api.closePanel('panel-pause', true); api.openPanel('panel-map'); };
  $('btn-p-spec').onclick = () => { api.closePanel('panel-pause', true); api.openPanel('panel-spec'); };
  $('btn-p-settings').onclick = () => { api.closePanel('panel-pause', true); api.openPanel('panel-settings'); };
  $('btn-resume').onclick = () => h.onResume();
  $('btn-p-menu').onclick = () => h.onMainMenu();
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => api.closePanel(b.dataset.close); });

  // ---------- hud buttons ----------
  $('btn-audio').onclick = () => h.onSoundToggle();
  $('btn-storm').onclick = () => h.onStormToggle();
  $('btn-view').onclick = () => h.onViewToggle();
  $('btn-pause').onclick = () => h.onPause();
  $('t-jump').onclick = () => h.onTouchJump();
  $('t-drive').onclick = () => h.onInteract();
  if ($('t-cam')) $('t-cam').onclick = () => h.onViewToggle();
  if ($('t-storm')) $('t-storm').onclick = () => h.onStormToggle();
  if ($('t-rotate')) $('t-rotate').onclick = () => h.onFullscreen && h.onFullscreen();
  if ($('btn-full')) $('btn-full').onclick = () => h.onFullscreen && h.onFullscreen();
  if ($('btn-fullscreen2')) $('btn-fullscreen2').onclick = () => h.onFullscreen && h.onFullscreen();
  // RUN button: hold to sprint (pointer capture so it releases reliably)
  {
    const runBtn = $('t-run');
    let runOn = false;
    const setRun = (on) => { if (runOn === on) return; runOn = on; runBtn.classList.toggle('active', on); h.onTouchRun && h.onTouchRun(on); };
    runBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); try { runBtn.setPointerCapture(e.pointerId); } catch (err) { /* noop */ } setRun(true); });
    const end = () => setRun(false);
    runBtn.addEventListener('pointerup', end); runBtn.addEventListener('pointercancel', end);
    runBtn.addEventListener('lostpointercapture', end);
    window.addEventListener('blur', end);
  }
  $('banner-continue').onclick = () => { $('banner').classList.add('hidden'); h.onBannerContinue && h.onBannerContinue(); };
  $('banner-spec').onclick = () => { $('banner').classList.add('hidden'); api.openPanel('panel-spec'); };

  api.setAudioLabel = (on) => { const b = $('btn-audio'); b.textContent = on ? '🔊' : '🔇'; b.title = on ? 'Sound ON' : 'Sound OFF'; b.classList.toggle('active', !on); };
  api.setStormLabel = (on) => { $('btn-storm').classList.toggle('active', on); $('hud-storm').classList.toggle('hidden', !on); };
  api.setViewLabel = (mode) => { const b = $('btn-view'); b.title = mode === 'first' ? 'View: 1st person' : 'View: 3rd person'; b.classList.toggle('active', mode === 'first'); };
  api.setLandscapeLabel = (on) => { const b = $('btn-full'); if (b) { b.classList.toggle('active', !!on); b.title = on ? 'Landscape mode ON — tap for portrait' : 'Landscape / Fullscreen'; } };

  api.toast = (msg, type = '') => {
    const stack = $('toast-stack');
    const d = document.createElement('div');
    d.className = 'toast ' + type;
    d.innerHTML = msg;
    stack.appendChild(d);
    while (stack.children.length > 4) stack.removeChild(stack.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 4300);
  };

  // ---------- panels ----------
  api.openPanel = (id) => {
    document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
    $('banner').classList.add('hidden');
    $(id).classList.remove('hidden');
    api.panel = id;
    if (id === 'panel-crew') { api.renderCrew(); h.onCrewPanelOpen && h.onCrewPanelOpen(); }
    if (id === 'panel-spec') api.loadSpec();
    if (id === 'panel-settings') api.renderSettings();
    h.onPanelChange && h.onPanelChange(id);
  };
  api.closePanel = (id, silent) => {
    const target = id || api.panel;
    if (!target) return;
    $(target).classList.add('hidden');
    if (target === api.panel) api.panel = null;
    if (!silent) h.onPanelClose && h.onPanelClose(target);
  };
  api.isPanelOpen = () => !!api.panel;

  // ---------- CREW / SUITS ----------
  api.renderCrew = () => {
    const list = $('crew-list');
    if (!list.dataset.built) {
      list.innerHTML = CREW.map((c, idx) => `
        <button class="ccard" data-idx="${idx}" style="--ac:${c.accent}">
          <img src="${c.face}" alt="${c.name}">
          <div><div class="cc-tag">${c.tag} · ${c.role}</div><div class="cc-name">${c.name}</div><div class="cc-role">${c.roleKo} · ${c.ref}</div></div>
        </button>`).join('');
      list.dataset.built = '1';
      list.querySelectorAll('.ccard').forEach(b => { b.onclick = () => { api.selectCrew(+b.dataset.idx); h.onSelectCrew(+b.dataset.idx); }; });
    }
    api.selectCrew(api.selectedCrew, true);
  };
  api.selectCrew = (idx, fromPanel) => {
    api.selectedCrew = idx;
    const c = CREW[idx];
    const list = $('crew-list');
    if (list.dataset.built) list.querySelectorAll('.ccard').forEach((b, i) => b.classList.toggle('active', i === idx));
    const SUIT_LABEL = { eva: 'EVA ARMORED · SMOKE VISOR + HUD', hab: 'HAB UNDERSUIT · OBSIDIAN VISOR', apollo: 'APOLLO CLASSIC · GOLD MIRROR' };
    const pv = $('crew-face-preview');
    if (pv && pv.tagName === 'IMG') { pv.src = c.face; pv.alt = `${c.name} 레퍼런스 포트레이트`; }
    $('crew-quote').textContent = `> ${c.ref} · PORTRAIT REF · ${SUIT_LABEL[api.selectedSuit] || ''}`;
    $('crew-name').textContent = c.name;
    $('crew-role').textContent = `${c.tag} · ${c.role} / ${c.roleKo}`;
    $('crew-role').style.color = c.accent;
    $('crew-desc').textContent = c.desc;
    $('crew-traits').innerHTML = c.traits.map(t => `<li style="--ac:${c.accent}">${t}</li>`).join('') + `<li style="--ac:${c.accent}">임무: ${c.duty}</li>`;
    const detail = document.querySelector('.crew-detail'); if (detail) detail.style.setProperty('--ac', c.accent);
    if (!fromPanel) api.renderCrew();
  };
  api.setSuit = (suit) => {
    api.selectedSuit = suit;
    $('suit-eva').classList.toggle('active', suit === 'eva');
    $('suit-hab').classList.toggle('active', suit === 'hab');
    const ap = $('suit-apollo'); if (ap) ap.classList.toggle('active', suit === 'apollo');
    if (api.selectedCrew != null) api.selectCrew(api.selectedCrew, true);
  };
  $('suit-eva').onclick = () => { api.setSuit('eva'); h.onSelectSuit('eva'); };
  $('suit-hab').onclick = () => { api.setSuit('hab'); h.onSelectSuit('hab'); };
  if ($('suit-apollo')) $('suit-apollo').onclick = () => { api.setSuit('apollo'); h.onSelectSuit('apollo'); };
  if ($('btn-viewer-zoom')) $('btn-viewer-zoom').onclick = () => { h.onViewerZoom && h.onViewerZoom(); };
  api.setViewerZoom = (face) => { const b = $('btn-viewer-zoom'); if (b) { b.classList.toggle('active', !!face); b.textContent = face ? '◉ FULL BODY' : '◉ HELMET ZOOM'; } };
  $('btn-deploy').onclick = () => h.onDeploy(api.selectedCrew, api.selectedSuit);

  // ---------- MARS MAP ----------
  api.buildMap = () => {
    const pins = $('map-pins'), rl = $('region-list');
    pins.innerHTML = REGIONS.map((r, i) => `<button class="pin" data-i="${i}" style="left:${r.x}%;top:${r.y}%;--c:${r.color}"><span class="dot"></span>${r.name}</button>`).join('');
    rl.innerHTML = REGIONS.map((r, i) => `<button class="rbtn" data-i="${i}" style="--c:${r.color}">${r.name}<small>${r.en}</small></button>`).join('');
    [...pins.children, ...rl.children].forEach(b => { b.onclick = () => api.selectRegion(+b.dataset.i); });
    api.selectRegion(0);
  };
  api.selectRegion = (i) => {
    api.selectedRegion = i;
    const r = REGIONS[i];
    $('map-pins').querySelectorAll('.pin').forEach((b, k) => b.classList.toggle('active', k === i));
    $('region-list').querySelectorAll('.rbtn').forEach((b, k) => b.classList.toggle('active', k === i));
    $('region-detail').style.setProperty('--c', r.color);
    $('region-detail').innerHTML = `
      <div class="r-en">REGION 0${i + 1} · ${r.en}</div>
      <h3>${r.name}</h3>
      <div class="r-meta"><span>▲ ${r.elev}</span><span>${r.biome}</span></div>
      <div><b style="color:#ffe2c4">주요 콘텐츠</b> · ${r.content}</div>
      <p><span class="tag-fact">FACT</span>${r.fact}</p>
      <p><span class="tag-fiction">FICTION</span>${r.fiction}</p>`;
  };

  // ---------- PHASE 01 SPEC ----------
  api.buildRefBoard = () => {
    if ($('ref-board').dataset.built) return;
    $('ref-board').innerHTML = REF_BOARD.map(r => `
      <a class="ref-card ${r.n >= 7 ? 'tall' : ''}" href="${r.img}" target="_blank" rel="noopener">
        <img src="${r.img}" alt="${r.title}" loading="lazy">
        <div class="ref-info"><div class="ref-tag">REF ${String(r.n).padStart(2, '0')} · ${r.tag}</div><div class="ref-title">${r.title}</div><div class="ref-note">${r.note}</div></div>
      </a>`).join('');
    $('ref-board').dataset.built = '1';
  };
  api.loadSpec = async () => {
    api.buildRefBoard();
    if (api.specLoaded) return;
    const content = $('spec-content');
    try {
      const res = await fetch('docs/PHASE-01-SPEC.md', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const md = await res.text();
      content.innerHTML = mdToHtml(md);
      api.specLoaded = true;
      // build nav from h2 headings
      const nav = $('spec-nav');
      const hs = [...content.querySelectorAll('h2')];
      nav.innerHTML = hs.map((el, i) => `<button class="snav ${i === 0 ? 'active' : ''}" data-id="${el.id}">${el.textContent.replace(/^\d+\.\s*/, '').split('—')[0].trim()}</button>`).join('');
      nav.querySelectorAll('.snav').forEach(b => {
        b.onclick = () => {
          nav.querySelectorAll('.snav').forEach(x => x.classList.remove('active'));
          b.classList.add('active');
          const t = document.getElementById(b.dataset.id);
          if (t) content.scrollTo({ top: t.offsetTop - 8, behavior: 'smooth' });
        };
      });
    } catch (e) {
      content.innerHTML = `<p>설계서를 불러오지 못했습니다: ${esc(String(e.message || e))}. <a href="docs/PHASE-01-SPEC.md" target="_blank">RAW MARKDOWN 열기</a></p>`;
    }
  };
  document.querySelectorAll('.stab').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('.stab').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const isDoc = b.dataset.tab === 'doc';
      $('spec-content').classList.toggle('hidden', !isDoc);
      $('ref-board').classList.toggle('hidden', isDoc);
      $('spec-nav').style.visibility = isDoc ? 'visible' : 'hidden';
    };
  });

  // ---------- SETTINGS ----------
  api.renderSettings = () => {
    const s = loadSettings();
    $('set-quality').value = s.quality;
    $('set-sens').value = s.sens; $('set-sens-val').textContent = (+s.sens).toFixed(1) + '×';
    $('set-fov').value = s.fov; $('set-fov-val').textContent = s.fov + '°';
    $('set-vol').value = s.vol; $('set-vol-val').textContent = s.vol + '%';
    $('set-inverty').checked = !!s.invertY;
  };
  const updSetting = (key, val, reload) => {
    const s = loadSettings(); s[key] = val; writeSettings(s);
    h.onSettingsChange && h.onSettingsChange(s, key);
    if (reload && h.onQualityReload) api.toast('그래픽 품질은 새로고침 후 적용됩니다.', 'warn');
  };
  $('set-quality').onchange = (e) => updSetting('quality', e.target.value, false);
  $('set-sens').oninput = (e) => { $('set-sens-val').textContent = (+e.target.value).toFixed(1) + '×'; updSetting('sens', +e.target.value); };
  $('set-fov').oninput = (e) => { $('set-fov-val').textContent = e.target.value + '°'; updSetting('fov', +e.target.value); };
  $('set-vol').oninput = (e) => { $('set-vol-val').textContent = e.target.value + '%'; updSetting('vol', +e.target.value); };
  $('set-inverty').onchange = (e) => updSetting('invertY', e.target.checked);
  $('btn-fullscreen').onclick = () => h.onFullscreen && h.onFullscreen();
  $('btn-reset').onclick = () => { if (h.onResetSave) h.onResetSave(); api.toast('저장된 진행도를 초기화했습니다.', 'warn'); };

  // ---------- HUD dynamic builds ----------
  // compass: 3 copies × 24 ticks (15°)
  (() => {
    const dirs = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let html = '';
    for (let c = 0; c < 3; c++) {
      for (let d = 0; d < 360; d += 15) {
        const lbl = dirs[d] || String(d);
        html += `<span class="${dirs[d] ? 'card' : ''}">${lbl}</span>`;
      }
    }
    $('compass-strip').innerHTML = html;
  })();

  // vitals rows — minimal HUD shows only O₂ / TEMP / PWR (the rest live in the ≡ menu)
  const VITALS = [
    { key: 'o2', label: 'O₂', c: '#38d6e8', fmt: v => v.toFixed(0) + '%', bar: v => v, hud: true },
    { key: 'temp', label: 'TEMP', c: '#f08238', fmt: v => (v > 0 ? '+' : '') + v.toFixed(0) + '°', bar: v => Math.max(0, Math.min(100, (v + 100) / 1.25)), hud: true },
    { key: 'hydration', label: 'HDR', c: '#5fd0ff', fmt: v => v.toFixed(0) + '%', bar: v => v },
    { key: 'food', label: 'FOOD', c: '#9de07a', fmt: v => v.toFixed(0) + '%', bar: v => v },
    { key: 'health', label: 'HP', c: '#ff7d7d', fmt: v => v.toFixed(0) + '%', bar: v => v },
    { key: 'energy', label: 'PWR', c: '#ffd166', fmt: v => v.toFixed(0) + '%', bar: v => v, hud: true }
  ];
  $('vitals').innerHTML = VITALS.filter(v => v.hud).map(v => `<div class="vrow" data-k="${v.key}" style="--c:${v.c}"><span class="label">${v.label}</span><div class="vbar"><div class="vfill"></div></div><b>—</b></div>`).join('');
  const vitalEls = {};
  $('vitals').querySelectorAll('.vrow').forEach(r => { vitalEls[r.dataset.k] = { row: r, fill: r.querySelector('.vfill'), val: r.querySelector('b') }; });

  // squad rows
  $('squad').innerHTML = CREW.map(c => `
    <div class="sq" data-crew="${c.id}" style="--ac:${c.accent}">
      <img src="${c.face}" alt="${c.name}">
      <div class="sq-info"><div class="sq-name">${c.name}</div><div class="sq-role">${c.role}</div><div class="sq-bar"><div class="sq-fill"></div></div></div>
    </div>`).join('');
  const squadEls = {};
  $('squad').querySelectorAll('.sq').forEach(s => { squadEls[s.dataset.crew] = { row: s, fill: s.querySelector('.sq-fill') }; });

  // objectives list (in the ≡ menu) + the single one-line objective chip on the HUD
  api.setObjectives = (objState) => {
    $('obj-list').innerHTML = OBJECTIVES.map(o => {
      const cur = objState[o.id] || 0;
      const done = cur >= o.target;
      const prog = o.target > 1 ? ` (${Math.min(cur, o.target)}/${o.target})` : '';
      return `<li class="${done ? 'done' : ''}">${o.label} · ${o.ko}${prog}</li>`;
    }).join('');
    const doneN = OBJECTIVES.filter(o => (objState[o.id] || 0) >= o.target).length;
    $('obj-count').textContent = `${doneN}/${OBJECTIVES.length}`;
    const next = OBJECTIVES.find(o => (objState[o.id] || 0) < o.target);
    const chip = $('hud-objchip'), txt = $('hud-objtext');
    if (chip && txt) {
      if (next) {
        const cur = Math.min(objState[next.id] || 0, next.target);
        const short = { samples: '샘플', beacon: '비컨', lander: '착륙선' }[next.id] || next.ko;
        txt.textContent = `${short} ${cur}/${next.target}`;
        chip.classList.remove('done');
      } else { txt.textContent = 'CHAPTER 1 COMPLETE'; chip.classList.add('done'); }
    }
  };

  // heading strip width cache
  let compassW = 0;
  api._invalidateCompass = () => { compassW = 0; };
  api._updateCompass = (heading) => {
    const strip = $('compass-strip');
    if (!compassW) compassW = strip.parentElement.clientWidth;
    const h = ((heading % 360) + 360) % 360;
    strip.style.transform = `translateX(${(compassW / 2 - 576 - (h / 360) * 576).toFixed(1)}px)`;
    const card = Math.round(h / 45) % 8;
    const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    $('compass-bearing').textContent = `${String(Math.round(h) % 360).padStart(3, '0')}° ${names[card]}`;
  };
  window.addEventListener('resize', () => { compassW = 0; });

  api.updateHUD = (st) => {
    $('hud-sol').textContent = st.solText;
    if ($('hud-solar')) $('hud-solar').textContent = st.solarText;
    if ($('hud-loc')) $('hud-loc').textContent = st.location;
    api._updateCompass(st.heading);
    for (const v of VITALS) {
      const e = vitalEls[v.key]; if (!e) continue;
      const val = st.vitals[v.key];
      e.val.textContent = v.fmt(val);
      e.fill.style.width = Math.max(0, Math.min(100, v.bar(val))) + '%';
      e.row.classList.toggle('warn', (v.key === 'o2' && val < 20) || (v.key === 'health' && val < 35));
    }
    for (const c of CREW) {
      const e = squadEls[c.id]; if (!e) continue;
      const isMe = c.id === st.crewId;
      e.row.classList.toggle('me', isMe);
      const o2 = isMe ? st.vitals.o2 : st.squadO2[c.id];
      e.fill.style.width = Math.max(0, Math.min(100, o2)) + '%';
      e.row.querySelector('.sq-role').textContent = c.role + (isMe ? ' · YOU' : '');
    }
  };

  api.setPrompt = (html) => {
    const el = $('interact-prompt');
    if (!html) { el.classList.add('hidden'); return; }
    el.innerHTML = html; el.classList.remove('hidden');
  };

  api.showBanner = (on) => $('banner').classList.toggle('hidden', !on);

  api.buildMap();
  api.setObjectives({});
  return api;
}
