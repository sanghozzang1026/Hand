/* ESCAPE OPS — 📱 폰 노드 (카메라 송출 + 원격 연출 수신) */
(function (global) {
  'use strict';

  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  const st = {
    room: '',
    cam: 1,
    role: 'cam1',
    armed: false,
    stream: null,
    pc: null,
    queue: [],
    facing: 'environment',
    mic: false,
    volume: 0.85,
    link: 'idle',      // idle | connecting | live
    wakeLock: null,
    stealth: false,
    timer: null,       // TimerSync
    step: 1,
    done: [false, false, false, false, false, false],
    retryTimer: 0,
    controlSeen: 0,
    speakerOnly: false,
    chatOpen: false,
    chatBound: false
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let uiTimer = 0;
  let hideTimer = 0;

  // 스냅샷 폴백 — WebRTC가 막힌 네트워크에서도 관제실에 화면이 보이게 한다
  const snap = { on: false, timer: 0, cv: null, ctx: null, seq: 0, forced: false, sent: 0 };

  const AREA_NAMES = ['칠판', '사물함 12', '교탁 / 책장', '귀신의 관', '폐교 구역', '최종 도어락'];

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room;
    st.cam = ctx.cam || 1;
    st.role = 'cam' + st.cam;
    st.armed = false;
    st.stream = null;
    st.pc = null;
    st.link = 'idle';
    st.stealth = false;
    st.timer = new EO.TimerSync();
    st.volume = EO.store.get('vol', 0.85);

    root.innerHTML = template();
    wire();
    reinforceSelfView();
    EO.Yt.init({ host: '#ytHost', badge: '#ytUnlock' });
    EO.Wake.auto();
    startBus();
    watchBattery();
    tick();
    uiTimer = setInterval(renderLive, 1000);
  }

  function template() {
    const n = st.cam;
    return '' +
    '<div class="camnode" id="camNode">' +
      '<div class="cam-idle" id="idle">' +
        '<div class="idle-glow"></div>' +
        '<div class="idle-inner">' +
          '<div class="idle-cam">CAM <b>' + n + '</b></div>' +
          '<div class="idle-room" id="idleRoom">ROOM ' + st.room + '</div>' +
          '<button class="arm-btn" id="btnArm"><span>◉</span> 카메라 · 오디오 시작</button>' +
          '<p class="idle-note">한 번만 탭하면 관제실로 생중계됩니다.<br>화면 꺼짐 방지 · 힌트·효과음 수신 대기</p>' +
          EO.speakerPanelHTML({ key: 'cam-idle', armId: 'btnSpkArmIdle', testId: 'btnSpeakerIdle',
            armLabel: '🔊 스피커 연결 시작', testLabel: '🔔 스피커 테스트', cls: 'idle-spk-panel' }) +
          '<button class="btn btn-sm btn-spk" id="btnSpeakerOnly">🔊 스피커만 연결 (카메라 없이)</button>' +
          '<button class="btn btn-sm btn-ghost" id="btnQrShare">📱 QR 공유</button>' +
          '<div class="idle-status"><i class="dot" id="idleDot"></i><span id="idleStatus">연결 중…</span></div>' +
          '<div class="idle-warn" id="idleWarn" hidden></div>' +
        '</div>' +
      '</div>' +

      '<div class="cam-live" id="live" hidden>' +
        '<video id="selfView" autoplay playsinline muted></video>' +
        '<div class="live-shade"></div>' +
        '<div class="live-top">' +
          '<span class="live-cam">CAM ' + n + '</span>' +
          '<span class="live-link" id="linkState">대기</span>' +
          '<span class="live-snap" id="liveSnap" hidden>스냅샷 송출</span>' +
          '<span class="live-timer" id="liveTimer">10:00</span>' +
        '</div>' +
        '<div class="live-spk">' +
          EO.speakerPanelHTML({ key: 'cam-live', armId: 'btnSpkArmLive', testId: 'btnSpkTestLive',
            armLabel: '🔊 스피커 연결', testLabel: '🔔 테스트', cls: 'compact' }) +
        '</div>' +
        '<div class="live-area" id="liveArea">1 · 칠판</div>' +
        '<div class="live-bottom">' +
          '<button class="btn btn-sm" id="btnMic">🎙 마이크 끔</button>' +
          '<button class="btn btn-sm" id="btnFlip">⟲ 전환</button>' +
          '<button class="btn btn-sm btn-spk" id="btnSpeaker">🎧 스피커</button>' +
          '<button class="btn btn-sm" id="btnStealth">🕰 위장</button>' +
          '<button class="btn btn-sm btn-ghost" id="btnStop">■ 종료</button>' +
          '<button class="btn btn-sm btn-warn" id="btnCamCall">🚨 호출</button>' +
          '<button class="btn btn-sm btn-spk" id="btnCamChat">💬 무전</button>' +
          '<button class="btn btn-sm" id="btnNoise">🤫 소음</button>' +
          '<label class="vol"><span>🔊</span><input type="range" id="vol" min="0" max="100"><span class="vol-v" id="volV">85</span></label>' +
        '</div>' +
        '<div class="live-armed" id="armedBadge">수신 대기</div>' +
      '</div>' +

      '<div class="yt-host" id="ytHost" hidden></div>' +
      '<button class="yt-unlock" id="ytUnlock" hidden>▶ 유튜브 소리 켜기</button>' +

      '<div class="cam-chat" id="camChat" hidden>' +
        '<div class="cam-chat-head"><span>💬 무전 · 대화방</span>' +
          '<button id="camChatClose">닫기</button>' +
        '</div>' +
        '<ul class="cam-chat-log" id="camChatLog"></ul>' +
        '<div class="cam-chat-quick" id="camChatQuick">' +
          ['다음 팀 입장 준비', '방 정리 완료', '잠깐 대기요', '힌트/도움 필요'].map((q) =>
            '<button class="staff-q" data-chat-quick="' + q + '">' + q + '</button>').join('') +
        '</div>' +
        '<div class="cam-chat-row">' +
          '<input id="camChatText" class="staff-input" placeholder="관제실·스태프에게 메시지" maxlength="80">' +
          '<button class="btn btn-sm btn-blood" id="camSend">전송</button>' +
        '</div>' +
      '</div>' +

      '<div class="noise-card" id="noiseCard" hidden>' +
        '<div class="noise-head"><span>🤫 소음 감지기</span><b id="noiseVal">0</b></div>' +
        '<div class="noise-bar"><i id="noiseBar"></i></div>' +
        '<label class="noise-thr">기준 <input type="range" id="noiseThr" min="15" max="90" step="1" value="40"><b id="noiseThrVal">40</b></label>' +
        '<div class="noise-btns">' +
          '<button class="btn btn-xs btn-blood" id="btnNoiseStart">감지 시작</button>' +
          '<button class="btn btn-xs btn-ghost" id="btnNoiseStop">중지</button>' +
        '</div>' +
        '<div class="noise-state" id="noiseState">대기</div>' +
      '</div>' +

      '<div class="stealth" id="stealth" hidden>' +
        '<div class="stealth-clock" id="stealthClock">00:00</div>' +
        '<div class="stealth-sub" id="stealthSub">CAM ' + n + ' · 송출 중</div>' +
        '<div class="stealth-tap">탭하면 돌아갑니다</div>' +
      '</div>' +

      '<div class="fx-layer" id="fxLayer"></div>' +
    '</div>';
  }

  function wire() {
    const $ = EO.$;
    $('#btnArm').addEventListener('click', arm);
    $('#btnMic').addEventListener('click', toggleMic);
    $('#btnFlip').addEventListener('click', flip);
    $('#btnStealth').addEventListener('click', () => setStealth(true));
    $('#stealth').addEventListener('click', () => setStealth(false));
    $('#btnStop').addEventListener('click', stopAll);
    const spk = () => EO.Sound.testSpeaker(st.cam + '번 폰 스피커 연결 확인');
    if ($('#btnSpeaker')) $('#btnSpeaker').addEventListener('click', spk);
    if ($('#btnSpeakerIdle')) $('#btnSpeakerIdle').addEventListener('click', spk);

    // 🔊 스피커 연결 패널 (대기 / 생중계) · setSinkId 지원 시 출력 스피커 선택 표시
    EO.bindSpeakerPanel('#camNode [data-spk="cam-idle"]', {
      testText: st.cam + '번 폰 스피커 연결 확인', volume: 0.95,
      onArm: () => { keepAwake(); refreshSpkState(); }
    });
    EO.bindSpeakerPanel('#camNode [data-spk="cam-live"]', {
      testText: st.cam + '번 폰 스피커 연결 확인', volume: 0.95,
      onArm: () => { keepAwake(); refreshSpkState(); }
    });
    const only = $('#btnSpeakerOnly');
    if (only) {
      only.addEventListener('click', async () => {
        st.speakerOnly = true;
        await EO.Sound.arm();
        EO.Sound.setVolume(0.95);
        keepAwake();
        refreshSpkState();
        EO.toast('🔊 스피커 전용 모드 · 카메라 없이 효과음·TTS를 받아요', { ms: 3600 });
      });
    }
    const qrBtn = $('#btnQrShare');
    if (qrBtn) qrBtn.addEventListener('click', () => { EO.shareQr(st.room); global.__EO_CAM_QR = Date.now(); });

    // 🤫 소음 감지기
    const nz = $('#btnNoise');
    if (nz) nz.addEventListener('click', () => {
      const c = $('#noiseCard');
      if (c) c.hidden = !c.hidden;
    });
    const nth = $('#noiseThr');
    if (nth) nth.addEventListener('input', () => {
      EO.Noise.threshold = parseInt(nth.value, 10) || 40;
      $('#noiseThrVal').textContent = nth.value;
    });
    const nStart = $('#btnNoiseStart');
    if (nStart) nStart.addEventListener('click', startNoise);
    const nStop = $('#btnNoiseStop');
    if (nStop) nStop.addEventListener('click', stopNoise);

    const vol = $('#vol');
    vol.value = String(Math.round(st.volume * 100));
    $('#volV').textContent = String(Math.round(st.volume * 100));
    vol.addEventListener('input', () => {
      st.volume = parseInt(vol.value, 10) / 100;
      $('#volV').textContent = vol.value;
      EO.Sound.setVolume(st.volume);
      EO.store.set('vol', st.volume);
    });

    // 🚨 호출 · 💬 무전 서랍
    $('#btnCamCall').addEventListener('click', () => {
      const from = 'CAM ' + st.cam;
      EO.Alarm.fire(from);
      if (bus) bus.pub('s', { k: 'page_all', from: from });
      EO.haptic([60, 80, 60]);
    });
    $('#btnCamChat').addEventListener('click', openChat);
    $('#camChatClose').addEventListener('click', closeChat);
    EO.$$('#camChatQuick [data-chat-quick]').forEach((b) => {
      b.addEventListener('click', () => sendChat(b.dataset.chatQuick));
    });
    $('#camSend').addEventListener('click', () => sendChat($('#camChatText').value));
    $('#camChatText').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sendChat($('#camChatText').value); }
    });

    // 화면 터치하면 조작부가 다시 보인다
    $('#live').addEventListener('pointerdown', reveal);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && st.armed) keepAwake();
    });
  }

  function startBus() {
    bus = EO.Bus;
    bus.payload = { cam: st.cam };
    bus.on('status', onBusStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('sig', onSignal);
    bus.on('up', () => {
      bus.pub('s', { k: 'hello', role: st.role });
      if (st.armed && st.link !== 'live') setTimeout(() => offer(), 800);
    });
    bus.start({ room: st.room, role: st.role, prefix: 'cam' + st.cam });
    EO.Yt.onChange = (state, vid) => {
      if (bus && bus.connected) bus.pub('s', { k: 'yt_state', role: st.role, state: state, vid: vid });
    };
  }

  function onBusStatus(kind) {
    const dot = EO.$('#idleDot');
    const txt = EO.$('#idleStatus');
    if (!dot || !txt) return;
    if (kind === 'online') { dot.className = 'dot on'; txt.textContent = '실시간 연결 · 관제실 대기'; }
    else if (kind === 'connecting') { dot.className = 'dot'; txt.textContent = '연결 중…'; }
    else { dot.className = 'dot off'; txt.textContent = '연결 끊김 · 자동 재시도'; }
  }

  /* ---------------- 수신 ---------------- */

  function onState(msg) {
    if (msg.k === 'timer') {
      st.timer.apply(msg);
      renderTimer();
    } else if (msg.k === 'prog') {
      st.step = msg.step || 1;
      st.done = msg.done || st.done;
      renderArea();
    } else if (msg.k === 'hint') {
      if (!targeted(msg.target)) return;
      if (msg.popup !== false) EO.Visual.hint(EO.$('#fxLayer'), msg.text, 18000);
      if (msg.tts) {
        EO.Sound.play('chime');
        setTimeout(() => EO.Sound.speak(msg.text), 700);
      }
      EO.haptic([40, 60, 40]);
    } else if (msg.k === 'fx') {
      if (!targeted(msg.target)) return;
      applyFx(msg);
    } else if (msg.k === 'snapreq') {
      if (msg.cam && msg.cam !== st.cam) return;
      // 관제실이 실제 화면을 못 받아서 요청한 것이므로, 영상이 살아남는 것과 무관하게 계속 보낸다
      startSnap(true);
    } else if (msg.k === 'snapoff') {
      if (msg.cam && msg.cam !== st.cam) return;
      // 관제실이 스냅샷 모드를 끄면 20초 동안 자동 재개도 멈춘다
      stopSnap(20000);
    } else if (msg.k === 'yt_play') {
      if (!targeted(msg.target)) return;
      EO.Yt.play(msg.vid || EO.parseYtId(msg.url || ''));
    } else if (msg.k === 'yt_pause') {
      if (!targeted(msg.target)) return;
      EO.Yt.pause();
    } else if (msg.k === 'yt_stop') {
      if (!targeted(msg.target)) return;
      EO.Yt.stop();
    } else if (msg.k === 'page_all') {
      // 🚨 단체 호출 — 대상과 무관하게 모든 기기가 울린다
      EO.Alarm.fire(msg.from || '전체');
    } else if (msg.k === 'chat_sync') {
      if (EO.Chat.merge(st.room, msg.items) && st.chatOpen) renderChat();
    } else if (msg.k === 'panic') {
      // 🛑 비상 정지 — 모든 소리·영상 연출을 즉시 내린다
      if (EO.Noise) EO.Noise.stop();
      EO.Panic.fire(msg.from || '전체');
      if (st.chatOpen) addChat({ kind: 'panic', text: '비상 정지 (PANIC)', from: msg.from || '관제실', at: Date.now(), dir: 'in' });
    } else if (msg.k === 'tension') {
      if (!targeted(msg.target)) return;
      EO.Tension.set(msg.level);
    } else if (msg.k === 'noise_cfg') {
      if (!targeted(msg.target)) return;
      if (msg.threshold) EO.Noise.threshold = msg.threshold;
      if (msg.enabled) startNoise(msg.threshold);
      else stopNoise();
    }
  }

  function onPresence(msg, cid) {
    if (msg.role === 'control') {
      st.controlSeen = Date.now();
      renderLink();
      // 관제실이 새로 들어왔는데 8초 넘게 협상이 진전이 없을 때만 다시 제안한다
      // (4초마다 오는 하트비트마다 재협상하면 스냅샷 폴백 타이머가 계속 초기화된다)
      const since = Date.now() - (st.offerAt || 0);
      if (st.armed && st.link !== 'live' && !st.retryTimer && since > 8000) {
        st.retryTimer = setTimeout(() => {
          st.retryTimer = 0;
          if (st.link !== 'live') offer();
        }, 900);
      }
    }
  }

  function onSignal(msg, kind) {
    if (kind === 'control/req' && (msg.cam === st.cam || !msg.cam)) {
      if (!st.armed) return;
      setTimeout(() => offer(), 150);
    } else if (kind === st.role + '/answer') {
      applyAnswer(msg);
    } else if (kind === 'control/ice') {
      if (msg.cam && msg.cam !== st.cam) return;
      addIce(msg.cand);
    }
  }

  function targeted(t) {
    return !t || t === 'all' || t === st.role;
  }

  function applyFx(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.kind === 'sound') EO.Sound.play(msg.sound);
    else if (msg.kind === 'flash') EO.Visual.flash(layer);
    else if (msg.kind === 'footstep') EO.Sound.footstep(msg.volume);
    else if (msg.kind === 'strobe') EO.Visual.strobe(layer, msg.pattern, st.stream);
    else if (msg.kind === 'glitch') EO.Visual.glitch(layer);
    else if (msg.kind === 'blackout') EO.Visual.blackout(layer, msg.dur || 4500);
    else if (msg.kind === 'alert') { EO.Visual.alert(layer, '긴급 경고'); EO.Sound.play('siren'); }
    else if (msg.kind === 'stop') { EO.Sound.stop(); EO.Visual.clearAll(layer); }
  }

  /* ---------------- 🤫 소음 감지기 ---------------- */

  async function startNoise(threshold) {
    const thr = threshold !== undefined ? threshold : (parseInt((EO.$('#noiseThr') || {}).value, 10) || 40);
    EO.Noise.onLevel = (lv) => {
      const bar = EO.$('#noiseBar');
      if (bar) bar.style.width = Math.min(100, lv) + '%';
      const v = EO.$('#noiseVal');
      if (v) v.textContent = String(lv);
    };
    EO.Noise.onAlert = (v) => {
      if (bus) bus.pub('s', { k: 'noise_alert', cam: st.cam, volume: v, time: Date.now() });
      const s = EO.$('#noiseState');
      if (s) s.textContent = '⚠ 소음 초과 ' + v;
    };
    const ok = await EO.Noise.start(thr);
    if (!ok) { EO.toast('마이크를 열 수 없어요 · 권한을 확인해 주세요', { tone: 'warn' }); return false; }
    const s = EO.$('#noiseState');
    if (s) s.textContent = '감지 중 · 기준 ' + thr;
    global.__EO_NOISE_STARTED = Date.now();
    EO.toast('🤫 소음 감지 시작 · 기준 ' + thr, { ms: 3000 });
    return true;
  }

  function stopNoise() {
    EO.Noise.stop();
    const s = EO.$('#noiseState');
    if (s) s.textContent = '대기';
    const bar = EO.$('#noiseBar');
    if (bar) bar.style.width = '0%';
    global.__EO_NOISE_STOPPED = Date.now();
  }

  /* ---------------- 💬 무전 서랍 (스태프·관제실 대화) ---------------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // 서랍을 열었을 때만 스태프 무전(stf)을 구독한다 — 방 안 플레이어에게 스포일러가 새지 않게
  function openChat() {
    const d = EO.$('#camChat');
    if (!d) return;
    d.hidden = false;
    st.chatOpen = true;
    if (!st.chatBound) {
      st.chatBound = true;
      if (bus) {
        bus.on('stf', onChatRadio);
        if (bus.joinStaff) bus.joinStaff();
      }
    }
    renderChat();
    setTimeout(() => { const i = EO.$('#camChatText'); if (i) i.focus(); }, 60);
    global.__EO_CAM_CHAT = true;
  }

  function closeChat() {
    const d = EO.$('#camChat');
    if (d) d.hidden = true;
    st.chatOpen = false;
    global.__EO_CAM_CHAT = false;
  }

  function addChat(entry) {
    EO.Chat.add(st.room, entry);
    renderChat();
  }

  function renderChat() {
    const ul = EO.$('#camChatLog');
    if (!ul) return;
    const list = EO.Chat.recent(st.room, 20);
    if (!list.length) {
      ul.innerHTML = '<li class="cam-chat-item"><span class="txt">아직 대화가 없어요 · 무전을 보내 보세요</span></li>';
      return;
    }
    ul.innerHTML = list.map((r) => {
      const d = new Date(r.at || Date.now());
      const time = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      const body = r.kind === 'voice'
        ? '🎙 음성 무전 · ' + (Math.round((r.dur || 0) / 100) / 10) + '초'
        : (r.kind === 'call' ? '🚨 ' + (r.text || '전체 호출')
          : (r.kind === 'panic' ? '🛑 ' + (r.text || '비상 정지') : (r.text || '')));
      return '<li class="cam-chat-item' + (r.dir === 'out' ? ' out' : '') + '">' +
        '<span class="from">' + esc(r.from || '') + '</span>' +
        '<span class="txt">' + esc(body) + '</span>' +
        '<time>' + time + '</time>' +
      '</li>';
    }).join('');
  }

  function sendChat(text) {
    const body = String(text || '').trim();
    if (!body) { EO.toast('보낼 메시지를 입력하세요'); return; }
    if (!bus) return;
    const from = 'CAM ' + st.cam;
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, from: from, role: st.role, target: 'all', id: id });
    addChat({ id: id, kind: 'text', text: body, from: from, at: Date.now(), dir: 'out' });
    const i = EO.$('#camChatText');
    if (i) i.value = '';
    EO.haptic(10);
  }

  // 서랍이 열려 있을 때만 무전을 받아 보여 준다
  function onChatRadio(msg) {
    if (!msg || msg.k !== 'radio') return;
    if (!st.chatOpen) return;
    if (msg.target === 'control') return;
    const from = msg.from || '무전';
    if (msg.kind === 'voice' && msg.data) {
      addChat({ id: msg.id, kind: 'voice', mime: msg.mime, dur: msg.dur, from: from, at: Date.now(), dir: 'in' });
      if (st.armed) {
        EO.Sound.play('chime');
        setTimeout(() => EO.Sound.playRadio(msg.data, msg.mime), 240);
      }
      EO.toast('🔊 ' + from + ' 음성 무전', { ms: 3000 });
    } else if (msg.kind === 'text' && msg.text) {
      addChat({ id: msg.id, kind: msg.call ? 'call' : 'text', text: msg.text, from: from, at: Date.now(), dir: 'in' });
      if (st.armed) EO.Sound.play('chime');
      EO.toast('📢 ' + from + ' · ' + msg.text, { ms: 5000 });
    }
  }

  /* ---------------- 스냅샷 폴백 (WebRTC 막힘 대비) ---------------- */

  function snapCanvas() {
    if (snap.cv) return snap.cv;
    snap.cv = document.createElement('canvas');
    snap.cv.width = 320;
    snap.cv.height = 180;
    snap.ctx = snap.cv.getContext('2d');
    return snap.cv;
  }

  function startSnap(force) {
    if (!st.armed) return;
    if (force) { snap.forced = true; snap.offUntil = 0; }
    if (snap.on) return;
    if (!force && Date.now() < (snap.offUntil || 0)) return;
    snapCanvas();
    snap.on = true;
    renderSnapBadge();
    sendSnapFrame();
    snap.timer = setInterval(sendSnapFrame, 1200);
  }

  function stopSnap(offMs) {
    if (snap.timer) clearInterval(snap.timer);
    snap.timer = 0;
    snap.on = false;
    snap.forced = false;
    snap.offUntil = offMs ? Date.now() + offMs : 0;
    renderSnapBadge();
  }

  function sendSnapFrame() {
    const v = EO.$('#selfView');
    if (!v || !v.videoWidth || !bus) return;
    try {
      snap.ctx.drawImage(v, 0, 0, 320, 180);
    } catch (e) {
      return;
    }
    let url = '';
    try { url = snap.cv.toDataURL('image/jpeg', 0.45); } catch (e) { return; }
    if (!url) return;
    snap.seq++;
    snap.sent++;
    const ok = bus.pub('snap', { cam: st.cam, seq: snap.seq, w: 320, h: 180, d: url, t: Date.now() });
    if (ok) global.__EO_SNAP_SENT = snap.sent;
  }

  function renderSnapBadge() {
    const el = EO.$('#liveSnap');
    if (el) el.hidden = !snap.on;
  }

  function reinforceSelfView() {
    const v = EO.$('#selfView');
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('muted', '');
    v.autoplay = true;
    ['loadedmetadata', 'canplay', 'canplaythrough'].forEach((ev) => {
      v.addEventListener(ev, () => {
        const p = v.play();
        if (p && p.catch) p.catch(() => { /* 무시 */ });
      });
    });
  }

  /* ---------------- 카메라 ---------------- */

  async function arm() {
    const warn = EO.$('#idleWarn');
    warn.hidden = true;
    // 사용자 제스처 안에서 오디오 잠금 해제와 카메라 요청을 동시에 시작한다
    const soundReady = EO.Sound.arm();
    // iOS 자동재생을 위해 유튜브 IFrame API를 미리 불러 둔다(제스처 안에서)
    EO.Yt.load();
    try {
      await ensureMedia();
    } catch (e) {
      warn.hidden = false;
      warn.textContent = '카메라를 열 수 없습니다. 설정 > Safari > 카메라를 허용하고 다시 시도해 주세요. (' + (e && e.name || 'error') + ')';
      return;
    }
    await soundReady;
    st.armed = true;
    EO.$('#idle').hidden = true;
    EO.$('#live').hidden = false;
    keepAwake();
    updateMicBtn();
    await offer();
    reveal();
    scheduleHide();
  }

  async function ensureMedia() {
    if (st.stream && st.stream.getVideoTracks().some((t) => t.readyState === 'live')) return st.stream;
    const constraints = {
      video: {
        facingMode: { ideal: st.facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 24, max: 30 }
      },
      audio: false
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    st.stream = stream;
    const v = EO.$('#selfView');
    if (v) {
      v.muted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.srcObject = stream;
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    }
    return stream;
  }

  async function offer() {
    if (!st.armed) return;
    try {
      await ensureMedia();
    } catch (e) {
      return;
    }
    closePc();
    const pc = new RTCPeerConnection(ICE);
    st.pc = pc;
    st.queue = [];
    st.link = 'connecting';
    st.offerAt = Date.now();
    renderLink();

    st.stream.getTracks().forEach((t) => pc.addTrack(t, st.stream));
    if (st.mic && st.audioStream) st.audioStream.getAudioTracks().forEach((t) => pc.addTrack(t, st.audioStream));

    pc.onicecandidate = (e) => {
      if (e.candidate) bus.pub('sig/' + st.role + '/ice', { cam: st.cam, cand: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') { st.link = 'live'; renderLink(); }
      else if (s === 'failed') {
        st.link = 'failed';
        renderLink();
        setTimeout(() => { if (st.armed) offer(); }, 2500);
      } else if (s === 'disconnected') { st.link = 'connecting'; renderLink(); }
    };

    try {
      const o = await pc.createOffer();
      await pc.setLocalDescription(o);
      bus.pub('sig/' + st.role + '/offer', { cam: st.cam, sdp: pc.localDescription.sdp, type: 'offer' });
    } catch (e) {
      st.link = 'failed';
      renderLink();
    }
  }

  async function applyAnswer(msg) {
    const pc = st.pc;
    if (!pc || !msg.sdp) return;
    try {
      if (pc.signalingState !== 'have-local-offer') return;
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp }));
      flushIce();
      st.link = 'connecting';
      renderLink();
    } catch (e) {
      console.warn('[escape-ops] answer 실패', e);
    }
  }

  function addIce(cand) {
    if (!cand) return;
    if (!st.pc || !st.pc.remoteDescription) { st.queue.push(cand); return; }
    st.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => { /* 무시 */ });
  }

  function flushIce() {
    if (!st.pc) return;
    st.queue.forEach((c) => st.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {}));
    st.queue = [];
  }

  function closePc() {
    if (st.pc) {
      try { st.pc.close(); } catch (e) { /* 무시 */ }
      st.pc = null;
    }
  }

  async function toggleMic() {
    if (st.mic) {
      st.mic = false;
      if (st.audioStream) {
        st.audioStream.getTracks().forEach((t) => t.stop());
        st.audioStream = null;
      }
      updateMicBtn();
      await offer();
      return;
    }
    try {
      const a = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      st.audioStream = a;
      st.mic = true;
      updateMicBtn();
      await offer();
    } catch (e) {
      EO.toast('마이크를 열 수 없어요');
    }
  }

  function updateMicBtn() {
    const b = EO.$('#btnMic');
    if (!b) return;
    b.textContent = st.mic ? '🎙 마이크 켬' : '🎙 마이크 끔';
    b.classList.toggle('btn-on', st.mic);
  }

  async function flip() {
    st.facing = st.facing === 'environment' ? 'user' : 'environment';
    if (st.stream) {
      st.stream.getTracks().forEach((t) => t.stop());
      st.stream = null;
    }
    try { await ensureMedia(); } catch (e) { /* 무시 */ }
    if (st.armed) await offer();
  }

  function stopAll() {
    st.armed = false;
    if (EO.Noise) EO.Noise.stop();
    if (EO.Tension) EO.Tension.set(0);
    closePc();
    stopSnap();
    if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; }
    if (st.audioStream) { st.audioStream.getTracks().forEach((t) => t.stop()); st.audioStream = null; }
    if (st.wakeLock) { try { st.wakeLock.release(); } catch (e) { /* 무시 */ } st.wakeLock = null; }
    EO.$('#live').hidden = true;
    EO.$('#idle').hidden = false;
    EO.$('#stealth').hidden = true;
    st.stealth = false;
    st.link = 'idle';
    renderLink();
  }

  function refreshSpkState() {
    const badge = EO.$('#armedBadge');
    if (badge && st.speakerOnly) badge.textContent = '🔊 스피커 전용 · 수신 대기';
    global.__EO_SPEAKER_ONLY = !!st.speakerOnly;
  }

  /* ---------------- 🔋 배터리 잔량 (지원 기기만) ---------------- */

  async function watchBattery() {
    if (!navigator.getBattery) { global.__EO_BATTERY = 'unsupported'; return; }
    try {
      const b = await navigator.getBattery();
      const send = () => {
        st.battery = { level: Math.round(b.level * 100), charging: !!b.charging };
        if (bus) bus.payload = Object.assign({}, bus.payload, { bat: st.battery });
        if (bus && bus.announce) bus.announce();
        global.__EO_BATTERY = st.battery;
      };
      b.addEventListener('levelchange', send);
      b.addEventListener('chargingchange', send);
      send();
      st.batTimer = setInterval(send, 60000);
    } catch (e) {
      global.__EO_BATTERY = 'fail';
    }
  }

  async function keepAwake() {
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) {
        st.wakeLock = await navigator.wakeLock.request('screen');
        st.wakeLock.addEventListener('release', () => { st.wakeLock = null; });
      }
    } catch (e) { /* 배터리 절약 모드 등에서 실패 가능 */ }
  }

  /* ---------------- 표시 ---------------- */

  function setStealth(on) {
    st.stealth = on;
    const s = EO.$('#stealth');
    s.hidden = !on;
    if (on) renderStealth();
  }

  function renderStealth() {
    const c = EO.$('#stealthClock');
    if (!c) return;
    const d = new Date();
    c.textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    const sub = EO.$('#stealthSub');
    if (sub) sub.textContent = 'CAM ' + st.cam + ' · ' + (st.link === 'live' ? '송출 중' : '대기');
  }

  function renderLink() {
    const el = EO.$('#linkState');
    if (!el) return;
    const map = { idle: '대기', connecting: '연결 중', live: '관제실 연결됨', failed: '재연결 중' };
    el.textContent = map[st.link] || st.link;
    el.className = 'live-link ' + st.link;
  }

  function renderTimer() {
    const t = EO.$('#liveTimer');
    if (t) {
      t.textContent = EO.fmt(st.timer.value());
      t.classList.toggle('warn', st.timer.value() <= 60000);
    }
    if (st.stealth) renderStealth();
  }

  function renderArea() {
    const a = EO.$('#liveArea');
    if (!a) return;
    a.textContent = st.step + ' · ' + (AREA_NAMES[st.step - 1] || '—');
  }

  function renderLive() {
    renderTimer();
    // WebRTC가 5초 안에 붙지 않으면 스냅샷 폴백을 시작한다
    if (st.armed) {
      if (st.link === 'live' && !snap.forced) {
        if (snap.on) stopSnap();
      } else if (st.link !== 'live' && st.offerAt && Date.now() - st.offerAt > 5000 && !snap.on && Date.now() > (snap.offUntil || 0)) {
        startSnap(false);
      }
    } else if (snap.on) {
      stopSnap();
    }
    // 15초 이상 "연결 중"이면 다시 제안 (관제실 재접속/네트워크 변경 대비)
    if (st.armed && st.link === 'connecting') {
      st.waitSince = st.waitSince || Date.now();
      const waited = Date.now() - st.waitSince;
      const el = EO.$('#linkState');
      if (el && waited > 8000) el.textContent = '관제실 대기 · 와이파이 확인';
      if (waited > 15000) {
        st.waitSince = Date.now();
        offer();
      }
    } else {
      st.waitSince = 0;
    }
    if (st.link === 'live') {
      const b = EO.$('#armedBadge');
      if (b) b.textContent = '수신 대기 · 힌트/효과음';
    }
  }

  function tick() {
    renderTimer();
    rafId = requestAnimationFrame(tick);
  }

  function reveal() {
    const node = EO.$('#camNode');
    if (!node) return;
    EO.Sound.prime();
    node.classList.remove('ui-hidden');
    scheduleHide();
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      const node = EO.$('#camNode');
      if (node && st.armed && st.link === 'live') node.classList.add('ui-hidden');
    }, 9000);
  }

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    clearTimeout(hideTimer);
    stopAll();
  }

  global.EO = global.EO || {};
  global.EO.Cam = { mount, unmount, state: st };
})(window);
