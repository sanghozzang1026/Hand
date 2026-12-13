/* ESCAPE OPS — 📵 서랍 폰 (무음 진동 문자) */
(function (global) {
  'use strict';

  const st = {
    room: '',
    armed: false,
    text: '',
    shaking: false
  };

  let root = null;
  let bus = null;

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room || 'ROOM-1026';
    st.armed = false;
    st.text = '';
    root.innerHTML = template();
    document.body.classList.add('drawer-body');
    wire();
    startBus();
    EO.Wake.auto();
  }

  function template() {
    return '' +
      '<div class="drawer" id="drawerRoot">' +
        '<button class="drawer-arm" id="drawerArm" type="button">' +
          '📵 서랍 암전 대기 시작' +
          '<em>터치 후 폰을 서랍에 넣으세요</em>' +
        '</button>' +
        '<div class="drawer-ghost" id="drawerGhost" hidden>' +
          '<div class="ghost-card">' +
            '<div class="ghost-head">💬 메시지 · 방금 전 · 발신자 불명</div>' +
            '<div class="ghost-text" id="ghostText"></div>' +
          '</div>' +
        '</div>' +
        '<div class="drawer-hint" id="drawerHint">화면이 꺼지지 않게 유지합니다</div>' +
      '</div>';
  }

  function wire() {
    const arm = EO.$('#drawerArm');
    arm.addEventListener('click', async () => {
      st.armed = true;
      arm.hidden = true;
      const hint = EO.$('#drawerHint');
      if (hint) hint.classList.add('hide');
      try { if (navigator.vibrate) navigator.vibrate(50); } catch (e) { /* 무시 */ }
      if (EO.Wake) EO.Wake.request();
      EO.Sound.arm();
      global.__EO_DRAWER_ARMED = true;
    });
    // 암전 상태에서 탭해도 유지 (실수로 밝아지지 않게)
    document.addEventListener('pointerdown', () => {
      if (EO.Wake) EO.Wake.request();
    }, { passive: true });
  }

  function startBus() {
    if (!EO.Bus) return;
    bus = EO.Bus;
    bus.payload = { label: '서랍 폰' };
    bus.on('s', onState);
    bus.start({ room: st.room, role: 'drawer', prefix: 'drawer' });
  }

  function onState(msg) {
    if (!msg) return;
    if (msg.k === 'health_ping') {
      // 🩺 전 기기 헬스체크 — 서랍 폰도 배터리·오디오를 사실대로 보고한다
      if (EO.Health && bus) {
        EO.Health.report('drawer', { label: '서랍 폰', armed: !!st.armed }).then((rep) => {
          if (bus) bus.pub('s', Object.assign({ k: 'health_pong' }, rep));
        }).catch(() => { /* 무시 */ });
      }
      return;
    }
    if (msg.k === 'fx') {
      if (msg.target && msg.target !== 'drawer' && msg.target !== 'all') return;
      if (msg.kind === 'battery_die') { EO.Visual.batteryDie({ stepMs: msg.stepMs }); return; }
      if (msg.kind === 'battery_die_off') { EO.Visual.batteryDieOff(); return; }
      if (msg.kind === 'ghost') { EO.Visual.ghost(null, msg.ghost || 'noise_ghost', { ms: msg.ms }); return; }
      if (msg.kind === 'ghost_off') { EO.Visual.ghostOff(); return; }
      if (msg.kind === 'stop') { EO.Sound.stop(); EO.Visual.clearAll(null); return; }
    }
    if (msg.k === 'ghost_sms') {
      // 이 폰은 '서랍 폰'에게 보낸 문자만 받는다 (다른 대상 메시지는 무시)
      if (msg.target && msg.target !== 'drawer') return;
      const text = String(msg.text || '').trim();
      if (!text || text === 'clear') { hide(); return; }
      show(text);
    } else if (msg.k === 'panic') {
      hide();
      try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { /* 무시 */ }
      global.__EO_DRAWER_PANIC = Date.now();
    }
  }

  function show(text) {
    st.text = text;
    const box = EO.$('#drawerGhost');
    const t = EO.$('#ghostText');
    if (t) t.textContent = text;
    if (box) box.hidden = false;
    try {
      if (navigator.vibrate) navigator.vibrate([300, 180, 300, 700, 300, 180, 300]);
    } catch (e) { /* 무시 */ }
    global.__EO_DRAWER_TEXT = text;
    global.__EO_DRAWER_VIBRATE = Date.now();
  }

  function hide() {
    st.text = '';
    const box = EO.$('#drawerGhost');
    if (box) box.hidden = true;
    global.__EO_DRAWER_TEXT = '';
  }

  function unmount() {
    if (root) root.innerHTML = '';
    document.body.classList.remove('drawer-body');
    if (EO.Noise) EO.Noise.stop();
  }

  global.EO = global.EO || {};
  global.EO.Drawer = { mount, unmount, state: st };
})(window);
