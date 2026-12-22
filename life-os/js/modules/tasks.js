// LIFE OS · Tasks (list + kanban, priorities, subtasks, recurring, projects/goals, overdue)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, addMonths, parseDate, fmtMD, openModal, confirmDialog, fmtBytes } from '../util.js';
import { active, overdueTasks } from '../metrics.js';

export const meta = { id: 'tasks', title: '할 일', short: '할 일', icon: 'checkSquare', group: '개요' };

let view = 'list'; // list | kanban
let filter = 'all'; // all | active | done | overdue
let search = '';
let category = 'all';

const PRIO_LABEL = { urgent: '긴급', high: '높음', medium: '보통', low: '낮음' };
const STATUS_LABEL = { todo: '할 일', in_progress: '진행 중', done: '완료' };

function sortTasks(list) {
  const pOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
  return [...list].sort((a, b) => {
    if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (!a.dueDate && b.dueDate) return 1; if (a.dueDate && !b.dueDate) return -1;
    return (pOrder[a.priority] ?? 9) - (pOrder[b.priority] ?? 9);
  });
}

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const T = todayStr(); const d = store.data;
  let all = active(d.tasks);
  const cats = [...new Set(all.map(t => t.category).filter(Boolean))];
  const counts = { all: all.length, active: all.filter(t => t.status !== 'done').length, done: all.filter(t => t.status === 'done').length, overdue: overdueTasks().length };
  let list = all.filter(t => {
    if (filter === 'active' && t.status === 'done') return false;
    if (filter === 'done' && t.status !== 'done') return false;
    if (filter === 'overdue' && !(t.status !== 'done' && t.dueDate && t.dueDate < T)) return false;
    if (category !== 'all' && t.category !== category) return false;
    if (search) { const q = search.toLowerCase(); if (!((t.title || '') + ' ' + (t.notes || '') + ' ' + (t.tags || []).join(' ') + ' ' + (t.category || '')).toLowerCase().includes(q)) return false; }
    return true;
  });
  const doneToday = all.filter(t => t.status === 'done' && (t.completedAt || '').slice(0, 10) === T).length;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('checkSquare', 24)} 할 일</h1><div class="page-sub">할 일 <b>${counts.active}개 남음</b> · 오늘 완료 ${doneToday}개 · 기한 지남 <b class="${counts.overdue ? 'text-red' : ''}">${counts.overdue}개</b></div></div>
      <div class="page-actions">
        <div class="segmented"><button data-tv="list" class="${view === 'list' ? 'active' : ''}">${icon('list', 14)} 목록</button><button data-tv="kanban" class="${view === 'kanban' ? 'active' : ''}">${icon('kanban', 14)} 보드</button></div>
        <button class="btn btn-primary" data-new-task>${icon('plus', 16)} 새 할 일</button>
      </div>
    </div>
    <div class="card tight mb-16">
      <div class="row wrap between" style="gap:10px">
        <div class="row wrap">${[['all', '전체'], ['active', '미완료'], ['done', '완료'], ['overdue', '기한 지남']].map(([k, l]) => `<button class="chip clickable ${filter === k ? 'active' : ''}" data-filter="${k}">${l} <span style="opacity:.7">${counts[k]}</span></button>`).join('')}</div>
        <div class="row wrap"><select class="select input-sm" data-cat-filter style="width:auto"><option value="all">모든 카테고리</option>${cats.map(c => `<option ${category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><input class="input input-sm" data-task-search placeholder="할 일 검색" value="${esc(search)}" style="width:170px"></div>
      </div>
    </div>
    ${!all.length ? emptyState('아직 할 일이 없어요', '데이터 없음 — 첫 할 일을 추가해 보세요. 또는 대시보드에서 예시 데이터를 불러와 체험할 수 있어요.') :
      (view === 'list' ? renderList(sortTasks(list), ctx) : renderKanban(list, ctx))}
  `;
  bind(root, ctx);
  if (intent?.openTask) { const t = d.tasks.find(x => x.id === intent.openTask); if (t) openTaskModal(t.id, ctx); }
}
function emptyState(title, desc) {
  return `<div class="card"><div class="empty"><div class="empty-ic">${icon('checkSquare', 24)}</div><h4>${title}</h4><p>${desc}</p><div class="row"><button class="btn btn-primary btn-sm" data-new-task>${icon('plus', 14)} 할 일 추가</button></div></div></div>`;
}

function taskChips(t, ctx) {
  const d = store.data; const proj = t.projectId ? d.projects.find(p => p.id === t.projectId) : null; const goal = t.goalId ? d.goals.find(g => g.id === t.goalId) : null;
  const T = todayStr(); const overdue = t.status !== 'done' && t.dueDate && t.dueDate < T;
  return `${t.priority && t.priority !== 'medium' ? `<span class="badge ${t.priority}">${PRIO_LABEL[t.priority]}</span>` : ''}
    ${t.dueDate ? `<span class="tag ${overdue ? 'red' : t.dueDate === T ? 'blue' : ''}">${icon('calendar', 10)} ${t.dueDate === T ? '오늘' : fmtMD(t.dueDate)}${overdue ? ' · 지남' : ''}</span>` : ''}
    ${t.status === 'in_progress' ? '<span class="tag violet">진행 중</span>' : ''}
    ${t.category ? `<span class="tag">${esc(t.category)}</span>` : ''}
    ${(t.tags || []).slice(0, 3).map(tg => `<span class="tag">#${esc(tg)}</span>`).join('')}
    ${proj ? `<span class="tag blue" data-open-proj="${proj.id}">${icon('folder', 10)} ${esc(proj.name)}</span>` : ''}
    ${goal ? `<span class="tag emerald" data-open-goal="${goal.id}">${icon('target', 10)} ${esc(goal.title)}</span>` : ''}
    ${t.recurrence && t.recurrence !== 'none' ? `<span class="tag" title="반복">${icon('repeat', 10)} ${t.recurrence === 'daily' ? '매일' : t.recurrence === 'weekly' ? '매주' : '매월'}</span>` : ''}`;
}

function renderList(list, ctx) {
  if (!list.length) return `<div class="card"><div class="empty"><div class="empty-ic">${icon('search', 22)}</div><h4>조건에 맞는 할 일이 없어요</h4><p>필터나 검색어를 바꿔 보세요.</p></div></div>`;
  return `<div class="col gap-12">${list.map(t => {
    const sub = t.subtasks || []; const sd = sub.filter(s => s.done).length; const T = todayStr(); const overdue = t.status !== 'done' && t.dueDate && t.dueDate < T;
    return `<div class="task-item ${t.status === 'done' ? 'done' : ''} ${overdue ? 'overdue' : ''}" data-task-id="${t.id}">
      <button class="round-check ${t.status === 'done' ? 'done' : ''}" data-toggle-task="${t.id}" aria-label="완료 토글">${icon('check', 13)}</button>
      <div class="grow" data-edit-task="${t.id}" style="cursor:pointer;min-width:0">
        <div class="task-title ${t.status === 'done' ? 'strike' : ''}">${esc(t.title)}</div>
        <div class="task-line">${taskChips(t, ctx)}${sub.length ? `<span class="tag">${icon('checkSquare', 10)} ${sd}/${sub.length}</span>` : ''}${(t.fileIds || []).length ? `<span class="tag">${icon('file', 10)} ${t.fileIds.length}</span>` : ''}</div>
        ${t.notes ? `<div class="small muted mt-8 clamp2">${esc(t.notes)}</div>` : ''}
      </div>
      <button class="icon-btn" data-status-next="${t.id}" title="상태 변경 (${STATUS_LABEL[t.status]})">${icon('refresh', 15)}</button>
      <button class="icon-btn" data-edit-task="${t.id}" title="수정">${icon('edit', 15)}</button>
    </div>`;
  }).join('')}</div>`;
}

function renderKanban(list, ctx) {
  const cols = [['todo', '할 일'], ['in_progress', '진행 중'], ['done', '완료']];
  return `<div class="kanban">${cols.map(([st, label]) => {
    const items = sortTasks(list.filter(t => t.status === st));
    return `<div class="kcol" data-kcol="${st}">
      <div class="kcol-head"><span style="background:transparent;padding:0;font-size:12.5px">${label}</span><span>${items.length}</span> <button class="icon-btn" data-new-task-status="${st}" title="이 컬럼에 추가" style="width:24px;height:24px">${icon('plus', 14)}</button></div>
      ${items.map(t => { const T = todayStr(); const overdue = t.status !== 'done' && t.dueDate && t.dueDate < T; const sub = t.subtasks || []; return `<div class="kcard" draggable="true" data-kcard="${t.id}" data-edit-task="${t.id}">
        <div class="kt">${esc(t.title)}</div>
        <div class="task-line">${taskChips(t, ctx)}${sub.length ? `<span class="tag">${sub.filter(s => s.done).length}/${sub.length}</span>` : ''}</div>
      </div>`; }).join('') || `<div class="small muted" style="padding:8px;text-align:center">카드 없음</div>`}
    </div>`;
  }).join('')}</div><div class="small muted mt-12">카드를 드래그해서 컬럼 사이를 옮길 수 있어요.</div>`;
}

function bind(root, ctx) {
  root.onclick = async e => {
    const tv = e.target.closest('[data-tv]'); if (tv) { view = tv.dataset.tv; ctx.refresh(); return; }
    const fl = e.target.closest('[data-filter]'); if (fl) { filter = fl.dataset.filter; ctx.refresh(); return; }
    const nt = e.target.closest('[data-new-task]'); if (nt) { openTaskModal(null, ctx, { dueDate: todayStr() }); return; }
    const nts = e.target.closest('[data-new-task-status]'); if (nts) { openTaskModal(null, ctx, { status: nts.dataset.newTaskStatus, dueDate: null }); return; }
    const tg = e.target.closest('[data-toggle-task]'); if (tg) { e.stopPropagation(); toggleTask(tg.dataset.toggleTask); return; }
    if (e.target.closest('[data-open-proj]')) { ctx.navigate('#/projects', { openProject: e.target.closest('[data-open-proj]').dataset.openProj }); return; }
    if (e.target.closest('[data-open-goal]')) { ctx.navigate('#/goals', { openGoal: e.target.closest('[data-open-goal]').dataset.openGoal }); return; }
    const sn = e.target.closest('[data-status-next]'); if (sn) { e.stopPropagation(); cycleStatus(sn.dataset.statusNext); return; }
    const ed = e.target.closest('[data-edit-task]'); if (ed) { openTaskModal(ed.dataset.editTask, ctx); return; }
  };
  const sf = root.querySelector('[data-task-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-task-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
  const cf = root.querySelector('[data-cat-filter]'); if (cf) cf.onchange = () => { category = cf.value; ctx.refresh(); };
  // kanban drag & drop
  let dragId = null;
  root.querySelectorAll('[data-kcard]').forEach(card => {
    card.addEventListener('dragstart', e => { dragId = card.dataset.kcard; card.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* ignore */ } });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragId = null; root.querySelectorAll('.kcol').forEach(c => c.classList.remove('drag-over')); });
  });
  root.querySelectorAll('[data-kcol]').forEach(col => {
    col.addEventListener('dragover', e => { if (dragId) { e.preventDefault(); col.classList.add('drag-over'); } });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('drag-over'); const id = dragId; if (!id) return; setStatus(id, col.dataset.kcol); });
  });
}

function toggleTask(id) {
  const t = store.data.tasks.find(x => x.id === id); if (!t) return; const now = new Date().toISOString();
  if (t.status === 'done') { t.status = 'todo'; t.completedAt = null; }
  else {
    t.status = 'done'; t.completedAt = now;
    if (t.recurrence && t.recurrence !== 'none' && t.dueDate) {
      const nextDue = t.recurrence === 'daily' ? addDays(t.dueDate, 1) : t.recurrence === 'weekly' ? addDays(t.dueDate, 7) : addMonths(t.dueDate, 1);
      const dup = { ...t, id: uid('tsk_'), status: 'todo', completedAt: null, dueDate: nextDue, startDate: t.startDate ? addDays(t.startDate, t.recurrence === 'daily' ? 1 : t.recurrence === 'weekly' ? 7 : 30) : null, subtasks: (t.subtasks || []).map(s => ({ ...s, done: false })), createdAt: now, updatedAt: now };
      store.data.tasks.push(dup); toast(`반복 할 일 — 다음 마감(${nextDue})을 자동으로 만들었어요`, 'info');
    }
  }
  t.updatedAt = now; store.mutate(() => {}, 'task', t.status === 'done' ? `할 일 완료: ${t.title}` : `할 일 되돌림: ${t.title}`, 'tasks');
}
function setStatus(id, status) { const t = store.data.tasks.find(x => x.id === id); if (!t || t.status === status) return; t.status = status; t.completedAt = status === 'done' ? new Date().toISOString() : null; t.updatedAt = new Date().toISOString(); store.mutate(() => {}, 'task', `할 일 상태 변경: ${t.title} → ${STATUS_LABEL[status]}`, 'tasks'); }
function cycleStatus(id) { const t = store.data.tasks.find(x => x.id === id); if (!t) return; const order = ['todo', 'in_progress', 'done']; setStatus(id, order[(order.indexOf(t.status) + 1) % 3]); }

export function openTaskModal(taskId, ctx, defaults = {}) {
  const d = store.data; const existing = taskId ? d.tasks.find(t => t.id === taskId) : null;
  const t = existing || { id: null, title: '', notes: '', priority: 'medium', status: 'todo', startDate: null, dueDate: null, category: '', tags: [], subtasks: [], recurrence: 'none', projectId: null, goalId: null, fileIds: [], ...defaults };
  let subtasks = (t.subtasks || []).map(s => ({ ...s }));
  let tags = [...(t.tags || [])];
  let fileIds = [...(t.fileIds || [])];
  const projects = active(d.projects); const goals = active(d.goals); const files = active(d.files);
  const cats = [...new Set(active(d.tasks).map(x => x.category).filter(Boolean))];
  openModal({
    title: existing ? '할 일 상세 · 수정' : '새 할 일', size: 'lg',
    body: `<div class="col gap-12">
      <div class="field"><label>제목 *</label><input class="input" data-t-title value="${esc(t.title)}" placeholder="무엇을 해야 하나요?"></div>
      <div class="form-grid">
        <div class="field"><label>상태</label><select class="select" data-t-status>${Object.entries(STATUS_LABEL).map(([v, l]) => `<option value="${v}" ${t.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>우선순위</label><select class="select" data-t-priority>${Object.entries(PRIO_LABEL).map(([v, l]) => `<option value="${v}" ${t.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>시작일</label><input class="input" type="date" data-t-start value="${t.startDate || ''}"></div>
        <div class="field"><label>마감일</label><input class="input" type="date" data-t-due value="${t.dueDate || ''}"></div>
        <div class="field"><label>카테고리</label><input class="input" data-t-cat list="t-cats" value="${esc(t.category || '')}" placeholder="예: 공부"><datalist id="t-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div class="field"><label>반복</label><select class="select" data-t-rec>${[['none', '반복 없음'], ['daily', '매일'], ['weekly', '매주'], ['monthly', '매월']].map(([v, l]) => `<option value="${v}" ${t.recurrence === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>프로젝트 연결</label><select class="select" data-t-proj><option value="">없음</option>${projects.map(p => `<option value="${p.id}" ${t.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        <div class="field"><label>목표 연결</label><select class="select" data-t-goal><option value="">없음</option>${goals.map(g => `<option value="${g.id}" ${t.goalId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></div>
        <div class="field full"><label>태그 (쉼표로 구분)</label><input class="input" data-t-tags value="${esc(tags.join(', '))}" placeholder="예: 지구과학, 보고서"></div>
        <div class="field full"><label>메모</label><textarea class="textarea" data-t-notes placeholder="세부 내용·링크·준비물">${esc(t.notes || '')}</textarea></div>
      </div>
      <div class="field"><label>하위 작업 · 체크리스트</label><div data-sub-list></div><div class="row mt-8"><input class="input input-sm" data-sub-input placeholder="하위 작업 입력 후 Enter"><button class="btn btn-soft btn-sm" data-sub-add>${icon('plus', 13)} 추가</button></div></div>
      <div class="field"><label>연결된 파일 (라이브러리)</label>${files.length ? `<div class="row wrap" data-file-list>${files.map(f => `<label class="chip clickable" style="cursor:pointer"><input type="checkbox" data-file-id="${f.id}" ${fileIds.includes(f.id) ? 'checked' : ''} style="width:13px;height:13px"> ${icon('file', 12)} ${esc(f.name)}</label>`).join('')}</div>` : `<div class="small muted">라이브러리에 파일이 없어요. 라이브러리에 올리면 여기에 연결할 수 있어요.</div>`}</div>
      <div class="row between" style="margin-top:4px">
        ${existing ? `<button class="btn btn-danger btn-sm" data-t-delete>${icon('trash', 14)} 삭제</button>` : '<span></span>'}
        <div class="row"><button class="btn btn-ghost" data-t-cancel>취소</button><button class="btn btn-primary" data-t-save>${icon('check', 15)} ${existing ? '수정 저장' : '할 일 추가'}</button></div>
      </div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      const drawSubs = () => {
        q('[data-sub-list]').innerHTML = subtasks.length ? subtasks.map((s, i) => `<div class="routine-item"><button class="round-check ${s.done ? 'done' : ''}" data-sub-toggle="${i}" style="width:17px;height:17px">${icon('check', 10)}</button><span class="grow ${s.done ? 'strike' : ''}" style="font-size:13px">${esc(s.title)}</span><button class="icon-btn" data-sub-del="${i}" style="width:24px;height:24px">${icon('x', 13)}</button></div>`).join('') : '<div class="small muted">하위 작업이 없어요</div>';
      };
      drawSubs();
      const addSub = () => { const inp = q('[data-sub-input]'); const v = inp.value.trim(); if (!v) return; subtasks.push({ id: uid('st'), title: v, done: false }); inp.value = ''; drawSubs(); };
      q('[data-sub-add]').onclick = addSub;
      q('[data-sub-input]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });
      q('[data-sub-list]').onclick = e => { const tg = e.target.closest('[data-sub-toggle]'); if (tg) { subtasks[+tg.dataset.subToggle].done = !subtasks[+tg.dataset.subToggle].done; drawSubs(); return; } const dl = e.target.closest('[data-sub-del]'); if (dl) { subtasks.splice(+dl.dataset.subDel, 1); drawSubs(); } };
      q('[data-t-cancel]').onclick = close;
      q('[data-t-save]').onclick = () => {
        const title = q('[data-t-title]').value.trim(); if (!title) return toast('제목을 입력해 주세요', 'warning');
        const payload = { title, notes: q('[data-t-notes]').value.trim(), priority: q('[data-t-priority]').value, status: q('[data-t-status]').value, startDate: q('[data-t-start]').value || null, dueDate: q('[data-t-due]').value || null, category: q('[data-t-cat]').value.trim() || '일반', tags: q('[data-t-tags]').value.split(',').map(s => s.trim()).filter(Boolean), subtasks, recurrence: q('[data-t-rec]').value, projectId: q('[data-t-proj]').value || null, goalId: q('[data-t-goal]').value || null, fileIds: Array.from(el.querySelectorAll('[data-file-id]:checked')).map(x => x.dataset.fileId), updatedAt: new Date().toISOString() };
        if (payload.status === 'done' && !existing?.completedAt) payload.completedAt = new Date().toISOString();
        if (payload.status !== 'done') payload.completedAt = null;
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'task', `할 일 수정: ${title}`, 'tasks'); toast('할 일을 수정했어요', 'success'); }
        else { d.tasks.unshift({ id: uid('tsk_'), createdAt: new Date().toISOString(), ...payload }); store.mutate(() => {}, 'task', `할 일 추가: ${title}`, 'tasks'); toast('할 일을 추가했어요', 'success'); }
        close(); ctx.refresh();
      };
      const del = q('[data-t-delete]');
      if (del) del.onclick = async () => {
        const ok = await confirmDialog('할 일을 삭제할까요?', `"${esc(existing.title)}"을(를) 휴지통으로 보내요. 설정의 휴지통 센터에서 복원할 수 있어요.`, { okText: '삭제', danger: true });
        if (ok) { store.softDelete('tasks', existing.id, existing.title); store.log('tasks', `할 일 삭제: ${existing.title}`); store.commit('task'); toast('할 일을 휴지통으로 보냈어요', 'success'); close(); ctx.refresh(); }
      };
      setTimeout(() => q('[data-t-title]').focus(), 30);
    }
  });
}
