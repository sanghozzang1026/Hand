// LIFE OS · Notes (Notion-style block editor, folders, tags, favorites, autosave, history/restore, wiki links, links to events/projects/goals, attachments)
import { store } from '../store.js';
import { esc, icon, toast, uid, relTimeLabel, fmtMD, openModal, confirmDialog, debounce } from '../util.js';
import { active } from '../metrics.js';

export const meta = { id: 'notes', title: '노트', icon: 'note', group: '지식', wide: true };

const BLOCK_TYPES = [['p', '본문'], ['h1', '제목 1'], ['h2', '제목 2'], ['check', '체크리스트'], ['bullet', '불릿 목록'], ['code', '코드'], ['quote', '인용'], ['callout', '콜아웃'], ['divider', '구분선']];
const TYPE_SHORT = { p: '¶', h1: 'H1', h2: 'H2', check: '☑', bullet: '•', code: '</>', quote: '❝', callout: '💡', divider: '—' };

let selectedFolder = 'all'; // 'all' | 'fav' | 'pinned' | folderId
let selectedNoteId = null;
let search = '';
let showHistory = false;
let preview = false;
let pendingSnapshotNote = null;

function folderOptions(kind, parentId = null, depth = 0, out = []) {
  store.data.folders.filter(f => f.kind === kind && !f.deletedAt && (f.parentId || null) === parentId).forEach(f => { out.push({ ...f, depth }); folderOptions(kind, f.id, depth + 1, out); });
  return out;
}
function folderPath(folderId) { const f = store.data.folders.find(x => x.id === folderId); return f ? f.name : '폴더 없음'; }
function noteSnippet(n) { return (n.blocks || []).map(b => b.text || '').join(' ').slice(0, 60); }

function notesInView() {
  let list = active(store.data.notes);
  if (selectedFolder === 'fav') list = list.filter(n => n.favorite);
  else if (selectedFolder === 'pinned') list = list.filter(n => n.pinned);
  else if (selectedFolder !== 'all') {
    // include subfolders
    const ids = new Set([selectedFolder]); let changed = true;
    while (changed) { changed = false; store.data.folders.forEach(f => { if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); changed = true; } }); }
    list = list.filter(n => ids.has(n.folderId));
  }
  if (search) { const q = search.toLowerCase(); list = list.filter(n => ((n.title || '') + ' ' + (n.blocks || []).map(b => b.text).join(' ') + ' ' + (n.tags || []).join(' ')).toLowerCase().includes(q)); }
  return list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
}

function pushSnapshot(note, force = false) {
  const snap = { id: uid('sn'), at: new Date().toISOString(), title: note.title, blocks: JSON.parse(JSON.stringify(note.blocks || [])) };
  const last = (note.snapshots || [])[note.snapshots.length - 1];
  const same = last && last.title === snap.title && JSON.stringify(last.blocks) === JSON.stringify(snap.blocks);
  if (same && !force) return false;
  note.snapshots = [...(note.snapshots || []), snap].slice(-20);
  return true;
}

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  if (intent?.openNote) { selectedNoteId = intent.openNote; selectedFolder = 'all'; }
  if (pendingSnapshotNote) { const pn = store.data.notes.find(n => n.id === pendingSnapshotNote); if (pn) pushSnapshot(pn); pendingSnapshotNote = null; }
  if (selectedNoteId && !store.data.notes.find(n => n.id === selectedNoteId && !n.deletedAt)) selectedNoteId = null;
  const list = notesInView();
  if (!selectedNoteId && list.length) selectedNoteId = list[0].id;
  const note = selectedNoteId ? store.data.notes.find(n => n.id === selectedNoteId) : null;
  const folders = folderOptions('note');
  const allNotes = active(store.data.notes);
  const countIn = id => allNotes.filter(n => n.folderId === id).length;
  const d = store.data;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('note', 24)} 노트</h1><div class="page-sub">노션 스타일 블록 에디터 · 자동 저장 · [[위키링크]] · 수정 이력 복원</div></div>
      <div class="page-actions"><button class="btn btn-soft btn-sm" data-n-quick>${icon('plus', 14)} 빠른 메모</button><button class="btn btn-primary btn-sm" data-n-new>${icon('plus', 14)} 새 노트</button></div>
    </div>
    <div class="notes-layout">
      <aside class="folder-pane">
        <button class="folder-item ${selectedFolder === 'all' ? 'active' : ''}" data-folder="all">${icon('note', 15)} 모든 노트 <span class="fi-count">${allNotes.length}</span></button>
        <button class="folder-item ${selectedFolder === 'fav' ? 'active' : ''}" data-folder="fav">${icon('star', 15)} 즐겨찾기 <span class="fi-count">${allNotes.filter(n => n.favorite).length}</span></button>
        <button class="folder-item ${selectedFolder === 'pinned' ? 'active' : ''}" data-folder="pinned">${icon('pin', 15)} 고정됨 <span class="fi-count">${allNotes.filter(n => n.pinned).length}</span></button>
        <hr class="divider">
        <div class="row between" style="padding:0 8px 4px"><span class="field-label">폴더</span><button class="icon-btn" data-n-new-folder title="새 폴더" style="width:26px;height:26px">${icon('plus', 14)}</button></div>
        ${folders.map(f => `<div class="folder-item ${selectedFolder === f.id ? 'active' : ''}" data-folder="${f.id}" style="padding-left:${8 + f.depth * 14}px"><span data-folder-name>${icon('folder', 14)} ${esc(f.name)}</span><span class="fi-count">${countIn(f.id)}</span><button class="icon-btn" data-folder-edit="${f.id}" title="이름 변경" style="width:22px;height:22px;opacity:.6">${icon('edit', 12)}</button></div>`).join('') || '<div class="small muted" style="padding:4px 8px">폴더가 없어요</div>'}
        <div class="small muted" style="padding:8px">노트 ${allNotes.length}개 · 휴지통은 설정 → 휴지통 센터</div>
      </aside>
      <section class="note-list-pane">
        <div class="note-list-head"><input class="input input-sm" data-n-search placeholder="노트 검색" value="${esc(search)}"></div>
        <div class="note-list">${list.length ? list.map(n => `<div class="note-card ${n.id === selectedNoteId ? 'active' : ''}" data-open-note="${n.id}"><b>${n.pinned ? icon('pin', 11) + ' ' : ''}${esc(n.title || '제목 없음')}</b><p>${esc(noteSnippet(n) || '내용 없음')}</p><div class="row wrap" style="gap:4px;margin-top:4px">${n.favorite ? `<span class="tag">${icon('star', 10)}</span>` : ''}${(n.tags || []).slice(0, 2).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}<span class="tiny muted" style="margin-left:auto">${relTimeLabel(n.updatedAt || n.createdAt)}</span></div></div>`).join('') : `<div class="empty" style="padding:24px 12px"><p>노트가 없어요</p><button class="btn btn-soft btn-sm" data-n-new>${icon('plus', 13)} 새 노트</button></div>`}</div>
      </section>
      <section class="note-editor-pane">${note ? renderEditor(note, d, ctx) : `<div class="empty" style="min-height:520px"><div class="empty-ic">${icon('note', 24)}</div><h4>노트를 선택하거나 새로 만들어 보세요</h4><p>노션처럼 블록을 추가하고, [[다른 노트 제목]]으로 연결할 수 있어요.</p><div class="row"><button class="btn btn-primary btn-sm" data-n-new>${icon('plus', 14)} 새 노트</button><button class="btn btn-soft btn-sm" data-n-quick>빠른 메모</button></div></div>`}</section>
    </div>`;

  bind(root, ctx, note);
  // auto-resize textareas
  root.querySelectorAll('textarea.nblock-text').forEach(ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; });
  if (note && intent?.openNote) { const t = root.querySelector('[data-n-title]'); if (t) { t.focus(); } }
}

function renderEditor(note, d, ctx) {
  const folders = folderOptions('note');
  const projects = active(d.projects); const goals = active(d.goals); const events = active(d.events).slice(-30); const files = active(d.files);
  const blocks = note.blocks || [];
  const snapshots = (note.snapshots || []).slice().reverse();
  return `
    <div class="note-editor-top">
      <div class="row between" style="gap:8px">
        <input class="note-title-input" data-n-title value="${esc(note.title || '')}" placeholder="제목 없는 노트">
        <div class="row" style="gap:2px;flex-shrink:0">
          <button class="icon-btn ${note.favorite ? 'active' : ''}" data-n-fav title="즐겨찾기">${icon('star', 17)}</button>
          <button class="icon-btn ${note.pinned ? 'active' : ''}" data-n-pin title="고정">${icon('pin', 17)}</button>
          <button class="icon-btn ${preview ? 'active' : ''}" data-n-preview title="미리보기 (위키링크 클릭)">${icon('eye', 17)}</button>
          <button class="icon-btn ${showHistory ? 'active' : ''}" data-n-history title="수정 이력">${icon('history', 17)}</button>
          <button class="icon-btn" data-n-delete title="삭제">${icon('trash', 17)}</button>
        </div>
      </div>
      <div class="row wrap" style="gap:6px">
        <select class="select input-sm" data-n-folder style="width:auto"><option value="">폴더 없음</option>${folders.map(f => `<option value="${f.id}" ${note.folderId === f.id ? 'selected' : ''}>${'　'.repeat(f.depth)}${esc(f.name)}</option>`).join('')}</select>
        <input class="input input-sm" data-n-tags value="${esc((note.tags || []).join(', '))}" placeholder="태그 (쉼표로 구분)" style="width:190px">
        <span class="tiny muted" data-n-saved style="margin-left:auto">${note.updatedAt ? '저장됨 · ' + relTimeLabel(note.updatedAt) : ''}</span>
      </div>
    </div>
    ${showHistory ? `<div style="padding:10px 16px;border-bottom:1px solid var(--border);background:var(--card-2)"><div class="row between mb-8"><b style="font-size:12.5px">${icon('history', 13)} 수정 이력 (${snapshots.length})</b><button class="btn btn-soft btn-sm" data-n-snap>${icon('plus', 13)} 지금 스냅샷 저장</button></div>${snapshots.length ? snapshots.map(s => `<div class="row between" style="padding:5px 0;border-bottom:1px solid var(--border);gap:8px"><div class="grow" style="min-width:0"><div style="font-size:12.5px;font-weight:600" class="ellipsis">${esc(s.title || '제목 없음')}</div><div class="tiny muted">${new Date(s.at).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · 블록 ${(s.blocks || []).length}개 · ${esc((s.blocks || []).map(b => b.text).join(' ').slice(0, 40))}</div></div><button class="btn btn-soft btn-sm" data-n-restore="${s.id}">복원</button></div>`).join('') : '<div class="small muted">아직 저장된 이력이 없어요. "지금 스냅샷 저장"을 눌러 보세요.</div>'}</div>` : ''}
    <div class="note-blocks" data-n-blocks>
      ${preview ? renderPreview(note) : blocks.map((b, i) => renderBlock(b, i, blocks.length)).join('')}
      ${preview ? '' : `<button class="btn btn-ghost btn-sm mt-8" data-block-add style="align-self:flex-start;margin-left:34px">${icon('plus', 14)} 블록 추가</button>`}
    </div>
    <div class="note-editor-foot">
      <span class="field-label">${icon('link', 12)} 연결</span>
      <select class="select input-sm" data-n-link-proj style="width:auto"><option value="">프로젝트</option>${projects.map(p => `<option value="${p.id}" ${note.linkedProjectId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <select class="select input-sm" data-n-link-goal style="width:auto"><option value="">목표</option>${goals.map(g => `<option value="${g.id}" ${note.linkedGoalId === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</select>
      <select class="select input-sm" data-n-link-event style="width:auto"><option value="">일정</option>${events.map(e => `<option value="${e.id}" ${note.linkedEventId === e.id ? 'selected' : ''}>${esc(e.title)} (${e.start.slice(5, 10)})</option>`).join('')}</select>
      <select class="select input-sm" data-n-attach style="width:auto"><option value="">첨부파일 추가…</option>${files.filter(f => !(note.attachments || []).includes(f.id)).map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select>
      ${(note.attachments || []).map(id => { const f = d.files.find(x => x.id === id); return f ? `<span class="attach-chip">${icon('file', 12)} ${esc(f.name)} <button class="icon-btn" data-n-detach="${id}" style="width:18px;height:18px">${icon('x', 11)}</button></span>` : ''; }).join('')}
      <span class="small muted" style="margin-left:auto">${icon('link', 11)} [[노트 제목]]으로 위키링크 · 미리보기에서 클릭 이동</span>
    </div>`;
}

function renderBlock(b, i, total) {
  const typeOpts = BLOCK_TYPES.map(([v, l]) => `<option value="${v}" ${b.type === v ? 'selected' : ''}>${l}</option>`).join('');
  let content = '';
  if (b.type === 'divider') content = `<div class="ndiv"></div>`;
  else if (b.type === 'check') content = `<button class="ncheck ${b.checked ? 'done' : ''}" data-block-check="${b.id}">${icon('check', 12)}</button><textarea class="nblock-text" data-block-text="${b.id}" rows="1" placeholder="할 일…">${esc(b.text || '')}</textarea>`;
  else if (b.type === 'bullet') content = `<span class="nbullet"></span><textarea class="nblock-text" data-block-text="${b.id}" rows="1" placeholder="목록 항목…">${esc(b.text || '')}</textarea>`;
  else content = `<textarea class="nblock-text" data-block-text="${b.id}" rows="1" placeholder="${b.type === 'h1' ? '제목 1' : b.type === 'h2' ? '제목 2' : b.type === 'code' ? '코드…' : b.type === 'quote' ? '인용…' : b.type === 'callout' ? '💡 콜아웃 내용…' : '내용을 입력하세요…'}">${esc(b.text || '')}</textarea>`;
  return `<div class="nblock ${b.type} ${b.type === 'check' && b.checked ? 'checked' : ''}" data-block="${b.id}">
    ${b.type === 'divider' || b.type === 'check' || b.type === 'bullet' ? '' : `<span class="nblock-type" style="display:grid;place-items:center;pointer-events:none">${TYPE_SHORT[b.type] || '¶'}</span>`}
    <div class="nblock-tools"><button type="button" data-block-up="${b.id}" title="위로" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-block-down="${b.id}" title="아래로" ${i === total - 1 ? 'disabled' : ''}>↓</button><button type="button" data-block-del="${b.id}" title="블록 삭제">✕</button></div>
    ${content}
    <select class="nblock-type" data-block-type="${b.id}" title="블록 종류">${typeOpts}</select>
  </div>`;
}

function inlineWiki(text) {
  return esc(text || '').replace(/\[\[(.+?)\]\]/g, (m, t) => `<button class="wiki-link" data-wiki="${esc(t)}">${esc(t)}</button>`);
}
function renderPreview(note) {
  const blocks = note.blocks || [];
  if (!blocks.length) return '<div class="empty"><p>미리보기할 내용이 없어요</p></div>';
  return `<div class="note-preview" style="padding:6px 4px">${blocks.map(b => {
    if (b.type === 'divider') return '<hr class="divider">';
    if (b.type === 'h1') return `<h1 style="font-size:24px;margin:10px 0 6px">${inlineWiki(b.text)}</h1>`;
    if (b.type === 'h2') return `<h2 style="font-size:18px;margin:12px 0 4px">${inlineWiki(b.text)}</h2>`;
    if (b.type === 'check') return `<div class="row" style="gap:8px;padding:3px 0"><span class="round-check ${b.checked ? 'done' : ''}" style="pointer-events:none">${icon('check', 11)}</span><span class="${b.checked ? 'strike' : ''}">${inlineWiki(b.text)}</span></div>`;
    if (b.type === 'bullet') return `<div class="row" style="gap:8px;padding:2px 0"><span class="muted">•</span><span>${inlineWiki(b.text)}</span></div>`;
    if (b.type === 'code') return `<pre class="ai-code" style="background:var(--card-3);border-radius:9px;padding:10px 12px;font-size:12.5px;overflow:auto"><code>${esc(b.text)}</code></pre>`;
    if (b.type === 'quote') return `<div class="nblock quote"><div class="nblock-text" style="color:var(--text-2);font-style:italic">${inlineWiki(b.text)}</div></div>`;
    if (b.type === 'callout') return `<div class="nblock callout" style="background:var(--blue-soft);border-radius:12px;padding:8px 12px;margin:4px 0">${inlineWiki(b.text)}</div>`;
    return `<p style="padding:4px 0">${inlineWiki(b.text)}</p>`;
  }).join('')}</div>`;
}

function bind(root, ctx, note) {
  root.onclick = async e => {
    const f = e.target.closest('[data-folder]'); if (f && !e.target.closest('[data-folder-edit]')) { selectedFolder = f.dataset.folder; selectedNoteId = null; ctx.refresh(); return; }
    if (e.target.closest('[data-n-new-folder]')) { openFolderModal(null, ctx); return; }
    const fe = e.target.closest('[data-folder-edit]'); if (fe) { e.stopPropagation(); openFolderModal(fe.dataset.folderEdit, ctx); return; }
    if (e.target.closest('[data-n-new]')) { createNote(null, null, ctx); return; }
    if (e.target.closest('[data-n-quick]')) { createNote(null, 'quick', ctx); return; }
    const on = e.target.closest('[data-open-note]'); if (on) { if (note && note.id !== on.dataset.openNote) { pushSnapshot(note); store.commit('no-render:notes'); } selectedNoteId = on.dataset.openNote; preview = false; ctx.refresh(); return; }
    if (!note) return;
    if (e.target.closest('[data-n-fav]')) { note.favorite = !note.favorite; note.updatedAt = new Date().toISOString(); store.mutate(() => {}, 'note', `노트 즐겨찾기 ${note.favorite ? '추가' : '해제'}: ${note.title}`, 'notes'); return; }
    if (e.target.closest('[data-n-pin]')) { note.pinned = !note.pinned; note.updatedAt = new Date().toISOString(); store.mutate(() => {}, 'note', `노트 고정 ${note.pinned ? '설정' : '해제'}: ${note.title}`, 'notes'); return; }
    if (e.target.closest('[data-n-preview]')) { preview = !preview; ctx.refresh(); return; }
    if (e.target.closest('[data-n-history]')) { showHistory = !showHistory; ctx.refresh(); return; }
    if (e.target.closest('[data-n-snap]')) { pushSnapshot(note, true); note.updatedAt = new Date().toISOString(); store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); toast('현재 내용을 스냅샷으로 저장했어요', 'success'); return; }
    const rs = e.target.closest('[data-n-restore]');
    if (rs) {
      const snap = (note.snapshots || []).find(s => s.id === rs.dataset.nRestore); if (!snap) return;
      const ok = await confirmDialog('이 스냅샷으로 복원할까요?', `현재 내용은 먼저 새 스냅샷으로 저장한 뒤 "${esc(snap.title || '제목 없음')}" 시점으로 되돌려요.`, { okText: '복원' });
      if (!ok) return;
      pushSnapshot(note, true); note.title = snap.title; note.blocks = JSON.parse(JSON.stringify(snap.blocks)); note.updatedAt = new Date().toISOString();
      store.mutate(() => {}, 'note', `노트 이력 복원: ${note.title}`, 'notes'); toast('스냅샷으로 복원했어요', 'success'); ctx.refresh(); return;
    }
    if (e.target.closest('[data-n-delete]')) {
      const ok = await confirmDialog('노트를 삭제할까요?', `"${esc(note.title || '제목 없음')}"을(를) 휴지통으로 보내요. 설정의 휴지통 센터에서 복원할 수 있어요.`, { okText: '삭제', danger: true });
      if (ok) { store.softDelete('notes', note.id, note.title); store.data.notes.forEach(n => { if (n.id === note.id) n.deletedLabel = note.title; }); store.commit('note'); toast('노트를 휴지통으로 보냈어요', 'success'); selectedNoteId = null; ctx.refresh(); }
      return;
    }
    // blocks
    if (e.target.closest('[data-block-add]')) { ensureNote(note); note.blocks.push({ id: uid('bl'), type: 'p', text: '', checked: false }); store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); const tas = root.querySelectorAll('textarea.nblock-text'); if (tas.length) tas[tas.length - 1].focus(); return; }
    const up = e.target.closest('[data-block-up]'); if (up) { const i = note.blocks.findIndex(b => b.id === up.dataset.blockUp); if (i > 0) { [note.blocks[i - 1], note.blocks[i]] = [note.blocks[i], note.blocks[i - 1]]; store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); } return; }
    const dn = e.target.closest('[data-block-down]'); if (dn) { const i = note.blocks.findIndex(b => b.id === dn.dataset.blockDown); if (i >= 0 && i < note.blocks.length - 1) { [note.blocks[i + 1], note.blocks[i]] = [note.blocks[i], note.blocks[i + 1]]; store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); } return; }
    const dl = e.target.closest('[data-block-del]'); if (dl) { note.blocks = note.blocks.filter(b => b.id !== dl.dataset.blockDel); store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); return; }
    const ck = e.target.closest('[data-block-check]'); if (ck) { const b = note.blocks.find(x => x.id === ck.dataset.blockCheck); if (b) { b.checked = !b.checked; store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); } return; }
    const wk = e.target.closest('[data-wiki]');
    if (wk) {
      const target = store.data.notes.find(n => !n.deletedAt && n.title === wk.dataset.wiki);
      if (target) { selectedNoteId = target.id; selectedFolder = 'all'; preview = false; pushSnapshot(note); ctx.refresh(); }
      else {
        const ok = await confirmDialog('연결된 노트가 없어요', `"${esc(wk.dataset.wiki)}"라는 제목의 노트가 없어요. 새 노트로 만들까요?`, { okText: '새로 만들기' });
        if (ok) { createNote(wk.dataset.wiki, null, ctx); }
      }
      return;
    }
    const det = e.target.closest('[data-n-detach]'); if (det) { note.attachments = (note.attachments || []).filter(id => id !== det.dataset.nDetach); store.mutate(() => {}, 'note', null, 'notes'); ctx.refresh(); return; }
  };

  if (!note) return;
  const q = s => root.querySelector(s);
  const save = debounce(() => { note.updatedAt = new Date().toISOString(); store.commit('no-render:notes'); const s = q('[data-n-saved]'); if (s) s.textContent = '저장됨 · 방금 전'; }, 400);
  const titleEl = q('[data-n-title]');
  if (titleEl) {
    titleEl.addEventListener('input', () => { note.title = titleEl.value; save(); });
    titleEl.addEventListener('blur', () => { if (note.title !== (note.snapshots || [])[(note.snapshots || []).length - 1]?.title) { /* snapshot on structural events only */ } });
  }
  const tagsEl = q('[data-n-tags]'); if (tagsEl) tagsEl.addEventListener('change', () => { note.tags = tagsEl.value.split(',').map(s => s.trim()).filter(Boolean); note.updatedAt = new Date().toISOString(); store.mutate(() => {}, 'note', null, 'notes'); });
  const folderEl = q('[data-n-folder]'); if (folderEl) folderEl.onchange = () => { note.folderId = folderEl.value || null; store.mutate(() => {}, 'note', null, 'notes'); ctx.refresh(); };
  const lp = q('[data-n-link-proj]'); if (lp) lp.onchange = () => { note.linkedProjectId = lp.value || null; store.mutate(() => {}, 'note', `노트 연결: 프로젝트`, 'notes'); };
  const lg = q('[data-n-link-goal]'); if (lg) lg.onchange = () => { note.linkedGoalId = lg.value || null; store.mutate(() => {}, 'note', null, 'notes'); };
  const le = q('[data-n-link-event]'); if (le) le.onchange = () => { note.linkedEventId = le.value || null; store.mutate(() => {}, 'note', null, 'notes'); };
  const at = q('[data-n-attach]'); if (at) at.onchange = () => { if (!at.value) return; note.attachments = [...(note.attachments || []), at.value]; store.mutate(() => {}, 'note', null, 'notes'); ctx.refresh(); };

  root.querySelectorAll('textarea.nblock-text').forEach(ta => {
    const b = note.blocks.find(x => x.id === ta.dataset.blockText); if (!b) return;
    ta.addEventListener('input', () => { b.text = ta.value; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; save(); });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && b.type !== 'code') {
        e.preventDefault(); const idx = note.blocks.indexOf(b);
        const nb = { id: uid('bl'), type: b.type === 'check' || b.type === 'bullet' ? b.type : 'p', text: '', checked: false };
        note.blocks.splice(idx + 1, 0, nb); store.mutate(() => {}, 'no-render:notes', null, 'notes');
        const at = idx + 1; ctx.refresh();
        const tas = root.querySelectorAll('textarea.nblock-text'); if (tas[at]) tas[at].focus();
      }
      if (e.key === 'Backspace' && !ta.value && note.blocks.length > 1) {
        e.preventDefault(); const idx = note.blocks.indexOf(b); note.blocks.splice(idx, 1); store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh();
        const tas = root.querySelectorAll('textarea.nblock-text'); if (tas[Math.max(0, idx - 1)]) tas[Math.max(0, idx - 1)].focus();
      }
    });
  });
  root.querySelectorAll('select[data-block-type]').forEach(sel => {
    sel.onchange = () => { const b = note.blocks.find(x => x.id === sel.dataset.blockType); if (!b) return; b.type = sel.value; store.mutate(() => {}, 'no-render:notes', null, 'notes'); ctx.refresh(); };
  });
  const sf = q('[data-n-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-n-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
}

function ensureNote(note) { if (!note.blocks) note.blocks = []; if (!note.snapshots) note.snapshots = []; }

function createNote(title, mode, ctx) {
  const now = new Date().toISOString(); const d = store.data;
  let folderId = null;
  if (mode === 'quick') { let f = d.folders.find(x => x.kind === 'note' && x.name === '빠른 메모' && !x.deletedAt); if (!f) { f = { id: uid('fld_'), name: '빠른 메모', parentId: null, kind: 'note', createdAt: now }; d.folders.push(f); } folderId = f.id; }
  else if (selectedFolder !== 'all' && selectedFolder !== 'fav' && selectedFolder !== 'pinned') folderId = selectedFolder;
  const note = { id: uid('nte_'), title: title || (mode === 'quick' ? '' : '제목 없는 노트'), folderId, tags: mode === 'quick' ? ['빠른 메모'] : [], favorite: false, pinned: false, blocks: [{ id: uid('bl'), type: mode === 'quick' ? 'p' : 'p', text: '', checked: false }], linkedEventId: null, linkedProjectId: null, linkedGoalId: null, attachments: [], snapshots: [], createdAt: now, updatedAt: now };
  d.notes.unshift(note);
  store.mutate(() => {}, 'no-render:notes', `노트 생성: ${note.title || '빠른 메모'}`, 'notes');
  selectedNoteId = note.id; preview = false;
  if (mode === 'quick') { selectedFolder = folderId; }
  ctx.refresh();
  setTimeout(() => { const t = document.querySelector('[data-n-title]'); if (t && !title) { t.focus(); t.select(); } else { const ta = document.querySelector('textarea.nblock-text'); if (ta && !note.blocks[0].text) ta.focus(); } }, 60);
}

function openFolderModal(folderId, ctx) {
  const d = store.data; const existing = folderId ? d.folders.find(f => f.id === folderId) : null; const f = existing || { name: '', parentId: null };
  const parents = folderOptions('note').filter(x => x.id !== folderId);
  openModal({
    title: existing ? '폴더 이름 변경' : '새 폴더', size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>폴더 이름 *</label><input class="input" data-f-name value="${esc(f.name)}" placeholder="예: 지구과학"></div><div class="field"><label>상위 폴더</label><select class="select" data-f-parent><option value="">(최상위)</option>${parents.map(p => `<option value="${p.id}" ${f.parentId === p.id ? 'selected' : ''}>${'　'.repeat(p.depth)}${esc(p.name)}</option>`).join('')}</select></div><div class="row between">${existing ? `<button class="btn btn-danger btn-sm" data-f-del>${icon('trash', 13)} 폴더 삭제</button>` : '<span></span>'}<div class="row"><button class="btn btn-ghost" data-f-cancel>취소</button><button class="btn btn-primary" data-f-save>${icon('check', 14)} 저장</button></div></div></div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-f-cancel]').onclick = close;
      q('[data-f-save]').onclick = () => {
        const name = q('[data-f-name]').value.trim(); if (!name) return toast('폴더 이름을 입력해 주세요', 'warning');
        const parentId = q('[data-f-parent]').value || null;
        if (existing) { existing.name = name; existing.parentId = parentId; store.mutate(() => {}, 'note', `폴더 수정: ${name}`, 'notes'); }
        else { const nf = { id: uid('fld_'), name, parentId, kind: 'note', createdAt: new Date().toISOString() }; d.folders.push(nf); store.mutate(() => {}, 'note', `폴더 추가: ${name}`, 'notes'); selectedFolder = nf.id; }
        close(); ctx.refresh(); toast('폴더를 저장했어요', 'success');
      };
      const del = q('[data-f-del]');
      if (del) del.onclick = async () => {
        const ok = await confirmDialog('폴더를 삭제할까요?', '폴더 안의 노트는 삭제되지 않고 폴더 없음으로 옮겨져요.', { okText: '삭제', danger: true });
        if (!ok) return;
        d.notes.forEach(n => { if (n.folderId === folderId) n.folderId = null; });
        d.folders.forEach(x => { if (x.parentId === folderId) x.parentId = existing.parentId || null; });
        d.folders = d.folders.filter(x => x.id !== folderId);
        store.mutate(() => {}, 'note', `폴더 삭제: ${existing.name}`, 'notes'); selectedFolder = 'all'; close(); ctx.refresh();
      };
      setTimeout(() => q('[data-f-name]').focus(), 30);
    }
  });
}
