// LIFE OS · Calendar (Morgen-style: task sidebar + day/week/month/year + conflict detection + recurring events)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, startOfWeek, parseDate, daysBetween, timeToMinutes, minutesToTime, fmtTime12, fmtMDDOW, fmtMD, DOW_KR, fmtTime12 as f12, openModal, confirmDialog } from '../util.js';
import { active, todayTasks, overdueTasks, eventsOn } from '../metrics.js';

export const meta = { id: 'calendar', title: '캘린더', short: '캘린더', icon: 'calendar', group: '개요', wide: true };

const COLORS = ['#2563EB', '#10B981', '#F97316', '#8B5CF6', '#EC4899', '#EF4444', '#14B8A6', '#64748B'];
const CATEGORIES = ['학교', '학원', '공부', '축제', '프로젝트', '건강', '개인', '약속', '기타'];
const HOUR_H = 48;

let view = 'week'; // day | week | month | year
let cursor = todayStr();
let searchQ = '';
let tasksCollapsed = false;
let lastScrollKey = '';

export function eventOccursOn(ev, ds) {
  const sd = ev.start.slice(0, 10);
  if (sd > ds) return false;
  if (sd === ds) return true;
  if (!ev.recurrence || ev.recurrence === 'none') return false;
  const diff = daysBetween(sd, ds);
  if (ev.recurrence === 'daily') return true;
  if (ev.recurrence === 'weekly') return diff % 7 === 0;
  if (ev.recurrence === 'monthly') return parseDate(sd).getDate() === parseDate(ds).getDate();
  return false;
}
function occTimes(ev) {
  const sT = ev.start.slice(11, 16) || '09:00';
  const eT = ev.end && ev.end.length >= 16 ? ev.end.slice(11, 16) : '';
  let s = timeToMinutes(sT), e = eT ? timeToMinutes(eT) : s + 60;
  if (e <= s) e = s + 60;
  return { s, e };
}
function makeOcc(ev, ds) {
  const { s, e } = occTimes(ev);
  return { ...ev, occDate: ds, key: ev.id + '|' + ds, sMin: s, eMin: e };
}
function occurrencesInRange(fromDs, toDs, withSearch = true) {
  const out = [];
  active(store.data.events).forEach(ev => {
    if (withSearch && searchQ) { const q = searchQ.toLowerCase(); if (!(ev.title + ' ' + (ev.description || '') + ' ' + (ev.location || '') + ' ' + (ev.category || '')).toLowerCase().includes(q)) return; }
    for (let d = fromDs; d <= toDs; d = addDays(d, 1)) { if (eventOccursOn(ev, d)) out.push(makeOcc(ev, d)); }
  });
  return out;
}
function layoutDay(occs) {
  const sorted = [...occs].filter(o => !o.allDay).sort((a, b) => a.sMin - b.sMin || b.eMin - a.eMin);
  let cluster = [], clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const cols = [];
    cluster.forEach(o => {
      let placed = false;
      for (let c = 0; c < cols.length; c++) { if (cols[c][cols[c].length - 1].eMin <= o.sMin) { cols[c].push(o); o._col = c; placed = true; break; } }
      if (!placed) { cols.push([o]); o._col = cols.length - 1; }
    });
    cluster.forEach(o => { o._cols = cols.length; o._conflict = cluster.length > 1; });
    cluster = []; clusterEnd = -1;
  };
  sorted.forEach(o => { if (cluster.length && o.sMin >= clusterEnd) flush(); cluster.push(o); clusterEnd = Math.max(clusterEnd, o.eMin); });
  flush();
  return sorted;
}

function rangeForView() {
  if (view === 'day') return { from: cursor, to: cursor };
  if (view === 'week') { const sw = startOfWeek(cursor); return { from: sw, to: addDays(sw, 6) }; }
  if (view === 'month') { const d = parseDate(cursor); const first = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; const sw = startOfWeek(first); return { from: sw, to: addDays(sw, 41), first, last: addDays(sw, 41) }; }
  const y = parseDate(cursor).getFullYear(); return { from: `${y}-01-01`, to: `${y}-12-31` };
}
function titleForView() {
  const d = parseDate(cursor);
  if (view === 'day') return fmtMDDOW(cursor);
  if (view === 'week') { const sw = startOfWeek(cursor), ew = addDays(sw, 6); return `${parseDate(sw).getMonth() + 1}월 ${parseDate(sw).getDate()}일 – ${parseDate(ew).getMonth() + 1}월 ${parseDate(ew).getDate()}일`; }
  if (view === 'month') return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
  return `${d.getFullYear()}년`;
}
function step(dir) {
  const d = parseDate(cursor);
  if (view === 'day') cursor = addDays(cursor, dir);
  else if (view === 'week') cursor = addDays(cursor, 7 * dir);
  else if (view === 'month') { const nd = new Date(d.getFullYear(), d.getMonth() + dir, 1); cursor = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}-01`; }
  else { const nd = new Date(d.getFullYear() + dir, d.getMonth(), 1); cursor = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}-01`; }
}

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent?.day) cursor = intent.day;
  const T = todayStr();
  const { from, to } = rangeForView();
  const occs = occurrencesInRange(from, to);
  const conflictCount = occs.filter(o => o._conflict || false).length;
  // compute conflicts via layout per day
  const byDay = {}; occs.forEach(o => (byDay[o.occDate] = byDay[o.occDate] || []).push(o));
  Object.values(byDay).forEach(list => layoutDay(list));
  const conflicts = Object.values(byDay).flat().filter(o => o._conflict);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('calendar', 24)} 캘린더</h1><div class="page-sub">Morgen 스타일 — 왼쪽 할 일을 보며 주간 타임블록으로 하루를 설계해요</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-cal-new="${cursor}">${icon('plus', 16)} 새 일정</button></div>
    </div>
    <div class="cal-layout">
      <aside class="cal-side">${renderTaskSide(ctx)}</aside>
      <section class="cal-main">
        <div class="cal-toolbar">
          <button class="icon-btn bordered" data-cal-nav="-1" aria-label="이전">${icon('chevronLeft', 17)}</button>
          <button class="btn btn-soft btn-sm" data-cal-today>오늘</button>
          <button class="icon-btn bordered" data-cal-nav="1" aria-label="다음">${icon('chevronRight', 17)}</button>
          <h2>${esc(titleForView())}</h2>
          <div class="grow"></div>
          <div class="row" style="gap:6px"><span class="muted">${icon('search', 15)}</span><input class="input input-sm" data-cal-search placeholder="일정 검색" value="${esc(searchQ)}" style="width:150px"></div>
          <div class="segmented">${[['day', '일'], ['week', '주'], ['month', '월'], ['year', '연']].map(([v, l]) => `<button data-cal-view="${v}" class="${view === v ? 'active' : ''}">${l}</button>`).join('')}</div>
        </div>
        ${conflicts.length ? `<div class="cal-conflict-banner">${icon('bell', 14)} 일정 충돌 ${conflicts.length}건 — ${esc(conflicts.slice(0, 3).map(c => `"${c.title}" (${c.occDate.slice(5)} ${minutesToTime(c.sMin)}–${minutesToTime(c.eMin)})`).join(', '))}${conflicts.length > 3 ? ' 외' : ''}</div>` : ''}
        ${searchQ ? `<div class="small muted mb-12">"${esc(searchQ)}" 검색 결과 ${occs.length}개</div>` : ''}
        ${view === 'week' || view === 'day' ? renderTimeGrid(view === 'day' ? [cursor] : Array.from({ length: 7 }, (_, i) => addDays(from, i)), byDay, occs, T) : view === 'month' ? renderMonth(from, to, byDay, occs, T) : renderYear(cursor, T)}
        ${pastLogHTML(T)}
      </section>
    </div>`;

  bind(root, ctx);

  if (intent?.openEvent) { const ev = store.data.events.find(x => x.id === intent.openEvent); if (ev) openEventModal(ev.id, intent.day || ev.start.slice(0, 10), ctx); }
  else if (intent?.newEvent) { openEventModal(null, intent.newEvent, ctx); }
  if (!searchQ) {
    const sc = root.querySelector('.cal-scroll'); const key = view + '|' + cursor;
    if (sc && view !== 'year' && view !== 'month' && lastScrollKey !== key) { sc.scrollTop = Math.max(0, 7.5 * HOUR_H - 24); lastScrollKey = key; }
  }
}

function renderTaskSide(ctx) {
  const T = todayStr(); const d = store.data;
  const all = active(d.tasks).filter(t => t.status !== 'done');
  const overdue = all.filter(t => t.dueDate && t.dueDate < T).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const today = all.filter(t => t.dueDate === T);
  const upcoming = all.filter(t => t.dueDate && t.dueDate > T && t.dueDate <= addDays(T, 7)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const inbox = all.filter(t => !t.dueDate);
  const sec = (label, list, ic, cls = '') => `<h4>${icon(ic, 13)} ${label} <span class="muted">${list.length}</span></h4>${list.length ? list.slice(0, 8).map(t => `<div class="cal-task ${cls}" data-cal-task="${t.id}"><button class="round-check" data-cal-task-toggle="${t.id}" aria-label="완료">${icon('check', 11)}</button><div class="grow"><div class="ct-title ellipsis" style="font-weight:600">${esc(t.title)}</div><div class="tiny muted">${t.dueDate ? (t.dueDate === T ? '오늘' : fmtMD(t.dueDate)) : '마감 없음'}${t.priority === 'urgent' ? ' · 🔴' : t.priority === 'high' ? ' · 🟠' : ''}</div></div></div>`).join('') : `<div class="cal-side-empty">${label} 할 일이 없어요</div>`}`;
  return `<div class="cal-side-head"><h4 style="padding-top:0"><span>${icon('checkSquare', 13)} 할 일</span><span class="muted">${all.length}</span></h4></div>
    ${sec('기한 지남', overdue, 'inbox', 'overdue')}
    ${sec('오늘', today, 'clipboard')}
    ${sec('다가오는', upcoming, 'calendar')}
    ${sec('받은함', inbox, 'folder')}
    <div class="divider"></div>
    <div class="cal-side-empty">할 일을 체크하면 여기서 바로 완료할 수 있어요. 클릭하면 할 일 상세를 열어요.</div>`;
}

function renderTimeGrid(days, byDay, occs, T) {
  const cols = days.length; const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
  const head = `<div class="cal-week-head" style="--cols:${cols}"><div class="ch"></div>${days.map(ds => { const d = parseDate(ds); const isToday = ds === T; return `<div class="ch ${isToday ? 'today' : ''}">${DOW_KR[d.getDay()]}<b>${d.getDate()}</b></div>`; }).join('')}</div>`;
  const allDay = `<div class="cal-allday" style="--cols:${cols}"><div class="ad-label">종일</div>${days.map(ds => `<div class="ad-cell">${(byDay[ds] || []).filter(o => o.allDay).map(o => `<span class="cal-chip" data-open-event="${o.id}" data-event-day="${ds}" style="background:${esc(o.color || '#2563EB')}">${esc(o.title)}</span>`).join('')}</div>`).join('')}</div>`;
  const hourLabels = `<div class="cal-hours">${Array.from({ length: 24 }, (_, h) => `<div class="cal-hour-label">${h === 0 ? '' : (h < 12 ? `오전 ${h}` : h === 12 ? '오후 12' : `오후 ${h - 12}`)}</div>`).join('')}</div>`;
  const colHtml = days.map(ds => {
    const list = (byDay[ds] || []).filter(o => !o.allDay);
    const isToday = ds === T;
    let inner = '';
    for (let h = 0; h < 24; h++) inner += `<div class="cal-slot" data-slot="${ds}|${h}" title="${h}:00 일정 추가"></div>`;
    list.forEach(o => {
      const top = o.sMin / 60 * HOUR_H; const hgt = Math.max(20, (o.eMin - o.sMin) / 60 * HOUR_H - 2);
      const widthPct = 100 / (o._cols || 1); const leftPct = (o._col || 0) * widthPct;
      const past = ds < T || (ds === T && o.eMin < nowMin);
      inner += `<div class="cal-event ${o._conflict ? 'conflict' : ''} ${past ? 'done-past' : ''}" data-open-event="${o.id}" data-event-day="${ds}" style="top:${top + 1}px;height:${hgt}px;left:calc(${leftPct}% + 3px);width:calc(${widthPct}% - 6px);background:${esc(o.color || '#2563EB')}" title="${esc(o.title)} · ${minutesToTime(o.sMin)}–${minutesToTime(o.eMin)}">
        <b>${esc(o.title)}</b><span>${f12(minutesToTime(o.sMin))}${o.location ? ' · ' + esc(o.location) : ''}</span>${o._conflict ? '<span class="ce-conflict">충돌</span>' : ''}${o.recurrence && o.recurrence !== 'none' ? '<span style="opacity:.8"> ↻</span>' : ''}
      </div>`;
    });
    if (isToday) inner += `<div class="cal-now" style="top:${nowMin / 60 * HOUR_H}px"></div>`;
    return `<div class="cal-col ${isToday ? 'today' : ''}" style="height:${24 * HOUR_H}px">${inner}</div>`;
  }).join('');
  return `${head}${allDay}<div class="cal-scroll"><div class="cal-grid" style="--cols:${cols}">${hourLabels}${colHtml}</div></div>
    <div class="small muted mt-8">빈 시간 칸을 클릭하면 그 시각에 새 일정을 만들 수 있어요. 겹치는 일정은 빨간 테두리 + "충돌" 배지로 표시돼요.</div>`;
}

function renderMonth(from, to, byDay, occs, T) {
  const curM = parseDate(cursor).getMonth();
  let cells = '';
  DOW_KR_FOR_MONTH.forEach(l => cells += `<div class="cm-dow">${l}</div>`);
  for (let i = 0; i < 42; i++) {
    const ds = addDays(from, i); const d = parseDate(ds); const list = (byDay[ds] || []).slice().sort((a, b) => a.sMin - b.sMin);
    const conf = list.filter(o => o._conflict).length;
    const hasConf = list.some(o => o._conflict);
    cells += `<div class="cm-cell ${d.getMonth() !== curM ? 'other' : ''} ${ds === T ? 'today' : ''}" data-cal-day="${ds}">
      <div class="cm-day"><span>${d.getDate()}</span>${hasConf ? `<span class="cm-x" title="일정 충돌">⚠${conf}</span>` : (list.length ? `<span class="muted tiny">${list.length}</span>` : '')}</div>
      ${list.slice(0, 3).map(o => `<span class="cal-chip" data-open-event="${o.id}" data-event-day="${ds}" style="background:${esc(o.color || '#2563EB')};${o._conflict ? 'outline:2px solid #EF4444' : ''}">${esc(o.title)}</span>`).join('')}
      ${list.length > 3 ? `<span class="tiny muted">+${list.length - 3}개 더</span>` : ''}
    </div>`;
  }
  return `<div class="cal-month">${cells}</div><div class="small muted mt-8">날짜를 클릭하면 새 일정을 추가할 수 있어요.</div>`;
}
const DOW_KR_FOR_MONTH = ['월', '화', '수', '목', '금', '토', '일'];

function renderYear(cursorDate, T) {
  const y = parseDate(cursorDate).getFullYear(); const yearFrom = `${y}-01-01`, yearTo = `${y}-12-31`;
  const all = occurrencesInRange(yearFrom, yearTo);
  const dayCount = {}; all.forEach(o => dayCount[o.occDate] = (dayCount[o.occDate] || 0) + 1);
  const curM = parseDate(cursor).getMonth();
  let html = '<div class="cal-year">';
  for (let m = 0; m < 12; m++) {
    const first = `${y}-${String(m + 1).padStart(2, '0')}-01`; const sw = startOfWeek(first); const dim = new Date(y, m + 1, 0).getDate();
    const lead = daysBetween(sw, first);
    let grid = ['월', '화', '수', '목', '금', '토', '일'].map(l => `<span>${l}</span>`).join('');
    for (let i = 0; i < lead; i++) grid += '<i></i>';
    for (let d = 1; d <= dim; d++) { const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; grid += `<i class="${dayCount[ds] ? 'has' : ''} ${ds === T ? 'today' : ''}" title="${ds}${dayCount[ds] ? ' · 일정 ' + dayCount[ds] + '개' : ''}">${d}</i>`; }
    html += `<div class="ym" data-cal-month="${first}" style="${m === curM ? 'border-color:var(--blue)' : ''}"><h5>${m + 1}월 <span class="muted small" style="font-weight:500">${all.filter(o => o.occDate.slice(5, 7) === String(m + 1).padStart(2, '0')).length}개</span></h5><div class="ym-days" style="grid-template-columns:repeat(7,1fr)">${grid}</div></div>`;
  }
  return html + '</div><div class="small muted mt-8">월을 클릭하면 월간 보기로 이동해요. 색칠된 날은 일정이 있는 날이에요.</div>';
}

function pastLogHTML(T) {
  const past = active(store.data.events).filter(e => e.start.slice(0, 10) < T && !(e.recurrence && e.recurrence !== 'none')).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 12);
  return `<details class="mt-16" style="border-top:1px solid var(--border);padding-top:10px"><summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:var(--text-2)">${icon('history', 14)} 지난 일정 기록 (${past.length})</summary><div class="mt-8">${past.length ? past.map(e => `<div class="list-row clickable" data-open-event="${e.id}" data-event-day="${e.start.slice(0, 10)}"><div class="row-icon" style="background:${esc(e.color || '#2563EB')}1f;color:${esc(e.color || '#2563EB')}">${icon('calendar', 15)}</div><div class="grow"><div style="font-size:13px;font-weight:600">${esc(e.title)}</div><div class="small muted">${e.start.slice(0, 10).replace(/-/g, '.')} ${fmtTime12(e.start.slice(11, 16))}${e.location ? ' · ' + esc(e.location) : ''}</div></div><span class="tag">지난 일정</span></div>`).join('') : '<div class="small muted">지난 일정이 없어요</div>'}</div></details>`;
}

function bind(root, ctx) {
  root.onclick = e => {
    const nav = e.target.closest('[data-cal-nav]'); if (nav) { step(+nav.dataset.calNav); ctx.refresh(); return; }
    if (e.target.closest('[data-cal-today]')) { cursor = todayStr(); ctx.refresh(); return; }
    const vb = e.target.closest('[data-cal-view]'); if (vb) { view = vb.dataset.calView; lastScrollKey = ''; ctx.refresh(); return; }
    const nw = e.target.closest('[data-cal-new]'); if (nw) { openEventModal(null, nw.dataset.calNew, ctx); return; }
    const toggle = e.target.closest('[data-cal-task-toggle]');
    if (toggle) { e.stopPropagation(); const t = store.data.tasks.find(x => x.id === toggle.dataset.calTaskToggle); if (t) { t.status = 'done'; t.completedAt = new Date().toISOString(); store.mutate(() => {}, 'task', `할 일 완료: ${t.title}`, 'calendar'); toast('할 일을 완료했어요', 'success'); } return; }
    const ct = e.target.closest('[data-cal-task]'); if (ct) { ctx.navigate('#/tasks', { openTask: ct.dataset.calTask }); return; }
    const oe = e.target.closest('[data-open-event]'); if (oe) { e.stopPropagation(); lastScrollKey = view + '|' + cursor; openEventModal(oe.dataset.openEvent, oe.dataset.eventDay, ctx); return; }
    const slot = e.target.closest('[data-slot]'); if (slot) { const [ds, h] = slot.dataset.slot.split('|'); openEventModal(null, ds, ctx, +h); return; }
    const cell = e.target.closest('[data-cal-day]'); if (cell) { openEventModal(null, cell.dataset.calDay, ctx); return; }
    const ym = e.target.closest('[data-cal-month]'); if (ym) { cursor = ym.dataset.calMonth; view = 'month'; ctx.refresh(); return; }
  };
  const search = root.querySelector('[data-cal-search]');
  if (search) {
    let timer = null;
    search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { searchQ = search.value.trim(); const pos = search.selectionStart; ctx.refresh(); const s2 = document.querySelector('[data-cal-search]'); if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }, 300); });
  }
}

export function openEventModal(eventId, dateStr, ctx, hour = null) {
  const d = store.data; const existing = eventId ? d.events.find(e => e.id === eventId) : null;
  const now = new Date(); const defaultHour = hour != null ? hour : Math.min(23, Math.max(8, now.getHours() + 1));
  const ev = existing || { id: null, title: '', start: `${dateStr || todayStr()}T${String(defaultHour).padStart(2, '0')}:00`, end: `${dateStr || todayStr()}T${String(Math.min(23, defaultHour + 1)).padStart(2, '0')}:00`, allDay: false, color: '#2563EB', category: '개인', location: '', description: '', recurrence: 'none', linkedTaskId: null, linkedProjectId: null, reminderMinutes: 10 };
  const dateV = ev.start.slice(0, 10), sV = ev.start.slice(11, 16) || '09:00', eV = ev.end && ev.end.length >= 16 ? ev.end.slice(11, 16) : minutesToTime(timeToMinutes(sV) + 60);
  const tasks = active(d.tasks); const projs = active(d.projects);
  const m = openModal({
    title: existing ? '일정 상세 · 수정' : '새 일정', size: 'lg',
    body: `<div class="col gap-12">
      <div class="field"><label>제목 *</label><input class="input" data-ev-title value="${esc(ev.title)}" placeholder="예: 지구과학 팀 회의"></div>
      <div class="form-grid">
        <div class="field"><label>날짜</label><input class="input" type="date" data-ev-date value="${dateV}"></div>
        <div class="field"><label>카테고리</label><select class="select" data-ev-cat>${CATEGORIES.map(c => `<option ${ev.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label>시작 시간</label><input class="input" type="time" data-ev-start value="${sV}"></div>
        <div class="field"><label>종료 시간</label><input class="input" type="time" data-ev-end value="${eV}"></div>
        <div class="field"><label>반복</label><select class="select" data-ev-rec><option value="none" ${ev.recurrence === 'none' ? 'selected' : ''}>반복 없음</option><option value="daily" ${ev.recurrence === 'daily' ? 'selected' : ''}>매일</option><option value="weekly" ${ev.recurrence === 'weekly' ? 'selected' : ''}>매주</option><option value="monthly" ${ev.recurrence === 'monthly' ? 'selected' : ''}>매월</option></select></div>
        <div class="field"><label>알림</label><select class="select" data-ev-rem><option value="0">정시</option><option value="10" ${ev.reminderMinutes === 10 ? 'selected' : ''}>10분 전</option><option value="30">30분 전</option><option value="60">1시간 전</option><option value="-1">없음</option></select></div>
        <div class="field full"><label>장소</label><input class="input" data-ev-loc value="${esc(ev.location || '')}" placeholder="예: 1-9반 교실"></div>
        <div class="field full"><label>설명</label><textarea class="textarea" data-ev-desc placeholder="메모, 준비물, 참석자 등">${esc(ev.description || '')}</textarea></div>
        <div class="field"><label>연결된 할 일</label><select class="select" data-ev-task><option value="">없음</option>${tasks.map(t => `<option value="${t.id}" ${ev.linkedTaskId === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></div>
        <div class="field"><label>연결된 프로젝트</label><select class="select" data-ev-proj><option value="">없음</option>${projs.map(p => `<option value="${p.id}" ${ev.linkedProjectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      </div>
      <div class="row between wrap"><label class="checkbox-row"><input type="checkbox" data-ev-allday ${ev.allDay ? 'checked' : ''}> 종일 일정</label>
        <div class="row"><span class="field-label">색상</span><div class="color-swatches" data-ev-colors>${COLORS.map(c => `<button type="button" class="swatch ${ (ev.color || '#2563EB') === c ? 'active' : ''}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div></div>
      <div data-ev-conflict></div>
      ${existing && existing.recurrence !== 'none' ? `<div class="small muted">↻ 반복 일정이에요 — 수정하면 반복 시리즈 전체에 적용돼요.</div>` : ''}
      <div class="row between" style="margin-top:4px">
        ${existing ? `<button class="btn btn-danger btn-sm" data-ev-delete>${icon('trash', 14)} 삭제</button>` : '<span></span>'}
        <div class="row"><button class="btn btn-ghost" data-ev-cancel>취소</button><button class="btn btn-primary" data-ev-save>${icon('check', 15)} ${existing ? '수정 저장' : '일정 추가'}</button></div>
      </div>
    </div>`,
    onMount(el, close) {
      let color = ev.color || '#2563EB';
      const q = s => el.querySelector(s);
      el.querySelectorAll('.swatch').forEach(b => b.onclick = () => { color = b.dataset.color; el.querySelectorAll('.swatch').forEach(x => x.classList.toggle('active', x === b)); });
      const checkConflict = () => {
        const ds = q('[data-ev-date]').value; const s = q('[data-ev-start]').value, e2 = q('[data-ev-end]').value;
        if (!ds || !s) { q('[data-ev-conflict]').innerHTML = ''; return; }
        if (q('[data-ev-allday]').checked || e2 <= s) { q('[data-ev-conflict]').innerHTML = ''; return; }
        const sM = timeToMinutes(s), eM = timeToMinutes(e2);
        const clash = eventsOn(ds).filter(o => o.id !== eventId && !o.allDay && o.start.slice(0, 10) === ds).filter(o => { const os = timeToMinutes(o.start.slice(11, 16)); const oe = Math.max(os + 1, timeToMinutes((o.end || '').slice(11, 16) || minutesToTime(os + 60))); return sM < oe && os < eM; });
        q('[data-ev-conflict]').innerHTML = clash.length ? `<div class="cal-conflict-banner" style="margin:0">${icon('bell', 14)} 겹치는 일정 ${clash.length}개: ${clash.map(c => esc(c.title) + ' (' + c.start.slice(11, 16) + '–' + (c.end || '').slice(11, 16) + ')').join(', ')}</div>` : '';
      };
      ['[data-ev-date]', '[data-ev-start]', '[data-ev-end]', '[data-ev-allday]'].forEach(s => { q(s).addEventListener('input', checkConflict); q(s).addEventListener('change', checkConflict); });
      checkConflict();
      q('[data-ev-cancel]').onclick = close;
      q('[data-ev-save]').onclick = () => {
        const title = q('[data-ev-title]').value.trim(); if (!title) return toast('제목을 입력해 주세요', 'warning');
        const ds = q('[data-ev-date]').value || todayStr();
        const allDay = q('[data-ev-allday]').checked;
        let s = allDay ? '00:00' : (q('[data-ev-start]').value || '09:00'); let e2 = allDay ? '23:59' : (q('[data-ev-end]').value || minutesToTime(timeToMinutes(s) + 60));
        if (e2 < s && !allDay) { toast('종료 시간이 시작 시간보다 빨라서 1시간 뒤로 맞췄어요', 'warning'); e2 = minutesToTime(timeToMinutes(s) + 60); }
        const payload = { title, start: `${ds}T${s}`, end: `${ds}T${e2}`, allDay, color, category: q('[data-ev-cat]').value, location: q('[data-ev-loc]').value.trim(), description: q('[data-ev-desc]').value.trim(), recurrence: q('[data-ev-rec]').value, linkedTaskId: q('[data-ev-task]').value || null, linkedProjectId: q('[data-ev-proj]').value || null, reminderMinutes: +q('[data-ev-rem]').value, updatedAt: new Date().toISOString() };
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'event', `일정 수정: ${title}`, 'calendar'); toast('일정을 수정했어요', 'success'); }
        else { d.events.push({ id: uid('evt_'), createdAt: new Date().toISOString(), ...payload }); store.mutate(() => {}, 'event', `일정 추가: ${title}`, 'calendar'); toast('일정을 추가했어요', 'success'); cursor = ds; }
        close(); ctx.refresh();
      };
      const del = q('[data-ev-delete]');
      if (del) del.onclick = async () => {
        const ok = await confirmDialog('일정을 삭제할까요?', `"${esc(existing.title)}" 일정을 휴지통으로 보내요. 설정의 휴지통 센터에서 복원할 수 있어요.`, { okText: '삭제', danger: true });
        if (ok) { store.softDelete('events', existing.id, existing.title); store.log('calendar', `일정 삭제: ${existing.title}`); store.commit('event'); toast('일정을 휴지통으로 보냈어요', 'success'); close(); ctx.refresh(); }
      };
      setTimeout(() => q('[data-ev-title]').focus(), 30);
    }
  });
}
