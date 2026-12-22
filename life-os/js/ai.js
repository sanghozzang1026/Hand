// LIFE OS · AI Assistant engine — works offline: NL commands, data analysis, math, knowledge base, Wikipedia lookup, optional user API key
import { store } from './store.js';
import { uid, todayStr, addDays, startOfWeek, parseDate, timeToMinutes, minutesToTime, fmtTime12, fmtMDDOW, DOW_KR, fmtWon, esc, hashStr, pad, toDateStr } from './util.js';
import { evaluateMath, solveEquation, formatNumber, parseUnitQuery, convertUnits, lookupUnit } from './expr.js';

// ---------- text formatting for chat bubbles ----------
export function renderRich(text) {
  const lines = String(text || '').split('\n');
  let html = '', inList = false, inCode = false;
  const inline = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[\[(.+?)\]\]/g, '<span class="wiki-inline">$1</span>');
  for (const raw of lines) {
    let line = raw;
    if (/^```/.test(line.trim())) { inCode = !inCode; html += inCode ? '<pre class="ai-code">' : '</pre>'; continue; }
    if (inCode) { html += esc(line) + '\n'; continue; }
    if (/^\s*[-•*]\s+/.test(line)) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(line.replace(/^\s*[-•*]\s+/, ''))}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    if (/^###\s+/.test(line)) { html += `<h4>${inline(line.replace(/^###\s+/, ''))}</h4>`; continue; }
    if (/^##\s+/.test(line)) { html += `<h4>${inline(line.replace(/^##\s+/, ''))}</h4>`; continue; }
    if (!line.trim()) { html += '<div class="ai-gap"></div>'; continue; }
    html += `<p>${inline(line)}</p>`;
  }
  if (inList) html += '</ul>';
  if (inCode) html += '</pre>';
  return html;
}

// ---------- date/time NL parsing ----------
export function parseDateNL(text) {
  const t = text;
  if (/모레|모래/.test(t)) return addDays(todayStr(), 2);
  if (/글피/.test(t)) return addDays(todayStr(), 3);
  if (/내일/.test(t)) return addDays(todayStr(), 1);
  if (/어제/.test(t)) return addDays(todayStr(), -1);
  if (/오늘|지금|당장/.test(t)) return todayStr();
  let m = t.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = t.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (m) { const y = new Date().getFullYear(); let ds = `${y}-${pad(+m[1])}-${pad(+m[2])}`; if (ds < todayStr()) ds = `${y + 1}-${pad(+m[1])}-${pad(+m[2])}`; return ds; }
  m = t.match(/(다음\s*주|이번\s*주)?\s*(월|화|수|목|금|토|일)요일/);
  if (m) {
    const dow = ['일', '월', '화', '수', '목', '금', '토'].indexOf(m[2]);
    const base = todayStr(); const todayDow = parseDate(base).getDay();
    let diff = (dow - todayDow + 7) % 7;
    if (diff === 0 && !/이번\s*주/.test(t) && !/오늘/.test(t)) diff = 7;
    if (/다음\s*주/.test(m[1] || '')) { const sw = startOfWeek(base); let d = (dow + 6) % 7; return addDays(sw, 7 + d); }
    return addDays(base, diff);
  }
  return null;
}
export function parseTimeNL(text) {
  const t = text;
  let ap = null;
  if (/오전|아침|새벽/.test(t)) ap = 'am';
  if (/오후|점심|저녁|밤/.test(t)) ap = 'pm';
  let m = t.match(/(\d{1,2})\s*[:시]\s*(\d{1,2})\s*분?/);
  if (m) {
    let h = +m[1], mi = +m[2];
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (!ap && h >= 1 && h <= 6) h += 12;
    return { time: `${pad(h % 24)}:${pad(mi)}`, minutes: (h % 24) * 60 + mi, raw: m[0] };
  }
  m = t.match(/(\d{1,2})\s*시/);
  if (m) {
    let h = +m[1];
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (!ap && h >= 1 && h <= 6) h += 12;
    return { time: `${pad(h % 24)}:00`, minutes: (h % 24) * 60, raw: m[0] };
  }
  m = t.match(/(\d{1,2}):(\d{2})/);
  if (m) return { time: `${pad(+m[1])}:${m[2]}`, minutes: +m[1] * 60 + +m[2], raw: m[0] };
  if (/정오/.test(t)) return { time: '12:00', minutes: 720, raw: '정오' };
  return null;
}
export function parseDurationNL(text) {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(시간|분)\s*(?:동안)?/);
  if (m) return m[2] === '시간' ? Math.round(+m[1] * 60) : Math.round(+m[1]);
  return null;
}
function detectCategory(title) {
  if (/공부|숙제|시험|단어|수학|영어|과학|사회|복습|문제/.test(title)) return '공부';
  if (/축제|방탈출|소품|리허설/.test(title)) return '축제';
  if (/LIFE OS|코딩|개발|앱/.test(title)) return '프로젝트';
  if (/장보기|사기|정리|청소|빨래/.test(title)) return '생활';
  if (/운동|스트레칭|산책/.test(title)) return '건강';
  return '일반';
}
function detectExpenseCategory(title) {
  if (/떡볶이|마라탕|편의점|분식|밥|식사|커피|간식|라면|치킨|피자/.test(title)) return '식비';
  if (/버스|택시|지하철|기차|교통/.test(title)) return '교통';
  if (/노트|볼펜|문구|필통|책|학용품/.test(title)) return '학용품';
  if (/게임|스킨|굿즈|취미|영화|키보드/.test(title)) return '취미';
  return '기타';
}

// ---------- natural-language command parser ----------
export function parseCommand(text) {
  const t = text.trim();
  const date = parseDateNL(t);
  const time = parseTimeNL(t);
  const dur = parseDurationNL(t);
  let m;

  // delete
  if (/(삭제|지워|지우|없애|제거)(해|해줘|줘|\s?주세요)?\s*[.!]?$|^(삭제|지워)/.test(t)) {
    let target = t.replace(/(삭제|지워|지우|없애|제거)(해|해줘|줘|\s?주세요)?\s*[.!]?$/g, '').replace(/^(삭제|지워)\s*:?\s*/, '').replace(/(이|가|을|를|은|는)\s*$/, '').trim();
    if (target && target.length >= 2) {
      const matches = [];
      ['tasks', 'events', 'notes', 'projects', 'goals', 'contacts', 'places', 'journal'].forEach(coll => {
        var label = { tasks: '할 일', events: '일정', notes: '메모', projects: '프로젝트', goals: '목표', contacts: '연락처', places: '장소', journal: '일기' }[coll];
        store.data[coll].filter(x => !x.deletedAt && !x.example).forEach(x => { const nm = x.title || x.name || x.date || ''; if (nm && nm.toLowerCase().includes(target.toLowerCase())) matches.push({ coll, id: x.id, label, title: nm }); });
      });
      if (!matches.length) return { kind: 'none', hint: `"${target}"에 해당하는 항목을 찾지 못했어요.` };
      return { kind: 'delete', data: { items: matches.slice(0, 6) }, summary: matches.map(x => `[${x.label}] ${x.title}`).join('\n') };
    }
  }

  // memo
  if ((m = t.match(/^(?:메모|노트)\s*(?:추가|등록|저장|만들어|생성)\s*[:：]?\s*(.+)$/)) || (m = t.match(/^(.+?)\s*(?:을|를)?\s*(?:메모|노트)\s*(?:로\s*)?(?:추가|등록|저장|만들어|생성)(?:해|해줘|줘)?\s*[.!]?$/))) {
    const title = m[1].replace(/^(이거|이걸|이것)/, '').trim();
    if (title) return { kind: 'note', data: { title: title.slice(0, 50), text: title }, summary: `메모 제목: ${title.slice(0, 50)}` };
  }

  // habit check
  m = t.match(/^(.+?)\s*(?:습관|체크)\s*(?:체크|완료|했어|했음|달성|✓)?\s*(?:해|해줘|줘|처리)?\s*[.!]?$/);
  if (m && /(체크|완료|달성|했어)/.test(t)) {
    const target = m[1].replace(/(을|를|은|는|이|가)$/, '').replace(/(습관|체크)$/, '').trim();
    const habit = store.data.habits.find(h => !h.deletedAt && !h.example && (h.name.includes(target) || target.includes(h.name)));
    if (habit) return { kind: 'habit_check', data: { habitId: habit.id, name: habit.name }, summary: `습관 체크: ${habit.name} (오늘)` };
  }

  // transaction
  const moneyM = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(원|만원|천원)?/);
  if (moneyM && /(지출|수입|용돈|썼|샀|먹었|결제|받았|벌었)/.test(t)) {
    let amount = parseFloat(moneyM[1].replace(/,/g, ''));
    if (moneyM[2] === '만원') amount *= 10000; else if (moneyM[2] === '천원') amount *= 1000;
    const isIncome = /(수입|용돈|받았|벌었)/.test(t) && !/(지출|썼|샀|먹었|결제)/.test(t);
    let memo = t.replace(moneyM[0], ' ').replace(/(오늘|어제|내일)/g, ' ').replace(/(지출|수입|용돈|기록|추가|해줘|했어|받았어|썼어|결제했어|샀어|먹었어|원)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!memo) memo = isIncome ? '용돈' : '지출';
    const category = isIncome ? (/용돈/.test(t) ? '용돈' : '기타') : detectExpenseCategory(memo);
    const dstr = /어제/.test(t) ? addDays(todayStr(), -1) : todayStr();
    return { kind: 'transaction', data: { type: isIncome ? 'income' : 'expense', amount, category, memo, date: dstr }, summary: `${isExpenseLabel(isIncome)} ${fmtWon(amount)} · ${category} · ${memo} (${dstr})` };
  }

  // event
  const hasEventWord = /(일정|스케줄|약속|이벤트|미팅|회의)/.test(t);
  const hasAddVerb = /(추가|등록|만들어|생성|잡아|넣어|기억해)/.test(t);
  if ((hasEventWord && hasAddVerb) || (date && time && /(에|에\s)/.test(t) && /(추가|등록|만들어|잡아|넣어|해줘)/.test(t))) {
    let title = t
      .replace(/(\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일)/g, ' ')
      .replace(/(다음\s*주|이번\s*주)?\s*(월|화|수|목|금|토|일)요일/g, ' ')
      .replace(/(오늘|내일|모레|모래|글피|어제)/g, ' ')
      .replace(/(오전|오후|아침|점심|저녁|밤|새벽|정오)?\s*\d{1,2}\s*(?:시|:)\s*(?:\d{1,2}\s*분?)?/g, ' ')
      .replace(/(\d+(?:\.\d+)?)\s*(?:시간|분)\s*(?:동안)?/g, ' ')
      .replace(/(일정|스케줄|이벤트|약속|미팅|회의)/g, ' ')
      .replace(/(추가|등록|만들어|생성|잡아|넣어|기억해|해\s?줘|해|줘|주세요|에|에서)/g, ' ')
      .replace(/[.!?~]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!title) title = '새 일정';
    const dateStr = date || todayStr();
    const startTime = time ? time.time : '09:00';
    const duration = dur || (time ? 60 : 60);
    const endMin = Math.min(23 * 60 + 59, timeToMinutes(startTime) + duration);
    const allDay = !time && /(종일|하루종일)/.test(t);
    const ev = { title, start: `${dateStr}T${startTime}`, end: `${dateStr}T${minutesToTime(endMin)}`, allDay, color: '#2563EB', category: detectCategory(title), description: 'AI 비서로 추가', location: '', recurrence: 'none' };
    return { kind: 'event', data: ev, summary: `${fmtMDDOW(dateStr)} ${fmtTime12(startTime)} ~ ${fmtTime12(minutesToTime(endMin))} · ${title}` };
  }

  // task
  if (/(할\s?일|태스크)/.test(t) && hasAddVerb) {
    m = t.match(/(?:할\s?일|태스크)\s*(?:추가|등록|만들어|생성|기억해)\s*[:：]?\s*(.+)/) || t.match(/^(.+?)\s*(?:을|를|이|가)?\s*(?:할\s?일|태스크)\s*(?:로\s*)?(?:추가|등록|만들어|생성|기억해)/);
    let title = (m ? m[1] : '').replace(/(오늘|내일|모레|이번\s*주|다음\s*주)?\s*(월|화|수|목|금|토|일)요일/g, ' ').replace(/(오늘|내일|모레)/g, ' ').replace(/[.!?]+$/, '').trim();
    if (!title) title = '새 할 일';
    const due = date || todayStr();
    const priority = /(급해|급한|긴급|최우선)/.test(t) ? 'urgent' : /(중요|높음|높게)/.test(t) ? 'high' : 'medium';
    return { kind: 'task', data: { title, notes: '', priority, status: 'todo', dueDate: due, startDate: null, category: detectCategory(title), tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null }, summary: `${title} · 마감 ${due} · 우선순위 ${priority}` };
  }
  if ((m = t.match(/^(.+?)\s*(?:을|를)\s*(?:해야\s*해|해야\s*돼|해야겠다|해야겠어)\s*(?:줘|줄래)?\s*[.!]?$/)) && !hasEventWord) {
    const title = m[1].replace(/(오늘|내일|모레)/g, '').replace(/[.!?]+$/, '').trim();
    if (title && title.length >= 2) return { kind: 'task', data: { title, notes: '', priority: 'medium', status: 'todo', dueDate: date || todayStr(), startDate: null, category: detectCategory(title), tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null }, summary: `${title} · 마감 ${date || todayStr()}` };
  }
  return null;
}
function isExpenseLabel(isIncome) { return isIncome ? '수입' : '지출'; }

export function executeCommand(kind, data) {
  const d = store.data, now = new Date().toISOString();
  if (kind === 'task') {
    const task = { id: uid('tsk_'), ...data, createdAt: now, updatedAt: now };
    d.tasks.unshift(task); store.mutate(() => {}, 'task', `AI 비서로 할 일 추가: ${task.title}`, 'ai');
    return { text: `✅ 할 일을 추가했어요: **${task.title}** (마감 ${task.dueDate})`, route: '#/tasks' };
  }
  if (kind === 'tasks_bulk') {
    const items = data.items.map(it => ({ id: uid('tsk_'), notes: '', priority: 'medium', status: 'todo', startDate: null, category: detectCategory(it.title), tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null, createdAt: now, updatedAt: now, ...it }));
    d.tasks.unshift(...items); store.mutate(() => {}, 'task', `AI 비서로 할 일 ${items.length}개 추가`, 'ai');
    return { text: `✅ 할 일 ${items.length}개를 추가했어요.`, route: '#/tasks' };
  }
  if (kind === 'event') {
    const ev = { id: uid('evt_'), ...data, createdAt: now, updatedAt: now };
    d.events.unshift(ev); store.mutate(() => {}, 'event', `AI 비서로 일정 추가: ${ev.title}`, 'ai');
    return { text: `✅ 일정을 추가했어요: **${ev.title}** (${ev.start.replace('T', ' ')} ~ ${(ev.end || '').slice(11)})`, route: '#/calendar' };
  }
  if (kind === 'transaction') {
    const tx = { id: uid('txn_'), ...data, createdAt: now };
    d.transactions.unshift(tx); store.mutate(() => {}, 'transaction', `AI 비서로 ${data.type === 'income' ? '수입' : '지출'} 기록: ${data.memo} ${fmtWon(data.amount)}`, 'ai');
    return { text: `✅ ${data.type === 'income' ? '수입' : '지출'}을 기록했어요: **${data.memo}** ${fmtWon(data.amount)} (${data.category})`, route: '#/finance' };
  }
  if (kind === 'note') {
    const folder = d.folders.find(f => f.kind === 'note' && f.name === '빠른 메모' && !f.deletedAt) || d.folders.find(f => f.kind === 'note' && !f.deletedAt);
    const note = { id: uid('nte_'), title: data.title, folderId: folder ? folder.id : null, tags: ['AI 메모'], favorite: false, pinned: false, blocks: [{ id: uid('bl'), type: 'p', text: data.text, checked: false }], linkedEventId: null, linkedProjectId: null, linkedGoalId: null, attachments: [], snapshots: [], createdAt: now, updatedAt: now };
    d.notes.unshift(note); store.mutate(() => {}, 'note', `AI 비서로 메모 추가: ${note.title}`, 'ai');
    return { text: `✅ 메모를 저장했어요: **${note.title}**`, route: '#/notes' };
  }
  if (kind === 'habit_check') {
    const today = todayStr();
    const existing = d.habitLogs.find(l => l.habitId === data.habitId && l.date === today);
    if (existing) { d.habitLogs = d.habitLogs.filter(l => l !== existing); store.mutate(() => {}, 'habit', `습관 체크 해제: ${data.name}`, 'ai'); return { text: `↩️ 오늘 **${data.name}** 체크를 해제했어요.`, route: '#/habits' }; }
    d.habitLogs.push({ id: uid('hl'), habitId: data.habitId, date: today, done: true, createdAt: now });
    store.mutate(() => {}, 'habit', `습관 체크: ${data.name}`, 'ai');
    return { text: `✅ 오늘 **${data.name}** 습관을 체크했어요! 멋져요 💪`, route: '#/habits' };
  }
  if (kind === 'delete') {
    const removed = [];
    for (const it of data.items) {
      const coll = d[it.coll]; const idx = coll.findIndex(x => x.id === it.id); if (idx >= 0) { coll.splice(idx, 1); removed.push(`${it.label}: ${it.title}`); }
    }
    store.mutate(() => {}, 'delete', `AI 비서로 삭제: ${removed.join(', ')}`, 'ai');
    return { text: `🗑️ 삭제했어요:\n${removed.map(r => '- ' + r).join('\n')}` };
  }
  return { text: '알 수 없는 작업이에요.' };
}

// ---------- data queries ----------
function active(list) { return list.filter(x => !x.deletedAt); }
function overdueTasks() { const T = todayStr(); return active(store.data.tasks).filter(t => t.status !== 'done' && t.dueDate && t.dueDate < T); }
function todayTasks() { const T = todayStr(); return active(store.data.tasks).filter(t => t.dueDate === T); }
function eventsOn(dateStr) {
  const d = store.data; const list = [];
  active(d.events).forEach(ev => {
    const sd = ev.start.slice(0, 10); if (sd === dateStr) { list.push(ev); return; }
    if (ev.recurrence && ev.recurrence !== 'none' && sd < dateStr) {
      const diff = Math.round((parseDate(dateStr) - parseDate(sd)) / 86400000);
      if (ev.recurrence === 'daily') { list.push(ev); return; }
      if (ev.recurrence === 'weekly' && diff % 7 === 0) { list.push(ev); return; }
      if (ev.recurrence === 'monthly' && parseDate(sd).getDate() === parseDate(dateStr).getDate()) list.push(ev);
    }
  });
  return list.sort((a, b) => a.start.localeCompare(b.start));
}
function habitScheduled(h, dateStr) { const dow = parseDate(dateStr).getDay(); return h.frequency?.type === 'daily' || (h.frequency?.days || []).includes(dow); }
function habitDone(h, dateStr) { return store.data.habitLogs.some(l => l.habitId === h.id && l.date === dateStr && l.done); }
export function habitStreak(h) {
  let s = 0; let d = todayStr();
  if (!habitDone(h, d) || !habitScheduled(h, d)) d = addDays(d, -1);
  for (let i = 0; i < 400; i++) {
    if (!habitScheduled(h, d)) { d = addDays(d, -1); continue; }
    if (habitDone(h, d)) { s++; d = addDays(d, -1); } else break;
  }
  return s;
}
export function habitBestStreak(h) {
  const dates = [...new Set(store.data.habitLogs.filter(l => l.habitId === h.id && l.done).map(l => l.date))].sort();
  if (!dates.length) return 0;
  let best = 0, cur = 0, prev = null;
  const all = []; let d = dates[0]; const last = dates[dates.length - 1];
  while (d <= last) { if (habitScheduled(h, d)) all.push(d); d = addDays(d, 1); }
  const set = new Set(dates);
  all.forEach(ds => { if (set.has(ds)) { cur++; best = Math.max(best, cur); } else cur = 0; });
  return best;
}
function goalProgress(g) {
  if (g.milestones?.length) return Math.round(g.milestones.filter(m => m.done).length / g.milestones.length * 100);
  const tasks = active(store.data.tasks).filter(t => t.goalId === g.id);
  if (tasks.length) return Math.round(tasks.filter(t => t.status === 'done').length / tasks.length * 100);
  return g.status === 'achieved' ? 100 : 0;
}
function projectProgress(p) {
  const ts = active(store.data.tasks).filter(t => t.projectId === p.id);
  if (!ts.length) return p.status === 'done' ? 100 : 0;
  return Math.round(ts.filter(t => t.status === 'done').length / ts.length * 100);
}
export function todaySummaryText() {
  const T = todayStr(); const evs = eventsOn(T); const tks = todayTasks(); const od = overdueTasks();
  const habits = active(store.data.habits).filter(h => habitScheduled(h, T));
  const doneH = habits.filter(h => habitDone(h, T)).length;
  let out = `### ${fmtMDDOW(T)} 오늘의 브리핑\n`;
  out += evs.length ? `**일정 ${evs.length}개**\n` + evs.map(e => `- ${fmtTime12(e.start.slice(11, 16))} ${e.title}${e.location ? ' · ' + e.location : ''}`).join('\n') + '\n' : '**일정**: 오늘 등록된 일정이 없어요.\n';
  const openT = tks.filter(t => t.status !== 'done'), doneT = tks.filter(t => t.status === 'done');
  out += openT.length ? `**할 일 ${openT.length}개 남음** (완료 ${doneT.length}개)\n` + openT.map(t => `- ${t.title}${t.priority === 'urgent' ? ' 🔴' : t.priority === 'high' ? ' 🟠' : ''}`).join('\n') + '\n' : (tks.length ? `**할 일**: 오늘 할 일 ${doneT.length}개를 모두 끝냈어요! 🎉\n` : '**할 일**: 오늘 마감인 할 일이 없어요.\n');
  if (od.length) out += `**밀린 할 일 ${od.length}개**\n` + od.map(t => `- ${t.title} (${t.dueDate})`).join('\n') + '\n';
  out += `**습관**: ${habits.length ? `${doneH}/${habits.length} 완료` : '등록된 습관이 없어요.'}`;
  return out;
}
function weeklyStats() {
  const T = todayStr(); const sw = startOfWeek(T); const days = Array.from({ length: 7 }, (_, i) => addDays(sw, i));
  const d = store.data;
  const doneTasks = active(d.tasks).filter(t => t.completedAt && t.completedAt.slice(0, 10) >= sw && t.completedAt.slice(0, 10) <= addDays(sw, 6));
  const sessions = d.focusSessions.filter(s => s.startedAt.slice(0, 10) >= sw && s.startedAt.slice(0, 10) <= addDays(sw, 6));
  const focusMin = sessions.reduce((s, x) => s + (x.durationMin || 0), 0);
  const times = d.timeEntries.filter(t => t.date >= sw && t.date <= addDays(sw, 6));
  const timeMin = times.reduce((s, x) => s + x.minutes, 0);
  const byCat = {}; times.forEach(t => byCat[t.category] = (byCat[t.category] || 0) + t.minutes);
  const habits = active(d.habits); let hDone = 0, hSched = 0;
  habits.forEach(h => days.forEach(ds => { if (habitScheduled(h, ds) && ds <= T) { hSched++; if (habitDone(h, ds)) hDone++; } }));
  const notes = active(d.notes).filter(n => (n.updatedAt || n.createdAt || '').slice(0, 10) >= sw);
  const jr = d.journal.filter(j => j.date >= sw);
  const evs = days.reduce((s, ds) => s + eventsOn(ds).length, 0);
  return { sw, days, doneTasks, sessions, focusMin, timeMin, byCat, hDone, hSched, notes, jr, evs };
}
function spendReview(monthStr) {
  const d = store.data; const nowM = todayStr().slice(0, 7); const m = monthStr || nowM;
  const prevD = parseDate(m + '-01'); prevD.setMonth(prevD.getMonth() - 1); const pm = toDateStr(prevD).slice(0, 7);
  const cur = d.transactions.filter(t => t.date.slice(0, 7) === m);
  const prev = d.transactions.filter(t => t.date.slice(0, 7) === pm);
  const inc = cur.filter(t => t.type !== 'expense').reduce((s, t) => s + t.amount, 0);
  const exp = cur.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const pExp = prev.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const byCat = {}; cur.filter(t => t.type === 'expense').forEach(t => byCat[t.category] = (byCat[t.category] || 0) + t.amount);
  const budget = d.budgets.find(b => b.month === m);
  return { m, inc, exp, pExp, byCat, budget, prevExp: pExp };
}
function priorityScore(t) {
  const T = todayStr(); let s = 0;
  if (t.priority === 'urgent') s += 40; else if (t.priority === 'high') s += 25; else if (t.priority === 'medium') s += 10;
  if (t.dueDate) { const dd = Math.round((parseDate(t.dueDate) - parseDate(T)) / 86400000); if (dd < 0) s += 35 + Math.min(20, -dd * 3); else if (dd === 0) s += 28; else if (dd === 1) s += 18; else if (dd <= 3) s += 10; }
  if (t.status === 'in_progress') s += 6;
  return s;
}
function searchNotes(q) { return active(store.data.notes).filter(n => (n.title + ' ' + (n.blocks || []).map(b => b.text).join(' ')).toLowerCase().includes(q.toLowerCase())); }

export function answerDataQuery(text) {
  const t = text; const d = store.data; const T = todayStr();
  const has = re => re.test(t);

  // document summary
  if (/요약/.test(t) && /(문서|파일|pdf|txt|메모)/i.test(t)) {
    const files = active(d.files).filter(f => /(text|json|csv|markdown|plain)/i.test(f.type) || /\.(txt|csv|json|md)$/i.test(f.name));
    const target = files.find(f => t.includes(f.name.replace(/\.[^.]+$/, '')) || t.includes(f.name));
    return { kind: 'summarize', file: target || null, files };
  }

  // what can you do / greeting
  if (/^(안녕|하이|헬로|반가워|누구야|너는 누구|뭐 할 수|뭘 할 수|기능.*(알려|뭐)|도움말|help)/i.test(t.trim())) {
    return { text: `안녕! 나는 **LIFE OS AI 비서**야. 지금 **로컬 데이터 + 위키 지식 모드**로 동작 중이고, 이렇게 도와줄 수 있어:\n- **자연어로 추가**: "내일 오후 3시 수학 공부 일정 추가해줘", "할 일 추가: 방탈출 소비 점검", "오늘 지출 5500원 떡볶이", "메모 추가: 사야 할 것들"\n- **내 데이터 분석**: "오늘 요약", "밀린 할 일", "이번 주 분석", "이번 달 소비", "목표 계획", "우선순위", "프로젝트 현황", "메모 검색: 지구과학"\n- **계산·변환**: "2x+3=11", "sin(30)+sqrt(144)", "5 km를 m로", "100화씨는 섭씨로"\n- **지식 질문**: "지구 공전 속도가 뭐야?", "상대성이론 설명해줘" → 위키백과 실시간 조회\n\n변경 작업은 항상 **실행/취소 확인 카드**를 먼저 보여 줄게.` };
  }

  if (has(/오늘/) && has(/요약|브리핑|일정|할\s?일|어때|뭐|어떻게|알려/)) return { text: todaySummaryText() };
  if (has(/요약|브리핑/) && !has(/문서|파일/)) return { text: todaySummaryText() };

  if (has(/밀린|지연|오버듀|overdue|늦은/)) {
    const od = overdueTasks(); const pastEv = active(d.events).filter(e => e.start.slice(0, 10) < T && e.start.slice(0, 10) >= addDays(T, -7));
    let out = `### 밀린 할 일 ${od.length}개\n`;
    out += od.length ? od.sort((a, b) => priorityScore(b) - priorityScore(a)).map(x => `- **${x.title}** — 마감 ${x.dueDate} (${Math.abs(Math.round((parseDate(x.dueDate) - parseDate(T)) / 86400000))}일 지남${x.priority === 'urgent' ? ', 🔴 긴급' : x.priority === 'high' ? ', 🟠 높음' : ''})`).join('\n') : '- 밀린 할 일이 없어요. 완벽해! 🎉';
    out += `\n\n지난 7일 지난 일정: ${pastEv.length ? pastEv.slice(0, 5).map(e => e.title).join(', ') : '없음'}`;
    return { text: out };
  }

  if (has(/우선순위|뭐부터|먼저\s*해|집중할|중요한\s*일/)) {
    const open = active(d.tasks).filter(x => x.status !== 'done');
    if (!open.length) return { text: '할 일이 없어 등록된 작업이 없어요. 새 할 일을 추가해 보세요!' };
    const top = open.map(x => ({ x, s: priorityScore(x) })).sort((a, b) => b.s - a.s).slice(0, 5);
    return { text: `### 지금 먼저 할 일 TOP ${top.length}\n` + top.map((o, i) => `${i + 1}. **${o.x.title}** — ${o.x.dueDate ? (o.x.dueDate < T ? `⏰ ${o.x.dueDate} 지남` : o.x.dueDate === T ? '오늘 마감' : `${o.x.dueDate} 마감`) : '마감 없음'} · ${({ urgent: '긴급', high: '높음', medium: '보통', low: '낮음' }[o.x.priority] || '보통')}`).join('\n') + `\n\n점수 기준: 우선순위 + 마감 임박도 + 진행 중 여부` };
  }

  if (has(/이번\s*주|주간|주별|weekly|이번주/)) {
    const w = weeklyStats();
    const catLine = Object.entries(w.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}분`).join('\n') || '- 기록 없음';
    return { text: `### 이번 주 활동 분석 (${w.sw} ~)\n- 완료한 할 일: **${w.doneTasks.length}개**\n- 예정/지난 일정: **${w.evs}개**\n- 습관 달성률: **${w.hSched ? Math.round(w.hDone / w.hSched * 100) : 0}%** (${w.hDone}/${w.hSched})\n- 집중 세션: **${w.sessions.length}회 · ${w.focusMin}분**\n- 시간 기록: **${w.timeMin}분**\n- 작성/수정한 메모: **${w.notes.length}개** · 일기: **${w.jr.length}편**\n\n**활동 카테고리별 시간**\n${catLine}` };
  }

  if (has(/지출|소비|재정|예산|돈\s*썼|이번\s*달\s*얼마/)) {
    const r = spendReview();
    const top = Object.entries(r.byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const diff = r.exp - r.prevExp;
    return { text: `### ${r.m.slice(0, 4)}년 ${+r.m.slice(5)}월 소비 리뷰\n- 수입: **${fmtWon(r.inc)}**\n- 지출: **${fmtWon(r.exp)}**\n- 남은 돈: **${fmtWon(r.inc - r.exp)}**\n- 지난달 지출: ${fmtWon(r.prevExp)} (${diff === 0 ? '동일' : diff > 0 ? `${fmtWon(diff)} 더 씀` : `${fmtWon(-diff)} 덜 씀`})\n- 예산: ${r.budget ? `${fmtWon(r.budget.amount)} 중 ${Math.round(r.exp / r.budget.amount * 100)}% 사용 (남은 예산 ${fmtWon(Math.max(0, r.budget.amount - r.exp))})` : '설정 안 됨'}\n\n**카테고리별 지출**\n${top.length ? top.map(([k, v]) => `- ${k}: ${fmtWon(v)} (${Math.round(v / (r.exp || 1) * 100)}%)`).join('\n') : '- 기록 없음'}` };
  }

  if (has(/목표/)) {
    const gs = active(d.goals).filter(g => g.status !== 'archived');
    if (!gs.length) return { text: '등록된 목표가 없어요. 목표를 추가해 보세요!' };
    let out = '### 목표 현황\n';
    gs.forEach(g => {
      const p = goalProgress(g); const next = (g.milestones || []).find(m => !m.done);
      out += `- **${g.title}** — ${p}% (${g.status === 'achieved' ? '🏆 달성' : `마감 ${g.deadline || '없음'}`})${next ? ` · 다음 단계: ${next.title}` : ''}\n`;
    });
    if (has(/계획|어떻게|전략|조언/)) out += '\n### 목표 달성 계획 제안\n' + gs.filter(g => g.status !== 'achieved').slice(0, 3).map(g => {
      const left = g.milestones?.filter(m => !m.done) || [];
      const dday = g.deadline ? Math.max(0, Math.round((parseDate(g.deadline) - parseDate(T)) / 86400000)) : null;
      return `**${g.title}** ${dday != null ? `(D-${dday})` : ''}\n` + (left.length ? left.map((m, i) => `  ${i + 1}. ${m.title} — ${dday != null ? `${Math.max(1, Math.floor(dday / left.length))}일 안에 처리` : '이번 주 안에'}`).join('\n') : '  - 마일스톤을 잘게 나눠 주 2개씩 처리해 보세요.');
    }).join('\n\n');
    return { text: out };
  }

  if (has(/프로젝트/)) {
    const ps = active(d.projects).filter(p => !p.archived);
    if (!ps.length) return { text: '진행 중인 프로젝트가 없어요.' };
    return { text: '### 프로젝트 현황\n' + ps.map(p => { const pct = projectProgress(p); const ts = active(d.tasks).filter(x => x.projectId === p.id); const open = ts.filter(x => x.status !== 'done').length; return `- **${p.name}** — ${pct}% · ${p.status} · 남은 작업 ${open}개${p.endDate ? ` · 마감 ${p.endDate}` : ''}`; }).join('\n') };
  }

  if (has(/습관/)) {
    const hs = active(d.habits);
    if (!hs.length) return { text: '등록된 습관이 없어요.' };
    const T2 = todayStr();
    return { text: '### 습관 현황\n' + hs.map(h => `- **${h.name}** — 오늘 ${habitScheduled(h, T2) ? (habitDone(h, T2) ? '✅ 완료' : '⬜ 미완료') : '예정 없음'} · 현재 연속 ${habitStreak(h)}일 · 최고 ${habitBestStreak(h)}일`).join('\n') };
  }

  if (has(/집중|포모도로|focus/)) {
    const T2 = todayStr(); const sw = startOfWeek(T2);
    const todayS = d.focusSessions.filter(s => s.startedAt.slice(0, 10) === T2);
    const weekS = d.focusSessions.filter(s => s.startedAt.slice(0, 10) >= sw);
    return { text: `### 집중 시간 통계\n- 오늘: **${todayS.reduce((s, x) => s + x.durationMin, 0)}분** (${todayS.length}세션)\n- 이번 주: **${weekS.reduce((s, x) => s + x.durationMin, 0)}분** (${weekS.length}세션)\n- 전체 세션: ${d.focusSessions.length}회` };
  }

  if (has(/시간\s*기록|시간\s*통계|시간\s*사용/)) {
    const w = weeklyStats(); const cat = Object.entries(w.byCat).sort((a, b) => b[1] - a[1]);
    return { text: `### 이번 주 시간 사용 (${w.timeMin}분)\n` + (cat.length ? cat.map(([k, v]) => `- ${k}: ${v}분 (${Math.round(v / (w.timeMin || 1) * 100)}%)`).join('\n') : '- 기록 없음') };
  }

  if (has(/통계|분석|리포트|대시보드\s*요약/)) {
    const w = weeklyStats();
    return { text: `### 통합 분석\n- 완료 할 일(주): **${w.doneTasks.length}개**\n- 습관 달성률(주): **${w.hSched ? Math.round(w.hDone / w.hSched * 100) : 0}%**\n- 집중 시간(주): **${w.focusMin}분**\n- 활동 시간(주): **${w.timeMin}분**\n- 일정(주): **${w.evs}개**\n- 메모: ${active(d.notes).length}개 · 파일: ${active(d.files).length}개 · 일기: ${d.journal.length}편` };
  }

  if (has(/(메모|노트).*(검색|찾|알려|뭐)|검색.*(메모|노트)/)) {
    const q = t.replace(/(메모|노트|검색|찾아줘|찾아|알려줘|에\s*대해|관련|내용|:)/g, '').trim();
    const res = q ? searchNotes(q) : active(d.notes).slice(0, 5);
    if (!res.length) return { text: `"${q}"와 관련된 메모를 찾지 못했어요.` };
    let out = `### 메모 ${res.length}개\n` + res.slice(0, 5).map(n => `- **${n.title}** — ${(n.blocks || []).map(b => b.text).join(' ').slice(0, 60)}…`).join('\n');
    if (res.length === 1 || has(/요약/)) { const first = res[0]; out += `\n\n### 「${first.title}」 요약\n` + summarizeText((first.blocks || []).map(b => b.text).join('\n'), 3); }
    return { text: out };
  }

  if (has(/파일|문서|라이브러리/) && has(/검색|찾|목록|뭐가|알려/)) {
    const fs = active(d.files);
    if (!fs.length) return { text: '라이브러리에 저장된 파일이 없어요. 파일을 업로드해 보세요!' };
    return { text: `### 라이브러리 파일 ${fs.length}개\n` + fs.slice(0, 8).map(f => `- **${f.name}** (${f.type || '파일'})`).join('\n') };
  }

  // search notes/files fallback for "검색: xxx"
  if (has(/^(검색|찾아)\s*[:：]?\s*/)) {
    const q = t.replace(/^(검색|찾아)\s*[:：]?\s*/, '').trim();
    if (q) return { kind: 'global_search', q };
  }
  return null;
}

// ---------- extractive summarizer ----------
export function summarizeText(text, maxSentences = 4) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  if (!clean) return '내용이 비어 있어요.';
  const sentences = clean.split(/(?<=[.!?。])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 8);
  if (sentences.length <= maxSentences) return sentences.map(s => '- ' + s).join('\n') || '- ' + clean.slice(0, 200);
  const freq = {};
  clean.toLowerCase().replace(/[^가-힣a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2).forEach(w => freq[w] = (freq[w] || 0) + 1);
  const scored = sentences.map((s, i) => ({ s, i, score: s.split(/\s+/).reduce((sum, w) => sum + (freq[w.toLowerCase().replace(/[^가-힣a-z0-9]/g, '')] || 0), 0) / Math.sqrt(s.length + 1) }));
  return scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.i - b.i).map(x => '- ' + x.s).join('\n');
}

// ---------- built-in knowledge base ----------
const KB = [
  { keys: ['지구 공전 속도', '공전 속도', '지구가 태양 둘레', '공전'], title: '지구의 공전 속도', body: '지구는 태양 둘레를 약 **29.8 km/s** (시속 약 10만 7,000 km)의 속도로 돌고 있어. 공전 주기는 약 **365.256일**(항성년)이고, 평균 거리는 약 1억 4,960만 km(1 AU)야.\n- 초속 30 km ≈ 1초에 서울에서 부산(약 325 km)까지 가는 거리의 1/10\n- 지구 표면의 자전 속도는 적도에서 약 465 m/s야 (위도가 높을수록 느려져)\n- 태양계 전체가 은하 중심을 도는 속도는 약 220 km/s 정도야' },
  { keys: ['상대성이론', '상대성 이론', '특수상대성', '일반상대성'], title: '상대성이론', body: '**상대성이론**은 아인슈타인이 1905년(특수)과 1915년(일반)에 발표한 물리학 이론이야.\n- **특수상대성이론**: 진공에서 빛의 속도는 누가 측정하든 항상 일정(c ≈ 299,792 km/s). 그래서 빠르게 움직이는 물체는 시간이 느려지고(시간 지연) 길이가 줄어들며 질량이 커지는 것처럼 보여. 유명한 공식 E=mc²도 여기서 나와.\n- **일반상대성이론**: 중력은 질량이 시공간을 휘어지게 해서 생기는 효과라고 설명해. 질량이 큰 물체 주변에서는 빛이 휘고 시간이 더 느리게 흘러.\n- 실제 증거: GPS 위성의 시간 보정(하루 약 38마이크로초), 수성의 근일점 이동, 1919년 일식 때 별빛 휘어짐 관측, 중력파 검출(2015), 블랙홀 그림자 촬영(2019).' },
  { keys: ['블랙홀'], title: '블랙홀', body: '**블랙홀**은 중력이 너무 강해서 빛조차 빠져나올 수 없는 천체야.\n- 경계를 **사건의 지평선**이라고 하고, 그 안에서는 탈출 속도가 빛의 속도보다 커져.\n- 블랙홀의 크기는 질량에 비례해. 태양 질량 블랙홀의 슈바르츠실트 반지름은 약 3 km야.\n- 우리 은하 중심에는 태양 질량의 약 400만 배인 궁수자리 A* 블랙홀이 있고, 2019년 M87*, 2022년 우리 은하 블랙홀의 그림자가 실제로 촬영됐어.' },
  { keys: ['빅뱅', '우주의 나이', '우주 탄생'], title: '빅뱅 이론', body: '**빅뱅 이론**은 약 **138억 년 전** 아주 작고 뜨거운 상태에서 우주가 팽창하기 시작했다는 이론이야.\n- 증거: 은하들이 멀어지는 속도(허블 법칙), 우주 배경 복사(2.725 K), 수소·헬륨의 비율, 오래된 별과 은하의 분포\n- 우주는 팽창 중이고, 최근 관측상 팽창 속도가 빨라지는 **가속 팽창**이 확인돼(암흑 에너지).' },
  { keys: ['태양계', '행성', '태양'], title: '태양계', body: '태양계는 태양과 8개 행성, 왜소행성, 위성, 소행성, 혜성 등으로 이루어져 있어.\n- 수성 → 금성 → 지구 → 화성(암석 행성) → 목성 → 토성 → 천왕성 → 해왕성(가스/얼음 행성)\n- 태양은 태양계 질량의 약 99.86%를 차지하고, 표면 온도는 약 5,500°C, 중심은 약 1,500만°C야.\n- 태양 빛이 지구까지 오는 데는 약 8분 20초가 걸려.' },
  { keys: ['판 구조론', '판구조론', '대륙 이동'], title: '판 구조론', body: '**판 구조론**은 지구의 암석권이 여러 개의 판으로 나뉘어 느리게 움직인다는 이론이야.\n- 판의 경계: 발산형 경계(해령, 예: 대서양 중앙 해령), 수렴형 경계(해구·습곡산맥, 예: 안데스산맥), 보존형 경계(변환 단층, 예: 산안드레아스 단층)\n- 판은 1년에 수 cm 정도 움직여(손톱이 자라는 속도와 비슷해).\n- 지진과 화산의 대부분은 판 경계에서 일어나.' },
  { keys: ['지진', '진도', '규모'], title: '지진', body: '**지진**은 지구 내부에 쌓인 에너지가 암석이 갈라지거나 미끄러지면서(단층) 방출되어 땅이 흔들리는 현상이야.\n- **규모(Magnitude)**: 지진이 방출한 에너지의 크기 (로히터/모멘트 규모). 규모 1 증가 = 에너지 약 32배\n- **진도(Intensity)**: 사람이 느끼는 흔들림의 정도 (우리나라는 I~XII)\n- 지진파: P파(종파, 먼저 도착), S파(횡파, 뒤에 도착), 표면파\n- 대비: 건물 안에서는 책상 아래로 몸을 숨기고, 흔들림이 멈추면 계단으로 대피해.' },
  { keys: ['화산'], title: '화산', body: '**화산**은 마그마가 지표로 분출해 쌓인 지형이야. 판이 수렴하는 경계(섭입대)와 발산 경계, 그리고 판 내부의 열점에서 주로 생겨.\n- 마그마가 점성이 높으면 폭발적인 분출(용암 돔, 화쇄류), 낮으면 유동성이 큰 용암이 흘러.\n- 화산재는 항공기 엔진을 멈출 수 있고, 대량 분출 시 일시적으로 지구 기온을 낮춰.' },
  { keys: ['오로라'], title: '오로라', body: '**오로라**는 태양에서 온 대전된 입자(태양풍)가 지구 자기장에 이끌려 극지방 상층 대기(약 100~300 km)의 산소·질소와 충돌하며 내는 빛이야.\n- 산소는 초록색(약 557.7 nm)이나 높은 고도에서 빨간색, 질소는 보라·분홍색 빛을 내.\n- 고위도 지역(노르웨이, 아이슬란드, 캐나다 등)에서 잘 보여.' },
  { keys: ['대기권', '대기', '성층권', '대류권', '오존층'], title: '지구 대기권', body: '대기권은 높이에 따라 구분해.\n- **대류권** (0~약 11 km): 날씨 현상 대부분이 여기서 일어나. 높이 올라갈수록 기온이 낮아져.\n- **성층권** (약 11~50 km): 오존층이 있어 자외선을 막아 줘. 기온이 높아져.\n- **중간권** (50~85 km): 유성이 타는 곳, 가장 춥다.\n- **열권** (85~600 km): 오로라, 인공위성이 도는 곳, 기온이 다시 높아져.\n- **외기권** (600 km~): 대기가 희박해 우주와 이어져.' },
  { keys: ['온실효과', '지구 온난화', '기후변화', '기후 변화'], title: '온실효과와 지구 온난화', body: '**온실효과**는 대기 중 이산화탄소·메탄·수증기 등 온실 기체가 지표에서 나가는 복사열을 흡수해 지구를 따뜻하게 붙잡아 두는 현상이야. 덕분에 지구 평균 기온은 약 15°C로 유지돼(없으면 -18°C).\n- 문제는 인간 활동으로 온실 기체가 너무 빠르게 늘어난 것: 산업화 이후 지구 평균 기온이 약 1.1~1.2°C 상승했어.\n- 영향: 폭염·홍수·가뭄 증가, 빙하·해빙 감소, 해수면 상승(약 20 cm/100년), 생태계 변화\n- 대응: 재생에너지, 에너지 절약, 탄소 중립' },
  { keys: ['인공위성', '궤도', '정지궤도'], title: '인공위성', body: '**인공위성**은 지구 주위를 도는 인공 물체야.\n- **저궤도(LEO, 200~2,000 km)**: 국제우주정거장(약 400 km), 관측위성, 스타링크. 속도 약 7.8 km/s, 한 바퀴 약 90분\n- **정지궤도(GEO, 약 35,786 km)**: 지구 자전과 같은 속도로 돌아 한 곳에 머물러 보여 — 통신·기상위성에 쓰여\n- **중궤도(MEO, 약 20,200 km)**: GPS 위성\n- 우리나라 기상위성 천리안은 정지궤도에서 한반도를 24시간 관측해.' },
  { keys: ['국제우주정거장', 'iss', '우주정거장'], title: '국제우주정거장(ISS)', body: '국제우주정거장(ISS)은 지표 위 약 **400 km**에서 도는 실험실이야.\n- 속도 약 7.66 km/s, 하루에 지구를 약 16바퀴 돌아 (90분에 한 바퀴)\n- 1998년 첫 모듈 발사, 2000년부터 사람이 계속 거주 중\n- 미·러·일·유럽·캐나다 등이 운영하고, 보통 7명 안팎의 우주비행사가 근무해.' },
  { keys: ['탈출속도', '탈출 속도', '우주 속도'], title: '탈출속도', body: '**탈출속도**는 물체가 중력권을 벗어나는 데 필요한 최소 속도야.\n- 지구 표면 탈출속도: 약 **11.2 km/s** (제2우주속도)\n- 지구 저궤도에 도는 속도(제1우주속도): 약 7.9 km/s\n- 태양계를 벗어나는 제3우주속도: 지구에서 약 16.7 km/s\n- 블랙홀은 탈출속도가 빛보다 커서 빛도 빠져나오지 못해.' },
  { keys: ['중력', '만유인력', '뉴턴 운동', '관성의 법칙'], title: '중력과 뉴턴 운동 법칙', body: '**만유인력 법칙**: 두 물체 사이의 중력은 질량의 곱에 비례하고 거리의 제곱에 반비례해 (F = G·m₁·m₂ / r²).\n- **뉴턴 운동 제1법칙(관성)**: 힘이 없으면 물체는 원래 상태를 유지해.\n- **제2법칙**: F = ma (힘 = 질량 × 가속도)\n- **제3법칙**: 작용과 반작용은 크기가 같고 방향이 반대야.\n- 지구 중력가속도는 약 9.8 m/s²야.' },
  { keys: ['전자기파', '전자기 스펙트럼', '빛의 속도'], title: '전자기파', body: '**전자기파**는 전기장과 자기장이 진동하며 전파되는 파동이야. 진공에서 모두 빛의 속도(약 299,792 km/s)로 나아가.\n- 파장이 긴 순서: 전파 → 마이크로파 → 적외선 → 가시광선 → 자외선 → X선 → 감마선\n- 가시광선은 380~750 nm 정도로 아주 좁은 영역이야.\n- 천문학에서는 전파·적외선·X선 망원경으로 우주의 다양한 모습을 관측해.' },
  { keys: ['광년', '은하수', '은하'], title: '광년과 은하수', body: '**1 광년**은 빛이 1년 동안 가는 거리로 약 **9.46조 km**야.\n- 태양에서 가장 가까운 별(프록시마 센타우리)까지 약 4.24 광년\n- 우리 은하(은하수)는 지름 약 10만 광년, 별 약 1,000~4,000억 개가 있는 막대나선은하야.\n- 태양은 은하 중심에서 약 2.6만 광년 떨어져 있고, 은하를 한 바퀴 도는 데 약 2.3억 년 걸려.' },
  { keys: ['초고층', '마천루', '내진 설계', '댐퍼', '구조'], title: '초고층 건축과 내진 설계', body: '초고층 건물은 바람과 지진에 견디기 위해 여러 기술을 써.\n- **코어 구조**: 가운데 철근콘크리트 코어가 하중을 지지\n- **아웃리거 시스템**: 코어와 외곽 기둥을 연결해 건물 전체 강성을 높여\n- **질량 댐퍼(TMD)**: 건물 꼭대기에 큰 추를 달아 흔들림을 상쇄 (예: 타이베이 101)\n- **유체 점성 댐퍼**: 피스톤이 오일을 밀어 진동 에너지를 소멸\n- **면진(제진) 구조**: 건물과 기초 사이에 탄성 받침을 넣어 지진 흔들림을 줄여\n- 대표 사례: 부르즈 할리파(828 m), 롯데월드타워(555 m), 2020년대에는 1 km급 설계도 논의돼.' },
  { keys: ['자전', '지구의 자전', '낮과 밤', '자전축'], title: '지구의 자전', body: '지구는 서쪽에서 동쪽으로 **약 23시간 56분**(항성일)에 한 바퀴 자전해.\n- 적도 자전 속도 약 465 m/s, 위도 60°에서는 약 232 m/s\n- 자전축이 공전 궤도면에 대해 약 23.5° 기울어져 있어 계절이 생겨.\n- 자전 방향은 북극에서 봤을 때 반시계 방향이야.' },
  { keys: ['javascript', '자바스크립트', 'html', 'css', '파이썬', 'python', '코딩'], title: '코딩 기초', body: '코딩 언어별 핵심이야.\n- **HTML**: 웹의 구조 (`<div>`, `<button>`, `<canvas>`)\n- **CSS**: 스타일 (flex, grid, `var(--accent)`)\n- **JavaScript**: 동작. `document.querySelector`, `localStorage`, `addEventListener`, `import/export` 모듈\n- **Python**: 간결한 문법. `for i in range(5):`, 리스트, `def`, pandas 등 라이브러리가 강해\n- **TypeScript**: JavaScript에 타입을 더한 언어\n\n궁금한 문법을 물어보면 예제와 함께 설명해 줄게!' },
  { keys: ['세종대왕', '세종', '한글 창제', '훈민정음'], title: '세종대왕', body: '**세종대왕**(1397~1450)은 조선 제4대 왕(재위 1418~1450)이야.\n- **훈민정음(한글)**을 1443년에 창제하고 1446년에 반포했어.\n- 과학 기술을 장려해 **측우기, 자격루(물시계), 앙부일구(해시계), 천문 관측기기(칠정산)**를 만들게 했어.\n- 집현전을 통해 학문을 장려했고, **4군 6진**을 개척해 북방 영토를 넓혔어(최윤덕·김종서).\n- 『농사직설』 편찬으로 농업 기술도 정리했지.' },
  { keys: ['이순신', '임진왜란', '명량', '한산도'], title: '이순신 장군과 임진왜란', body: '**이순신**(1545~1598)은 임진왜란(1592~1598) 때 조선 수군을 이끈 명장이야.\n- 1592년 **한산도 대첩**, 1597년 **명량 대첩**(13척으로 300여 척에 맞섬), 1598년 **노량 해전**에서 전사했어.\n- 거북선과 판옥선을 활용한 수군 지휘, 『난중일기』를 남겼어.\n- 풍전등화의 조선을 지킨 전쟁 영웅으로, 노량 해전에서 "적이 동쪽으로 가면 두려워할 것 없다"는 말을 남긴 것으로 전해져.' }
];
function matchKB(text) {
  const t = text.toLowerCase().replace(/\s+/g, ' ');
  let best = null, bestScore = 0;
  KB.forEach(e => { let s = 0; e.keys.forEach(k => { if (t.includes(k.toLowerCase())) s += k.length; }); if (s > bestScore) { bestScore = s; best = e; } });
  return bestScore >= 2 ? best : null;
}

// ---------- Wikipedia REST lookup ----------
export function cleanQuestion(raw) {
  let q = String(raw).trim().replace(/[?？!。.]+$/g, '');
  q = q.replace(/^(혹시|저기|근데|그런데)\s*/g, '');
  q = q.replace(/(에\s*대해|에\s*대한|대해|대한)\s*(알려줘|설명해줘|알려|설명|요약해줘|정리해줘|궁금해)?\s*$/g, '');
  q = q.replace(/(이|가|은|는|을|를)?\s*(뭐야|뭔가요|뭐임|뭐예요|무엇인가요|무엇인가|무엇이야|라고\s*해|란|이란|인가요|인가|인지|어때|어떻게\s*돼|알려줘|설명해줘|요약해줘|정리해줘|궁금해|알려주세요|설명해주세요)\s*$/g, '');
  q = q.replace(/^(왜|어떻게|언제)\s+/, '');
  q = q.replace(/(에\s*대해|에\s*대한|에\s*관해|에\s*관한)$/g, '').trim();
  return q.trim();
}
async function fetchWithTimeout(url, ms = 7000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal, headers: { 'Accept': 'application/json' } }); }
  finally { clearTimeout(t); }
}
export async function wikiLookup(rawQuery) {
  const rawQ = String(rawQuery || '').trim();
  const q = cleanQuestion(rawQ);
  if (!q) return null;
  const summary = async (lang, title) => {
    try {
      const r = await fetchWithTimeout(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`);
      if (!r.ok) return null;
      const sum = await r.json();
      if (!sum || !sum.extract || sum.type === 'disambiguation') return null;
      return { title: sum.title, extract: sum.extract, url: sum.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(sum.title || title)}`, lang, thumb: sum.thumbnail?.source || null };
    } catch (e) { return null; }
  };
  // 1) direct REST summary lookup (handles redirects, e.g. "세종대왕" → "세종") — no search API needed
  const candidates = [q];
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1) { candidates.push(words.slice(0, -1).join(' ')); candidates.push(words[0]); }
  const stripped = q.replace(/(의|에\s?대한|에\s?관한)?\s*(업적|역사|특징|원리|개념|정의|종류|원인|결과|영향|사례|장단점|차이점?)$/g, '').trim();
  if (stripped && stripped !== q && stripped.length >= 2) candidates.unshift(stripped);
  const seen = new Set();
  for (const c of candidates) {
    if (!c || seen.has(c)) continue; seen.add(c);
    const r = await summary('ko', c);
    if (r) return r;
  }
  // 2) English Wikipedia summary fallback (useful for English queries or untranslated topics)
  for (const c of candidates.slice(0, 2)) {
    const r = await summary('en', c);
    if (r) return r;
  }
  // 3) MediaWiki search API fallback (when reachable) — ko then en
  for (const lang of ['ko', 'en']) {
    try {
      const sr = await fetchWithTimeout(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*&srlimit=1`);
      if (!sr.ok) continue;
      const sj = await sr.json();
      const title = sj?.query?.search?.[0]?.title;
      if (!title) continue;
      const r = await summary(lang, title);
      if (r) return r;
    } catch (e) { /* try next */ }
  }
  return null;
}

// ---------- optional external AI (user-supplied key, stored only locally) ----------
export function aiModeLabel() {
  const ai = store.settings.ai || {};
  if (ai.apiKey && ai.endpoint) return '사용자 AI API 연결됨';
  return '로컬 데이터 + 위키 지식 모드';
}
function dataContextString() {
  const T = todayStr(); const d = store.data;
  const lines = [];
  lines.push(`오늘: ${fmtMDDOW(T)}`);
  lines.push(`오늘 일정: ${eventsOn(T).map(e => `${e.start.slice(11, 16)} ${e.title}`).join(', ') || '없음'}`);
  lines.push(`오늘 할 일: ${todayTasks().map(t => `${t.title}[${t.status}]`).join(', ') || '없음'}`);
  lines.push(`밀린 할 일: ${overdueTasks().map(t => t.title).join(', ') || '없음'}`);
  lines.push(`목표: ${active(d.goals).filter(g => g.status !== 'archived').map(g => `${g.title} ${goalProgress(g)}%`).join(', ') || '없음'}`);
  lines.push(`프로젝트: ${active(d.projects).filter(p => !p.archived).map(p => `${p.name} ${projectProgress(p)}%`).join(', ') || '없음'}`);
  lines.push(`노트 제목: ${active(d.notes).slice(0, 12).map(n => n.title).join(', ') || '없음'}`);
  const s = spendReview(); lines.push(`이번 달 수입 ${s.inc}원, 지출 ${s.exp}원, 예산 ${s.budget?.amount || 0}원`);
  return lines.join('\n');
}
async function callExternalAI(text) {
  const ai = store.settings.ai;
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 30000);
    const res = await fetch(ai.endpoint, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${ai.apiKey}` },
      body: JSON.stringify({ model: ai.model || 'gpt-4o-mini', messages: [{ role: 'system', content: `너는 LIFE OS 개인 비서야. 사용자의 로컬 데이터 요약을 참고해서 한국어로 친절하고 정확하게 답해.\n\n[사용자 데이터]\n${dataContextString()}` }, { role: 'user', content: text }], temperature: 0.4 })
    });
    clearTimeout(to);
    if (!res.ok) return null;
    const j = await res.json();
    return j?.choices?.[0]?.message?.content || null;
  } catch (e) { return null; }
}

// ---------- main entry ----------
export async function askAI(input) {
  const text = String(input || '').trim();
  if (!text) return null;

  // 1) natural language command (mutation → confirmation card)
  const cmd = parseCommand(text);
  if (cmd) {
    if (cmd.kind === 'none') return { text: cmd.hint };
    const card = { kind: cmd.kind, data: cmd.data, summary: cmd.summary, status: 'pending' };
    const lead = cmd.kind === 'delete' ? '이 항목들을 삭제할까? 삭제하면 되돌리기 어려워. 확인해 줘!' : cmd.kind === 'habit_check' ? '오늘 이 습관을 체크할까?' : '이렇게 등록할까? 아래 **실행** 버튼을 누르면 저장돼.';
    return { text: lead + `\n\n\`\`\`\n${cmd.summary}\n\`\`\``, card };
  }

  // 2) equation / math
  const eqText = text.replace(/^(계산|풀어줘|방정식|수식)\s*[:：]?\s*/, '').replace(/[?？]/g, '').trim();
  const mathLike = /^[0-9a-zA-Z+\-*/^%().,\s=√²³π]+$/.test(eqText) && /[0-9]/.test(eqText) && /[+\-*/^%=!]|sin|cos|tan|log|ln|sqrt|abs|exp/.test(eqText);
  if (mathLike && !/[ㄱ-ㅎ가-힣]/.test(eqText)) {
    if (eqText.includes('=') && /x/i.test(eqText)) {
      const r = solveEquation(eqText.replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3'));
      if (r && 'x' in r) return { text: `### 방정식 풀이\n\`${eqText}\`\n\n**x = ${formatNumber(r.x)}**\n\n확인: 양변 대입해도 성립해.` };
      if (r && r.infinite) return { text: '항등식이야. 모든 x에 대해 성립해.' };
      if (r && r.none) return { text: '해가 없는 방정식이야.' };
    }
    const ev = evaluateMath(eqText.replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3'));
    if (ev.ok) return { text: `### 계산 결과\n\`${eqText}\` = **${formatNumber(ev.value)}**` };
    if (eqText.length > 2) return { text: `계산하려고 했는데 이 식은 해석하지 못했어: ${ev.error}\n예: \`(12+8)*3/4\`, \`sqrt(144)+2^10\`, \`sin(30)\` (삼각함수는 도 단위)` };
  }
  if (/^(계산|수식)\s*[:：]/.test(text)) {
    const ev = evaluateMath(text.replace(/^(계산|수식)\s*[:：]\s*/, ''));
    if (ev.ok) return { text: `### 계산 결과\n= **${formatNumber(ev.value)}**` };
    return { text: `계산하지 못했어: ${ev.error}` };
  }

  // 3) unit conversion
  const uq = parseUnitQuery(text);
  if (uq) return { text: `### 단위 변환\n**${formatNumber(uq.value)} ${esc(uq.from)} = ${formatNumber(uq.out)} ${esc(uq.to)}**` };

  // 4) data query / built-in special
  const dq = answerDataQuery(text);
  if (dq) {
    if (dq.kind === 'summarize') {
      return { kind: 'summarize', ...dq };
    }
    if (dq.kind === 'global_search') return { kind: 'global_search', q: dq.q, text: `"${dq.q}" 검색 결과를 열어 줄게.` };
    if (dq.text) return { text: dq.text };
  }

  // 5) built-in knowledge
  const kb = matchKB(text);
  if (kb) return { text: `### ${kb.title}\n${kb.body}`, source: { title: 'LIFE OS 내장 지식 베이스', url: null } };

  // 6) optional external AI
  const ai = store.settings.ai || {};
  if (ai.apiKey && ai.endpoint) {
    const out = await callExternalAI(text);
    if (out) return { text: out, source: { title: `사용자 AI API (${ai.model || 'model'})`, url: null } };
  }

  // 7) live Wikipedia lookup
  const wiki = await wikiLookup(text);
  if (wiki) {
    if (wiki.lang === 'ko') return { text: `### ${wiki.title}\n${wiki.extract}`, source: { title: `위키백과 · ${wiki.title}`, url: wiki.url }, thumb: wiki.thumb };
  }

  // 8) fallback
  return {
    text: `그 질문은 내장 지식이나 위키백과 검색으로는 정확한 답을 찾지 못했어 😅\n\n이렇게 물어봐 주면 바로 도와줄 수 있어:\n- "지구 공전 속도가 뭐야?" 처럼 **주제를 짧게** 물어보기\n- "2x+5=17" 같은 **수학 계산**\n- "오늘 요약", "이번 주 분석", "이번 달 소비" 같은 **내 데이터 질문**\n- "내일 오후 3시 수학 공부 일정 추가해줘" 같은 **명령**`,
    source: wiki ? { title: '위키백과 검색 결과 없음', url: null } : null
  };
}

export function studyPlanFor(text) {
  const subject = (text.match(/(수학|영어|과학|지구과학|사회|국어|역사|일본어|코딩|프로그래밍)/) || [null, '공부'])[1];
  const days = +(text.match(/(\d+)\s*일/) || [null, 7])[1];
  const n = Math.max(1, Math.min(14, days));
  const plan = [];
  const T = todayStr();
  const topics = {
    수학: ['개념 정리 + 예제 3문제', '대표 유형 5문제 풀기', '오답 노트 만들기', '실전 문제 10문제', '약점 단원 집중 복습', '모의 테스트 + 오답 정리', '총정리'],
    영어: ['단어 20개 + 예문', '독해 지문 1개 풀기', '듣기 1세트', '문법 핵심 정리', '단어 복습 + 독해 2개', '영작 5문장', '총정리 테스트'],
    지구과학: ['천문학 개념 정리', '기상학 개념 정리', '지구물리학 개념 정리', '그래프 해석 연습', '기출 문제 풀기', '오답 정리', '총정리'],
    사회: ['핵심 용어 20개', '단원 요약 노트', '문제집 10문제', '용어 카드 복습', '사례 분석', '모의 문제', '총정리']
  };
  const list = topics[subject] || ['핵심 개념 정리', '예제 풀기', '오답 정리', '복습 테스트', '약점 보완', '실전 연습', '총정리'];
  for (let i = 0; i < n; i++) plan.push({ title: `${subject} ${list[i % list.length]}`, dueDate: addDays(T, i) });
  return { subject, plan };
}

export { eventsOn, habitScheduled, habitDone, goalProgress, projectProgress, overdueTasks, todayTasks, weeklyStats, spendReview, priorityScore };
