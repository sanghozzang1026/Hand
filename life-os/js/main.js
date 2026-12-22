// LIFE OS · app shell — router, sidebar, topbar, AI dock, command palette, quick capture
import { store, downloadText } from './store.js';
import { $, $$, esc, icon, toast, openModal, closeTopModal, todayStr, fmtDisplayDate, fmtTime12, uid, debounce, pad, addDays, toDateStr, parseDate } from './util.js';
import { focusTimer, fmtSec, MODES } from './focus-timer.js';
import { searchAll, SEARCH_GROUPS } from './search.js';
import { mountAIChat, aiModeBadgeHTML } from './ai-chat.js';
import { eventOccursOn } from './modules/calendar.js';
import { openCalculatorModal } from './modules/calculator.js';
import { idbGet } from './idb.js';
import * as dashboard from './modules/dashboard.js';
import * as calendar from './modules/calendar.js';
import * as tasks from './modules/tasks.js';
import * as projects from './modules/projects.js';
import * as goals from './modules/goals.js';
import * as habits from './modules/habits.js';
import * as routine from './modules/routine.js';
import * as focus from './modules/focus.js';
import * as time from './modules/time.js';
import * as notes from './modules/notes.js';
import * as library from './modules/library.js';
import * as journal from './modules/journal.js';
import * as canvas from './modules/canvas.js';
import * as finance from './modules/finance.js';
import * as people from './modules/people.js';
import * as places from './modules/places.js';
import * as reminders from './modules/reminders.js';
import * as analytics from './modules/analytics.js';
import * as ai from './modules/ai.js';
import * as search from './modules/search.js';
import * as calculator from './modules/calculator.js';
import * as settings from './modules/settings.js';

window.__lifeToast = toast;

const MODULES = [dashboard, calendar, tasks, projects, goals, habits, routine, focus, time, notes, library, journal, canvas, finance, people, places, reminders, analytics, ai, search, calculator, settings];
const GROUPS = ['개요', '루틴', '지식', '생활', '인사이트', '시스템'];
const modMap = Object.fromEntries(MODULES.map(m => [m.meta.id, m]));
const PILL_ROUTES = ['dashboard', 'calendar', 'tasks', 'notes', 'canvas', 'ai'];
let currentId = 'dashboard';
let pendingIntent = null;
let preserveScroll = false;
let aiDockChat = null;

// ---------- theme ----------
function applyTheme() {
  const pref = store.settings.theme || 'light';
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', dark ? '#0B1020' : '#F5F6F8');
}
const mq = window.matchMedia('(prefers-color-scheme: dark)');
mq.addEventListener('change', () => { if (store.settings.theme === 'system') applyTheme(); });
function setTheme(mode) { store.settings.theme = mode; store.commit('settings'); applyTheme(); renderTopbar(); if (currentId === 'settings') renderCurrent(); }

// ---------- shell skeleton ----------
function buildShell() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <aside class="sidebar" id="sidebar" aria-label="사이드바"></aside>
    <div class="sidebar-backdrop" data-close-sidebar></div>
    <div class="shell">
      <header class="topbar" id="topbar"></header>
      <div class="content-row">
        <main class="view" id="view" tabindex="-1"></main>
        <aside class="ai-dock" id="aiDock" aria-label="AI 비서 패널"></aside>
      </div>
    </div>`;
  document.getElementById('sidebar').addEventListener('click', onSidebarClick);
  document.getElementById('topbar').addEventListener('click', onTopbarClick);
  renderTopbar();
  renderBottomNav();
  renderSidebar();
  updateAIDock();
}

function renderTopbar() {
  const tb = document.getElementById('topbar'); if (!tb) return;
  const p = store.profile;
  tb.innerHTML = `
    <button class="icon-btn" data-act="toggle-sidebar" aria-label="사이드바 열기/닫기">${icon('menu', 20)}</button>
    <div class="pill-nav" role="navigation">
      ${PILL_ROUTES.map(r => `<button data-route="${r}" class="${currentId === r ? 'active' : ''}">${icon(modMap[r].meta.icon, 15)}${esc(modMap[r].meta.short || modMap[r].meta.title)}</button>`).join('')}
    </div>
    <div class="top-actions">
      <button class="search-trigger" data-act="search" aria-label="전체 검색">${icon('search', 16)}<span>검색…</span><kbd>⌘K</kbd></button>
      <button class="icon-btn hide-mobile" data-act="calc" title="계산기" aria-label="계산기 열기">${icon('calculator', 19)}</button>
      <button class="icon-btn hide-mobile" data-act="theme" title="테마 전환 (라이트/다크/시스템)" aria-label="테마 전환">${icon(store.settings.theme === 'dark' ? 'moon' : 'sun', 19)}</button>
      <button class="icon-btn ${store.settings.aiDock ? 'active' : ''}" data-act="ai-dock" title="AI 비서 패널" aria-label="AI 비서 열기">${icon('bot', 19)}</button>
      <button class="btn btn-primary btn-sm hide-mobile" data-act="quick-capture">${icon('plus', 15)} 빠른 추가</button>
      <button class="avatar-btn" data-act="profile" title="설정" aria-label="프로필 및 설정">${p.avatarImg ? `<img src="${esc(p.avatarImg)}" alt="">` : esc(p.avatar || '🧑‍🚀')}</button>
    </div>`;
}

function renderBottomNav() {
  const bn = document.getElementById('bottomNav');
  const items = [['dashboard', '홈', 'home'], ['calendar', '캘린더', 'calendar'], ['tasks', '할 일', 'checkSquare'], ['ai', 'AI', 'bot']];
  bn.innerHTML = `<div class="bn-inner">${items.map(([id, label, ic]) => `<button data-route="${id}" class="${currentId === id ? 'active' : ''}">${icon(ic, 21)}<span>${label}</span></button>`).join('')}<button data-act="more" class="${['notes', 'canvas', 'projects', 'goals', 'habits', 'routine', 'focus', 'time', 'library', 'journal', 'finance', 'people', 'places', 'reminders', 'analytics', 'search', 'calculator', 'settings'].includes(currentId) ? 'active' : ''}">${icon('grid', 21)}<span>더보기</span></button></div>`;
  bn.onclick = e => {
    const r = e.target.closest('[data-route]'); if (r) { navigate('#/' + r.dataset.route); return; }
    if (e.target.closest('[data-act="more"]')) openModulesSheet();
  };
}

function renderSidebar() {
  const sb = document.getElementById('sidebar'); if (!sb) return;
  const d = store.data; const T = todayStr();
  const openTasks = d.tasks.filter(t => !t.deletedAt && t.status !== 'done');
  const overdue = openTasks.filter(t => t.dueDate && t.dueDate < T).length;
  const todayEv = d.events.filter(e => !e.deletedAt && eventOccursOn(e, T)).length;
  const unread = d.notifications.filter(n => !n.read).length;
  const badges = { tasks: openTasks.length ? `${openTasks.length}${overdue ? '!' : ''}` : '', calendar: todayEv ? String(todayEv) : '', reminders: unread ? String(unread) : '' };
  const habitsToday = d.habits.filter(h => !h.deletedAt && (h.frequency?.type === 'daily' || (h.frequency?.days || []).includes(new Date().getDay())));
  const doneSet = new Set(d.habitLogs.filter(l => l.date === T && l.done).map(l => l.habitId));
  let nav = '';
  GROUPS.forEach(g => {
    const mods = MODULES.filter(m => m.meta.group === g);
    if (!mods.length) return;
    nav += `<div class="nav-group"><div class="nav-group-title">${g}</div>${mods.map(m => {
      const b = badges[m.meta.id];
      return `<button class="nav-item ${currentId === m.meta.id ? 'active' : ''}" data-route="${m.meta.id}" title="${esc(m.meta.title)}">${icon(m.meta.icon, 18)}<span class="nav-label">${esc(m.meta.title)}</span>${b ? `<span class="nav-badge ${b.includes('!') || m.meta.id === 'reminders' ? 'hot' : ''}">${b.replace('!', '')}</span>` : ''}</button>`;
    }).join('')}</div>`;
  });
  sb.innerHTML = `
    <div class="sidebar-head">
      <div class="brand"><div class="brand-mark">${icon('sparkles', 18)}</div><div class="brand-text">LIFE OS<small>PERSONAL OS</small></div></div>
    </div>
    <div class="sidebar-scroll">${nav}</div>
    <div class="side-foot">
      <div class="side-card">
        <h5>${icon('repeat', 13)} 오늘의 루틴 · 습관</h5>
        ${habitsToday.length ? habitsToday.slice(0, 4).map(h => `<div class="side-habit ${doneSet.has(h.id) ? 'done' : ''}" data-side-habit="${h.id}" role="button" tabindex="0"><span class="dot">${icon('check', 11)}</span><span class="ellipsis">${esc(h.name)}</span></div>`).join('') : '<div class="small muted">오늘 예정된 습관이 없어요</div>'}
      </div>
      <div class="side-card">
        <h5>${icon('timer', 13)} 포모도로 타이머 <span class="grow"></span><span class="mp-label" data-mini-mode>${MODES[focusTimer.state.mode]?.label || ''}</span></h5>
        <div class="mini-pomo">
          <div class="mp-time" data-mini-time>${fmtSec(focusTimer.state.remaining)}</div>
          <div class="grow"></div>
          <button class="icon-btn" data-mini-pomo="toggle" title="시작/일시정지">${icon(focusTimer.state.running ? 'pause' : 'play', 16)}</button>
          <button class="icon-btn" data-mini-pomo="reset" title="초기화">${icon('reset', 15)}</button>
        </div>
      </div>
    </div>`;
}

function onSidebarClick(e) {
  const nav = e.target.closest('[data-route]'); if (nav) { navigate('#/' + nav.dataset.route); closeMobileSidebar(); return; }
  const hab = e.target.closest('[data-side-habit]');
  if (hab) {
    const id = hab.dataset.sideHabit; const T = todayStr(); const d = store.data;
    const ex = d.habitLogs.find(l => l.habitId === id && l.date === T);
    if (ex) d.habitLogs = d.habitLogs.filter(l => l !== ex); else d.habitLogs.push({ id: uid('hl'), habitId: id, date: T, done: true, createdAt: new Date().toISOString() });
    store.mutate(() => {}, 'habit', null, '');
    toast(ex ? '습관 체크를 해제했어요' : '습관 체크 완료! 💪', 'success');
    return;
  }
  const mp = e.target.closest('[data-mini-pomo]');
  if (mp) { if (mp.dataset.miniPomo === 'toggle') { focusTimer.state.running ? focusTimer.pause() : focusTimer.start(); } else focusTimer.reset(); }
}
function onTopbarClick(e) {
  const r = e.target.closest('[data-route]'); if (r) { navigate('#/' + r.dataset.route); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'toggle-sidebar') {
    if (window.innerWidth <= 960) document.getElementById('app').classList.toggle('sidebar-open');
    else { store.settings.sidebarCollapsed = !store.settings.sidebarCollapsed; document.getElementById('app').classList.toggle('collapsed', store.settings.sidebarCollapsed); store.commit('settings'); }
  }
  if (act === 'search') openCommandPalette();
  if (act === 'calc') openCalculatorModal();
  if (act === 'theme') { const order = ['light', 'dark', 'system']; setTheme(order[(order.indexOf(store.settings.theme) + 1) % 3]); }
  if (act === 'ai-dock') { store.settings.aiDock = !store.settings.aiDock; store.commit('settings'); updateAIDock(); renderTopbar(); }
  if (act === 'quick-capture') openQuickCaptureModal();
  if (act === 'profile') navigate('#/settings');
}
function closeMobileSidebar() { document.getElementById('app').classList.remove('sidebar-open'); }
document.addEventListener('click', e => { if (e.target.closest('[data-close-sidebar]')) closeMobileSidebar(); });

// ---------- AI dock ----------
function updateAIDock() {
  const dock = document.getElementById('aiDock'); if (!dock) return;
  const open = !!store.settings.aiDock;
  const small = window.innerWidth <= 1100;
  dock.classList.toggle('open', open);
  let bd = document.getElementById('dockBackdrop');
  if (open && small) {
    if (!bd) { bd = document.createElement('div'); bd.id = 'dockBackdrop'; bd.className = 'dock-backdrop'; bd.onclick = () => { store.settings.aiDock = false; store.commit('settings'); updateAIDock(); renderTopbar(); }; document.body.appendChild(bd); }
  } else if (bd) bd.remove();
  if (open && !aiDockChat) {
    dock.innerHTML = `<div class="ai-dock-head"><div class="bot-orb">${icon('bot', 18)}</div><div class="grow"><b style="font-size:14px">AI 비서</b><div class="small muted" data-dock-mode>${esc(aiModeLabelText())}</div></div><button class="icon-btn" data-act="close-dock" aria-label="닫기">${icon('x', 17)}</button></div><div class="ai-dock-body" id="aiDockBody"></div>`;
    dock.querySelector('[data-act="close-dock"]').onclick = () => { store.settings.aiDock = false; store.commit('settings'); updateAIDock(); renderTopbar(); };
    aiDockChat = mountAIChat(dock.querySelector('#aiDockBody'), { compact: true, onNavigate: (h, i) => navigate(h, i) });
  }
  const dm = dock.querySelector('[data-dock-mode]'); if (dm) dm.textContent = aiModeLabelText();
}
function aiModeLabelText() { return /연결됨/.test(aiModeBadgeHTML()) ? '사용자 AI API 연결됨' : '로컬 데이터 + 위키 지식 모드'; }
window.addEventListener('resize', () => { updateAIDock(); });

// ---------- navigation / render ----------
export function navigate(hash, intent) {
  pendingIntent = intent || null;
  if (location.hash === hash) { renderCurrent(false); }
  else { preserveScroll = false; location.hash = hash; }
}
function parseHash() { const m = (location.hash || '').match(/^#\/([\w-]+)/); return m && modMap[m[1]] ? m[1] : 'dashboard'; }

const ctx = {
  navigate,
  takeIntent() { const i = pendingIntent; pendingIntent = null; return i; },
  refresh() { renderCurrent(true); },
  openAI() { if (!store.settings.aiDock) { store.settings.aiDock = true; store.commit('settings'); } updateAIDock(); renderTopbar(); if (aiDockChat) aiDockChat.focus(); },
  openCalc(tab) { openCalculatorModal(tab); },
  openQuickCapture(type) { openQuickCaptureModal(type || 'task'); },
  openSearch(q) { openCommandPalette(q || ''); },
  toast
};

function renderCurrent(fromStore = false) {
  const view = document.getElementById('view'); if (!view) return;
  const mod = modMap[currentId] || dashboard;
  const sy = window.scrollY;
  view.className = 'view' + (mod.meta.wide ? ' view-wide' : '');
  try {
    view.innerHTML = '';
    mod.render(view, ctx);
  } catch (err) {
    console.error('LIFE OS render error in', currentId, err);
    view.innerHTML = `<div class="empty card"><div class="empty-ic">${icon('x', 22)}</div><h4>화면을 그리는 중 문제가 생겼어요</h4><p>${esc(err.message || String(err))}</p><div class="row"><button class="btn btn-primary" onclick="location.reload()">새로고침</button></div></div>`;
  }
  updateTopbarActive();
  if (fromStore) window.scrollTo(0, sy);
}
function updateTopbarActive() {
  $$('#topbar .pill-nav [data-route]').forEach(b => b.classList.toggle('active', b.dataset.route === currentId));
  $$('#bottomNav [data-route]').forEach(b => b.classList.toggle('active', b.dataset.route === currentId));
  $$('#sidebar .nav-item[data-route]').forEach(b => b.classList.toggle('active', b.dataset.route === currentId));
}

function onRouteChange() {
  const id = parseHash();
  const changed = id !== currentId;
  currentId = id;
  closeMobileSidebar();
  renderSidebar();
  renderTopbar();
  renderBottomNav();
  renderCurrent(false);
  if (changed) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', onRouteChange);
window.addEventListener('popstate', onRouteChange);

// store subscription → keep UI live
store.subscribe(reason => {
  applyTheme();
  renderSidebar();
  updateTopbarActive();
  const modeEl = document.querySelector('#topbar [data-act="theme"]'); if (modeEl) modeEl.innerHTML = icon(store.settings.theme === 'dark' ? 'moon' : 'sun', 19);
  if ((reason || '').startsWith('no-render')) return;
  if (!document.querySelector('.modal-overlay')) renderCurrent(true);
  else renderCurrent(true);
});

// focus timer subscription → sidebar mini timer
focusTimer.subscribe(st => {
  const t = document.querySelector('[data-mini-time]'); if (t) t.textContent = fmtSec(st.remaining);
  const m = document.querySelector('[data-mini-mode]'); if (m) m.textContent = MODES[st.mode]?.label || '';
  const btn = document.querySelector('[data-mini-pomo="toggle"]'); if (btn) btn.innerHTML = icon(st.running ? 'pause' : 'play', 16);
});

// keyboard shortcuts
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); openCommandPalette(); return; }
  if (e.key === 'Escape') {
    if (document.getElementById('cmdOverlay')) { closeCommandPalette(); return; }
    if (closeTopModal()) return;
    if (document.getElementById('app').classList.contains('sidebar-open')) closeMobileSidebar();
  }
});

// ---------- Modules sheet (mobile) ----------
function openModulesSheet() {
  openModal({
    title: '모든 모듈', size: 'sm',
    body: GROUPS.map(g => `<div class="mb-12"><div class="field-label mb-8">${g}</div><div class="grid" style="grid-template-columns: repeat(3, 1fr); gap: 8px">${MODULES.filter(m => m.meta.group === g).map(m => `<button class="quick-btn" data-sheet-route="${m.meta.id}" style="align-items:center;text-align:center">${icon(m.meta.icon, 20)}<span>${esc(m.meta.title)}</span></button>`).join('')}</div></div>`).join(''),
    onMount(el, close) { el.querySelectorAll('[data-sheet-route]').forEach(b => b.onclick = () => { close(); navigate('#/' + b.dataset.sheetRoute); }); }
  });
}

// ---------- Quick Capture ----------
function openQuickCaptureModal(defaultType = 'task') {
  let type = defaultType;
  const m = openModal({
    title: '빠른 추가', size: 'md',
    body: `<div class="segmented mb-16" data-qc-tabs style="width:100%;display:flex"><button data-qc-type="task" class="${type === 'task' ? 'active' : ''}" style="flex:1">할 일</button><button data-qc-type="event" class="${type === 'event' ? 'active' : ''}" style="flex:1">일정</button><button data-qc-type="note" class="${type === 'note' ? 'active' : ''}" style="flex:1">메모</button><button data-qc-type="expense" class="${type === 'expense' ? 'active' : ''}" style="flex:1">지출</button></div><div data-qc-form></div>`,
    onMount(el) {
      const form = el.querySelector('[data-qc-form]');
      function renderForm() {
        const T = todayStr();
        if (type === 'task') form.innerHTML = `<div class="col gap-12"><div class="field"><label>할 일 제목</label><input class="input" data-qc-title placeholder="예: 수학 오답 노트 정리" autofocus></div><div class="form-grid"><div class="field"><label>마감일</label><input class="input" type="date" data-qc-due value="${T}"></div><div class="field"><label>우선순위</label><select class="select" data-qc-pri><option value="low">낮음</option><option value="medium" selected>보통</option><option value="high">높음</option><option value="urgent">긴급</option></select></div></div><button class="btn btn-primary btn-lg" data-qc-save>${icon('plus', 16)} 할 일 추가</button></div>`;
        if (type === 'event') form.innerHTML = `<div class="col gap-12"><div class="field"><label>일정 제목</label><input class="input" data-qc-title placeholder="예: 지구과학 팀 회의" autofocus></div><div class="form-grid"><div class="field"><label>날짜</label><input class="input" type="date" data-qc-date value="${T}"></div><div class="field"><label>장소</label><input class="input" data-qc-loc placeholder="선택"></div><div class="field"><label>시작</label><input class="input" type="time" data-qc-start value="15:00"></div><div class="field"><label>종료</label><input class="input" type="time" data-qc-end value="16:00"></div></div><button class="btn btn-primary btn-lg" data-qc-save>${icon('plus', 16)} 일정 추가</button></div>`;
        if (type === 'note') form.innerHTML = `<div class="col gap-12"><div class="field"><label>메모 제목</label><input class="input" data-qc-title placeholder="빠른 메모" autofocus></div><div class="field"><label>내용</label><textarea class="textarea" data-qc-text placeholder="적고 싶은 내용을 바로…"></textarea></div><button class="btn btn-primary btn-lg" data-qc-save>${icon('plus', 16)} 메모 저장</button></div>`;
        if (type === 'expense') form.innerHTML = `<div class="col gap-12"><div class="form-grid"><div class="field"><label>금액 (원)</label><input class="input" type="number" min="0" data-qc-amount placeholder="5500" autofocus></div><div class="field"><label>카테고리</label><select class="select" data-qc-cat>${['식비', '교통', '학용품', '취미', '기타'].map(c => `<option>${c}</option>`).join('')}</select></div><div class="field full"><label>메모</label><input class="input" data-qc-memo placeholder="예: 떡볶이"></div></div><button class="btn btn-primary btn-lg" data-qc-save>${icon('plus', 16)} 지출 기록</button></div>`;
        const first = form.querySelector('[data-qc-title], [data-qc-amount]'); if (first) setTimeout(() => first.focus(), 30);
      }
      renderForm();
      el.addEventListener('click', e => {
        const t = e.target.closest('[data-qc-type]'); if (t) { type = t.dataset.qcType; el.querySelectorAll('[data-qc-type]').forEach(b => b.classList.toggle('active', b.dataset.qcType === type)); renderForm(); return; }
        if (!e.target.closest('[data-qc-save]')) return;
        const now = new Date().toISOString(); const d = store.data;
        const title = form.querySelector('[data-qc-title]')?.value.trim();
        if (type === 'task') {
          if (!title) return toast('제목을 입력해 주세요', 'warning');
          d.tasks.unshift({ id: uid('tsk_'), title, notes: '', priority: form.querySelector('[data-qc-pri]').value, status: 'todo', dueDate: form.querySelector('[data-qc-due]').value || null, startDate: null, category: '일반', tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null, createdAt: now, updatedAt: now });
          store.mutate(() => {}, 'task', `빠른 추가로 할 일 등록: ${title}`, 'dashboard'); toast('할 일을 추가했어요', 'success'); m.close();
        } else if (type === 'event') {
          if (!title) return toast('제목을 입력해 주세요', 'warning');
          const date = form.querySelector('[data-qc-date]').value || todayStr(); const s = form.querySelector('[data-qc-start]').value || '09:00'; const e2 = form.querySelector('[data-qc-end]').value || '10:00';
          d.events.unshift({ id: uid('evt_'), title, start: `${date}T${s}`, end: `${date}T${e2 >= s ? e2 : s}`, allDay: false, color: '#2563EB', category: '일반', location: form.querySelector('[data-qc-loc]').value.trim(), description: '', recurrence: 'none', linkedTaskId: null, linkedProjectId: null, reminderMinutes: 10, createdAt: now, updatedAt: now });
          store.mutate(() => {}, 'event', `빠른 추가로 일정 등록: ${title}`, 'dashboard'); toast('일정을 추가했어요', 'success'); m.close();
        } else if (type === 'note') {
          const text = form.querySelector('[data-qc-text]').value.trim(); const nt = title || text.slice(0, 30) || '빠른 메모';
          let folder = d.folders.find(f => f.kind === 'note' && f.name === '빠른 메모' && !f.deletedAt); if (!folder) { folder = { id: uid('fld_'), name: '빠른 메모', parentId: null, kind: 'note', createdAt: now }; d.folders.push(folder); }
          d.notes.unshift({ id: uid('nte_'), title: nt, folderId: folder.id, tags: [], favorite: false, pinned: false, blocks: [{ id: uid('bl'), type: 'p', text: text || title || '', checked: false }], linkedEventId: null, linkedProjectId: null, linkedGoalId: null, attachments: [], snapshots: [], createdAt: now, updatedAt: now });
          store.mutate(() => {}, 'note', `빠른 메모: ${nt}`, 'dashboard'); toast('메모를 저장했어요', 'success'); m.close();
        } else if (type === 'expense') {
          const amt = Number(form.querySelector('[data-qc-amount]').value); if (!amt) return toast('금액을 입력해 주세요', 'warning');
          const memo = form.querySelector('[data-qc-memo]').value.trim() || form.querySelector('[data-qc-cat]').value;
          d.transactions.unshift({ id: uid('txn_'), type: 'expense', category: form.querySelector('[data-qc-cat]').value, amount: amt, date: todayStr(), memo, createdAt: now });
          store.mutate(() => {}, 'transaction', `빠른 추가로 지출 기록: ${memo}`, 'dashboard'); toast('지출을 기록했어요', 'success'); m.close();
        }
      });
      el.querySelector('[data-qc-form]').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); form.querySelector('[data-qc-save]')?.click(); } });
    }
  });
}

// ---------- Command palette (⌘K) ----------
let cmdState = null;
function closeCommandPalette() { const o = document.getElementById('cmdOverlay'); if (o) o.remove(); cmdState = null; }
function openCommandPalette(prefill = '') {
  closeCommandPalette();
  const overlay = document.createElement('div'); overlay.id = 'cmdOverlay'; overlay.className = 'cmd-overlay';
  overlay.innerHTML = `<div class="cmd-palette" role="dialog" aria-modal="true" aria-label="전체 검색">
    <div class="cmd-input-row">${icon('search', 18)}<input data-cmd-input placeholder="일정·할 일·노트·파일·일기·거래·연락처 검색, 또는 모듈 이동…" value="${esc(prefill)}" autocomplete="off"><kbd>ESC</kbd></div>
    <div class="cmd-results" data-cmd-results></div>
    <div class="cmd-foot"><span>↑↓ 이동</span><span>Enter 열기</span><span>⌘K 검색</span></div>
  </div>`;
  document.body.appendChild(overlay);
  const input = overlay.querySelector('[data-cmd-input]'); const resultsEl = overlay.querySelector('[data-cmd-results]');
  const state = { items: [], sel: 0 }; cmdState = state;

  const quickActions = () => [
    { title: '새 할 일 추가', sub: '빠른 추가', type: '액션', icon: 'plus', run: () => { closeCommandPalette(); openQuickCaptureModal('task'); } },
    { title: '새 일정 추가', sub: '빠른 추가', type: '액션', icon: 'calendar', run: () => { closeCommandPalette(); openQuickCaptureModal('event'); } },
    { title: '빠른 메모', sub: '빠른 추가', type: '액션', icon: 'note', run: () => { closeCommandPalette(); openQuickCaptureModal('note'); } },
    { title: '계산기 열기', sub: '일반 · 공학용 · 단위 변환', type: '액션', icon: 'calculator', run: () => { closeCommandPalette(); openCalculatorModal(); } },
    { title: 'AI 비서 열기', sub: '명령·분석·지식 질문', type: '액션', icon: 'bot', run: () => { closeCommandPalette(); navigate('#/ai'); } },
    { title: '테마 전환 (라이트/다크/시스템)', sub: `현재: ${store.settings.theme}`, type: '액션', icon: 'moon', run: () => { const order = ['light', 'dark', 'system']; setTheme(order[(order.indexOf(store.settings.theme) + 1) % 3]); closeCommandPalette(); } },
    ...MODULES.map(m2 => ({ title: m2.meta.title, sub: `${m2.meta.group} 모듈로 이동`, type: '모듈', icon: m2.meta.icon, run: () => { closeCommandPalette(); navigate('#/' + m2.meta.id); } }))
  ];

  function render() {
    const q = input.value.trim();
    let html = ''; const items = [];
    if (!q) {
      const recent = (store.data.searchHistory || []).slice(0, 6);
      if (recent.length) html += `<div class="cmd-section">최근 검색</div><div class="row wrap" style="padding:0 10px 8px">${recent.map(r => `<button class="chip clickable" data-cmd-recent="${esc(r)}">${icon('history', 12)} ${esc(r)}</button>`).join('')}</div>`;
      html += `<div class="cmd-section">빠른 실행</div>`;
      quickActions().forEach(a => { items.push(a); html += `<div class="cmd-item" data-idx="${items.length - 1}"><div class="row-icon">${icon(a.icon, 17)}</div><div class="grow"><div class="ci-title">${esc(a.title)}</div><div class="ci-sub">${esc(a.sub)}</div></div><span class="ci-type">${a.type}</span></div>`; });
    } else {
      const qa = quickActions().filter(a => (a.title + ' ' + a.sub).toLowerCase().includes(q.toLowerCase())).slice(0, 3);
      if (qa.length) { html += `<div class="cmd-section">액션 · 모듈</div>`; qa.forEach(a => { items.push(a); html += `<div class="cmd-item" data-idx="${items.length - 1}"><div class="row-icon">${icon(a.icon, 17)}</div><div class="grow"><div class="ci-title">${esc(a.title)}</div><div class="ci-sub">${esc(a.sub)}</div></div><span class="ci-type">${a.type}</span></div>`; }); }
      const grouped = searchAll(q);
      let total = 0;
      SEARCH_GROUPS.forEach(g => {
        const list = (grouped[g.key] || []).slice(0, 4); if (!list.length) return;
        total += list.length;
        html += `<div class="cmd-section">${g.label} · ${grouped[g.key].length}</div>`;
        list.forEach(it => { const item = { title: it.title, sub: it.sub, type: g.label, icon: g.icon, run: () => { closeCommandPalette(); navigate(it.route, it.intent); } }; items.push(item); html += `<div class="cmd-item" data-idx="${items.length - 1}"><div class="row-icon">${icon(g.icon, 17)}</div><div class="grow"><div class="ci-title ellipsis">${esc(it.title)}</div><div class="ci-sub ellipsis">${esc(it.sub)}</div></div><span class="ci-type">${g.label}</span></div>`; });
      });
      if (!total && !qa.length) html += `<div class="empty"><div class="empty-ic">${icon('search', 20)}</div><h4>"${esc(q)}"에 대한 결과가 없어요</h4><p>전체 검색 페이지에서 다른 키워드로 찾아보거나 AI 비서에게 물어보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-cmd-fullsearch>전체 검색 페이지에서 보기</button></div></div>`;
      html += `<div class="cmd-section">전체 검색 페이지</div><div class="cmd-item" data-cmd-fullsearch><div class="row-icon">${icon('search', 17)}</div><div class="grow"><div class="ci-title">"${esc(q)}" 검색 결과 모두 보기</div><div class="ci-sub">카테고리 필터와 함께 전체 결과 보기</div></div><span class="ci-type">검색</span></div>`;
    }
    state.items = items; state.sel = Math.min(state.sel, Math.max(0, items.length - 1));
    resultsEl.innerHTML = html;
    resultsEl.querySelectorAll('.cmd-item[data-idx]').forEach(el => { el.classList.toggle('sel', +el.dataset.idx === state.sel); });
  }
  function runSel() { const it = state.items[state.sel]; if (it) { const q = input.value.trim(); if (q) { const h = store.data.searchHistory || (store.data.searchHistory = []); const next = [q, ...h.filter(x => x !== q)].slice(0, 8); store.data.searchHistory = next; } it.run(); } }
  function runFullSearch() { const q = input.value.trim(); if (q) { const h = store.data.searchHistory || (store.data.searchHistory = []); store.data.searchHistory = [q, ...h.filter(x => x !== q)].slice(0, 8); } closeCommandPalette(); navigate('#/search', { q }); }
  input.addEventListener('input', () => { state.sel = 0; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); state.sel = Math.min(state.items.length - 1, state.sel + 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); state.sel = Math.max(0, state.sel - 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (state.items.length) runSel(); else runFullSearch(); }
  });
  resultsEl.addEventListener('click', e => {
    const rec = e.target.closest('[data-cmd-recent]'); if (rec) { input.value = rec.dataset.cmdRecent; state.sel = 0; render(); input.focus(); return; }
    const fs = e.target.closest('[data-cmd-fullsearch]'); if (fs) { runFullSearch(); return; }
    const it = e.target.closest('.cmd-item[data-idx]'); if (it) { state.sel = +it.dataset.idx; runSel(); }
  });
  overlay.addEventListener('mousedown', e => { if (e.target === overlay) closeCommandPalette(); });
  render();
  setTimeout(() => { input.focus(); input.select(); }, 20);
}

// ---------- reminder loop (every 30s while the app is open) ----------
function checkReminders() {
  const d = store.data; const now = new Date();
  const nowStr = `${toDateStr(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  let fired = false;
  d.reminders.filter(r => !r.deletedAt && !r.fired && r.datetime && r.datetime <= nowStr).forEach(r => {
    d.notifications.unshift({ id: uid('nt_'), title: '⏰ ' + r.title, body: `${r.datetime.replace('T', ' ')} 예약 알림`, at: now.toISOString(), read: false, module: 'reminders' });
    r.read = false;
    if (r.repeat && r.repeat !== 'none') {
      const base = r.datetime.slice(0, 10); let next = base;
      if (r.repeat === 'daily') next = addDays(base, 1);
      else if (r.repeat === 'weekly') next = addDays(base, 7);
      else if (r.repeat === 'monthly') { const bd = parseDate(base); const nd = new Date(bd.getFullYear(), bd.getMonth() + 1, bd.getDate()); next = toDateStr(nd); }
      r.datetime = next + 'T' + r.datetime.slice(11, 16); r.fired = false;
    } else r.fired = true;
    fired = true;
    toast('⏰ 알림: ' + r.title, 'info', 5000);
    if (store.settings.notify.browser && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('LIFE OS · 알림', { body: r.title }); } catch (e) { /* ignore */ } }
  });
  if (fired) store.commit('reminder');
}
setTimeout(checkReminders, 1500);
setInterval(checkReminders, 30000);

// ---------- boot ----------
function boot() {
  applyTheme();
  document.getElementById('app').classList.toggle('collapsed', !!store.settings.sidebarCollapsed);
  buildShell();
  currentId = parseHash();
  renderSidebar(); renderTopbar(); renderBottomNav();
  renderCurrent(false);
  if (store.settings.aiDock) updateAIDock();
  // keep relative-time simple re-render for dashboard clock widgets
  setInterval(() => { window.dispatchEvent(new Event('lifeos:tick')); }, 30000);
  // PWA service worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
  }
}
boot();
window.LIFEOS = { store, navigate, openCommandPalette, openQuickCaptureModal, openCalculatorModal, focusTimer, idbGet };
