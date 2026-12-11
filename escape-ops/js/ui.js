/* ESCAPE OPS — 공용 UI 유틸 */
(function (global) {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // 남은 밀리초 -> "MM:SS"
  function fmt(ms) {
    if (!isFinite(ms)) ms = 0;
    const neg = ms < 0;
    let s = Math.floor(Math.abs(ms) / 1000);
    const m = Math.floor(s / 60);
    s = s % 60;
    return (neg ? '-' : '') + pad(m) + ':' + pad(s);
  }

  // 밀리초 -> "9분 30초"
  function ko(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + '분 ' + (s % 60) + '초';
  }

  const store = {
    get(k, d) {
      try { const v = localStorage.getItem('eo.' + k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('eo.' + k, JSON.stringify(v)); } catch (e) { /* 무시 */ }
    }
  };

  let toastTimer = null;
  function toast(text, opts) {
    opts = opts || {};
    let box = $('#eo-toast');
    if (!box) {
      box = el('<div id="eo-toast" class="eo-toast" role="status" aria-live="polite"></div>');
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.className = 'eo-toast show' + (opts.tone ? ' tone-' + opts.tone : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.className = 'eo-toast'; }, opts.ms || 2200);
  }

  // 문자열 복사 (구형 iOS 대비 execCommand 폴백)
  function copy(text) {
    return new Promise((resolve) => {
      const done = (ok) => resolve(ok);
      if (navigator.clipboard && navigator.clipboard.writeText && location.protocol === 'https:') {
        navigator.clipboard.writeText(text).then(() => done(true), () => fallback());
      } else fallback();
      function fallback() {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          done(ok);
        } catch (e) { done(false); }
      }
    });
  }

  // 모달: content는 HTML 문자열 또는 노드. 닫기 버튼 포함.
  function modal(title, content, opts) {
    opts = opts || {};
    const wrap = el(
      '<div class="eo-modal" role="dialog" aria-modal="true">' +
        '<div class="eo-modal-box">' +
          '<div class="eo-modal-head"><h3></h3><button class="eo-modal-x" aria-label="닫기">✕</button></div>' +
          '<div class="eo-modal-body"></div>' +
        '</div>' +
      '</div>'
    );
    $('h3', wrap).textContent = title;
    const body = $('.eo-modal-body', wrap);
    if (typeof content === 'string') body.innerHTML = content;
    else body.appendChild(content);
    function close() {
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 180);
      if (opts.onClose) opts.onClose();
    }
    $('.eo-modal-x', wrap).addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    wrap.close = close;
    return wrap;
  }

  /* ---------- QR ---------- */
  function qrNode(text, size) {
    size = size || 220;
    const box = document.createElement('div');
    box.className = 'qr-box';
    if (typeof qrcode !== 'function') { box.textContent = text; return box; }
    let qr;
    try {
      qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
    } catch (e) {
      box.textContent = text;
      return box;
    }
    const count = qr.getModuleCount();
    const quiet = 2;
    const total = count + quiet * 2;
    const px = Math.max(2, Math.floor((size * (window.devicePixelRatio || 1)) / total));
    const cv = document.createElement('canvas');
    cv.width = total * px;
    cv.height = total * px;
    cv.style.width = Math.min(size, total * px / (window.devicePixelRatio || 1)) + 'px';
    cv.style.maxWidth = '100%';
    cv.style.height = 'auto';
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * px, (r + quiet) * px, px, px);
      }
    }
    box.appendChild(cv);
    return box;
  }

  /* ---------- 타이머 동기화 ---------- */
  // 관제실이 보내는 {t, run, total, ts} 상태를 로컬 시계로 이어서 계산한다.
  function TimerSync() {
    this.remain = 600000;
    this.total = 600000;
    this.run = false;
    this.localAt = 0;
    this.lastTs = 0;
    this.expired = false;
  }
  TimerSync.prototype.apply = function (m) {
    if (!m) return;
    if (typeof m.total === 'number' && m.total > 0) this.total = m.total;
    if (typeof m.t !== 'number') return;
    // 같은/오래된 상태는 건너뛴다
    if (m.ts && this.lastTs && m.ts < this.lastTs - 500) return;
    this.lastTs = m.ts || 0;
    this.remain = m.t;
    this.run = !!m.run;
    this.localAt = performance.now();
    this.expired = false;
  };
  TimerSync.prototype.value = function () {
    const elapsed = this.run ? performance.now() - this.localAt : 0;
    const v = this.remain - elapsed;
    return v > 0 ? v : 0;
  };

  function baseUrl() {
    // .../escape-ops/ 또는 .../escape-ops/index.html 모두 대응
    let p = location.pathname;
    if (/index\.html?$/i.test(p)) p = p.replace(/index\.html?$/i, '');
    if (!/\/$/.test(p)) p = p.replace(/[^/]*$/, '');
    return location.origin + p;
  }

  function link(mode, room) {
    const params = new URLSearchParams(location.search);
    const broker = params.get('broker');
    let u = baseUrl() + '?mode=' + encodeURIComponent(mode) + '&room=' + encodeURIComponent(room);
    if (broker) u += '&broker=' + encodeURIComponent(broker);
    return u;
  }

  function normalizeRoom(v) {
    return String(v || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
  }

  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) { /* 무시 */ }
  }

  global.EO = global.EO || {};
  global.EO.$ = $;
  global.EO.$$ = $$;
  global.EO.el = el;
  global.EO.fmt = fmt;
  global.EO.ko = ko;
  global.EO.store = store;
  global.EO.toast = toast;
  global.EO.copy = copy;
  global.EO.modal = modal;
  global.EO.qrNode = qrNode;
  global.EO.TimerSync = TimerSync;
  global.EO.baseUrl = baseUrl;
  global.EO.link = link;
  global.EO.normalizeRoom = normalizeRoom;
  global.EO.haptic = haptic;
})(window);
