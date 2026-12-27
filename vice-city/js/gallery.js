// VANTA v2 — NOVA CITY world archive gallery + 7-cast turnaround/expression sheet modal
import { CAST, EXPRESSIONS, EXPRESSION_KR } from './config.js';

export const GALLERY_ITEMS = [
  { file: 'assets/gallery/nova-01-beach-day.jpg', cat: '해변', title: 'SUNSET BEACH — DAY', kr: '낮의 선셋 비치', desc: '야자수와 파스텔 라이프가드 타워, 하늘 높이 뜬 구름이 펼쳐진 마이애미 해변.' },
  { file: 'assets/gallery/nova-02-beach-sunset.jpg', cat: '해변', title: 'SUNSET BEACH — SUNSET', kr: '노을의 선셋 비치', desc: '수평선으로 떨어지는 태양과 보드워크 실루엣.' },
  { file: 'assets/gallery/nova-03-port-aerial.jpg', cat: '항만', title: 'NOVA PORT — AERIAL', kr: '노바 항만 항공뷰', desc: '컨테이너 크레인과 대형 선박이 늘어선 노바 시티 항만 전경.' },
  { file: 'assets/gallery/nova-04-port-yard.jpg', cat: '항만', title: 'NOVA PORT — YARD', kr: '노바 항만 야드', desc: '컨테이너와 크레인이 빽빽한 항만 물류 구역.' },
  { file: 'assets/gallery/nova-05-bridge-aerial.jpg', cat: '대교', title: 'VANTA BRIDGE — AERIAL', kr: '반타 대교 항공뷰', desc: '도시와 항만을 잇는 사장교의 주간 항공뷰.' },
  { file: 'assets/gallery/nova-06-bridge-night.jpg', cat: '대교', title: 'VANTA BRIDGE — NIGHT', kr: '반타 대교 야경', desc: '네온 조명이 반짝이는 밤의 반타 대교.' },
  { file: 'assets/gallery/nova-cbd-day.jpg', cat: '스카이라인', title: 'DOWNTOWN CBD — DAY', kr: '다운타운 CBD 낮 풍경', desc: '유리 커튼월 타워가 밀집한 다운타운 중심가.' },
  { file: 'assets/gallery/nova-city-aerial.jpg', cat: '스카이라인', title: 'NOVA CITY — AERIAL', kr: '노바 시티 항공뷰', desc: '해변부터 다운타운까지 한눈에 보이는 도시 전경.' },
  { file: 'assets/gallery/nova-city-street.jpg', cat: '스카이라인', title: 'NOVA CITY — STREET', kr: '노바 시티 거리', desc: '선셋 빛이 반사되는 다운타운의 거리 뷰.' },
  { file: 'assets/gallery/nova-megaskyline-glass.jpg', cat: '스카이라인', title: 'VANTA ONE — MEGA SKYLINE', kr: '반타 원 메가 스카이라인', desc: '곡면·스텝·직사각 초고층 타워가 어우러진 다운타운 스카이라인.' },
  { file: 'assets/gallery/nova-skyline-night.jpg', cat: '스카이라인', title: 'NOVA SKYLINE — NIGHT', kr: '노바 스카이라인 야경', desc: '창문 불빛과 네온 크라운이 빛나는 야간 스카이라인.' },
  { file: 'assets/gallery/nova-07-assets-urban-a.jpg', cat: '모듈 에셋', title: 'URBAN MODULE SHEET A', kr: '도심 모듈 에셋 보드 A', desc: '가로등·표지판·건물 파사드 등 도심 모듈 에셋 보드.' },
  { file: 'assets/gallery/nova-08-assets-urban-b.jpg', cat: '모듈 에셋', title: 'URBAN MODULE SHEET B', kr: '도심 모듈 에셋 보드 B', desc: '차량·벤치·스트릿 소품 등 도심 모듈 에셋 보드.' },
  { file: 'assets/gallery/nova-09-assets-coastal-a.jpg', cat: '모듈 에셋', title: 'COASTAL MODULE SHEET A', kr: '해안 모듈 에셋 보드 A', desc: '야자수·라이프가드 타워·보드워크 등 해안 모듈 에셋.' },
  { file: 'assets/gallery/nova-10-assets-coastal-b.jpg', cat: '모듈 에셋', title: 'COASTAL MODULE SHEET B', kr: '해안 모듈 에셋 보드 B', desc: '해변 소품·부두·파도 모듈 에셋 보드.' },
];

export function createGallery({ onUiClick } = {}) {
  let currentIdx = 0, filter = '전체';
  let galleryModal, castModal, gImg, gTitle, gDesc, gCat, gCount, cImg, cName, cRole, cTabs, cCaption;
  let castId = 'danny', castTab = 'turn';
  let bound = false;

  function bind() {
    if (bound) return; bound = true;
    galleryModal = document.getElementById('gallery-modal'); castModal = document.getElementById('cast-modal');
    gImg = document.getElementById('gm-img'); gTitle = document.getElementById('gm-title'); gDesc = document.getElementById('gm-desc'); gCat = document.getElementById('gm-cat'); gCount = document.getElementById('gm-count');
    cImg = document.getElementById('cm-img'); cName = document.getElementById('cm-name'); cRole = document.getElementById('cm-role'); cTabs = document.getElementById('cm-tabs'); cCaption = document.getElementById('cm-caption');
    const grid = document.getElementById('gallery-grid');
    if (grid) grid.addEventListener('click', (e) => {
      const f = e.target.closest('button[data-gfilter]');
      if (f) { filter = f.dataset.gfilter; if (onUiClick) onUiClick(); renderGrid(); return; }
      const b = e.target.closest('button[data-gidx]');
      if (b) { openGallery(Number(b.dataset.gidx)); if (onUiClick) onUiClick(); }
    });
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('gm-close', closeGallery); on('gm-close2', closeGallery); on('gm-backdrop', closeGallery);
    on('gm-prev', () => stepGallery(-1)); on('gm-next', () => stepGallery(1));
    on('cm-close', closeCast); on('cm-close2', closeCast); on('cm-backdrop', closeCast);
    if (cTabs) cTabs.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-ctab]'); if (!b) return;
      castTab = b.dataset.ctab; renderCast(); if (onUiClick) onUiClick();
    });
    // cast cards in drawer cast tab
    const castGrid = document.getElementById('cast-grid');
    if (castGrid) castGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.cast-card'); if (!card) return;
      const name = card.querySelector('.cc-name')?.textContent || '';
      const found = CAST.find((c) => c.name === name || name.includes(c.name.split(' ').slice(-1)[0]));
      if (found) { openCast(found.id); if (onUiClick) onUiClick(); }
    });
    window.addEventListener('keydown', (e) => {
      if (galleryModal && !galleryModal.classList.contains('hidden')) {
        if (e.code === 'Escape') closeGallery();
        if (e.code === 'ArrowLeft') stepGallery(-1);
        if (e.code === 'ArrowRight') stepGallery(1);
      }
      if (castModal && !castModal.classList.contains('hidden') && e.code === 'Escape') closeCast();
    });
  }

  function renderGrid() {
    bind();
    const grid = document.getElementById('gallery-grid'); if (!grid) return;
    const cats = ['전체', '스카이라인', '해변', '항만', '대교', '모듈 에셋'];
    const chips = cats.map((c) => `<button type="button" class="gal-chip ${filter === c ? 'active' : ''}" data-gfilter="${c}">${c}</button>`).join('');
    const items = GALLERY_ITEMS.map((it, i) => ({ it, i })).filter(({ it }) => filter === '전체' || it.cat === filter);
    grid.innerHTML = `<div class="gal-filters">${chips}</div><div class="gal-grid">` + items.map(({ it, i }) =>
      `<button type="button" class="gal-card" data-gidx="${i}"><div class="gal-img"><img src="${it.file}" alt="${it.title}" loading="lazy"><span>${it.cat}</span></div><b>${it.title}</b><small>${it.kr}</small></button>`
    ).join('') + `</div>`;
  }
  function currentList() { return GALLERY_ITEMS.map((it, i) => ({ it, i })).filter(({ it }) => filter === '전체' || it.cat === filter); }
  function renderGallery() {
    bind(); const it = GALLERY_ITEMS[currentIdx]; if (!it || !galleryModal) return;
    if (gImg) { gImg.src = it.file; gImg.alt = it.title; }
    if (gTitle) gTitle.textContent = it.title;
    if (gDesc) gDesc.textContent = `${it.kr} — ${it.desc}`;
    if (gCat) gCat.textContent = `NOVA CITY ARCHIVE · ${it.cat}`;
    if (gCount) gCount.textContent = `${currentIdx + 1} / ${GALLERY_ITEMS.length}`;
  }
  function openGallery(idx) {
    bind(); currentIdx = Math.max(0, Math.min(GALLERY_ITEMS.length - 1, idx));
    renderGallery(); galleryModal?.classList.remove('hidden');
    return GALLERY_ITEMS[currentIdx];
  }
  function stepGallery(d) { currentIdx = (currentIdx + d + GALLERY_ITEMS.length) % GALLERY_ITEMS.length; renderGallery(); }
  function closeGallery() { galleryModal?.classList.add('hidden'); }

  function renderCast() {
    bind(); const c = CAST.find((x) => x.id === castId) || CAST[0];
    if (!c || !castModal) return;
    const src = castTab === 'turn' ? `assets/cast_sheets/${c.slug}-turn.jpg` : `assets/cast_sheets/${c.slug}-expr.jpg`;
    if (cImg) { cImg.src = src; cImg.alt = `${c.name} ${castTab}`; }
    if (cName) cName.textContent = c.name;
    if (cRole) cRole.textContent = `${c.role} · ${c.quote}`;
    if (cTabs) cTabs.innerHTML = `<button type="button" data-ctab="turn" class="${castTab === 'turn' ? 'active' : ''}">턴어라운드</button><button type="button" data-ctab="expr" class="${castTab === 'expr' ? 'active' : ''}">표정 6종</button>`;
    if (cCaption) cCaption.innerHTML = castTab === 'turn'
      ? `3D 모델링 레퍼런스 턴어라운드 시트 · ${c.name}`
      : `표정 6종 시트 (3×2) · ${EXPRESSIONS.map((k) => `${EXPRESSION_KR[k]}`).join(' · ')}`;
  }
  function openCast(id) {
    bind(); castId = id; castTab = 'turn'; renderCast(); castModal?.classList.remove('hidden');
    return CAST.find((x) => x.id === id) || null;
  }
  function setCastTab(tab) { castTab = tab === 'expr' ? 'expr' : 'turn'; renderCast(); }
  function closeCast() { castModal?.classList.add('hidden'); }
  function getSnapshot() { return { galleryCount: GALLERY_ITEMS.length, categories: [...new Set(GALLERY_ITEMS.map((g) => g.cat))], galleryOpen: !!(galleryModal && !galleryModal.classList.contains('hidden')), galleryIndex: currentIdx, castOpen: !!(castModal && !castModal.classList.contains('hidden')), castId, castTab, castCount: CAST.length, castSheets: CAST.map((c) => c.slug) }; }

  bind(); renderGrid();
  return { renderGrid, openGallery, closeGallery, stepGallery, openCast, closeCast, setCastTab, getSnapshot };
}
