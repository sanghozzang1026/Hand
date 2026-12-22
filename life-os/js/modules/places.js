// LIFE OS · Places (saved places, address, visit date, favorite, photo in IndexedDB, notes, external map links)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, fmtMD, openModal, confirmDialog } from '../util.js';
import { active } from '../metrics.js';
import { idbPut, idbGet, idbDel } from '../idb.js';

export const meta = { id: 'places', title: '장소', icon: 'pin', group: '생활' };

let filter = 'all'; // all | fav
let search = '';

function mapLinks(name, address) {
  const q = encodeURIComponent(address || name || '');
  return `<a class="btn btn-soft btn-sm" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">${icon('pin', 13)} 네이버 지도</a><a class="btn btn-soft btn-sm" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${icon('map', 13)} Google Maps</a>`;
}

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const d = store.data; const all = active(d.places);
  let list = all.filter(p => {
    if (filter === 'fav' && !p.favorite) return false;
    if (search) { const q = search.toLowerCase(); return ((p.name || '') + ' ' + (p.address || '') + ' ' + (p.description || '') + ' ' + (p.notes || '')).toLowerCase().includes(q); }
    return true;
  }).sort((a, b) => (b.visitDate || '').localeCompare(a.visitDate || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('pin', 24)} 장소</h1><div class="page-sub">저장한 장소 ${all.length}곳 · 위치 기록은 직접 입력한 장소만 저장해요</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-place-new>${icon('plus', 16)} 새 장소</button></div>
    </div>
    <div class="row wrap between mb-16" style="gap:8px">
      <div class="row wrap"><button class="chip clickable ${filter === 'all' ? 'active' : ''}" data-plfilter="all">전체 <span style="opacity:.7">${all.length}</span></button><button class="chip clickable ${filter === 'fav' ? 'active' : ''}" data-plfilter="fav">${icon('star', 12)} 즐겨찾기 <span style="opacity:.7">${all.filter(p => p.favorite).length}</span></button></div>
      <input class="input input-sm" data-place-search placeholder="장소 · 주소 · 메모 검색" value="${esc(search)}" style="width:220px">
    </div>
    ${list.length ? `<div class="grid grid-auto">${list.map(p => `<div class="card place-card">
      <div class="place-photo">${p.photoId ? `<img data-place-photo="${p.photoId}" alt="${esc(p.name)}">` : `${icon('pin', 28)}`}</div>
      <div class="place-body">
        <div class="row between" style="gap:6px"><b style="font-size:14.5px">${esc(p.name)}</b><button class="icon-btn ${p.favorite ? 'active' : ''}" data-pl-fav="${p.id}" title="즐겨찾기" style="width:28px;height:28px">${icon('star', 16)}</button></div>
        <div class="small muted">${icon('pin', 11)} ${esc(p.address || '주소 없음')}${p.visitDate ? ` · ${fmtMD(p.visitDate)} 방문` : ''}</div>
        ${p.description ? `<div class="small sub">${esc(p.description)}</div>` : ''}
        ${p.notes ? `<div class="small" style="background:var(--card-2);border-radius:9px;padding:6px 9px">${icon('note', 11)} ${esc(p.notes)}</div>` : ''}
        <div class="map-links mt-8">${mapLinks(p.name, p.address)}</div>
        <div class="row between" style="margin-top:4px"><span class="tiny muted">${p.visitDate ? '방문 기록 있음' : '아직 방문 전'}</span><div class="row"><button class="icon-btn" data-pl-visit="${p.id}" title="오늘 방문으로 기록">${icon('check', 14)}</button><button class="icon-btn" data-pl-edit="${p.id}" title="수정">${icon('edit', 14)}</button><button class="icon-btn" data-pl-del="${p.id}" title="삭제">${icon('trash', 14)}</button></div></div>
      </div>
    </div>`).join('')}</div>` : `<div class="card"><div class="empty"><div class="empty-ic">${icon('pin', 24)}</div><h4>${search || filter === 'fav' ? '조건에 맞는 장소가 없어요' : '아직 저장한 장소가 없어요'}</h4><p>데이터 없음 — 가고 싶은 곳, 다녀온 곳을 저장하고 사진과 메모를 남겨 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-place-new>${icon('plus', 14)} 새 장소</button></div></div></div>`}`;
  bind(root, ctx);
  hydratePhotos(root);
  if (intent?.openPlace) { const p = d.places.find(x => x.id === intent.openPlace); if (p) openPlaceModal(p.id, ctx); }
}

async function hydratePhotos(root) {
  for (const img of root.querySelectorAll('img[data-place-photo]')) {
    if (img.dataset.loaded) continue; img.dataset.loaded = '1';
    try { const blob = await idbGet('places', img.dataset.placePhoto); if (blob) img.src = URL.createObjectURL(blob); } catch (e) { /* ignore */ }
  }
}

function bind(root, ctx) {
  root.onclick = async e => {
    const fl = e.target.closest('[data-plfilter]'); if (fl) { filter = fl.dataset.plfilter; ctx.refresh(); return; }
    if (e.target.closest('[data-place-new]')) { openPlaceModal(null, ctx); return; }
    const fv = e.target.closest('[data-pl-fav]'); if (fv) { const p = store.data.places.find(x => x.id === fv.dataset.plFav); if (p) { p.favorite = !p.favorite; store.mutate(() => {}, 'place', `장소 즐겨찾기: ${p.name}`, 'places'); } return; }
    const vt = e.target.closest('[data-pl-visit]'); if (vt) { const p = store.data.places.find(x => x.id === vt.dataset.plVisit); if (p) { p.visitDate = todayStr(); store.mutate(() => {}, 'place', `장소 방문 기록: ${p.name}`, 'places'); toast('오늘 방문으로 기록했어요', 'success'); } return; }
    const ed = e.target.closest('[data-pl-edit]'); if (ed) { openPlaceModal(ed.dataset.plEdit, ctx); return; }
    const dl = e.target.closest('[data-pl-del]');
    if (dl) { const p = store.data.places.find(x => x.id === dl.dataset.plDel); if (!p) return; const ok = await confirmDialog('장소를 삭제할까요?', `"${esc(p.name)}"을(를) 휴지통으로 보내요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('places', p.id, p.name); store.commit('place'); toast('휴지통으로 보냈어요', 'success'); } return; }
  };
  const sf = root.querySelector('[data-place-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-place-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
}

function openPlaceModal(id, ctx) {
  const d = store.data; const existing = id ? d.places.find(p => p.id === id) : null;
  const p = existing || { name: '', address: '', description: '', visitDate: '', favorite: false, notes: '', photoId: null };
  openModal({
    title: existing ? '장소 수정' : '새 장소', size: 'md',
    body: `<div class="col gap-12">
      <div class="field"><label>장소 이름 *</label><input class="input" data-pl-name value="${esc(p.name)}" placeholder="예: 전주 한옥마을"></div>
      <div class="field"><label>주소</label><input class="input" data-pl-addr value="${esc(p.address || '')}" placeholder="도로명 주소 또는 대략적인 위치"></div>
      <div class="field"><label>설명</label><input class="input" data-pl-desc value="${esc(p.description || '')}" placeholder="어떤 곳인지 한 줄 설명"></div>
      <div class="form-grid">
        <div class="field"><label>방문 날짜</label><input class="input" type="date" data-pl-date value="${p.visitDate || ''}"></div>
        <div class="field"><label>사진 (IndexedDB 저장)</label><input class="input" type="file" accept="image/*" data-pl-file></div>
      </div>
      <div class="field"><label>장소 메모</label><textarea class="textarea" data-pl-notes placeholder="팁, 가고 싶은 메뉴, 주차 정보 등">${esc(p.notes || '')}</textarea></div>
      <label class="checkbox-row"><input type="checkbox" data-pl-favbox ${p.favorite ? 'checked' : ''}> 즐겨찾기 장소</label>
      <div class="small muted" data-pl-photo-state>${p.photoId ? '사진이 저장되어 있어요. 새 사진을 고르면 바뀌어요.' : '사진이 없어요.'}</div>
      <div class="row between" style="margin-top:4px">${existing ? `<button class="btn btn-danger btn-sm" data-pl-delm>${icon('trash', 14)} 삭제</button>` : '<span></span>'}<div class="row"><button class="btn btn-ghost" data-pl-cancel>취소</button><button class="btn btn-primary" data-pl-save>${icon('check', 15)} ${existing ? '수정 저장' : '장소 저장'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); let photoBlob = null;
      q('[data-pl-file]').onchange = () => { const f = q('[data-pl-file]').files[0]; if (f) { photoBlob = f; q('[data-pl-photo-state]').textContent = `새 사진 선택됨: ${f.name} — 저장을 누르면 저장돼요`; } };
      q('[data-pl-cancel]').onclick = close;
      q('[data-pl-save]').onclick = async () => {
        const name = q('[data-pl-name]').value.trim(); if (!name) return toast('장소 이름을 입력해 주세요', 'warning');
        const payload = { name, address: q('[data-pl-addr]').value.trim(), description: q('[data-pl-desc]').value.trim(), visitDate: q('[data-pl-date]').value || '', notes: q('[data-pl-notes]').value.trim(), favorite: q('[data-pl-favbox]').checked };
        let rec;
        if (existing) { Object.assign(existing, payload); rec = existing; }
        else { rec = { id: uid('plc_'), ...payload, photoId: null, createdAt: new Date().toISOString() }; d.places.push(rec); }
        if (photoBlob) { try { const pid = uid('pho_'); await idbPut('places', pid, photoBlob); if (rec.photoId) { try { await idbDel('places', rec.photoId); } catch (e) { /* ignore */ } } rec.photoId = pid; } catch (err) { toast('사진 저장에 실패했어요', 'danger'); } }
        store.mutate(() => {}, 'place', existing ? `장소 수정: ${name}` : `장소 추가: ${name}`, 'places'); toast(existing ? '장소를 수정했어요' : '장소를 저장했어요', 'success'); close(); ctx.refresh();
      };
      const del = q('[data-pl-delm]');
      if (del) del.onclick = async () => { const ok = await confirmDialog('장소를 삭제할까요?', `"${esc(existing.name)}"을(를) 휴지통으로 보내요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('places', existing.id, existing.name); store.commit('place'); close(); ctx.refresh(); } };
      setTimeout(() => q('[data-pl-name]').focus(), 30);
    }
  });
}
