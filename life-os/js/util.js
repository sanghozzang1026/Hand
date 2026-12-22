// LIFE OS · shared utilities (icons, dates, modal, toast)
export function uid(prefix = 'id') {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pad = n => String(n).padStart(2, '0');

// ---------- date helpers (local time) ----------
export function toDateStr(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function todayStr() { return toDateStr(new Date()); }
export function parseDate(s) {
  if (s instanceof Date) return s;
  if (!s) return new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  const d = new Date(s); return isNaN(d) ? new Date() : d;
}
export function dateStrOf(v) {
  if (!v) return '';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return toDateStr(parseDate(v));
}
export function addDays(dateStr, n) { const d = parseDate(dateStr); d.setDate(d.getDate() + n); return toDateStr(d); }
export function addMonths(dateStr, n) { const d = parseDate(dateStr); d.setDate(1); d.setMonth(d.getMonth() + n); return toDateStr(d); }
export function startOfWeek(dateStr) { // Monday
  const d = parseDate(dateStr); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return toDateStr(d);
}
export function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / 86400000); }
export function monthDays(y, m) { return new Date(y, m + 1, 0).getDate(); } // m 0-based
export const DOW_KR = ['일', '월', '화', '수', '목', '금', '토'];
export const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtMD(dateStr) { const d = parseDate(dateStr); return `${d.getMonth() + 1}월 ${d.getDate()}일`; }
export function fmtMDDOW(dateStr) { const d = parseDate(dateStr); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW_KR[d.getDay()]})`; }
export function fmtDisplayDate(dateStr, fmt) {
  const d = parseDate(dateStr);
  if (fmt === 'YYYY.MM.DD') return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  if (fmt === 'MM/DD/YYYY') return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function timeToMinutes(t) { if (!t) return 0; const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); }
export function minutesToTime(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; }
export function fmtTime12(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number); const ap = h < 12 ? '오전' : '오후'; const hh = h % 12 === 0 ? 12 : h % 12;
  return `${ap} ${hh}:${pad(m)}`;
}
export function relTimeLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso); const diff = Date.now() - d.getTime();
  if (diff < 60000) return '방금 전'; if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}일 전`;
  return fmtMD(toDateStr(d));
}
export function fmtBytes(b) { if (b == null) return '0 B'; if (b < 1024) return b + ' B'; if (b < 1048576) return (b / 1024).toFixed(1) + ' KB'; if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB'; return (b / 1073741824).toFixed(2) + ' GB'; }
export function fmtNum(n) { return Number(n || 0).toLocaleString('ko-KR'); }
export function fmtWon(n) { return '₩' + Number(n || 0).toLocaleString('ko-KR'); }
export function debounce(fn, ms = 250) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export function escapeReg(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
export function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h); }

// deterministic pseudo random for seeded examples
export function seededRand(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647, (s - 1) / 2147483646); }

// ---------- icons (24x24 stroke) ----------
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  checkSquare: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  repeat: '<path d="M17 2.5 21 6.5l-4 4"/><path d="M3 11V9.5a3 3 0 0 1 3-3h15"/><path d="M7 21.5 3 17.5l4-4"/><path d="M21 13v1.5a3 3 0 0 1-3 3H3"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17.5" rx="2.5"/><path d="M9 4V2.8h6V4M9 10h6M9 14h6M9 18h4"/>',
  note: '<path d="M5 3.5h10l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V5a1.5 1.5 0 0 0 1-1.5z"/><path d="M14.5 3.5v4.5H19M8 12h8M8 16h5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  journal: '<path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  wallet: '<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12.5A2 2 0 0 1 20.5 7v10a2 2 0 0 1-2 2H6a2.5 2.5 0 0 1-2.5-2.5z"/><path d="M16 12.5h4.5M15.5 12.5h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6M20 16V6"/>',
  bot: '<rect x="4" y="7" width="16" height="12" rx="3.5"/><path d="M12 3.5V7M8.5 12.5h.01M15.5 12.5h.01M9 16h6"/><circle cx="12" cy="2.6" r="1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.6 2H4.4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5M12 2.5V5"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M17.5 14.2a5.5 5.5 0 0 1 3.7 5.8"/>',
  pin: '<path d="M12 21s7-6.1 7-11.3A7 7 0 0 0 5 9.7C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.7" r="2.4"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.5-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.5 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.5-2-1.5c.1-.4.1-.8.1-1.2z"/>',
  pen: '<path d="M4 20l4.2-1 10.6-10.6a2.2 2.2 0 0 0-3.1-3.1L5.1 15.9z"/><path d="m14 7 3 3"/>',
  calculator: '<rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M8.5 7h7M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18.3h.01M12 18.3h.01M15.5 18.3h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  edit: '<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="m14.5 7.5 3 3"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  link: '<path d="M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1"/><path d="M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1"/>',
  download: '<path d="M12 3.5v12M7.5 11.5 12 16l4.5-4.5M4.5 20.5h15"/>',
  upload: '<path d="M12 16.5v-12M7.5 8.5 12 4l4.5 4.5M4.5 20.5h15"/>',
  chevronLeft: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  chevronRight: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  chevronDown: '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>',
  chevronUp: '<path d="m5.5 14.5 6.5-6.5 6.5 6.5"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M7 4.5v15M17 4.5v15"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4.5v4h4"/>',
  graph: '<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="12" cy="17" r="2.2"/><path d="m8 6.5 7.8.4M7.2 7.8l3.6 7.2M16.8 9l-3.7 6.2"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  list: '<path d="M8.5 6.5h11.5M8.5 12h11.5M8.5 17.5h11.5M4.3 6.5h.01M4.3 12h.01M4.3 17.5h.01"/>',
  kanban: '<rect x="4" y="4" width="4.5" height="14" rx="1.3"/><rect x="9.8" y="4" width="4.5" height="10" rx="1.3"/><rect x="15.6" y="4" width="4.5" height="16" rx="1.3"/>',
  flame: '<path d="M12 21c-3.8 0-6.5-2.7-6.5-6.1 0-2.6 1.5-4.6 3.2-6.2.4 1.4 1.1 2.3 2 2.8C10.4 8 11.6 5.2 13.6 3c.3 2.7 1.6 4.5 3 6.2 1.3 1.6 2.1 3.4 2.1 5.7 0 3.4-2.8 6.1-6.7 6.1z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  sparkles: '<path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  archive: '<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4.5v4h4M12 8v4.5l3 1.8"/>',
  map: '<path d="m9 4 6 2.2L20 4v14l-5 2.2L9 18l-5 2.2V6z"/><path d="M9 4v14M15 6.2V20"/>',
  inbox: '<path d="M4 13.5 6.5 5h11L20 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z"/><path d="M4 13.5h4.5l1.2 2h4.6l1.2-2H20"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.7-3.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.7 3.5L20 15M20 20v-5h-5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 4.5-4.5 4 4 3-3L20 18"/>',
  file: '<path d="M6 3h8l4 4.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v4.5h4"/>',
  drag: '<circle cx="9" cy="6" r="1.2" fill="currentColor"/><circle cx="15" cy="6" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="18" r="1.2" fill="currentColor"/><circle cx="15" cy="18" r="1.2" fill="currentColor"/>',
  command: '<path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  eraser: '<path d="m7 20 10.5-10.5a2.1 2.1 0 0 0 0-3l-1.5-1.5a2.1 2.1 0 0 0-3 0L3.5 15.5a2 2 0 0 0 0 3L6 21h9"/><path d="M9.5 10.5 15 16"/>',
  highlighter: '<path d="m9 15-4 4h6l3-3"/><path d="M11 16 19.5 7.5a2.1 2.1 0 0 0-3-3L8 13z"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  chevronExpand: '<path d="m7 9 5-5 5 5M7 15l5 5 5-5"/>'
};
export function icon(name, size = 18, cls = '') {
  const p = ICONS[name] || ICONS.circle;
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// ---------- toast ----------
export function toast(msg, type = 'info', ms = 2800) {
  let wrap = document.getElementById('toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; document.body.appendChild(wrap); }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${esc(msg)}</span>`;
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 250); }, ms);
}

// ---------- modal ----------
let modalStack = [];
export function openModal({ title = '', body = '', size = 'md', footer = '', onMount = null, onClose = null, cls = '' }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal modal-${size} ${cls}" role="dialog" aria-modal="true">
    <div class="modal-head"><h3 class="modal-title">${esc(title)}</h3><button class="icon-btn modal-close" data-modal-close aria-label="닫기">${icon('x', 18)}</button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
  </div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('modal-open');
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    overlay.remove(); modalStack = modalStack.filter(o => o !== overlay);
    if (!modalStack.length) document.body.classList.remove('modal-open');
    if (onClose) { try { onClose(); } catch (e) { console.error(e); } }
  };
  overlay.addEventListener('mousedown', e => { if (e.target === overlay && !overlay.dataset.locked) close(); });
  overlay.querySelectorAll('[data-modal-close]').forEach(b => b.addEventListener('click', close));
  const entry = { overlay, close, el: overlay.querySelector('.modal') };
  modalStack.push(entry);
  if (onMount) onMount(entry.el, close);
  return entry;
}
export function closeTopModal() { const top = modalStack[modalStack.length - 1]; if (top) { top.close(); return true; } return false; }
export function closeAllModals() { modalStack.slice().forEach(m => m.close()); modalStack = []; }

export function confirmDialog(title, message, { okText = '확인', cancelText = '취소', danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    openModal({
      title, size: 'sm',
      body: `<p class="confirm-msg">${message}</p>`,
      footer: `<button class="btn btn-ghost" data-act="cancel">${esc(cancelText)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${esc(okText)}</button>`,
      onMount(el, close) {
        el.querySelector('[data-act="cancel"]').onclick = () => { finish(false); close(); };
        el.querySelector('[data-act="ok"]').onclick = () => { finish(true); close(); };
      },
      onClose() { finish(false); }
    });
  });
}
