// LIFE OS · Settings (profile, theme, widgets, export/import, trash center, activity log, AI key, schema.sql download, reset)
import { store, toCSV, downloadText, WIDGET_META, DEFAULT_WIDGETS } from '../store.js';
import { esc, icon, toast, uid, todayStr, fmtBytes, relTimeLabel, openModal, confirmDialog, fmtWon, fmtMDDOW } from '../util.js';
import { aiModeLabel } from '../ai.js';

export const meta = { id: 'settings', title: '설정', icon: 'settings', group: '시스템' };

const EMOJIS = ['🧑‍🚀', '🧑‍💻', '🦊', '🐱', '🐻', '🐰', '🦉', '🐧', '🐯', '🐹', '🌙', '⭐', '🌊', '🍀', '⚡', '🔥'];
const TZ = ['Asia/Seoul', 'Asia/Tokyo', 'UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London'];
const SECTIONS = [['profile', '프로필', 'users'], ['general', '일반 · 테마', 'sun'], ['dashboard', '대시보드 위젯', 'grid'], ['data', '데이터 백업 · 내보내기', 'download'], ['trash', '휴지통 센터', 'trash'], ['activity', '활동 로그', 'history'], ['ai', 'AI 설정', 'bot'], ['about', '정보 · 스키마', 'book']];
const TRASH_COLLS = [['tasks', '할 일', 'checkSquare'], ['notes', '노트', 'note'], ['events', '일정', 'calendar'], ['projects', '프로젝트', 'folder'], ['goals', '목표', 'target'], ['habits', '습관', 'repeat'], ['routines', '루틴', 'clipboard'], ['journal', '일기', 'journal'], ['contacts', '인물', 'users'], ['places', '장소', 'pin'], ['files', '파일', 'file'], ['transactions', '거래', 'wallet'], ['timeEntries', '시간 기록', 'clock'], ['reminders', '알림', 'bell']];

let section = 'profile';

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent?.section) section = intent.section;
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('settings', 24)} 설정</h1><div class="page-sub">프로필 · 테마 · 데이터 백업 · 휴지통 · AI 키 · Supabase 스키마</div></div>
      <div class="page-actions"><span class="chat-mode">${esc(aiModeLabel())}</span></div>
    </div>
    <div class="settings-layout">
      <nav class="settings-nav">${SECTIONS.map(([k, l, ic]) => `<button class="${section === k ? 'active' : ''}" data-set-sec="${k}">${icon(ic, 15)} ${l}</button>`).join('')}</nav>
      <div data-set-body>${renderSection(root, ctx)}</div>
    </div>`;
  bind(root, ctx);
}

function renderSection(root, ctx) {
  const s = store.settings; const p = store.profile;
  if (section === 'profile') return `<div class="card">
      <div class="card-title mb-12">${icon('users', 16)} 프로필</div>
      <div class="row" style="gap:16px;flex-wrap:wrap;margin-bottom:14px">
        <div style="width:72px;height:72px;border-radius:22px;background:var(--card-3);display:grid;place-items:center;font-size:36px;overflow:hidden;border:1px solid var(--border)">${p.avatarImg ? `<img src="${esc(p.avatarImg)}" alt="프로필 사진" style="width:100%;height:100%;object-fit:cover">` : esc(p.avatar || '🧑‍🚀')}</div>
        <div class="grow" style="min-width:200px"><div class="field-label mb-8">아바타 이모지</div><div class="avatar-picker">${EMOJIS.map(e => `<button class="avatar-pick ${!p.avatarImg && p.avatar === e ? 'active' : ''}" data-avatar-emoji="${e}">${e}</button>`).join('')}</div>
          <div class="row mt-8"><input type="file" accept="image/*" data-avatar-file hidden><button class="btn btn-soft btn-sm" data-avatar-upload>${icon('upload', 13)} 사진 업로드</button>${p.avatarImg ? `<button class="btn btn-ghost btn-sm" data-avatar-remove>사진 제거</button>` : ''}</div></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>이름</label><input class="input" data-prof-name value="${esc(p.name || '')}" placeholder="대시보드 인사말에 표시돼요"></div>
        <div class="field"><label>언어 (기본 UI 라벨)</label><select class="select" data-prof-lang><option value="ko" ${p.language !== 'en' ? 'selected' : ''}>한국어</option><option value="en" ${p.language === 'en' ? 'selected' : ''}>English (basic labels)</option></select></div>
        <div class="field"><label>시간대</label><select class="select" data-prof-tz>${TZ.map(t => `<option ${p.timezone === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label>날짜 형식</label><select class="select" data-prof-df><option value="YYYY-MM-DD" ${p.dateFormat === 'YYYY-MM-DD' ? 'selected' : ''}>YYYY-MM-DD</option><option value="YYYY.MM.DD" ${p.dateFormat === 'YYYY.MM.DD' ? 'selected' : ''}>YYYY.MM.DD</option><option value="MM/DD/YYYY" ${p.dateFormat === 'MM/DD/YYYY' ? 'selected' : ''}>MM/DD/YYYY</option></select></div>
      </div>
      <div class="row mt-16" style="justify-content:flex-end"><button class="btn btn-primary" data-prof-save>${icon('check', 15)} 프로필 저장</button></div>
    </div>`;
  if (section === 'general') return `<div class="card">
      <div class="card-title mb-12">${icon('sun', 16)} 테마</div>
      <div class="grid grid-3">
        ${[['light', '라이트', 'sun', 'Apple 미니멀 · 밝고 깔끔하게'], ['dark', '다크', 'moon', '미드나잇 네이비 · 눈이 편안하게'], ['system', '시스템', 'settings', '기기 설정을 따라가요']].map(([v, l, ic, d]) => `<button class="card flat" data-theme-set="${v}" style="text-align:left;cursor:pointer;border:2px solid ${s.theme === v ? 'var(--blue)' : 'var(--border)'};background:var(--card)"><div class="row" style="margin-bottom:6px"><div class="row-icon ${s.theme === v ? 'blue' : ''}">${icon(ic, 17)}</div><b>${l} 모드</b>${s.theme === v ? `<span class="badge emerald" style="margin-left:auto">사용 중</span>` : ''}</div><div class="small muted">${d}</div></button>`).join('')}
      </div>
      <hr class="divider">
      <div class="set-row"><div class="set-info"><b>알림 소리</b><span>집중 타이머 완료 시 차임 소리</span></div><label class="checkbox-row"><input type="checkbox" data-gen-sound ${s.notify.sound ? 'checked' : ''}> 켜기</label></div>
      <div class="set-row"><div class="set-info"><b>브라우저 알림</b><span>권한 상태: ${'Notification' in window ? Notification.permission : 'unsupported'} · 알림 페이지에서 권한을 요청할 수 있어요</span></div><button class="btn btn-soft btn-sm" data-go-reminders>${icon('bell', 14)} 알림 설정으로</button></div>
      <div class="set-row"><div class="set-info"><b>사이드바 접기 기본값</b><span>데스크톱에서 사이드바를 접은 상태로 시작</span></div><label class="checkbox-row"><input type="checkbox" data-gen-collapse ${s.sidebarCollapsed ? 'checked' : ''}> 접기</label></div>
    </div>`;
  if (section === 'dashboard') {
    const ws = s.dashboard.widgets;
    return `<div class="card">
      <div class="card-head"><div class="card-title">${icon('grid', 16)} 대시보드 위젯 구성</div><div class="row"><button class="btn btn-soft btn-sm" data-w-reset>${icon('reset', 14)} 기본 배치</button><button class="btn btn-primary btn-sm" data-go-dashboard>대시보드에서 편집 →</button></div></div>
      ${ws.map((w, i) => `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--border);gap:8px"><div class="row-icon" style="width:28px;height:28px;border-radius:8px">${icon(WIDGET_META[w.id]?.icon || 'grid', 14)}</div><span class="grow" style="font-size:13px;font-weight:600">${esc(WIDGET_META[w.id]?.title || w.id)}</span><select class="select input-sm" data-w-size-sel="${i}" style="width:auto" ${(WIDGET_META[w.id]?.sizes || []).length <= 1 || w.id === 'hero' ? 'disabled' : ''}>${(WIDGET_META[w.id]?.sizes || ['md']).map(sz => `<option value="${sz}" ${w.size === sz ? 'selected' : ''}>${{ sm: '작게', md: '보통', lg: '크게' }[sz] || sz}</option>`).join('')}</select><button class="icon-btn" data-w-up="${i}" title="위로" ${i === 0 ? 'disabled' : ''}>${icon('chevronUp', 14)}</button><button class="icon-btn" data-w-down="${i}" title="아래로" ${i === ws.length - 1 ? 'disabled' : ''}>${icon('chevronDown', 14)}</button><button class="icon-btn" data-w-rm="${i}" title="숨기기" ${w.id === 'hero' ? 'disabled' : ''}>${icon('x', 14)}</button></div>`).join('')}
      <div class="field-label mt-16 mb-8">숨긴 위젯 추가</div>
      <div class="widget-picker">${Object.keys(WIDGET_META).filter(id => !ws.some(w => w.id === id)).map(id => `<button class="chip clickable" data-w-add-s="${id}">${icon(WIDGET_META[id].icon, 12)} ${esc(WIDGET_META[id].title)} +</button>`).join('') || '<span class="small muted">모든 위젯이 배치되어 있어요</span>'}</div>
    </div>`;
  }
  if (section === 'data') {
    const d = store.data; const allFiles = d.files.filter(f => !f.deletedAt); const totalSize = allFiles.reduce((a, b) => a + (b.size || 0), 0);
    return `<div class="card mb-16">
      <div class="card-title mb-12">${icon('sparkles', 16)} 예시 데이터</div>
      <div class="set-row"><div class="set-info"><b>${s.seeded ? '예시 데이터가 불러와져 있어요' : '예시 데이터가 아직 없어요'}</b><span>예시 데이터는 모든 기능을 미리 체험해 보기 위한 샘플이에요. "지우기"를 누르면 예시만 사라지고 직접 추가한 데이터는 그대로 남아요.</span></div><div class="row"><button class="btn btn-soft btn-sm" data-seed>${icon('sparkles', 14)} 불러오기</button><button class="btn btn-danger btn-sm" data-clear-examples>${icon('trash', 14)} 예시 데이터 지우기</button></div></div>
    </div>
    <div class="card mb-16">
      <div class="card-title mb-12">${icon('download', 16)} 내보내기 · 백업</div>
      <div class="set-row"><div class="set-info"><b>JSON 전체 백업</b><span>프로필·설정·모든 텍스트 데이터를 JSON 파일로 저장해요. (첨부 파일 원본은 IndexedDB에 남아요)</span></div><button class="btn btn-soft btn-sm" data-export-json>${icon('download', 14)} JSON 내보내기</button></div>
      <div class="set-row"><div class="set-info"><b>JSON 백업 복원</b><span>이전에 내보낸 LIFE OS 백업 파일을 불러와 되돌려요. 현재 데이터는 덮어써져요.</span></div><div><input type="file" accept=".json,application/json" data-import-json hidden><button class="btn btn-soft btn-sm" data-import-json-btn>${icon('upload', 14)} 백업 불러오기</button></div></div>
      <div class="set-row"><div class="set-info"><b>CSV 내보내기</b><span>스프레드시트에서 열 수 있는 CSV로 저장해요 (UTF-8 BOM)</span></div><div class="row wrap">${[['tasks', '할 일'], ['events', '일정'], ['transactions', '거래'], ['journal', '일기'], ['timeEntries', '시간 기록'], ['notes', '노트']].map(([k, l]) => `<button class="btn btn-soft btn-sm" data-export-csv="${k}">${l}</button>`).join('')}</div></div>
      <div class="set-row"><div class="set-info"><b>Supabase PostgreSQL 스키마 (schema.sql)</b><span>29개 테이블 · user_id FK · RLS 정책 · 인덱스 · updated_at 트리거가 들어 있는 SQL 파일을 내려받아요. 나중에 여러 기기 동기화(Supabase)를 붙일 때 그대로 실행하면 돼요.</span></div><a class="btn btn-primary btn-sm" href="supabase/schema.sql" download="life-os-supabase-schema.sql">${icon('download', 14)} schema.sql 다운로드</a></div>
    </div>
    <div class="card">
      <div class="card-title mb-12">${icon('book', 16)} 저장 공간</div>
      <div class="set-row"><div class="set-info"><b>라이브러리 파일</b><span>${allFiles.length}개 · ${fmtBytes(totalSize)} — IndexedDB(<code>lifeos-db</code>)에 저장</span></div><button class="btn btn-soft btn-sm" data-go-library>라이브러리 열기</button></div>
      <div class="set-row"><div class="set-info"><b>텍스트 데이터</b><span>localStorage(<code>lifeos.state.v1</code>) · ${(JSON.stringify(store.state).length / 1024).toFixed(1)} KB</span></div><span class="tag emerald">자동 저장 중</span></div>
    </div>`;
  }
  if (section === 'trash') {
    const items = [];
    TRASH_COLLS.forEach(([coll, label, ic]) => { (store.data[coll] || []).forEach(x => { if (x.deletedAt) items.push({ coll, label, ic, id: x.id, title: x.title || x.name || x.memo || x.activity || `${x.date || ''} 기록` }); }); });
    items.sort((a, b) => ((store.data[b.coll].find(x => x.id === b.id)?.deletedAt || '').localeCompare(store.data[a.coll].find(x => x.id === a.id)?.deletedAt || '')));
    return `<div class="card">
      <div class="card-head"><div class="card-title">${icon('trash', 16)} 휴지통 센터 (${items.length})</div><span class="card-sub">삭제한 항목을 복원하거나 영구 삭제할 수 있어요</span></div>
      ${items.length ? items.map(it => { const rec = store.data[it.coll].find(x => x.id === it.id); return `<div class="trash-item"><div class="row-icon">${icon(it.ic, 15)}</div><div class="grow" style="min-width:0"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(it.title)}</div><div class="small muted">${it.label} · ${rec?.deletedAt ? relTimeLabel(rec.deletedAt) + ' 삭제' : '삭제됨'}</div></div><button class="btn btn-soft btn-sm" data-trash-restore="${it.coll}|${it.id}">${icon('reset', 13)} 복원</button><button class="btn btn-danger btn-sm" data-trash-purge="${it.coll}|${it.id}">${icon('trash', 13)} 영구 삭제</button></div>`; }).join('') : `<div class="empty"><div class="empty-ic">${icon('trash', 22)}</div><h4>휴지통이 비어 있어요</h4><p>할 일·노트·일정 등을 삭제하면 여기서 복원할 수 있어요.</p></div>`}
      <div class="small muted mt-12">라이브러리 파일 휴지통은 라이브러리 → 휴지통에서 관리해요.</div>
    </div>`;
  }
  if (section === 'activity') {
    const logs = store.data.activityLogs || [];
    return `<div class="card">
      <div class="card-head"><div class="card-title">${icon('history', 16)} 활동 로그 (${logs.length})</div><button class="btn btn-ghost btn-sm" data-log-clear>로그 지우기</button></div>
      ${logs.length ? logs.slice(0, 120).map(l => `<div class="act-log-item"><span class="tag" style="min-width:62px;justify-content:center">${esc(l.module || 'app')}</span><span class="grow">${esc(l.message)}</span><span class="muted tiny nowrap">${relTimeLabel(l.at)}</span></div>`).join('') : `<div class="empty"><div class="empty-ic">${icon('history', 22)}</div><h4>활동 로그가 없어요</h4><p>할 일 완료, 노트 작성, AI 명령 등 활동이 여기에 기록돼요.</p></div>`}
    </div>`;
  }
  if (section === 'ai') {
    const ai = s.ai || {};
    return `<div class="card">
      <div class="card-title mb-12">${icon('bot', 16)} AI 비서 설정</div>
      <div class="set-row"><div class="set-info"><b>현재 모드</b><span>${esc(aiModeLabel())} — API 키가 없어도 자연어 명령·데이터 분석·수학·내장 지식·위키백과 실시간 검색이 모두 동작해요.</span></div><span class="chat-mode ${ai.apiKey ? 'ext' : ''}">${esc(aiModeLabel())}</span></div>
      <div class="progress-warn mb-12" style="background:var(--orange-soft);color:var(--orange)">${icon('lock', 14)} 보안 안내: 입력한 API 키는 <b>이 브라우저의 localStorage에만</b> 저장되며, LIFE OS 코드·GitHub 저장소·다른 기기로 전송되지 않아요. 공용 기기에서는 입력하지 마세요. 키를 입력하면 AI 비서가 내 데이터 요약을 함께 보내 사용자가 설정한 API(OpenAI 호환 chat/completions)로 답하게 돼요.</div>
      <div class="form-grid">
        <div class="field full"><label>API Key (선택)</label><input class="input" type="password" data-ai-key value="${esc(ai.apiKey || '')}" placeholder="sk-… (비워 두면 로컬 + 위키 모드로 동작)" autocomplete="off"></div>
        <div class="field"><label>Endpoint (OpenAI 호환)</label><input class="input" data-ai-endpoint value="${esc(ai.endpoint || 'https://api.openai.com/v1/chat/completions')}"></div>
        <div class="field"><label>모델</label><input class="input" data-ai-model value="${esc(ai.model || 'gpt-4o-mini')}" placeholder="gpt-4o-mini"></div>
      </div>
      <div class="row between mt-16 wrap" style="gap:8px"><button class="btn btn-danger btn-sm" data-ai-clear-key>${icon('trash', 14)} API 키 삭제</button><div class="row"><button class="btn btn-soft btn-sm" data-ai-test>${icon('sparkles', 14)} 연결 테스트</button><button class="btn btn-primary btn-sm" data-ai-save>${icon('check', 15)} AI 설정 저장</button></div></div>
    </div>`;
  }
  // about
  return `<div class="card mb-16">
      <div class="row" style="gap:14px;margin-bottom:12px"><div class="brand-mark" style="width:44px;height:44px;border-radius:14px">${icon('sparkles', 22)}</div><div><h3 style="font-size:18px">LIFE OS <span class="tag emerald">v1.0</span></h3><div class="small muted">통합 개인 운영체제 · Personal Operating System</div></div></div>
      <p class="sub" style="font-size:13px;line-height:1.7">일정, 할 일, 프로젝트, 목표, 습관, 루틴, 노트, 라이브러리, 일기, 재정, 시간 추적, 집중, 분석, AI 비서, 연락처, 장소, 알림과 함께 <b>굿노트식 필기 노트</b> · <b>공학용 계산기</b>까지 한곳에서 관리하는 웹앱이에요. 모든 데이터는 이 브라우저(localStorage + IndexedDB)에 실제로 저장되고 새로고침해도 유지돼요.</p>
      <hr class="divider">
      <div class="card-title mb-8">${icon('check', 15)} 22개 모듈</div>
      <div class="row wrap">${['대시보드', '캘린더', '할 일', '프로젝트', '목표', '습관', '루틴', '노트', '라이브러리', '일기', '재정', '시간 추적', '분석', 'AI 비서', '검색', '알림', '집중', '인물', '장소', '설정', '필기 노트', '계산기'].map(m => `<span class="tag">${m}</span>`).join('')}</div>
    </div>
    <div class="card mb-16">
      <div class="card-title mb-8">${icon('command', 15)} 단축키</div>
      <div class="set-row"><div class="set-info"><b>전체 검색 · 명령 팔레트</b><span>어디서든 열 수 있어요</span></div><span class="chip">⌘K / Ctrl+K</span></div>
      <div class="set-row"><div class="set-info"><b>닫기</b><span>모달, 검색 팔레트, 모바일 사이드바 닫기</span></div><span class="chip">ESC</span></div>
      <div class="set-row"><div class="set-info"><b>계산기</b><span>상단 바의 계산기 버튼 또는 명령 팔레트</span></div><span class="chip">${icon('calculator', 12)} 버튼</span></div>
    </div>
    <div class="card mb-16">
      <div class="card-title mb-8">${icon('book', 15)} PWA · 오프라인</div>
      <p class="sub small" style="line-height:1.7">이 사이트는 PWA(Progressive Web App)로 설치할 수 있어요. iPhone/iPad는 Safari 공유 → "홈 화면에 추가", PC는 주소창의 설치 아이콘을 누르면 돼요. 서비스 워커가 앱 파일을 캐시해서 오프라인에서도 앱이 열리고, 데이터는 기기에 저장돼요. (위키백과 실시간 검색과 외부 AI API는 인터넷이 필요해요.)</p>
    </div>
    <div class="card mb-16">
      <div class="card-title mb-8">${icon('download', 15)} Supabase 스키마</div>
      <p class="sub small" style="line-height:1.7">29개 테이블(<code>profiles, calendars, events, tasks, task_subtasks, projects, project_tasks, goals, goal_milestones, habits, habit_logs, routines, routine_items, notes, folders, files, journal_entries, transactions, budgets, time_entries, focus_sessions, reminders, contacts, places, tags, entity_tags, notifications, activity_logs, user_settings</code>)의 PostgreSQL 스키마가 <code>supabase/schema.sql</code>에 들어 있어요. user_id 외래키, RLS 정책, 인덱스, updated_at 트리거 포함.</p>
      <a class="btn btn-primary btn-sm mt-8" href="supabase/schema.sql" download="life-os-supabase-schema.sql">${icon('download', 14)} schema.sql 다운로드</a>
    </div>
    <div class="card" style="border-color:color-mix(in srgb, var(--red) 35%, var(--border))">
      <div class="card-title mb-8" style="color:var(--red)">${icon('trash', 15)} 전체 데이터 초기화 · 계정 삭제</div>
      <p class="sub small" style="line-height:1.6">이 브라우저에 저장된 LIFE OS의 모든 데이터(텍스트·설정·IndexedDB 파일·필기 노트)를 완전히 지워요. 되돌릴 수 없어요.</p>
      <button class="btn btn-danger-solid btn-sm mt-8" data-reset-all>${icon('trash', 14)} 모든 데이터 초기화</button>
    </div>`;
}

function csvFor(kind) {
  const d = store.data; const T = todayStr();
  if (kind === 'tasks') return toCSV(d.tasks.filter(x => !x.deletedAt), [{ label: '제목', key: 'title' }, { label: '상태', key: 'status' }, { label: '우선순위', key: 'priority' }, { label: '마감일', key: 'dueDate' }, { label: '시작일', key: 'startDate' }, { label: '카테고리', key: 'category' }, { label: '태그', get: r => (r.tags || []).join('; ') }, { label: '하위작업', get: r => `${(r.subtasks || []).filter(s => s.done).length}/${(r.subtasks || []).length}` }, { label: '메모', key: 'notes' }, { label: '완료일', key: 'completedAt' }]);
  if (kind === 'events') return toCSV(d.events.filter(x => !x.deletedAt), [{ label: '제목', key: 'title' }, { label: '시작', key: 'start' }, { label: '종료', key: 'end' }, { label: '종일', key: 'allDay' }, { label: '카테고리', key: 'category' }, { label: '장소', key: 'location' }, { label: '반복', key: 'recurrence' }, { label: '설명', key: 'description' }]);
  if (kind === 'transactions') return toCSV(d.transactions.filter(x => !x.deletedAt), [{ label: '날짜', key: 'date' }, { label: '구분', key: 'type' }, { label: '카테고리', key: 'category' }, { label: '금액', key: 'amount' }, { label: '메모', key: 'memo' }]);
  if (kind === 'journal') return toCSV(d.journal.filter(x => !x.deletedAt), [{ label: '날짜', key: 'date' }, { label: '제목', key: 'title' }, { label: '기분', key: 'mood' }, { label: '내용', key: 'content' }, { label: '기억에 남는 순간', key: 'moments' }, { label: '태그', get: r => (r.tags || []).join('; ') }, { label: '비공개', key: 'private' }]);
  if (kind === 'timeEntries') return toCSV(d.timeEntries.filter(x => !x.deletedAt), [{ label: '날짜', key: 'date' }, { label: '활동', key: 'activity' }, { label: '카테고리', key: 'category' }, { label: '시작', key: 'start' }, { label: '종료', key: 'end' }, { label: '분', key: 'minutes' }, { label: '메모', key: 'note' }]);
  if (kind === 'notes') return toCSV(d.notes.filter(x => !x.deletedAt), [{ label: '제목', key: 'title' }, { label: '폴더', get: r => (d.folders.find(f => f.id === r.folderId)?.name || '') }, { label: '태그', get: r => (r.tags || []).join('; ') }, { label: '내용', get: r => (r.blocks || []).map(b => b.text).filter(Boolean).join('\n') }, { label: '수정일', key: 'updatedAt' }]);
  return '';
}

function bind(root, ctx) {
  root.onclick = async e => {
    const d = store.data; const s = store.settings; const p = store.profile;
    const sec = e.target.closest('[data-set-sec]'); if (sec) { section = sec.dataset.setSec; ctx.refresh(); return; }
    // profile
    const em = e.target.closest('[data-avatar-emoji]'); if (em) { p.avatar = em.dataset.avatarEmoji; p.avatarImg = null; store.mutate(() => {}, 'settings', '프로필 아바타 변경', 'settings'); return; }
    if (e.target.closest('[data-avatar-upload]')) { root.querySelector('[data-avatar-file]')?.click(); return; }
    if (e.target.closest('[data-avatar-remove]')) { p.avatarImg = null; store.mutate(() => {}, 'settings', '프로필 사진 제거', 'settings'); return; }
    if (e.target.closest('[data-prof-save]')) {
      const q = sel => root.querySelector(sel);
      p.name = q('[data-prof-name]').value.trim(); p.language = q('[data-prof-lang]').value; p.timezone = q('[data-prof-tz]').value; p.dateFormat = q('[data-prof-df]').value;
      store.mutate(() => {}, 'settings', '프로필 저장', 'settings'); toast('프로필을 저장했어요', 'success'); return;
    }
    // general
    const th = e.target.closest('[data-theme-set]'); if (th) { s.theme = th.dataset.themeSet; store.mutate(() => {}, 'settings', `테마 변경: ${s.theme}`, 'settings'); toast(`${{ light: '라이트', dark: '다크', system: '시스템' }[s.theme]} 모드로 바꿨어요`, 'success'); return; }
    if (e.target.closest('[data-go-reminders]')) { ctx.navigate('#/reminders'); return; }
    // dashboard widgets
    if (e.target.closest('[data-w-reset]')) { s.dashboard.widgets = DEFAULT_WIDGETS.map(w => ({ ...w })); store.mutate(() => {}, 'settings', '대시보드 위젯 기본 배치 복원', 'settings'); toast('기본 배치로 되돌렸어요', 'success'); return; }
    if (e.target.closest('[data-go-dashboard]')) { ctx.navigate('#/dashboard'); return; }
    const wa = e.target.closest('[data-w-add-s]'); if (wa) { s.dashboard.widgets.push({ id: wa.dataset.wAddS, size: WIDGET_META[wa.dataset.wAddS].sizes[0] }); store.mutate(() => {}, 'no-render:settings'); ctx.refresh(); return; }
    const wu = e.target.closest('[data-w-up]'); if (wu) { const i = +wu.dataset.wUp; if (i > 0) { const ws = s.dashboard.widgets; [ws[i - 1], ws[i]] = [ws[i], ws[i - 1]]; store.mutate(() => {}, 'no-render:settings'); ctx.refresh(); } return; }
    const wd = e.target.closest('[data-w-down]'); if (wd) { const i = +wd.dataset.wDown; const ws = s.dashboard.widgets; if (i < ws.length - 1) { [ws[i + 1], ws[i]] = [ws[i], ws[i + 1]]; store.mutate(() => {}, 'no-render:settings'); ctx.refresh(); } return; }
    const wr = e.target.closest('[data-w-rm]'); if (wr) { s.dashboard.widgets.splice(+wr.dataset.wRm, 1); store.mutate(() => {}, 'no-render:settings'); ctx.refresh(); return; }
    // data
    if (e.target.closest('[data-seed]')) { await store.seedExamples(); toast('예시 데이터를 불러왔어요 ✨', 'success'); ctx.refresh(); return; }
    if (e.target.closest('[data-clear-examples]')) { const ok = await confirmDialog('예시 데이터를 지울까요?', '예시 데이터만 삭제되고 직접 추가한 데이터는 그대로 남아요.', { okText: '지우기', danger: true }); if (ok) { await store.clearExamples(); toast('예시 데이터를 지웠어요', 'success'); ctx.refresh(); } return; }
    if (e.target.closest('[data-export-json]')) { downloadText(`life-os-backup-${todayStr()}.json`, store.exportJSON(), 'application/json'); toast('JSON 백업을 저장했어요', 'success'); return; }
    if (e.target.closest('[data-import-json-btn]')) { root.querySelector('[data-import-json]')?.click(); return; }
    const cs = e.target.closest('[data-export-csv]');
    if (cs) { const k = cs.dataset.exportCsv; downloadText(`life-os-${k}-${todayStr()}.csv`, csvFor(k), 'text/csv;charset=utf-8'); toast('CSV를 저장했어요', 'success'); return; }
    // trash
    const tr = e.target.closest('[data-trash-restore]');
    if (tr) { const [coll, id] = tr.dataset.trashRestore.split('|'); store.restore(coll, id); store.log('settings', `휴지통 복원: ${coll}`); store.commit('restore'); toast('복원했어요', 'success'); return; }
    const tp = e.target.closest('[data-trash-purge]');
    if (tp) { const [coll, id] = tp.dataset.trashPurge.split('|'); const ok = await confirmDialog('영구 삭제할까요?', '이 항목을 완전히 삭제해요. 되돌릴 수 없어요.', { okText: '영구 삭제', danger: true }); if (ok) { if (coll === 'files') { try { await import('../idb.js').then(m => m.idbDel('files', id)); } catch (err) { /* ignore */ } } store.purge(coll, id); store.log('settings', `영구 삭제: ${coll}`); store.commit('purge'); toast('영구 삭제했어요', 'success'); } return; }
    // activity
    if (e.target.closest('[data-log-clear]')) { d.activityLogs = []; store.mutate(() => {}, 'no-render:settings', null, ''); ctx.refresh(); toast('활동 로그를 지웠어요', 'success'); return; }
    // ai
    if (e.target.closest('[data-ai-save]')) {
      const q = sel => root.querySelector(sel);
      s.ai = { apiKey: q('[data-ai-key]').value.trim(), endpoint: q('[data-ai-endpoint]').value.trim() || 'https://api.openai.com/v1/chat/completions', model: q('[data-ai-model]').value.trim() || 'gpt-4o-mini' };
      store.mutate(() => {}, 'settings', s.ai.apiKey ? 'AI API 키 저장 (브라우저 로컬)' : 'AI 설정 저장 (로컬 모드)', 'settings'); toast(s.ai.apiKey ? 'AI 설정을 저장했어요 — 다음 질문부터 사용자 API를 써요' : '로컬 + 위키 지식 모드로 설정했어요', 'success'); return;
    }
    if (e.target.closest('[data-ai-clear-key]')) { s.ai = { apiKey: '', endpoint: s.ai?.endpoint || 'https://api.openai.com/v1/chat/completions', model: s.ai?.model || 'gpt-4o-mini' }; store.mutate(() => {}, 'settings', 'AI API 키 삭제', 'settings'); toast('API 키를 삭제했어요 — 로컬 모드로 동작해요', 'success'); return; }
    if (e.target.closest('[data-ai-test]')) {
      const key = root.querySelector('[data-ai-key]').value.trim(); const ep = root.querySelector('[data-ai-endpoint]').value.trim(); const model = root.querySelector('[data-ai-model]').value.trim() || 'gpt-4o-mini';
      if (!key || !ep) return toast('API 키와 Endpoint를 입력해 주세요. (비워 두면 로컬 + 위키 모드로 충분해요)', 'warning');
      toast('연결을 테스트하는 중…', 'info');
      try {
        const res = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ping — reply with "pong"' }], max_tokens: 8 }) });
        if (res.ok) toast('연결 성공! 사용자 AI API가 응답했어요 ✅', 'success'); else toast(`연결 실패 (HTTP ${res.status}) — 키·Endpoint·모델을 확인해 주세요`, 'danger');
      } catch (err) { toast('연결 실패: ' + (err.message || '네트워크 오류'), 'danger'); }
      return;
    }
    // reset all
    if (e.target.closest('[data-reset-all]')) {
      const ok1 = await confirmDialog('모든 데이터를 초기화할까요?', '이 브라우저의 LIFE OS 데이터(텍스트·설정·파일·필기)가 모두 삭제돼요. 되돌릴 수 없어요.', { okText: '계속', danger: true });
      if (!ok1) return;
      const ok2 = await confirmDialog('정말요? 마지막 확인', '"초기화"를 누르면 즉시 모든 데이터가 삭제되고 빈 LIFE OS로 돌아가요. 먼저 JSON 백업을 받아 두는 걸 추천해요.', { okText: '초기화', danger: true });
      if (!ok2) return;
      try { const m = await import('../idb.js'); await m.idbClearAll(); } catch (err) { /* ignore */ }
      store.resetAll(); toast('모든 데이터를 초기화했어요', 'success'); ctx.navigate('#/dashboard'); return;
    }
  };
  root.onchange = e => {
    const t = e.target;
    if (t.matches('[data-gen-sound]')) { store.settings.notify.sound = t.checked; store.commit('settings'); }
    if (t.matches('[data-gen-collapse]')) { store.settings.sidebarCollapsed = t.checked; document.getElementById('app').classList.toggle('collapsed', t.checked); store.commit('settings'); }
    if (t.matches('[data-w-size-sel]')) { const i = +t.dataset.wSizeSel; store.settings.dashboard.widgets[i].size = t.value; store.mutate(() => {}, 'no-render:settings'); ctx.refresh(); }
    if (t.matches('[data-avatar-file]')) {
      const f = t.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); const sz = Math.min(img.width, img.height); g.drawImage(img, (img.width - sz) / 2, (img.height - sz) / 2, sz, sz, 0, 0, 128, 128); store.profile.avatarImg = c.toDataURL('image/jpeg', 0.86); store.mutate(() => {}, 'settings', '프로필 사진 변경', 'settings'); toast('프로필 사진을 저장했어요', 'success'); }; img.src = reader.result; };
      reader.readAsDataURL(f);
    }
    if (t.matches('[data-import-json]')) {
      const f = t.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try { store.importJSON(reader.result); toast('백업을 복원했어요', 'success'); ctx.refresh(); } catch (err) { toast('복원 실패: ' + err.message, 'danger'); }
      };
      reader.readAsText(f);
    }
  };
}
