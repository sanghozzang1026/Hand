// LIFE OS · Journal (date entries, moods, moments, attachments in IndexedDB, private blur, monthly/yearly retrospectives)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, parseDate, fmtMDDOW, fmtMD, fmtBytes, openModal, confirmDialog, pad, monthDays, DOW_KR } from '../util.js';
import { barChart, lineChart, donutChart, PALETTE } from '../charts.js';
import { idbPut, idbGet, idbDel } from '../idb.js';

export const meta = { id: 'journal', title: '일기', icon: 'journal', group: '지식', wide: true };

const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const MOOD_LABEL = { '😞': '힘든 날', '😕': '가라앉음', '😐': '평범', '🙂': '괜찮음', '😄': '최고' };
const MOOD_SCORE = { '😞': 1, '😕': 2, '😐': 3, '🙂': 4, '😄': 5 };

let view = 'write'; // write | monthly | yearly
let selectedId = null;
let search = '';
let retroMonth = todayStr().slice(0, 7);
let retroYear = todayStr().slice(0, 4);
let saveTimer = null;

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent?.openJournal) { selectedId = intent.openJournal; view = 'write'; }
  const d = store.data;
  const entries = d.journal.filter(j => !j.deletedAt);
  if (selectedId && !entries.find(j => j.id === selectedId)) selectedId = null;
  if (view === 'write' && !selectedId && entries.length) selectedId = entries.slice().sort((a, b) => b.date.localeCompare(a.date))[0].id;
  const sel = selectedId ? entries.find(j => j.id === selectedId) : null;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('journal', 24)} 일기</h1><div class="page-sub">총 ${entries.length}편 · 기억에 남는 순간과 사진을 함께 기록해요</div></div>
      <div class="page-actions">
        <div class="segmented"><button data-jview="write" class="${view === 'write' ? 'active' : ''}">일기 쓰기</button><button data-jview="monthly" class="${view === 'monthly' ? 'active' : ''}">월별 회고</button><button data-jview="yearly" class="${view === 'yearly' ? 'active' : ''}">연간 회고</button></div>
        <button class="btn btn-primary" data-j-new>${icon('plus', 16)} 새 일기</button>
      </div>
    </div>
    ${view === 'write' ? renderWrite(entries, sel, ctx) : view === 'monthly' ? renderMonthly(entries) : renderYearly(entries)}
  `;
  bind(root, ctx, sel);
}

function renderWrite(entries, sel, ctx) {
  const list = entries.filter(j => { if (!search) return true; const q = search.toLowerCase(); return ((j.title || '') + ' ' + (j.content || '') + ' ' + (j.moments || '') + ' ' + (j.tags || []).join(' ') + ' ' + j.date).toLowerCase().includes(q); }).sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="journal-layout">
    <aside class="col gap-12" style="min-width:0">
      <input class="input input-sm" data-j-search placeholder="날짜 · 내용 · 태그 검색" value="${esc(search)}">
      <div class="col gap-12" style="max-height:calc(100vh - 210px);overflow-y:auto;padding-right:2px">${list.length ? list.map(j => `<div class="jcard ${j.id === (sel?.id) ? 'active' : ''}" data-open-journal="${j.id}">
        <div class="jc-date"><span>${fmtMDDOW(j.date).slice(0, -4)}</span><span class="row" style="gap:4px">${j.favorite ? `<span class="text-orange">${icon('star', 12)}</span>` : ''}${j.private ? icon('lock', 12) : ''}<span style="font-size:16px">${esc(j.mood || '')}</span></span></div>
        <div class="jc-title ellipsis">${j.private ? '🔒 ' : ''}${esc(j.title || '제목 없는 일기')}</div>
        <div class="jc-body clamp2 ${j.private && j.id !== sel?.id ? 'blurred' : ''}">${j.private ? '비공개 일기예요 — 열어서 확인하세요' : esc(j.content || '')}</div>
        ${(j.tags || []).length ? `<div class="row wrap" style="gap:4px">${j.tags.slice(0, 3).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
      </div>`).join('') : `<div class="card"><div class="empty"><div class="empty-ic">${icon('journal', 22)}</div><h4>${search ? '검색 결과가 없어요' : '아직 일기가 없어요'}</h4><p>${search ? '다른 검색어로 찾아보세요.' : '데이터 없음 — 오늘 하루를 기록해 보세요.'}</p>${search ? '' : `<div class="row"><button class="btn btn-primary btn-sm" data-j-new>${icon('plus', 14)} 첫 일기 쓰기</button></div>`}</div></div>`}</div>
    </aside>
    <section>${sel ? renderEditor(sel, ctx) : `<div class="card"><div class="empty" style="min-height:380px"><div class="empty-ic">${icon('journal', 24)}</div><h4>일기를 선택하거나 새로 써 보세요</h4><p>날짜별로 하루를 기록하고 월별·연간 회고로 돌아볼 수 있어요.</p><div class="row"><button class="btn btn-primary btn-sm" data-j-new>${icon('plus', 14)} 새 일기</button></div></div></div>`}</section>
  </div>`;
}

function renderEditor(j, ctx) {
  return `<div class="card">
    <div class="journal-edit">
      <div class="row between wrap" style="gap:8px">
        <div class="row wrap"><input class="input input-sm" type="date" data-j-date value="${j.date}" style="width:auto"><span class="small muted">${icon('calendar', 12)} ${fmtMDDOW(j.date)}</span></div>
        <div class="row"><button class="icon-btn ${j.favorite ? 'active' : ''}" data-j-fav title="즐겨찾기">${icon('star', 17)}</button><button class="icon-btn ${j.private ? 'active' : ''}" data-j-private title="비공개 (목록에서 블러 처리)">${icon(j.private ? 'lock' : 'eye', 17)}</button><button class="icon-btn" data-j-delete title="삭제">${icon('trash', 17)}</button></div>
      </div>
      <input class="note-title-input" data-j-title value="${esc(j.title || '')}" placeholder="오늘의 제목">
      <div><div class="field-label mb-8">오늘의 기분</div><div class="row wrap">${MOODS.map(m => `<button class="journal-mood-btn ${j.mood === m ? 'active' : ''}" data-j-mood="${m}" title="${MOOD_LABEL[m]}">${m}</button>`).join('')}<span class="small muted" style="margin-left:6px">${MOOD_LABEL[j.mood] || ''}</span></div></div>
      <textarea class="textarea" data-j-content placeholder="오늘 하루는 어땠나요? 자유롭게 적어 보세요…" style="min-height:220px">${esc(j.content || '')}</textarea>
      <div class="field"><label>${icon('sparkles', 12)} 기억에 남는 순간</label><input class="input" data-j-moments value="${esc(j.moments || '')}" placeholder="오늘 가장 기억에 남는 한 장면"></div>
      <div class="field"><label>태그 (쉼표로 구분)</label><input class="input" data-j-tags value="${esc((j.tags || []).join(', '))}" placeholder="예: 축제, 지구과학"></div>
      <div class="field"><label>사진 · 파일 첨부</label>
        <div class="row wrap" data-j-attachments>${(j.attachments || []).map(a => `<span class="attach-chip" data-attachment="${a.id}">${icon(/^image\//.test(a.type) ? 'image' : 'file', 12)} ${esc(a.name)} <span class="tiny muted">${fmtBytes(a.size)}</span><button class="icon-btn" data-j-detach="${a.id}" style="width:18px;height:18px">${icon('x', 11)}</button></span>`).join('')}</div>
        <div class="row mt-8"><input type="file" data-j-file hidden multiple accept="image/*,.pdf,.txt,.csv,.json,.doc,.docx"><button class="btn btn-soft btn-sm" data-j-attach>${icon('upload', 13)} 사진 · 파일 첨부</button><span class="small muted">IndexedDB에 저장돼 새로고침해도 남아요</span></div>
      </div>
      <div class="row between"><span class="small muted" data-j-saved>${j.updatedAt ? '마지막 수정 ' + new Date(j.updatedAt).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</span><div class="row"><button class="btn btn-soft" data-j-save-now>${icon('check', 14)} 저장</button><button class="btn btn-primary" data-j-save-close>${icon('check', 15)} 저장하고 목록으로</button></div></div>
    </div>
  </div>`;
}

function filterMonth(entries, ym) { return entries.filter(j => j.date.slice(0, 7) === ym).sort((a, b) => a.date.localeCompare(b.date)); }

function renderMonthly(entries) {
  const list = filterMonth(entries, retroMonth);
  const scored = list.filter(j => j.mood).map(j => ({ date: j.date, score: MOOD_SCORE[j.mood] || 3 }));
  const avg = scored.length ? (scored.reduce((s, x) => s + x.score, 0) / scored.length).toFixed(1) : null;
  const moodCounts = {}; list.forEach(j => { if (j.mood) moodCounts[j.mood] = (moodCounts[j.mood] || 0) + 1; });
  const moodItems = MOODS.filter(m => moodCounts[m]).map((m, i) => ({ label: `${m} ${MOOD_LABEL[m]}`, value: moodCounts[m], color: PALETTE[i] }));
  const tags = {}; list.forEach(j => (j.tags || []).forEach(t => tags[t] = (tags[t] || 0) + 1));
  const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const words = list.reduce((s, j) => s + ((j.content || '').trim().split(/\s+/).filter(Boolean).length), 0);
  const byDay = Array.from({ length: 31 }, (_, i) => { const e = list.find(j => +j.date.slice(8, 10) === i + 1); return e && e.mood ? MOOD_SCORE[e.mood] : 0; });
  return `<div class="card">
    <div class="row wrap between mb-16"><div class="row"><b style="font-size:15px">${icon('calendar', 16)} 월별 회고</b><input class="input input-sm" type="month" data-retro-month value="${retroMonth}" style="width:auto"></div><span class="small muted">${retroMonth.replace('-', '년 ')}월</span></div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">기록한 일기</span><span class="kpi-value">${list.length}편</span></div>
      <div class="kpi"><span class="kpi-label">평균 기분</span><span class="kpi-value">${avg ? avg + ' / 5' : '—'}</span></div>
      <div class="kpi"><span class="kpi-label">총 글자</span><span class="kpi-value">${list.reduce((s, j) => s + (j.content || '').length, 0).toLocaleString()}자</span></div>
      <div class="kpi"><span class="kpi-label">기억에 남는 순간</span><span class="kpi-value">${list.filter(j => j.moments).length}개</span></div>
    </div>
    ${list.length ? `<div class="grid grid-2 mb-16">
      <div><div class="card-title mb-8">${icon('journal', 15)} 기분 분포</div>${moodItems.length ? `<div class="row" style="gap:16px;flex-wrap:wrap">${donutChart({ items: moodItems, size: 140, thickness: 20, center: list.length ? avg || '—' : '0', centerSub: '평균 기분' })}<div class="col">${moodItems.map(m => `<span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${m.color};margin-right:6px"></i>${m.label} · ${m.value}편</span>`).join('')}</div></div>` : '<div class="small muted">기분 기록이 없어요</div>'}</div>
      <div><div class="card-title mb-8">${icon('chart', 15)} 일별 기분 흐름</div>${scored.length ? lineChart({ labels: Array.from({ length: 31 }, (_, i) => (i + 1) % 5 === 1 ? String(i + 1) : ''), series: [{ name: '기분', values: byDay, color: 'var(--emerald)', dot: false }], height: 150, yFmt: v => Math.round(v) + '점' }) : '<div class="small muted">이 달의 기분 기록이 없어요</div>'}</div>
    </div>
    ${topTags.length ? `<div class="row wrap mb-16"><span class="field-label">자주 쓴 태그</span>${topTags.map(([t, c]) => `<span class="tag">#${esc(t)} · ${c}</span>`).join('')}</div>` : ''}
    <div class="card-title mb-8">${icon('sparkles', 15)} 이 달의 기억에 남는 순간</div>
    ${list.filter(j => j.moments).length ? `<div class="col gap-8">${list.filter(j => j.moments).map(j => `<div class="retro-box"><div class="row between"><b class="small">${fmtMD(j.date)} · ${esc(j.title || '제목 없음')} ${esc(j.mood || '')}</b><span class="tiny muted">${j.private ? '🔒 비공개' : ''}</span></div><div style="font-size:13px;margin-top:4px">${esc(j.moments)}</div></div>`).join('')}</div>` : '<div class="small muted">이 달에는 기록된 순간이 없어요</div>'}
    <hr class="divider"><div class="card-title mb-8">${icon('journal', 15)} 일기 목록</div><div class="jgrid">${list.map(j => `<div class="jcard" data-open-journal="${j.id}"><div class="jc-date"><span>${fmtMD(j.date)}</span><span style="font-size:16px">${esc(j.mood || '')}</span></div><div class="jc-title ellipsis">${esc(j.title || '제목 없음')}</div><div class="jc-body clamp2">${esc(j.content || '')}</div></div>`).join('')}</div>` :
      `<div class="empty"><div class="empty-ic">${icon('journal', 22)}</div><h4>${+retroMonth.slice(5)}월에는 기록한 일기가 없어요</h4><p>다른 달을 선택하거나 새 일기를 써 보세요.</p></div>`}
  </div>`;
}

function renderYearly(entries) {
  const list = entries.filter(j => j.date.slice(0, 4) === retroYear).sort((a, b) => a.date.localeCompare(b.date));
  const years = [...new Set(entries.map(j => j.date.slice(0, 4)))].sort().reverse(); if (!years.includes(retroYear)) years.unshift(retroYear);
  const monthCounts = Array.from({ length: 12 }, (_, m) => list.filter(j => +j.date.slice(5, 7) === m + 1).length);
  const moodCounts = {}; list.forEach(j => { if (j.mood) moodCounts[j.mood] = (moodCounts[j.mood] || 0) + 1; });
  const moodItems = MOODS.filter(m => moodCounts[m]).map((m, i) => ({ label: `${m} ${MOOD_LABEL[m]}`, value: moodCounts[m], color: PALETTE[i] }));
  const tags = {}; list.forEach(j => (j.tags || []).forEach(t => tags[t] = (tags[t] || 0) + 1));
  const top = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const monthsActive = monthCounts.filter(c => c > 0).length;
  return `<div class="card">
    <div class="row wrap between mb-16"><div class="row"><b style="font-size:15px">${icon('sparkles', 16)} 연간 회고</b><select class="select input-sm" data-retro-year style="width:auto">${years.map(y => `<option ${y === retroYear ? 'selected' : ''}>${y}</option>`).join('')}</select></div><span class="small muted">${retroYear}년</span></div>
    <div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">총 일기</span><span class="kpi-value">${list.length}편</span><span class="kpi-sub">${monthsActive}개월 기록</span></div>
      <div class="kpi"><span class="kpi-label">기억에 남는 순간</span><span class="kpi-value">${list.filter(j => j.moments).length}개</span></div>
      <div class="kpi"><span class="kpi-label">즐겨찾기</span><span class="kpi-value">${list.filter(j => j.favorite).length}편</span></div>
      <div class="kpi"><span class="kpi-label">총 글자</span><span class="kpi-value">${list.reduce((s, j) => s + (j.content || '').length, 0).toLocaleString()}자</span></div>
    </div>
    ${list.length ? `<div class="grid grid-2 mb-16">
      <div><div class="card-title mb-8">${icon('chart', 15)} 월별 일기 수</div>${barChart({ labels: Array.from({ length: 12 }, (_, i) => (i + 1) + '월'), values: monthCounts, height: 150, color: 'var(--blue)', valueFmt: v => v + '편' })}</div>
      <div><div class="card-title mb-8">${icon('journal', 15)} 기분 분포</div>${moodItems.length ? `<div class="row" style="gap:16px;flex-wrap:wrap">${donutChart({ items: moodItems, size: 140, thickness: 20, center: String(list.length), centerSub: '일기' })}<div class="col">${moodItems.map(m => `<span class="small"><i style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${m.color};margin-right:6px"></i>${m.label} · ${m.value}편</span>`).join('')}</div></div>` : '<div class="small muted">기분 기록이 없어요</div>'}</div>
    </div>
    ${top.length ? `<div class="row wrap mb-16"><span class="field-label">올해의 태그</span>${top.map(([t, c]) => `<span class="tag">#${esc(t)} · ${c}</span>`).join('')}</div>` : ''}
    <div class="card-title mb-8">${icon('star', 15)} 올해의 기억에 남는 순간</div>
    ${list.filter(j => j.moments).length ? `<div class="col gap-8">${list.filter(j => j.moments).slice(0, 20).map(j => `<div class="retro-box"><div class="row between"><b class="small">${fmtMD(j.date)} · ${esc(j.title || '제목 없음')} ${esc(j.mood || '')}</b><span class="tiny muted">${j.favorite ? '★' : ''}</span></div><div style="font-size:13px;margin-top:4px">${esc(j.moments)}</div></div>`).join('')}</div>` : '<div class="small muted">올해 기록된 순간이 없어요</div>'}` :
      `<div class="empty"><div class="empty-ic">${icon('sparkles', 22)}</div><h4>${retroYear}년에는 기록한 일기가 없어요</h4><p>다른 연도를 선택하거나 새 일기를 써 보세요.</p></div>`}
  </div>`;
}

function hydrateAttachments(root) {
  root.querySelectorAll('[data-attachment]').forEach(async el => {
    const id = el.dataset.attachment; if (el.dataset.loaded) return; el.dataset.loaded = '1';
    try { const blob = await idbGet('journal', id); if (blob && /^image\//.test(blob.type)) { const img = document.createElement('img'); img.className = 'attach-thumb'; img.src = URL.createObjectURL(blob); el.prepend(img); } } catch (e) { /* ignore */ }
  });
}

function bind(root, ctx, sel) {
  hydrateAttachments(root);
  root.onclick = async e => {
    const jv = e.target.closest('[data-jview]'); if (jv) { view = jv.dataset.jview; ctx.refresh(); return; }
    if (e.target.closest('[data-j-new]')) { newEntry(ctx); return; }
    const oj = e.target.closest('[data-open-journal]'); if (oj) { selectedId = oj.dataset.openJournal; view = 'write'; ctx.refresh(); return; }
    if (!sel) return;
    const q = s => root.querySelector(s);
    if (e.target.closest('[data-j-fav]')) { sel.favorite = !sel.favorite; store.mutate(() => {}, 'journal', `일기 즐겨찾기: ${sel.title || sel.date}`, 'journal'); return; }
    if (e.target.closest('[data-j-private]')) { sel.private = !sel.private; store.mutate(() => {}, 'journal', `일기 비공개 ${sel.private ? '설정' : '해제'}`, 'journal'); return; }
    const m = e.target.closest('[data-j-mood]'); if (m) { sel.mood = sel.mood === m.dataset.jMood ? null : m.dataset.jMood; store.mutate(() => {}, 'journal', null, 'journal'); ctx.refresh(); return; }
    if (e.target.closest('[data-j-delete]')) {
      const ok = await confirmDialog('일기를 삭제할까요?', `"${esc(sel.title || fmtMD(sel.date) + ' 일기')}"를 휴지통으로 보내요. 첨부 파일도 함께 삭제돼요.`, { okText: '삭제', danger: true });
      if (ok) {
        for (const a of (sel.attachments || [])) { try { await idbDel('journal', a.id); } catch (err) { /* ignore */ } }
        store.softDelete('journal', sel.id, sel.title || sel.date); store.commit('journal'); toast('일기를 휴지통으로 보냈어요', 'success'); selectedId = null; ctx.refresh();
      }
      return;
    }
    const det = e.target.closest('[data-j-detach]');
    if (det) { const id = det.dataset.jDetach; sel.attachments = (sel.attachments || []).filter(a => a.id !== id); try { await idbDel('journal', id); } catch (err) { /* ignore */ } store.mutate(() => {}, 'journal', null, 'journal'); ctx.refresh(); return; }
    if (e.target.closest('[data-j-attach]')) { q('[data-j-file]')?.click(); return; }
    if (e.target.closest('[data-j-save-now]')) { saveEditor(root, sel, ctx, false); return; }
    if (e.target.closest('[data-j-save-close]')) { saveEditor(root, sel, ctx, true); return; }
  };
  if (view !== 'write' || !sel) {
    const rm = root.querySelector('[data-retro-month]'); if (rm) rm.onchange = () => { retroMonth = rm.value || retroMonth; ctx.refresh(); };
    const ry = root.querySelector('[data-retro-year]'); if (ry) ry.onchange = () => { retroYear = ry.value; ctx.refresh(); };
    const sf = root.querySelector('[data-j-search]');
    if (sf) sf.addEventListener('keydown', e => { if (e.key === 'Enter') { search = sf.value.trim(); ctx.refresh(); } });
    return;
  }
  const q = s => root.querySelector(s);
  // live edits → store (debounced, no re-render)
  const live = () => { sel.updatedAt = new Date().toISOString(); store.commit('no-render:journal'); const s = q('[data-j-saved]'); if (s) s.textContent = '자동 저장됨 · 방금 전'; };
  const debounced = () => { clearTimeout(saveTimer); saveTimer = setTimeout(live, 400); };
  const ti = q('[data-j-title]'); if (ti) ti.addEventListener('input', () => { sel.title = ti.value; debounced(); });
  const ct = q('[data-j-content]'); if (ct) ct.addEventListener('input', () => { sel.content = ct.value; debounced(); });
  const mo = q('[data-j-moments]'); if (mo) mo.addEventListener('input', () => { sel.moments = mo.value; debounced(); });
  const tg = q('[data-j-tags]'); if (tg) tg.addEventListener('change', () => { sel.tags = tg.value.split(',').map(s => s.trim()).filter(Boolean); store.mutate(() => {}, 'journal', null, 'journal'); });
  const dt = q('[data-j-date]'); if (dt) dt.onchange = () => { sel.date = dt.value || sel.date; store.mutate(() => {}, 'journal', null, 'journal'); ctx.refresh(); };
  const fi = q('[data-j-file]');
  if (fi) fi.onchange = async () => {
    const files = Array.from(fi.files || []); if (!files.length) return;
    for (const file of files) {
      try { const id = uid('att_'); await idbPut('journal', id, file); sel.attachments = [...(sel.attachments || []), { id, name: file.name, type: file.type || 'application/octet-stream', size: file.size }]; }
      catch (err) { console.error(err); toast(`${file.name} 첨부 실패`, 'danger'); }
    }
    store.mutate(() => {}, 'journal', `일기 첨부 ${files.length}개`, 'journal'); toast('파일을 첨부했어요', 'success'); ctx.refresh();
  };
  const sf = q('[data-j-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-j-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
}

function saveEditor(root, sel, ctx, close) {
  const q = s => root.querySelector(s);
  const ti = q('[data-j-title]'), ct = q('[data-j-content]'), mo = q('[data-j-moments]'), tg = q('[data-j-tags]'), dt = q('[data-j-date]');
  if (ti) sel.title = ti.value; if (ct) sel.content = ct.value; if (mo) sel.moments = mo.value; if (dt && dt.value) sel.date = dt.value;
  if (tg) sel.tags = tg.value.split(',').map(s => s.trim()).filter(Boolean);
  sel.updatedAt = new Date().toISOString();
  store.mutate(() => {}, 'journal', `일기 저장: ${sel.title || sel.date}`, 'journal');
  toast('일기를 저장했어요', 'success');
  if (close) { view = 'write'; selectedId = null; ctx.refresh(); }
}

function newEntry(ctx) {
  const d = store.data; const T = todayStr();
  const ex = d.journal.find(j => !j.deletedAt && j.date === T);
  if (ex) { selectedId = ex.id; view = 'write'; ctx.refresh(); toast('오늘 일기가 이미 있어서 열었어요', 'info'); return; }
  const now = new Date().toISOString();
  const j = { id: uid('jr_'), date: T, title: '', content: '', mood: '🙂', moments: '', tags: [], favorite: false, private: false, attachments: [], createdAt: now, updatedAt: now };
  d.journal.unshift(j);
  store.mutate(() => {}, 'journal', '새 일기 작성 시작', 'journal');
  selectedId = j.id; view = 'write'; ctx.refresh();
  setTimeout(() => { const t = document.querySelector('[data-j-title]'); if (t) t.focus(); }, 60);
}
