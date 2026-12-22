// LIFE OS · Focus (Pomodoro / Deep focus / breaks / custom, task link, session goal, history & stats)
import { store } from '../store.js';
import { esc, icon, toast, todayStr, addDays, startOfWeek, parseDate, fmtMD, fmtTime12, confirmDialog, uid } from '../util.js';
import { barChart } from '../charts.js';
import { focusTimer, fmtSec, MODES, playChime } from '../focus-timer.js';

export const meta = { id: 'focus', title: '집중', icon: 'timer', group: '루틴' };

const MODE_LIST = [['pomodoro', '🍅 포모도로 25/5'], ['deep', '🎯 딥 포커스 50/10'], ['short', '☕ 짧은 휴식 5분'], ['break', '🛋️ 긴 휴식 10분'], ['custom', '⚙️ 사용자 지정']];
let unsub = null;

export function render(root, ctx) {
  if (unsub) { try { unsub(); } catch (e) { /* ignore */ } unsub = null; }
  const d = store.data; const T = todayStr(); const sw = startOfWeek(T);
  const sessions = d.focusSessions.filter(s => !s.deletedAt);
  const todayS = sessions.filter(s => (s.startedAt || '').slice(0, 10) === T);
  const weekS = sessions.filter(s => (s.startedAt || '').slice(0, 10) >= sw && (s.startedAt || '').slice(0, 10) <= addDays(sw, 6));
  const todayMin = todayS.reduce((s, x) => s + (x.durationMin || 0), 0);
  const weekMin = weekS.reduce((s, x) => s + (x.durationMin || 0), 0);
  const totalMin = sessions.reduce((s, x) => s + (x.durationMin || 0), 0);
  const days = Array.from({ length: 7 }, (_, i) => addDays(T, -(6 - i)));
  const dayVals = days.map(ds => sessions.filter(s => (s.startedAt || '').slice(0, 10) === ds).reduce((a, b) => a + (b.durationMin || 0), 0));
  const tasks = store.data.tasks.filter(t => !t.deletedAt && t.status !== 'done').slice(0, 30);
  const st = focusTimer.state;
  const hist = sessions.slice().sort((a, b) => (b.completedAt || b.startedAt || '').localeCompare(a.completedAt || a.startedAt || '')).slice(0, 20);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('timer', 24)} 집중</h1><div class="page-sub">오늘 ${todayMin}분 · 이번 주 ${weekMin}분 · 전체 ${sessions.length}세션 (${totalMin}분)</div></div>
    </div>
    <div class="focus-layout">
      <div class="card">
        <div class="mode-pills mb-12">${MODE_LIST.map(([m, l]) => `<button class="chip clickable ${st.mode === m ? 'active' : ''}" data-fmode="${m}">${l}</button>`).join('')}</div>
        <div class="focus-dial">
          <div class="dial">
            <svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" fill="none" stroke="var(--card-3)" stroke-width="12"/><circle data-focus-ring cx="100" cy="100" r="88" fill="none" stroke="${MODES[st.mode]?.kind === 'break' ? 'var(--emerald)' : 'var(--orange)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 88).toFixed(2)}" stroke-dashoffset="0"/></svg>
            <div class="dial-time"><b data-focus-time>${fmtSec(st.remaining)}</b><span data-focus-label>${MODES[st.mode]?.label || ''} ${st.running ? '· 집중 중' : ''}</span></div>
          </div>
          <div class="row">
            ${st.running ? `<button class="btn btn-soft btn-lg" data-fact="pause">${icon('pause', 17)} 일시정지</button>` : `<button class="btn btn-primary btn-lg" data-fact="start">${icon('play', 17)} 시작</button>`}
            <button class="btn btn-soft btn-lg" data-fact="reset">${icon('reset', 17)} 초기화</button>
          </div>
          ${st.mode === 'custom' ? `<div class="row"><span class="small muted">사용자 지정 시간</span><input class="input input-sm" type="number" min="1" max="180" data-custom-min value="${st.customMin || 25}" style="width:76px"><span class="small muted">분</span><button class="btn btn-soft btn-sm" data-custom-apply>적용</button></div>` : ''}
        </div>
        <hr class="divider">
        <div class="form-grid">
          <div class="field"><label>집중 중 작업 연결</label><select class="select" data-focus-task><option value="">연결 없음</option>${tasks.map(t => `<option value="${t.id}" ${st.taskId === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></div>
          <div class="field"><label>이번 세션 목표</label><input class="input" data-focus-goal value="${esc(st.goal || '')}" placeholder="예: 지구과학 보고서 3장 쓰기"></div>
        </div>
        <div class="small muted mt-12">${icon('sparkles', 12)} 세션을 끝까지 마치면 자동으로 기록되고, 부드러운 차임 소리가 울려요. 타이머는 화면을 이동하거나 새로고침해도 계속돼요. <button class="btn btn-ghost btn-sm" data-chime-test>차임 소리 테스트</button></div>
      </div>
      <div>
        <div class="grid grid-3 mb-16">
          <div class="kpi"><span class="kpi-label">오늘</span><span class="kpi-value">${todayMin}분</span><span class="kpi-sub">${todayS.length}세션</span></div>
          <div class="kpi"><span class="kpi-label">이번 주</span><span class="kpi-value">${weekMin}분</span><span class="kpi-sub">${weekS.length}세션</span></div>
          <div class="kpi"><span class="kpi-label">전체</span><span class="kpi-value">${sessions.length}회</span><span class="kpi-sub">${totalMin}분</span></div>
        </div>
        <div class="card mb-16"><div class="card-head"><div class="card-title">${icon('chart', 15)} 최근 7일 집중 시간</div></div>
          ${dayVals.some(v => v > 0) ? barChart({ labels: days.map(ds => ds.slice(5).replace('-', '/')), values: dayVals, height: 130, color: 'var(--orange)', highlight: 6, valueFmt: v => v + '분' }) : `<div class="empty" style="padding:18px"><div class="empty-ic" style="width:38px;height:38px;border-radius:12px">${icon('timer', 18)}</div><h4>아직 집중 세션이 없어요</h4><p>타이머를 시작해 첫 세션을 완료해 보세요.</p></div>`}
        </div>
        <div class="card"><div class="card-head"><div class="card-title">${icon('history', 15)} 집중 세션 기록 (${sessions.length})</div></div>
          ${hist.length ? hist.map(s => `<div class="list-row"><div class="row-icon ${s.mode === 'deep' ? 'violet' : 'orange'}">${icon('timer', 15)}</div><div class="grow" style="min-width:0"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(s.goal || (s.mode === 'deep' ? '딥 포커스' : '포모도로'))}</div><div class="small muted">${(s.completedAt || s.startedAt || '').slice(0, 10)} ${fmtTime12((s.completedAt || s.startedAt || '').slice(11, 16))} · ${s.durationMin}분 ${s.taskId ? '· ' + esc((store.data.tasks.find(t => t.id === s.taskId)?.title || '연결 작업')) : ''}</div></div><button class="icon-btn" data-del-session="${s.id}" title="삭제">${icon('trash', 14)}</button></div>`).join('') : `<div class="empty"><div class="empty-ic">${icon('history', 22)}</div><h4>세션 기록이 없어요</h4><p>완료한 집중 세션이 여기에 쌓여요.</p></div>`}
        </div>
      </div>
    </div>`;

  // live update
  const update = state => {
    if (!document.body.contains(root)) { if (unsub) { unsub(); unsub = null; } return; }
    const timeEl = root.querySelector('[data-focus-time]'); if (timeEl) timeEl.textContent = fmtSec(state.remaining);
    const ring = root.querySelector('[data-focus-ring]'); const C = 2 * Math.PI * 88;
    if (ring) { const pct = state.total ? state.remaining / state.total : 1; ring.setAttribute('stroke-dashoffset', (C * (1 - pct)).toFixed(2)); }
    const label = root.querySelector('[data-focus-label]'); if (label) label.textContent = `${MODES[state.mode]?.label || ''}${state.running ? ' · 집중 중' : ''}`;
    const btn = root.querySelector('[data-fact="start"], [data-fact="pause"]');
    if (btn) { const want = state.running ? 'pause' : 'start'; if (btn.dataset.fact !== want) { btn.dataset.fact = want; btn.innerHTML = want === 'pause' ? `${icon('pause', 17)} 일시정지` : `${icon('play', 17)} 시작`; btn.className = `btn btn-lg ${want === 'pause' ? 'btn-soft' : 'btn-primary'}`; } }
  };
  unsub = focusTimer.subscribe(update);
  update(focusTimer.state);

  root.onclick = async e => {
    const fm = e.target.closest('[data-fmode]'); if (fm) { focusTimer.setMode(fm.dataset.fmode); toast(`${MODES[fm.dataset.fmode].label} 모드로 바꿨어요`, 'info'); ctx.refresh(); return; }
    const act = e.target.closest('[data-fact]');
    if (act) { if (act.dataset.fact === 'start') { const g = root.querySelector('[data-focus-goal]'); if (g) focusTimer.state.goal = g.value.trim(); focusTimer.start(); } else if (act.dataset.fact === 'pause') focusTimer.pause(); else focusTimer.reset(); return; }
    if (e.target.closest('[data-custom-apply]')) { const v = Number(root.querySelector('[data-custom-min]').value); focusTimer.setCustom(v); toast(`${focusTimer.state.customMin}분으로 맞췄어요`, 'info'); ctx.refresh(); return; }
    if (e.target.closest('[data-chime-test]')) { playChime(); toast('차임 소리를 재생했어요 🔔', 'info'); return; }
    const dl = e.target.closest('[data-del-session]');
    if (dl) { const s = store.data.focusSessions.find(x => x.id === dl.dataset.delSession); if (!s) return; const ok = await confirmDialog('세션 기록을 삭제할까요?', `${s.durationMin}분 집중 세션 기록을 삭제해요.`, { okText: '삭제', danger: true }); if (ok) { store.data.focusSessions = store.data.focusSessions.filter(x => x.id !== s.id); store.mutate(() => {}, 'focus', '집중 세션 기록 삭제', 'focus'); } }
  };
  const taskSel = root.querySelector('[data-focus-task]'); if (taskSel) taskSel.onchange = () => { focusTimer.state.taskId = taskSel.value || null; focusTimer.save(); };
  const goalInp = root.querySelector('[data-focus-goal]'); if (goalInp) goalInp.addEventListener('change', () => { focusTimer.state.goal = goalInp.value.trim(); focusTimer.save(); });
}
