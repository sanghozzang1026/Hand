/* ESCAPE OPS — 📺 학교 TV 디스플레이 */
(function (global) {
  'use strict';

  const AREA_NAMES = ['칠판', '사물함 12', '교탁 / 책장', '귀신의 관', '폐교 구역', '최종 도어락'];

  const st = {
    room: '',
    timer: null,
    step: 1,
    done: [false, false, false, false, false, false],
    armed: false,
    linked: false,
    lastControl: 0,
    lastHint: ''
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let uiTimer = 0;

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room;
    st.timer = new EO.TimerSync();
    st.step = 1;
    st.done = [false, false, false, false, false, false];
    root.innerHTML = template();
    document.body.classList.add('tv-body');
    wire();
    EO.Yt.init({ host: '#ytHost', badge: '#ytUnlock' });
    startBus();
    renderArea();
    renderTimer();
    tick();
    uiTimer = setInterval(renderLinked, 1000);
  }

  function template() {
    return '' +
    '<div class="tv" id="tvRoot">' +
      '<div class="tv-bg"></div>' +
      '<header class="tv-top">' +
        '<span class="tv-brand"><b>ESCAPE</b> OPS</span>' +
        '<span class="tv-room" id="tvRoom">' + st.room + '</span>' +
        '<button class="tv-spk" id="tvSpk">🎧 스피커</button>' +
        '<span class="tv-link" id="tvLink"><i class="dot"></i>관제실 연결 중</span>' +
      '</header>' +

      '<div class="tv-main">' +
        '<div class="tv-timer-wrap">' +
          '<div class="tv-timer" id="tvTimer">10:00</div>' +
          '<div class="tv-timer-label" id="tvTimerLabel">남은 시간</div>' +
        '</div>' +
        '<div class="tv-area">' +
          '<div class="tv-area-k">현재 구역</div>' +
          '<div class="tv-area-v" id="tvArea">1 · 칠판</div>' +
          '<div class="tv-dots" id="tvDots"></div>' +
        '</div>' +
      '</div>' +

      '<footer class="tv-foot">' +
        '<div class="tv-hintbar" id="tvHintbar">관제실의 신호를 기다리는 중…</div>' +
        '<div class="tv-legend" id="tvWait">대기 0팀 · 0명</div>' +
        '<div class="tv-legend">힌트가 도착하면 화면에 나타납니다</div>' +
      '</footer>' +

      '<button class="tv-arm" id="tvArm">🔊 사운드 켜기</button>' +
      '<div class="yt-host tv-yt" id="ytHost" hidden></div>' +
      '<button class="yt-unlock" id="ytUnlock" hidden>▶ 유튜브 소리 켜기</button>' +
      '<div class="fx-layer" id="fxLayer"></div>' +
    '</div>';
  }

  function wire() {
    EO.$('#tvArm').addEventListener('click', async () => {
      await EO.Sound.arm();
      EO.Sound.setVolume(0.9);
      st.armed = true;
      EO.$('#tvArm').classList.add('off');
      EO.Sound.play('chime');
      EO.Yt.load();
    });
    EO.$('#tvSpk').addEventListener('click', () => EO.Sound.testSpeaker('TV 스피커 연결 확인'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
        else document.exitFullscreen().catch(() => {});
      }
    });
  }

  function startBus() {
    bus = EO.Bus;
    bus.payload = {};
    bus.on('status', (kind) => {
      const el = EO.$('#tvLink');
      if (!el) return;
      if (kind === 'online') { el.classList.add('on'); el.innerHTML = '<i class="dot"></i>관제실 연결'; }
      else { el.classList.remove('on'); el.innerHTML = '<i class="dot"></i>연결 중…'; }
    });
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('up', () => bus.pub('s', { k: 'hello', role: 'tv' }));
    bus.start({ room: st.room, role: 'tv', prefix: 'tv' });
    EO.Yt.onChange = (state, vid) => {
      if (bus && bus.connected) bus.pub('s', { k: 'yt_state', role: 'tv', state: state, vid: vid });
    };
  }

  function onPresence(msg) {
    if (msg.role === 'control') {
      st.lastControl = Date.now();
      renderLinked();
    }
  }

  function onState(msg) {
    if (msg.k === 'timer') {
      st.timer.apply(msg);
      renderTimer();
    } else if (msg.k === 'prog') {
      st.step = msg.step || 1;
      st.done = msg.done || st.done;
      renderArea();
    } else if (msg.k === 'wait') {
      const el = EO.$('#tvWait');
      if (el) el.textContent = '대기 ' + (msg.waitTeams || 0) + '팀 · ' + (msg.waitCount || 0) + '명';
    } else if (msg.k === 'hint') {
      if (!(msg.target === 'all' || msg.target === 'tv')) return;
      st.lastHint = msg.text;
      showHint(msg);
    } else if (msg.k === 'fx') {
      if (!(msg.target === 'all' || msg.target === 'tv')) return;
      applyFx(msg);
    } else if (msg.k === 'yt_play') {
      if (!(msg.target === 'all' || msg.target === 'tv')) return;
      EO.Yt.play(msg.vid || EO.parseYtId(msg.url || ''));
    } else if (msg.k === 'yt_pause') {
      if (!(msg.target === 'all' || msg.target === 'tv')) return;
      EO.Yt.pause();
    } else if (msg.k === 'yt_stop') {
      if (!(msg.target === 'all' || msg.target === 'tv')) return;
      EO.Yt.stop();
    }
  }

  function showHint(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.popup !== false) EO.Visual.hint(layer, msg.text, 20000);
    const bar = EO.$('#tvHintbar');
    if (bar) {
      bar.textContent = '힌트 · ' + msg.text;
      bar.classList.add('has');
    }
    if (msg.tts && st.armed) {
      EO.Sound.play('chime');
      setTimeout(() => EO.Sound.speak(msg.text, { pitch: 0.35, rate: 0.82 }), 700);
    } else if (!st.armed) {
      EO.$('#tvArm').classList.remove('off');
    }
  }

  function applyFx(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.kind === 'sound') { if (st.armed) EO.Sound.play(msg.sound); }
    else if (msg.kind === 'flash') EO.Visual.flash(layer);
    else if (msg.kind === 'blackout') EO.Visual.blackout(layer, msg.dur || 4500);
    else if (msg.kind === 'alert') { EO.Visual.alert(layer, '긴급 경고'); if (st.armed) EO.Sound.play('siren'); }
    else if (msg.kind === 'stop') { EO.Sound.stop(); EO.Visual.clearAll(layer); }
  }

  function renderTimer() {
    const el = EO.$('#tvTimer');
    if (!el) return;
    const v = st.timer.value();
    el.textContent = EO.fmt(v);
    el.classList.toggle('warn', v <= 60000 && v > 0);
    el.classList.toggle('dead', v <= 0);
    const lab = EO.$('#tvTimerLabel');
    if (lab) lab.textContent = v <= 0 ? '시간 종료' : (st.timer.run ? '남은 시간' : (v >= st.timer.total - 500 ? '대기 중' : '일시정지'));
  }

  function renderArea() {
    const a = EO.$('#tvArea');
    if (a) a.textContent = st.step + ' · ' + (AREA_NAMES[st.step - 1] || '—');
    const dots = EO.$('#tvDots');
    if (!dots) return;
    dots.innerHTML = AREA_NAMES.map((name, i) => {
      const n = i + 1;
      const cls = st.done[i] ? 'done' : (n === st.step ? 'active' : '');
      return '<span class="tv-dot ' + cls + '"><i>' + (st.done[i] ? '✓' : n) + '</i>' + name + '</span>';
    }).join('');
  }

  function renderLinked() {
    const on = Date.now() - st.lastControl < 12000;
    const el = EO.$('#tvLink');
    if (el) {
      el.classList.toggle('on', on);
      el.innerHTML = '<i class="dot"></i>' + (on ? '관제실 연결' : '연결 대기');
    }
  }

  function tick() {
    renderTimer();
    rafId = requestAnimationFrame(tick);
  }

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    document.body.classList.remove('tv-body');
  }

  global.EO = global.EO || {};
  global.EO.Tv = { mount, unmount, state: st };
})(window);
