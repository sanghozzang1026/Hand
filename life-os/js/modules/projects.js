// LIFE OS · Projects (cards, detail, kanban, linked items, activity, archive)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, fmtMD, fmtTime12, openModal, confirmDialog, relTimeLabel } from '../util.js';
import { active, projectProgress } from '../metrics.js';
import { openTaskModal } from './tasks.js';
import { progressBar } from '../charts.js';

export const meta = { id: 'projects', title: '프로젝트', icon: 'folder', group: '개요' };

let filter = 'active'; // active | all | done | archived
let selectedId = null;
const COLORS = ['#2563EB', '#10B981', '#F97316', '#8B5CF6', '#EC4899', '#14B8A6', '#64748B', '#EF4444'];
const STATUS_LABEL = { planning: '계획 중', active: '진행 중', paused: '일시정지', done: '완료' };
const PRIO_LABEL = { urgent: '긴급', high: '높음', medium: '보통', low: '낮음' };

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent?.openProject) selectedId = intent.openProject;
  if (selectedId && !store.data.projects.find(p => p.id === selectedId && !p.deletedAt)) selectedId = null;
  if (selectedId) return renderDetail(root, ctx, selectedId);
  const all = active(store.data.projects);
  const list = all.filter(p => filter === 'all' ? true : filter === 'archived' ? p.archived : filter === 'done' ? (p.status === 'done' && !p.archived) : (!p.archived && p.status !== 'done'));
  const counts = { active: all.filter(p => !p.archived && p.status !== 'done').length, all: all.length, done: all.filter(p => p.status === 'done' && !p.archived).length, archived: all.filter(p => p.archived).length };
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('folder', 24)} 프로젝트</h1><div class="page-sub">진행 중 <b>${counts.active}개</b> · 완료 ${counts.done}개 · 아카이브 ${counts.archived}개</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-new-project>${icon('plus', 16)} 새 프로젝트</button></div>
    </div>
    <div class="row wrap mb-16">${[['active', '진행 중'], ['all', '전체'], ['done', '완료'], ['archived', '아카이브']].map(([k, l]) => `<button class="chip clickable ${filter === k ? 'active' : ''}" data-pfilter="${k}">${l} <span style="opacity:.7">${counts[k]}</span></button>`).join('')}</div>
    ${list.length ? `<div class="grid grid-auto-lg">${list.map(p => {
      const pct = projectProgress(p); const tasks = active(store.data.tasks).filter(t => t.projectId === p.id); const goal = p.goalId ? store.data.goals.find(g => g.id === p.goalId) : null;
      return `<div class="card proj-card" data-open-project="${p.id}">
        <div class="row between"><div class="row"><span class="proj-color" style="background:${esc(p.color || '#2563EB')}"></span><b style="font-size:15px">${esc(p.name)}</b></div>${p.archived ? `<span class="tag">${icon('archive', 10)} 아카이브</span>` : `<span class="badge ${p.priority || 'medium'}">${PRIO_LABEL[p.priority] || '보통'}</span>`}</div>
        <p class="sub clamp2" style="font-size:12.5px;min-height:20px">${esc(p.description || '설명 없음')}</p>
        <div><div class="row between small"><span class="muted">${STATUS_LABEL[p.status] || p.status}</span><b>${pct}%</b></div><div class="mt-8">${progressBar(pct, p.color || 'var(--blue)', 8)}</div></div>
        <div class="row wrap" style="gap:6px"><span class="tag">${icon('checkSquare', 10)} ${tasks.filter(t => t.status === 'done').length}/${tasks.length} 작업</span>${p.startDate ? `<span class="tag">${icon('calendar', 10)} ${esc(p.startDate.slice(5))} ~ ${p.endDate ? esc(p.endDate.slice(5)) : '미정'}</span>` : ''}${goal ? `<span class="tag emerald">${icon('target', 10)} ${esc(goal.title)}</span>` : ''}</div>
      </div>`;
    }).join('')}</div>` : `<div class="card"><div class="empty"><div class="empty-ic">${icon('folder', 24)}</div><h4>표시할 프로젝트가 없어요</h4><p>데이터 없음 — 새 프로젝트를 만들고 할 일을 연결해 진행률을 자동으로 계산해 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-new-project>${icon('plus', 14)} 새 프로젝트</button></div></div></div>`}
  `;
  bindList(root, ctx);
  if (intent?.openProject) { const p = store.data.projects.find(x => x.id === intent.openProject); if (p) openProjectModal(p.id, ctx); }
}

function bindList(root, ctx) {
  root.onclick = e => {
    const pf = e.target.closest('[data-pfilter]'); if (pf) { filter = pf.dataset.pfilter; ctx.refresh(); return; }
    if (e.target.closest('[data-new-project]')) { openProjectModal(null, ctx); return; }
    const op = e.target.closest('[data-open-project]'); if (op) { selectedId = op.dataset.openProject; ctx.refresh(); }
  };
}

function renderDetail(root, ctx, id) {
  const d = store.data; const p = d.projects.find(x => x.id === id); if (!p) { selectedId = null; return render(root, ctx); }
  const tasks = active(d.tasks).filter(t => t.projectId === p.id); const pct = projectProgress(p);
  const goal = p.goalId ? d.goals.find(g => g.id === p.goalId) : null;
  const events = active(d.events).filter(e => e.linkedProjectId === p.id).sort((a, b) => a.start.localeCompare(b.start));
  const notes = active(d.notes).filter(n => n.linkedProjectId === p.id);
  const files = active(d.files).filter(f => f.linkedProjectId === p.id);
  const goals = active(d.goals).filter(g => g.projectId === p.id || g.id === p.goalId);
  const acts = p.activity || [];
  const cols = [['todo', '할 일'], ['in_progress', '진행 중'], ['done', '완료']];
  root.innerHTML = `
    <div class="page-head">
      <div><button class="btn btn-ghost btn-sm mb-8" data-back>${icon('arrowLeft', 15)} 프로젝트 목록</button><h1><span class="proj-color" style="background:${esc(p.color || '#2563EB')};width:14px;height:14px"></span> ${esc(p.name)} ${p.archived ? '<span class="tag">아카이브됨</span>' : ''}</h1><div class="page-sub">${esc(p.description || '설명 없음')}</div></div>
      <div class="page-actions">
        <button class="btn btn-soft btn-sm" data-edit-project>${icon('edit', 14)} 수정</button>
        ${p.archived ? `<button class="btn btn-soft btn-sm" data-unarchive>${icon('refresh', 14)} 복원</button>` : `<button class="btn btn-soft btn-sm" data-archive>${icon('archive', 14)} 아카이브</button>`}
        <button class="btn btn-danger btn-sm" data-delete-project>${icon('trash', 14)} 삭제</button>
      </div>
    </div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">${icon('chart', 13)} 진행률</span><span class="kpi-value">${pct}%</span><div>${progressBar(pct, p.color || 'var(--blue)', 6)}</div></div>
      <div class="kpi"><span class="kpi-label">${icon('checkSquare', 13)} 작업</span><span class="kpi-value">${tasks.filter(t => t.status === 'done').length}/${tasks.length}</span><span class="kpi-sub">완료 / 전체</span></div>
      <div class="kpi"><span class="kpi-label">${icon('calendar', 13)} 기간</span><span class="kpi-value" style="font-size:17px">${p.startDate ? fmtMD(p.startDate) : '미정'} ~ ${p.endDate ? fmtMD(p.endDate) : '미정'}</span><span class="kpi-sub">${STATUS_LABEL[p.status]} · ${PRIO_LABEL[p.priority] || '보통'}</span></div>
      <div class="kpi"><span class="kpi-label">${icon('target', 13)} 연결된 목표</span><span class="kpi-value" style="font-size:15px">${goal ? esc(goal.title) : '없음'}</span><span class="kpi-sub">일정 ${events.length} · 노트 ${notes.length} · 파일 ${files.length}</span></div>
    </div>
    <div class="card mb-16">
      <div class="card-head"><div class="card-title">${icon('kanban', 16)} 프로젝트 칸반 보드</div><button class="btn btn-primary btn-sm" data-add-proj-task>${icon('plus', 14)} 작업 추가</button></div>
      <div class="kanban">${cols.map(([st, label]) => { const items = tasks.filter(t => t.status === st); return `<div class="kcol" data-kcol="${st}"><div class="kcol-head"><span style="background:transparent;padding:0;font-size:12.5px">${label}</span><span>${items.length}</span></div>${items.map(t => `<div class="kcard" draggable="true" data-kcard="${t.id}" data-edit-task="${t.id}"><div class="kt">${esc(t.title)}</div><div class="task-line">${t.priority && t.priority !== 'medium' ? `<span class="badge ${t.priority}">${PRIO_LABEL[t.priority]}</span>` : ''}${t.dueDate ? `<span class="tag">${fmtMD(t.dueDate)}</span>` : ''}${(t.subtasks || []).length ? `<span class="tag">${(t.subtasks || []).filter(s => s.done).length}/${t.subtasks.length}</span>` : ''}</div></div>`).join('') || '<div class="small muted" style="padding:8px;text-align:center">카드 없음</div>'}</div>`; }).join('')}</div>
    </div>
    <div class="grid grid-2">
      <div class="card">
        <div class="card-title mb-12">${icon('calendar', 16)} 프로젝트 일정 (${events.length})</div>
        ${events.length ? `<div class="mini-list">${events.map(e => `<div class="list-row clickable" data-open-event="${e.id}" data-event-day="${e.start.slice(0, 10)}"><div class="row-icon" style="background:${esc(e.color || '#2563EB')}1f;color:${esc(e.color || '#2563EB')}">${icon('calendar', 15)}</div><div class="grow"><div style="font-size:13px;font-weight:600">${esc(e.title)}</div><div class="small muted">${e.start.slice(0, 10)} ${fmtTime12(e.start.slice(11, 16))}${e.location ? ' · ' + esc(e.location) : ''}</div></div></div>`).join('')}</div>` : '<div class="small muted">연결된 일정이 없어요. 캘린더에서 일정을 만들 때 이 프로젝트를 연결해 보세요.</div>'}
        <hr class="divider">
        <div class="card-title mb-12">${icon('target', 16)} 연결된 목표</div>
        ${goals.length ? goals.map(g => `<div class="row between" style="padding:4px 0"><span style="font-size:13px;cursor:pointer" data-open-goal="${g.id}">${icon('target', 13)} ${esc(g.title)}</span><span class="tag emerald">${g.type === 'long' ? '장기' : g.type === 'mid' ? '중기' : '단기'}</span></div>`).join('') : '<div class="small muted">연결된 목표가 없어요</div>'}
      </div>
      <div class="card">
        <div class="card-title mb-12">${icon('note', 16)} 관련 메모 · 파일</div>
        ${notes.length ? `<div class="mini-list">${notes.map(n => `<div class="list-row clickable" data-open-note="${n.id}"><div class="row-icon orange">${icon('note', 15)}</div><div class="grow ellipsis" style="font-size:13px;font-weight:600">${esc(n.title)}</div></div>`).join('')}</div>` : '<div class="small muted mb-8">연결된 메모가 없어요</div>'}
        ${files.length ? files.map(f => `<div class="list-row"><div class="row-icon blue">${icon('file', 15)}</div><div class="grow ellipsis" style="font-size:13px">${esc(f.name)}</div><span class="small muted">${f.size ? (f.size / 1024).toFixed(0) + ' KB' : ''}</span></div>`).join('') : ''}
        <hr class="divider">
        <div class="card-title mb-12">${icon('history', 16)} 활동 기록</div>
        ${acts.length ? acts.slice(0, 12).map(a => `<div class="act-log-item"><span class="muted tiny nowrap">${relTimeLabel(a.at)}</span><span>${esc(a.text)}</span></div>`).join('') : '<div class="small muted">아직 활동 기록이 없어요</div>'}
      </div>
    </div>`;
  root.onclick = e => {
    if (e.target.closest('[data-back]')) { selectedId = null; ctx.refresh(); return; }
    if (e.target.closest('[data-edit-project]')) { openProjectModal(p.id, ctx); return; }
    if (e.target.closest('[data-archive]')) { p.archived = true; p.activity = [...(p.activity || []), { at: new Date().toISOString(), text: '프로젝트 아카이브' }]; store.mutate(() => {}, 'project', `프로젝트 아카이브: ${p.name}`, 'projects'); toast('프로젝트를 아카이브했어요', 'success'); selectedId = null; ctx.refresh(); return; }
    if (e.target.closest('[data-unarchive]')) { p.archived = false; p.activity = [...(p.activity || []), { at: new Date().toISOString(), text: '아카이브에서 복원' }]; store.mutate(() => {}, 'project', `프로젝트 복원: ${p.name}`, 'projects'); toast('프로젝트를 복원했어요', 'success'); ctx.refresh(); return; }
    if (e.target.closest('[data-delete-project]')) { (async () => { const ok = await confirmDialog('프로젝트를 삭제할까요?', `"${esc(p.name)}"을(를) 휴지통으로 보내요. 연결된 할 일은 삭제되지 않아요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('projects', p.id, p.name); store.commit('project'); toast('프로젝트를 휴지통으로 보냈어요', 'success'); selectedId = null; ctx.refresh(); } })(); return; }
    if (e.target.closest('[data-add-proj-task]')) { openTaskModal(null, ctx, { projectId: p.id, status: 'todo', dueDate: todayStr() }); return; }
    const ed = e.target.closest('[data-edit-task]'); if (ed) { openTaskModal(ed.dataset.editTask, ctx); return; }
    const oe = e.target.closest('[data-open-event]'); if (oe) { ctx.navigate('#/calendar', { openEvent: oe.dataset.openEvent, day: oe.dataset.eventDay }); return; }
    const on = e.target.closest('[data-open-note]'); if (on) { ctx.navigate('#/notes', { openNote: on.dataset.openNote }); return; }
    const og = e.target.closest('[data-open-goal]'); if (og) { ctx.navigate('#/goals', { openGoal: og.dataset.openGoal }); }
  };
  let dragId = null;
  root.querySelectorAll('[data-kcard]').forEach(card => {
    card.addEventListener('dragstart', e => { dragId = card.dataset.kcard; card.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* ignore */ } });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragId = null; root.querySelectorAll('.kcol').forEach(c => c.classList.remove('drag-over')); });
  });
  root.querySelectorAll('[data-kcol]').forEach(col => {
    col.addEventListener('dragover', e => { if (dragId) { e.preventDefault(); col.classList.add('drag-over'); } });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('drag-over'); const id2 = dragId; if (!id2) return; const t = d.tasks.find(x => x.id === id2); if (!t || t.status === col.dataset.kcol) return; t.status = col.dataset.kcol; t.completedAt = t.status === 'done' ? new Date().toISOString() : null; t.updatedAt = new Date().toISOString(); p.activity = [...(p.activity || []), { at: new Date().toISOString(), text: `작업 상태 변경: ${t.title} → ${STATUS_LABEL[t.status]}` }]; store.mutate(() => {}, 'task', `프로젝트 작업 상태 변경: ${t.title}`, 'projects'); });
  });
}

export function openProjectModal(projectId, ctx) {
  const d = store.data; const existing = projectId ? d.projects.find(p => p.id === projectId) : null;
  const p = existing || { name: '', description: '', startDate: todayStr(), endDate: '', status: 'active', priority: 'medium', color: '#2563EB', goalId: null, archived: false };
  const goals = active(d.goals);
  openModal({
    title: existing ? '프로젝트 수정' : '새 프로젝트', size: 'md',
    body: `<div class="col gap-12">
      <div class="field"><label>프로젝트 이름 *</label><input class="input" data-p-name value="${esc(p.name)}" placeholder="예: 지구과학 탐구 보고서"></div>
      <div class="field"><label>설명</label><textarea class="textarea" data-p-desc placeholder="프로젝트 목표와 범위">${esc(p.description || '')}</textarea></div>
      <div class="form-grid">
        <div class="field"><label>시작일</label><input class="input" type="date" data-p-start value="${p.startDate || ''}"></div>
        <div class="field"><label>마감일</label><input class="input" type="date" data-p-end value="${p.endDate || ''}"></div>
        <div class="field"><label>상태</label><select class="select" data-p-status>${Object.entries(STATUS_LABEL).map(([v, l]) => `<option value="${v}" ${p.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>우선순위</label><select class="select" data-p-priority>${Object.entries(PRIO_LABEL).map(([v, l]) => `<option value="${v}" ${p.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field full"><label>연결된 목표</label><select class="select" data-p-goal><option value="">없음</option>${goals.map(g => `<option value="${g.id}" ${p.goalId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select></div>
      </div>
      <div class="row"><span class="field-label">색상</span><div class="color-swatches" data-p-colors>${COLORS.map(c => `<button type="button" class="swatch ${(p.color || '#2563EB') === c ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}</div></div>
      <div class="row between" style="margin-top:4px"><span></span><div class="row"><button class="btn btn-ghost" data-p-cancel>취소</button><button class="btn btn-primary" data-p-save>${icon('check', 15)} ${existing ? '수정 저장' : '프로젝트 만들기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); let color = p.color || '#2563EB';
      el.querySelectorAll('.swatch').forEach(b => b.onclick = () => { color = b.dataset.color; el.querySelectorAll('.swatch').forEach(x => x.classList.toggle('active', x === b)); });
      q('[data-p-cancel]').onclick = close;
      q('[data-p-save]').onclick = () => {
        const name = q('[data-p-name]').value.trim(); if (!name) return toast('프로젝트 이름을 입력해 주세요', 'warning');
        const payload = { name, description: q('[data-p-desc]').value.trim(), startDate: q('[data-p-start]').value || null, endDate: q('[data-p-end]').value || null, status: q('[data-p-status]').value, priority: q('[data-p-priority]').value, goalId: q('[data-p-goal]').value || null, color, updatedAt: new Date().toISOString() };
        const now = new Date().toISOString();
        if (existing) { Object.assign(existing, payload); existing.activity = [...(existing.activity || []), { at: now, text: '프로젝트 정보 수정' }]; store.mutate(() => {}, 'project', `프로젝트 수정: ${name}`, 'projects'); toast('프로젝트를 수정했어요', 'success'); }
        else { const created = { id: uid('prj_'), ...payload, archived: false, createdAt: now, activity: [{ at: now, text: '프로젝트 생성' }] }; d.projects.push(created); store.mutate(() => {}, 'project', `프로젝트 생성: ${name}`, 'projects'); toast('프로젝트를 만들었어요', 'success'); selectedId = created.id; }
        close(); ctx.refresh();
      };
      setTimeout(() => q('[data-p-name]').focus(), 30);
    }
  });
}
