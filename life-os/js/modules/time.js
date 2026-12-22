// LIFE OS · Time Tracking (live stopwatch persisted, manual entries, category comparison, daily/weekly/monthly stats)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, startOfWeek, parseDate, timeToMinutes, minutesToTime, fmtMD, pad, openModal, confirmDialog } from '../util.js';
import { barChart, donutChart, PALETTE } from '../charts.js';
import { active } from '../metrics.js';

export const meta = { id: 'time', title: '시간 추적', icon: 'clock', group: '루틴' };

const CATS = ['학습', '프로젝트', '건강', '독서', '여가', '기타'];
let tick = null;

function timerElapsedMs(t) { if (!t) return 0; return (t.accumulatedMs || 0) + (t.running ? Date.now() - t.startedAt : 0); }
function fmtHMS(ms) { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60; return `${pad(h)}:${pad(m)}:${pad(sec)}`; }

export function render(root, ctx) {
  clearInterval(tick);
  const d = store.data; const T = todayStr(); const sw = startOfWeek(T); const month = T.slice(0, 7);
  const entries = d.timeEntries.filter(t => !t.deletedAt);
  const todayEntries = entries.filter(t => t.date === T);
  const weekEntries = entries.filter(t => t.date >= sw && t.date <= addDays(sw, 6));
  const monthEntries = entries.filter(t => t.date.slice(0, 7) === month);
  const sum = list => list.reduce((s, x) => s + (x.minutes || 0), 0);
  const fmtMin = m => m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
  // 14-day series
  const days = Array.from({ length: 14 }, (_, i) => addDays(T, -(13 - i)));
  const dayVals = days.map(ds => entries.filter(t => t.date === ds).reduce((s, x) => s + x.minutes, 0));
  // category comparison (last 30 days)
  const from30 = addDays(T, -29); const e30 = entries.filter(t => t.date >= from30);
  const byCat = {}; e30.forEach(x => byCat[x.category || '기타'] = (byCat[x.category || '기타'] || 0) + x.minutes);
  const catList = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const donutItems = catList.map(([c, v], i) => ({ label: c, value: v, color: PALETTE[i % PALETTE.length] }));
  const maxCat = catList.length ? catList[0][1] : 1;
  // activity comparison
  const byAct = {}; e30.forEach(x => byAct[x.activity || '활동'] = (byAct[x.activity || '활동'] || 0) + x.minutes);
  const actList = Object.entries(byAct).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const timer = d.activeTimer;
  const recent = entries.slice().sort((a, b) => (b.date + (b.start || '')).localeCompare(a.date + (a.start || ''))).slice(0, 30);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('clock', 24)} 시간 추적</h1><div class="page-sub">오늘 ${fmtMin(sum(todayEntries))} · 이번 주 ${fmtMin(sum(weekEntries))} · 이번 달 ${fmtMin(sum(monthEntries))}</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-time-manual>${icon('plus', 16)} 수동 기록</button></div>
    </div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">${icon('clock', 13)} 오늘</span><span class="kpi-value">${fmtMin(sum(todayEntries))}</span><span class="kpi-sub">${todayEntries.length}개 기록</span></div>
      <div class="kpi"><span class="kpi-label">${icon('calendar', 13)} 이번 주</span><span class="kpi-value">${fmtMin(sum(weekEntries))}</span><span class="kpi-sub">${weekEntries.length}개 기록</span></div>
      <div class="kpi"><span class="kpi-label">${icon('chart', 13)} 이번 달</span><span class="kpi-value">${fmtMin(sum(monthEntries))}</span><span class="kpi-sub">${monthEntries.length}개 기록</span></div>
      <div class="kpi"><span class="kpi-label">${icon('timer', 13)} 가장 많이 한 활동</span><span class="kpi-value" style="font-size:17px">${actList[0] ? esc(actList[0][0]) : '—'}</span><span class="kpi-sub">${actList[0] ? fmtMin(actList[0][1]) + ' (30일)' : '기록 없음'}</span></div>
    </div>
    <div class="grid grid-2 mb-16">
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('timer', 16)} 라이브 타이머</div><span class="card-sub">${timer?.running ? '측정 중…' : '일시정지 또는 대기'}</span></div>
        <div class="col gap-12">
          <div class="row between" style="gap:12px;background:var(--card-3);border-radius:16px;padding:14px 16px;flex-wrap:wrap">
            <div class="big-display" data-timer-display>${fmtHMS(timerElapsedMs(timer))}</div>
            <div class="row">
              ${timer?.running ? `<button class="btn btn-soft" data-timer-pause>${icon('pause', 15)} 일시정지</button>` : `<button class="btn btn-primary" data-timer-start>${icon('play', 15)} 시작</button>`}
              <button class="btn btn-soft" data-timer-reset ${timer ? '' : 'disabled'}>${icon('reset', 15)} 초기화</button>
              <button class="btn btn-emerald" data-timer-stop ${timer ? '' : 'disabled'}>${icon('check', 15)} 종료 · 기록</button>
            </div>
          </div>
          <div class="form-grid">
            <div class="field"><label>활동 이름</label><input class="input" data-timer-activity value="${esc(timer?.activity || '')}" placeholder="예: 지구과학 보고서 작성"></div>
            <div class="field"><label>카테고리</label><select class="select" data-timer-category>${CATS.map(c => `<option ${((timer?.category) || '학습') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          </div>
          <div class="small muted">측정 중에도 다른 화면을 다녀와도 타이머가 계속 흘러가요 (새로고침해도 유지).</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('chart', 16)} 카테고리별 시간 비교 (최근 30일)</div></div>
        ${catList.length ? `<div class="row" style="gap:20px;flex-wrap:wrap;align-items:center">${donutChart({ items: donutItems, size: 150, thickness: 22, center: fmtMin(sum(e30)), centerSub: '30일 총합' })}<div class="col grow" style="min-width:150px">${catList.map(([c, v], i) => `<div><div class="row between"><span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${PALETTE[i % PALETTE.length]};margin-right:6px"></i>${esc(c)}</span><b class="small">${fmtMin(v)}</b></div><div class="pbar mt-8" style="height:6px"><i style="width:${Math.round(v / maxCat * 100)}%;background:${PALETTE[i % PALETTE.length]}"></i></div></div>`).join('')}</div></div>` : `<div class="empty"><div class="empty-ic">${icon('clock', 22)}</div><h4>시간 기록이 없어요</h4><p>데이터 없음 — 타이머를 시작하거나 수동으로 기록해 보세요.</p></div>`}
      </div>
    </div>
    <div class="card mb-16">
      <div class="card-head"><div class="card-title">${icon('chart', 16)} 최근 14일 사용 시간</div><span class="card-sub">합계 ${fmtMin(dayVals.reduce((a, b) => a + b, 0))}</span></div>
      ${dayVals.some(v => v > 0) ? barChart({ labels: days.map(ds => ds.slice(5).replace('-', '/')), values: dayVals, height: 150, color: 'var(--blue)', highlight: 13, valueFmt: v => v + '분' }) : `<div class="empty"><div class="empty-ic">${icon('chart', 22)}</div><h4>최근 14일 기록이 없어요</h4><p>기록을 추가하면 일별 막대 그래프가 그려져요.</p></div>`}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('list', 16)} 최근 기록 (${recent.length})</div><span class="card-sub">최근 30개</span></div>
      ${recent.length ? `<div class="col gap-2">${recent.map(t => `<div class="tx-item"><div class="row-icon blue">${icon('clock', 15)}</div><div class="grow" style="min-width:0"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(t.activity || '활동')} ${t.note ? `<span class="muted" style="font-weight:400">· ${esc(t.note)}</span>` : ''}</div><div class="small muted">${t.date} · ${t.start || ''}${t.end ? '–' + t.end : ''} · ${esc(t.category || '기타')}</div></div><b class="small nowrap">${t.minutes >= 60 ? `${Math.floor(t.minutes / 60)}h ` : ''}${t.minutes % 60}m</b><button class="icon-btn" data-del-time="${t.id}" title="삭제">${icon('trash', 14)}</button></div>`).join('')}</div>` : `<div class="empty"><div class="empty-ic">${icon('list', 22)}</div><h4>아직 기록이 없어요</h4><p>데이터 없음 — 타이머를 시작하거나 수동 기록을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-time-manual>${icon('plus', 14)} 수동 기록</button></div></div>`}
    </div>`;

  bind(root, ctx);
  tick = setInterval(() => {
    if (!document.body.contains(root)) { clearInterval(tick); return; }
    const t = store.data.activeTimer; const el = root.querySelector('[data-timer-display]'); if (el) el.textContent = fmtHMS(timerElapsedMs(t));
  }, 500);
}

function bind(root, ctx) {
  root.onclick = async e => {
    const d = store.data;
    if (e.target.closest('[data-time-manual]')) { openManualModal(ctx); return; }
    if (e.target.closest('[data-timer-start]')) {
      const act = root.querySelector('[data-timer-activity]').value.trim() || '집중 작업'; const cat = root.querySelector('[data-timer-category]').value;
      if (!d.activeTimer) d.activeTimer = { activity: act, category: cat, accumulatedMs: 0, startedAt: Date.now(), running: true };
      else { d.activeTimer.activity = act; d.activeTimer.category = cat; d.activeTimer.running = true; d.activeTimer.startedAt = Date.now(); }
      store.mutate(() => {}, 'no-render:time', null, 'time'); ctx.refresh(); return;
    }
    if (e.target.closest('[data-timer-pause]')) {
      const t = d.activeTimer; if (!t) return;
      t.accumulatedMs = timerElapsedMs(t); t.running = false;
      store.mutate(() => {}, 'no-render:time', null, 'time'); ctx.refresh(); return;
    }
    if (e.target.closest('[data-timer-reset]')) { d.activeTimer = null; store.mutate(() => {}, 'no-render:time', null, 'time'); ctx.refresh(); return; }
    if (e.target.closest('[data-timer-stop]')) {
      const t = d.activeTimer; if (!t) return;
      const ms = timerElapsedMs(t); const mins = Math.round(ms / 60000);
      if (mins < 1) { const ok = await confirmDialog('1분이 안 됐어요', '그래도 기록할까요? (1분 미만은 기록되지 않아요)', { okText: '초기화' }); if (ok) { d.activeTimer = null; store.mutate(() => {}, 'time', null, 'time'); ctx.refresh(); } return; }
      const startD = new Date(t.startedAt - (t.accumulatedMs || 0)); if (t.accumulatedMs) { /* approximate start time */ }
      const startStr = `${pad(new Date(t.startedAt).getHours())}:${pad(new Date(t.startedAt).getMinutes())}`;
      const nowD = new Date();
      d.timeEntries.unshift({ id: uid('te_'), activity: t.activity || '활동', category: t.category || '기타', date: todayStr(), start: startStr, end: `${pad(nowD.getHours())}:${pad(nowD.getMinutes())}`, minutes: mins, note: '타이머 측정', createdAt: nowD.toISOString() });
      d.activeTimer = null;
      store.mutate(() => {}, 'time', `타이머 기록: ${t.activity || '활동'} ${mins}분`, 'time'); toast(`${mins}분 기록을 저장했어요!`, 'success'); ctx.refresh(); return;
    }
    const dl = e.target.closest('[data-del-time]');
    if (dl) { const t = store.data.timeEntries.find(x => x.id === dl.dataset.delTime); if (!t) return; const ok = await confirmDialog('시간 기록을 삭제할까요?', `${esc(t.activity)} ${t.minutes}분 기록을 삭제해요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('timeEntries', t.id, t.activity || '시간 기록'); store.log('time', `시간 기록 삭제: ${t.activity} ${t.minutes}분`); store.commit('time'); toast('삭제했어요', 'success'); } }
  };
  // persist timer field edits live
  const act = root.querySelector('[data-timer-activity]'); if (act) act.addEventListener('change', () => { if (store.data.activeTimer) { store.data.activeTimer.activity = act.value.trim(); store.commit('no-render:time'); } });
  const cat = root.querySelector('[data-timer-category]'); if (cat) cat.addEventListener('change', () => { if (store.data.activeTimer) { store.data.activeTimer.category = cat.value; store.commit('no-render:time'); } });
}

function openManualModal(ctx) {
  const T = todayStr();
  openModal({
    title: '시간 수동 기록', size: 'md',
    body: `<div class="col gap-12">
      <div class="form-grid">
        <div class="field"><label>활동 이름 *</label><input class="input" data-m-activity placeholder="예: 수학 문제 풀기"></div>
        <div class="field"><label>카테고리</label><select class="select" data-m-category>${CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
        <div class="field"><label>날짜</label><input class="input" type="date" data-m-date value="${T}"></div>
        <div class="field"><label>메모 (선택)</label><input class="input" data-m-note placeholder="예: 3단원 복습"></div>
        <div class="field"><label>시작 시간</label><input class="input" type="time" data-m-start value="19:00"></div>
        <div class="field"><label>종료 시간</label><input class="input" type="time" data-m-end value="20:00"></div>
      </div>
      <div class="small muted">또는 아래에 <b>분 단위</b>를 직접 입력하면 시작·종료 시간 대신 사용돼요.</div>
      <div class="field"><label>소요 시간 (분, 선택)</label><input class="input" type="number" min="1" data-m-minutes placeholder="예: 45"></div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-m-cancel>취소</button><button class="btn btn-primary" data-m-save>${icon('check', 14)} 기록 추가</button></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-m-cancel]').onclick = close;
      q('[data-m-save]').onclick = () => {
        const activity = q('[data-m-activity]').value.trim(); if (!activity) return toast('활동 이름을 입력해 주세요', 'warning');
        const start = q('[data-m-start]').value, end = q('[data-m-end]').value; let minutes = Number(q('[data-m-minutes]').value);
        if (!minutes) { minutes = timeToMinutes(end) - timeToMinutes(start); if (minutes <= 0) return toast('종료 시간이 시작 시간보다 늦어야 해요 (또는 분을 직접 입력)', 'warning'); }
        store.data.timeEntries.unshift({ id: uid('te_'), activity, category: q('[data-m-category]').value, date: q('[data-m-date]').value || T, start: minutes === Number(q('[data-m-minutes]').value) && q('[data-m-minutes]').value ? start : start, end, minutes, note: q('[data-m-note]').value.trim(), createdAt: new Date().toISOString() });
        store.mutate(() => {}, 'time', `시간 기록: ${activity} ${minutes}분`, 'time'); toast(`${minutes}분 기록을 추가했어요`, 'success'); close(); ctx.refresh();
      };
      setTimeout(() => q('[data-m-activity]').focus(), 30);
    }
  });
}
