/* ESCAPE OPS — 진입 라우터 */
(function (global) {
  'use strict';

  const MODES = {
    control: { title: '관제실', fn: () => EO.Control },
    cam1: { title: 'CAM 1', fn: () => EO.Cam, cam: 1 },
    cam2: { title: 'CAM 2', fn: () => EO.Cam, cam: 2 },
    cam3: { title: 'CAM 3', fn: () => EO.Cam, cam: 3 },
    tv: { title: 'TV 디스플레이', fn: () => EO.Tv },
    staff: { title: '스태프 무전', fn: () => EO.Staff }
  };

  const q = new URLSearchParams(location.search);
  const mode = (q.get('mode') || '').toLowerCase();
  const room = EO.normalizeRoom(q.get('room') || EO.store.get('room', 'ROOM-1026')) || 'ROOM-1026';
  EO.store.set('room', room);

  const app = document.getElementById('app');
  const landing = document.getElementById('landing');

  if (MODES[mode]) {
    if (landing) landing.hidden = true;
    app.hidden = false;
    document.body.classList.add('mode-' + mode);
    document.title = 'ESCAPE OPS · ' + MODES[mode].title + ' · ' + room;
    const mod = MODES[mode].fn();
    mod.mount(app, { room, cam: MODES[mode].cam });
    global.__EO_READY = { mode, room };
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
