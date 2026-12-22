// LIFE OS · Global Search page (all categories, filter pills, recent searches, jump to item)
import { store } from '../store.js';
import { esc, icon, toast } from '../util.js';
import { searchAll, SEARCH_GROUPS, countResults } from '../search.js';

export const meta = { id: 'search', title: '검색', icon: 'search', group: '인사이트' };

let q = '';
let filter = 'all';

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent && typeof intent.q === 'string') { q = intent.q; filter = 'all'; }
  const grouped = q ? searchAll(q, filter) : {};
  const total = q ? countResults(grouped) : 0;
  const recent = store.data.searchHistory || [];
  const countsByGroup = q ? searchAll(q, 'all') : {};
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('search', 24)} 전체 검색</h1><div class="page-sub">일정 · 할 일 · 프로젝트 · 목표 · 습관 · 노트 · 파일 · 일기 · 거래 · 연락처 · 장소를 한 번에 검색</div></div>
      <div class="page-actions"><span class="chip outline">${icon('command', 13)} ⌘K 빠른 검색</span></div>
    </div>
    <div class="search-page">
      <div class="search-hero">
        <div class="search-big">${icon('search', 20)}<input data-search-input placeholder="무엇이든 검색해 보세요…" value="${esc(q)}" autofocus autocomplete="off">${q ? `<button class="icon-btn" data-search-clear aria-label="지우기">${icon('x', 16)}</button>` : ''}</div>
        <div class="row wrap mt-12">${[{ key: 'all', label: '전체' }, ...SEARCH_GROUPS].map(g => { const c = g.key === 'all' ? countResults(grouped) : (grouped[g.key]?.length || 0); return `<button class="chip clickable ${filter === g.key ? 'active' : ''}" data-search-filter="${g.key}">${esc(g.label)}${q ? ` <span style="opacity:.7">${g.key === 'all' ? total : c}</span>` : ''}</button>`; }).join('')}</div>
      </div>
      ${!q ? `
        ${recent.length ? `<div class="card mb-16"><div class="card-title mb-12">${icon('history', 15)} 최근 검색</div><div class="row wrap">${recent.map(r => `<button class="chip clickable" data-recent="${esc(r)}">${icon('history', 12)} ${esc(r)}</button>`).join('')}<button class="btn btn-ghost btn-sm" data-recent-clear>기록 지우기</button></div></div>` : ''}
        <div class="card"><div class="empty"><div class="empty-ic">${icon('search', 24)}</div><h4>검색어를 입력해 보세요</h4><p>예: "지구과학", "방탈출", "떡볶이", "축제" — 또는 위의 카테고리 칩으로 좁혀 볼 수 있어요.</p><div class="row wrap">${['지구과학', '방탈출', '축제'].map(s => `<button class="btn btn-soft btn-sm" data-recent="${s}">${icon('search', 13)} ${s}</button>`).join('')}</div></div></div>` :
        (total ? SEARCH_GROUPS.filter(g => grouped[g.key]?.length).map(g => `<div class="result-group card"><h4>${icon(g.icon, 13)} ${g.label} · ${grouped[g.key].length}</h4>${grouped[g.key].map(it => `<div class="list-row clickable" data-search-open="${g.key}|${it.id}"><div class="row-icon">${icon(g.icon, 16)}</div><div class="grow" style="min-width:0"><div class="ellipsis" style="font-size:13px;font-weight:600">${esc(it.title)}</div><div class="small muted ellipsis">${esc(it.sub || '')}</div></div>${icon('chevronRight', 15)}</div>`).join('')}</div>`).join('') :
          `<div class="card"><div class="empty"><div class="empty-ic">${icon('search', 24)}</div><h4>"${esc(q)}"에 대한 검색 결과가 없어요</h4><p>다른 키워드로 검색하거나 AI 비서에게 물어보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-ask-ai>${icon('bot', 14)} AI 비서에게 물어보기</button></div></div></div>`)}
    </div>`;
  bind(root, ctx);
}

function remember(qv) { const h = store.data.searchHistory || (store.data.searchHistory = []); const next = [qv, ...h.filter(x => x !== qv)].slice(0, 8); store.data.searchHistory = next; store.commit('no-render:search'); }

function bind(root, ctx) {
  const inp = root.querySelector('[data-search-input]');
  if (inp) {
    inputEvents(inp, root, ctx);
    if (!q) inp.focus(); else setTimeout(() => { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* ignore */ } }, 30);
  }
  root.onclick = e => {
    const fl = e.target.closest('[data-search-filter]'); if (fl) { filter = fl.dataset.searchFilter; ctx.refresh(); return; }
    if (e.target.closest('[data-search-clear]')) { q = ''; filter = 'all'; ctx.refresh(); return; }
    const rc = e.target.closest('[data-recent]'); if (rc) { q = rc.dataset.recent; filter = 'all'; remember(q); ctx.refresh(); return; }
    if (e.target.closest('[data-recent-clear]')) { store.data.searchHistory = []; store.commit('no-render:search'); ctx.refresh(); return; }
    if (e.target.closest('[data-ask-ai]')) { ctx.navigate('#/ai'); return; }
    const open = e.target.closest('[data-search-open]');
    if (open) {
      const [g, id] = open.dataset.searchOpen.split('|'); remember(q);
      const grouped = searchAll(q, 'all'); const it = (grouped[g] || []).find(x => x.id === id);
      if (it) ctx.navigate(it.route, it.intent);
    }
  };
}
function inputEvents(inp, root, ctx) {
  let t = null;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { q = inp.value.trim(); const pos = inp.selectionStart; if (q) remember(q); ctx.refresh(); const n = document.querySelector('[data-search-input]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }, 280); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { q = inp.value.trim(); if (q) remember(q); ctx.refresh(); } });
}
