// LIFE OS · Finance (manual income/allowance/expense, budgets, savings goals, charts, monthly comparison)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, parseDate, toDateStr, pad, fmtWon, fmtMD, openModal, confirmDialog } from '../util.js';
import { barChart, groupedBarChart, donutChart, progressBar, PALETTE } from '../charts.js';
import { spendSummary } from '../metrics.js';

export const meta = { id: 'finance', title: '재정', icon: 'wallet', group: '생활' };

let monthCursor = todayStr().slice(0, 7);
let filter = 'all'; // all | expense | income
let search = '';
const EXP_CATS = ['식비', '교통', '학용품', '취미', '기타'];
const INC_CATS = ['용돈', '알바', '선물', '기타'];
const TYPE_LABEL = { expense: '지출', income: '수입', allowance: '용돈' };

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const d = store.data; const m = monthCursor;
  const s = spendSummary(m);
  const txAll = d.transactions.filter(t => !t.deletedAt && (t.date || '').slice(0, 7) === m).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  let tx = txAll.filter(t => filter === 'all' ? true : filter === 'income' ? t.type !== 'expense' : t.type === 'expense');
  if (search) { const q = search.toLowerCase(); tx = tx.filter(t => ((t.memo || '') + ' ' + (t.category || '') + ' ' + (t.date || '')).toLowerCase().includes(q)); }
  const budgetPct = s.budget ? Math.round(s.exp / s.budget.amount * 100) : 0;
  const cats = Object.entries(s.byCat).sort((a, b) => b[1] - a[1]);
  const donutItems = cats.map(([c, v], i) => ({ label: c, value: v, color: PALETTE[i % PALETTE.length] }));
  // 6-month comparison
  const months = []; const base = parseDate(m + '-01');
  for (let i = 5; i >= 0; i--) { const dt = new Date(base.getFullYear(), base.getMonth() - i, 1); const ym = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`; const rows = d.transactions.filter(t => !t.deletedAt && (t.date || '').slice(0, 7) === ym); months.push({ ym, label: `${dt.getMonth() + 1}월`, inc: rows.filter(t => t.type !== 'expense').reduce((a, b) => a + (+b.amount || 0), 0), exp: rows.filter(t => t.type === 'expense').reduce((a, b) => a + (+b.amount || 0), 0) }); }
  const diff = s.exp - s.prevExp;
  const savings = d.savingsGoals.filter(g => !g.deletedAt);

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('wallet', 24)} 재정</h1><div class="page-sub">수동 입력 방식 · 이번 달 수입과 지출을 실제 기록으로만 계산해요</div></div>
      <div class="page-actions">
        <input class="input input-sm" type="month" data-fin-month value="${m}" style="width:auto">
        <button class="btn btn-soft btn-sm" data-fin-budget>${icon('target', 14)} 예산 설정</button>
        <button class="btn btn-soft btn-sm" data-fin-savings>${icon('plus', 14)} 저축 목표</button>
        <button class="btn btn-primary" data-fin-new>${icon('plus', 16)} 거래 추가</button>
      </div>
    </div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">${icon('arrowDown', 13)} 이번 달 수입</span><span class="kpi-value text-emerald">${fmtWon(s.inc)}</span><span class="kpi-sub">${txAll.filter(t => t.type !== 'expense').length}건</span></div>
      <div class="kpi"><span class="kpi-label">${icon('arrowUp', 13)} 이번 달 지출</span><span class="kpi-value text-red">${fmtWon(s.exp)}</span><span class="kpi-sub">${diff === 0 ? '지난달과 동일' : diff > 0 ? `지난달보다 ${fmtWon(diff)} 더 씀` : `지난달보다 ${fmtWon(-diff)} 덜 씀`}</span></div>
      <div class="kpi"><span class="kpi-label">${icon('wallet', 13)} 남은 돈</span><span class="kpi-value">${fmtWon(s.inc - s.exp)}</span><span class="kpi-sub">수입 − 지출</span></div>
      <div class="kpi"><span class="kpi-label">${icon('target', 13)} 예산 사용률</span><span class="kpi-value ${budgetPct > 100 ? 'text-red' : budgetPct >= 80 ? 'text-orange' : ''}">${s.budget ? budgetPct + '%' : '—'}</span>${s.budget ? `<div>${progressBar(Math.min(100, budgetPct), budgetPct > 100 ? 'var(--red)' : budgetPct >= 80 ? 'var(--orange)' : 'var(--emerald)', 6)}</div><span class="kpi-sub">${fmtWon(s.exp)} / ${fmtWon(s.budget.amount)}</span>` : `<span class="kpi-sub">예산을 설정해 보세요</span>`}</div>
    </div>
    ${s.budget && budgetPct >= 100 ? `<div class="progress-warn mb-16">${icon('bell', 14)} 예산을 ${budgetPct - 100}% 초과했어요 — 이번 달 남은 지출을 점검해 보세요.</div>` : s.budget && budgetPct >= 80 ? `<div class="progress-warn mb-16" style="background:var(--orange-soft);color:var(--orange)">${icon('bell', 14)} 예산의 ${budgetPct}%를 사용했어요 — 남은 예산 ${fmtWon(Math.max(0, s.budget.amount - s.exp))}</div>` : ''}
    <div class="grid grid-2 mb-16">
      <div class="card"><div class="card-head"><div class="card-title">${icon('chart', 16)} 카테고리별 지출</div><span class="card-sub">${m.replace('-', '. ')}</span></div>
        ${s.exp ? `<div class="row" style="gap:20px;flex-wrap:wrap;align-items:center">${donutChart({ items: donutItems, size: 156, thickness: 22, center: fmtWon(s.exp), centerSub: '총 지출' })}<div class="col grow" style="min-width:150px">${cats.map(([c, v], i) => `<div class="row between"><span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${PALETTE[i % PALETTE.length]};margin-right:6px"></i>${esc(c)}</span><b class="small">${fmtWon(v)} <span class="muted">${Math.round(v / s.exp * 100)}%</span></b></div>`).join('')}</div></div>` : `<div class="empty"><div class="empty-ic">${icon('wallet', 22)}</div><h4>이번 달 지출 기록이 없어요</h4><p>데이터 없음 — "+ 거래 추가"로 첫 지출을 기록해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-fin-new>${icon('plus', 14)} 거래 추가</button></div></div>`}
      </div>
      <div class="card"><div class="card-head"><div class="card-title">${icon('chart', 16)} 최근 6개월 수입 · 지출 비교</div><span class="card-sub">수입 <i style="display:inline-block;width:8px;height:8px;background:var(--emerald);border-radius:2px"></i> · 지출 <i style="display:inline-block;width:8px;height:8px;background:var(--red);border-radius:2px"></i></span></div>
        ${months.some(x => x.inc || x.exp) ? groupedBarChart({ labels: months.map(x => x.label), series: [{ name: '수입', color: 'var(--emerald)', values: months.map(x => x.inc) }, { name: '지출', color: 'var(--red)', values: months.map(x => x.exp) }], height: 180 }) : `<div class="empty"><div class="empty-ic">${icon('chart', 22)}</div><h4>비교할 거래가 없어요</h4><p>거래를 기록하면 월별 비교 그래프가 그려져요.</p></div>`}
      </div>
    </div>
    <div class="card mb-16">
      <div class="card-head"><div class="card-title">${icon('target', 15)} 저축 목표 (${savings.length})</div><button class="btn btn-soft btn-sm" data-fin-savings>${icon('plus', 14)} 새 저축 목표</button></div>
      ${savings.length ? `<div class="grid grid-3">${savings.map(g => { const pct = g.target ? Math.min(100, Math.round(g.saved / g.target * 100)) : 0; return `<div style="background:var(--card-2);border:1px solid var(--border);border-radius:14px;padding:12px 14px">
        <div class="row between"><b style="font-size:13.5px">${esc(g.name)}</b><span class="small muted">${pct}%</span></div>
        <div class="small muted" style="margin-top:3px">${fmtWon(g.saved)} / ${fmtWon(g.target)} ${g.deadline ? '· ' + fmtMD(g.deadline) + '까지' : ''}</div>
        <div class="mt-8">${progressBar(pct, pct >= 100 ? 'var(--emerald)' : 'var(--blue)', 7)}</div>
        <div class="row mt-8"><button class="btn btn-soft btn-sm" data-sv-add="${g.id}">${icon('plus', 13)} 저축 추가</button><button class="icon-btn" data-sv-edit="${g.id}" title="수정">${icon('edit', 14)}</button><button class="icon-btn" data-sv-del="${g.id}" title="삭제">${icon('trash', 14)}</button></div>
      </div>`; }).join('')}</div>` : `<div class="small muted">저축 목표가 없어요 — "+ 새 저축 목표"로 목표를 만들어 보세요.</div>`}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('list', 16)} 거래 내역 (${txAll.length})</div><div class="row wrap"><input class="input input-sm" data-fin-search placeholder="메모·카테고리 검색" value="${esc(search)}" style="width:170px"></div></div>
      <div class="row wrap mb-12">${[['all', '전체'], ['expense', '지출'], ['income', '수입 · 용돈']].map(([k, l]) => `<button class="chip clickable ${filter === k ? 'active' : ''}" data-fin-filter="${k}">${l}</button>`).join('')}</div>
      ${tx.length ? `<div class="col gap-2">${tx.map(t => `<div class="tx-item" data-tx-id="${t.id}">
        <div class="row-icon ${t.type === 'expense' ? 'red' : 'emerald'}">${icon(t.type === 'expense' ? 'arrowUp' : 'arrowDown', 15)}</div>
        <div class="grow" style="min-width:0;cursor:pointer" data-edit-tx="${t.id}"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(t.memo || t.category)}</div><div class="small muted">${t.date} · ${esc(t.category)} · ${TYPE_LABEL[t.type] || t.type}</div></div>
        <b class="tx-amount ${t.type === 'expense' ? 'expense' : 'income'}">${t.type === 'expense' ? '−' : '+'}${fmtWon(t.amount)}</b>
        <button class="icon-btn" data-edit-tx="${t.id}" title="수정">${icon('edit', 14)}</button><button class="icon-btn" data-del-tx="${t.id}" title="삭제">${icon('trash', 14)}</button>
      </div>`).join('')}</div>` : `<div class="empty"><div class="empty-ic">${icon('list', 22)}</div><h4>${txAll.length ? '조건에 맞는 거래가 없어요' : '이번 달 거래 내역이 없어요'}</h4><p>${txAll.length ? '필터나 검색어를 바꿔 보세요.' : '데이터 없음 — 거래를 추가하면 이곳에 표시돼요.'}</p><div class="row"><button class="btn btn-soft btn-sm" data-fin-new>${icon('plus', 14)} 거래 추가</button></div></div>`}
    </div>`;

  bind(root, ctx);
  if (intent?.openTx) { const t = d.transactions.find(x => x.id === intent.openTx); if (t) openTxModal(t.id, ctx); }
}

function bind(root, ctx) {
  root.onclick = async e => {
    const fm = e.target.closest('[data-fin-filter]'); if (fm) { filter = fm.dataset.finFilter; ctx.refresh(); return; }
    if (e.target.closest('[data-fin-new]')) { openTxModal(null, ctx); return; }
    if (e.target.closest('[data-fin-budget]')) { openBudgetModal(ctx); return; }
    if (e.target.closest('[data-fin-savings]')) { openSavingsModal(null, ctx); return; }
    const ed = e.target.closest('[data-edit-tx]'); if (ed) { openTxModal(ed.dataset.editTx, ctx); return; }
    const dl = e.target.closest('[data-del-tx]');
    if (dl) {
      const t = store.data.transactions.find(x => x.id === dl.dataset.delTx); if (!t) return;
      const ok = await confirmDialog('거래를 삭제할까요?', `${esc(t.memo || t.category)} ${fmtWon(t.amount)} 기록을 삭제해요.`, { okText: '삭제', danger: true });
      if (ok) { store.softDelete('transactions', t.id, t.memo || t.category); store.commit('transaction'); toast('거래를 삭제했어요', 'success'); }
      return;
    }
    const sa = e.target.closest('[data-sv-add]'); if (sa) { openSavingsDeposit(sa.dataset.svAdd, ctx); return; }
    const se = e.target.closest('[data-sv-edit]'); if (se) { openSavingsModal(se.dataset.svEdit, ctx); return; }
    const sd = e.target.closest('[data-sv-del]');
    if (sd) { const g = store.data.savingsGoals.find(x => x.id === sd.dataset.svDel); if (!g) return; const ok = await confirmDialog('저축 목표를 삭제할까요?', `"${esc(g.name)}" 저축 목표를 삭제해요.`, { okText: '삭제', danger: true }); if (ok) { store.data.savingsGoals = store.data.savingsGoals.filter(x => x.id !== g.id); store.mutate(() => {}, 'savings', `저축 목표 삭제: ${g.name}`, 'finance'); } }
  };
  const mSel = root.querySelector('[data-fin-month]'); if (mSel) mSel.onchange = () => { monthCursor = mSel.value || monthCursor; ctx.refresh(); };
  const sf = root.querySelector('[data-fin-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-fin-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
}

export function openTxModal(txId, ctx) {
  const d = store.data; const existing = txId ? d.transactions.find(t => t.id === txId) : null;
  const t = existing || { type: 'expense', amount: '', category: '식비', date: todayStr(), memo: '' };
  openModal({
    title: existing ? '거래 수정' : '거래 추가', size: 'md',
    body: `<div class="col gap-12">
      <div class="segmented" data-tx-type-tabs style="display:flex"><button type="button" data-txt="expense" class="${t.type === 'expense' ? 'active' : ''}" style="flex:1">지출</button><button type="button" data-txt="income" class="${t.type !== 'expense' ? 'active' : ''}" style="flex:1">수입 · 용돈</button></div>
      <div class="form-grid">
        <div class="field"><label>금액 (원) *</label><input class="input" type="number" min="0" step="10" data-tx-amount value="${t.amount || ''}" placeholder="5500"></div>
        <div class="field"><label>날짜</label><input class="input" type="date" data-tx-date value="${t.date}"></div>
        <div class="field"><label>카테고리</label><select class="select" data-tx-cat></select></div>
        <div class="field"><label>메모</label><input class="input" data-tx-memo value="${esc(t.memo || '')}" placeholder="예: 떡볶이"></div>
      </div>
      <div class="row between" style="margin-top:4px">${existing ? `<button class="btn btn-danger btn-sm" data-tx-del>${icon('trash', 14)} 삭제</button>` : '<span></span>'}<div class="row"><button class="btn btn-ghost" data-tx-cancel>취소</button><button class="btn btn-primary" data-tx-save>${icon('check', 15)} ${existing ? '수정 저장' : '기록하기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); let type = t.type === 'expense' ? 'expense' : 'income';
      const catsFor = tp => tp === 'expense' ? EXP_CATS : INC_CATS;
      const drawCats = sel => { const cats = catsFor(type); q('[data-tx-cat]').innerHTML = cats.map(c => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join(''); };
      drawCats(t.category);
      el.querySelectorAll('[data-txt]').forEach(b => b.onclick = () => { type = b.dataset.txt; el.querySelectorAll('[data-txt]').forEach(x => x.classList.toggle('active', x === b)); drawCats(type === 'expense' ? '식비' : '용돈'); });
      q('[data-tx-cancel]').onclick = close;
      q('[data-tx-save]').onclick = () => {
        const amount = Number(q('[data-tx-amount]').value); if (!amount || amount <= 0) return toast('금액을 입력해 주세요', 'warning');
        const payload = { type, amount, category: q('[data-tx-cat]').value, date: q('[data-tx-date]').value || todayStr(), memo: q('[data-tx-memo]').value.trim() };
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'transaction', `거래 수정: ${payload.memo || payload.category} ${fmtWon(amount)}`, 'finance'); toast('거래를 수정했어요', 'success'); }
        else { d.transactions.unshift({ id: uid('txn_'), ...payload, createdAt: new Date().toISOString() }); store.mutate(() => {}, 'transaction', `거래 추가: ${payload.memo || payload.category} ${fmtWon(amount)}`, 'finance'); toast('거래를 기록했어요', 'success'); }
        monthCursor = payload.date.slice(0, 7); close(); ctx.refresh();
      };
      const del = q('[data-tx-del]');
      if (del) del.onclick = async () => { const ok = await confirmDialog('거래를 삭제할까요?', '이 거래 기록을 삭제해요.', { okText: '삭제', danger: true }); if (ok) { store.softDelete('transactions', existing.id, existing.memo || existing.category); store.commit('transaction'); close(); ctx.refresh(); toast('거래를 삭제했어요', 'success'); } };
      setTimeout(() => q('[data-tx-amount]').focus(), 30);
    }
  });
}

function openBudgetModal(ctx) {
  const d = store.data; const ex = d.budgets.find(b => b.month === monthCursor);
  openModal({
    title: `${monthCursor} 월별 예산`, size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>월</label><input class="input" type="month" data-b-month value="${monthCursor}"></div><div class="field"><label>예산 금액 (원)</label><input class="input" type="number" min="0" step="1000" data-b-amount value="${ex?.amount || ''}" placeholder="200000"></div><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-b-cancel>취소</button><button class="btn btn-primary" data-b-save>${icon('check', 14)} 저장</button></div></div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-b-cancel]').onclick = close;
      q('[data-b-save]').onclick = () => {
        const m = q('[data-b-month]').value || monthCursor; const amount = Number(q('[data-b-amount]').value);
        if (!amount || amount <= 0) return toast('예산 금액을 입력해 주세요', 'warning');
        const found = d.budgets.find(b => b.month === m);
        if (found) found.amount = amount; else d.budgets.push({ id: uid('bd_'), month: m, amount, createdAt: new Date().toISOString() });
        monthCursor = m; store.mutate(() => {}, 'budget', `예산 설정: ${m} ${fmtWon(amount)}`, 'finance'); toast('예산을 저장했어요', 'success'); close(); ctx.refresh();
      };
    }
  });
}

function openSavingsModal(goalId, ctx) {
  const d = store.data; const ex = goalId ? d.savingsGoals.find(g => g.id === goalId) : null; const g = ex || { name: '', target: '', saved: 0, deadline: '' };
  openModal({
    title: ex ? '저축 목표 수정' : '새 저축 목표', size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>목표 이름 *</label><input class="input" data-s-name value="${esc(g.name)}" placeholder="예: 기계식 키보드"></div><div class="form-grid"><div class="field"><label>목표 금액 (원)</label><input class="input" type="number" min="0" data-s-target value="${g.target || ''}"></div><div class="field"><label>모은 금액 (원)</label><input class="input" type="number" min="0" data-s-saved value="${g.saved || 0}"></div><div class="field full"><label>목표일 (선택)</label><input class="input" type="date" data-s-deadline value="${g.deadline || ''}"></div></div><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-s-cancel>취소</button><button class="btn btn-primary" data-s-save>${icon('check', 14)} 저장</button></div></div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-s-cancel]').onclick = close;
      q('[data-s-save]').onclick = () => {
        const name = q('[data-s-name]').value.trim(); const target = Number(q('[data-s-target]').value); if (!name || !target) return toast('이름과 목표 금액을 입력해 주세요', 'warning');
        const payload = { name, target, saved: Number(q('[data-s-saved]').value) || 0, deadline: q('[data-s-deadline]').value || '' };
        if (ex) Object.assign(ex, payload); else d.savingsGoals.push({ id: uid('sv_'), ...payload, createdAt: new Date().toISOString() });
        store.mutate(() => {}, 'savings', `저축 목표 저장: ${name}`, 'finance'); toast('저축 목표를 저장했어요', 'success'); close(); ctx.refresh();
      };
    }
  });
}
function openSavingsDeposit(id, ctx) {
  const g = store.data.savingsGoals.find(x => x.id === id); if (!g) return;
  openModal({
    title: `저축 추가 · ${g.name}`, size: 'sm',
    body: `<div class="col gap-12"><div class="small muted">현재 ${fmtWon(g.saved)} / ${fmtWon(g.target)}</div><div class="field"><label>추가할 금액 (원)</label><input class="input" type="number" min="1" step="1000" data-d-amount placeholder="10000"></div><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-d-cancel>취소</button><button class="btn btn-primary" data-d-save>${icon('plus', 14)} 저축하기</button></div></div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-d-cancel]').onclick = close;
      q('[data-d-save]').onclick = () => { const amt = Number(q('[data-d-amount]').value); if (!amt || amt <= 0) return toast('금액을 입력해 주세요', 'warning'); g.saved = (+g.saved || 0) + amt; store.mutate(() => {}, 'savings', `저축 추가: ${g.name} +${fmtWon(amt)}`, 'finance'); toast(`${fmtWon(amt)} 저축했어요!`, 'success'); close(); ctx.refresh(); };
      setTimeout(() => q('[data-d-amount]').focus(), 30);
    }
  });
}
