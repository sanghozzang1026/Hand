// LIFE OS · central reactive store (localStorage) + example data seeding + backup helpers
import { uid, todayStr, addDays, startOfWeek, toDateStr, parseDate, seededRand, pad, hashStr } from './util.js';
import { idbPut, idbDel, idbClearAll } from './idb.js';

const KEY = 'lifeos.state.v1';

export const WIDGET_META = {
  hero: { title: '인사말 · 시계 · 요약', icon: 'sun', sizes: ['lg', 'md'] },
  quick_capture: { title: '빠른 추가', icon: 'plus', sizes: ['sm', 'md'] },
  today_events: { title: '오늘의 일정', icon: 'calendar', sizes: ['sm', 'md', 'lg'] },
  today_tasks: { title: '오늘의 할 일', icon: 'checkSquare', sizes: ['sm', 'md', 'lg'] },
  overdue: { title: '밀린 일정·할 일', icon: 'inbox', sizes: ['sm', 'md'] },
  goals: { title: '목표 진행률', icon: 'target', sizes: ['sm', 'md', 'lg'] },
  habits: { title: '오늘의 습관', icon: 'repeat', sizes: ['sm', 'md', 'lg'] },
  projects: { title: '프로젝트 진행 현황', icon: 'folder', sizes: ['sm', 'md', 'lg'] },
  velocity: { title: '7일 활동 속도', icon: 'chart', sizes: ['sm', 'md', 'lg'] },
  activity: { title: '활동 트래커', icon: 'timer', sizes: ['sm', 'md'] },
  streaks: { title: '연속 기록', icon: 'flame', sizes: ['sm', 'md'] },
  mood: { title: '기분 트래커', icon: 'journal', sizes: ['sm', 'md'] },
  peak_hours: { title: '집중 시간대 히트맵', icon: 'clock', sizes: ['sm', 'md', 'lg'] },
  knowledge_graph: { title: '지식 그래프', icon: 'graph', sizes: ['md', 'lg'] },
  recent_notes: { title: '최근 메모', icon: 'note', sizes: ['sm', 'md'] },
  recent_files: { title: '최근 파일', icon: 'file', sizes: ['sm', 'md'] },
  weekly_stats: { title: '이번 주 활동 통계', icon: 'sparkles', sizes: ['sm', 'md'] }
};
export const DEFAULT_WIDGETS = [
  { id: 'hero', size: 'lg' }, { id: 'quick_capture', size: 'md' }, { id: 'today_events', size: 'md' },
  { id: 'today_tasks', size: 'md' }, { id: 'goals', size: 'md' }, { id: 'habits', size: 'md' },
  { id: 'overdue', size: 'sm' }, { id: 'projects', size: 'md' }, { id: 'velocity', size: 'md' },
  { id: 'activity', size: 'md' }, { id: 'streaks', size: 'sm' }, { id: 'mood', size: 'sm' },
  { id: 'peak_hours', size: 'md' }, { id: 'knowledge_graph', size: 'lg' }, { id: 'recent_notes', size: 'md' },
  { id: 'recent_files', size: 'sm' }, { id: 'weekly_stats', size: 'md' }
];

function defaultData() {
  return {
    events: [], tasks: [], projects: [], goals: [], habits: [], habitLogs: [], routines: [], routineLogs: [],
    notes: [], folders: [], files: [], journal: [], transactions: [], budgets: [], savingsGoals: [],
    timeEntries: [], focusSessions: [], reminders: [], notifications: [], contacts: [], places: [],
    tags: [], activityLogs: [], searchHistory: [], chat: [], activeTimer: null, notebooks: []
  };
}
function defaultState() {
  return {
    version: 1,
    profile: { name: '', avatar: '🧑‍🚀', avatarImg: null, timezone: 'Asia/Seoul', dateFormat: 'YYYY-MM-DD', language: 'ko' },
    settings: {
      theme: 'light',
      notify: { browser: false, sound: true, lead: 10 },
      dashboard: { widgets: DEFAULT_WIDGETS.map(w => ({ ...w })) },
      ai: { apiKey: '', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
      focus: { mode: 'pomodoro' },
      calc: { history: [] },
      sidebarCollapsed: false,
      aiDock: false,
      seeded: false
    },
    data: defaultData()
  };
}

let state = defaultState();
const listeners = new Set();
let saveTimer = null;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const base = defaultState();
    state = {
      ...base, ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}), dashboard: { ...base.settings.dashboard, ...(parsed.settings?.dashboard || {}) }, ai: { ...base.settings.ai, ...(parsed.settings?.ai || {}) }, notify: { ...base.settings.notify, ...(parsed.settings?.notify || {}) }, calc: { ...base.settings.calc, ...(parsed.settings?.calc || {}) } },
      data: { ...base.data, ...(parsed.data || {}) }
    };
  } catch (e) { console.warn('LIFE OS: 저장된 데이터를 읽지 못했습니다', e); }
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { console.warn('LIFE OS: 저장 실패', e); if (window.__lifeToast) window.__lifeToast('저장 공간이 부족해 데이터를 저장하지 못했어요.', 'danger'); }
}
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 120); }

export const store = {
  get state() { return state; },
  get data() { return state.data; },
  get settings() { return state.settings; },
  get profile() { return state.profile; },
  load,
  save: persist,
  commit(reason = '') {
    scheduleSave();
    listeners.forEach(fn => { try { fn(reason); } catch (e) { console.error(e); } });
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  log(module, message) {
    state.data.activityLogs.unshift({ id: uid('log'), at: new Date().toISOString(), module, message });
    if (state.data.activityLogs.length > 400) state.data.activityLogs.length = 400;
  },
  mutate(fn, reason = '', logMsg = null, module = '') {
    const r = fn(state);
    if (logMsg) this.log(module, logMsg);
    this.commit(reason);
    return r;
  },
  // Trash helpers
  softDelete(coll, id, label = '') {
    const item = state.data[coll].find(x => x.id === id); if (!item) return;
    item.deletedAt = new Date().toISOString(); item.deletedLabel = label || item.title || item.name || '';
    this.commit('trash');
  },
  restore(coll, id) {
    const item = state.data[coll].find(x => x.id === id); if (!item) return;
    delete item.deletedAt; delete item.deletedLabel; this.commit('restore');
  },
  purge(coll, id) {
    state.data[coll] = state.data[coll].filter(x => x.id !== id); this.commit('purge');
  },
  resetAll() {
    state = defaultState(); persist(); listeners.forEach(fn => fn('reset'));
  },
  exportJSON() {
    return JSON.stringify({ app: 'LIFE OS', exportedAt: new Date().toISOString(), version: 1, state }, null, 2);
  },
  importJSON(text) {
    const parsed = JSON.parse(text);
    const incoming = parsed.state || parsed;
    if (!incoming || !incoming.data || typeof incoming.data !== 'object') throw new Error('LIFE OS 백업 파일 형식이 아니에요');
    const base = defaultState();
    state = {
      version: 1, profile: { ...base.profile, ...(incoming.profile || {}) },
      settings: { ...base.settings, ...(incoming.settings || {}), dashboard: { ...base.settings.dashboard, ...(incoming.settings?.dashboard || {}) }, ai: { ...base.settings.ai, ...(incoming.settings?.ai || {}) } },
      data: { ...base.data, ...incoming.data }
    };
    this.commit('import'); this.save();
  },
  async seedExamples() {
    if (state.settings.seeded) { await this.clearExamples(); }
    await buildExamples(state);
    state.settings.seeded = true;
    this.log('settings', '예시 데이터를 불러왔어요');
    this.commit('seed');
  },
  async clearExamples() {
    const d = state.data;
    for (const k of Object.keys(d)) {
      if (!Array.isArray(d[k])) continue;
      const removed = d[k].filter(x => x && x.example);
      d[k] = d[k].filter(x => !(x && x.example));
      if (k === 'files') for (const f of removed) { try { await idbDel('files', f.id); } catch (e) { /* ignore */ } }
      if (k === 'journal') for (const j of removed) for (const a of (j.attachments || [])) { try { await idbDel('journal', a.id); } catch (e) { /* ignore */ } }
      if (k === 'places') for (const p of removed) if (p.photoId) { try { await idbDel('places', p.photoId); } catch (e) { /* ignore */ } }
    }
    d.chat = [];
    state.settings.seeded = false;
    this.log('settings', '예시 데이터를 지웠어요');
    this.commit('clear-examples');
  },
  hasAnyData() {
    const d = state.data;
    return ['events', 'tasks', 'projects', 'goals', 'habits', 'routines', 'notes', 'files', 'journal', 'transactions', 'timeEntries', 'focusSessions', 'contacts', 'places', 'reminders']
      .some(k => d[k].some(x => !x.deletedAt && !x.example)) || d.habitLogs.some(l => !l.example) || d.transactions.some(t => !t.example);
  }
};

// ---------- CSV ----------
export function toCSV(rows, cols) {
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = cols.map(c => q(c.label)).join(',');
  const body = rows.map(r => cols.map(c => q(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(',')).join('\n');
  return '\uFEFF' + head + '\n' + body;
}
export function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 500);
}

// ---------- Example data ----------
async function buildExamples(st) {
  const d = st.data, T = todayStr();
  const now = new Date().toISOString();
  const ex = { example: true };
  const rnd = seededRand(20261222);
  const mk = (coll, obj) => { const item = { id: uid(coll.slice(0, 3) + '_'), createdAt: now, updatedAt: now, ...ex, ...obj }; d[coll].push(item); return item; };

  // ---- Projects ----
  const pEarth = mk('projects', { name: '지구과학 탐구 보고서', description: '지구 온난화가 전주 지역 기온에 미친 영향 분석 보고서', status: 'active', priority: 'high', startDate: addDays(T, -12), endDate: addDays(T, 9), color: '#10B981', archived: false });
  const pFest = mk('projects', { name: '학교 축제 방탈출 ESCAPE OPS', description: '1-9반 귀신 테마 방탈출 운영 준비 — 관제 시스템·소품·동선', status: 'active', priority: 'urgent', startDate: addDays(T, -20), endDate: addDays(T, 2), color: '#F97316', archived: false });
  const pLife = mk('projects', { name: 'LIFE OS 개인 운영체제', description: '일정·할 일·노트·재정을 한곳에서 관리하는 웹앱 만들기', status: 'active', priority: 'high', startDate: addDays(T, -6), endDate: addDays(T, 20), color: '#2563EB', archived: false });
  const pExam = mk('projects', { name: '기말고사 대비 플래너', description: '과목별 단원 정리와 오답 노트 계획', status: 'planning', priority: 'medium', startDate: addDays(T, 3), endDate: addDays(T, 32), color: '#8B5CF6', archived: false });
  const pRead = mk('projects', { name: '겨울 독서 챌린지', description: '겨울방학 동안 책 5권 읽기', status: 'done', priority: 'low', startDate: addDays(T, -40), endDate: addDays(T, -5), color: '#14B8A6', archived: true });

  // ---- Goals ----
  const gEarth = mk('goals', { title: '지구과학 전공 로드맵 완성', description: '천문학·기상학·지구물리학 입문 과정을 정리하고 진로 로드맵 만들기', type: 'long', deadline: addDays(T, 120), priority: 'high', status: 'active', milestones: [{ id: uid('ms'), title: '천문학 입문 강의 1~4강 정리', done: true }, { id: uid('ms'), title: '기상학 핵심 개념 노트 만들기', done: true }, { id: uid('ms'), title: '지구물리학 논문 2편 요약', done: false }, { id: uid('ms'), title: '진로 로드맵 최종 발표 자료', done: false }], history: [], projectId: pEarth.id });
  const gScore = mk('goals', { title: '이번 학기 전 과목 90점 이상', description: '중2 1학기 목표', type: 'mid', deadline: addDays(T, 45), priority: 'high', status: 'active', milestones: [{ id: uid('ms'), title: '수학 단원별 오답 노트 5장', done: true }, { id: uid('ms'), title: '사회 핵심 용어 100개 암기', done: false }, { id: uid('ms'), title: '과학 탐구 보고서 제출', done: false }], history: [], projectId: pExam.id });
  const gFest = mk('goals', { title: '방탈출 축제 성공적으로 운영하기', description: '관제 시스템 무사고 운영 + 관람객 만족도 4.5 이상', type: 'short', deadline: addDays(T, 2), priority: 'urgent', status: 'active', milestones: [{ id: uid('ms'), title: '관제 웹앱 최종 점검', done: true }, { id: uid('ms'), title: '소품·드라이아이스 준비 완료', done: true }, { id: uid('ms'), title: '동선 리허설 2회', done: false }, { id: uid('ms'), title: '축제 당일 운영', done: false }], history: [], projectId: pFest.id });
  const gHabit = mk('goals', { title: '매일 30분 독서 습관 만들기', description: '한 달간 하루도 빠지지 않고 독서하기', type: 'short', deadline: addDays(T, 28), priority: 'medium', status: 'active', milestones: [{ id: uid('ms'), title: '1주차 완료', done: true }, { id: uid('ms'), title: '2주차 완료', done: true }, { id: uid('ms'), title: '3주차 완료', done: false }, { id: uid('ms'), title: '4주차 완료', done: false }], history: [] });
  const gDone = mk('goals', { title: 'LIFE OS 기능 기획 정리', description: '필요한 모듈 20개와 추가 기능 목록 확정', type: 'short', deadline: addDays(T, -3), priority: 'medium', status: 'achieved', achievedAt: addDays(T, -2), milestones: [{ id: uid('ms'), title: '모듈 목록 정리', done: true }, { id: uid('ms'), title: '디자인 레퍼런스 수집', done: true }], history: [{ at: addDays(T, -4) + 'T10:00:00.000Z', note: '마감일을 3일 앞당김' }] });

  // ---- Tasks ----
  const t1 = mk('tasks', { title: '지구과학 탐구 보고서 초안 작성', notes: '서론·본론·결론 3단 구성으로', priority: 'high', status: 'in_progress', startDate: T, dueDate: T, category: '학교', tags: ['지구과학', '보고서'], subtasks: [{ id: uid('st'), title: '자료 조사 정리', done: true }, { id: uid('st'), title: '그래프 만들기', done: false }, { id: uid('st'), title: '결론 작성', done: false }], recurrence: 'none', projectId: pEarth.id, goalId: gEarth.id });
  const t2 = mk('tasks', { title: '방탈출 소품 최종 점검', notes: '드라이아이스 보관 통, 포그머신 전원 확인', priority: 'urgent', status: 'todo', startDate: T, dueDate: T, category: '축제', tags: ['방탈출'], subtasks: [{ id: uid('st'), title: '소품 박스 개수 확인', done: true }, { id: uid('st'), title: '건전지 여분 챙기기', done: false }], recurrence: 'none', projectId: pFest.id, goalId: gFest.id });
  const t3 = mk('tasks', { title: '수학 오답 노트 정리 (이차함수)', priority: 'medium', status: 'todo', startDate: T, dueDate: T, category: '공부', tags: ['수학'], subtasks: [], recurrence: 'none', goalId: gScore.id });
  const t4 = mk('tasks', { title: '영어 단어 20개 외우기', priority: 'medium', status: 'done', dueDate: T, completedAt: new Date().toISOString(), category: '공부', tags: ['영어'], subtasks: [], recurrence: 'daily', goalId: gScore.id });
  const t5 = mk('tasks', { title: '축제 동선 리허설 체크리스트 만들기', priority: 'high', status: 'todo', dueDate: addDays(T, 1), category: '축제', tags: ['방탈출', '동선'], subtasks: [{ id: uid('st'), title: '6개 교실 동선 표시', done: false }, { id: uid('st'), title: '스태프 역할 분담표', done: false }], recurrence: 'none', projectId: pFest.id, goalId: gFest.id });
  const t6 = mk('tasks', { title: '축제 당일 운영 매뉴얼 인쇄', priority: 'urgent', status: 'todo', dueDate: addDays(T, 1), category: '축제', tags: ['방탈출'], subtasks: [], recurrence: 'none', projectId: pFest.id });
  const t7 = mk('tasks', { title: 'LIFE OS 위젯 커스터마이징 테스트', priority: 'medium', status: 'in_progress', dueDate: addDays(T, 2), category: '프로젝트', tags: ['LIFE OS', '개발'], subtasks: [{ id: uid('st'), title: '드래그 순서 변경 확인', done: true }, { id: uid('st'), title: '모바일 화면 확인', done: false }], recurrence: 'none', projectId: pLife.id });
  const t8 = mk('tasks', { title: '기말고사 과목별 범위 정리', priority: 'medium', status: 'todo', dueDate: addDays(T, 4), category: '공부', tags: ['시험'], subtasks: [], recurrence: 'none', projectId: pExam.id, goalId: gScore.id });
  const t9 = mk('tasks', { title: '사회 핵심 용어 100개 카드 만들기', priority: 'low', status: 'todo', dueDate: addDays(T, 6), category: '공부', tags: ['사회'], subtasks: [], recurrence: 'none', goalId: gScore.id });
  const t10 = mk('tasks', { title: '교토 여행 쇼핑 리스트 작성', priority: 'low', status: 'todo', dueDate: addDays(T, 8), category: '여행', tags: ['일본'], subtasks: [], recurrence: 'none' });
  const t11 = mk('tasks', { title: '수학 학원 숙제 제출', priority: 'high', status: 'todo', dueDate: addDays(T, -1), category: '공부', tags: ['수학'], subtasks: [], recurrence: 'none' });
  const t12 = mk('tasks', { title: '방탈출 포스터 인쇄 맡기기', priority: 'high', status: 'done', dueDate: addDays(T, -2), completedAt: addDays(T, -2) + 'T12:00:00.000Z', category: '축제', tags: ['방탈출', '인쇄'], subtasks: [], recurrence: 'none', projectId: pFest.id });
  const t13 = mk('tasks', { title: '지구과학 입문 강의 5강 듣기', priority: 'medium', status: 'todo', dueDate: addDays(T, -3), category: '공부', tags: ['지구과학'], subtasks: [], recurrence: 'none', goalId: gEarth.id });
  const t14 = mk('tasks', { title: '읽고 싶은 책 목록 정리', priority: 'low', status: 'todo', dueDate: null, category: '독서', tags: [], subtasks: [], recurrence: 'none' });
  const t15 = mk('tasks', { title: 'LIFE OS 디자인 레퍼런스 저장', priority: 'low', status: 'done', dueDate: addDays(T, -4), completedAt: addDays(T, -4) + 'T09:00:00.000Z', category: '프로젝트', tags: ['LIFE OS'], subtasks: [], recurrence: 'none', projectId: pLife.id });
  const t16 = mk('tasks', { title: '주말에 방 정리하기', priority: 'low', status: 'todo', dueDate: addDays(T, 5), category: '생활', tags: [], subtasks: [], recurrence: 'weekly' });
  mk('tasks', { title: '독서 챌린지 후기 쓰기', priority: 'low', status: 'done', dueDate: addDays(T, -5), completedAt: addDays(T, -5) + 'T15:00:00.000Z', category: '독서', tags: [], subtasks: [], recurrence: 'none', projectId: pRead.id });

  // ---- Events ----
  const mkEv = (o) => mk('events', { color: '#2563EB', category: '학교', recurrence: 'none', location: '', description: '', allDay: false, reminderMinutes: 10, linkedTaskId: null, linkedProjectId: null, ...o });
  mkEv({ title: '수학 학원', start: `${T}T16:00`, end: `${T}T17:00`, color: '#F97316', category: '학원', location: '전주 시내 학원', linkedTaskId: t3.id });
  mkEv({ title: '지구과학 팀 회의', start: `${T}T16:30`, end: `${T}T17:30`, color: '#10B981', category: '프로젝트', location: '학교 도서관', linkedProjectId: pEarth.id, description: '보고서 그래프 최종 확인' });
  mkEv({ title: '방탈출 리허설', start: `${T}T19:00`, end: `${T}T20:30`, color: '#8B5CF6', category: '축제', location: '1-9반 교실', linkedProjectId: pFest.id });
  mkEv({ title: '아침 스트레칭', start: `${T}T07:30`, end: `${T}T07:45`, color: '#14B8A6', category: '건강', recurrence: 'daily' });
  mkEv({ title: '영어 단어 복습', start: `${addDays(T, 1)}T08:00`, end: `${addDays(T, 1)}T08:30`, color: '#2563EB', category: '공부' });
  mkEv({ title: '축제 최종 소품 체크', start: `${addDays(T, 1)}T18:00`, end: `${addDays(T, 1)}T19:00`, color: '#F97316', category: '축제', linkedProjectId: pFest.id });
  mkEv({ title: '🎪 학교 축제 · 방탈출 1-9반', start: `${addDays(T, 2)}T09:00`, end: `${addDays(T, 2)}T17:00`, color: '#EC4899', category: '축제', location: '1-9반 교실', linkedProjectId: pFest.id, description: '귀신 테마 방탈출 운영 — 관제 데스크 상주' });
  mkEv({ title: '지구과학 보고서 마감', start: `${addDays(T, 9)}T23:59`, end: `${addDays(T, 9)}T23:59`, color: '#EF4444', category: '학교', linkedProjectId: pEarth.id });
  mkEv({ title: '주간 회고 · LIFE OS 정리', start: `${addDays(T, 6)}T20:00`, end: `${addDays(T, 6)}T21:00`, color: '#10B981', category: '개인', recurrence: 'weekly' });
  mkEv({ title: '수학 학원', start: `${addDays(T, -7)}T16:00`, end: `${addDays(T, -7)}T17:00`, color: '#F97316', category: '학원' });
  mkEv({ title: '지구과학 발표 준비 회의', start: `${addDays(T, -3)}T15:00`, end: `${addDays(T, -3)}T16:00`, color: '#10B981', category: '프로젝트', linkedProjectId: pEarth.id });
  mkEv({ title: 'LIFE OS 1차 기획 회의', start: `${addDays(T, -5)}T18:00`, end: `${addDays(T, -5)}T19:00`, color: '#2563EB', category: '프로젝트', linkedProjectId: pLife.id });

  // ---- Habits & logs ----
  const hk = (name, o = {}) => mk('habits', { name, description: '', frequency: { type: 'daily', days: [0, 1, 2, 3, 4, 5, 6] }, target: '매일', notes: '', reminder: '20:00', ...o });
  const hWater = hk('물 2L 마시기', { description: '하루 동안 물병 4개', target: '하루 2L' });
  const hStretch = hk('아침 스트레칭 10분', { description: '일어나자마자 몸 풀기', target: '10분' });
  const hWords = hk('영어 단어 20개', { description: '앱으로 매일 복습', frequency: { type: 'weekly', days: [1, 2, 3, 4, 5] }, target: '평일 20개' });
  const hDiary = hk('일기 쓰기', { description: '하루 마무리 3줄 이상', target: '매일 1편' });
  const hCode = hk('코딩 30분', { description: 'LIFE OS·게임 프로젝트', frequency: { type: 'weekly', days: [1, 3, 5] }, target: '30분' });
  const habitSet = [hWater, hStretch, hWords, hDiary, hCode];
  const logKey = new Set();
  for (let i = 65; i >= 0; i--) {
    const ds = addDays(T, -i); const dObj = parseDate(ds); const dow = dObj.getDay();
    habitSet.forEach((h, hi) => {
      const scheduled = h.frequency.type === 'daily' || h.frequency.days.includes(dow);
      if (!scheduled) return;
      let p = [0.8, 0.72, 0.78, 0.65, 0.6][hi];
      if (h === hCode && i > 2) p = 0.5;
      if (h === hDiary && i <= 4) p = 1;
      if (h === hStretch && i <= 6) p = 1; // current streak 7
      if (h === hWater && i <= 3) p = 1; // current streak 4
      if (h === hDiary && i <= 5) p = 1; // current streak 6
      if (i === 0) { if (h === hStretch || h === hWater) p = 1; }
      const done = rnd() < p; const ds2 = done ? ds : null;
      if (done) { logKey.add(h.id + '|' + ds); d.habitLogs.push({ id: uid('hl'), habitId: h.id, date: ds, done: true, createdAt: now, ...ex }); }
    });
  }
  // today: water & stretch checked, words/diary not yet

  // ---- Routines ----
  const rMorning = mk('routines', { name: '아침 루틴', type: 'morning', days: [1, 2, 3, 4, 5], items: [{ id: uid('ri'), title: '기상 후 물 한 잔', duration: 2 }, { id: uid('ri'), title: '세수 · 양치', duration: 5 }, { id: uid('ri'), title: '스트레칭 10분', duration: 10 }, { id: uid('ri'), title: '오늘 할 일 확인', duration: 3 }] });
  const rEvening = mk('routines', { name: '저녁 루틴', type: 'evening', days: [0, 1, 2, 3, 4, 5, 6], items: [{ id: uid('ri'), title: '가방 정리', duration: 5 }, { id: uid('ri'), title: '내일 준비물 챙기기', duration: 5 }, { id: uid('ri'), title: '독서 20분', duration: 20 }, { id: uid('ri'), title: '일기 쓰기', duration: 5 }] });
  const rStudy = mk('routines', { name: '공부 루틴', type: 'study', days: [1, 2, 3, 4], items: [{ id: uid('ri'), title: '오늘 배운 내용 복습', duration: 20 }, { id: uid('ri'), title: '문제집 풀기', duration: 30 }, { id: uid('ri'), title: '오답 노트 정리', duration: 10 }] });
  for (let i = 12; i >= 0; i--) {
    const ds = addDays(T, -i); const dow = parseDate(ds).getDay();
    [rMorning, rEvening, rStudy].forEach((r, ri) => {
      if (!r.days.includes(dow)) return;
      if (rnd() < [0.65, 0.55, 0.5][ri]) {
        const all = r.items.map(it => it.id);
        const n = Math.max(1, Math.floor(all.length * (0.5 + rnd() * 0.5)));
        d.routineLogs.push({ id: uid('rl'), routineId: r.id, date: ds, completedItemIds: all.slice(0, n), createdAt: now, ...ex });
      }
    });
  }

  // ---- Folders & Notes ----
  const fSchool = mk('folders', { name: '학교', parentId: null, kind: 'note' });
  const fEarth = mk('folders', { name: '지구과학', parentId: fSchool.id, kind: 'note' });
  const fProj = mk('folders', { name: '프로젝트', parentId: null, kind: 'note' });
  const fQuick = mk('folders', { name: '빠른 메모', parentId: null, kind: 'note' });
  const fStudy = mk('folders', { name: '공부 자료', parentId: null, kind: 'note' });
  const fFileSchool = mk('folders', { name: '학교 서류', parentId: null, kind: 'file' });
  const fFilePdf = mk('folders', { name: 'PDF 문서', parentId: null, kind: 'file' });
  const fFileImg = mk('folders', { name: '이미지', parentId: null, kind: 'file' });

  const blk = (type, text = '', extra = {}) => ({ id: uid('bl'), type, text, checked: false, ...extra });
  const nEarth = mk('notes', {
    title: '지구과학 탐구 보고서 회의록', folderId: fEarth.id, tags: ['지구과학', '보고서'], favorite: true, pinned: true,
    blocks: [blk('h1', '탐구 보고서 회의록'), blk('p', '주제: 지구 온난화가 전주 지역 기온에 미친 영향 분석'), blk('callout', '📌 다음 회의 전까지 그래프 초안을 완성해 오기로 했다.'), blk('h2', '역할 분담'), blk('check', '자료 조사 — 상호', { checked: true }), blk('check', '기온 데이터 그래프 — 상호'), blk('check', '발표 자료 제작 — 팀원'), blk('h2', '참고 자료'), blk('p', '지난 회의 내용은 [[LIFE OS 기능 아이디어]] 메모와 함께 정리해 두었다.'), blk('quote', '데이터는 정직하게, 출처는 꼼꼼하게.')],
    linkedEventId: null, linkedProjectId: pEarth.id, linkedGoalId: gEarth.id, attachments: [],
    snapshots: [{ id: uid('sn'), at: addDays(T, -2) + 'T10:00:00.000Z', title: '지구과학 탐구 보고서 회의록', blocks: [blk('h1', '탐구 보고서 회의록'), blk('p', '주제: 지구 온난화가 전주 지역 기온에 미친 영향 분석'), blk('h2', '역할 분담'), blk('p', '다음 회의에서 정하기')] }]
  });
  const nFest = mk('notes', { title: '방탈출 운영 매뉴얼', folderId: fProj.id, tags: ['방탈출', '축제'], favorite: true, pinned: false, blocks: [blk('h1', 'ESCAPE OPS 운영 매뉴얼'), blk('check', '관제 데스크 아이패드에서 ESCAPE OPS 열기', { checked: true }), blk('check', 'TV 검정 화면 · 전체화면 확인', { checked: true }), blk('check', '스태프 연락 채널 초대', { checked: false }), blk('h2', '타임테이블'), blk('p', '09:00 오픈 준비 → 10:00 운영 시작 → 16:30 마감 정리'), blk('callout', '⚠️ 드라이아이스는 환기 필수! 화재경보기 근처 금지')], linkedProjectId: pFest.id, linkedGoalId: gFest.id, attachments: [], snapshots: [] });
  const nLife = mk('notes', { title: 'LIFE OS 기능 아이디어', folderId: fProj.id, tags: ['LIFE OS', '개발'], favorite: false, pinned: true, blocks: [blk('h1', 'LIFE OS 기능 아이디어'), blk('p', '노션처럼 메모하고, 굿노트처럼 필기하고, 캘린더와 계산기까지 한 번에.'), blk('h2', '핵심'), blk('bullet', '일정 · 할 일 · 프로젝트 · 목표'), blk('bullet', '노트 · 라이브러리 · 일기'), blk('bullet', '재정 · 시간 추적 · 분석'), blk('h2', '추가하고 싶은 것'), blk('check', '굿노트식 필기 캔버스'), blk('check', '공학용 계산기 + 단위 변환'), blk('check', '똑똑한 AI 비서'), blk('code', 'const life = "한곳에서 전부"')], linkedProjectId: pLife.id, attachments: [], snapshots: [] });
  const nEarthSum = mk('notes', { title: '지구과학 입문 정리', folderId: fEarth.id, tags: ['지구과학', '공부'], favorite: false, pinned: false, blocks: [blk('h1', '지구과학 입문 정리'), blk('h2', '천문학'), blk('bullet', '지구 공전 속도 ≈ 29.8 km/s'), blk('bullet', '1 광년 ≈ 9.46조 km'), blk('h2', '기상학'), blk('p', '대류권에서 대부분의 날씨가 일어난다.'), blk('h2', '지구물리학'), blk('p', '판 구조론: 암석권 판의 움직임이 지진과 화산을 만든다.')], attachments: [], snapshots: [] });
  const nMath = mk('notes', { title: '이차함수 핵심 정리', folderId: fSchool.id, tags: ['수학'], favorite: false, pinned: false, blocks: [blk('h1', '이차함수 핵심 정리'), blk('p', 'y = ax² + bx + c 의 그래프는 포물선'), blk('h2', '꼭짓점'), blk('p', 'x = -b / 2a'), blk('callout', 'a > 0 이면 아래로 볼록, a < 0 이면 위로 볼록')], attachments: [], snapshots: [] });
  const nQuick = mk('notes', { title: '빠른 메모 — 사야 할 것', folderId: fQuick.id, tags: ['장보기'], favorite: false, pinned: false, blocks: [blk('check', '드라이아이스 보관 통', { checked: true }), blk('check', '건전지 AA'), blk('check', '마스킹 테이프'), blk('p', '떡볶이 재료도 사기')], attachments: [], snapshots: [] });
  mk('notes', { title: '일본어 회화 표현 10', folderId: fStudy.id, tags: ['일본어'], favorite: true, pinned: false, blocks: [blk('h1', '일본어 회화 표현 10'), blk('p', 'おはようございます — 좋은 아침입니다'), blk('p', 'ありがとうございます — 감사합니다'), blk('p', 'すみません — 죄송합니다 / 실례합니다'), blk('p', 'これをください — 이거 주세요')], attachments: [], snapshots: [] });
  mk('notes', { title: '12월 목표 체크', folderId: fQuick.id, tags: ['목표'], favorite: false, pinned: false, blocks: [blk('h1', '12월 목표 체크'), blk('check', '방탈출 운영 준비 끝내기', { checked: true }), blk('check', '지구과학 보고서 마감'), blk('check', 'LIFE OS 완성'), blk('p', '관련 목표: [[지구과학 전공 로드맵 완성]] 대신 위키링크 확인용')], attachments: [], snapshots: [] });

  // ---- Files (metadata + IDB blobs) ----
  const mkFile = async (name, type, text, extra = {}) => {
    const blob = type.startsWith('image/') ? text : new Blob([text], { type });
    const id = uid('file_');
    const meta = { id, name, type, size: blob.size || 0, folderId: fFileSchool.id, tags: [], favorite: false, description: '', linkedNoteId: null, linkedProjectId: null, createdAt: now, ...ex, ...extra };
    d.files.push(meta);
    try { await idbPut('files', id, blob); } catch (e) { console.warn('예시 파일 저장 실패', e); }
    return meta;
  };
  await mkFile('지구과학 탐구 보고서 개요.txt', 'text/plain', '지구과학 탐구 보고서 개요\n\n1. 주제: 지구 온난화가 전주 지역 기온에 미친 영향\n2. 가설: 최근 30년 겨울 평균 기온이 상승했을 것이다.\n3. 방법: 기상청 공개 자료로 월평균 기온 그래프 작성\n4. 결론: 그래프 해석과 대응 방안 제시\n', { folderId: fFileSchool.id, tags: ['지구과학', '보고서'], linkedProjectId: pEarth.id, linkedNoteId: nEarth.id, favorite: true });
  await mkFile('방탈출 운영 체크리스트.txt', 'text/plain', 'ESCAPE OPS 운영 체크리스트\n\n- [x] 관제 아이패드 충전\n- [x] 폰 5대 카메라 테스트\n- [ ] TV HDMI 연결 확인\n- [ ] 스태프 연락망 최종 확인\n- [ ] 비상용 보조 배터리 챙기기\n', { folderId: fFileSchool.id, tags: ['방탈출'], linkedProjectId: pFest.id, linkedNoteId: nFest.id });
  await mkFile('12월 용돈 기록.csv', 'text/csv', '날짜,구분,카테고리,금액,메모\n2026-12-01,수입,용돈,50000,12월 용돈\n2026-12-03,지출,식비,5500,떡볶이\n2026-12-08,지출,취미,12000,문구\n', { folderId: fFileSchool.id, tags: ['용돈'], favorite: false });
  // small generated PNG example
  try {
    const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 480, 270); grad.addColorStop(0, '#0B1020'); grad.addColorStop(1, '#10B981');
    g.fillStyle = grad; g.fillRect(0, 0, 480, 270); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.fillText('LIFE OS', 32, 120); g.font = '16px sans-serif'; g.fillText('예시 이미지 · 저장 공간 미리보기', 32, 156);
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    if (blob) { const id = uid('file_'); d.files.push({ id, name: 'LIFE OS 커버.png', type: 'image/png', size: blob.size, folderId: fFileImg.id, tags: ['LIFE OS'], favorite: false, description: '예시 커버 이미지', linkedNoteId: nLife.id, linkedProjectId: pLife.id, createdAt: now, ...ex }); await idbPut('files', id, blob); }
  } catch (e) { /* ignore */ }

  // ---- Journal ----
  const moods = ['😞', '😕', '😐', '🙂', '😄'];
  const jTexts = [
    ['축제 준비 마무리 단계', '오늘 방탈출 관제 사이트를 다시 점검했다. 카메라 5대가 모두 잘 뜬다. 내일 리허설이 기대된다.', '관제 화면에 새 야간투시 기능을 넣었다', ['축제', '방탈출']],
    ['지구과학 보고서 회의', '팀원들과 그래프 종류를 정했다. 온도 변화는 꺾은선 그래프, 강수량은 막대 그래프로 하기로 했다.', '회의가 생각보다 빨리 끝났다', ['지구과학', '학교']],
    ['LIFE OS 만들기 시작', '노션, 굿노트, 캘린더, 계산기를 한 번에 쓰는 웹앱을 상상해 봤다. 생각보다 만들 수 있을 것 같다.', '기능 아이디어가 20개나 나왔다', ['LIFE OS', '개발']],
    ['주말 독서', '겨울 독서 챌린지 책을 절반쯤 읽었다. 우주 관련 책이라 더 재밌다.', '30분 동안 휴대폰 없이 집중했다', ['독서']],
    ['수학 오답 노트', '이차함수 문제에서 부호 실수를 자주 했다. 꼭짓점 공식은 이제 익숙해졌다.', '시험 전에 다시 풀기로 약속', ['공부', '수학']],
    ['전주 한옥마을 산책', '오랜만에 한옥마을에 갔다. 떡볶이도 먹고 사진도 많이 찍었다.', '노을이 예뻐서 사진 20장 찍음', ['여행']],
    ['비 오는 날', '밖에 비가 와서 일찍 집에 왔다. 집에서 코딩 연습을 했다.', '비 소리를 들으며 코드를 짰다', ['개발']],
    ['비공개 일기', '이건 나만 보는 비공개 일기다. 오늘 있었던 고민을 솔직하게 적어 두었다.', '밤에 생각이 많았다', ['비공개']]
  ];
  jTexts.forEach((j, i) => {
    const ds = addDays(T, -(i * 3 + 1));
    d.journal.push({ id: uid('jr_'), date: ds, title: j[0], content: j[1], mood: moods[3 + Math.round((rnd() * 2) - 1) > 4 ? 4 : (i % 5)], moments: j[2], tags: j[3], favorite: i < 2, private: i === 7, attachments: [], createdAt: now, updatedAt: now, ...ex });
  });
  d.journal.push({ id: uid('jr_'), date: T, title: '오늘의 기록', content: '오늘 LIFE OS를 직접 써 보기 시작했다. 대시보드가 깔끔해서 마음에 든다.', mood: '🙂', moments: 'LIFE OS 첫 기록을 남겼다', tags: ['LIFE OS'], favorite: false, private: false, attachments: [], createdAt: now, updatedAt: now, ...ex });

  // ---- Finance ----
  const expCats = [['식비', 0.34], ['교통', 0.14], ['학용품', 0.16], ['취미', 0.22], ['기타', 0.14]];
  const expItems = { '식비': ['떡볶이', '마라탕', '편의점 간식', '분식'], '교통': ['버스', '택시'], '학용품': ['노트', '볼펜', '필통'], '취미': ['게임 스킨', '문구', '굿즈'], '기타': ['선물', '생활용품'] };
  for (let m = 2; m >= 0; m--) {
    const base = parseDate(T); base.setDate(1); base.setMonth(base.getMonth() - m);
    const ym = `${base.getFullYear()}-${pad(base.getMonth() + 1)}`;
    const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    d.transactions.push({ id: uid('tx_'), type: 'income', category: '용돈', amount: 50000, date: `${ym}-01`, memo: `${base.getMonth() + 1}월 용돈`, createdAt: now, ...ex });
    if (m === 1) d.transactions.push({ id: uid('tx_'), type: 'income', category: '기타', amount: 15000, date: `${ym}-14`, memo: '생일 축하 용돈', createdAt: now, ...ex });
    if (m === 2) d.transactions.push({ id: uid('tx_'), type: 'income', category: '기타', amount: 10000, date: `${ym}-22`, memo: '심부름 용돈', createdAt: now, ...ex });
    d.budgets.push({ id: uid('bd_'), month: ym, amount: m === 0 ? 200000 : 180000, createdAt: now, ...ex });
    const count = m === 0 ? 15 : 13;
    for (let k = 0; k < count; k++) {
      let r = rnd(), cat = '기타'; for (const [c, w] of expCats) { if (r < w) { cat = c; break; } r -= w; }
      let day = Math.max(1, Math.min(m === 0 ? parseDate(T).getDate() : dim, Math.ceil(rnd() * dim)));
      const list = expItems[cat]; const memo = list[Math.floor(rnd() * list.length)];
      const amount = cat === '식비' ? [3500, 5500, 8000, 12000][Math.floor(rnd() * 4)] : cat === '교통' ? [1500, 3000][Math.floor(rnd() * 2)] : cat === '학용품' ? [2000, 4500, 8000][Math.floor(rnd() * 3)] : cat === '취미' ? [5000, 12000, 28000][Math.floor(rnd() * 3)] : [3000, 6000][Math.floor(rnd() * 2)];
      d.transactions.push({ id: uid('tx_'), type: 'expense', category: cat, amount, date: `${ym}-${pad(day)}`, memo, createdAt: now, ...ex });
    }
  }
  d.savingsGoals.push({ id: uid('sv_'), name: '기계식 키보드', target: 120000, saved: 45000, deadline: addDays(T, 45), createdAt: now, ...ex });
  d.savingsGoals.push({ id: uid('sv_'), name: '교토 여행 쇼핑 자금', target: 300000, saved: 120000, deadline: addDays(T, 90), createdAt: now, ...ex });
  d.savingsGoals.push({ id: uid('sv_'), name: '축제 소품비', target: 30000, saved: 30000, deadline: addDays(T, 2), createdAt: now, ...ex });

  // ---- Time entries & focus sessions ----
  const acts = [['공부', '학습', 0.4], ['코딩', '프로젝트', 0.25], ['독서', '학습', 0.15], ['운동', '건강', 0.1], ['게임', '여가', 0.1]];
  for (let i = 13; i >= 0; i--) {
    const ds = addDays(T, -i); const dObj = parseDate(ds); const dow = dObj.getDay();
    const n = dow === 0 || dow === 6 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const r = rnd(); let a = acts[0]; let acc = 0;
      for (const x of acts) { if (r < acc + x[2]) { a = x; break; } acc += x[2]; }
      const mins = [20, 30, 45, 60, 90][Math.floor(rnd() * 5)];
      const startMin = [16 * 60, 18 * 60, 20 * 60, 21 * 60 + 30][k % 4] + Math.floor(rnd() * 3) * 15;
      const toHM = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      d.timeEntries.push({ id: uid('te_'), activity: a[0], category: a[1], date: ds, start: toHM(startMin), end: toHM(Math.min(1439, startMin + mins)), minutes: mins, note: '', createdAt: now, ...ex });
    }
  }
  for (let i = 8; i >= 0; i--) {
    const ds = addDays(T, -i);
    const cnt = i === 0 ? 2 : (rnd() < 0.7 ? 2 : 1);
    for (let k = 0; k < cnt; k++) {
      const dur = rnd() < 0.6 ? 25 : 50;
      d.focusSessions.push({ id: uid('fs_'), mode: dur === 25 ? 'pomodoro' : 'deep', durationMin: dur, goal: i % 3 === 0 ? '지구과학 보고서' : i % 3 === 1 ? 'LIFE OS 코딩' : '수학 문제 풀기', taskId: i % 3 === 0 ? t1.id : i % 3 === 1 ? t7.id : t3.id, startedAt: ds + 'T19:00:00.000Z', completedAt: ds + 'T' + (19 + k) + ':00:00.000Z', createdAt: now, ...ex });
    }
  }

  // ---- Reminders / notifications ----
  d.reminders.push({ id: uid('rm_'), title: '지구과학 보고서 초안 마감 전 점검', datetime: `${T}T15:00`, repeat: 'none', refType: 'task', refId: t1.id, read: false, createdAt: now, ...ex });
  d.reminders.push({ id: uid('rm_'), title: '방탈출 리허설 시작 30분 전', datetime: `${T}T18:30`, repeat: 'none', refType: 'event', refId: null, read: false, createdAt: now, ...ex });
  d.reminders.push({ id: uid('rm_'), title: '축제 소품 최종 체크', datetime: `${addDays(T, 1)}T10:00`, repeat: 'none', refType: 'project', refId: pFest.id, read: true, createdAt: now, ...ex });
  d.reminders.push({ id: uid('rm_'), title: '영어 단어 복습 알림', datetime: `${addDays(T, 2)}T20:00`, repeat: 'daily', refType: 'habit', refId: hWords.id, read: false, createdAt: now, ...ex });
  d.notifications.push({ id: uid('nt_'), title: '오늘 일정 3개가 있어요', body: '수학 학원 · 지구과학 팀 회의 · 방탈출 리허설', at: new Date(Date.now() - 3600000).toISOString(), read: false, module: 'calendar', ...ex });
  d.notifications.push({ id: uid('nt_'), title: '밀린 할 일 2개', body: '수학 학원 숙제 제출, 지구과학 입문 강의 5강 듣기', at: new Date(Date.now() - 7200000).toISOString(), read: false, module: 'tasks', ...ex });
  d.notifications.push({ id: uid('nt_'), title: '이번 달 예산 68% 사용', body: '남은 예산을 확인해 보세요', at: new Date(Date.now() - 86400000).toISOString(), read: true, module: 'finance', ...ex });

  // ---- Contacts ----
  d.contacts.push({ id: uid('ct_'), name: '엄마', relation: '가족', description: '항상 응원해 주시는 분', birthday: '1978-05-12', anniversary: '', lastContact: addDays(T, -1), private: false, noteIds: [], tags: ['가족'], createdAt: now, ...ex });
  d.contacts.push({ id: uid('ct_'), name: '누나', relation: '가족', description: '교토에 사는 누나', birthday: '2003-09-02', anniversary: '', lastContact: addDays(T, -3), private: false, noteIds: [], tags: ['가족', '일본'], createdAt: now, ...ex });
  d.contacts.push({ id: uid('ct_'), name: '민준', relation: '친구', description: '방탈출 스태프 친구 · 카메라 담당', birthday: '2009-03-21', anniversary: '', lastContact: addDays(T, -1), private: false, noteIds: [nFest.id], tags: ['학교', '방탈출'], createdAt: now, ...ex });
  d.contacts.push({ id: uid('ct_'), name: '서연', relation: '친구', description: '지구과학 보고서 팀원', birthday: '2009-07-14', anniversary: '', lastContact: addDays(T, -2), private: false, noteIds: [nEarth.id], tags: ['학교', '지구과학'], createdAt: now, ...ex });
  d.contacts.push({ id: uid('ct_'), name: '박지훈 선생님', relation: '선생님', description: '1-9반 담임선생님', birthday: '', anniversary: '', lastContact: addDays(T, -6), private: false, noteIds: [], tags: ['학교'], createdAt: now, ...ex });
  d.contacts.push({ id: uid('ct_'), name: '다영', relation: '친구', description: '주말에 자주 노는 친구', birthday: '2009-11-30', anniversary: '', lastContact: addDays(T, -5), private: true, noteIds: [], tags: ['친구'], createdAt: now, ...ex });

  // ---- Places ----
  d.places.push({ id: uid('pl_'), name: '전주 한옥마을', address: '전북 전주시 완산구 기린대로 99', description: '떡볶이와 길거리 간식이 많은 곳', visitDate: addDays(T, -12), favorite: true, notes: '저녁 노을 사진 찍기 좋음', photoId: null, createdAt: now, ...ex });
  d.places.push({ id: uid('pl_'), name: '국립전주박물관', address: '전북 전주시 완산구 쑥고개로 249', description: '조용히 공부하기 좋은 곳', visitDate: addDays(T, -30), favorite: false, notes: '', photoId: null, createdAt: now, ...ex });
  d.places.push({ id: uid('pl_'), name: '학교 도서관', address: '전주시 학교 안', description: '지구과학 팀 회의 장소', visitDate: T, favorite: true, notes: '조용한 창가 자리 추천', photoId: null, createdAt: now, ...ex });
  d.places.push({ id: uid('pl_'), name: '교토역', address: '日本 京都府 京都市 下京区', description: '다음 일본 여행의 시작점', visitDate: '', favorite: true, notes: '이세탄 쇼핑 리스트 확인', photoId: null, createdAt: now, ...ex });

  d.tags.push(...['지구과학', '방탈출', '공부', 'LIFE OS', '독서', '축제'].map(t => ({ id: uid('tg_'), name: t, createdAt: now, ...ex })));
  d.activityLogs.unshift({ id: uid('log_'), at: now, module: 'settings', message: '예시 데이터가 생성되었습니다', example: true });
}

load();
