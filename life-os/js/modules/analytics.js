// LIFE OS · Analytics (strictly real data computed from stored records — never fake stats)
import { store } from '../store.js';
import { esc, icon, todayStr, addDays, startOfWeek, parseDate, pad, fmtWon } from '../util.js';
import { lineChart, barChart, groupedBarChart, donutChart, calendarHeatmap, progressBar, progressRing, PALETTE } from '../charts.js';
import { active, activitySeries, activityMap, goalProgress, projectProgress, habitRate, habitScheduled, habitDone, spendSummary, weekStats, focusMinutesOn } from '../metrics.js';

export const meta = { id: 'analytics', title: '분석', icon: 'chart', group: '인사이트', wide: true };

export function render(root, ctx) {
  const d = store.data; const T = todayStr(); const sw = startOfWeek(T);
  const tasks = active(d.tasks); const done = tasks.filter(t => t.status === 'done');
  const doneRate = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;
  const goals = active(d.goals).filter(g => g.status !== 'archived');
  const achieved = goals.filter(g => g.status === 'achieved').length;
  const goalAvg = goals.length ? Math.round(goals.reduce((s, g) => s + goalProgress(g), 0) / goals.length) : 0;
  const habits = active(d.habits);
  const hRates = habits.map(h => habitRate(h, 30)); const hAvg = hRates.length ? Math.round(hRates.reduce((s, r) => s + r.pct, 0) / hRates.length) : 0;
  const projects = active(d.projects).filter(p => !p.archived);
  const projAvg = projects.length ? Math.round(projects.reduce((s, p) => s + projectProgress(p), 0) / projects.length) : 0;
  const ws = weekStats();
  const spend = spendSummary();
  const notes = active(d.notes).length; const journal = d.journal.filter(j => !j.deletedAt).length;
  const files = active(d.files).length;
  const series14 = activitySeries(14); const series7 = activitySeries(7);
  const totalScore = series14.reduce((s, x) => s + x.score, 0);
  const heatMap = activityMap(120);
  const hasAny = totalScore > 0 || tasks.length > 0 || notes > 0 || journal > 0 || spend.exp > 0 || spend.inc > 0 || d.timeEntries.length > 0 || d.focusSessions.length > 0 || habits.length > 0 || projects.length > 0 || goals.length > 0;

  if (!hasAny) {
    root.innerHTML = `<div class="page-head"><div><h1>${icon('chart', 24)} 분석</h1><div class="page-sub">모든 수치는 저장된 실제 기록에서만 계산해요 — 가짜 통계는 없어요</div></div></div>
      <div class="card"><div class="empty" style="padding:56px 18px"><div class="empty-ic">${icon('chart', 26)}</div><h4>아직 분석할 데이터가 없어요</h4><p>할 일을 완료하거나 습관을 체크하고, 시간을 기록하면 여기에 진짜 그래프가 그려져요.<br>모든 수치는 0부터 시작해요 — 데이터 없음.</p><div class="row"><button class="btn btn-primary btn-sm" data-go="tasks">${icon('plus', 14)} 할 일 추가</button><button class="btn btn-soft btn-sm" data-go="dashboard">${icon('sparkles', 14)} 예시 데이터 불러오기</button></div></div></div>`;
    root.onclick = e => { const g = e.target.closest('[data-go]'); if (g) ctx.navigate('#/' + g.dataset.go); };
    return;
  }

  // time distribution (last 30d)
  const from30 = addDays(T, -29); const te30 = d.timeEntries.filter(t => !t.deletedAt && t.date >= from30);
  const byCat = {}; te30.forEach(t => byCat[t.category || '기타'] = (byCat[t.category || '기타'] || 0) + t.minutes);
  const catList = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const donutItems = catList.map(([c, v], i) => ({ label: c, value: v, color: PALETTE[i % PALETTE.length] }));
  const timeTotal = catList.reduce((s, x) => s + x[1], 0);
  // 6-month finance
  const months = []; const base = parseDate(T.slice(0, 7) + '-01');
  for (let i = 5; i >= 0; i--) { const dt = new Date(base.getFullYear(), base.getMonth() - i, 1); const ym = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`; const rows = d.transactions.filter(t => !t.deletedAt && (t.date || '').slice(0, 7) === ym); months.push({ label: `${dt.getMonth() + 1}월`, inc: rows.filter(t => t.type !== 'expense').reduce((a, b) => a + (+b.amount || 0), 0), exp: rows.filter(t => t.type === 'expense').reduce((a, b) => a + (+b.amount || 0), 0) }); }
  // focus 14 days
  const focusVals = Array.from({ length: 14 }, (_, i) => focusMinutesOn(addDays(T, -(13 - i))));
  const focusTotal14 = focusVals.reduce((a, b) => a + b, 0);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('chart', 24)} 분석</h1><div class="page-sub">${T} 기준 · 모든 수치는 로컬에 저장된 실제 기록에서 계산했어요 (가짜 통계 없음)</div></div>
      <div class="page-actions"><span class="tag emerald">${icon('check', 12)} 실데이터 기반</span></div>
    </div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">${icon('checkSquare', 13)} 할 일 완료율</span><span class="kpi-value">${doneRate}%</span><span class="kpi-sub">${done.length}/${tasks.length} 완료</span></div>
      <div class="kpi"><span class="kpi-label">${icon('target', 13)} 목표 진행률</span><span class="kpi-value">${goalAvg}%</span><span class="kpi-sub">평균 · 달성 ${achieved}개</span></div>
      <div class="kpi"><span class="kpi-label">${icon('repeat', 13)} 습관 달성률 (30일)</span><span class="kpi-value">${hAvg}%</span><span class="kpi-sub">습관 ${habits.length}개 평균</span></div>
      <div class="kpi"><span class="kpi-label">${icon('folder', 13)} 프로젝트 진행률</span><span class="kpi-value">${projAvg}%</span><span class="kpi-sub">진행 ${projects.length}개 평균</span></div>
      <div class="kpi"><span class="kpi-label">${icon('timer', 13)} 이번 주 집중 시간</span><span class="kpi-value">${ws.focusMin}분</span><span class="kpi-sub">세션 ${d.focusSessions.filter(s => (s.startedAt || '').slice(0, 10) >= sw).length}회</span></div>
      <div class="kpi"><span class="kpi-label">${icon('clock', 13)} 이번 주 활동 시간</span><span class="kpi-value">${ws.timeMin}분</span><span class="kpi-sub">시간 기록 합계</span></div>
      <div class="kpi"><span class="kpi-label">${icon('wallet', 13)} 이번 달 지출</span><span class="kpi-value">${fmtWon(spend.exp)}</span><span class="kpi-sub">${spend.budget ? `예산의 ${Math.round(spend.exp / spend.budget.amount * 100)}%` : '예산 미설정'}</span></div>
      <div class="kpi"><span class="kpi-label">${icon('note', 13)} 기록 활동</span><span class="kpi-value">${notes + journal}개</span><span class="kpi-sub">노트 ${notes} · 일기 ${journal} · 파일 ${files}</span></div>
    </div>
    <div class="analytics-grid">
      <div class="card span8">
        <div class="card-head"><div class="card-title">${icon('chart', 16)} 최근 14일 활동 추이</div><span class="card-sub">할 일 완료 ×2 + 습관 + 노트 + 일기 ×2 + 집중/시간 환산 점수 · 합계 ${totalScore}점</span></div>
        ${totalScore ? lineChart({ labels: series14.map(x => x.date.slice(5).replace('-', '/')), series: [{ name: '활동 점수', color: 'var(--emerald)', values: series14.map(x => x.score) }], height: 190 }) : `<div class="empty"><div class="empty-ic">${icon('chart', 22)}</div><h4>최근 14일 활동 점수가 0이에요</h4><p>할 일 완료·습관 체크·노트 작성이 기록되면 선 그래프가 그려져요.</p></div>`}
      </div>
      <div class="card span4">
        <div class="card-head"><div class="card-title">${icon('timer', 16)} 최근 14일 집중 시간</div><span class="card-sub">총 ${focusTotal14}분</span></div>
        ${focusTotal14 ? barChart({ labels: series14.map(x => x.date.slice(8)), values: focusVals, height: 190, color: 'var(--blue)', highlight: 13, valueFmt: v => v + '분' }) : `<div class="empty"><div class="empty-ic">${icon('timer', 22)}</div><h4>집중 세션 기록이 없어요</h4><p>집중 타이머를 완료하면 여기에 막대가 쌓여요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="focus">${icon('play', 13)} 집중 시작</button></div></div>`}
      </div>
      <div class="card span6">
        <div class="card-head"><div class="card-title">${icon('calendar', 16)} 이번 주 일별 활동</div><span class="card-sub">월~일${ws.sw === T ? '' : ` · ${ws.sw} 기준`}</span></div>
        ${ws.series.some(x => x.score) ? groupedBarChart({ labels: ws.series.map(x => ['월', '화', '수', '목', '금', '토', '일'][parseDate(x.date).getDay() === 0 ? 6 : parseDate(x.date).getDay() - 1]), series: [{ name: '완료 할 일', color: 'var(--emerald)', values: ws.series.map(x => x.tasks) }, { name: '습관 체크', color: 'var(--blue)', values: ws.series.map(x => x.habits) }, { name: '집중 25분 단위', color: 'var(--orange)', values: ws.series.map(x => Math.round(x.focus / 25)) }], height: 190 }) : `<div class="empty"><div class="empty-ic">${icon('calendar', 22)}</div><h4>이번 주 활동 기록이 없어요</h4><p>이번 주 첫 활동을 기록해 보세요.</p></div>`}
      </div>
      <div class="card span6">
        <div class="card-head"><div class="card-title">${icon('clock', 16)} 시간 사용 분포 (최근 30일)</div><span class="card-sub">${timeTotal ? timeTotal >= 60 ? `${Math.floor(timeTotal / 60)}시간 ${timeTotal % 60}분` : timeTotal + '분' : '기록 없음'}</span></div>
        ${timeTotal ? `<div class="row" style="gap:18px;flex-wrap:wrap;align-items:center">${donutChart({ items: donutItems, size: 156, thickness: 22, center: String(catList.length), centerSub: '카테고리' })}<div class="col grow" style="min-width:140px">${catList.map(([c, v], i) => `<div class="row between"><span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${PALETTE[i % PALETTE.length]};margin-right:6px"></i>${esc(c)}</span><b class="small">${v}분 · ${Math.round(v / timeTotal * 100)}%</b></div>`).join('')}</div></div>` : `<div class="empty"><div class="empty-ic">${icon('clock', 22)}</div><h4>시간 기록이 없어요</h4><p>시간 추적에서 기록을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="time">시간 추적</button></div></div>`}
      </div>
      <div class="card span8">
        <div class="card-head"><div class="card-title">${icon('chart', 16)} 활동 히트맵 (최근 16주)</div><span class="card-sub">색이 진할수록 활동이 많았던 날 · 클릭하면 대시보드로</span></div>
        ${Object.values(heatMap).some(v => v > 0) ? calendarHeatmap(heatMap, { weeks: 16, color: 'var(--emerald)' }) : `<div class="empty"><div class="empty-ic">${icon('calendar', 22)}</div><h4>히트맵이 아직 비어 있어요</h4><p>활동이 쌓이면 날짜별 색이 칠해져요.</p></div>`}
      </div>
      <div class="card span4">
        <div class="card-head"><div class="card-title">${icon('wallet', 16)} 월별 재정 통계</div><span class="card-sub">최근 6개월</span></div>
        ${months.some(m => m.inc || m.exp) ? groupedBarChart({ labels: months.map(m => m.label), series: [{ name: '수입', color: 'var(--emerald)', values: months.map(m => m.inc) }, { name: '지출', color: 'var(--red)', values: months.map(m => m.exp) }], height: 190 }) : `<div class="empty"><div class="empty-ic">${icon('wallet', 22)}</div><h4>재정 기록이 없어요</h4><p>거래를 추가하면 비교 그래프가 그려져요.</p></div>`}
      </div>
      <div class="card span6">
        <div class="card-head"><div class="card-title">${icon('target', 16)} 목표 · 프로젝트 진행률</div></div>
        ${goals.length || projects.length ? `<div class="col gap-12">${goals.slice(0, 5).map(g => `<div><div class="row between"><span class="small"><span class="tag emerald" style="margin-right:4px">목표</span>${esc(g.title)}</span><b class="small">${goalProgress(g)}%${g.status === 'achieved' ? ' 🏆' : ''}</b></div><div class="mt-8">${progressBar(goalProgress(g), g.status === 'achieved' ? 'var(--emerald)' : 'var(--blue)', 6)}</div></div>`).join('')}${projects.slice(0, 5).map(p => `<div><div class="row between"><span class="small"><span class="tag blue" style="margin-right:4px">프로젝트</span>${esc(p.name)}</span><b class="small">${projectProgress(p)}%</b></div><div class="mt-8">${progressBar(projectProgress(p), p.color || 'var(--violet)', 6)}</div></div>`).join('')}</div>` : `<div class="empty"><div class="empty-ic">${icon('target', 22)}</div><h4>목표나 프로젝트가 없어요</h4><p>추가하면 진행률이 여기에 표시돼요.</p></div>`}
      </div>
      <div class="card span6">
        <div class="card-head"><div class="card-title">${icon('repeat', 16)} 습관 달성률 (최근 30일)</div><span class="card-sub">습관 ${habits.length}개</span></div>
        ${habits.length ? `<div class="col gap-12">${habits.map((h, i) => { const r = hRates[i]; return `<div class="row" style="gap:12px;align-items:center"><div style="flex:1;min-width:0"><div class="row between"><span class="small ellipsis">${esc(h.name)}</span><b class="small">${r.pct}% <span class="muted">(${r.done}/${r.sched})</span></b></div><div class="mt-8">${progressBar(r.pct, 'var(--emerald)', 6)}</div></div>${progressRing(r.pct, { size: 40, stroke: 5, color: 'var(--emerald)' })}</div>`; }).join('')}</div>` : `<div class="empty"><div class="empty-ic">${icon('repeat', 22)}</div><h4>습관이 없어요</h4><p>습관을 추가하고 체크하면 달성률이 계산돼요.</p><div class="row"><button class="btn btn-soft btn-sm" data-go="habits">습관 추가</button></div></div>`}
      </div>
    </div>`;
  root.onclick = e => { const g = e.target.closest('[data-go]'); if (g) ctx.navigate('#/' + g.dataset.go); };
}
