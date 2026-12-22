// LIFE OS · Goodnotes-style Canvas (HTML5 canvas, pen/highlighter/eraser, paper templates, undo/redo, multi-page notebooks in IndexedDB, PNG export)
import { store } from '../store.js';
import { esc, icon, toast, uid, relTimeLabel, openModal, confirmDialog } from '../util.js';
import { idbPut, idbGet, idbDel } from '../idb.js';

export const meta = { id: 'canvas', title: '필기 노트', short: '필기', icon: 'pen', group: '지식', wide: true };

const W = 900, H = 1273;
const COLORS = ['#111827', '#2563EB', '#10B981', '#F97316', '#EC4899', '#8B5CF6', '#EF4444', '#64748B', '#FFFFFF'];
const cache = new Map();
let selectedNotebookId = null;
let activeTool = 'pen';
let activeColor = '#111827';
let activeSize = 4;
let drawing = null;
let erasing = false;
let strokeBase = null;
let undoStack = [], redoStack = [];
let saveTimer = null;
let rafPending = false;

export function render(root, ctx) {
  const idx = store.data.notebooks || (store.data.notebooks = []);
  if (selectedNotebookId && !idx.find(n => n.id === selectedNotebookId)) selectedNotebookId = null;
  if (!selectedNotebookId && idx.length) selectedNotebookId = idx.slice().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0].id;
  const nbMeta = selectedNotebookId ? idx.find(n => n.id === selectedNotebookId) : null;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('pen', 24)} 필기 노트</h1><div class="page-sub">굿노트 스타일 캔버스 — 펜 · 형광펜 · 지우개 · 줄노트/모눈/도트 · 여러 페이지 · IndexedDB 저장 · PNG 내보내기</div></div>
      <div class="page-actions"><button class="btn btn-soft btn-sm" data-nb-new>${icon('plus', 15)} 새 노트북</button></div>
    </div>
    <div class="canvas-layout">
      <aside class="canvas-side">
        <div class="field-label" style="padding:4px 8px 6px">내 노트북 (${idx.length})</div>
        ${idx.length ? idx.map(n => `<div class="nb-item ${n.id === selectedNotebookId ? 'active' : ''}" data-nb-open="${n.id}"><span>${icon('book', 14)}</span><span class="nb-name">${esc(n.name)}</span><span class="tiny muted">${n.pageCount || 1}p</span><button class="icon-btn" data-nb-edit="${n.id}" title="이름 변경" style="width:22px;height:22px">${icon('edit', 12)}</button></div>`).join('') : '<div class="small muted" style="padding:6px 8px">노트북이 없어요</div>'}
        <hr class="divider">
        <div class="small muted" style="padding:0 8px">필기는 브라우저의 IndexedDB에 저장돼 새로고침해도 그대로 남아요. 태블릿·아이패드에서 Apple Pencil로도 쓸 수 있어요.</div>
      </aside>
      <section class="canvas-main" data-canvas-main>
        ${nbMeta ? `<div class="canvas-toolbar">
            <button class="canvas-tool ${activeTool === 'pen' ? 'active' : ''}" data-ctool="pen" title="펜">${icon('pen', 17)}</button>
            <button class="canvas-tool ${activeTool === 'highlighter' ? 'active' : ''}" data-ctool="highlighter" title="형광펜">${icon('highlighter', 17)}</button>
            <button class="canvas-tool ${activeTool === 'eraser' ? 'active' : ''}" data-ctool="eraser" title="지우개">${icon('eraser', 17)}</button>
            <span style="width:1px;height:24px;background:var(--border);margin:0 4px"></span>
            <div class="canvas-colors">${COLORS.map(c => `<button class="c-color ${activeColor === c ? 'active' : ''}" data-ccolor="${c}" style="background:${c}" title="${c}"></button>`).join('')}<input type="color" data-ccolor-pick value="${activeColor}" title="직접 고르기" style="width:28px;height:28px"></div>
            <span style="width:1px;height:24px;background:var(--border);margin:0 4px"></span>
            <label class="row small muted" style="gap:5px">굵기 <input type="range" min="1" max="28" value="${activeSize}" data-csize style="width:70px"><b data-csize-val style="width:20px">${activeSize}</b></label>
            <span style="width:1px;height:24px;background:var(--border);margin:0 4px"></span>
            <select class="select input-sm" data-cpaper style="width:auto"><option value="lined">줄노트</option><option value="grid">모눈</option><option value="dot">도트</option><option value="blank">무지</option></select>
            <div class="grow"></div>
            <button class="icon-btn bordered" data-cundo title="되돌리기">${icon('undo', 16)}</button>
            <button class="icon-btn bordered" data-credo title="다시하기">${icon('redo', 16)}</button>
            <button class="icon-btn bordered" data-cclear title="현재 페이지 비우기">${icon('trash', 16)}</button>
            <button class="btn btn-primary btn-sm" data-cexport>${icon('download', 14)} PNG</button>
          </div>
          <div class="canvas-stage" data-cstage></div>
          <div class="canvas-pager">
            <button class="btn btn-soft btn-sm" data-cprev>${icon('chevronLeft', 14)} 이전</button>
            <span data-cpager>1 / 1</span>
            <button class="btn btn-soft btn-sm" data-cnext>다음 ${icon('chevronRight', 14)}</button>
            <button class="btn btn-soft btn-sm" data-caddpage>${icon('plus', 14)} 페이지 추가</button>
            <button class="btn btn-ghost btn-sm" data-cdelpage>${icon('trash', 14)} 페이지 삭제</button>
          </div>` : `<div class="empty" style="min-height:420px"><div class="empty-ic">${icon('pen', 24)}</div><h4>아직 필기 노트북이 없어요</h4><p>새 노트북을 만들고 펜·형광펜·지우개로 자유롭게 필기해 보세요. 모든 필기는 IndexedDB에 저장돼요.</p><div class="row"><button class="btn btn-primary btn-sm" data-nb-new>${icon('plus', 14)} 첫 노트북 만들기</button></div></div>`}
      </section>
    </div>`;

  bind(root, ctx);
  if (nbMeta) {
    if (cache.has(nbMeta.id)) mountCanvas(root, ctx, cache.get(nbMeta.id));
    else {
      const stage = root.querySelector('[data-cstage]'); if (stage) stage.innerHTML = `<div class="empty"><p>노트북을 불러오는 중…</p></div>`;
      (async () => {
        try {
          let nb = await idbGet('drawings', nbMeta.id);
          if (!nb) nb = { id: nbMeta.id, name: nbMeta.name, paper: 'lined', pages: [{ strokes: [] }], pageIndex: 0, createdAt: nbMeta.createdAt, updatedAt: nbMeta.updatedAt };
          if (!nb.pages || !nb.pages.length) nb.pages = [{ strokes: [] }];
          cache.set(nb.id, nb);
          if (selectedNotebookId === nb.id && document.body.contains(root) && root.querySelector('[data-cstage]')) mountCanvas(root, ctx, nb);
        } catch (e) { toast('노트북을 불러오지 못했어요: ' + e.message, 'danger'); }
      })();
    }
  }
}

function mountCanvas(root, ctx, nb) {
  const stage = root.querySelector('[data-cstage]'); if (!stage) return;
  undoStack = []; redoStack = []; drawing = null;
  nb.pageIndex = Math.max(0, Math.min(nb.pages.length - 1, nb.pageIndex || 0));
  stage.innerHTML = `<div class="canvas-paper"><canvas data-canvas width="${W}" height="${H}"></canvas></div>`;
  const canvas = stage.querySelector('canvas');
  const paperSel = root.querySelector('[data-cpaper]'); if (paperSel) paperSel.value = nb.paper || 'lined';
  updatePager(root, nb);
  paint(canvas, nb);

  const coords = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const scheduleDraw = () => { if (rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; paint(canvas, nb); }); };
  const page = () => nb.pages[nb.pageIndex];

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const p = coords(e);
    strokeBase = page().strokes;
    if (activeTool === 'eraser') { erasing = true; eraseAt(nb, p.x, p.y); scheduleDraw(); return; }
    drawing = { tool: activeTool, color: activeColor, size: activeTool === 'highlighter' ? Math.max(6, activeSize * 4) : activeSize, points: [p] };
    scheduleDraw();
  });
  canvas.addEventListener('pointermove', e => {
    if (!drawing && !erasing) return;
    e.preventDefault();
    const p = coords(e);
    if (erasing) { eraseAt(nb, p.x, p.y); scheduleDraw(); return; }
    const pts = drawing.points; const last = pts[pts.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 1.2) return;
    pts.push(p); scheduleDraw();
  });
  const finish = e => {
    if (drawing) {
      undoStack.push(strokeBase); if (undoStack.length > 40) undoStack.shift(); redoStack = [];
      page().strokes = [...strokeBase, drawing]; drawing = null; scheduleSave(nb); scheduleDraw();
    } else if (erasing) {
      erasing = false; undoStack.push(strokeBase); if (undoStack.length > 40) undoStack.shift(); redoStack = [];
      scheduleSave(nb); scheduleDraw();
    }
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('pointerleave', e => { if (drawing && e.buttons === 0) finish(e); });
}

function eraseAt(nb, x, y) {
  const page = nb.pages[nb.pageIndex]; const r = activeSize * 2.5 + 12;
  const filtered = page.strokes.filter(s => !s.points.some(p => Math.hypot(p.x - x, p.y - y) <= r));
  if (filtered.length !== page.strokes.length) page.strokes = filtered;
}

function paint(canvas, nb) {
  const c = canvas.getContext('2d'); const W2 = canvas.width, H2 = canvas.height;
  c.clearRect(0, 0, W2, H2); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W2, H2);
  drawPaper(c, W2, H2, nb.paper || 'lined');
  const page = nb.pages[nb.pageIndex]; if (!page) return;
  page.strokes.forEach(s => drawStroke(c, s));
  if (drawing) drawStroke(c, drawing);
}
export function drawPaper(c, w, h, paper) {
  c.save();
  if (paper === 'lined') {
    c.strokeStyle = '#DDE5EE'; c.lineWidth = 1.5;
    for (let y = 96; y < h; y += 48) { c.beginPath(); c.moveTo(24, y); c.lineTo(w - 24, y); c.stroke(); }
    c.strokeStyle = '#F3C4C4'; c.beginPath(); c.moveTo(76, 24); c.lineTo(76, h - 24); c.stroke();
  } else if (paper === 'grid') {
    c.strokeStyle = '#E2E8F0'; c.lineWidth = 1.2;
    for (let x = 40; x < w; x += 40) { c.beginPath(); c.moveTo(x, 24); c.lineTo(x, h - 24); c.stroke(); }
    for (let y = 40; y < h; y += 40) { c.beginPath(); c.moveTo(24, y); c.lineTo(w - 24, y); c.stroke(); }
  } else if (paper === 'dot') {
    c.fillStyle = '#C3CEDC';
    for (let x = 40; x < w; x += 40) for (let y = 40; y < h; y += 40) { c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill(); }
  }
  c.restore();
}
export function drawStroke(c, s) {
  if (!s.points || !s.points.length) return;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = s.color || '#111827'; c.fillStyle = s.color || '#111827';
  if (s.tool === 'highlighter') { c.globalAlpha = 0.32; c.globalCompositeOperation = 'multiply'; c.lineWidth = s.size; }
  else c.lineWidth = s.size || 4;
  const pts = s.points;
  if (pts.length === 1) { c.beginPath(); c.arc(pts[0].x, pts[0].y, Math.max(1, c.lineWidth / 2), 0, Math.PI * 2); c.fill(); c.restore(); return; }
  c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) { const midX = (pts[i].x + pts[i + 1].x) / 2, midY = (pts[i].y + pts[i + 1].y) / 2; c.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY); }
  const last = pts[pts.length - 1]; c.lineTo(last.x, last.y); c.stroke(); c.restore();
}

function updatePager(root, nb) {
  const p = root.querySelector('[data-cpager]'); if (p) p.textContent = `${nb.pageIndex + 1} / ${nb.pages.length}`;
  const prev = root.querySelector('[data-cprev]'); if (prev) prev.disabled = nb.pageIndex <= 0;
  const next = root.querySelector('[data-cnext]'); if (next) next.disabled = nb.pageIndex >= nb.pages.length - 1;
  const delp = root.querySelector('[data-cdelpage]'); if (delp) delp.disabled = nb.pages.length <= 1;
}
function scheduleSave(nb) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    nb.updatedAt = new Date().toISOString();
    try { await idbPut('drawings', nb.id, JSON.parse(JSON.stringify(nb))); } catch (e) { toast('필기 저장에 실패했어요: ' + e.message, 'danger'); }
    const meta = (store.data.notebooks || []).find(n => n.id === nb.id);
    if (meta) { meta.pageCount = nb.pages.length; meta.updatedAt = nb.updatedAt; meta.name = nb.name; }
    store.commit('no-render:canvas');
  }, 350);
}

function bind(root, ctx) {
  root.onclick = async e => {
    const d = store.data;
    if (e.target.closest('[data-nb-new]')) { newNotebook(ctx); return; }
    const o = e.target.closest('[data-nb-open]'); if (o && !e.target.closest('[data-nb-edit]')) { selectedNotebookId = o.dataset.nbOpen; ctx.refresh(); return; }
    const ed = e.target.closest('[data-nb-edit]'); if (ed) { e.stopPropagation(); renameNotebook(ed.dataset.nbEdit, ctx); return; }
    if (e.target.closest('[data-nb-del]')) { /* handled in rename modal */ }

    const nb = selectedNotebookId ? cache.get(selectedNotebookId) : null; if (!nb) return;
    const stage = root.querySelector('[data-cstage]'); const canvas = root.querySelector('[data-canvas]');
    const tool = e.target.closest('[data-ctool]'); if (tool) { activeTool = tool.dataset.ctool; ctx.refresh(); return; }
    const col = e.target.closest('[data-ccolor]'); if (col) { activeColor = col.dataset.ccolor; activeTool = activeTool === 'eraser' ? 'pen' : activeTool; ctx.refresh(); return; }
    const und = e.target.closest('[data-cundo]');
    if (und) { if (!undoStack.length) return toast('되돌릴 필기가 없어요', 'info'); redoStack.push(nb.pages[nb.pageIndex].strokes); nb.pages[nb.pageIndex].strokes = undoStack.pop(); if (canvas) paint(canvas, nb); scheduleSave(nb); return; }
    const red = e.target.closest('[data-credo]');
    if (red) { if (!redoStack.length) return toast('다시 할 필기가 없어요', 'info'); undoStack.push(nb.pages[nb.pageIndex].strokes); nb.pages[nb.pageIndex].strokes = redoStack.pop(); if (canvas) paint(canvas, nb); scheduleSave(nb); return; }
    if (e.target.closest('[data-cclear]')) {
      const page = nb.pages[nb.pageIndex]; if (!page.strokes.length) return toast('페이지가 이미 비어 있어요', 'info');
      const ok = await confirmDialog('현재 페이지를 비울까요?', '이 페이지의 필기를 모두 지워요. 되돌리기로 복구할 수 있어요.', { okText: '비우기', danger: true });
      if (ok) { undoStack.push(page.strokes); redoStack = []; page.strokes = []; if (canvas) paint(canvas, nb); scheduleSave(nb); toast('페이지를 비웠어요', 'success'); }
      return;
    }
    if (e.target.closest('[data-cexport]')) { exportPNG(nb); return; }
    if (e.target.closest('[data-cprev]')) { if (nb.pageIndex > 0) { nb.pageIndex--; undoStack = []; redoStack = []; cache.set(nb.id, nb); mountCanvas(root, ctx, nb); scheduleSave(nb); } return; }
    if (e.target.closest('[data-cnext]')) { if (nb.pageIndex < nb.pages.length - 1) { nb.pageIndex++; undoStack = []; redoStack = []; cache.set(nb.id, nb); mountCanvas(root, ctx, nb); scheduleSave(nb); } return; }
    if (e.target.closest('[data-caddpage]')) { nb.pages.push({ strokes: [] }); nb.pageIndex = nb.pages.length - 1; undoStack = []; redoStack = []; mountCanvas(root, ctx, nb); scheduleSave(nb); toast('새 페이지를 추가했어요', 'success'); return; }
    if (e.target.closest('[data-cdelpage]')) {
      if (nb.pages.length <= 1) return toast('마지막 페이지는 삭제할 수 없어요', 'warning');
      const ok = await confirmDialog('이 페이지를 삭제할까요?', `${nb.pageIndex + 1}페이지의 필기를 삭제해요.`, { okText: '삭제', danger: true });
      if (ok) { nb.pages.splice(nb.pageIndex, 1); nb.pageIndex = Math.max(0, nb.pageIndex - 1); undoStack = []; redoStack = []; mountCanvas(root, ctx, nb); scheduleSave(nb); toast('페이지를 삭제했어요', 'success'); }
      return;
    }
  };
  const root2 = root;
  const colorPick = root2.querySelector('[data-ccolor-pick]'); if (colorPick) colorPick.oninput = () => { activeColor = colorPick.value; activeTool = activeTool === 'eraser' ? 'pen' : activeTool; root2.querySelectorAll('.c-color').forEach(x => x.classList.toggle('active', x.dataset.ccolor === activeColor)); };
  const sizeInp = root2.querySelector('[data-csize]');
  if (sizeInp) sizeInp.oninput = () => { activeSize = +sizeInp.value; const v = root2.querySelector('[data-csize-val]'); if (v) v.textContent = activeSize; };
  const paperSel = root2.querySelector('[data-cpaper]');
  if (paperSel) paperSel.onchange = () => { const nb = cache.get(selectedNotebookId); if (!nb) return; nb.paper = paperSel.value; const canvas = root2.querySelector('[data-canvas]'); if (canvas) paint(canvas, nb); scheduleSave(nb); toast('종이 질감을 바꿨어요', 'info'); };
}

function newNotebook(ctx) {
  const d = store.data; const now = new Date().toISOString(); const id = uid('nb_');
  const nb = { id, name: `필기 노트 ${(d.notebooks || []).length + 1}`, paper: 'lined', pages: [{ strokes: [] }], pageIndex: 0, createdAt: now, updatedAt: now };
  cache.set(id, nb);
  (d.notebooks || (d.notebooks = [])).push({ id, name: nb.name, pageCount: 1, createdAt: now, updatedAt: now });
  idbPut('drawings', id, nb).catch(e => toast('저장 실패: ' + e.message, 'danger'));
  store.mutate(() => {}, 'no-render:canvas', `필기 노트북 생성: ${nb.name}`, 'canvas');
  selectedNotebookId = id; ctx.refresh();
}

function renameNotebook(id, ctx) {
  const meta = store.data.notebooks.find(n => n.id === id); if (!meta) return;
  openModal({
    title: '노트북 이름 변경', size: 'sm',
    body: `<div class="col gap-12"><div class="field"><label>노트북 이름</label><input class="input" data-nb-name value="${esc(meta.name)}"></div><div class="row between"><button class="btn btn-danger btn-sm" data-nb-del>${icon('trash', 14)} 노트북 삭제</button><div class="row"><button class="btn btn-ghost" data-nb-cancel>취소</button><button class="btn btn-primary" data-nb-save>${icon('check', 14)} 저장</button></div></div></div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s); q('[data-nb-cancel]').onclick = close;
      q('[data-nb-save]').onclick = async () => {
        const name = q('[data-nb-name]').value.trim(); if (!name) return toast('이름을 입력해 주세요', 'warning');
        meta.name = name; const nb = cache.get(id); if (nb) { nb.name = name; await idbPut('drawings', id, JSON.parse(JSON.stringify(nb))); }
        store.mutate(() => {}, 'no-render:canvas', `노트북 이름 변경: ${name}`, 'canvas'); close(); ctx.refresh(); toast('이름을 바꿨어요', 'success');
      };
      q('[data-nb-del]').onclick = async () => {
        const ok = await confirmDialog('노트북을 삭제할까요?', `"${esc(meta.name)}"의 모든 페이지 필기가 영구 삭제돼요.`, { okText: '영구 삭제', danger: true });
        if (!ok) return;
        try { await idbDel('drawings', id); } catch (err) { /* ignore */ }
        cache.delete(id); store.data.notebooks = store.data.notebooks.filter(n => n.id !== id); selectedNotebookId = null;
        store.mutate(() => {}, 'no-render:canvas', `노트북 삭제: ${meta.name}`, 'canvas'); close(); ctx.refresh(); toast('노트북을 삭제했어요', 'success');
      };
      setTimeout(() => q('[data-nb-name]').select(), 30);
    }
  });
}

function exportPNG(nb) {
  try {
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const c = off.getContext('2d'); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
    drawPaper(c, W, H, nb.paper || 'lined');
    (nb.pages[nb.pageIndex].strokes || []).forEach(s => drawStroke(c, s));
    off.toBlob(blob => {
      if (!blob) return toast('PNG를 만들지 못했어요', 'danger');
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${nb.name || 'life-os-note'}-${nb.pageIndex + 1}p.png`; document.body.appendChild(a); a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 600); toast('PNG로 내보냈어요 📄', 'success');
    }, 'image/png');
  } catch (e) { toast('PNG 내보내기 실패: ' + e.message, 'danger'); }
}
