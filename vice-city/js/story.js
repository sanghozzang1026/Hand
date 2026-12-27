// VANTA v2 — 5-chapter data-driven story system (cutscene dialogue, 6-expression portrait crop, choices, affinity, 3 endings)
import { STORY_CHAPTERS, SPEAKERS, ENDINGS, EXPRESSIONS, EXPRESSION_KR, EXPRESSION_INDEX, AFFINITY_KEYS, AFFINITY_META, STORY_WORLD } from './story_data.js';

export { EXPRESSIONS, EXPRESSION_KR, EXPRESSION_INDEX };

const SAVE_KEY = 'vanta-v2-story';

function defaultStory() {
  return {
    activeChapter: null, phase: 'idle', sceneIndex: 0, responseIndex: 0,
    affinity: { danny: 0, sophia: 0, bradley: 0, victor: 0, ryan: 0 },
    flags: [], completed: [], started: [], choicesLog: [], ending: null, selectedOption: null,
    saveRecovered: false,
  };
}

export function createStorySystem({ hooks, audio }) {
  const S = defaultStory();
  let sceneList = [], responseScenes = [], currentOption = null;
  let modal, els = {};
  let bound = false;

  function chapterByNumber(n) { return STORY_CHAPTERS.find((c) => c.number === Number(n)) || null; }
  function activeChapterDef() { return S.activeChapter ? chapterByNumber(S.activeChapter) : null; }

  function sanitize(raw) {
    const d = defaultStory();
    if (!raw || typeof raw !== 'object') { d.saveRecovered = true; return d; }
    try {
      if (raw.affinity && typeof raw.affinity === 'object') for (const k of AFFINITY_KEYS) if (Number.isFinite(Number(raw.affinity[k]))) d.affinity[k] = Math.max(-100, Math.min(100, Math.round(Number(raw.affinity[k]))));
      if (Array.isArray(raw.flags)) d.flags = [...new Set(raw.flags.filter((x) => typeof x === 'string'))].slice(0, 60);
      if (Array.isArray(raw.completed)) d.completed = [...new Set(raw.completed.map(Number).filter((n) => n >= 1 && n <= 5))];
      if (Array.isArray(raw.started)) d.started = [...new Set(raw.started.map(Number).filter((n) => n >= 1 && n <= 5))];
      if (Array.isArray(raw.choicesLog)) d.choicesLog = raw.choicesLog.filter((x) => x && typeof x === 'object').slice(-30);
      if (raw.ending && ENDINGS[raw.ending]) d.ending = raw.ending;
      if (raw.selectedOption) d.selectedOption = String(raw.selectedOption);
    } catch (e) { d.saveRecovered = true; }
    return d;
  }
  function load() {
    let raw = null, bad = false;
    try { const s = localStorage.getItem(SAVE_KEY); if (s) { try { raw = JSON.parse(s); } catch (e) { bad = true; } } } catch (e) { bad = true; }
    Object.assign(S, sanitize(raw));
    if (bad) S.saveRecovered = true;
  }
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, affinity: S.affinity, flags: S.flags, completed: S.completed, started: S.started, choicesLog: S.choicesLog, ending: S.ending, selectedOption: S.selectedOption }));
    } catch (e) {}
    if (hooks.save) hooks.save('story');
    renderTab();
  }
  function getSaveData() { return { version: 2, affinity: { ...S.affinity }, flags: S.flags.slice(), completed: S.completed.slice(), started: S.started.slice(), choicesLog: S.choicesLog.slice(-30), ending: S.ending, selectedOption: S.selectedOption }; }
  function restoreSaveData(raw) {
    const clean = sanitize(raw);
    Object.assign(S, clean);
    S.activeChapter = null; S.phase = 'idle'; S.sceneIndex = 0; S.responseIndex = 0; S.selectedOption = null;
    sceneList = []; responseScenes = []; currentOption = null;
    renderTab();
  }

  function addAffinity(id, delta) {
    if (!AFFINITY_KEYS.includes(id) || !Number.isFinite(Number(delta))) return S.affinity;
    S.affinity[id] = Math.max(-100, Math.min(100, (S.affinity[id] || 0) + Math.round(Number(delta))));
    save();
    return S.affinity;
  }
  function addFlag(f) { if (f && !S.flags.includes(f)) S.flags.push(f); }
  function conditionMet(cond) {
    if (!cond) return true;
    if (cond.affinity) for (const [k, v] of Object.entries(cond.affinity)) if ((S.affinity[k] || 0) < v) return false;
    if (cond.flags) for (const f of cond.flags) if (!S.flags.includes(f)) return false;
    if (cond.anyAffinity) { let ok = false; for (const [k, v] of Object.entries(cond.anyAffinity)) if ((S.affinity[k] || 0) >= v) ok = true; if (!ok) return false; }
    return true;
  }
  function buildChapterScenes(ch) {
    const list = ch.scenes.slice();
    if (Array.isArray(ch.branches)) for (const br of ch.branches) if (conditionMet(br.condition)) list.push(...br.scenes);
    return list;
  }

  // ---------------- DOM setup
  function bind() {
    if (bound) return;
    modal = document.getElementById('story-modal');
    els = {
      chapter: document.getElementById('sm-chapter'), progress: document.getElementById('sm-progress'),
      portrait: document.getElementById('sm-portrait'), expr: document.getElementById('sm-expr-label'),
      speaker: document.getElementById('sm-speaker'), role: document.getElementById('sm-role'),
      text: document.getElementById('sm-text'), choices: document.getElementById('sm-choices'),
      next: document.getElementById('sm-next'), hint: document.getElementById('sm-hint'), close: document.getElementById('sm-close'),
      backdrop: document.getElementById('sm-backdrop'), tab: document.getElementById('story-tab-root'), card: document.querySelector('.sm-card'),
    };
    if (els.close) els.close.addEventListener('click', close);
    if (els.backdrop) els.backdrop.addEventListener('click', close);
    if (els.next) els.next.addEventListener('click', next);
    if (els.choices) els.choices.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sopt]'); if (!b) return;
      choose(b.dataset.sopt);
    });
    if (els.tab) els.tab.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sact]'); if (!b) return;
      if (audio && audio.uiClick) audio.uiClick();
      const act = b.dataset.sact, n = Number(b.dataset.num);
      if (act === 'start') startChapter(n);
      else if (act === 'resume') resume();
      else if (act === 'resetStory') { resetStory(); }
    });
    window.addEventListener('keydown', (e) => {
      if (!modal || modal.classList.contains('hidden')) return;
      if (e.code === 'Escape') { close(); return; }
      if (e.code === 'KeyN' || e.code === 'Enter' || e.code === 'Space') {
        if (S.phase === 'choice') return;
        e.preventDefault(); next();
      }
    });
    bound = true;
  }
  function openModal() {
    bind();
    if (!modal) return;
    modal.classList.remove('hidden');
    if (hooks.onStoryOpen) hooks.onStoryOpen(true);
  }
  function close() {
    bind();
    if (!modal) return;
    modal.classList.add('hidden');
    if (hooks.onStoryOpen) hooks.onStoryOpen(false);
    if (audio && audio.uiClick) audio.uiClick();
  }
  function isOpen() { return !!(modal && !modal.classList.contains('hidden')); }
  function resume() {
    bind(); const ch = activeChapterDef();
    if (!ch || S.phase === 'idle') return;
    if (!sceneList.length) sceneList = buildChapterScenes(ch);
    openModal(); renderCurrent();
  }

  function startChapter(n) {
    bind();
    const ch = chapterByNumber(n); if (!ch) return { ok: false, reason: 'unknown_chapter' };
    // starting a chapter directly: reset transient chapter progress (keeps affinity/flags/completed)
    S.activeChapter = ch.number; S.phase = 'scene'; S.sceneIndex = 0; S.responseIndex = 0; S.selectedOption = null;
    if (!S.started.includes(ch.number)) S.started.push(ch.number);
    sceneList = buildChapterScenes(ch); responseScenes = []; currentOption = null;
    openModal(); renderCurrent(); save();
    return getSnapshot();
  }

  function speakerInfo(id) {
    if (id === 'narrator' || !SPEAKERS[id]) return null;
    return SPEAKERS[id];
  }
  function renderPortrait(scene) {
    if (!els.portrait) return;
    const sp = speakerInfo(scene.speaker);
    if (!sp) {
      els.portrait.style.backgroundImage = 'linear-gradient(145deg, #1a1038, #0d0820 55%, #2a1244)';
      els.portrait.style.backgroundSize = 'cover'; els.portrait.style.backgroundPosition = 'center';
      els.portrait.classList.add('narrator');
      els.portrait.style.setProperty('--accent', '#b06bff');
      if (els.expr) els.expr.textContent = 'NOVA CITY · STORY';
      if (els.speaker) els.speaker.textContent = 'NARRATOR';
      if (els.role) els.role.textContent = 'NOVA CITY / VANTA';
      return;
    }
    els.portrait.classList.remove('narrator');
    const exprKey = EXPRESSIONS.includes(scene.expr) ? scene.expr : 'neutral';
    const idx = EXPRESSION_INDEX[exprKey];
    const col = idx % 3, row = Math.floor(idx / 3);
    els.portrait.style.backgroundImage = `url(assets/cast_sheets/${sp.slug}-expr.jpg)`;
    els.portrait.style.backgroundSize = '300% 200%';
    els.portrait.style.backgroundPosition = `${col * 50}% ${row * 100}%`;
    els.portrait.style.setProperty('--accent', sp.color);
    els.portrait.dataset.slug = sp.slug; els.portrait.dataset.expr = exprKey; els.portrait.dataset.cell = String(idx);
    if (els.expr) els.expr.textContent = `${sp.name.split(' ').slice(-1)[0].toUpperCase()} · ${EXPRESSION_KR[exprKey]}`;
    if (els.speaker) { els.speaker.textContent = sp.name; els.speaker.style.color = sp.color; }
    if (els.role) els.role.textContent = sp.role;
  }
  function setCardAccent(color) { if (modal) modal.style.setProperty('--accent', color || '#27f4ff'); }

  function renderCurrent() {
    bind();
    const ch = activeChapterDef();
    if (!ch || !modal) return;
    if (S.phase === 'ending') { renderEnding(); return; }
    if (S.phase === 'choice') { renderChoice(); return; }
    const list = S.phase === 'response' ? responseScenes : sceneList;
    const idx = S.phase === 'response' ? S.responseIndex : S.sceneIndex;
    const scene = list[idx];
    if (!scene) { // exhausted → advance phase
      if (S.phase === 'response') finishChapter(); else advanceFromScenes();
      return;
    }
    if (els.chapter) els.chapter.textContent = ch.subtitle;
    if (els.progress) els.progress.textContent = `${idx + 1} / ${list.length}`;
    renderPortrait(scene);
    setCardAccent(speakerInfo(scene.speaker)?.color || '#b06bff');
    if (els.text) els.text.textContent = scene.text;
    if (els.choices) { els.choices.innerHTML = ''; els.choices.classList.add('hidden'); }
    if (els.next) {
      const last = idx === list.length - 1;
      const label = S.phase === 'response' ? (last ? (ch.final && S.ending ? '엔딩 보기 ✦' : '챕터 완료 ✓') : '다음 ▶') : (last ? (ch.choice ? '선택하기 ⚖' : '챕터 완료 ✓') : '다음 ▶');
      els.next.textContent = label; els.next.classList.remove('hidden');
    }
    if (els.hint) els.hint.textContent = '클릭 / Enter · Esc 닫기';
    if (els.card) els.card.classList.toggle('ending-mode', false);
  }
  function renderChoice() {
    const ch = activeChapterDef(); if (!ch || !ch.choice) { finishChapter(); return; }
    if (els.chapter) els.chapter.textContent = ch.subtitle;
    if (els.progress) els.progress.textContent = 'CHOICE';
    // show the last scene portrait as backdrop context
    const lastScene = sceneList[sceneList.length - 1] || { speaker: ch.startNpc, expr: 'neutral' };
    renderPortrait(lastScene);
    setCardAccent('#ffd166');
    if (els.text) els.text.textContent = ch.choice.prompt;
    if (els.speaker) els.speaker.textContent = 'DECISION';
    if (els.role) els.role.textContent = 'CHOICE · 호감도와 결말이 바뀝니다';
    if (els.next) els.next.classList.add('hidden');
    if (els.hint) els.hint.textContent = '선택지를 클릭하세요';
    if (els.choices) {
      els.choices.classList.remove('hidden');
      els.choices.innerHTML = ch.choice.options.map((op) => {
        const aff = Object.entries(op.affinity || {}).map(([k, v]) => `${AFFINITY_META[k]?.name || k} ${v >= 0 ? '+' : ''}${v}`).join(' · ');
        return `<button type="button" class="sm-choice ${op.ending ? 'final' : ''}" data-sopt="${op.id}"><b>${op.text}</b><small>${aff || '호감도 변화 없음'}${op.ending ? ' · 엔딩: ' + ENDINGS[op.ending].title : ''}</small></button>`;
      }).join('');
    }
  }
  function renderEnding() {
    const end = ENDINGS[S.ending]; if (!end) { finishChapter(); return; }
    if (els.chapter) els.chapter.textContent = 'ENDING · VANTA';
    if (els.progress) els.progress.textContent = 'FINALE';
    const npcByEnding = { justice: 'ryan', rule: 'victor', escape: 'sophia' };
    const sp = SPEAKERS[npcByEnding[S.ending] || activeChapterDef()?.startNpc || 'victor'] || SPEAKERS.victor;
    els.portrait.classList.remove('narrator');
    els.portrait.style.backgroundImage = `url(assets/cast_sheets/${sp.slug}-expr.jpg)`;
    els.portrait.style.backgroundSize = '300% 200%';
    els.portrait.style.backgroundPosition = '50% 0%';
    els.portrait.style.setProperty('--accent', end.color);
    if (els.expr) els.expr.textContent = `ENDING · ${end.icon} ${end.title}`;
    if (els.speaker) { els.speaker.textContent = `${end.icon} ${end.title}`; els.speaker.style.color = end.color; }
    if (els.role) els.role.textContent = end.en;
    setCardAccent(end.color);
    const affStr = AFFINITY_KEYS.map((k) => `<span class="sm-aff-chip" style="--ac:${AFFINITY_META[k].color}">${AFFINITY_META[k].name} ${S.affinity[k] >= 0 ? '+' : ''}${S.affinity[k]}</span>`).join('');
    if (els.text) els.text.innerHTML = `${end.summary}<div class="sm-aff-row">${affStr}</div>`;
    if (els.choices) { els.choices.classList.add('hidden'); els.choices.innerHTML = ''; }
    if (els.hint) els.hint.textContent = '엔딩이 저장되었습니다';
    if (els.next) { els.next.textContent = '엔딩 닫기 ✦'; els.next.classList.remove('hidden'); }
    if (els.card) els.card.classList.add('ending-mode');
  }

  function next() {
    bind();
    if (!isOpen()) return getSnapshot();
    if (S.phase === 'ending') { close(); return getSnapshot(); }
    if (S.phase === 'choice') return getSnapshot();
    if (audio && audio.dialogBlip) audio.dialogBlip();
    if (S.phase === 'scene') {
      S.sceneIndex++;
      if (S.sceneIndex >= sceneList.length) advanceFromScenes();
      else renderCurrent();
    } else if (S.phase === 'response') {
      S.responseIndex++;
      if (S.responseIndex >= responseScenes.length) finishChapter();
      else renderCurrent();
    }
    save();
    return getSnapshot();
  }
  function advanceFromScenes() {
    const ch = activeChapterDef();
    if (ch.choice) { S.phase = 'choice'; renderChoice(); }
    else finishChapter();
  }
  function choose(optionId) {
    bind();
    const ch = activeChapterDef(); if (!ch || !ch.choice) return { ok: false, reason: 'no_choice' };
    if (S.phase !== 'choice') return { ok: false, reason: 'not_in_choice' };
    const opt = ch.choice.options.find((o) => o.id === optionId); if (!opt) return { ok: false, reason: 'invalid_option' };
    currentOption = opt; S.selectedOption = opt.id;
    S.choicesLog.push({ chapter: ch.number, chapterId: ch.id, optionId: opt.id, text: opt.text, at: new Date().toISOString() });
    if (opt.affinity) for (const [k, v] of Object.entries(opt.affinity)) addAffinity(k, v);
    if (opt.flags) for (const f of opt.flags) addFlag(f);
    if (opt.ending && ENDINGS[opt.ending]) {
      S.ending = opt.ending; addFlag('ending_' + opt.ending);
    }
    responseScenes = opt.response ? opt.response.slice() : (opt.ending && ENDINGS[opt.ending] ? ENDINGS[opt.ending].scenes.slice() : []);
    S.responseIndex = 0;
    if (responseScenes.length) { S.phase = 'response'; renderCurrent(); }
    else if (opt.ending) { S.phase = 'ending'; renderEnding(); }
    else finishChapter();
    if (hooks.audio && hooks.audio.dialogBlip) hooks.audio.dialogBlip();
    save();
    return { ok: true, chosen: opt.id, affinity: { ...S.affinity }, ending: S.ending, phase: S.phase };
  }
  function finishChapter() {
    const ch = activeChapterDef();
    if (ch) {
      if (!S.completed.includes(ch.number)) S.completed.push(ch.number);
      if (ch.final && S.ending) { S.phase = 'ending'; renderEnding(); save(); return; }
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🎬 ${ch.subtitle} 완료!`, 'gold', 3200);
      if (hooks.audio && hooks.audio.missionSuccess) hooks.audio.missionSuccess();
    }
    S.phase = 'idle'; S.activeChapter = null; S.sceneIndex = 0; S.responseIndex = 0;
    save(); close(); renderTab();
  }
  function applyEnding(endingId, opts = {}) {
    const end = ENDINGS[endingId]; if (!end) return { ok: false, reason: 'unknown_ending' };
    S.ending = endingId; addFlag('ending_' + endingId);
    if (!S.completed.includes(5)) S.completed.push(5);
    if (!S.started.includes(5)) S.started.push(5);
    S.choicesLog.push({ chapter: 5, chapterId: 'CH5', optionId: endingId, text: end.title, at: new Date().toISOString(), fromMission: true });
    save();
    if (opts.open !== false) {
      bind();
      S.activeChapter = 5; S.phase = 'ending'; S.sceneIndex = 0; S.responseIndex = 0;
      sceneList = buildChapterScenes(chapterByNumber(5)); responseScenes = [];
      openModal(); renderEnding();
    }
    return getSnapshot();
  }
  function resetStory() {
    const keep = { saveRecovered: S.saveRecovered };
    Object.assign(S, defaultStory(), keep);
    sceneList = []; responseScenes = []; currentOption = null;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    if (modal) modal.classList.add('hidden');
    renderTab(); if (hooks.save) hooks.save('story');
  }

  function renderTab() {
    bind();
    const root = document.getElementById('story-tab-root'); if (!root) return;
    const cards = STORY_CHAPTERS.map((ch) => {
      const done = S.completed.includes(ch.number), started = S.started.includes(ch.number);
      const active = S.activeChapter === ch.number && S.phase !== 'idle';
      const locked = ch.number > 1 && !done && !started && !S.completed.includes(ch.number - 1) && false; // chapters can be replayed freely
      const status = done ? '완료' : active ? '진행 중' : started ? '시작함' : '시작 가능';
      const btn = active ? `<button type="button" class="sb-btn primary" data-sact="resume">계속하기</button>` : `<button type="button" class="sb-btn ${done ? 'ghost' : 'primary'}" data-sact="start" data-num="${ch.number}">${done ? '다시 보기' : '챕터 시작'}</button>`;
      return `<div class="story-card ${done ? 'done' : ''} ${active ? 'active' : ''}" style="--sc:${SPEAKERS[ch.startNpc]?.color || '#27f4ff'}">
        <div class="sc-top"><span>CH.${ch.number} · ${ch.title}</span><small>${status}</small></div>
        <b>${ch.subtitle}</b>
        <p>${ch.summary}</p>
        <div class="sc-meta"><span>📍 ${ch.location}</span><span>👤 ${SPEAKERS[ch.startNpc]?.name || ch.startNpc}</span></div>
        <div class="sc-foot"><span class="sc-loc">${ch.focus.map((f) => SPEAKERS[f]?.name.split(' ')[0] || f).join(' · ')}</span>${btn}</div>
      </div>`;
    }).join('');
    const affBars = AFFINITY_KEYS.map((k) => {
      const v = S.affinity[k] || 0, pct = Math.min(100, Math.abs(v) * 2.2);
      return `<div class="aff-row" style="--ac:${AFFINITY_META[k].color}"><span>${AFFINITY_META[k].name}</span><div class="aff-bar"><i style="width:${pct}%;background:${v >= 0 ? AFFINITY_META[k].color : '#ff4f7a'}"></i></div><b>${v >= 0 ? '+' : ''}${v}</b></div>`;
    }).join('');
    const endingBadge = S.ending && ENDINGS[S.ending] ? `<div class="story-ending-badge" style="--ec:${ENDINGS[S.ending].color}"><span>${ENDINGS[S.ending].icon}</span><div><small>UNLOCKED ENDING</small><b>${ENDINGS[S.ending].title} · ${ENDINGS[S.ending].en}</b></div></div>` : `<div class="story-ending-badge locked"><span>◇</span><div><small>ENDING 0 / 3</small><b>CH.5 최종 결정에서 엔딩이 결정됩니다</b></div></div>`;
    root.innerHTML = `<div class="story-world"><small>SETTING</small><b>${STORY_WORLD}</b><span>5챕터 · 대화 표정 6종 · 선택지 · 호감도 · 멀티 엔딩 3종</span></div>
      ${endingBadge}
      <h4 style="margin:12px 0 8px">🎬 스토리 챕터 <small>${S.completed.length}/5 완료</small></h4>
      <div class="story-list">${cards}</div>
      <h4 style="margin:14px 0 8px">💞 관계도 / 호감도 <small>Danny · Sophia · Bradley · Victor · Ryan</small></h4>
      <div class="aff-box">${affBars}</div>
      <div class="story-actions"><button type="button" class="sb-btn ghost sm-reset" data-sact="resetStory">스토리 진행 초기화</button></div>`;
  }

  load();
  renderTab();

  function getSnapshot() {
    const ch = activeChapterDef();
    return {
      activeChapter: S.activeChapter, phase: S.phase, sceneIndex: S.sceneIndex, responseIndex: S.responseIndex,
      modalOpen: isOpen(), currentText: els.text ? els.text.textContent : null,
      currentSpeaker: els.speaker ? els.speaker.textContent : null,
      portrait: els.portrait ? { slug: els.portrait.dataset.slug || null, expr: els.portrait.dataset.expr || null, cell: els.portrait.dataset.cell || null, backgroundPosition: els.portrait.style.backgroundPosition, backgroundImage: els.portrait.style.backgroundImage } : null,
      choicePrompt: S.phase === 'choice' ? (ch?.choice?.prompt || null) : null,
      choices: S.phase === 'choice' ? (ch?.choice?.options || []).map((o) => ({ id: o.id, text: o.text, affinity: o.affinity, ending: o.ending || null })) : [],
      affinity: { ...S.affinity }, flags: S.flags.slice(), completed: S.completed.slice(), started: S.started.slice(),
      choicesLog: S.choicesLog.slice(-10), ending: S.ending, endingMeta: S.ending ? ENDINGS[S.ending] : null,
      chapters: STORY_CHAPTERS.map((c) => ({ number: c.number, title: c.title, subtitle: c.subtitle, location: c.location, startNpc: c.startNpc, sceneCount: c.scenes.length, choiceCount: c.choice?.options?.length || 0 })),
      expressions: EXPRESSIONS, expressionKr: EXPRESSION_KR, saveRecovered: S.saveRecovered,
      endings: Object.values(ENDINGS).map((e) => ({ id: e.id, title: e.title, en: e.en, summary: e.summary })),
    };
  }
  function endChapterAutomatically(optionId) {
    // helper: start chapter, advance to choice, choose option (used by QA / debug only)
    const ch = activeChapterDef();
    if (!ch) return null;
    let guard = 0;
    while (S.phase === 'scene' && guard++ < 50) next();
    if (S.phase === 'choice') return choose(optionId);
    return getSnapshot();
  }

  return {
    startChapter, next, choose, close, resume, isOpen, addAffinity, addFlag, applyEnding, resetStory, renderTab, getSaveData, restoreSaveData, getSnapshot,
    endChapterAutomatically,
    get state() { return S; }, get ending() { return S.ending; }, get affinity() { return { ...S.affinity }; },
  };
}
