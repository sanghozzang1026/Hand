// LIFE OS · Dashboard (widgets, quick capture, knowledge graph, empty states, example data)
import { store, WIDGET_META, DEFAULT_WIDGETS } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, startOfWeek, parseDate, fmtTime12, fmtMDDOW, fmtWon, fmtBytes, relTimeLabel, fmtMD, DOW_KR, openModal, confirmDialog, timeToMinutes } from '../util.js';
import { barChart, sparkline, progressBar, progressRing, peakHoursGrid, PALETTE } from '../charts.js';
import { active, overdueTasks, todayTasks, habitScheduled, habitDone, habitStreak, habitBestStreak, habitRate, goalProgress, projectProgress, eventsOn, activitySeries, weekStats, peakHoursMatrix, spendSummary } from '../metrics.js';

export const meta = { id: 'dashboard', title: '대시보드', short: '대시보드', icon: 'home', group: '개요', wide: true };

let editing = false;
let clockTimer = null;
let dragIdx = null;

function greetingFor(h) {
  if (h < 5) return '늦은 밤이에요'; if (h < 9) return '좋은 아침이에요'; if (h < 12) return '좋은 오전이에요'; if (h < 18) return '좋은 오후예요'; if (h < 22) return '좋은 저녁이에요'; return '편안한 밤이에요';
}
function sizeClass(sz) { return `w-${sz || 'md'}`; }

function widgetHero(ctx) {
  const d = store.data; const T = todayStr(); const now = new Date();
  const openToday = todayTasks().filter(t => t.status !== 'done').length;
  const evs = eventsOn(T).length;
  const projects = active(d.projects).filter(p => !p.archived && p.status !== 'done');
  const avgProj = projects.length ? Math.round(projects.reduce((s, p) => s + projectProgress(p), 0) / projects.length) : 0;
  const w = weekStats(); const habits = active(d.habits).filter(h => habitScheduled(h, T)); const hDone = habits.filter(h => habitDone(h, T)).length;
  const name = store.profile.name ? `, ${esc(store.profile.name)}님` : '';
  return `<div class="hero-widget">
    <div>
      <div class="row" style="gap:10px;flex-wrap:wrap"><span style="font-size:18px">${store.profile.avatarImg ? `<img src="${esc(store.profile.avatarImg)}" style="width:24px;height:24px;border-radius:50%;object-fit:cover" alt="">` : esc(store.profile.avatar || '🧑‍🚀')}</span><span class="muted small" data-clock-greeting>${greetingFor(now.getHours())}${name}</span></div>
      <div class="hero-clock mt-8">
        <div class="hero-date-badge"><b data-clock-day>${now.getDate()}</b><span>${now.getMonth() + 1}월 ${DOW_KR[now.getDay()]}</span></div>
        <div><div class="hero-time" data-clock-time>${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}</div><div class="small muted mt-8" data-clock-date>${fmtMDDOW(T)} · ${esc(store.profile.timezone || 'Asia/Seoul')}</div></div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat"><b>${openToday}</b><span>오늘 남은 할 일</span></div>
        <div class="hero-stat"><b>${evs}</b><span>오늘 일정</span></div>
        <div class="hero-stat"><b>${hDone}/${habits.length}</b><span>오늘 습관</span></div>
        <div class="hero-stat"><b>${projects.length}</b><span>진행 프로젝트</span></div>
      </div>
    </div>
    <div>
      <div class="row between"><span class="card-sub">프로젝트 평균 진행률</span><b style="font-size:22px;letter-spacing:-0.03em">${avgProj}%</b></div>
      <div class="mt-8">${progressBar(avgProj, 'var(--emerald)', 8)}</div>
      <div class="row between mt-16" style="margin-bottom:6px"><span class="card-sub">이번 주 활동 (${w.doneTasksCount}개 완료 · 집중 ${w.focusMin}분)</span><span class="small muted">월→일</span></div>
      ${w.series.some(x => x.score > 0) ? barChart({ labels: ['월', '화', '수', '목', '금', '토', '일'], values: w.series.map(x => x.score), height: 88, color: 'var(--emerald)', highlight: w.days.indexOf(T), valueFmt: v => v + '점' }) : `<div class="empty" style="padding:14px 8px"><p>이번 주 활동 기록이 아직 없어요 — 할 일을 완료하거나 습관을 체크하면 그래프가 그려져요.</p></div>`}
    </div>
  </div>`;
}

function widgetQuickCapture() {
  return `<div class="quick-grid">
      <button class="quick-btn" data-quick="task">${icon('checkSquare', 18)} 할 일</button>
      <button class="quick-btn" data-quick="event">${icon('calendar', 18)} 일정</button>
      <button class="quick-btn" data-quick="note">${icon('note', 18)} 메모</button>
      <button class="quick-btn" data-quick="url">${icon('link', 18)} URL</button>
    </div>
    <div class="quick-capture-row"><input class="input input-sm" data-quick-input placeholder="할 일을 입력하고 Enter — 오늘 마감으로 추가"><button class="btn btn-primary btn-sm" data-quick-add>${icon('plus', 14)}</button></div>`;
}

function widgetTodayEvents(ctx) {
  const T = todayStr(); const evs = eventsOn(T); const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  if (!evs.length) return `<div class="empty"><div class="empty-ic">${icon('calendar', 22)}</div><h4>오늘 일정이 없어요</h4><p>데이터 없음 — 오늘의 첫 일정을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="calendar" data-new-event="${T}">${icon('plus', 14)} 일정 추가</button></div></div>`;
  const conflicts = findConflicts(evs);
  return `<div class="mini-list">${evs.map(e => {
    const s = e.start.slice(11, 16), en = e.end ? e.end.slice(11, 16) : '';
    const past = timeToMinutes(en || s) < nowMin;
    return `<div class="list-row clickable ${past ? 'past' : ''}" data-open-event="${e.id}" data-event-day="${e.start.slice(0, 10)}">
      <div class="row-icon" style="background:${esc(e.color || '#2563EB')}1f;color:${esc(e.color || '#2563EB')}">${icon('clock', 16)}</div>
      <div class="grow"><div class="row" style="gap:6px"><b class="ellipsis" style="font-size:13px;${past ? 'color:var(--text-3)' : ''}">${esc(e.title)}</b>${conflicts.has(e.id) ? '<span class="badge urgent">⚠ 충돌</span>' : ''}${e.recurrence && e.recurrence !== 'none' ? `<span class="tag" title="반복">${icon('repeat', 10)}</span>` : ''}</div><div class="small muted ellipsis">${fmtTime12(s)}${en ? ' – ' + fmtTime12(en) : ''}${e.location ? ' · ' + esc(e.location) : ''}</div></div>
    </div>`;
  }).join('')}</div>`;
}
function findConflicts(list) {
  const out = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; const aS = timeToMinutes(a.start.slice(11, 16)), aE = Math.max(aS + 1, timeToMinutes((a.end || a.start).slice(11, 16)) || aS + 60);
    const bS = timeToMinutes(b.start.slice(11, 16)), bE = Math.max(bS + 1, timeToMinutes((b.end || b.start).slice(11, 16)) || bS + 60);
    if (aS < bE && bS < aE) { out.add(a.id); out.add(b.id); }
  }
  return out;
}

function widgetTodayTasks() {
  const list = todayTasks(); const done = list.filter(t => t.status === 'done').length;
  if (!list.length) return `<div class="empty"><div class="empty-ic">${icon('checkSquare', 22)}</div><h4>오늘 마감인 할 일이 없어요</h4><p>데이터 없음 — 오늘 끝낼 일을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-quick="task">${icon('plus', 14)} 할 일 추가</button></div></div>`;
  const pct = Math.round(done / list.length * 100);
  return `${progressBar(pct)}<div class="small muted mt-8" style="margin-bottom:8px">${done}/${list.length} 완료 · ${pct}%</div>
    <div class="mini-list">${list.slice(0, 6).map(t => taskRow(t)).join('')}</div>${list.length > 6 ? `<div class="small muted mt-8">+ ${list.length - 6}개 더</div>` : ''}`;
}
function taskRow(t) {
  const sub = t.subtasks || []; const sd = sub.filter(s => s.done).length;
  return `<div class="list-row"><button class="round-check ${t.status === 'done' ? 'done' : ''}" data-toggle-task="${t.id}" aria-label="완료 토글">${icon('check', 13)}</button><div class="grow" data-open-task="${t.id}" style="cursor:pointer"><div class="${t.status === 'done' ? 'strike' : ''}" style="font-size:13px;font-weight:600">${esc(t.title)}</div><div class="row wrap" style="gap:4px;margin-top:3px">${t.priority && ['high', 'urgent'].includes(t.priority) ? `<span class="badge ${t.priority}">${t.priority === 'urgent' ? '긴급' : '높음'}</span>` : ''}${t.category ? `<span class="tag">${esc(t.category)}</span>` : ''}${sub.length ? `<span class="tiny muted">${icon('checkSquare', 10)} ${sd}/${sub.length}</span>` : ''}</div></div></div>`;
}

function widgetOverdue() {
  const od = overdueTasks().sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  if (!od.length) return `<div class="empty" style="padding:18px"><div class="empty-ic" style="width:38px;height:38px;border-radius:12px;background:var(--emerald-soft);color:var(--emerald-text)">${icon('check', 18)}</div><h4>밀린 일이 없어요 🎉</h4><p>지연된 할 일 0개</p></div>`;
  return `<div class="mini-list">${od.slice(0, 5).map(t => `<div class="list-row"><button class="round-check" data-toggle-task="${t.id}">${icon('check', 12)}</button><div class="grow" data-open-task="${t.id}" style="cursor:pointer"><div style="font-size:13px;font-weight:600">${esc(t.title)}</div><div class="small text-red">${t.dueDate} 마감 · ${Math.abs(Math.round((parseDate(t.dueDate) - parseDate(todayStr())) / 86400000))}일 지남</div></div></div>`).join('')}</div>`;
}

function widgetGoals() {
  const gs = active(store.data.goals).filter(g => g.status === 'active');
  if (!gs.length) return `<div class="empty"><div class="empty-ic">${icon('target', 22)}</div><h4>목표가 없어요</h4><p>데이터 없음 — 장기·중기·단기 목표를 세워 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="goals">${icon('plus', 14)} 목표 추가</button></div></div>`;
  return gs.slice(0, 4).map(g => { const p = goalProgress(g); const dd = g.deadline ? Math.ceil((parseDate(g.deadline) - parseDate(todayStr())) / 86400000) : null; return `<div class="goal-mini"><div class="row between"><b class="ellipsis" style="font-size:13px;cursor:pointer" data-open-goal="${g.id}">${esc(g.title)}</b><span class="small muted">${p}%${dd != null ? ` · ${dd >= 0 ? 'D-' + dd : 'D+' + (-dd)}` : ''}</span></div><div class="mt-8">${progressBar(p, p >= 100 ? 'var(--emerald)' : 'var(--blue)')}</div></div>`; }).join('');
}

function widgetHabits() {
  const T = todayStr(); const hs = active(store.data.habits);
  if (!hs.length) return `<div class="empty"><div class="empty-ic">${icon('repeat', 22)}</div><h4>등록된 습관이 없어요</h4><p>데이터 없음 — 매일 이어갈 습관을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="habits">${icon('plus', 14)} 습관 추가</button></div></div>`;
  const today = hs.filter(h => habitScheduled(h, T)); const done = today.filter(h => habitDone(h, T)).length;
  const pct = today.length ? Math.round(done / today.length * 100) : 0;
  return `<div class="row between mb-12"><div class="row">${progressRing(pct, { size: 46, stroke: 5, color: 'var(--emerald)' })}<div><b style="font-size:13px">오늘 ${done}/${today.length} 완료</b><div class="small muted">전체 습관 ${hs.length}개</div></div></div></div>
    <div class="col gap-4">${today.map(h => `<div class="side-habit ${habitDone(h, T) ? 'done' : ''}" data-toggle-habit="${h.id}" style="font-size:13px"><span class="dot">${icon('check', 11)}</span><span class="ellipsis grow">${esc(h.name)}</span><span class="tiny muted">${icon('flame', 11)} ${habitStreak(h)}일</span></div>`).join('')}</div>`;
}

function widgetProjects() {
  const ps = active(store.data.projects).filter(p => !p.archived);
  if (!ps.length) return `<div class="empty"><div class="empty-ic">${icon('folder', 22)}</div><h4>프로젝트가 없어요</h4><p>데이터 없음 — 진행 중인 프로젝트를 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="projects">${icon('plus', 14)} 프로젝트 추가</button></div></div>`;
  return ps.slice(0, 4).map(p => { const t = active(store.data.tasks).filter(x => x.projectId === p.id); const pct = projectProgress(p); return `<div class="goal-mini"><div class="row between"><b class="ellipsis" style="font-size:13px;cursor:pointer" data-open-project="${p.id}"><span class="proj-color" style="background:${esc(p.color || '#2563EB')}"></span> ${esc(p.name)}</b><span class="small muted">${pct}%</span></div><div class="mt-8">${progressBar(pct, p.color || 'var(--blue)')}</div><div class="small muted mt-8">${t.filter(x => x.status === 'done').length}/${t.length} 작업 · ${p.status === 'done' ? '완료' : p.status}</div></div>`; }).join('');
}

function widgetVelocity() {
  const series = activitySeries(7); const total = series.reduce((s, x) => s + x.score, 0);
  if (!total) return `<div class="empty"><div class="empty-ic">${icon('chart', 22)}</div><h4>아직 활동 기록이 없어요</h4><p>할 일 완료·습관 체크·노트 작성이 쌓이면 7일 그래프가 그려져요.</p><div class="row"><button class="btn btn-soft btn-sm" data-quick="task">${icon('plus', 14)} 첫 할 일 추가</button></div></div>`;
  return `<div class="row between" style="margin-bottom:4px"><div><div class="velocity-num">${total}</div><div class="small muted">최근 7일 활동 점수</div></div><div class="small muted">오늘 +${series[6].score}</div></div>
    ${barChart({ labels: series.map(x => DOW_KR[parseDate(x.date).getDay()]), values: series.map(x => x.score), height: 128, color: 'var(--emerald)', highlight: 6, valueFmt: v => v + '점' })}`;
}

function widgetActivity() {
  const sw = startOfWeek(todayStr()); const days = Array.from({ length: 7 }, (_, i) => addDays(sw, i));
  const entries = store.data.timeEntries.filter(t => t.date >= sw && t.date <= addDays(sw, 6));
  const total = entries.reduce((s, t) => s + (t.minutes || 0), 0);
  if (!total) return `<div class="empty"><div class="empty-ic">${icon('timer', 22)}</div><h4>시간 기록이 없어요</h4><p>데이터 없음 — 시간 추적에서 타이머를 시작하거나 수동 입력해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="time">${icon('plus', 14)} 시간 기록</button></div></div>`;
  const byCat = {}; entries.forEach(e => byCat[e.category || '기타'] = (byCat[e.category || '기타'] || 0) + e.minutes);
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5); const max = cats[0][1];
  const h = Math.floor(total / 60), m = total % 60;
  return `<div class="row between mb-12"><div><div class="card-sub">이번 주 총 활동 시간</div><b style="font-size:24px;letter-spacing:-0.03em">${h}h ${m}m</b></div><span class="tag emerald">${entries.length}개 기록</span></div>
    ${cats.map(([c, v], i) => `<div class="activity-row"><span class="ellipsis sub">${esc(c)}</span><div class="pbar" style="height:10px;border-radius:6px"><i style="width:${Math.max(4, Math.round(v / max * 100))}%;background:${PALETTE[i % PALETTE.length]}"></i></div><b>${v >= 60 ? Math.floor(v / 60) + 'h ' : ''}${v % 60}m</b></div>`).join('')}`;
}

function widgetStreaks() {
  const hs = active(store.data.habits);
  if (!hs.length) return `<div class="empty" style="padding:18px"><div class="empty-ic" style="width:38px;height:38px;border-radius:12px">${icon('flame', 18)}</div><h4>습관 연속 기록</h4><p>습관을 추가하면 불꽃이 쌓여요</p></div>`;
  const sorted = hs.map(h => ({ h, s: habitStreak(h), b: habitBestStreak(h) })).sort((a, b) => b.s - a.s).slice(0, 4);
  const maxS = Math.max(1, sorted[0].s);
  return `<div class="row" style="gap:14px;align-items:flex-end;margin-bottom:10px"><div class="row-icon" style="width:44px;height:44px;border-radius:14px;background:var(--orange-soft);color:var(--orange)">${icon('flame', 24)}</div><div><div class="card-sub">최고 연속 기록</div><b style="font-size:24px;letter-spacing:-0.03em">${maxS}일</b></div></div>
    <div class="row wrap" style="gap:4px;margin-bottom:10px">${Array.from({ length: 7 }, (_, i) => { const on = i < Math.min(7, maxS); return `<span class="streak-day ${on ? 'done' : ''}">${on ? icon('flame', 14) : DOW_KR[(i + 1) % 7]}</span>`; }).join('')}</div>
    ${sorted.map(o => `<div class="row between" style="padding:4px 0;font-size:12.5px"><span class="ellipsis sub">${icon('flame', 12)} ${esc(o.h.name)}</span><b>${o.s}일 <span class="muted small">· 최고 ${o.b}</span></b></div>`).join('')}`;
}

function widgetMood() {
  const jr = store.data.journal.filter(j => !j.deletedAt && j.mood).sort((a, b) => b.date.localeCompare(a.date));
  if (!jr.length) return `<div class="empty" style="padding:18px"><div class="empty-ic" style="width:38px;height:38px;border-radius:12px">${icon('journal', 18)}</div><h4>기분 트래커</h4><p>일기를 쓰면 기분 흐름이 보여요</p><div class="row"><button class="btn btn-soft btn-sm" data-go="journal">일기 쓰기</button></div></div>`;
  const score = { '😞': 1, '😕': 2, '😐': 3, '🙂': 4, '😄': 5 };
  const latest = jr[0]; const series = []; for (let i = 13; i >= 0; i--) { const ds = addDays(todayStr(), -i); const e = jr.find(x => x.date === ds); series.push(e ? (score[e.mood] || 3) : null); }
  let lastVal = 3; const vals = series.map(v => v == null ? lastVal : (lastVal = v));
  const label = { '😞': '힘든 날', '😕': '조금 가라앉음', '😐': '평범한 날', '🙂': '괜찮은 날', '😄': '최고로 좋은 날' };
  return `<div class="mood-head"><div><div class="mood-face">${esc(latest.mood)}</div><div class="mood-label mt-8">${label[latest.mood] || '기분 기록'}</div><div class="small muted">${fmtMD(latest.date)} 최근 기록</div></div><div class="text-right"><div class="small muted">최근 14일 흐름</div><div class="small">평균 ${(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)} / 5</div></div></div>${vals.some((_, i) => series[i] != null) ? sparkline({ values: vals, height: 52, color: 'var(--emerald)' }) : ''}`;
}

function widgetPeakHours() {
  const m = peakHoursMatrix(); const maxV = Math.max(...m.flat());
  if (!maxV) return `<div class="empty"><div class="empty-ic">${icon('clock', 22)}</div><h4>집중 시간대 히트맵</h4><p>시간 기록·집중 세션·일정이 쌓이면 자주 바쁜 시간대가 색으로 보여요.</p></div>`;
  return peakHoursGrid(m, { rows: ['월', '화', '수', '목', '금', '토', '일'], color: 'var(--emerald)' }) + `<div class="small muted mt-8">시간 기록·집중 세션·습관·일정·완료한 할 일을 합산한 활동 밀도</div>`;
}

function buildGraph() {
  const d = store.data; const nodes = []; const edges = [];
  const projs = active(d.projects).filter(p => !p.archived).slice(0, 5);
  const goals = active(d.goals).filter(g => g.status !== 'archived').slice(0, 5);
  const notes = active(d.notes).slice(0, 8);
  const evs = active(d.events).filter(e => !(e.recurrence && e.recurrence !== 'none')).slice(-6);
  const contacts = active(d.contacts).slice(0, 4);
  projs.forEach(p => nodes.push({ id: p.id, type: 'project', label: p.name, color: '#2563EB', r: 13, route: '#/projects', intent: { openProject: p.id } }));
  goals.forEach(g => nodes.push({ id: g.id, type: 'goal', label: g.title, color: '#10B981', r: 12, route: '#/goals', intent: { openGoal: g.id } }));
  notes.forEach(n => nodes.push({ id: n.id, type: 'note', label: n.title, color: '#F97316', r: 10, route: '#/notes', intent: { openNote: n.id } }));
  evs.forEach(e => nodes.push({ id: e.id, type: 'event', label: e.title, color: '#8B5CF6', r: 7, route: '#/calendar', intent: { openEvent: e.id, day: e.start.slice(0, 10) } }));
  contacts.forEach(c => nodes.push({ id: c.id, type: 'contact', label: c.name, color: '#EC4899', r: 7, route: '#/people', intent: { openContact: c.id } }));
  if (nodes.length < 4) return null;
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const addEdge = (a, b) => { if (byId[a] && byId[b]) edges.push([a, b]); };
  projs.forEach(p => addEdge(p.id, p.goalId));
  goals.forEach(g => addEdge(g.id, g.projectId));
  notes.forEach(n => { addEdge(n.id, n.linkedProjectId); addEdge(n.id, n.linkedGoalId); });
  evs.forEach(e => { addEdge(e.id, e.linkedProjectId); addEdge(e.id, e.linkedTaskId ? null : null); });
  contacts.forEach(c => (c.noteIds || []).forEach(nid => addEdge(c.id, nid)));
  // wiki links between notes: [[title]]
  notes.forEach(n => { const txt = (n.blocks || []).map(b => b.text || '').join(' '); const ms = txt.match(/\[\[(.+?)\]\]/g) || []; ms.forEach(m => { const title = m.slice(2, -2).trim(); const target = notes.find(x => x.title === title); if (target) addEdge(n.id, target.id); }); });
  // tasks link projects/goals → add project-goal implicit edges already; also connect events to notes via linkedProject; fine
  return { nodes, edges };
}
function widgetKnowledgeGraph(ctx) {
  const g = buildGraph();
  if (!g) return `<div class="empty"><div class="empty-ic">${icon('graph', 22)}</div><h4>지식 그래프가 아직 비어 있어요</h4><p>노트·프로젝트·목표·일정·연락처를 4개 이상 추가하면 서로 어떻게 연결됐는지 한눈에 보여줘요.</p><div class="row"><button class="btn btn-soft btn-sm" data-quick="note">${icon('plus', 14)} 노트 추가</button><button class="btn btn-soft btn-sm" data-go="projects">프로젝트</button></div></div>`;
  const W = 620, H = 420, cx = W / 2, cy = H / 2;
  const ring1 = g.nodes.filter(n => n.type === 'project' || n.type === 'goal');
  const ring2 = g.nodes.filter(n => n.type === 'note' || n.type === 'event' || n.type === 'contact');
  const pos = {};
  const place = (arr, rx, ry, offset = -Math.PI / 2) => arr.forEach((n, i) => { const a = offset + (i / Math.max(1, arr.length)) * Math.PI * 2; pos[n.id] = [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  place(ring1, 118, 86); place(ring2, 250, 168, -Math.PI / 2 + 0.22);
  let svg = `<svg class="kg-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="지식 그래프">`;
  svg += `<circle cx="${cx}" cy="${cy}" r="84" fill="none" stroke="var(--border)" stroke-dasharray="3 6"/><circle cx="${cx}" cy="${cy}" r="165" fill="none" stroke="var(--border)" stroke-dasharray="3 6" opacity=".6"/>`;
  g.edges.forEach(([a, b]) => { const pa = pos[a], pb = pos[b]; if (!pa || !pb) return; svg += `<line class="kg-edge" x1="${pa[0].toFixed(1)}" y1="${pa[1].toFixed(1)}" x2="${pb[0].toFixed(1)}" y2="${pb[1].toFixed(1)}"/>`; });
  // spokes to center for top-level projects/goals
  [...ring1.slice(0, 4), ...ring2.slice(0, 2)].forEach(n => { const p = pos[n.id]; svg += `<line class="kg-edge" x1="${cx}" y1="${cy}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" opacity=".35"/>`; });
  g.nodes.forEach(n => {
    const p = pos[n.id]; if (!p) return;
    const showLabel = n.type === 'project' || n.type === 'goal' || n.type === 'note';
    const label = n.label.length > 10 ? n.label.slice(0, 9) + '…' : n.label;
    svg += `<g class="kg-node" data-kg-id="${esc(n.id)}" data-kg-route="${n.route}" transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})" tabindex="0" role="button" aria-label="${esc(n.label)}"><circle r="${n.r + 6}" fill="${n.color}" opacity=".16"/><circle r="${n.r}" fill="${n.color}" stroke="var(--card)" stroke-width="2"/>${showLabel ? `<text class="kg-label" text-anchor="middle" y="${n.r + 14}">${esc(label)}</text>` : ''}<title>${esc(n.label)}</title></g>`;
  });
  svg += `<g class="kg-node" transform="translate(${cx},${cy})" data-kg-center="1"><circle r="30" fill="var(--primary)" stroke="var(--card)" stroke-width="3"/><text text-anchor="middle" y="5" font-size="20">${store.profile.avatarImg ? '' : esc(store.profile.avatar || '🧑‍🚀')}</text><text class="kg-center-label" text-anchor="middle" y="48">LIFE OS</text></g></svg>`;
  const legend = [['프로젝트', '#2563EB'], ['목표', '#10B981'], ['노트', '#F97316'], ['일정', '#8B5CF6'], ['사람', '#EC4899']].map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
  return `<div class="kg-wrap">${svg}</div><div class="legend">${legend}<span class="muted">· 노드를 클릭하면 해당 항목으로 이동</span></div>`;
}

function widgetRecentNotes() {
  const notes = active(store.data.notes).sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')).slice(0, 5);
  if (!notes.length) return `<div class="empty"><div class="empty-ic">${icon('note', 22)}</div><h4>최근 메모가 없어요</h4><p>데이터 없음 — 빠른 메모를 남겨 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="notes">${icon('plus', 14)} 노트 추가</button></div></div>`;
  return `<div class="mini-list">${notes.map(n => { const snip = (n.blocks || []).map(b => b.text).join(' ').slice(0, 44); return `<div class="list-row clickable" data-open-note="${n.id}"><div class="row-icon orange">${icon('note', 16)}</div><div class="grow"><div class="ellipsis" style="font-size:13px;font-weight:600">${n.pinned ? icon('pin', 11) + ' ' : ''}${esc(n.title || '제목 없음')}</div><div class="small muted ellipsis">${esc(snip || '내용 없음')}</div></div><span class="tiny muted nowrap">${relTimeLabel(n.updatedAt || n.createdAt)}</span></div>`; }).join('')}</div>`;
}
function widgetRecentFiles() {
  const files = active(store.data.files).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5);
  if (!files.length) return `<div class="empty"><div class="empty-ic">${icon('file', 22)}</div><h4>최근 파일이 없어요</h4><p>데이터 없음 — 라이브러리에 파일을 올려 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="library">${icon('upload', 14)} 파일 올리기</button></div></div>`;
  return `<div class="mini-list">${files.map(f => `<div class="list-row clickable" data-open-file="${f.id}"><div class="row-icon blue">${icon(/^image\//.test(f.type) ? 'image' : /pdf/.test(f.type) ? 'book' : 'file', 16)}</div><div class="grow"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(f.name)}</div><div class="small muted">${fmtBytes(f.size)}</div></div></div>`).join('')}</div>`;
}

function widgetWeeklyStats() {
  const w = weekStats(); const T = todayStr(); const hs = active(store.data.habits);
  let sched = 0, done = 0; w.days.forEach(ds => { if (ds > T) return; hs.forEach(h => { if (habitScheduled(h, ds)) { sched++; if (habitDone(h, ds)) done++; } }); });
  const rate = sched ? Math.round(done / sched * 100) : 0;
  const notes = active(store.data.notes).filter(n => (n.updatedAt || n.createdAt || '').slice(0, 10) >= w.sw).length;
  const jr = store.data.journal.filter(j => !j.deletedAt && j.date >= w.sw).length;
  const items = [['완료한 할 일', w.doneTasksCount + '개', 'checkSquare'], ['습관 달성률', rate + '%', 'repeat'], ['집중 시간', w.focusMin + '분', 'timer'], ['활동 시간', w.timeMin + '분', 'clock'], ['메모', notes + '개', 'note'], ['일기', jr + '편', 'journal']];
  if (!w.doneTasksCount && !sched && !w.focusMin && !w.timeMin && !notes && !jr) return `<div class="empty"><div class="empty-ic">${icon('sparkles', 22)}</div><h4>이번 주 활동 통계</h4><p>데이터 없음 — 아직 이번 주 기록이 없어요. 할 일을 완료하거나 습관을 체크해 보세요.</p></div>`;
  return `<div class="grid" style="grid-template-columns:repeat(2,1fr);gap:8px">${items.map(([l, v, ic]) => `<div class="row" style="gap:8px;background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="row-icon" style="width:28px;height:28px;border-radius:8px">${icon(ic, 14)}</div><div><div class="tiny muted">${l}</div><b style="font-size:14px">${v}</b></div></div>`).join('')}</div>`;
}

const RENDERERS = { hero: widgetHero, quick_capture: widgetQuickCapture, today_events: widgetTodayEvents, today_tasks: widgetTodayTasks, overdue: widgetOverdue, goals: widgetGoals, habits: widgetHabits, projects: widgetProjects, velocity: widgetVelocity, activity: widgetActivity, streaks: widgetStreaks, mood: widgetMood, peak_hours: widgetPeakHours, knowledge_graph: widgetKnowledgeGraph, recent_notes: widgetRecentNotes, recent_files: widgetRecentFiles, weekly_stats: widgetWeeklyStats };

export function render(root, ctx) {
  const widgets = store.settings.dashboard.widgets.filter(w => WIDGET_META[w.id]);
  const name = store.profile.name ? `, ${esc(store.profile.name)}님` : '';
  const hasData = store.hasAnyData() || store.settings.seeded;
  const seeded = !!store.settings.seeded;
  const now = new Date();
  root.innerHTML = `
    <div class="dash-top">
      <div class="dash-greeting"><h1 data-clock-greeting>${greetingFor(now.getHours())}${name} 👋</h1><p>${fmtMDDOW(todayStr())} · 오늘의 LIFE OS 한눈에 보기</p></div>
      <div class="page-actions">
        ${seeded ? `<button class="btn btn-soft btn-sm" data-act="clear-examples">${icon('trash', 15)} 예시 데이터 지우기</button>` : `<button class="btn btn-soft btn-sm" data-act="seed">${icon('sparkles', 15)} 예시 데이터 불러오기</button>`}
        <button class="btn btn-soft btn-sm" data-act="edit-widgets">${icon('grid', 15)} ${editing ? '편집 완료' : '위젯 편집'}</button>
        <button class="btn btn-primary btn-sm" data-act="quick-capture">${icon('plus', 15)} 빠른 추가</button>
      </div>
    </div>
    ${!hasData ? `<div class="card mb-16" style="background:linear-gradient(135deg, color-mix(in srgb, var(--emerald) 12%, var(--card)), var(--card));border-color:color-mix(in srgb, var(--emerald) 30%, var(--border))">
      <div class="row" style="gap:16px;flex-wrap:wrap">
        <div class="row-icon emerald" style="width:48px;height:48px;border-radius:16px">${icon('sparkles', 24)}</div>
        <div class="grow" style="min-width:220px"><h3 style="font-size:17px;margin-bottom:4px">LIFE OS에 오신 걸 환영해요! 🌱</h3><p class="sub" style="font-size:13px">아직 데이터가 없어서 모든 수치가 진짜 0이에요. 직접 추가해도 되고, 아래 버튼으로 예시 데이터를 한 번에 불러와 전체 기능을 미리 체험해 볼 수도 있어요. <b>예시 데이터는 언제든 지울 수 있어요.</b></p></div>
        <div class="row wrap"><button class="btn btn-primary" data-act="seed">${icon('sparkles', 16)} 예시 데이터 불러오기</button><button class="btn btn-soft" data-quick="task">${icon('plus', 16)} 첫 할 일 추가</button><button class="btn btn-soft" data-go="ai">${icon('bot', 16)} AI 비서에게 물어보기</button></div>
      </div></div>` : ''}
    ${editing ? `<div class="edit-banner"><span>${icon('drag', 15)} 위젯을 드래그하거나 ↑ ↓ 버튼으로 순서를 바꾸고, 크기 버튼으로 크기를 조절하세요. 숨긴 위젯은 아래에서 다시 추가할 수 있어요.</span><div class="row"><button class="btn btn-soft btn-sm" data-act="reset-widgets">${icon('reset', 14)} 기본 배치로 되돌리기</button><button class="btn btn-primary btn-sm" data-act="edit-widgets">완료</button></div></div>` : ''}
    <div class="widgets ${editing ? 'editing' : ''}" data-widgets>
      ${widgets.map((w, i) => { const m = WIDGET_META[w.id]; return `<section class="widget ${w.id === 'hero' ? 'w-xl' : sizeClass(w.size)} ${w.id === 'hero' ? 'hero-widget-wrap' : ''}" data-widget-id="${w.id}" data-idx="${i}" draggable="${editing ? 'true' : 'false'}">
        <div class="widget-head"><div class="widget-title">${w.id === 'hero' ? '' : icon(m.icon, 15)}<span>${w.id === 'hero' ? '오늘의 요약' : esc(m.title)}</span></div>
        ${editing ? `<div class="widget-tools" style="opacity:1">
          <button class="icon-btn drag-handle" data-w-drag title="드래그해서 이동">${icon('drag', 15)}</button>
          <button class="icon-btn" data-w-move="-1" title="위로">${icon('chevronUp', 15)}</button>
          <button class="icon-btn" data-w-move="1" title="아래로">${icon('chevronDown', 15)}</button>
          ${w.id !== 'hero' && w.id !== 'knowledge_graph' ? `<button class="icon-btn" data-w-size title="크기 변경 (${w.size})">${icon('chevronExpand', 14)}</button>` : ''}
          ${w.id !== 'hero' ? `<button class="icon-btn" data-w-remove title="숨기기">${icon('x', 15)}</button>` : ''}
        </div>` : `<div class="widget-tools">${w.id === 'knowledge_graph' || w.id === 'velocity' ? '' : ''}</div>`}
        </div>
        <div class="widget-body">${(RENDERERS[w.id] || (() => ''))(ctx)}</div>
      </section>`; }).join('')}
    </div>
    ${editing ? `<div class="card mt-16"><div class="card-title mb-12">${icon('plus', 15)} 숨긴 위젯 추가하기</div><div class="widget-picker">${Object.keys(WIDGET_META).filter(id => !widgets.some(w => w.id === id)).map(id => `<button class="chip clickable" data-w-add="${id}">${icon(WIDGET_META[id].icon, 13)} ${esc(WIDGET_META[id].title)} +</button>`).join('') || '<span class="small muted">모든 위젯이 이미 배치되어 있어요</span>'}</div></div>` : ''}
  `;

  bind(root, ctx);
  startClock(root);
}

function startClock(root) {
  clearInterval(clockTimer);
  const update = () => {
    if (!document.body.contains(root)) { clearInterval(clockTimer); return; }
    const now = new Date();
    const t = root.querySelector('[data-clock-time]'); if (t) t.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const day = root.querySelector('[data-clock-day]'); if (day) day.textContent = now.getDate();
    const gr = root.querySelector('[data-clock-greeting]'); if (gr) { const n = store.profile.name ? `, ${esc(store.profile.name)}님` : ''; gr.innerHTML = `${greetingFor(now.getHours())}${n} 👋`; }
  };
  update();
  clockTimer = setInterval(update, 1000);
}

function mutateWidgets(fn) {
  const ws = store.settings.dashboard.widgets;
  fn(ws);
  store.commit('widgets');
}

function bind(root, ctx) {
  root.onclick = async e => {
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'seed') { await store.seedExamples(); toast('예시 데이터를 불러왔어요! 모든 위젯이 채워졌어요 ✨', 'success'); ctx.refresh(); }
      if (a === 'clear-examples') {
        const ok = await confirmDialog('예시 데이터를 지울까요?', '불러온 예시 데이터만 삭제되고, 직접 추가한 데이터는 그대로 남아요.', { okText: '예시 데이터 지우기', danger: true });
        if (ok) { await store.clearExamples(); toast('예시 데이터를 지웠어요. 이제 진짜 내 기록만 보여요.', 'success'); ctx.refresh(); }
      }
      if (a === 'edit-widgets') { editing = !editing; ctx.refresh(); }
      if (a === 'reset-widgets') { editing = true; mutateWidgets(ws => { ws.length = 0; DEFAULT_WIDGETS.forEach(w => ws.push({ ...w })); }); toast('기본 배치로 되돌렸어요'); }
      return;
    }
    const q = e.target.closest('[data-quick]');
    if (q) {
      const type = q.dataset.quick;
      if (type === 'url') return openUrlCapture(ctx);
      ctx.openQuickCapture && ctx.openQuickCapture(type);
      return;
    }
    if (e.target.closest('[data-quick-add]')) { addQuickTask(root, ctx); return; }
    const togTask = e.target.closest('[data-toggle-task]');
    if (togTask) { toggleTask(togTask.dataset.toggleTask); return; }
    const togHab = e.target.closest('[data-toggle-habit]');
    if (togHab) { toggleHabit(togHab.dataset.toggleHabit); return; }
    const ot = e.target.closest('[data-open-task]'); if (ot) { ctx.navigate('#/tasks', { openTask: ot.dataset.openTask }); return; }
    const oe = e.target.closest('[data-open-event]'); if (oe) { ctx.navigate('#/calendar', { openEvent: oe.dataset.openEvent, day: oe.dataset.eventDay }); return; }
    const og = e.target.closest('[data-open-goal]'); if (og) { ctx.navigate('#/goals', { openGoal: og.dataset.openGoal }); return; }
    const op = e.target.closest('[data-open-project]'); if (op) { ctx.navigate('#/projects', { openProject: op.dataset.openProject }); return; }
    const on = e.target.closest('[data-open-note]'); if (on) { ctx.navigate('#/notes', { openNote: on.dataset.openNote }); return; }
    const of = e.target.closest('[data-open-file]'); if (of) { ctx.navigate('#/library', { openFile: of.dataset.openFile }); return; }
    const kg = e.target.closest('[data-kg-id]');
    if (kg) { const id = kg.dataset.kgId; const g = buildGraph(); const n = g?.nodes.find(x => x.id === id); if (n) ctx.navigate(n.route, n.intent); return; }
    const go = e.target.closest('[data-go]'); if (go) { ctx.navigate('#/' + go.dataset.go, go.dataset.newEvent ? { newEvent: go.dataset.newEvent } : null); return; }
    const wa = e.target.closest('[data-w-add]'); if (wa) { const id = wa.dataset.wAdd; mutateWidgets(ws => ws.push({ id, size: WIDGET_META[id].sizes[0] })); return; }
    const wm = e.target.closest('[data-w-move]'); if (wm) { const idx = +wm.closest('[data-widget-id]').dataset.idx; const dir = +wm.dataset.wMove; mutateWidgets(ws => { const j = idx + dir; if (j < 0 || j >= ws.length) return; [ws[idx], ws[j]] = [ws[j], ws[idx]]; }); return; }
    const ws = e.target.closest('[data-w-size]'); if (ws) { const idx = +ws.closest('[data-widget-id]').dataset.idx; const id = ws.closest('[data-widget-id]').dataset.widgetId; mutateWidgets(ws2 => { const sizes = WIDGET_META[id].sizes; const cur = ws2[idx].size; ws2[idx].size = sizes[(sizes.indexOf(cur) + 1) % sizes.length]; }); return; }
    const wr = e.target.closest('[data-w-remove]'); if (wr) { const idx = +wr.closest('[data-widget-id]').dataset.idx; mutateWidgets(ws2 => ws2.splice(idx, 1)); return; }
  };
  root.onkeydown = e => {
    if (e.target.matches('[data-quick-input]') && e.key === 'Enter') { e.preventDefault(); addQuickTask(root, ctx); }
    if (e.target.matches('.kg-node') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  };
  // inline quick input binding
  const inp = root.querySelector('[data-quick-input]');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addQuickTask(root, ctx); } });
  // drag & drop reorder (edit mode)
  if (editing) {
    root.querySelectorAll('.widget').forEach(el => {
      el.addEventListener('dragstart', e => { dragIdx = +el.dataset.idx; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragIdx)); } catch (err) { /* ignore */ } });
      el.addEventListener('dragend', () => { el.classList.remove('dragging'); root.querySelectorAll('.widget').forEach(x => x.classList.remove('drag-over')); dragIdx = null; });
      el.addEventListener('dragover', e => { if (dragIdx == null) return; e.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('drag-over'); const to = +el.dataset.idx; const from = dragIdx; if (from == null || from === to) return; mutateWidgets(ws => { const [m] = ws.splice(from, 1); ws.splice(to, 0, m); }); dragIdx = null; });
    });
  }
}

function addQuickTask(root, ctx) {
  const inp = root.querySelector('[data-quick-input]'); if (!inp) return;
  const title = inp.value.trim(); if (!title) { inp.focus(); return; }
  const now = new Date().toISOString();
  store.data.tasks.unshift({ id: uid('tsk_'), title, notes: '', priority: 'medium', status: 'todo', dueDate: todayStr(), startDate: null, category: '일반', tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null, createdAt: now, updatedAt: now });
  store.mutate(() => {}, 'task', `빠른 추가: ${title}`, 'dashboard');
  toast('할 일을 추가했어요', 'success'); ctx.refresh();
}

function toggleTask(id) {
  const t = store.data.tasks.find(x => x.id === id); if (!t) return;
  const now = new Date().toISOString();
  if (t.status === 'done') { t.status = 'todo'; t.completedAt = null; } else { t.status = 'done'; t.completedAt = now; }
  t.updatedAt = now; store.mutate(() => {}, 'task', t.status === 'done' ? `할 일 완료: ${t.title}` : `할 일 되돌림: ${t.title}`, 'tasks');
}
function toggleHabit(id) {
  const T = todayStr(); const d = store.data; const h = d.habits.find(x => x.id === id);
  const ex = d.habitLogs.find(l => l.habitId === id && l.date === T);
  if (ex) d.habitLogs = d.habitLogs.filter(l => l !== ex); else d.habitLogs.push({ id: uid('hl'), habitId: id, date: T, done: true, createdAt: new Date().toISOString() });
  store.mutate(() => {}, 'habit', ex ? `습관 체크 해제: ${h?.name || ''}` : `습관 체크: ${h?.name || ''}`, 'habits');
}

function openUrlCapture(ctx) {
  const m = openModal({
    title: 'URL 빠른 저장', size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>제목</label><input class="input" data-url-title placeholder="예: 지구과학 입문 강의"></div><div class="field"><label>URL</label><input class="input" data-url-url placeholder="https://..."></div><button class="btn btn-primary" data-url-save>${icon('link', 15)} 메모로 저장</button></div>`,
    onMount(el, close) {
      el.querySelector('[data-url-save]').onclick = () => {
        const url = el.querySelector('[data-url-url]').value.trim(); const title = el.querySelector('[data-url-title]').value.trim() || url;
        if (!/^https?:\/\//i.test(url)) return toast('http:// 또는 https:// 로 시작하는 URL을 입력해 주세요', 'warning');
        const now = new Date().toISOString(); const d = store.data;
        let folder = d.folders.find(f => f.kind === 'note' && f.name === '빠른 메모' && !f.deletedAt); if (!folder) { folder = { id: uid('fld_'), name: '빠른 메모', parentId: null, kind: 'note', createdAt: now }; d.folders.push(folder); }
        d.notes.unshift({ id: uid('nte_'), title, folderId: folder.id, tags: ['링크'], favorite: false, pinned: false, blocks: [{ id: uid('bl'), type: 'p', text: url, checked: false }], linkedEventId: null, linkedProjectId: null, linkedGoalId: null, attachments: [], snapshots: [], createdAt: now, updatedAt: now });
        store.mutate(() => {}, 'note', `URL 저장: ${title}`, 'dashboard'); toast('링크를 메모로 저장했어요', 'success'); close(); ctx.refresh();
      };
    }
  });
}
