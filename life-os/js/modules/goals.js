// LIFE OS · Goals (long/mid/short, milestones, progress, linked projects/tasks, achievement records, edit history)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, parseDate, fmtMD, openModal, confirmDialog, relTimeLabel } from '../util.js';
import { active, goalProgress } from '../metrics.js';
import { progressBar, progressRing } from '../charts.js';

export const meta = { id: 'goals', title: '목표', icon: 'target', group: '개요' };

let filter = 'active'; // active | achieved | all
const TYPE_LABEL = { long: '장기', mid: '중기', short: '단기' };
const PRIO_LABEL = { urgent: '긴급', high: '높음', medium: '보통', low: '낮음' };

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const d = store.data; const all = active(d.goals);
  const achieved = all.filter(g => g.status === 'achieved');
  const act = all.filter(g => g.status !== 'achieved');
  const avg = act.length ? Math.round(act.reduce((s, g) => s + goalProgress(g), 0) / act.length) : 0;
  const list = all.filter(g => filter === 'all' ? true : filter === 'achieved' ? g.status === 'achieved' : g.status !== 'achieved');
  const order = { long: 0, mid: 1, short: 2 };
  const groups = ['long', 'mid', 'short'].map(tp => ({ tp, items: list.filter(g => g.type === tp).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')) })).filter(g => g.items.length);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('target', 24)} 목표</h1><div class="page-sub">진행 중 <b>${act.length}개</b> · 달성 <b>${achieved.length}개</b> · 평균 진행률 ${avg}%</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-new-goal>${icon('plus', 16)} 새 목표</button></div>
    </div>
    <div class="row wrap mb-16">${[['active', '진행 중'], ['achieved', '달성'], ['all', '전체']].map(([k, l]) => `<button class="chip clickable ${filter === k ? 'active' : ''}" data-gfilter="${k}">${l} <span style="opacity:.7">${k === 'active' ? act.length : k === 'achieved' ? achieved.length : all.length}</span></button>`).join('')}</div>
    ${groups.length ? groups.map(g => `<div class="mb-24"><div class="row mb-12"><span class="type-pill ${g.tp === 'long' ? 'study' : g.tp === 'mid' ? 'evening' : 'custom'}">${TYPE_LABEL[g.tp]} 목표</span><span class="small muted">${g.items.length}개</span></div><div class="grid grid-auto-lg">${g.items.map(goalCard).join('')}</div></div>`).join('') :
      `<div class="card"><div class="empty"><div class="empty-ic">${icon('target', 24)}</div><h4>표시할 목표가 없어요</h4><p>데이터 없음 — 장기·중기·단기 목표를 세우고 마일스톤으로 진행률을 기록해 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-new-goal>${icon('plus', 14)} 새 목표</button></div></div></div>`}
  `;
  bind(root, ctx);
  if (intent?.openGoal) { const g = d.goals.find(x => x.id === intent.openGoal); if (g) openGoalModal(g.id, ctx); }
}

function goalCard(g) {
  const p = goalProgress(g); const d = store.data; const T = todayStr();
  const dd = g.deadline ? Math.round((parseDate(g.deadline) - parseDate(T)) / 86400000) : null;
  const projs = active(d.projects).filter(x => x.goalId === g.id || x.id === g.projectId);
  const tasks = active(d.tasks).filter(t => t.goalId === g.id);
  const done = g.status === 'achieved';
  return `<div class="card" data-goal-card="${g.id}">
    <div class="row top between" style="gap:10px">
      <div class="grow">
        <div class="row wrap" style="gap:6px">${done ? `<span class="badge emerald">🏆 달성</span>` : `<span class="badge ${g.priority || 'medium'}">${PRIO_LABEL[g.priority] || '보통'}</span>`}${g.deadline ? `<span class="tag ${dd < 0 && !done ? 'red' : dd <= 7 && !done ? 'orange' : ''}">${icon('calendar', 10)} ${fmtMD(g.deadline)}${!done && dd != null ? ` · ${dd >= 0 ? 'D-' + dd : 'D+' + (-dd)}` : ''}</span>` : ''}</div>
        <h3 style="font-size:15.5px;margin-top:6px">${esc(g.title)}</h3>
        <p class="sub small clamp2" style="margin-top:3px">${esc(g.description || '설명 없음')}</p>
      </div>
      ${progressRing(p, { size: 58, stroke: 6, color: done ? 'var(--emerald)' : 'var(--blue)' })}
    </div>
    <div class="mt-12">${progressBar(p, done ? 'var(--emerald)' : 'var(--blue)')}</div>
    <div class="mt-12">
      <div class="field-label mb-8">${icon('checkSquare', 12)} 세부 단계 ${(g.milestones || []).filter(m => m.done).length}/${(g.milestones || []).length}</div>
      ${(g.milestones || []).length ? g.milestones.map(m => `<div class="goal-milestone"><button class="round-check ${m.done ? 'done' : ''}" data-ms-toggle="${g.id}|${m.id}" style="width:17px;height:17px">${icon('check', 10)}</button><span class="${m.done ? 'strike' : ''}">${esc(m.title)}</span></div>`).join('') : '<div class="small muted">마일스톤이 없어요 — 수정에서 세부 단계를 추가해 보세요.</div>'}
    </div>
    <div class="row wrap mt-12" style="gap:6px">${projs.map(pr => `<span class="tag blue">${icon('folder', 10)} ${esc(pr.name)}</span>`).join('')}${tasks.length ? `<span class="tag">${icon('checkSquare', 10)} 연결 작업 ${tasks.filter(t => t.status === 'done').length}/${tasks.length}</span>` : ''}${done && g.achievedAt ? `<span class="tag emerald">달성일 ${fmtMD(g.achievedAt)}</span>` : ''}</div>
    <div class="row between mt-12">
      <div class="row">${!done ? `<button class="btn btn-emerald btn-sm" data-achieve="${g.id}">${icon('check', 13)} 달성 처리</button>` : `<button class="btn btn-soft btn-sm" data-unachieve="${g.id}">되돌리기</button>`}</div>
      <div class="row"><button class="icon-btn" data-edit-goal="${g.id}" title="수정">${icon('edit', 15)}</button><button class="icon-btn" data-del-goal="${g.id}" title="삭제">${icon('trash', 15)}</button></div>
    </div>
    ${(g.history || []).length ? `<details class="mt-8"><summary class="small muted" style="cursor:pointer">수정·달성 이력 ${g.history.length}건</summary><div class="mt-8">${g.history.slice().reverse().slice(0, 8).map(h => `<div class="act-log-item"><span class="muted tiny nowrap">${relTimeLabel(h.at)}</span><span>${esc(h.note)}</span></div>`).join('')}</div></details>` : ''}
  </div>`;
}

function bind(root, ctx) {
  root.onclick = async e => {
    const fl = e.target.closest('[data-gfilter]'); if (fl) { filter = fl.dataset.gfilter; ctx.refresh(); return; }
    if (e.target.closest('[data-new-goal]')) { openGoalModal(null, ctx); return; }
    const mst = e.target.closest('[data-ms-toggle]');
    if (mst) {
      const [gid, mid] = mst.dataset.msToggle.split('|'); const g = store.data.goals.find(x => x.id === gid); const m = g?.milestones.find(x => x.id === mid); if (!m) return;
      m.done = !m.done; m.doneAt = m.done ? new Date().toISOString() : null;
      store.mutate(() => {}, 'goal', `목표 마일스톤 ${m.done ? '완료' : '해제'}: ${g.title} — ${m.title}`, 'goals'); return;
    }
    const ac = e.target.closest('[data-achieve]');
    if (ac) { const g = store.data.goals.find(x => x.id === ac.dataset.achieve); if (!g) return; g.status = 'achieved'; g.achievedAt = todayStr(); g.history = [...(g.history || []), { at: new Date().toISOString(), note: '🏆 목표 달성!' }]; store.mutate(() => {}, 'goal', `목표 달성: ${g.title}`, 'goals'); toast(`"${g.title}" 달성을 축하해요! 🏆`, 'success'); return; }
    const un = e.target.closest('[data-unachieve]');
    if (un) { const g = store.data.goals.find(x => x.id === un.dataset.unachieve); if (!g) return; g.status = 'active'; g.achievedAt = null; g.history = [...(g.history || []), { at: new Date().toISOString(), note: '달성 기록 되돌림' }]; store.mutate(() => {}, 'goal', `목표 달성 되돌림: ${g.title}`, 'goals'); return; }
    const ed = e.target.closest('[data-edit-goal]'); if (ed) { openGoalModal(ed.dataset.editGoal, ctx); return; }
    const dl = e.target.closest('[data-del-goal]');
    if (dl) {
      const g = store.data.goals.find(x => x.id === dl.dataset.delGoal); if (!g) return;
      const ok = await confirmDialog('목표를 삭제할까요?', `"${esc(g.title)}"을(를) 휴지통으로 보내요. 설정의 휴지통 센터에서 복원할 수 있어요.`, { okText: '삭제', danger: true });
      if (ok) { store.softDelete('goals', g.id, g.title); store.commit('goal'); toast('목표를 휴지통으로 보냈어요', 'success'); }
    }
  };
}

export function openGoalModal(goalId, ctx, defaults = {}) {
  const d = store.data; const existing = goalId ? d.goals.find(g => g.id === goalId) : null;
  const g = existing || { title: '', description: '', type: 'short', deadline: '', priority: 'medium', milestones: [], projectId: null, history: [], ...defaults };
  let milestones = (g.milestones || []).map(m => ({ ...m }));
  const projects = active(d.projects); const tasks = active(d.tasks);
  let linkedTaskIds = tasks.filter(t => t.goalId === g.id).map(t => t.id);
  openModal({
    title: existing ? '목표 수정' : '새 목표', size: 'lg',
    body: `<div class="col gap-12">
      <div class="field"><label>목표 제목 *</label><input class="input" data-g-title value="${esc(g.title)}" placeholder="예: 지구과학 전공 로드맵 완성"></div>
      <div class="field"><label>설명</label><textarea class="textarea" data-g-desc placeholder="왜 이 목표를 이루고 싶은지">${esc(g.description || '')}</textarea></div>
      <div class="form-grid">
        <div class="field"><label>구분</label><select class="select" data-g-type>${Object.entries(TYPE_LABEL).map(([v, l]) => `<option value="${v}" ${g.type === v ? 'selected' : ''}>${l} 목표</option>`).join('')}</select></div>
        <div class="field"><label>마감일</label><input class="input" type="date" data-g-deadline value="${g.deadline || ''}"></div>
        <div class="field"><label>우선순위</label><select class="select" data-g-priority>${Object.entries(PRIO_LABEL).map(([v, l]) => `<option value="${v}" ${g.priority === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>연결 프로젝트</label><select class="select" data-g-project><option value="">없음</option>${projects.map(p => `<option value="${p.id}" ${g.projectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>세부 단계 · 마일스톤</label><div data-ms-list></div><div class="row mt-8"><input class="input input-sm" data-ms-input placeholder="단계 입력 후 Enter"><button class="btn btn-soft btn-sm" data-ms-add>${icon('plus', 13)} 추가</button></div></div>
      <div class="field"><label>연결할 할 일</label>${tasks.length ? `<div class="row wrap" style="max-height:130px;overflow-y:auto">${tasks.slice(0, 40).map(t => `<label class="chip clickable" style="cursor:pointer"><input type="checkbox" data-g-task="${t.id}" ${linkedTaskIds.includes(t.id) ? 'checked' : ''} style="width:13px;height:13px"> ${esc(t.title)}</label>`).join('')}</div>` : '<div class="small muted">할 일이 없어요</div>'}</div>
      <div class="row between" style="margin-top:4px"><span></span><div class="row"><button class="btn btn-ghost" data-g-cancel>취소</button><button class="btn btn-primary" data-g-save>${icon('check', 15)} ${existing ? '수정 저장' : '목표 만들기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      const drawMs = () => { q('[data-ms-list]').innerHTML = milestones.length ? milestones.map((m, i) => `<div class="routine-item"><span class="round-check ${m.done ? 'done' : ''}" style="width:17px;height:17px;pointer-events:none">${icon('check', 10)}</span><span class="grow" style="font-size:13px">${esc(m.title)}</span><button class="icon-btn" data-ms-del="${i}" style="width:24px;height:24px">${icon('x', 13)}</button></div>`).join('') : '<div class="small muted">마일스톤이 없어요</div>'; };
      drawMs();
      const addMs = () => { const inp = q('[data-ms-input]'); const v = inp.value.trim(); if (!v) return; milestones.push({ id: uid('ms'), title: v, done: false }); inp.value = ''; drawMs(); };
      q('[data-ms-add]').onclick = addMs;
      q('[data-ms-input]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addMs(); } });
      q('[data-ms-list]').onclick = e => { const dl = e.target.closest('[data-ms-del]'); if (dl) { milestones.splice(+dl.dataset.msDel, 1); drawMs(); } };
      q('[data-g-cancel]').onclick = close;
      q('[data-g-save]').onclick = () => {
        const title = q('[data-g-title]').value.trim(); if (!title) return toast('목표 제목을 입력해 주세요', 'warning');
        const now = new Date().toISOString();
        const payload = { title, description: q('[data-g-desc]').value.trim(), type: q('[data-g-type]').value, deadline: q('[data-g-deadline]').value || null, priority: q('[data-g-priority]').value, projectId: q('[data-g-project]').value || null, milestones, updatedAt: now };
        const newLinked = Array.from(el.querySelectorAll('[data-g-task]:checked')).map(x => x.dataset.gTask);
        let gid;
        if (existing) {
          const note = `수정: 마감 ${payload.deadline || '없음'} · 우선순위 ${PRIO_LABEL[payload.priority]} · 마일스톤 ${milestones.length}개`;
          Object.assign(existing, payload); existing.history = [...(existing.history || []), { at: now, note }]; gid = existing.id;
          store.mutate(() => {}, 'goal', `목표 수정: ${title}`, 'goals'); toast('목표를 수정했어요', 'success');
        } else {
          const created = { id: uid('gl_'), ...payload, status: 'active', achievedAt: null, history: [{ at: now, note: '목표 생성' }], createdAt: now };
          d.goals.push(created); gid = created.id; store.mutate(() => {}, 'goal', `목표 추가: ${title}`, 'goals'); toast('목표를 만들었어요', 'success');
        }
        tasks.forEach(t => { if (t.goalId === gid && !newLinked.includes(t.id)) t.goalId = null; else if (newLinked.includes(t.id)) t.goalId = gid; });
        store.mutate(() => {}, 'goal', null, 'goals');
        close(); ctx.refresh();
      };
      setTimeout(() => q('[data-g-title]').focus(), 30);
    }
  });
}
