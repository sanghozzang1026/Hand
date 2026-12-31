// SUNSET VICE — HUD, minimap, title, character viewer chrome, drawer menu & settings panels
import { WORLD, MISSION_DEFS, PAINTS, PRICES, QUALITY_PRESETS, CAST, VEHICLE_LIST, VEHICLE_DEFS } from './config.js';

const $ = (id) => document.getElementById(id);
const fmtMoney = (v) => '$' + Math.round(v).toLocaleString('en-US');

export function createUI(handlers) {
  const el = {
    loading: $('loading'), loadFill: $('load-fill'), loadText: $('load-text'),
    title: $('title'), hud: $('hud'), viewer: $('viewer-ui'),
    minimap: $('minimap'), bigmap: $('bigmap'), loc: $('hud-loc'),
    stars: $('stars'), cash: $('cash'),
    objective: $('objective'), objName: $('obj-name'), objVal: $('obj-val'),
    prompt: $('prompt'), promptText: $('prompt-text'),
    toasts: $('toast-stack'),
    speedo: $('speedo'), spArc: $('sp-arc'), spNum: $('sp-num'), spCar: $('sp-car'), nitroFill: $('nitro-fill'),
    drawer: $('drawer'), drawerTabs: $('drawer-tabs'), drawerBackdrop: $('drawer-backdrop'), drawerClose: $('drawer-close'),
    paintSwatches: $('paint-swatches'), garageCash: $('garage-cash'), garageCurrent: $('garage-current'),
    btnSummon: $('btn-summon'), garageNote: $('garage-note'),
    missionAbort: $('mission-abort'),
    tInteractFoot: $('t-interact-foot'),
    qualitySeg: $('quality-seg'),
    setMute: $('set-mute'), setBgm: $('set-bgm'), setCamera: $('set-camera'), setLandscape: $('set-landscape'), setFullscreen: $('set-fullscreen'),
    viewerSpin: $('viewer-spin'), viewerClose: $('viewer-close'),
    castToasts: $('cast-toasts'), castGrid: $('cast-grid'), vehPick: $('veh-pick'),
  };
  // ---- 8-vehicle picker (garage summon)
  if (el.vehPick) {
    el.vehPick.innerHTML = VEHICLE_LIST.map((t) => {
      const d = VEHICLE_DEFS[t];
      const hex = '#' + d.defaultColor.toString(16).padStart(6, '0');
      return `<button type="button" class="veh-chip" data-veh="${t}"><i style="background:${hex}"></i><span>${d.name}<small>${d.kr}</small></span></button>`;
    }).join('');
    el.vehPick.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-veh]');
      if (b && handlers.onPickVehicle) { if (handlers.onUiSound) handlers.onUiSound(); handlers.onPickVehicle(b.dataset.veh); }
    });
  }
  // ---- VANTA cast tab (poster + 7 character cards)
  if (el.castGrid) {
    el.castGrid.innerHTML = CAST.map((c) =>
      `<div class="cast-card" style="--accent:${c.color}">` +
      `<div class="cc-img"><img src="${c.img}" alt="${c.name}" loading="lazy"></div>` +
      `<div class="cc-body"><span class="cc-role">${c.role}</span><b class="cc-name">${c.name}</b>` +
      `<q class="cc-quote">“${c.quote}”</q><small class="cc-trig">${c.trigger}</small></div></div>`
    ).join('');
  }
  const castToastFn = (person, { side = 'left', duration = 3200 } = {}) => {
    if (!el.castToasts || !person) return;
    const root = el.castToasts;
    [...root.querySelectorAll('.cast-toast')].forEach((n) => { if (n.dataset.cid === person.id && n.dataset.side === side) n.remove(); });
    const card = document.createElement('div');
    card.className = 'cast-toast ' + side; card.dataset.cid = person.id; card.dataset.side = side;
    card.style.setProperty('--accent', person.color);
    card.innerHTML = `<div class="ct-portrait"><img src="${person.img}" alt="${person.name}"></div>` +
      `<div class="ct-body"><div class="ct-top"><span class="ct-role">${person.role}</span><b class="ct-name">${person.name}</b></div>` +
      `<div class="ct-quote">“${person.quote}”</div></div>`;
    root.appendChild(card);
    while (root.children.length > 3) root.removeChild(root.firstChild);
    requestAnimationFrame(() => card.classList.add('show'));
    setTimeout(() => { card.classList.add('out'); setTimeout(() => card.remove(), 430); }, duration);
  };
  const state = {
    isTouch: matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || new URLSearchParams(location.search).has('touch'),
    drawerOpen: false, activeTab: 'missions', lastCash: null, lastWanted: 0, promptKey: '', missionActive: null,
    viewerSpin: false, viewerView: 'threequarter', forceLandscape: false, quality: 'high', muted: false, bgmOn: true, cameraLabel: 'CHASE',
    paintIndex: 0, pickVehicle: 'supercar',
  };
  document.body.classList.toggle('touch', state.isTouch);
  window.addEventListener('touchstart', () => { if (!document.body.classList.contains('touch')) { state.isTouch = true; document.body.classList.add('touch'); } }, { passive: true, once: true });

  // ---------------- loading / screens
  const api = {};
  api.castToast = castToastFn;
  api.setCharacterUI = (id) => {
    document.querySelectorAll('#title-char-pick button[data-char], #drawer-char-pick button[data-char]').forEach((b) => b.classList.toggle('active', b.dataset.char === id));
  };
  api.setViewerCharacter = (meta) => {
    const vt = $('viewer-title');
    if (vt && meta) vt.innerHTML = `${meta.viewerLabel} <small>${meta.viewerDesc}</small>`;
  };
  api.setLoading = (p, text) => {
    if (el.loadFill) el.loadFill.style.width = Math.round(Math.max(8, Math.min(100, p)) * 1 + '%');
    if (text && el.loadText) el.loadText.textContent = text;
  };
  api.hideLoading = () => el.loading && el.loading.classList.add('hidden');
  api.showTitle = () => { el.title && el.title.classList.remove('hidden'); el.hud && el.hud.classList.add('hidden'); el.viewer && el.viewer.classList.add('hidden'); };
  api.hideTitle = () => el.title && el.title.classList.add('hidden');
  api.showHUD = () => { el.hud && el.hud.classList.remove('hidden'); };
  api.hideHUD = () => { el.hud && el.hud.classList.add('hidden'); };
  api.showViewer = () => { el.viewer && el.viewer.classList.remove('hidden'); el.title && el.title.classList.add('hidden'); el.hud && el.hud.classList.add('hidden'); };
  api.hideViewer = () => { el.viewer && el.viewer.classList.add('hidden'); };

  // ---------------- HUD
  api.setWanted = (n, evading = false) => {
    n = Math.max(0, Math.min(5, n | 0));
    if (el.stars) {
      [...el.stars.children].forEach((s, i) => s.classList.toggle('on', i < n));
      el.stars.classList.toggle('evading', evading && n > 0);
    }
    state.lastWanted = n;
  };
  api.setCash = (v, bump = true) => {
    if (el.cash) el.cash.textContent = fmtMoney(v);
    if (el.garageCash) el.garageCash.textContent = fmtMoney(v);
    if (state.lastCash !== null && state.lastCash !== v && bump && el.cash) {
      el.cash.classList.remove('bump'); void el.cash.offsetWidth; el.cash.classList.add('bump');
    }
    state.lastCash = v;
  };
  api.setMode = (onFoot) => {
    if (!el.hud) return;
    el.hud.classList.toggle('on-foot', !!onFoot);
    el.hud.classList.toggle('driving', !onFoot);
    if (el.speedo) el.speedo.classList.toggle('hidden', !!onFoot);
  };
  api.setSpeed = ({ kmh = 0, frac = 0, nitro = 1, carName = '', boosting = false }) => {
    if (!el.speedo) return;
    const C = 314.16;
    const f = Math.max(0, Math.min(1, frac));
    if (el.spArc) el.spArc.style.strokeDashoffset = String(C * (1 - f * 0.82));
    if (el.spNum) el.spNum.textContent = String(Math.round(Math.abs(kmh)));
    if (el.spCar) el.spCar.textContent = carName || '';
    if (el.nitroFill) el.nitroFill.style.width = Math.round(Math.max(0, Math.min(1, nitro)) * 100) + '%';
    el.speedo.classList.toggle('boost', !!boosting);
  };
  api.setPrompt = (text, touchLabel = null) => {
    if (!el.prompt || !el.promptText) return;
    const key = (text || '') + '|' + (touchLabel || '');
    if (key === state.promptKey) return;
    state.promptKey = key;
    if (!text) {
      el.prompt.classList.add('hidden');
      if (el.tInteractFoot) el.tInteractFoot.classList.add('hidden');
      return;
    }
    el.prompt.classList.remove('hidden');
    el.promptText.textContent = text;
    if (el.tInteractFoot) {
      el.tInteractFoot.classList.remove('hidden');
      el.tInteractFoot.textContent = touchLabel || text.split(' · ')[0];
    }
  };
  api.setObjective = (name, val = '', warn = false) => {
    if (!el.objective) return;
    el.objective.classList.remove('hidden');
    el.objective.classList.toggle('warn', !!warn);
    if (el.objName) el.objName.textContent = name;
    if (el.objVal) el.objVal.textContent = val;
  };
  api.hideObjective = () => el.objective && el.objective.classList.add('hidden');
  api.toast = (msg, type = '', ms = 3000) => {
    if (!el.toasts) return;
    const d = document.createElement('div');
    d.className = 'toast ' + type;
    d.textContent = msg;
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 4) el.toasts.removeChild(el.toasts.firstChild);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, ms);
  };

  // ---------------- drawer
  function setTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('#drawer-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.drawer-body .tab').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + tab));
    if (tab === 'map') api.drawBigMap();
    if (tab === 'garage' && handlers.onGarageTab) handlers.onGarageTab();
    if (handlers.onTabChange) handlers.onTabChange(tab);
  }
  api.openDrawer = (tab) => {
    if (!el.drawer) return;
    state.drawerOpen = true;
    el.drawer.classList.remove('hidden');
    if (tab) setTab(tab);
    api.refreshGarage();
    if (handlers.onDrawerChange) handlers.onDrawerChange(true);
  };
  api.closeDrawer = () => {
    if (!el.drawer) return;
    state.drawerOpen = false;
    el.drawer.classList.add('hidden');
    if (handlers.onDrawerChange) handlers.onDrawerChange(false);
  };
  api.toggleDrawer = (tab) => { if (state.drawerOpen) api.closeDrawer(); else api.openDrawer(tab); };
  api.isDrawerOpen = () => state.drawerOpen;

  // ---------------- garage
  function buildSwatches() {
    if (!el.paintSwatches) return;
    el.paintSwatches.innerHTML = '';
    PAINTS.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'swatch'; b.dataset.i = String(i);
      b.innerHTML = `<i style="background:${p.hex}"></i><span>${p.name}<small>도색 $${PRICES.paint}</small></span>`;
      b.addEventListener('click', () => { if (handlers.onPaint) handlers.onPaint(i); });
      el.paintSwatches.appendChild(b);
    });
  }
  buildSwatches();
  api.setPaintIndex = (i) => { state.paintIndex = i; };
  api.refreshGarage = () => {
    if (el.paintSwatches) {
      [...el.paintSwatches.children].forEach((b, i) => b.classList.toggle('selected', i === state.paintIndex));
      if (el.garageCurrent) el.garageCurrent.textContent = PAINTS[state.paintIndex]?.name || '';
    }
    if (el.vehPick) [...el.vehPick.children].forEach((b) => b.classList.toggle('selected', b.dataset.veh === state.pickVehicle));
  };
  api.updateGarage = ({ cash, paintIndex, canSummon, note, pickVehicle }) => {
    if (paintIndex !== undefined) state.paintIndex = paintIndex;
    if (pickVehicle !== undefined) state.pickVehicle = pickVehicle;
    if (el.garageCash) el.garageCash.textContent = fmtMoney(cash);
    if (el.garageCurrent) el.garageCurrent.textContent = PAINTS[state.paintIndex]?.name || '';
    if (el.btnSummon) el.btnSummon.disabled = !canSummon;
    if (note && el.garageNote) el.garageNote.textContent = note;
    api.refreshGarage();
  };

  // ---------------- mission status
  api.setMissionStatus = (id, text, active = false) => {
    const st = $('mc-status-' + id), card = $('mc-' + id);
    if (st) st.textContent = text;
    if (card) card.classList.toggle('active', !!active);
    state.missionActive = active ? id : (state.missionActive === id ? null : state.missionActive);
    const anyActive = ['race', 'survive', 'recover'].some((k) => $('mc-' + k)?.classList.contains('active')) || active;
    if (el.missionAbort) el.missionAbort.classList.toggle('hidden', !anyActive);
  };
  api.setMissionAbortVisible = (on) => { if (el.missionAbort) el.missionAbort.classList.toggle('hidden', !on); };

  // ---------------- settings UI
  api.setQualityUI = (q) => {
    state.quality = q;
    if (el.qualitySeg) [...el.qualitySeg.children].forEach((b) => b.classList.toggle('active', b.dataset.q === q));
  };
  api.setMuteUI = (m) => {
    state.muted = m;
    if (el.setMute) { el.setMute.classList.toggle('on', !m); el.setMute.textContent = m ? 'OFF' : 'ON'; }
    const b = $('btn-mute'); if (b) { b.textContent = m ? '🔇' : '🔊'; b.classList.toggle('active', m); }
  };
  api.setBgmUI = (on) => {
    state.bgmOn = on;
    if (el.setBgm) { el.setBgm.classList.toggle('on', on); el.setBgm.textContent = on ? 'ON' : 'OFF'; }
  };
  api.setCameraLabel = (label) => {
    state.cameraLabel = label;
    if (el.setCamera) el.setCamera.textContent = label;
  };
  api.setLandscape = (on) => {
    state.forceLandscape = !!on;
    ['btn-landscape', 'set-landscape', 'title-landscape'].forEach((id) => {
      const b = $(id); if (b) b.classList.toggle('active', !!on);
    });
    if ($('title-landscape')) $('title-landscape').textContent = on ? '↻ 가로 ON' : '↻ 가로 모드';
  };

  // ---------------- viewer chrome
  api.setViewerView = (view) => {
    state.viewerView = view;
    document.querySelectorAll('.vbtn[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  };
  api.setViewerSpin = (on) => {
    state.viewerSpin = !!on;
    if (el.viewerSpin) el.viewerSpin.classList.toggle('active', !!on);
  };

  // ---------------- listeners
  const on = (id, ev, fn) => { const n = $(id); if (n) n.addEventListener(ev, fn); };
  const bindCharPick = (id) => {
    const box = $(id); if (!box) return;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-char]');
      if (b && handlers.onCharacterSelect) handlers.onCharacterSelect(b.dataset.char);
    });
  };
  bindCharPick('title-char-pick'); bindCharPick('drawer-char-pick');
  on('btn-play', 'click', () => handlers.onPlay && handlers.onPlay());
  on('btn-character', 'click', () => handlers.onCharacter && handlers.onCharacter());
  on('title-landscape', 'click', () => handlers.onLandscape && handlers.onLandscape());
  on('title-fullscreen', 'click', () => handlers.onFullscreen && handlers.onFullscreen());
  on('btn-landscape', 'click', () => handlers.onLandscape && handlers.onLandscape());
  on('btn-fullscreen', 'click', () => handlers.onFullscreen && handlers.onFullscreen());
  on('btn-mute', 'click', () => handlers.onMute && handlers.onMute());
  on('btn-lookup', 'click', () => handlers.onLookUp && handlers.onLookUp());
  on('btn-menu', 'click', () => api.toggleDrawer());
  on('drawer-close', 'click', () => api.closeDrawer());
  on('drawer-backdrop', 'click', () => api.closeDrawer());
  on('mission-abort', 'click', () => handlers.onAbortMission && handlers.onAbortMission());
  on('btn-summon', 'click', () => handlers.onSummon && handlers.onSummon());
  if (el.drawerTabs) el.drawerTabs.addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { if (handlers.onUiSound) handlers.onUiSound(); setTab(b.dataset.tab); } });
  if (el.qualitySeg) el.qualitySeg.addEventListener('click', (e) => { const b = e.target.closest('button[data-q]'); if (b) handlers.onQuality && handlers.onQuality(b.dataset.q); });
  on('set-mute', 'click', () => handlers.onMute && handlers.onMute());
  on('set-bgm', 'click', () => handlers.onBgm && handlers.onBgm());
  on('set-camera', 'click', () => handlers.onCamera && handlers.onCamera());
  on('set-lookup', 'click', () => handlers.onLookUp && handlers.onLookUp());
  on('set-landscape', 'click', () => handlers.onLandscape && handlers.onLandscape());
  on('set-fullscreen', 'click', () => handlers.onFullscreen && handlers.onFullscreen());
  if (el.viewerSpin) el.viewerSpin.addEventListener('click', () => { api.setViewerSpin(!state.viewerSpin); handlers.onViewerSpin && handlers.onViewerSpin(state.viewerSpin); });
  if (el.viewerClose) el.viewerClose.addEventListener('click', () => handlers.onViewerClose && handlers.onViewerClose());
  document.querySelectorAll('.vbtn[data-view]').forEach((b) => b.addEventListener('click', () => { api.setViewerView(b.dataset.view); handlers.onViewerView && handlers.onViewerView(b.dataset.view); }));

  // ---------------- minimap
  const MINI_R = 158;
  function drawMiniMap(info) {
    const cv = el.minimap; if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = 320, C = 160;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, MINI_R, 0, Math.PI * 2); ctx.clip();
    // background
    ctx.fillStyle = '#14102c'; ctx.fillRect(0, 0, W, W);
    const px = info.x, pz = info.z, heading = info.heading || 0;
    const scale = info.scale || 2.05;
    const theta = heading - Math.PI;
    const cth = Math.cos(theta), sth = Math.sin(theta);
    ctx.save();
    ctx.translate(C, C); ctx.rotate(theta); ctx.scale(scale, scale); ctx.translate(-px, -pz);
    const L = info.layout;
    // ocean & beach
    ctx.fillStyle = '#173c66'; ctx.fillRect(-350, -210, 76, 420);
    ctx.fillStyle = '#b27c86'; ctx.fillRect(-276, -200, 64, 400);
    ctx.fillStyle = '#8a5b49'; ctx.fillRect(-212, -180, 20, 360);
    ctx.fillStyle = '#a56f52'; ctx.fillRect(-336, -4.5, 124, 9);
    // city ground (roads)
    ctx.fillStyle = '#221c40'; ctx.fillRect(-192, -162, 384, 324);
    // v2.9.1: eastern districts on the minimap (downtown slab · architecture strip · skyscraper/landmark district)
    if (L.downtown || L.strip || L.sky) {
      ctx.fillStyle = '#221c40';
      ctx.fillRect(192, -144, 142, 288);
      ctx.fillRect(334, -40, 360, 58);
      ctx.fillRect(340, -236, 360, 196);
      if (L.downtown) {
        ctx.fillStyle = '#2f2754';
        for (const b of L.downtown.blocks) ctx.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
        ctx.fillStyle = '#43396f';
        for (const t of L.downtown.towers) ctx.fillRect(t.x - t.hw, t.z - t.hd, t.hw * 2, t.hd * 2);
        ctx.fillStyle = '#2d6a83'; const pk = L.downtown.parking; if (pk) ctx.fillRect(pk.x - pk.hw, pk.z - pk.hd, pk.hw * 2, pk.hd * 2);
      }
      if (L.strip) { ctx.fillStyle = '#43396f'; for (const b of L.strip.buildings) ctx.fillRect(b.x - b.width / 2, b.z - b.depth / 2, b.width, b.depth); }
      if (L.sky) {
        ctx.fillStyle = '#43396f';
        for (const t of L.sky.towers) ctx.fillRect(t.x - t.podiumW / 2, t.z - t.podiumD / 2, t.podiumW, t.podiumD);
        ctx.fillStyle = '#5a4b9c';
        for (const l of (L.sky.landmarks || [])) ctx.fillRect(l.x - l.padW / 2, l.z - l.padD / 2, l.padW, l.padD);
      }
    }
    // blocks + buildings
    ctx.fillStyle = '#2f2754';
    for (const b of L.blocks) ctx.fillRect(b.x0, b.z0, b.size, b.size);
    ctx.fillStyle = '#43396f';
    for (const b of L.buildings) if (!b.isGarage) ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
    ctx.fillStyle = '#2d6a83'; ctx.fillRect(L.garage.x - L.garage.w / 2, L.garage.z - L.garage.d / 2, L.garage.w, L.garage.d);
    // minor lane hints
    ctx.strokeStyle = 'rgba(255, 205, 120, 0.20)'; ctx.lineWidth = 0.4;
    for (const x of WORLD.XS) { ctx.beginPath(); ctx.moveTo(x, -160); ctx.lineTo(x, 160); ctx.stroke(); }
    for (const z of WORLD.ZS) { ctx.beginPath(); ctx.moveTo(-190, z); ctx.lineTo(190, z); ctx.stroke(); }
    ctx.restore();

    // world -> minimap screen
    const w2s = (wx, wz) => {
      const dx = wx - px, dz = wz - pz;
      return [C + (dx * cth - dz * sth) * scale, C + (dx * sth + dz * cth) * scale];
    };
    const place = (wx, wz, margin = 144) => {
      let [sx, sy] = w2s(wx, wz);
      const dx = sx - C, dy = sy - C, d = Math.hypot(dx, dy);
      const off = d > margin;
      if (off) { sx = C + dx / d * margin; sy = C + dy / d * margin; }
      return { sx, sy, off, d };
    };
    // outer beach bands in screen space? not needed — clip handles
    // AI cars
    if (info.cars) for (const car of info.cars) {
      const p = place(car.x, car.z, 150); if (p.off) continue;
      ctx.fillStyle = car.color || 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(p.sx, p.sy, car.isTarget ? 4.5 : 2.4, 0, Math.PI * 2); ctx.fill();
    }
    // checkpoints
    if (info.checkpoints) for (const cp of info.checkpoints) {
      const p = place(cp.x, cp.z, 148);
      ctx.strokeStyle = cp.active ? '#27f4ff' : 'rgba(39,244,255,0.35)'; ctx.lineWidth = cp.active ? 3 : 2;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, cp.active ? 8 : 5, 0, Math.PI * 2); ctx.stroke();
    }
    // markers
    if (info.markers) for (const m of info.markers) {
      if (m.x == null) continue;
      const p = place(m.x, m.z, 146);
      const r = m.r || 7;
      ctx.save();
      ctx.shadowColor = m.color; ctx.shadowBlur = m.pulse ? 12 : 6;
      ctx.fillStyle = m.color;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (m.label && !p.off) {
        ctx.fillStyle = '#100a24'; ctx.font = '900 9px "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(m.label, p.sx, p.sy + 0.5);
      }
      if (m.outer) { ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.sx, p.sy, r + 4, 0, Math.PI * 2); ctx.stroke(); }
    }
    // police
    if (info.cops) for (const cop of info.cops) {
      const p = place(cop.x, cop.z, 148);
      ctx.fillStyle = cop.flash ? '#ff2d4a' : '#3d7bff';
      ctx.beginPath(); ctx.arc(p.sx, p.sy, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(p.sx, p.sy, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    // player arrow (center, pointing up)
    ctx.save();
    ctx.translate(C, C);
    ctx.shadowColor = '#27f4ff'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 4.5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#27f4ff'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.restore();
    ctx.restore();
    // subtle inner ring
    ctx.strokeStyle = 'rgba(10, 6, 24, 0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(C, C, MINI_R - 1, 0, Math.PI * 2); ctx.stroke();
  }
  api.drawMinimap = drawMiniMap;
  api.setLocation = (text) => { if (el.loc) el.loc.textContent = text; };

  // ---------------- big map (north-up city map in drawer)
  api.drawBigMap = (info = {}) => {
    const cv = el.bigmap; if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const s = 1.12, ox = 320 + 72 * s, oz = H / 2;
    const X = (wx) => ox + wx * s, Y = (wz) => oz + wz * s;
    // background
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b0f3d'); g.addColorStop(1, '#0e0824');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // ocean / sand / boardwalk / pier
    ctx.fillStyle = '#133a63'; ctx.fillRect(X(-352), Y(-200), 78 * s, 400 * s);
    ctx.fillStyle = '#a97580'; ctx.fillRect(X(-276), Y(-192), 64 * s, 384 * s);
    ctx.fillStyle = '#7c5141'; ctx.fillRect(X(-212), Y(-178), 20 * s, 356 * s);
    ctx.fillStyle = '#976651'; ctx.fillRect(X(-336), Y(-4.5), 124 * s, 9 * s);
    // city
    ctx.fillStyle = '#211b3e'; ctx.fillRect(X(-192), Y(-162), 384 * s, 324 * s);
    const L = info.layout;
    if (L) {
      ctx.fillStyle = '#2f2855';
      for (const b of L.blocks) ctx.fillRect(X(b.x0), Y(b.z0), b.size * s, b.size * s);
      ctx.fillStyle = '#473d78';
      for (const b of L.buildings) if (!b.isGarage) ctx.fillRect(X(b.x - b.w / 2), Y(b.z - b.d / 2), b.w * s, b.d * s);
      ctx.fillStyle = '#2f7c9b'; ctx.fillRect(X(L.garage.x - L.garage.w / 2), Y(L.garage.z - L.garage.d / 2), L.garage.w * s, L.garage.d * s);
      // street centerlines
      ctx.strokeStyle = 'rgba(255, 206, 120, 0.22)'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
      for (const x of WORLD.XS) { ctx.beginPath(); ctx.moveTo(X(x), Y(-158)); ctx.lineTo(X(x), Y(158)); ctx.stroke(); }
      for (const z of WORLD.ZS) { ctx.beginPath(); ctx.moveTo(X(-188), Y(z)); ctx.lineTo(X(188), Y(z)); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // labels for ocean / districts
    ctx.save();
    ctx.fillStyle = 'rgba(190,245,255,0.8)'; ctx.font = '700 11px "Arial Black", sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(X(-318), Y(0)); ctx.rotate(-Math.PI / 2); ctx.fillText('ATLANTIC OCEAN', 0, 0); ctx.restore();
    ctx.fillStyle = 'rgba(255,225,240,0.55)'; ctx.font = '700 9px "Arial Black", sans-serif';
    ctx.fillText('SUNSET BEACH', X(-244), Y(176));
    ctx.fillText('OCEAN DRIVE', X(-202), Y(-168));
    ctx.fillText('DOWNTOWN VICE', X(104), Y(-166));
    ctx.fillText('PIER 66', X(-300), Y(-10));
    ctx.restore();
    // markers
    const drawDot = (wx, wz, color, label, r = 10) => {
      const x = X(wx), y = Y(wz);
      ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#0d0820'; ctx.font = '900 11px "Arial Black", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, y + 0.5);
    };
    drawDot(MISSION_DEFS.race.marker.x, MISSION_DEFS.race.marker.z, '#27f4ff', 'R', 11);
    drawDot(MISSION_DEFS.survive.marker.x, MISSION_DEFS.survive.marker.z, '#ff4d9e', 'S', 11);
    drawDot(MISSION_DEFS.recover.marker.x, MISSION_DEFS.recover.marker.z, '#ffd84d', 'V', 11);
    drawDot(WORLD.GARAGE_DROP.x, WORLD.GARAGE_DROP.z, '#5dffb0', 'G', 10);
    // target / player
    if (info.target) drawDot(info.target.x, info.target.z, '#ffe066', 'T', 8);
    if (info.player) {
      const x = X(info.player.x), y = Y(info.player.z);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-(info.player.yaw || 0) + Math.PI);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#27f4ff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // frame
    ctx.strokeStyle = 'rgba(39,244,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  };

  return api;
}
