// LIFE OS · global search across all modules
import { store } from './store.js';
import { todayStr, fmtWon } from './util.js';

export const SEARCH_GROUPS = [
  { key: 'events', label: '일정', icon: 'calendar' }, { key: 'tasks', label: '할 일', icon: 'checkSquare' },
  { key: 'projects', label: '프로젝트', icon: 'folder' }, { key: 'goals', label: '목표', icon: 'target' },
  { key: 'habits', label: '습관', icon: 'repeat' }, { key: 'notes', label: '노트', icon: 'note' },
  { key: 'files', label: '파일', icon: 'file' }, { key: 'journal', label: '일기', icon: 'journal' },
  { key: 'transactions', label: '거래', icon: 'wallet' }, { key: 'contacts', label: '연락처', icon: 'users' },
  { key: 'places', label: '장소', icon: 'pin' }
];

export function searchAll(q, filter = 'all') {
  const query = String(q || '').trim().toLowerCase();
  const d = store.data; const out = {};
  const hit = (...strs) => !query || strs.some(s => String(s || '').toLowerCase().includes(query));
  const push = (key, item) => { (out[key] = out[key] || []).push(item); };
  if (filter === 'all' || filter === 'events') d.events.filter(x => !x.deletedAt && hit(x.title, x.description, x.location, x.category)).forEach(e => push('events', { id: e.id, title: e.title, sub: `${e.start.replace('T', ' ')}${e.location ? ' · ' + e.location : ''}`, route: '#/calendar', intent: { openEvent: e.id, day: e.start.slice(0, 10) } }));
  if (filter === 'all' || filter === 'tasks') d.tasks.filter(x => !x.deletedAt && hit(x.title, x.notes, x.category, (x.tags || []).join(' '))).forEach(t => push('tasks', { id: t.id, title: t.title, sub: `${t.status === 'done' ? '완료' : t.dueDate ? '마감 ' + t.dueDate : '마감 없음'} · ${t.category || '일반'}`, route: '#/tasks', intent: { openTask: t.id } }));
  if (filter === 'all' || filter === 'projects') d.projects.filter(x => !x.deletedAt && hit(x.name, x.description)).forEach(p => push('projects', { id: p.id, title: p.name, sub: `${p.status} · ${p.priority}`, route: '#/projects', intent: { openProject: p.id } }));
  if (filter === 'all' || filter === 'goals') d.goals.filter(x => !x.deletedAt && hit(x.title, x.description)).forEach(g => push('goals', { id: g.id, title: g.title, sub: `${g.type} · ${g.deadline || ''}`, route: '#/goals', intent: { openGoal: g.id } }));
  if (filter === 'all' || filter === 'habits') d.habits.filter(x => !x.deletedAt && hit(x.name, x.description)).forEach(h => push('habits', { id: h.id, title: h.name, sub: h.target || '습관', route: '#/habits', intent: { openHabit: h.id } }));
  if (filter === 'all' || filter === 'notes') d.notes.filter(x => !x.deletedAt && hit(x.title, (x.blocks || []).map(b => b.text).join(' '), (x.tags || []).join(' '))).forEach(n => push('notes', { id: n.id, title: n.title, sub: (n.blocks || []).map(b => b.text).join(' ').slice(0, 50), route: '#/notes', intent: { openNote: n.id } }));
  if (filter === 'all' || filter === 'files') d.files.filter(x => !x.deletedAt && hit(x.name, x.description, (x.tags || []).join(' '))).forEach(f => push('files', { id: f.id, title: f.name, sub: `${f.type || 'file'} · ${f.description || ''}`, route: '#/library', intent: { openFile: f.id } }));
  if (filter === 'all' || filter === 'journal') d.journal.filter(x => !x.deletedAt && hit(x.title, x.content, x.moments, (x.tags || []).join(' '), x.date)).forEach(j => push('journal', { id: j.id, title: j.title || j.date, sub: `${j.date} ${j.mood || ''}`, route: '#/journal', intent: { openJournal: j.id } }));
  if (filter === 'all' || filter === 'transactions') d.transactions.filter(x => hit(x.memo, x.category, x.date, String(x.amount))).forEach(t => push('transactions', { id: t.id, title: `${t.memo || t.category} · ${fmtWon(t.amount)}`, sub: `${t.date} · ${t.type === 'expense' ? '지출' : t.type === 'income' ? '수입' : '용돈'} · ${t.category}`, route: '#/finance', intent: { openTx: t.id } }));
  if (filter === 'all' || filter === 'contacts') d.contacts.filter(x => !x.deletedAt && hit(x.name, x.description, x.relation, (x.tags || []).join(' '))).forEach(c => push('contacts', { id: c.id, title: c.name, sub: `${c.relation || '연락처'}${c.description ? ' · ' + c.description : ''}`, route: '#/people', intent: { openContact: c.id } }));
  if (filter === 'all' || filter === 'places') d.places.filter(x => !x.deletedAt && hit(x.name, x.address, x.description, x.notes)).forEach(p => push('places', { id: p.id, title: p.name, sub: p.address || '장소', route: '#/places', intent: { openPlace: p.id } }));
  return out;
}
export function countResults(grouped) { return Object.values(grouped).reduce((s, a) => s + a.length, 0); }
