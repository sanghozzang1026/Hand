// LIFE OS · Routine (morning/evening/study/custom, ordered checklist items, durations, repeat days, execution logs)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, parseDate, DOW_KR, openModal, confirmDialog, fmtMD } from '../util.js';
import { active } from '../metrics.js';

export const meta = { id: 'routine', title: '루틴', icon: 'clipboard', group: '루틴' };

const TYPES = { morning: '아침 루틴', evening: '저녁 루틴', study: '공부 루틴', custom: '자유 루틴' };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function todayLog(d, routineId, date = todayStr()) { return d.routineLogs.find(l => l.routineId === routineId && l.date === date && !l.deletedAt); }
function ensureLog(d, routineId) {
  let log = todayLog(d, routineId);
  if (!log) { log = { id: uid('rl_'), routineId, date: todayStr(), completedItemIds: [], createdAt: new Date().toISOString() }; d.routineLogs.push(log); }
  return log;
}
function routineStats(r) {
  const logs = store.data.routineLogs.filter(l => l.routineId === r.id && !l.deletedAt && !(l.example && false));
  const total = r.items?.length || 0;
  const last30 = logs.filter(l => l.date >= addDays(todayStr(), -30));
  const full = last30.filter(l => total && (l.completedItemIds || []).length >= total).length;
  const avg = last30.length ? Math.round(last30.reduce((s, l) => s + (total ? (l.completedItemIds || []).length / total : 0), 0) / last30.length * 100) : 0;
  return { runs: last30.length, full, avg };
}

export function render(root, ctx) {
  const d = store.data; const rs = active(d.routines); const T = todayStr();
  const todayScheduled = rs.filter(r => (r.days || []).includes(parseDate(T).getDay()));
  const totalItems = todayScheduled.reduce((s, r) => s + (r.items?.length || 0), 0);
  const doneItems = todayScheduled.reduce((s, r) => s + (todayLog(d, r.id)?.completedItemIds || []).filter(id => (r.items || []).some(i => i.id === id)).length, 0);
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('clipboard', 24)} 루틴</h1><div class="page-sub">오늘 예정 루틴 ${todayScheduled.length}개 · 항목 ${doneItems}/${totalItems} 완료</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-new-routine>${icon('plus', 16)} 새 루틴</button></div>
    </div>
    ${rs.length ? `<div class="grid grid-auto-lg">${rs.map(r => routineCard(r, ctx, T)).join('')}</div>` :
      `<div class="card"><div class="empty"><div class="empty-ic">${icon('clipboard', 24)}</div><h4>아직 루틴이 없어요</h4><p>데이터 없음 — 아침·저녁·공부 루틴을 만들고 순서대로 체크해 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-new-routine>${icon('plus', 14)} 새 루틴</button></div></div></div>`}
  `;
  bind(root, ctx);
}

function routineCard(r, ctx, T) {
  const d = store.data; const dow = parseDate(T).getDay(); const scheduledToday = (r.days || []).includes(dow);
  const log = todayLog(d, r.id); const completed = new Set(log?.completedItemIds || []);
  const items = r.items || []; const doneCount = items.filter(i => completed.has(i.id)).length;
  const totalMin = items.reduce((s, i) => s + (+i.duration || 0), 0); const doneMin = items.filter(i => completed.has(i.id)).reduce((s, i) => s + (+i.duration || 0), 0);
  const st = routineStats(r);
  const logs = d.routineLogs.filter(l => l.routineId === r.id && !l.deletedAt).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const pct = items.length ? Math.round(doneCount / items.length * 100) : 0;
  return `<div class="card">
    <div class="row top between" style="gap:10px">
      <div class="grow"><div class="row wrap" style="gap:6px"><span class="type-pill ${r.type}">${TYPES[r.type] || '루틴'}</span>${scheduledToday ? `<span class="tag emerald">오늘 실행</span>` : `<span class="tag">오늘 쉬는 날</span>`}</div><h3 style="font-size:16px;margin-top:6px">${esc(r.name)}</h3>
        <div class="small muted mt-8">${icon('clock', 12)} 예상 ${totalMin}분 · 완료 ${doneMin}분 · ${items.length}개 항목</div></div>
      <div class="row" style="gap:2px"><button class="icon-btn" data-edit-routine="${r.id}" title="수정">${icon('edit', 15)}</button><button class="icon-btn" data-del-routine="${r.id}" title="삭제">${icon('trash', 15)}</button></div>
    </div>
    <div class="row wrap mt-8" style="gap:4px">${DAY_ORDER.map(x => `<span class="hday ${ (r.days || []).includes(x) ? 'sched' : '' } ${x === dow ? 'today' : ''}" style="width:26px;height:26px;cursor:default">${DOW_KR[x]}</span>`).join('')}</div>
    <div class="mt-12">${items.length ? items.map((it, i) => `<div class="routine-item"><button class="round-check ${completed.has(it.id) ? 'done' : ''}" data-r-toggle="${r.id}|${it.id}" style="width:19px;height:19px">${icon('check', 11)}</button><span class="muted small" style="width:14px">${i + 1}</span><span class="grow ${completed.has(it.id) ? 'strike' : ''}" style="font-size:13px">${esc(it.title)}</span><span class="ri-dur">${icon('clock', 11)} ${it.duration || 0}분</span></div>`).join('') : '<div class="small muted">항목이 없어요</div>'}</div>
    <div class="row between mt-12"><span class="small muted">오늘 진행률</span><b>${doneCount}/${items.length} · ${pct}%</b></div>
    <div class="mt-8"><div class="pbar"><i style="width:${pct}%;background:${pct >= 100 ? 'var(--emerald)' : 'var(--blue)'}"></i></div></div>
    <div class="grid mt-12" style="grid-template-columns:repeat(3,1fr);gap:8px">
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">30일 실행</div><b style="font-size:15px">${st.runs}회</b></div>
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">완주</div><b style="font-size:15px">${st.full}회</b></div>
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">평균 완료율</div><b style="font-size:15px">${st.avg}%</b></div>
    </div>
    <details class="mt-12"><summary class="small muted" style="cursor:pointer">${icon('history', 12)} 실행 기록 (${logs.length})</summary><div class="mt-8">${logs.length ? logs.map(l => { const tot = items.length; const cnt = (l.completedItemIds || []).filter(id => items.some(i => i.id === id)).length; return `<div class="act-log-item"><span class="muted tiny nowrap">${l.date === T ? '오늘' : fmtMD(l.date)}</span><span>${cnt}/${tot} 항목 완료 ${cnt >= tot && tot ? '· ✅ 완주' : ''}</span></div>`; }).join('') : '<div class="small muted">아직 실행 기록이 없어요</div>'}</div></details>
  </div>`;
}

function bind(root, ctx) {
  root.onclick = async e => {
    if (e.target.closest('[data-new-routine]')) { openRoutineModal(null, ctx); return; }
    const tg = e.target.closest('[data-r-toggle]');
    if (tg) {
      const [rid, iid] = tg.dataset.rToggle.split('|'); const d = store.data; const r = d.routines.find(x => x.id === rid); if (!r) return;
      const log = ensureLog(d, rid); const set = new Set(log.completedItemIds || []);
      if (set.has(iid)) set.delete(iid); else set.add(iid);
      log.completedItemIds = [...set]; log.updatedAt = new Date().toISOString();
      store.mutate(() => {}, 'routine', `루틴 체크: ${r.name}`, 'routine');
      if (log.completedItemIds.length >= (r.items || []).length && r.items?.length) toast(`"${r.name}" 루틴 완료! 🎉`, 'success');
      return;
    }
    const ed = e.target.closest('[data-edit-routine]'); if (ed) { openRoutineModal(ed.dataset.editRoutine, ctx); return; }
    const dl = e.target.closest('[data-del-routine]');
    if (dl) {
      const r = store.data.routines.find(x => x.id === dl.dataset.delRoutine); if (!r) return;
      const ok = await confirmDialog('루틴을 삭제할까요?', `"${esc(r.name)}"과(와) 실행 기록을 휴지통으로 보내요.`, { okText: '삭제', danger: true });
      if (ok) { store.softDelete('routines', r.id, r.name); store.data.routineLogs.forEach(l => { if (l.routineId === r.id) l.deletedAt = new Date().toISOString(); }); store.mutate(() => {}, 'routine', `루틴 삭제: ${r.name}`, 'routine'); toast('루틴을 휴지통으로 보냈어요', 'success'); }
    }
  };
}

export function openRoutineModal(routineId, ctx) {
  const d = store.data; const existing = routineId ? d.routines.find(r => r.id === routineId) : null;
  const r = existing || { name: '', type: 'morning', days: [1, 2, 3, 4, 5], items: [] };
  let items = (r.items || []).map(i => ({ ...i })); let days = [...(r.days || [1, 2, 3, 4, 5])];
  openModal({
    title: existing ? '루틴 수정' : '새 루틴', size: 'lg',
    body: `<div class="col gap-12">
      <div class="form-grid">
        <div class="field"><label>루틴 이름 *</label><input class="input" data-r-name value="${esc(r.name)}" placeholder="예: 아침 루틴"></div>
        <div class="field"><label>종류</label><select class="select" data-r-type>${Object.entries(TYPES).map(([v, l]) => `<option value="${v}" ${r.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>반복 요일</label><div class="row wrap">${DAY_ORDER.map(x => `<label class="chip clickable" style="cursor:pointer"><input type="checkbox" data-r-day="${x}" ${days.includes(x) ? 'checked' : ''} style="width:13px;height:13px"> ${DOW_KR[x]}</label>`).join('')}</div></div>
      <div class="field"><label>순서대로 할 항목 (예상 소요 시간 포함)</label><div data-ri-list></div><div class="row mt-8"><input class="input input-sm" data-ri-title placeholder="항목 이름 (예: 스트레칭)" style="flex:2"><input class="input input-sm" type="number" min="1" data-ri-dur placeholder="분" value="5" style="width:72px"><button class="btn btn-soft btn-sm" data-ri-add>${icon('plus', 13)} 추가</button></div></div>
      <div class="small muted">총 예상 시간: <b data-ri-total>0분</b></div>
      <div class="row between" style="margin-top:4px"><span></span><div class="row"><button class="btn btn-ghost" data-r-cancel>취소</button><button class="btn btn-primary" data-r-save>${icon('check', 15)} ${existing ? '수정 저장' : '루틴 만들기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      const draw = () => {
        q('[data-ri-list]').innerHTML = items.length ? items.map((it, i) => `<div class="routine-item"><span class="muted small" style="width:16px">${i + 1}</span><span class="grow" style="font-size:13px">${esc(it.title)}</span><span class="ri-dur">${it.duration || 0}분</span><button class="icon-btn" data-ri-up="${i}" style="width:24px;height:24px" title="위로">${icon('chevronUp', 13)}</button><button class="icon-btn" data-ri-down="${i}" style="width:24px;height:24px" title="아래로">${icon('chevronDown', 13)}</button><button class="icon-btn" data-ri-del="${i}" style="width:24px;height:24px" title="삭제">${icon('x', 13)}</button></div>`).join('') : '<div class="small muted">항목이 없어요</div>';
        q('[data-ri-total]').textContent = items.reduce((s, i) => s + (+i.duration || 0), 0) + '분';
      };
      draw();
      const add = () => { const t = q('[data-ri-title]').value.trim(); if (!t) return; items.push({ id: uid('ri'), title: t, duration: +q('[data-ri-dur]').value || 5 }); q('[data-ri-title]').value = ''; q('[data-ri-dur]').value = 5; draw(); };
      q('[data-ri-add]').onclick = add;
      q('[data-ri-title]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      q('[data-ri-list]').onclick = e => {
        const up = e.target.closest('[data-ri-up]'); if (up) { const i = +up.dataset.riUp; if (i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); } return; }
        const dn = e.target.closest('[data-ri-down]'); if (dn) { const i = +dn.dataset.riDown; if (i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(); } return; }
        const dl = e.target.closest('[data-ri-del]'); if (dl) { items.splice(+dl.dataset.riDel, 1); draw(); }
      };
      q('[data-r-cancel]').onclick = close;
      q('[data-r-save]').onclick = () => {
        const name = q('[data-r-name]').value.trim(); if (!name) return toast('루틴 이름을 입력해 주세요', 'warning');
        days = Array.from(el.querySelectorAll('[data-r-day]:checked')).map(x => +x.dataset.rDay);
        if (!days.length) return toast('반복 요일을 하나 이상 선택해 주세요', 'warning');
        const payload = { name, type: q('[data-r-type]').value, days, items, updatedAt: new Date().toISOString() };
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'routine', `루틴 수정: ${name}`, 'routine'); toast('루틴을 수정했어요', 'success'); }
        else { d.routines.push({ id: uid('rtn_'), ...payload, createdAt: new Date().toISOString() }); store.mutate(() => {}, 'routine', `루틴 추가: ${name}`, 'routine'); toast('새 루틴을 만들었어요', 'success'); }
        close(); ctx.refresh();
      };
      setTimeout(() => q('[data-r-name]').focus(), 30);
    }
  });
}
