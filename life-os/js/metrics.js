// LIFE OS · shared real-data metrics (no fake numbers — everything computed from stored records)
import { store } from './store.js';
import { todayStr, addDays, startOfWeek, parseDate, toDateStr, pad } from './util.js';

export const active = (coll) => coll.filter(x => x && !x.deletedAt);
export const T = () => todayStr();

export function overdueTasks() { const t = T(); return active(store.data.tasks).filter(x => x.status !== 'done' && x.dueDate && x.dueDate < t); }
export function todayTasks() { const t = T(); return active(store.data.tasks).filter(x => x.dueDate === t); }
export function openTasks() { return active(store.data.tasks).filter(x => x.status !== 'done'); }

export function habitScheduled(h, ds) { const dow = parseDate(ds).getDay(); return h.frequency?.type === 'daily' || (h.frequency?.days || []).includes(dow); }
export function habitDone(h, ds) { return store.data.habitLogs.some(l => l.habitId === h.id && l.date === ds && l.done); }
export function habitStreak(h) {
  let s = 0, d = T();
  if (!(habitDone(h, d) && habitScheduled(h, d))) d = addDays(d, -1);
  for (let i = 0; i < 400; i++) {
    if (!habitScheduled(h, d)) { d = addDays(d, -1); continue; }
    if (habitDone(h, d)) { s++; d = addDays(d, -1); } else break;
  }
  return s;
}
export function habitBestStreak(h) {
  const dates = [...new Set(store.data.habitLogs.filter(l => l.habitId === h.id && l.done).map(l => l.date))].sort();
  if (!dates.length) return 0;
  const set = new Set(dates); const all = []; let d = dates[0]; const last = dates[dates.length - 1]; let guard = 0;
  while (d <= last && guard++ < 2000) { if (habitScheduled(h, d)) all.push(d); d = addDays(d, 1); }
  let best = 0, cur = 0; all.forEach(ds => { if (set.has(ds)) { cur++; best = Math.max(best, cur); } else cur = 0; });
  return best;
}
export function habitRate(h, days = 30) {
  let sched = 0, done = 0; const t = T();
  for (let i = 0; i < days; i++) { const ds = addDays(t, -i); if (ds > t) continue; if (habitScheduled(h, ds)) { sched++; if (habitDone(h, ds)) done++; } }
  return { sched, done, pct: sched ? Math.round(done / sched * 100) : 0 };
}
export function goalProgress(g) {
  if (g.milestones?.length) return Math.round(g.milestones.filter(m => m.done).length / g.milestones.length * 100);
  const ts = active(store.data.tasks).filter(t => t.goalId === g.id);
  if (ts.length) return Math.round(ts.filter(t => t.status === 'done').length / ts.length * 100);
  return g.status === 'achieved' ? 100 : 0;
}
export function projectProgress(p) {
  const ts = active(store.data.tasks).filter(t => t.projectId === p.id);
  if (!ts.length) return p.status === 'done' ? 100 : 0;
  return Math.round(ts.filter(t => t.status === 'done').length / ts.length * 100);
}

export function eventsOn(ds) {
  const out = [];
  active(store.data.events).forEach(ev => {
    const sd = ev.start.slice(0, 10); if (sd > ds) return;
    if (sd === ds) { out.push(ev); return; }
    if (!ev.recurrence || ev.recurrence === 'none') return;
    const diff = Math.round((parseDate(ds) - parseDate(sd)) / 86400000);
    if (ev.recurrence === 'daily') out.push(ev);
    else if (ev.recurrence === 'weekly' && diff % 7 === 0) out.push(ev);
    else if (ev.recurrence === 'monthly' && parseDate(sd).getDate() === parseDate(ds).getDate()) out.push(ev);
  });
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

export function dailyActivity(ds) {
  const d = store.data;
  const tasks = active(d.tasks).filter(t => t.status === 'done' && (t.completedAt || '').slice(0, 10) === ds).length;
  const habits = d.habitLogs.filter(l => l.date === ds && l.done).length;
  const notes = active(d.notes).filter(n => (n.updatedAt || n.createdAt || '').slice(0, 10) === ds).length;
  const focus = d.focusSessions.filter(s => (s.startedAt || '').slice(0, 10) === ds).reduce((s, x) => s + (x.durationMin || 0), 0);
  const time = d.timeEntries.filter(t => t.date === ds).reduce((s, x) => s + (x.minutes || 0), 0);
  const journal = d.journal.filter(j => !j.deletedAt && j.date === ds).length;
  const events = eventsOn(ds).length;
  return { tasks, habits, notes, focus, time, journal, events, score: tasks * 2 + habits + notes + journal * 2 + Math.round(focus / 25) + Math.round(time / 30) };
}
export function activitySeries(days = 7, end = T()) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) { const ds = addDays(end, -i); out.push({ date: ds, ...dailyActivity(ds) }); }
  return out;
}
export function activityMap(days = 120) {
  const map = {}; const t = T();
  for (let i = 0; i < days; i++) { const ds = addDays(t, -i); map[ds] = dailyActivity(ds).score; }
  return map;
}
export function weekStats(weekStart) {
  const sw = weekStart || startOfWeek(T()); const days = Array.from({ length: 7 }, (_, i) => addDays(sw, i));
  const series = days.map(ds => ({ date: ds, ...dailyActivity(ds) }));
  const doneTasks = active(store.data.tasks).filter(t => t.completedAt && t.completedAt.slice(0, 10) >= sw && t.completedAt.slice(0, 10) <= addDays(sw, 6));
  const focusMin = series.reduce((s, x) => s + x.focus, 0); const timeMin = series.reduce((s, x) => s + x.time, 0);
  return { sw, days, series, doneTasksCount: doneTasks.length, focusMin, timeMin };
}

// 7 x 24 matrix (Monday-first) of activity intensity: time entries + focus + events
export function peakHoursMatrix() {
  const m = Array.from({ length: 7 }, () => Array(24).fill(0)); const d = store.data;
  const row = dt => (dt.getDay() + 6) % 7;
  d.timeEntries.forEach(t => { if (!t.start) return; const dt = parseDate(t.date); m[row(dt)][Math.min(23, +t.start.slice(0, 2))] += Math.max(1, Math.round(t.minutes / 15)); });
  d.focusSessions.forEach(s => { const dt = new Date(s.startedAt); if (isNaN(dt)) return; m[row(dt)][dt.getHours()] += Math.max(1, Math.round((s.durationMin || 25) / 15)); });
  d.habitLogs.filter(l => l.done).forEach(l => { const dt = parseDate(l.date); m[row(dt)][20] += 1; });
  active(d.events).forEach(e => { const dt = parseDate(e.start.slice(0, 10)); if (!(e.recurrence && e.recurrence !== 'none')) { const h = +(e.start.slice(11, 13) || 9); m[row(dt)][Math.min(23, h)] += 1; } });
  active(d.tasks).filter(t => t.completedAt && t.status === 'done').forEach(t => { const dt = new Date(t.completedAt); if (!isNaN(dt)) m[row(dt)][dt.getHours()] += 1; });
  return m;
}

export function spendSummary(monthStr) {
  const m = monthStr || T().slice(0, 7); const prevD = parseDate(m + '-01'); prevD.setMonth(prevD.getMonth() - 1); const pm = toDateStr(prevD).slice(0, 7);
  const d = store.data; const cur = d.transactions.filter(t => (t.date || '').slice(0, 7) === m && !t.deletedAt);
  const prev = d.transactions.filter(t => (t.date || '').slice(0, 7) === pm && !t.deletedAt);
  const inc = cur.filter(t => t.type !== 'expense').reduce((s, t) => s + (+t.amount || 0), 0);
  const exp = cur.filter(t => t.type === 'expense').reduce((s, t) => s + (+t.amount || 0), 0);
  const prevExp = prev.filter(t => t.type === 'expense').reduce((s, t) => s + (+t.amount || 0), 0);
  const byCat = {}; cur.filter(t => t.type === 'expense').forEach(t => byCat[t.category || '기타'] = (byCat[t.category || '기타'] || 0) + (+t.amount || 0));
  const budget = d.budgets.find(b => b.month === m);
  return { m, inc, exp, prevExp, byCat, budget };
}

export function focusMinutesOn(ds) { return store.data.focusSessions.filter(s => (s.startedAt || '').slice(0, 10) === ds).reduce((s, x) => s + (x.durationMin || 0), 0); }
