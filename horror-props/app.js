/* 1-9반 방탈출 · 10분 컷 공포 소품 30선 — 앱 로직 */
(function () {
  'use strict';

  const PROPS = window.PROPS || [];
  const DIAGRAMS = window.PROP_DIAGRAMS || {};
  const GROUPS = window.PROP_GROUPS || {};
  const CATS = window.PROP_CATEGORIES || {};
  const COMMON_SAFETY = window.PROP_COMMON_SAFETY || [];
  const STORAGE_KEY = 'horror-props-v1';
  const SHARE_URL = 'https://sanghozzang1026.github.io/Hand/horror-props/';

  /* ───────── state ───────── */
  const state = {
    filter: 'all',
    query: '',
    onlyRemaining: false,
    done: {},   // { [id]: true }
    mats: {},   // { [id]: [matIndex, ...] }
    total: {}   // { [materialName]: true }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.done && typeof parsed.done === 'object') state.done = parsed.done;
        if (parsed.mats && typeof parsed.mats === 'object') state.mats = parsed.mats;
        if (parsed.total && typeof parsed.total === 'object') state.total = parsed.total;
      }
    } catch (e) { /* private mode or broken storage: ignore */ }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ done: state.done, mats: state.mats, total: state.total })); }
    catch (e) { /* ignore */ }
  }

  /* ───────── helpers ───────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const CHECK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5L13.5 4"/></svg>';

  function esc(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function pips(fear) {
    let out = '<span class="pips" aria-hidden="true">';
    for (let i = 1; i <= 5; i++) out += '<i' + (i <= fear ? ' class="on"' : '') + '></i>';
    out += '</span>';
    return out;
  }
  function diffClass(d) { return d === '쉬움' ? 'pill-easy' : 'pill-mid'; }
  function isDone(id) { return !!state.done[id]; }
  function doneCount() { return PROPS.reduce((n, p) => n + (isDone(p.id) ? 1 : 0), 0); }

  /* searchable text per prop */
  const searchIndex = {};
  PROPS.forEach((p) => {
    searchIndex[p.id] = [
      p.name, p.summary, p.placement, p.tip, p.steps.join(' '), p.step4 || '',
      (p.materials || []).map((m) => m.n).join(' '), (p.safety || []).join(' ')
    ].join(' ').toLowerCase();
  });

  /* ───────── derived: material index ───────── */
  const materialIndex = (function () {
    const map = new Map();
    PROPS.forEach((p) => {
      (p.materials || []).forEach((m) => {
        if (!map.has(m.n)) map.set(m.n, { name: m.n, group: m.g, props: [] });
        const e = map.get(m.n);
        if (e.props.indexOf(p.id) === -1) e.props.push(p.id);
      });
    });
    return Array.from(map.values()).map((e) => { e.props.sort((a, b) => a - b); return e; });
  })();
  const totalMaterialCount = materialIndex.length;

  /* ───────── element refs ───────── */
  const grid = $('#grid');
  const emptyState = $('#emptyState');
  const resultCount = $('#resultCount');
  const resultHint = $('#resultHint');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');
  const progressFill = $('#progressFill');
  const progressBar = $('#progressBar');
  const progressText = $('#progressText');
  const doneCountEl = $('#doneCount');
  const detailModal = $('#detailModal');
  const detailScroll = $('#detailScroll');
  const detailContent = $('#detailContent');
  const materialsModal = $('#materialsModal');
  const materialsContent = $('#materialsContent');
  const matsSummary = $('#matsSummary');
  const onlyRemaining = $('#onlyRemaining');
  const toastEl = $('#toast');
  let toastTimer = null;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }

  /* ───────── filtering ───────── */
  function matchesFilter(p) {
    switch (state.filter) {
      case 'top': return !!p.top;
      case 'cat1': return p.cat === 1;
      case 'cat2': return p.cat === 2;
      case 'cat3': return p.cat === 3;
      case 'done': return isDone(p.id);
      default: return true;
    }
  }
  function matchesQuery(p) {
    const q = state.query.trim().toLowerCase();
    if (!q) return true;
    const hay = searchIndex[p.id] || '';
    return q.split(/\s+/).every((term) => hay.indexOf(term) !== -1);
  }
  function filteredProps() {
    return PROPS.filter((p) => matchesFilter(p) && matchesQuery(p));
  }

  /* ───────── card rendering ───────── */
  function cardHTML(p) {
    const diagram = DIAGRAMS[p.id] || '';
    const done = isDone(p.id);
    const cls = 'card' + (p.top ? ' is-top' : '') + (done ? ' is-done' : '');
    return '<article class="' + cls + '" data-id="' + p.id + '" tabindex="0" role="button" aria-label="' + esc('#' + pad2(p.id) + ' ' + p.name + ' 자세히 보기') + '">'
      + '<div class="card-media">'
      + '<span class="card-no">#' + pad2(p.id) + '</span>'
      + '<span class="card-cat">' + esc(CATS[p.cat].short) + '</span>'
      + diagram
      + (p.top ? '<span class="card-top-flag">★ TOP 5</span>' : '')
      + '</div>'
      + '<div class="card-body">'
      + '<h3 class="card-title">' + esc(p.name) + '</h3>'
      + '<p class="card-summary">' + esc(p.summary) + '</p>'
      + '<div class="card-meta">'
      + '<span class="pill">' + p.time + '분</span>'
      + '<span class="pill pill-fear">공포 ' + p.fear + '/5' + pips(p.fear) + '</span>'
      + '<span class="pill ' + diffClass(p.diff) + '">' + esc(p.diff) + '</span>'
      + '<span class="pill">재료 ' + p.materials.length + '</span>'
      + '</div></div></article>';
  }

  function renderGrid() {
    const list = filteredProps();
    grid.innerHTML = list.map(cardHTML).join('');
    emptyState.hidden = list.length !== 0;

    let label = '소품 ' + list.length + '개';
    if (state.filter === 'top') label = 'TOP 5 우선 · ' + list.length + '개';
    else if (state.filter === 'cat1') label = '귀신·인체 · ' + list.length + '개';
    else if (state.filter === 'cat2') label = '벽·공간 · ' + list.length + '개';
    else if (state.filter === 'cat3') label = '촉감·깜짝 · ' + list.length + '개';
    else if (state.filter === 'done') label = '완료한 소품 · ' + list.length + '개';
    if (state.query.trim()) label += ' (검색: "' + state.query.trim() + '")';
    resultCount.textContent = label;
    resultHint.textContent = list.length ? '카드를 눌러 자세히 보기' : '';

    // update tabs counts / selection
    $$('.tab').forEach((tab) => {
      tab.setAttribute('aria-selected', tab.dataset.filter === state.filter ? 'true' : 'false');
    });
    doneCountEl.textContent = '(' + doneCount() + ')';
  }

  function refreshCardDone(id) {
    const card = grid.querySelector('.card[data-id="' + id + '"]');
    if (!card) return;
    card.classList.toggle('is-done', isDone(id));
  }

  /* ───────── progress ───────── */
  function updateProgress() {
    const n = doneCount();
    progressText.innerHTML = '완료 <b>' + n + '</b> / ' + PROPS.length;
    progressFill.style.width = (PROPS.length ? (n / PROPS.length) * 100 : 0) + '%';
    progressBar.setAttribute('aria-valuenow', String(n));
    doneCountEl.textContent = '(' + n + ')';
  }

  /* ───────── detail sheet ───────── */
  let lastFocused = null;

  function detailHTML(p) {
    const d = DIAGRAMS[p.id] || '';
    const checkedMats = state.mats[p.id] || [];
    const done = isDone(p.id);
    const steps = p.steps.concat(p.step4 ? [p.step4] : []);

    const mats = p.materials.map((m, i) => {
      const checked = checkedMats.indexOf(i) !== -1;
      return '<li class="mat-item"><label class="mat-check">'
        + '<input type="checkbox" data-prop-mat="' + i + '" data-prop-id="' + p.id + '"' + (checked ? ' checked' : '') + '>'
        + '<span class="mat-box" aria-hidden="true">' + CHECK_SVG + '</span>'
        + '<span class="mat-name">' + esc(m.n) + '</span>'
        + '<span class="mat-group-tag">' + esc(GROUPS[m.g].short) + '</span>'
        + '</label></li>';
    }).join('');

    const stepsHtml = steps.map((s, i) =>
      '<li class="step"><span class="step-no">STEP ' + (i + 1) + '</span><p>' + esc(s) + '</p></li>'
    ).join('');

    const safetyHtml = (p.safety || []).map((s) => '<li>' + esc(s) + '</li>').join('');
    const commonHtml = COMMON_SAFETY.map((s) => '<li>' + esc(s) + '</li>').join('');

    return '<div class="detail-head">'
      + '<div class="detail-badges">'
      + '<span class="badge badge-no">#' + pad2(p.id) + '</span>'
      + (p.top ? '<span class="badge badge-top">★ TOP 5 우선</span>' : '')
      + '<span class="badge badge-cat">' + esc(CATS[p.cat].label) + '</span>'
      + '<span class="badge">' + p.time + '분</span>'
      + '<span class="badge badge-fear">공포 ' + p.fear + '/5' + pips(p.fear) + '</span>'
      + '<span class="badge">난이도 ' + esc(p.diff) + '</span>'
      + '</div>'
      + '<h2 class="detail-title" id="detailTitle">' + esc(p.name) + '</h2>'
      + '<p class="detail-summary">' + esc(p.summary) + '</p>'
      + '</div>'
      + '<figure class="detail-diagram" style="margin-left:0;margin-right:0">' + d + '</figure>'

      + '<section class="detail-section">'
      + '<h3 class="sec-head">재료 <span class="mat-count" id="detailMatCount">' + checkedMats.length + ' / ' + p.materials.length + ' 체크</span></h3>'
      + '<ul class="mat-list" id="detailMatList">' + mats + '</ul>'
      + '</section>'

      + '<section class="detail-section">'
      + '<h3 class="sec-head">만드는 법 <span class="k">' + steps.length + '단계</span></h3>'
      + '<ol class="steps">' + stepsHtml + '</ol>'
      + '</section>'

      + '<section class="detail-section">'
      + '<h3 class="sec-head">설치 &amp; 연출</h3>'
      + '<div class="tip-grid">'
      + '<div class="tip-card"><h4>설치 위치</h4><p>' + esc(p.placement) + '</p></div>'
      + '<div class="tip-card staff"><h4>스태프 연출 팁</h4><p>' + esc(p.tip) + '</p></div>'
      + '</div></section>'

      + '<section class="detail-section">'
      + '<h3 class="sec-head">안전 주의사항</h3>'
      + '<div class="safety-box"><h4>이 소품에서 꼭 지킬 것</h4><ul>' + safetyHtml + '</ul>'
      + '<div class="common-safety"><h5>공통 안전 수칙</h5><ul>' + commonHtml + '</ul></div>'
      + '</div></section>'

      + '<div class="detail-footer">'
      + '<button type="button" class="btn btn-done" id="toggleDoneBtn" aria-pressed="' + (done ? 'true' : 'false') + '">'
      + '<span class="ico" aria-hidden="true">' + (done ? '✓' : '○') + '</span>'
      + '<span class="lbl">' + (done ? '만들기 완료됨 — 다시 누르면 해제' : '만들기 완료') + '</span>'
      + '</button></div>';
  }

  function openDetail(id) {
    const p = PROPS.find((x) => x.id === id);
    if (!p) return;
    lastFocused = document.activeElement;
    detailContent.innerHTML = detailHTML(p);
    detailScroll.scrollTop = 0;
    openModal(detailModal);
    const closeBtn = detailModal.querySelector('.sheet-close');
    if (closeBtn) closeBtn.focus();

    const toggleBtn = $('#toggleDoneBtn', detailContent);
    toggleBtn.addEventListener('click', () => {
      if (isDone(id)) delete state.done[id]; else state.done[id] = true;
      saveState();
      const nowDone = isDone(id);
      toggleBtn.setAttribute('aria-pressed', nowDone ? 'true' : 'false');
      toggleBtn.querySelector('.ico').textContent = nowDone ? '✓' : '○';
      toggleBtn.querySelector('.lbl').textContent = nowDone ? '만들기 완료됨 — 다시 누르면 해제' : '만들기 완료';
      updateProgress();
      refreshCardDone(id);
      if (state.filter === 'done') renderGrid();
      toast(nowDone ? '완료! ' + p.name + ' 만들기 끝!' : p.name + ' 완료를 해제했어');
    });

    const matList = $('#detailMatList', detailContent);
    matList.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-prop-mat]');
      if (!cb) return;
      const idx = Number(cb.dataset.propMat);
      const arr = (state.mats[id] || []).slice();
      const at = arr.indexOf(idx);
      if (cb.checked && at === -1) arr.push(idx);
      if (!cb.checked && at !== -1) arr.splice(at, 1);
      arr.sort((a, b) => a - b);
      state.mats[id] = arr;
      saveState();
      const countEl = $('#detailMatCount', detailContent);
      if (countEl) countEl.textContent = arr.length + ' / ' + p.materials.length + ' 체크';
    });
  }

  /* ───────── modal plumbing ───────── */
  function openModal(modal) {
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal(modal) {
    if (modal.hidden) return;
    modal.hidden = true;
    if (detailModal.hidden && materialsModal.hidden) document.body.classList.remove('modal-open');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      try { lastFocused.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    lastFocused = null;
  }
  function topModal() {
    if (!materialsModal.hidden) return materialsModal;
    if (!detailModal.hidden) return detailModal;
    return null;
  }

  /* ───────── materials (total) sheet ───────── */
  function renderMaterials() {
    const groupOrder = ['home', 'store', 'food'];
    const remaining = materialIndex.filter((m) => !state.total[m.name]).length;
    matsSummary.innerHTML = '남은 재료 <b>' + remaining + '</b> / 총 ' + totalMaterialCount + '개';

    let html = '';
    groupOrder.forEach((g) => {
      const items = materialIndex.filter((m) => m.group === g);
      if (!items.length) return;
      const left = items.filter((m) => !state.total[m.name]).length;
      html += '<section class="mat-group" data-group="' + g + '">'
        + '<h3 class="mat-group-title"><span class="gicon" aria-hidden="true">' + esc(GROUPS[g].icon) + '</span>' + esc(GROUPS[g].label)
        + '<span class="gcount" data-gcount="' + g + '">' + left + ' / ' + items.length + ' 남음</span></h3>'
        + '<ul class="mat-rows">';
      items.forEach((m) => {
        const checked = !!state.total[m.name];
        const propTags = m.props.map((id) => '#' + pad2(id)).join(' ');
        const hidden = (state.onlyRemaining && checked) ? ' is-hidden' : '';
        html += '<li class="total-item' + hidden + '" data-mat="' + esc(m.name) + '" data-mat-group="' + g + '">'
          + '<label class="total-check">'
          + '<input type="checkbox" data-total-mat="' + esc(m.name) + '"' + (checked ? ' checked' : '') + '>'
          + '<span class="mat-box" aria-hidden="true">' + CHECK_SVG + '</span>'
          + '<span class="mat-name"><span class="t">' + esc(m.name) + '</span><small>' + propTags + ' · ' + m.props.length + '개 소품</small></span>'
          + '</label></li>';
      });
      html += '</ul></section>';
    });
    html += '<div class="mats-empty" id="matsEmpty"' + (remaining === 0 ? '' : ' hidden') + '>남은 재료가 없어! 장보기 완료 🎉</div>';
    materialsContent.innerHTML = html;
    applyOnlyRemaining();
  }

  function updateGroupCounts() {
    const groupOrder = ['home', 'store', 'food'];
    groupOrder.forEach((g) => {
      const items = materialIndex.filter((m) => m.group === g);
      const left = items.filter((m) => !state.total[m.name]).length;
      const el = materialsContent.querySelector('[data-gcount="' + g + '"]');
      if (el) el.textContent = left + ' / ' + items.length + ' 남음';
      const sec = materialsContent.querySelector('.mat-group[data-group="' + g + '"]');
      if (sec) {
        const vis = items.filter((m) => !(state.onlyRemaining && state.total[m.name])).length;
        sec.style.display = vis === 0 ? 'none' : '';
      }
    });
    const remaining = materialIndex.filter((m) => !state.total[m.name]).length;
    matsSummary.innerHTML = '남은 재료 <b>' + remaining + '</b> / 총 ' + totalMaterialCount + '개';
    const empty = $('#matsEmpty', materialsContent);
    if (empty) empty.hidden = !(state.onlyRemaining && remaining === 0) && remaining !== 0;
  }

  function applyOnlyRemaining() {
    const items = $$('.total-item', materialsContent);
    items.forEach((li) => {
      const name = li.dataset.mat;
      const hide = state.onlyRemaining && !!state.total[name];
      li.classList.toggle('is-hidden', hide);
    });
    const groupOrder = ['home', 'store', 'food'];
    groupOrder.forEach((g) => {
      const sec = materialsContent.querySelector('.mat-group[data-group="' + g + '"]');
      if (!sec) return;
      const vis = $$('.total-item:not(.is-hidden)', sec).length;
      sec.style.display = vis === 0 ? 'none' : '';
    });
    const remaining = materialIndex.filter((m) => !state.total[m.name]).length;
    const empty = $('#matsEmpty', materialsContent);
    if (empty) empty.hidden = !(state.onlyRemaining && remaining === 0);
  }

  materialsContent.addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-total-mat]');
    if (!cb) return;
    const name = cb.dataset.totalMat;
    if (cb.checked) state.total[name] = true; else delete state.total[name];
    saveState();
    updateGroupCounts();
    applyOnlyRemaining();
  });

  onlyRemaining.addEventListener('change', () => {
    state.onlyRemaining = onlyRemaining.checked;
    applyOnlyRemaining();
  });

  /* ───────── events: grid & tabs ───────── */
  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (card) openDetail(Number(card.dataset.id));
  });
  grid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('.card');
    if (!card) return;
    e.preventDefault();
    openDetail(Number(card.dataset.id));
  });

  $$('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.filter = tab.dataset.filter;
      renderGrid();
    });
  });

  searchInput.addEventListener('input', () => {
    state.query = searchInput.value;
    searchClear.classList.toggle('show', state.query.length > 0);
    renderGrid();
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.query = '';
    searchClear.classList.remove('show');
    renderGrid();
    searchInput.focus();
  });
  $('#resetFiltersBtn').addEventListener('click', () => {
    state.filter = 'all';
    state.query = '';
    searchInput.value = '';
    searchClear.classList.remove('show');
    renderGrid();
  });

  /* ───────── events: header buttons ───────── */
  $('#openMaterialsBtn').addEventListener('click', () => {
    lastFocused = document.activeElement;
    renderMaterials();
    onlyRemaining.checked = state.onlyRemaining;
    openModal(materialsModal);
    const closeBtn = materialsModal.querySelector('.sheet-close');
    if (closeBtn) closeBtn.focus();
  });

  $('#copyLinkBtn').addEventListener('click', async () => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(SHARE_URL);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = SHARE_URL;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
    }
    toast(ok ? '링크를 복사했어! 친구들에게 보내 보자' : '링크: ' + SHARE_URL);
  });

  /* ───────── modal close events ───────── */
  [detailModal, materialsModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) closeModal(modal);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const m = topModal();
      if (m) { e.preventDefault(); closeModal(m); }
    }
    if (e.key === 'Tab') {
      const m = topModal();
      if (!m) return;
      const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', m)
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ───────── init ───────── */
  loadState();
  renderGrid();
  updateProgress();
})();
