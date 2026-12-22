// LIFE OS · Library (file uploads stored in IndexedDB, previews, folders, tags, trash/restore, storage usage)
import { store } from '../store.js';
import { esc, icon, toast, uid, fmtBytes, fmtMD, openModal, confirmDialog } from '../util.js';
import { active } from '../metrics.js';
import { idbPut, idbGet, idbDel } from '../idb.js';

export const meta = { id: 'library', title: '라이브러리', icon: 'book', group: '지식', wide: true };

let selectedFolder = 'all'; // all | fav | trash | folderId
let search = '';
const IMG_RE = /^image\/(png|jpe?g|webp|gif|svg\+xml)$/i;

function fileKind(f) {
  const t = f.type || ''; const n = (f.name || '').toLowerCase();
  if (/^image\//.test(t) || /\.(png|jpe?g|webp|gif|svg)$/.test(n)) return 'image';
  if (/pdf/.test(t) || n.endsWith('.pdf')) return 'pdf';
  if (/^(text\/|application\/(json|csv))/.test(t) || /\.(txt|csv|json|md)$/.test(n)) return 'text';
  if (/word|officedocument/.test(t) || /\.(docx?|hwpx?)$/.test(n)) return 'doc';
  return 'other';
}
function kindLabel(k) { return { image: 'IMAGE', pdf: 'PDF', text: 'TEXT', doc: 'DOC', other: 'FILE' }[k]; }
function kindIcon(k) { return { image: 'image', pdf: 'book', text: 'note', doc: 'file', other: 'file' }[k]; }
function fileFolders() { return store.data.folders.filter(f => f.kind === 'file' && !f.deletedAt); }

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const d = store.data;
  const all = active(d.files);
  const trashed = d.files.filter(f => f.deletedAt);
  let list = selectedFolder === 'trash' ? trashed : all.filter(f => {
    if (selectedFolder === 'fav') return f.favorite;
    if (selectedFolder !== 'all') return f.folderId === selectedFolder;
    return true;
  });
  if (search) { const q = search.toLowerCase(); list = list.filter(f => ((f.name || '') + ' ' + (f.description || '') + ' ' + (f.tags || []).join(' ')).toLowerCase().includes(q)); }
  list = list.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const totalSize = all.reduce((s, f) => s + (f.size || 0), 0);
  const folders = fileFolders();

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('book', 24)} 라이브러리</h1><div class="page-sub">PDF · 이미지 · 문서를 실제로 업로드해 보관해요 (IndexedDB 저장) · ${all.length}개 · ${fmtBytes(totalSize)}</div></div>
      <div class="page-actions">
        <input type="file" data-file-input multiple hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.csv,.json,.md,.doc,.docx,.hwpx,.hwp,.zip">
        ${selectedFolder === 'trash' ? `<button class="btn btn-soft btn-sm" data-lib-all>${icon('arrowLeft', 14)} 파일 목록으로</button>` : `<button class="btn btn-primary" data-upload>${icon('upload', 16)} 파일 업로드</button>`}
      </div>
    </div>
    <div class="library-layout">
      <aside class="folder-pane">
        <button class="folder-item ${selectedFolder === 'all' ? 'active' : ''}" data-folder="all">${icon('file', 15)} 모든 파일 <span class="fi-count">${all.length}</span></button>
        <button class="folder-item ${selectedFolder === 'fav' ? 'active' : ''}" data-folder="fav">${icon('star', 15)} 즐겨찾기 <span class="fi-count">${all.filter(f => f.favorite).length}</span></button>
        <button class="folder-item ${selectedFolder === 'trash' ? 'active' : ''}" data-folder="trash">${icon('trash', 15)} 휴지통 <span class="fi-count">${trashed.length}</span></button>
        <hr class="divider">
        <div class="row between" style="padding:0 8px 4px"><span class="field-label">폴더</span><button class="icon-btn" data-lib-new-folder title="새 폴더" style="width:26px;height:26px">${icon('plus', 14)}</button></div>
        ${folders.map(f => `<div class="folder-item ${selectedFolder === f.id ? 'active' : ''}" data-folder="${f.id}">${icon('folder', 14)} ${esc(f.name)} <span class="fi-count">${all.filter(x => x.folderId === f.id).length}</span></div>`).join('') || '<div class="small muted" style="padding:4px 8px">폴더가 없어요</div>'}
        <hr class="divider">
        <div class="field-label" style="padding:0 8px 4px">저장 용량</div>
        <div style="padding:0 8px"><div class="storage-bar"><i data-storage-bar style="width:0%"></i></div><div class="tiny muted mt-8" data-storage-text>${fmtBytes(totalSize)} 사용 중</div></div>
      </aside>
      <section>
        <div class="row wrap between mb-12" style="gap:8px">
          <div class="row" style="min-width:200px;flex:1"><input class="input input-sm" data-lib-search placeholder="파일 이름·설명·태그 검색" value="${esc(search)}" style="max-width:300px"></div>
          <span class="small muted">${selectedFolder === 'trash' ? '휴지통의 파일은 복원하거나 영구 삭제할 수 있어요' : `${list.length}개 표시 중`}</span>
        </div>
        ${selectedFolder !== 'trash' ? `<div class="dropzone mb-16" data-dropzone>${icon('upload', 18)} 파일을 여기로 끌어다 놓거나 클릭해서 업로드 (PDF · PNG · JPG · WEBP · TXT · CSV · JSON · DOCX)</div>` : ''}
        ${list.length ? `<div class="grid grid-auto-sm">${list.map(f => fileCardHTML(f, selectedFolder === 'trash')).join('')}</div>` :
          (selectedFolder === 'trash' ? `<div class="card"><div class="empty"><div class="empty-ic">${icon('trash', 22)}</div><h4>휴지통이 비어 있어요</h4><p>삭제한 파일이 여기에 보관돼요.</p></div></div>` :
            `<div class="card"><div class="empty"><div class="empty-ic">${icon('book', 24)}</div><h4>${search ? '검색 결과가 없어요' : '아직 저장된 파일이 없어요'}</h4><p>데이터 없음 — PDF·이미지·문서를 업로드하면 브라우저의 IndexedDB에 실제로 저장돼 새로고침해도 그대로 남아요.</p><div class="row"><button class="btn btn-primary btn-sm" data-upload>${icon('upload', 14)} 첫 파일 업로드</button></div></div></div>`)}
      </section>
    </div>`;

  bind(root, ctx);
  // storage estimate
  if (navigator.storage?.estimate) navigator.storage.estimate().then(est => {
    const bar = root.querySelector('[data-storage-bar]'); const txt = root.querySelector('[data-storage-text]');
    if (bar && est.quota) { const pct = Math.min(100, (est.usage / est.quota) * 100); bar.style.width = Math.max(2, pct).toFixed(1) + '%'; if (txt) txt.textContent = `내 파일 ${fmtBytes(totalSize)} · 브라우저 전체 ${fmtBytes(est.usage)} / ${fmtBytes(est.quota)}`; }
  }).catch(() => {});
  if (intent?.openFile) { const f = d.files.find(x => x.id === intent.openFile && !x.deletedAt); if (f) openFileModal(f.id, ctx); }
}

function fileCardHTML(f, inTrash) {
  const k = fileKind(f);
  const thumb = k === 'image' ? `<img data-thumb-id="${f.id}" alt="">` : `${icon(kindIcon(k), 26)}<span class="ft-badge">${kindLabel(k)}</span>`;
  return `<div class="file-card" data-open-file="${f.id}">
    <div class="file-thumb"><div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%">${k === 'image' ? `<img data-thumb-id="${f.id}" alt="" style="width:100%;height:100%;object-fit:cover">` : `${icon(kindIcon(k), 26)}<span class="ft-badge">${kindLabel(k)}</span>`}</div></div>
    <div class="row between" style="gap:6px"><b class="ellipsis" style="font-size:13px">${esc(f.name)}</b>${f.favorite ? `<span class="text-orange">${icon('star', 14)}</span>` : ''}</div>
    <div class="row between"><span class="tiny muted">${fmtBytes(f.size)} · ${fmtMD((f.createdAt || '').slice(0, 10))}</span>${inTrash ? `<span class="tag red">삭제됨</span>` : ''}</div>
    ${(f.tags || []).length ? `<div class="row wrap" style="gap:4px">${f.tags.slice(0, 3).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
    ${f.description ? `<div class="tiny muted ellipsis">${esc(f.description)}</div>` : ''}
    ${inTrash ? `<div class="row" style="gap:6px"><button class="btn btn-soft btn-sm grow" data-restore-file="${f.id}">${icon('reset', 13)} 복원</button><button class="btn btn-danger btn-sm" data-purge-file="${f.id}">${icon('trash', 13)} 영구 삭제</button></div>` : ''}
  </div>`;
}

async function hydrateThumbs(root) {
  const imgs = root.querySelectorAll('img[data-thumb-id]');
  for (const img of imgs) {
    if (img.dataset.loaded) continue; img.dataset.loaded = '1';
    try { const blob = await idbGet('files', img.dataset.thumbId); if (blob) { img.src = URL.createObjectURL(blob); } } catch (e) { /* ignore */ }
  }
}

async function uploadFiles(files, ctx) {
  const d = store.data; let ok = 0, fail = 0;
  const folderId = (selectedFolder !== 'all' && selectedFolder !== 'fav' && selectedFolder !== 'trash') ? selectedFolder : null;
  for (const file of files) {
    try {
      if (file.size > 60 * 1024 * 1024) { toast(`${file.name} — 60MB가 넘어서 저장하지 못했어요`, 'warning'); fail++; continue; }
      const id = uid('file_'); await idbPut('files', id, file);
      d.files.push({ id, name: file.name, type: file.type || 'application/octet-stream', size: file.size, folderId, tags: [], favorite: false, description: '', linkedNoteId: null, linkedProjectId: null, createdAt: new Date().toISOString(), deletedAt: null });
      ok++;
    } catch (e) { console.error(e); fail++; }
  }
  if (ok) { store.mutate(() => {}, 'file', `파일 ${ok}개 업로드`, 'library'); toast(`파일 ${ok}개를 저장했어요${fail ? ` (${fail}개 실패)` : ''}`, 'success'); }
  else if (fail) toast('파일을 저장하지 못했어요', 'danger');
  ctx.refresh();
}

function bind(root, ctx) {
  hydrateThumbs(root);
  root.onclick = async e => {
    const fEl = e.target.closest('[data-folder]');
    if (fEl) { selectedFolder = fEl.dataset.folder; ctx.refresh(); return; }
    if (e.target.closest('[data-lib-all]')) { selectedFolder = 'all'; ctx.refresh(); return; }
    const rst = e.target.closest('[data-restore-file]');
    if (rst) { e.stopPropagation(); store.restore('files', rst.dataset.restoreFile); store.log('library', '파일 복원'); store.commit('file'); toast('파일을 복원했어요', 'success'); return; }
    const prg = e.target.closest('[data-purge-file]');
    if (prg) {
      e.stopPropagation(); const f = store.data.files.find(x => x.id === prg.dataset.purgeFile); if (!f) return;
      const okc = await confirmDialog('영구 삭제할까요?', `"${esc(f.name)}"을(를) 완전히 삭제해요. 되돌릴 수 없어요.`, { okText: '영구 삭제', danger: true });
      if (okc) { try { await idbDel('files', f.id); } catch (err) { /* ignore */ } store.purge('files', f.id); store.log('library', `파일 영구 삭제: ${f.name}`); store.commit('file'); toast('영구 삭제했어요', 'success'); }
      return;
    }
    if (e.target.closest('[data-upload]')) { root.querySelector('[data-file-input]')?.click(); return; }
    if (e.target.closest('[data-dropzone]')) { root.querySelector('[data-file-input]')?.click(); return; }
    if (e.target.closest('[data-lib-new-folder]')) { openFolderModal(ctx); return; }
    const of = e.target.closest('[data-open-file]'); if (of) { const f = store.data.files.find(x => x.id === of.dataset.openFile); if (f && !f.deletedAt) openFileModal(f.id, ctx); return; }
  };
  const inp = root.querySelector('[data-file-input]');
  if (inp) inp.onchange = () => { const files = Array.from(inp.files || []); if (files.length) uploadFiles(files, ctx); };
  const dz = root.querySelector('[data-dropzone]');
  if (dz) {
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('dragover'); const files = Array.from(e.dataTransfer?.files || []); if (files.length) uploadFiles(files, ctx); });
  }
  const sf = root.querySelector('[data-lib-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-lib-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 200); }); }
}

function openFolderModal(ctx) {
  const d = store.data;
  openModal({
    title: '새 파일 폴더', size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>폴더 이름 *</label><input class="input" data-lf-name placeholder="예: 학교 서류"></div><div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-lf-cancel>취소</button><button class="btn btn-primary" data-lf-save>${icon('check', 14)} 만들기</button></div></div>`,
    onMount(el, close) {
      el.querySelector('[data-lf-cancel]').onclick = close;
      el.querySelector('[data-lf-save]').onclick = () => {
        const name = el.querySelector('[data-lf-name]').value.trim(); if (!name) return toast('이름을 입력해 주세요', 'warning');
        const f = { id: uid('fld_'), name, parentId: null, kind: 'file', createdAt: new Date().toISOString() }; d.folders.push(f); store.mutate(() => {}, 'file', `파일 폴더 추가: ${name}`, 'library'); selectedFolder = f.id; close(); ctx.refresh();
      };
      setTimeout(() => el.querySelector('[data-lf-name]').focus(), 30);
    }
  });
}

export async function openFileModal(fileId, ctx) {
  const d = store.data; const f = d.files.find(x => x.id === fileId); if (!f) return;
  const k = fileKind(f); const folders = fileFolders(); const notes = active(d.notes); const projects = active(d.projects);
  let blob = null; try { blob = await idbGet('files', f.id); } catch (e) { /* ignore */ }
  const url = blob ? URL.createObjectURL(blob) : null;
  let previewHTML = `<div class="empty" style="padding:40px 16px"><div class="empty-ic">${icon('file', 22)}</div><h4>미리보기를 지원하지 않는 형식이에요</h4><p>${esc(f.type || '알 수 없는 형식')} — 다운로드해서 열어 주세요.</p></div>`, extraCls = '';
  if (!blob) previewHTML = `<div class="empty" style="padding:40px 16px"><div class="empty-ic">${icon('file', 22)}</div><h4>파일 데이터를 찾을 수 없어요</h4><p>IndexedDB에 저장된 파일이 없어요.</p></div>`;
  else if (k === 'image') previewHTML = `<img src="${url}" alt="${esc(f.name)}">`;
  else if (k === 'pdf') previewHTML = `<iframe src="${url}#toolbar=1&view=FitH" title="${esc(f.name)}"></iframe>`;
  else if (k === 'text') {
    try { const txt = await blob.text(); previewHTML = `<pre>${esc(txt.slice(0, 30000))}${txt.length > 30000 ? '\n\n… (앞부분 30,000자만 표시)' : ''}</pre>`; }
    catch (e) { previewHTML = `<div class="empty"><p>텍스트를 읽지 못했어요.</p></div>`; }
  }
  const m = openModal({
    title: f.name, size: 'lg',
    body: `<div class="col gap-12">
      <div class="preview-box">${previewHTML}</div>
      <div class="row wrap" style="gap:6px"><span class="tag blue">${kindLabel(k)}</span><span class="tag">${fmtBytes(f.size)}</span><span class="tag">${fmtMD((f.createdAt || '').slice(0, 10))}</span>${f.favorite ? '<span class="tag orange">★ 즐겨찾기</span>' : ''}</div>
      <div class="form-grid">
        <div class="field full"><label>파일 이름</label><input class="input" data-f-name value="${esc(f.name)}"></div>
        <div class="field"><label>폴더</label><select class="select" data-f-folder><option value="">없음</option>${folders.map(x => `<option value="${x.id}" ${f.folderId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div class="field"><label>태그 (쉼표로 구분)</label><input class="input" data-f-tags value="${esc((f.tags || []).join(', '))}"></div>
        <div class="field"><label>연결된 노트</label><select class="select" data-f-note><option value="">없음</option>${notes.map(n => `<option value="${n.id}" ${f.linkedNoteId === n.id ? 'selected' : ''}>${esc(n.title || '제목 없음')}</option>`).join('')}</select></div>
        <div class="field"><label>연결된 프로젝트</label><select class="select" data-f-proj><option value="">없음</option>${projects.map(p => `<option value="${p.id}" ${f.linkedProjectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        <div class="field full"><label>설명</label><textarea class="textarea" data-f-desc style="min-height:60px" placeholder="이 파일에 대한 메모">${esc(f.description || '')}</textarea></div>
      </div>
      <div class="row between wrap" style="gap:8px">
        <div class="row"><button class="btn btn-soft btn-sm" data-f-fav>${icon('star', 14)} ${f.favorite ? '즐겨찾기 해제' : '즐겨찾기'}</button><button class="btn btn-soft btn-sm" data-f-download ${url ? '' : 'disabled'}>${icon('download', 14)} 다운로드</button><button class="btn btn-danger btn-sm" data-f-delete>${icon('trash', 14)} 휴지통으로</button></div>
        <div class="row"><button class="btn btn-ghost" data-f-cancel>닫기</button><button class="btn btn-primary" data-f-save>${icon('check', 15)} 저장</button></div>
      </div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      let fav = !!f.favorite;
      q('[data-f-cancel]').onclick = () => { if (url) URL.revokeObjectURL(url); close(); };
      el.querySelectorAll('[data-modal-close]').forEach(b => b.addEventListener('click', () => { if (url) URL.revokeObjectURL(url); }));
      q('[data-f-fav]').onclick = () => { fav = !fav; f.favorite = fav; q('[data-f-fav]').innerHTML = `${icon('star', 14)} ${fav ? '즐겨찾기 해제' : '즐겨찾기'}`; };
      const dl = q('[data-f-download]');
      if (dl) dl.onclick = () => { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 200); toast('다운로드를 시작했어요', 'success'); };
      q('[data-f-save]').onclick = () => {
        const name = q('[data-f-name]').value.trim(); if (!name) return toast('파일 이름을 입력해 주세요', 'warning');
        Object.assign(f, { name, favorite: fav, folderId: q('[data-f-folder]').value || null, tags: q('[data-f-tags]').value.split(',').map(s => s.trim()).filter(Boolean), linkedNoteId: q('[data-f-note]').value || null, linkedProjectId: q('[data-f-proj]').value || null, description: q('[data-f-desc]').value.trim() });
        store.mutate(() => {}, 'file', `파일 정보 수정: ${name}`, 'library'); toast('파일 정보를 저장했어요', 'success'); if (url) URL.revokeObjectURL(url); close(); ctx.refresh();
      };
      q('[data-f-delete]').onclick = async () => {
        const ok = await confirmDialog('파일을 휴지통으로 보낼까요?', `"${esc(f.name)}"을(를) 휴지통으로 보내요. 라이브러리 휴지통에서 복원할 수 있어요.`, { okText: '휴지통으로', danger: true });
        if (ok) { store.softDelete('files', f.id, f.name); store.log('library', `파일 휴지통 이동: ${f.name}`); store.commit('file'); toast('휴지통으로 보냈어요', 'success'); if (url) URL.revokeObjectURL(url); close(); ctx.refresh(); }
      };
    }
  });
}
