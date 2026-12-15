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
  // 기기 접속 QR 모음 (관제실을 거치지 않고 스태프/폰에서도 공유)
  function shareQr(room, modes) {
    const list = modes || [
      { mode: 'cam1', label: 'CAM 1 · 1번 폰' },
      { mode: 'cam2', label: 'CAM 2 · 2번 폰' },
      { mode: 'cam3', label: 'CAM 3 · 3번 폰' },
      { mode: 'cam4', label: 'CAM 4 · 4번 폰' },
      { mode: 'cam5', label: 'CAM 5 · 5번 폰' },
      { mode: 'staff', label: '📢 스태프 · 무전' },
      { mode: 'comm', label: '💬 스태프 연락 전용' },
      { mode: 'tv', label: 'TV · 노트북/디스플레이' }
    ];
    const wrap = document.createElement('div');
    wrap.className = 'qr-grid';
    list.forEach((it) => {
      const url = link(it.mode, room);
      const cell = document.createElement('div');
      cell.className = 'qr-cell';
      const t = document.createElement('div');
      t.className = 'qr-label';
      t.textContent = it.label;
      cell.appendChild(t);
      cell.appendChild(qrNode(url, 190));
      const u = document.createElement('div');
      u.className = 'qr-url';
      u.textContent = url.replace(/^https?:\/\//, '');
      cell.appendChild(u);
      const b = document.createElement('button');
      b.className = 'btn btn-sm';
      b.textContent = '링크 복사';
      b.addEventListener('click', () => {
        copy(url).then((ok) => toast(ok ? '링크를 복사했어요' : '복사 실패 · 길게 눌러 복사해 주세요'));
      });
      cell.appendChild(b);
      wrap.appendChild(cell);
    });
    const m = modal('룸 ' + room + ' · 기기 접속 QR', wrap);
    const hint = document.createElement('p');
    hint.className = 'qr-foot';
    hint.textContent = '같은 와이파이에서 QR을 스캔하면 바로 그 모드로 열립니다.';
    m.querySelector('.eo-modal-body').appendChild(hint);
    return m;
  }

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

  function linkClue(room, id) {
    const params = new URLSearchParams(location.search);
    const broker = params.get('broker');
    let u = baseUrl() + '?mode=clue&id=' + encodeURIComponent(id) + '&room=' + encodeURIComponent(room);
    if (broker) u += '&broker=' + encodeURIComponent(broker);
    return u;
  }

  /* ---------- 기본 단서 문서 ---------- */
  const CLUES = [
    {
      id: 1,
      title: '찢어진 교무실 일지',
      body: '3반 아이들이 사라진 밤, 교무실 일지의 마지막 장은 찢겨 있었다.\n남은 문장은 하나뿐이다.\n\n"자정이 지나면 복도 끝에서 이름을 부르지 마라."'
    },
    {
      id: 2,
      title: '보관함 속 녹음기',
      body: '재생 버튼을 누르자 지지직거리는 잡음 사이로 낮은 목소리가 들린다.\n\n"…열두 번째 사물함은 열리지 않아. 대신 그 옆을 봐."'
    },
    {
      id: 3,
      title: '마지막 경고',
      body: '벽에 붉은 글씨로 급하게 적혀 있다.\n\n"빛이 꺼지면 숨을 멈춰.\n그리고 절대로 뒤를 돌아보지 마."'
    },
    {
      id: 4,
      title: '빛바랜 사진',
      body: '졸업 사진 속 아이들의 얼굴이 전부 지워져 있다.\n맨 뒷줄 한 명만, 아직 웃고 있다.'
    },
    {
      id: 5,
      title: '숫자가 적힌 명패',
      body: '교탁 명패 뒷면에 못으로 꾹꾹 긁어 쓴 숫자가 있다.\n\n4 · 8 · 1 · 6'
    },
    {
      id: 6,
      title: '잠긴 서랍의 쪽지',
      body: '"도어락은 네 자리.\n첫 두 자리는 칠판, 나머지 둘은 사물함 12번."'
    }
  ];

  function clueById(id) {
    return CLUES.find((c) => c.id === Number(id)) || CLUES[0];
  }

  // 관제실에서 수정한 단서(제목/본문)를 반영
  function clueOf(room, id) {
    const def = clueById(id);
    try {
      const raw = localStorage.getItem('eo_clue_' + room + '_' + def.id);
      if (raw) return Object.assign({}, def, JSON.parse(raw));
    } catch (e) { /* 무시 */ }
    return def;
  }

  function saveClue(room, id, patch) {
    try { localStorage.setItem('eo_clue_' + room + '_' + id, JSON.stringify(patch || {})); } catch (e) { /* 무시 */ }
  }

  function normalizeRoom(v) {
    return String(v || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
  }

  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 12); } catch (e) { /* 무시 */ }
  }

  /* ---------- ⛶ 전체화면 (TV·CAM 주소창/탭바 없애기) ---------- */
  // 브라우저는 사용자 제스처 없이 requestFullscreen 을 막는다.
  // 그래서 (1) 진입 시 조용히 한 번 시도(키오스크·웹뷰는 허용됨), (2) 첫 터치/클릭에서 즉시 진입.
  const fs = {
    supported() {
      const el = document.documentElement;
      return !!(el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen);
    },
    isOn() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement || document.webkitCurrentFullScreenElement || document.mozFullScreenElement);
    },
    request(why) {
      let result = 'error';
      try {
        if (this.isOn()) result = 'already';
        else if (!this.supported()) result = 'unsupported';
        else {
          const el = document.documentElement;
          const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen || el.msRequestFullscreen;
          let p;
          try { p = fn.call(el, { navigationUI: 'hide' }); } catch (e) { p = fn.call(el); }
          if (p && typeof p.then === 'function') {
            p.then(() => { global.__EO_FULLSCREEN = { ok: true, why: why || '', at: Date.now() }; })
              .catch((e) => {
                global.__EO_FULLSCREEN = { ok: false, why: why || '', reason: String((e && e.name) || e), at: Date.now() };
              });
          }
          result = 'requested';
        }
      } catch (e) {
        result = 'error';
        global.__EO_FULLSCREEN = { ok: false, why: why || '', reason: String((e && e.name) || e), at: Date.now() };
      }
      global.__EO_FULLSCREEN_ATTEMPT = { why: why || '', result: result, at: Date.now(), on: this.isOn(), supported: this.supported() };
      return result;
    },
    exit() {
      try {
        const fn = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen || document.msExitFullscreen;
        if (fn) { const p = fn.call(document); if (p && p.catch) p.catch(() => {}); }
      } catch (e) { /* 무시 */ }
      return true;
    },
    toggle() { return this.isOn() ? (this.exit(), false) : (this.request('toggle'), true); },
    // 진입 시 조용히 시도 + 화면 아무 곳이나 누를 때마다(전체화면이 아닐 때) 조용히 진입.
    // 버튼·배너·토스트는 띄우지 않는다 (현장에서 티 나지 않게).
    auto(opts) {
      opts = opts || {};
      const self = this;
      // 테스트·키오스크 설정에서 전체화면을 끌 수 있다 (eo.noFullscreen = '1')
      try { if (localStorage.getItem('eo.noFullscreen') === '1') return null; } catch (e) { /* 무시 */ }
      if (opts.immediate !== false) {
        setTimeout(() => { if (!self.isOn()) self.request('mount'); }, opts.delay == null ? 400 : opts.delay);
      }
      if (opts.bind === false) return null;
      const handler = () => {
        if (self.isOn()) return;
        // 조작부를 만지는 중에는 방해하지 않는다 (필요한 화면에서만 조건을 준다)
        if (typeof opts.shouldEnter === 'function') {
          try { if (!opts.shouldEnter()) return; } catch (e) { /* 무시 */ }
        }
        // 🔊 전체화면 전환이 오디오 잠금 해제를 방해하지 않도록, 같은 제스처 안에서 먼저 소리를 깨운다
        try {
          const s = global.EO && global.EO.Sound;
          if (s && s.unlock && (!s.armed || (s.webAudioState && s.webAudioState().state !== 'running'))) s.unlock();
        } catch (e) { /* 무시 */ }
        self.request('gesture');   // 제스처 안에서 동기 호출해야 브라우저가 허용한다
      };
      const evs = ['pointerdown', 'touchstart', 'click', 'keydown'];
      const cleanup = () => evs.forEach((ev) => document.removeEventListener(ev, handler, true));
      evs.forEach((ev) => {
        try { document.addEventListener(ev, handler, { capture: true, passive: true }); }
        catch (e) { document.addEventListener(ev, handler, true); }
      });
      // 전체화면에서 빠져나오면 기록만 남기고, 다시 화면을 누르면 재진입한다
      const onChange = () => {
        const on = self.isOn();
        global.__EO_FULLSCREEN_ON = on;
        // 전체화면에서는 상·하단 UI 를 CSS 로 완전히 숨긴다 (순수 카메라 / 순수 시계)
        try {
          document.documentElement.classList.toggle('eo-fs', on);
          if (document.body) document.body.classList.toggle('eo-fs', on);
        } catch (e) { /* 무시 */ }
        global.__EO_FULLSCREEN_CHANGE = { on: on, at: Date.now() };
        // iOS 는 전체화면 전환에서 오디오 세션을 다시 잠근다 — 돌아오면 조용히 다시 깨운다
        try {
          const s = global.EO && global.EO.Sound;
          if (s && s.armed && s.revive) setTimeout(() => { try { s.revive(); } catch (e) { /* 무시 */ } }, 80);
        } catch (e) { /* 무시 */ }
      };
      ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, onChange));
      global.__EO_FS_AUTO = { at: Date.now(), bound: evs, silent: true };
      return cleanup;
    }
  };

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
  global.EO.shareQr = shareQr;
  global.EO.TimerSync = TimerSync;
  global.EO.baseUrl = baseUrl;
  global.EO.link = link;
  global.EO.linkClue = linkClue;
  global.EO.CLUES = CLUES;
  global.EO.clueOf = clueOf;
  global.EO.saveClue = saveClue;
  global.EO.normalizeRoom = normalizeRoom;
  global.EO.haptic = haptic;
  global.EO.fullscreen = fs;
})(window);
