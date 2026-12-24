/* ESCAPE OPS — 진입 라우터 */
(function (global) {
  'use strict';

  const MODES = {
    control: { title: '관제실', fn: () => EO.Control },
    cam1: { title: 'CAM 1', fn: () => EO.Cam, cam: 1 },
    cam2: { title: 'CAM 2', fn: () => EO.Cam, cam: 2 },
    cam3: { title: 'CAM 3', fn: () => EO.Cam, cam: 3 },
    cam4: { title: 'CAM 4', fn: () => EO.Cam, cam: 4 },
    cam5: { title: 'CAM 5', fn: () => EO.Cam, cam: 5 },
    tv: { title: 'TV 디스플레이', fn: () => EO.Tv },
    staff: { title: '스태프 무전', fn: () => EO.Staff },
    comm: { title: '스태프 연락 전용', fn: () => EO.Comm },
    clue: { title: '단서 기록', fn: () => EO.Clue },
    drawer: { title: '서랍 폰', fn: () => EO.Drawer }
  };

  const q = new URLSearchParams(location.search);
  const mode = (q.get('mode') || '').toLowerCase();
  const clueId = Math.max(1, parseInt(q.get('id') || '1', 10) || 1);
  const room = EO.normalizeRoom(q.get('room') || EO.store.get('room', 'ROOM-1026')) || 'ROOM-1026';
  EO.store.set('room', room);

  const app = document.getElementById('app');
  const landing = document.getElementById('landing');

  // 관제실 관리자 비밀번호
  const CTL_PIN = '102613';
  const AUTH_KEY = 'eo_ctl_auth_';

  function isCtlAuthed(room) {
    try { return sessionStorage.getItem(AUTH_KEY + room) === '1'; } catch (e) { return false; }
  }

  function setCtlAuthed(room) {
    try { sessionStorage.setItem(AUTH_KEY + room, '1'); } catch (e) { /* 무시 */ }
  }

  /* 얼굴 인증 제거(2026-12-24) — 예전에 저장된 얼굴 잠금 데이터를 정리한다 */
  function clearStaleFaceKeys() {
    try {
      const kill = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('eo_ctl_face') === 0) kill.push(k);
      }
      kill.forEach((k) => localStorage.removeItem(k));
    } catch (e) { /* 무시 */ }
  }

  /* ---------------- 🔒 관제실 잠금 화면 (관리자 비밀번호 6자리) ---------------- */

  function brandHtml(tag) {
    return '<div class="lock-brand"><b>ESCAPE</b><i>OPS</i><em>' + (tag || '관제실') + '</em></div>';
  }

  function lockShell(inner) {
    const card = document.getElementById('lockCard');
    if (!card) return;
    card.classList.remove('shake');
    card.innerHTML = inner;
  }

  function lockStage(stage, room) {
    global.__EO_FACE_STAGE = stage;
    global.__EO_READY = { mode: 'control', room: room, locked: true, stage: stage };
  }

  function mountCtlLock(room) {
    lockStage('pin', room);
    app.innerHTML = '' +
      '<div class="ctl-lock">' +
        '<div class="lock-card" id="lockCard"></div>' +
      '</div>';
    lockPin(room);
  }

  // 1단계 — 비밀번호 6자리
  function lockPin(room) {
    lockStage('pin', room);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '확인'];
    lockShell(brandHtml('관제실') +
      '<h2>관리자 잠금</h2>' +
      '<p class="lock-sub">ROOM ' + room + ' · 비밀번호 6자리</p>' +
      '<input id="ctlPin" class="lock-pin" type="password" inputmode="numeric" pattern="[0-9]*"' +
        ' maxlength="6" autocomplete="off" spellcheck="false" aria-label="관리자 비밀번호" placeholder="••••••">' +
      '<div class="lock-msg" id="lockMsg" role="status" aria-live="polite"></div>' +
      '<div class="lock-pad" id="lockPad">' +
        keys.map((k) => '<button class="lock-key' + (k === '확인' ? ' ok' : '') + '" data-key="' + k + '">' + k + '</button>').join('') +
      '</div>' +
      '<button class="btn btn-blood lock-go" id="ctlPinGo">관제실 열기 →</button>' +
      '<a class="lock-back" href="' + EO.baseUrl() + '">← 처음으로</a>');

    const pin = document.getElementById('ctlPin');
    const msg = document.getElementById('lockMsg');
    const card = document.getElementById('lockCard');

    function fail(text) {
      msg.textContent = text || '비밀번호가 틀렸어요';
      msg.className = 'lock-msg bad';
      pin.value = '';
      card.classList.add('shake');
      setTimeout(() => card.classList.remove('shake'), 600);
      try { pin.focus(); } catch (e) { /* 무시 */ }
      if (navigator.vibrate) { try { navigator.vibrate([40, 60, 40]); } catch (e) { /* 무시 */ } }
    }

    function submit() {
      const v = String(pin.value || '').trim();
      if (!v) { msg.textContent = '비밀번호를 입력해 주세요'; msg.className = 'lock-msg bad'; return; }
      if (v !== CTL_PIN) { fail(); return; }
      msg.textContent = '';
      global.__EO_PIN_OK = { room: room, at: Date.now() };
      clearStaleFaceKeys();
      enterControl(room);
    }

    document.getElementById('ctlPinGo').addEventListener('click', submit);
    document.getElementById('lockPad').addEventListener('click', (e) => {
      const b = e.target.closest('[data-key]');
      if (!b) return;
      const k = b.dataset.key;
      if (k === '⌫') { pin.value = pin.value.slice(0, -1); msg.textContent = ''; msg.className = 'lock-msg'; }
      else if (k === '확인') submit();
      else if (pin.value.length < 6) { pin.value += k; msg.textContent = ''; msg.className = 'lock-msg'; }
      try { pin.focus(); } catch (e) { /* 무시 */ }
    });
    pin.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
    setTimeout(() => { try { pin.focus(); } catch (e) { /* 무시 */ } }, 200);
  }

  function enterControl(room) {
    setCtlAuthed(room);
    app.innerHTML = '';
    EO.Control.mount(app, { room: room });
    global.__EO_READY = { mode: 'control', room: room, locked: false, stage: 'done' };
    global.__EO_FACE_STAGE = 'done';
  }

  if (MODES[mode]) {
    if (landing) landing.hidden = true;
    app.hidden = false;
    document.body.classList.add('mode-' + mode);
    document.title = 'ESCAPE OPS · ' + MODES[mode].title + ' · ' + room;
    if (mode === 'control' && !isCtlAuthed(room)) {
      mountCtlLock(room);
    } else {
      const mod = MODES[mode].fn();
      mod.mount(app, { room, cam: MODES[mode].cam, clue: clueId });
      global.__EO_READY = { mode, room, locked: false, clue: clueId };
    }
  } else {
    initLanding();
    global.__EO_READY = { mode: 'landing', room };
  }

  function initLanding() {
    const input = document.getElementById('roomInput');
    const go = document.getElementById('btnGo');
    input.value = room;

    document.querySelectorAll('[data-go]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = EO.normalizeRoom(input.value) || 'ROOM-1026';
        EO.store.set('room', r);
        location.href = EO.link(b.dataset.go, r);
      });
    });

    go.addEventListener('click', () => {
      const r = EO.normalizeRoom(input.value) || 'ROOM-1026';
      EO.store.set('room', r);
      location.href = EO.link('control', r);
    });

    input.addEventListener('input', () => {
      const up = EO.normalizeRoom(input.value);
      if (input.value !== up) input.value = up;
    });

    document.getElementById('btnRoll').addEventListener('click', () => {
      input.value = 'ROOM-' + String(Math.floor(1000 + Math.random() * 9000));
    });

    // 룸 코드별로 바로 열 수 있는 링크 갱신
    const upd = () => {
      const r = EO.normalizeRoom(input.value) || 'ROOM-1026';
      const prev = document.getElementById('prevRoom');
      if (prev) prev.textContent = r;
      document.querySelectorAll('[data-copy-link]').forEach((b) => {
        b.dataset.link = EO.link(b.dataset.copyLink, r);
        b.title = b.dataset.link;
      });
    };
    input.addEventListener('input', upd);
    upd();

    document.querySelectorAll('[data-copy-link]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = EO.normalizeRoom(input.value) || 'ROOM-1026';
        EO.copy(EO.link(b.dataset.copyLink, r))
          .then((ok) => EO.toast(ok ? '링크를 복사했어요' : '복사 실패'));
      });
    });
  }
})(window);
