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
    staffSnapUntil: 0,   // 스태프 화면이 캠을 보고 있는 동안 (snapoff 로도 끄지 않는다)
    speakerOnly: false,
    chatOpen: false,
    chatBound: false,
    // 🗂 운영 패널 + ROOM_STATE
    opsOpen: false,
    opsBound: false,
    devices: {},
    syncAt: 0,
    roomState: null,
    approvals: {},
    battery: null,
    armedAt: 0
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let uiTimer = 0;
  let hideTimer = 0;
  let hudHoldUntil = 0;   // 이 시각까지는 조작부(HUD)를 보인다
  let hudReason = '';      // '' | arm | tap | spk — 지금 조작부를 보이는 이유

  // 🫥 HUD 자동 숨김 — 카메라·스피커가 준비되면 잠시 뒤 조작부를 통째로 숨겨
  //    순수한 카메라 화면만 남긴다. 화면을 한 번 탭하면 다시 보인다.
  const HUD_ARM_MS = 3200;        // 장치 연결이 끝난 뒤 조작부를 더 보여 주는 시간
  const HUD_TAP_MS = 5000;        // 화면을 한 번 탭했을 때 다시 보이는 시간
  const HUD_SPK_WAIT_MS = 12000;  // 스피커 연결 전 — 연결 버튼을 찾을 시간을 넉넉히

  // 스냅샷 폴백 — WebRTC가 막힌 네트워크에서도 관제실·스태프에 화면이 보이게 한다
  const snap = { on: false, timer: 0, cv: null, ctx: null, seq: 0, forced: false, ctlForce: false, sent: 0 };

  // 🎥 움직임 감지 — 비디오 프레임을 32×24 로 줄여 앞 프레임과 픽셀 차이를 본다
  const MOTION_W = 32, MOTION_H = 24;
  const MOTION_PIX = 10;          // 픽셀 밝기 차이 기준 (18 → 10 · 어두운 교실·먼 거리 대응)
  const MOTION_SINGLE_MIN = 3.0;  // 한 프레임만으로도 확실히 잡는 최소 변화율(%)
  const MOTION_BADGE_MS = 2500;   // 배지에 '🚨 움직임!' 을 남기는 시간
  const motion = {
    on: false, cfg: true, timer: 0, cv: null, ctx: null, prev: null,
    last: 0, cooldown: 2500, alerts: 0, level: 0, prevPct: 0, frames: 0,
    threshold: 3.0, sound: 'door_knock_real', at: 0, revived: 0
  };

  // 스태프 화면이 snapreq 를 보낸 뒤 이 시간 동안은 스냅샷 송출을 유지한다
  const STAFF_SNAP_MS = 20000;

  const AREA_NAMES = ['칠판', '사물함 12', '교탁 / 책장', '귀신의 관', '폐교 구역', '최종 도어락'];

  // 🗂 운영 패널 (현장 폰에서도 스태프와 같은 무전·보고를 쓸 수 있게)
  const QUICK = ['다음 팀 입장 준비', '방 정리 완료', '잠깐 대기요', '힌트/도움 필요'];
  const ORDER = [
    { key: 'quiet', icon: '🤫', label: '복도 정숙 부탁해요' },
    { key: 'lineup', icon: '🚶', label: '다음 팀 줄 세우는 중' },
    { key: 'bags', icon: '🎒', label: '짐/폰 보관 안내 완료' },
    { key: 'check', icon: '🚨', label: '현장 확인 필요!' }
  ];
  const PRE_PANIC = [
    { key: 'site', icon: '🌐', label: '사이트·연결 이상' },
    { key: 'tv', icon: '📺', label: 'TV·소리 안 나옴' },
    { key: 'player', icon: '😰', label: '참가자 중단·과호흡' },
    { key: 'gear', icon: '🔧', label: '소품·장치 고장' }
  ];
  const GATED = [
    { key: 'RESET_TIMER', icon: '⏱', label: '타이머 10:00 리셋' },
    { key: 'RESET_CLUES', icon: '📍', label: '단서 현황 초기화' },
    { key: 'NEXT_TEAM_ENTER', icon: '▶', label: '다음 팀 입장 · 오프닝' }
  ];
  const NICKS_ICON = { '복도 질서': '🚶', '입구 안내': '🧭', '소품/리셋': '🧰', '내부 대기': '⏳' };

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
        '<span class="live-motion" id="camMotionBadge">🎥 감지 대기</span>' +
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

      '<button class="cam-ops-btn" id="btnCamOps" type="button" aria-expanded="false" aria-controls="camOpsDock">🗂 운영</button>' +

      '<div class="cam-ops" id="camOpsDock" hidden aria-label="운영 패널">' +
        '<div class="cam-ops-head">' +
          '<span>🗂 운영 패널</span>' +
          '<button type="button" class="online-badge cam-ops-who" id="camWhoChip" title="접속 기기 보기">' +
            '<span class="ob-ico" aria-hidden="true">👥</span><b id="camOnlinePeople">1</b><span class="ob-t">명 접속 중</span>' +
          '</button>' +
          '<button type="button" class="cam-ops-x" id="camOpsClose">닫기</button>' +
        '</div>' +
        '<div class="cam-ops-quick" id="camOpsQuick">' +
          QUICK.map((q) => '<button class="staff-q" data-ops-quick="' + q + '">' + q + '</button>').join('') +
        '</div>' +
        '<div class="cam-ops-quick" id="camOpsOrder">' +
          ORDER.map((o) => '<button class="staff-q order-q" data-ops-order="' + o.key + '">' + o.icon + ' ' + o.label + '</button>').join('') +
        '</div>' +
        '<div class="cam-ops-row">' +
          '<input id="camOpsText" class="staff-input" placeholder="관제실·스태프에게 무전" maxlength="80">' +
          '<button class="btn btn-sm btn-blood" id="camOpsSend">전송</button>' +
        '</div>' +
        '<div class="cam-ops-row">' +
          '<button class="btn btn-sm" id="camOpsPtt">🎙 누르고 말하기</button>' +
          '<button class="btn btn-sm btn-spk" id="camOpsSpeaker">🎧 스피커</button>' +
        '</div>' +
        '<div class="cam-ops-sec">⚠️ 예비 패닉 보고 (관제실 전용)</div>' +
        '<div class="cam-ops-grid" id="camOpsPre">' +
          PRE_PANIC.map((p) => '<button class="prepanic-btn" data-ops-prepanic="' + p.key + '">' +
            '<b>' + p.icon + '</b><span>' + p.label + '</span></button>').join('') +
        '</div>' +
        '<div class="cam-ops-sec">🔐 총괄 승인 요청</div>' +
        '<div class="cam-ops-grid" id="camOpsApr">' +
          GATED.map((g) => '<button class="approve-btn" data-ops-approve="' + g.key + '">' +
            '<b>' + g.icon + '</b><span>' + g.label + ' 요청</span></button>').join('') +
        '</div>' +
        '<div class="apr-pending" id="camOpsPending"></div>' +
        '<ul class="ops-log-list" id="camOpsLog" aria-label="통합 운영 로그"></ul>' +
      '</div>' +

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

      '<div class="stealth" id="stealth" hidden aria-label="위장 화면 · 아무 곳이나 탭하면 돌아갑니다">' +
        '<div class="stealth-clock" id="stealthClock" hidden></div>' +
        '<div class="stealth-sub" id="stealthSub" hidden></div>' +
        '<div class="stealth-tap" hidden></div>' +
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
    const spk = () => {
      EO.Sound.testSpeaker(st.cam + '번 폰 스피커 연결 확인');
      EO.Sound.arm();
      if (EO.refreshSpeakerPanels) EO.refreshSpeakerPanels('✅ 연결 완료 · 원격 재생 대기 중');
      refreshSpkState();
    };
    if ($('#btnSpeaker')) $('#btnSpeaker').addEventListener('click', spk);

    // 🔊 스피커 연결 패널 (대기 / 생중계) · setSinkId 지원 시 출력 스피커 선택 표시
    EO.bindSpeakerPanel('#camNode [data-spk="cam-idle"]', {
      testText: st.cam + '번 폰 스피커 연결 확인', volume: 0.95,
      onArm: () => { keepAwake(); refreshSpkState(); }
    });
    EO.bindSpeakerPanel('#camNode [data-spk="cam-live"]', {
      testText: st.cam + '번 폰 스피커 연결 확인', volume: 0.95,
      onArm: () => { keepAwake(); refreshSpkState(); EO.refreshSpeakerPanels(); }
    });
    const only = $('#btnSpeakerOnly');
    if (only) {
      only.addEventListener('click', async () => {
        st.speakerOnly = true;
        await EO.Sound.arm();
        EO.Sound.setVolume(0.95);
        if (EO.refreshSpeakerPanels) EO.refreshSpeakerPanels('✅ 연결 완료 · 원격 재생 대기 중');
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
    // 클릭 이벤트 객체가 임계값으로 들어가지 않도록 감싼다 (슬라이더 기준값이 그대로 쓰이게)
    if (nStart) nStart.addEventListener('click', () => startNoise());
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

    // 🗂 운영 패널 — 카메라 화면을 가리지 않는 접이식 패널
    $('#btnCamOps').addEventListener('click', (e) => { e.stopPropagation(); toggleOps(); });
    $('#camOpsClose').addEventListener('click', closeOps);
    $('#camWhoChip').addEventListener('click', () => {
      const list = onlineList();
      EO.toast('👥 접속 중 ' + list.length + '기기 · ' + list.map(devLabel).join(' · '), { ms: 4000 });
    });
    EO.$$('#camOpsQuick [data-ops-quick]').forEach((b) => {
      b.addEventListener('click', () => sendOps(b.dataset.opsQuick));
    });
    EO.$$('#camOpsOrder [data-ops-order]').forEach((b) => {
      b.addEventListener('click', () => {
        const o = ORDER.find((x) => x.key === b.dataset.opsOrder);
        if (o) { sendOps(o.label); EO.toast(o.icon + ' ' + o.label + ' · 무전 전송', { ms: 2600 }); }
      });
    });
    $('#camOpsSend').addEventListener('click', () => {
      const inp = $('#camOpsText');
      const t = (inp.value || '').trim();
      if (!t) { EO.toast('보낼 메시지를 입력하세요'); inp.focus(); return; }
      sendOps(t);
      inp.value = '';
    });
    $('#camOpsText').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); $('#camOpsSend').click(); }
    });
    $('#camOpsSpeaker').addEventListener('click', () => {
      EO.Sound.arm();
      EO.Sound.testSpeaker(st.cam + '번 폰 스피커 연결 확인');
    });
    EO.$$('#camOpsPre [data-ops-prepanic]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = PRE_PANIC.find((x) => x.key === b.dataset.opsPrepanic);
        if (p) sendOpsPrePanic(p);
      });
    });
    EO.$$('#camOpsApr [data-ops-approve]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = GATED.find((x) => x.key === b.dataset.opsApprove);
        if (g) requestOpsApproval(g.key, g.label);
      });
    });
    const ptt = $('#camOpsPtt');
    ['pointerdown'].forEach((ev) => ptt.addEventListener(ev, (e) => { e.preventDefault(); startCamTalk(); }));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => ptt.addEventListener(ev, () => stopCamTalk()));

    // 화면 터치하면 조작부가 다시 보인다
    $('#live').addEventListener('pointerdown', () => reveal());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && st.armed) keepAwake();
    });
  }

  function startBus() {
    bus = EO.Bus;
    bus.payload = { cam: st.cam, label: 'CAM ' + st.cam };
    bus.on('status', onBusStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('sig', onSignal);
    bus.on('up', () => {
      // 지금 이 폰의 움직임 설정을 함께 알려 관제실이 어긋남 없이 맞출 수 있게 한다
      bus.pub('s', { k: 'hello', role: st.role, motion: { enabled: !!motion.cfg, threshold: motion.threshold } });
      requestSync();   // 재접속하면 ROOM_STATE(타이머·로그·단서) 복구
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
    if (msg.k === 'sync_state') {
      if (msg.target && bus && msg.target !== bus.clientId) return;
      applyRoomState(msg.state);
      return;
    }
    if (msg.k === 'ops_log') {
      if (!st.opsOpen && !st.chatOpen) return;   // 패널이 닫혀 있으면 조용히
      if (msg.entry && EO.OpsLog.mergeAndSaveLog(st.room, [msg.entry]).added) renderOpsLog();
      return;
    }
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
    } else if (msg.k === 'health_ping') {
      // 🩺 전 기기 헬스체크 — 배터리·오디오·마이크·MQTT 를 사실대로 보고한다
      requestHealth(msg.from || '관제실');
    } else if (msg.k === 'motion_cfg') {
      if (!targeted(msg.target)) return;
      applyMotionCfg(msg);          // 켜짐/꺼짐 + 감도(threshold) + 효과음까지 함께 반영
    } else if (msg.k === 'wiretap' && (!msg.record || msg.record === st.role)) {
      startWiretap(msg);
    } else if (msg.k === 'wiretap_audio' && msg.to === st.role) {
      playWiretapLater(msg);
    } else if (msg.k === 'snapreq') {
      if (msg.cam && msg.cam !== st.cam) return;
      // 관제실이 실제 화면을 못 받아서 요청한 것이므로, 영상이 살아남는 것과 무관하게 계속 보낸다
      if (msg.force) snap.ctlForce = true;
      // 📢 스태프 화면 요청 — 스태프가 보고 있는 동안은 snapoff 가 와도 송출을 유지한다
      if (msg.from === 'staff') st.staffSnapUntil = Date.now() + STAFF_SNAP_MS;
      startSnap(true);
    } else if (msg.k === 'snapoff') {
      if (msg.cam && msg.cam !== st.cam) return;
      // 관제실이 스냅샷 모드를 끄면 20초 동안 자동 재개도 멈춘다
      snap.ctlForce = false;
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
    } else if (msg.k === 'noise_alert') {
      // 👻 다른 폰이 감지한 소음 초과 — 이 폰 화면에도 귀신 문 두드림이 같이 터진다
      if (st.role === 'drawer') return;                       // 서랍 폰은 암전 유지
      if (msg.cam && msg.cam === st.cam) return;             // 내가 보낸 경보는 이미 내 화면에서 터졌다
      fireNoiseScare(msg.volume, 'peer' + (msg.cam || ''));
    } else if (msg.k === 'noise_cfg') {
      if (!targeted(msg.target)) return;
      if (msg.threshold) EO.Noise.threshold = msg.threshold;
      if (msg.enabled) startNoise(msg.threshold);
      else stopNoise();
    } else if (msg.k === 'cctv_ghost') {
      // 👁️ 관제실에서 고른 기기( TV / CAM 1~3 / 전체 )에만 빈 허공 생체감지
      if (!targeted(msg.target)) return;
      setCamCctv(msg.on !== false, msg.spot);
    } else if (msg.k === 'tv_saw') {
      // 🤡 쏘우 빌리 인형 — 이 폰 화면에도 풀스크린으로
      if (!targeted(msg.target)) return;
      camSawStart(msg);
    } else if (msg.k === 'tv_saw_speak') {
      if (!targeted(msg.target)) return;
      camSawSpeak(msg);
    } else if (msg.k === 'tv_saw_voice') {
      if (!targeted(msg.target)) return;
      camSawVoice(msg);
    } else if (msg.k === 'tv_saw_glitch') {
      if (!targeted(msg.target)) return;
      camSawGlitch(msg);
    } else if (msg.k === 'tv_saw_stop') {
      if (!targeted(msg.target)) return;
      EO.Visual.sawStop();
      EO.Visual.blackoutOff();
      global.__EO_CAM_SAW = { active: false, at: Date.now() };
    }
  }

  function onPresence(msg, cid) {
    st.devices[cid] = { role: msg.role, at: Date.now(), label: msg.label || '' };
    renderWho();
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
    return !t || t === 'all' || t === st.role || (!!bus && t === bus.clientId);
  }

  function applyFx(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.kind === 'sound') EO.Sound.play(msg.sound, { loop: !!msg.loop });
    else if (msg.kind === 'flash') EO.Visual.flash(layer);
    else if (msg.kind === 'footstep') EO.Sound.footstep(msg.volume);
    else if (msg.kind === 'strobe') EO.Visual.strobe(layer, msg.pattern, st.stream);
    else if (msg.kind === 'glitch') EO.Visual.glitch(layer);
    else if (msg.kind === 'blackout') EO.Visual.blackout(layer, (msg.dur === undefined || msg.dur === null) ? 4500 : msg.dur);
    else if (msg.kind === 'blackout_off') EO.Visual.blackoutOff();
    else if (msg.kind === 'alert') { EO.Visual.alert(layer, '긴급 경고'); EO.Sound.play('siren'); }
    else if (msg.kind === 'ghost') EO.Visual.ghost(layer, msg.ghost || msg.art || 'noise_ghost', { ms: msg.ms });
    else if (msg.kind === 'ghost_off') EO.Visual.ghostOff();
    else if (msg.kind === 'whisper_name') EO.Sound.whisperName(msg.name, { text: msg.text });
    else if (msg.kind === 'tinnitus') EO.Sound.tinnitusDrop({ seconds: msg.seconds });
    else if (msg.kind === 'clock_warp') EO.Sound.clockWarp();
    else if (msg.kind === 'breath_pan') EO.Sound.breathPan(msg.pan);
    else if (msg.kind === 'battery_die') EO.Visual.batteryDie({ stepMs: msg.stepMs });
    else if (msg.kind === 'battery_die_off') EO.Visual.batteryDieOff();
    else if (msg.kind === 'saw') EO.Visual.saw({ names: msg.names, name: msg.name, speak: msg.speak, ms: msg.ms, blackout: msg.blackout });
    else if (msg.kind === 'saw_stop') EO.Visual.sawStop();
    else if (msg.kind === 'cctv') EO.Visual.cctv(msg.on !== false);
    else if (msg.kind === 'silhouette') EO.Visual.silhouette(msg.step || 0);
    else if (msg.kind === 'timer_runaway') { /* TV 전용 */ }
    else if (msg.kind === 'stop') { EO.Sound.stop(); EO.Visual.clearAll(layer); }
  }

  /* ---------------- 🩺 헬스체크 회신 ---------------- */

  function requestHealth(from) {
    if (!EO.Health || !bus) return;
    EO.Health.report(st.role, {
      label: 'CAM ' + st.cam,
      cam: st.cam,
      armed: !!st.armed,
      link: st.link,
      askedBy: from || ''
    }).then((rep) => {
      if (bus) bus.pub('s', Object.assign({ k: 'health_pong' }, rep));
    }).catch(() => { /* 무시 */ });
  }

  /* ---------------- 🎥 움직임 감지 ---------------- */

  // 테스트·화면이 읽는 감지 상태를 한 곳에서 만든다 (전역이 실제 상태와 어긋나지 않게)
  function publishMotionState() {
    const s = {
      on: !!(motion.on && motion.cfg), cfg: !!motion.cfg, cam: st.cam,
      cooldown: motion.cooldown, alerts: motion.alerts, frames: motion.frames,
      level: Math.round(motion.level * 10) / 10, threshold: motion.threshold,
      sound: motion.sound, at: motion.at || 0
    };
    global.__EO_CAM_MOTION = s;
    return s;
  }

  // 관제실 모듈의 motion_cfg 와 ROOM_STATE 의 motionCfg 가 같은 모양이므로 한 함수로 처리한다
  function applyMotionCfg(cfg) {
    if (!cfg || typeof cfg !== 'object') return motion.cfg;
    const thr = Number(cfg.threshold);
    if (isFinite(thr) && thr > 0) motion.threshold = Math.max(0.5, Math.min(40, thr));
    if (cfg.sound) motion.sound = String(cfg.sound);
    return setMotion(cfg.enabled !== false);
  }

  function setMotion(on) {
    motion.cfg = !!on;
    global.__EO_CAM_MOTION_CFG = { cam: st.cam, enabled: motion.cfg, threshold: motion.threshold, sound: motion.sound };
    if (motion.cfg && st.armed) startMotion();
    else if (!motion.cfg) stopMotion();
    else publishMotionState();          // 켜짐 · 아직 카메라 시작 전
    renderMotionBadge();
    return motion.cfg;
  }

  function startMotion() {
    if (motion.timer) { publishMotionState(); renderMotionBadge(); return true; }
    if (!motion.cv) {
      motion.cv = document.createElement('canvas');
      motion.cv.width = MOTION_W;
      motion.cv.height = MOTION_H;
      motion.ctx = motion.cv.getContext('2d', { willReadFrequently: true });
    }
    motion.prev = null;
    motion.prevPct = 0;
    motion.on = true;
    motion.timer = setInterval(sampleMotion, 500);
    publishMotionState();
    renderMotionBadge();
    return true;
  }

  function stopMotion() {
    clearInterval(motion.timer);
    motion.timer = 0;
    motion.on = false;
    motion.prev = null;
    motion.prevPct = 0;
    motion.level = 0;
    publishMotionState();
    renderMotionBadge();
    return true;
  }

  // 🔁 selfView 가 멈춰 있으면(백그라운드 전환·iOS 일시정지) 스트림이 살아 있는 한 다시 재생시킨다
  function reviveSelfView(v) {
    if (!v || !st.stream) return false;
    let alive = false;
    try { alive = st.stream.getVideoTracks().some((t) => t.readyState === 'live'); } catch (e) { alive = false; }
    if (!alive) return false;
    if (v.srcObject !== st.stream) {
      try { v.srcObject = st.stream; } catch (e) { /* 무시 */ }
    }
    try {
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* 무시 */ });
    } catch (e) { /* 무시 */ }
    motion.revived++;
    global.__EO_CAM_MOTION_REVIVED = motion.revived;
    return true;
  }

  function sampleMotion() {
    const v = EO.$('#selfView');
    if (!v || !motion.ctx) return 0;
    // 정지·미준비 상태(readyState < 2, paused)면 재생을 다시 시도한다
    if (v.paused || v.readyState < 2 || !v.videoWidth) {
      reviveSelfView(v);
      return 0;
    }
    try {
      motion.ctx.drawImage(v, 0, 0, MOTION_W, MOTION_H);
    } catch (e) { return 0; }
    motion.frames++;
    let data;
    try { data = motion.ctx.getImageData(0, 0, MOTION_W, MOTION_H).data; } catch (e) { return 0; }
    const n = MOTION_W * MOTION_H;
    if (!motion.prev || motion.prev.length !== data.length) {
      motion.prev = new Uint8ClampedArray(data);
      motion.prevPct = 0;
      publishMotionState();
      renderMotionBadge();
      return 0;
    }
    let changed = 0;
    const prev = motion.prev;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const a = (data[o] + data[o + 1] + data[o + 2]) / 3;
      const b = (prev[o] + prev[o + 1] + prev[o + 2]) / 3;
      if (Math.abs(a - b) > MOTION_PIX) changed++;
    }
    motion.prev = new Uint8ClampedArray(data);
    const pct = Math.round((changed / n) * 1000) / 10;
    const prevPct = motion.prevPct;
    motion.prevPct = pct;
    motion.level = pct;
    const now = Date.now();
    // 한 프레임이 확실히 크게 바뀌었거나(≥3.0%), 임계값을 2프레임 연속 넘었을 때만 경보 — 노이즈 오탐 방지
    const strong = pct >= Math.max(motion.threshold, MOTION_SINGLE_MIN);
    const steady = pct >= motion.threshold && prevPct >= motion.threshold;
    if ((strong || steady) && now - motion.last > motion.cooldown) {
      motion.last = now;
      motion.at = now;
      motion.alerts++;
      global.__EO_CAM_MOTION_LAST = { cam: st.cam, level: pct, at: now, alerts: motion.alerts };
      if (bus && bus.connected) bus.pub('s', { k: 'motion_alert', cam: st.cam, level: pct, at: now });
    }
    publishMotionState();
    renderMotionBadge();
    return pct;
  }

  // 📱 CAM 폰 화면의 움직임 상태 배지 — 꺼짐 / 감지 n.n% / 🚨 움직임!
  function renderMotionBadge() {
    const el = EO.$('#camMotionBadge');
    if (!el) return null;
    const lv = Math.round(motion.level * 10) / 10;
    const hot = !!(motion.cfg && motion.at && Date.now() - motion.at < MOTION_BADGE_MS);
    let text, cls;
    if (!motion.cfg) { text = '🎥 감지 꺼짐'; cls = 'live-motion'; }
    else if (hot) { text = '🚨 움직임! ' + lv.toFixed(1) + '%'; cls = 'live-motion hot'; }
    else if (motion.on) { text = '🎥 감지 ' + lv.toFixed(1) + '%'; cls = 'live-motion on'; }
    else { text = '🎥 감지 대기'; cls = 'live-motion on'; }
    // 바뀔 때만 DOM 을 건드린다 (500ms 마다 레이아웃을 다시 계산하지 않게)
    if (el.textContent !== text) el.textContent = text;
    if (el.className !== cls) el.className = cls;
    global.__EO_CAM_MOTION_BADGE = { text: text, level: lv, cfg: !!motion.cfg, on: !!motion.on, hot: hot, at: motion.at || 0 };
    return text;
  }

  /* ---------------- 👁️ CCTV 생체감지 · 🤡 쏘우(빌리) — 관제실에서 이 폰으로 송출 ---------------- */

  // 👁️ 빈 허공 생체감지 — TV 와 같은 오버레이(추적 박스 + 페이크 AI 라벨)를 카메라 화면 위에
  function setCamCctv(on, spot) {
    if (on) EO.Visual.cctv(true, { spot: spot || 0 });
    else EO.Visual.cctvOff();
    global.__EO_CAM_CCTV = { on: !!on, spot: spot || 0, at: Date.now() };
    return !!on;
  }

  // 🤡 화면만 띄우고 절대 스스로 말하지 않는다 (발화는 tv_saw_speak 로만)
  function camSawStart(msg) {
    msg = msg || {};
    EO.Visual.saw({
      names: Array.isArray(msg.names) ? msg.names : [],
      name: msg.name || '',
      text: msg.text || '',
      blackout: msg.blackout !== false
    });
    global.__EO_CAM_SAW = {
      active: true, names: (msg.names || []).slice(), name: msg.name || '',
      at: Date.now(), spoke: false
    };
  }

  function camSawSpeak(msg) {
    msg = msg || {};
    const text = msg.text === undefined || msg.text === null ? '' : String(msg.text);
    if (!EO.Visual.sawOn()) {
      camSawStart({ names: (global.__EO_CAM_SAW || {}).names || [], name: msg.name || '', blackout: msg.blackout !== false });
    }
    const r = EO.Visual.sawSpeak(text);
    global.__EO_CAM_SAW_SPEAK = { text: text, ok: !!r, at: Date.now() };
    if (global.__EO_CAM_SAW) { global.__EO_CAM_SAW.spoke = true; global.__EO_CAM_SAW.lastText = text; }
    return r;
  }

  function camSawVoice(msg) {
    msg = msg || {};
    if (!EO.Visual.sawOn()) {
      camSawStart({ names: (global.__EO_CAM_SAW || {}).names || [], name: msg.name || '', blackout: msg.blackout !== false });
    }
    const r = EO.Visual.sawVoice({ text: msg.text || '안녕하신가.' });
    global.__EO_CAM_SAW_VOICE = { ok: !!r, at: Date.now() };
    if (global.__EO_CAM_SAW) global.__EO_CAM_SAW.spoke = true;
    return r;
  }

  function camSawGlitch(msg) {
    if (!EO.Visual.sawOn()) return false;
    const r = EO.Visual.sawGlitch({ blackout: !msg || msg.blackout !== false });
    global.__EO_CAM_SAW_GLITCH = { ok: !!r, at: Date.now() };
    return r;
  }

  /* ---------------- 🎙 도청 에코 (3초 녹음 → 5초 뒤 다른 기기에서 재생) ---------------- */

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      try {
        const r = new FileReader();
        r.onload = () => {
          const s = String(r.result || '');
          resolve(s.indexOf(',') >= 0 ? s.slice(s.indexOf(',') + 1) : s);
        };
        r.onerror = () => reject(r.error || new Error('read-fail'));
        r.readAsDataURL(blob);
      } catch (e) { reject(e); }
    });
  }

  function pickRecMime() {
    try {
      const cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      for (let i = 0; i < cands.length; i++) {
        if (global.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(cands[i])) return cands[i];
      }
    } catch (e) { /* 무시 */ }
    return '';
  }

  async function startWiretap(msg) {
    const to = msg.to || 'cam3';
    const ms = Math.max(500, Math.min(6000, Number(msg.ms) || 3000));
    const at = Date.now();
    global.__EO_WIRETAP = { phase: 'requesting', from: st.role, to: to, ms: ms, at: at };
    try {
      if (EO.recordSession) EO.recordSession();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no-getusermedia');
      if (typeof global.MediaRecorder !== 'function') throw new Error('no-mediarecorder');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickRecMime();
      const chunks = [];
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      global.__EO_WIRETAP = { phase: 'recording', from: st.role, to: to, ms: ms, at: at, mime: mr.mimeType || mime };
      mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* 무시 */ }
        const blob = new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' });
        blobToBase64(blob).then((b64) => {
          if (!bus) return;
          bus.pub('s', {
            k: 'wiretap_audio', to: to, from: st.role, mime: blob.type || 'audio/webm',
            data: b64, delay: Number(msg.delay) || 5000, ms: ms
          });
          global.__EO_WIRETAP = {
            phase: 'sent', from: st.role, to: to, ms: ms, bytes: blob.size,
            mime: blob.type || 'audio/webm', delay: Number(msg.delay) || 5000, at: Date.now()
          };
          EO.toast('🎙 ' + Math.round(ms / 1000) + '초 녹음 완료 · 5초 뒤 ' + to.toUpperCase() + '에서 재생', { ms: 3200 });
        }).catch(() => { /* 무시 */ });
      };
      mr.start();
      setTimeout(() => { try { if (mr.state !== 'inactive') mr.stop(); } catch (e) { /* 무시 */ } }, ms);
    } catch (e) {
      if (EO.micError) EO.micError('wiretap', e);
      const reason = (e && e.name) || 'error';
      global.__EO_WIRETAP = { phase: 'fail', from: st.role, to: to, reason: reason, at: Date.now() };
      if (bus) bus.pub('s', { k: 'wiretap_fail', from: st.role, to: to, reason: reason });
      EO.toast('🎙 도청 녹음을 시작할 수 없어요 · 마이크 권한을 확인해 주세요 (' + reason + ')', { tone: 'warn', ms: 4600 });
    }
  }

  function playWiretapLater(msg) {
    const delay = Math.max(0, Number(msg.delay) || 5000);
    global.__EO_WIRETAP_IN = { from: msg.from || '', to: st.role, delay: delay, at: Date.now(), bytes: String(msg.data || '').length };
    EO.toast('🎙 ' + delay / 1000 + '초 뒤 등 뒤에서 목소리가 들립니다…', { ms: 2600 });
    setTimeout(() => {
      const ok = EO.Sound.playWiretap(msg.data, msg.mime, {});
      global.__EO_WIRETAP_IN.doneAt = Date.now();
      global.__EO_WIRETAP_IN.played = !!ok;
    }, delay);
  }

  /* ---------------- 🤫 소음 감지기 ---------------- */

  // 👻 소음 초과 연출 — 이 폰 화면 가득 귀신 문 두드림 + 비명·문 치는 소리
  //   내 마이크가 감지했든, 같은 룸의 다른 폰이 감지했든 똑같이 한 번만 터뜨린다.
  let noiseScareAt = 0;
  function fireNoiseScare(volume, from) {
    const now = Date.now();
    if (now - noiseScareAt < 1200) {   // 내 감지 + 같은 순간의 경보가 겹치지 않게
      global.__EO_NOISE_SCARE_SKIP = (global.__EO_NOISE_SCARE_SKIP || 0) + 1;
      return false;
    }
    noiseScareAt = now;
    EO.Visual.noiseScare(EO.$('#fxLayer'));
    EO.Sound.noiseScare();
    EO.haptic([70, 40, 70, 40, 140]);
    global.__EO_CAM_NOISE_SCARE = { cam: st.cam, volume: volume || 0, from: from || '', at: now };
    return true;
  }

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
      fireNoiseScare(v, 'self');   // 👻 감지한 이 폰 화면에서도 즉시 터뜨린다
    };
    const ok = await EO.Noise.start(thr);
    if (!ok) { EO.toast(micFailText('noise'), { tone: 'warn', ms: 5600 }); return false; }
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
    if (st.armed) scheduleHide(HUD_TAP_MS);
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

  /* ---------------- 🗂 운영 패널 (스태프와 같은 무전·보고) ---------------- */

  function toggleOps() {
    if (st.opsOpen) closeOps();
    else openOps();
  }

  function openOps() {
    const d = EO.$('#camOpsDock');
    if (!d) return;
    d.hidden = false;
    st.opsOpen = true;
    const b = EO.$('#btnCamOps');
    if (b) { b.classList.add('on'); b.setAttribute('aria-expanded', 'true'); }
    if (!st.opsBound) {
      st.opsBound = true;
      if (bus) {
        bus.on('stf', onOpsStf);
        if (bus.joinStaff) bus.joinStaff();   // 무전 수신 채널 합류
      }
    }
    requestSync();
    renderOpsLog();
    renderApprovals();
    renderWho();
    global.__EO_CAM_OPS = true;
  }

  function closeOps() {
    const d = EO.$('#camOpsDock');
    if (d) d.hidden = true;
    st.opsOpen = false;
    const b = EO.$('#btnCamOps');
    if (b) { b.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); }
    global.__EO_CAM_OPS = false;
    if (st.armed) scheduleHide(HUD_TAP_MS);
  }

  function requestSync() {
    if (!bus || !bus.connected) return false;
    bus.pub('s', { k: 'sync_req', from: bus.clientId, role: st.role, cam: st.cam });
    global.__EO_SYNC_SENT = (global.__EO_SYNC_SENT || 0) + 1;
    return true;
  }

  function renderOpsLog() {
    if (!EO.OpsLog) return 0;
    return EO.OpsLog.renderOpsLogs('#camOpsLog', st.room, {
      limit: 60,
      empty: '아직 기록이 없어요'
    });
  }

  function applyRoomState(state) {
    if (!state || typeof state !== 'object') return;
    st.roomState = state;
    st.syncAt = Date.now();
    if (state.timer) {
      const t = state.timer;
      const remain = t.isRunning && t.endTime ? Math.max(0, t.endTime - Date.now()) : Math.max(0, Number(t.remainingMs) || 0);
      st.timer.apply({
        t: remain,
        run: !!t.isRunning,
        total: Math.max(60000, (Number(t.durationSec) || 600) * 1000),
        ts: Date.now()
      });
      renderTimer();
    }
    if (typeof state.currentZone === 'number') {
      st.step = Math.max(1, Math.min(6, state.currentZone));
      if (Array.isArray(state.zoneDone) && state.zoneDone.length === 6) st.done = state.zoneDone.slice();
      renderArea();
    }
    if (Array.isArray(state.chatLogs) && state.chatLogs.length) {
      const r = EO.OpsLog.mergeAndSaveLog(st.room, state.chatLogs);
      if (r.added) { renderOpsLog(); if (st.chatOpen) renderChat(); }
    }
    // 🎥 관제실보다 늦게 접속한 폰에도 움직임 설정을 그대로 반영한다
    if (state.motionCfg && typeof state.motionCfg === 'object') applyMotionCfg(state.motionCfg);
    global.__EO_ROOM_STATE = state;
  }

  // 접속 인원·닉네임 칩
  function onlineList() {
    const now = Date.now();
    const list = [{ role: st.role, self: true, label: 'CAM ' + st.cam }];
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (d && now - d.at < 15000) list.push(d);
    });
    return list;
  }

  function devLabel(d) {
    const r = (d && d.role) || '';
    if (r === 'staff') return d.label || '스태프';
    if (r === 'control') return '관제실';
    if (r === 'tv') return 'TV';
    if (r === 'clue') return '단서 폰';
    if (r === 'drawer') return '서랍 폰';
    const m = /^cam([123])$/.exec(r);
    if (m) return (d && d.label) || ('CAM ' + m[1]);
    return (d && d.label) || r || '기기';
  }

  function renderWho() {
    const n = onlineList().length;
    const b = EO.$('#camOnlinePeople');
    if (b) b.textContent = String(n);
    const chip = EO.$('#camWhoChip');
    if (chip) chip.title = '👥 접속 중 ' + n + '기기 · ' + onlineList().map(devLabel).join(' · ');
    global.__EO_CAM_ONLINE = n;
  }

  // 무전 전송 (운영 패널)
  function sendOps(text) {
    const body = String(text || '').trim();
    if (!body) { EO.toast('보낼 메시지를 입력하세요'); return null; }
    if (!bus) return null;
    const from = 'CAM ' + st.cam;
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const entry = { id: id, kind: 'text', text: body, from: from, at: Date.now(), dir: 'out' };
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, from: from, role: st.role, target: 'all', id: id });
    EO.Chat.add(st.room, entry);
    if (st.chatOpen) renderChat();
    EO.OpsLog.emit(st.room, { id: id, actor: from, text: body, category: 'staff', ts: entry.at });
    renderOpsLog();
    EO.haptic(10);
    global.__EO_CAM_OPS_SENT = { id: id, text: body, at: entry.at };
    return entry;
  }

  function sendOpsPrePanic(p) {
    const from = 'CAM ' + st.cam;
    if (bus) bus.pub('stf', { k: 'pre_panic', sender: from, reason: p.icon + ' ' + p.label, time: Date.now() });
    EO.OpsLog.emit(st.room, { actor: from, text: '⚠️ 예비 패닉 요청 · ' + p.icon + ' ' + p.label, category: 'panic' });
    renderOpsLog();
    EO.toast('⚠️ 관제실에 예비 패닉을 보고했어요 · 지시를 기다리세요', { tone: 'warn', ms: 4200 });
    EO.haptic([30, 60, 30]);
    global.__EO_CAM_PRE_PANIC = { key: p.key, reason: p.icon + ' ' + p.label, sender: from, at: Date.now() };
  }

  function requestOpsApproval(key, label) {
    const from = 'CAM ' + st.cam;
    const reqId = 'aq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    st.approvals[reqId] = { key: key, label: label, at: Date.now() };
    if (bus) bus.pub('stf', { k: 'approval_req', reqId: reqId, actionKey: key, actionLabel: label, sender: from, time: Date.now() });
    EO.OpsLog.emit(st.room, { actor: from, text: '🔐 총괄 승인 요청 · ' + label, category: 'system' });
    renderOpsLog();
    renderApprovals();
    EO.toast('⏳ [' + label + '] 총괄 허락 대기 중...', { tone: 'warn', ms: 4200 });
    global.__EO_CAM_APPROVAL = { reqId: reqId, key: key, label: label, sender: from };
  }

  function onOpsApprovalRes(msg) {
    const p = st.approvals[msg.reqId];
    if (!p) return;
    delete st.approvals[msg.reqId];
    renderApprovals();
    const text = msg.approved
      ? '✅ [' + p.label + '] 총괄이 허락해서 실행됐습니다!'
      : '❌ [' + p.label + '] 총괄이 보류(거절)했습니다.';
    EO.toast(text, { tone: msg.approved ? undefined : 'warn', ms: 4200 });
    global.__EO_CAM_APPROVAL_RES = { reqId: msg.reqId, approved: !!msg.approved, key: p.key };
  }

  function renderApprovals() {
    const box = EO.$('#camOpsPending');
    if (!box) return;
    const keys = Object.keys(st.approvals);
    if (!keys.length) { box.innerHTML = ''; return; }
    box.innerHTML = keys.map((id) => {
      const p = st.approvals[id];
      const d = new Date(p.at);
      const t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return '<div class="apr-pending-row" data-req="' + id + '">⏳ ' + esc(p.label) +
        ' · 총괄 허락 대기 중 <time>' + t + '</time></div>';
    }).join('');
  }

  // 무전 수신 (운영 패널이 열려 있을 때만)
  function onOpsStf(msg) {
    if (!msg || !msg.k) return;
    if (msg.k === 'approval_res') { onOpsApprovalRes(msg); return; }
    if (msg.k !== 'radio') return;
    if (msg.target === 'control') return;
    if (!st.opsOpen) return;
    const from = msg.from || '무전';
    if (msg.kind === 'text' && msg.text) {
      EO.OpsLog.mergeAndSaveLog(st.room, [{ id: msg.id, actor: from, text: msg.text, category: 'staff', ts: Date.now() }]);
      renderOpsLog();
      EO.toast('📢 ' + from + ' · ' + msg.text, { ms: 5000 });
      EO.haptic([30, 50, 30]);
    } else if (msg.kind === 'voice' && msg.data) {
      EO.OpsLog.mergeAndSaveLog(st.room, [{
        id: msg.id, actor: from,
        text: '음성 무전 · ' + (Math.round((msg.dur || 0) / 100) / 10) + '초',
        category: 'staff', ts: Date.now()
      }]);
      renderOpsLog();
      EO.toast('🔊 ' + from + ' 음성 무전', { ms: 3000 });
      if (st.armed) setTimeout(() => EO.Sound.playRadio(msg.data, msg.mime), 240);
    }
  }

  function setCamPtt(on) {
    const b = EO.$('#camOpsPtt');
    if (!b) return;
    b.classList.toggle('rec', on);
    b.textContent = on ? '● 녹음 중 · 떼면 전송' : '🎙 누르고 말하기';
  }

  function startCamTalk() {
    if (EO.Radio.active) return;
    if (!EO.Radio.supported()) {
      EO.toast('이 브라우저는 녹음을 지원하지 않아요 · 메시지로 보내 주세요', { tone: 'warn' });
      return;
    }
    EO.Radio.onDone = (rec) => {
      setCamPtt(false);
      if (!rec || !rec.data) return;
      const from = 'CAM ' + st.cam;
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (bus) bus.pub('stf', { k: 'radio', kind: 'voice', mime: rec.mime, dur: rec.dur, data: rec.data, from: from, role: st.role, target: 'all', id: id });
      EO.OpsLog.emit(st.room, { id: id, actor: from, text: '음성 무전 · ' + (Math.round(rec.dur / 100) / 10) + '초', category: 'staff' });
      renderOpsLog();
      global.__EO_CAM_LAST_RADIO = { mime: rec.mime, dur: rec.dur, len: rec.data.length };
    };
    EO.Radio.onFail = () => setCamPtt(false);
    EO.Radio.start().then((ok) => {
      if (!ok) { EO.toast('마이크를 열 수 없어요 · 메시지로 보내 주세요', { tone: 'warn' }); return; }
      setCamPtt(true);
      setTimeout(() => { if (EO.Radio.active) { EO.Radio.stop(); } }, 12300);
    }).catch(() => EO.toast('마이크 권한을 확인해 주세요', { tone: 'warn' }));
  }

  function stopCamTalk() {
    if (EO.Radio.active) EO.Radio.stop();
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

  // 관제실 스냅샷 모드 또는 스태프 화면이 지금 캠을 보고 있는지
  function snapWanted() {
    return !!snap.ctlForce || Date.now() < (st.staffSnapUntil || 0);
  }

  function stopSnap(offMs, hard) {
    // 보는 사람이 남아 있으면 끄지 않는다 (관제실이 영상 복구 후 snapoff 를 보내도 유지)
    if (!hard && snapWanted()) {
      snap.forced = true;
      return false;
    }
    if (snap.timer) clearInterval(snap.timer);
    snap.timer = 0;
    snap.on = false;
    snap.forced = false;
    if (hard) { snap.ctlForce = false; st.staffSnapUntil = 0; }
    snap.offUntil = offMs ? Date.now() + offMs : 0;
    renderSnapBadge();
    return true;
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
    st.armedAt = Date.now();
    // 🎥 움직임 감지 시작 — 관제실이 꺼 두었으면 켜지 않는다 (설정은 sync_state·motion_cfg 로 계속 맞춘다)
    if (motion.cfg) startMotion();
    else publishMotionState();
    requestSync();                   // 관제실의 실제 설정(켜짐/감도)을 다시 받아 맞춘다
    renderMotionBadge();
    EO.$('#idle').hidden = true;
    EO.$('#live').hidden = false;
    keepAwake();
    updateMicBtn();
    await offer();
    // 🫥 연결이 끝나면 3.2초만 조작부를 보여 주고, 스피커가 아직이면 연결 버튼을
    //    12초 동안 찾을 수 있게 둔다 (연결이 끝나면 그때부터 3.2초)
    reveal(hudHoldMs(), 'arm');
    global.__EO_HUD_ARM = { at: Date.now(), armedAt: st.armedAt, hold: hudHoldMs() };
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
      if (EO.recordSession) EO.recordSession();   // 🎙 마이크 입력 세션으로 올린 뒤에 요청한다
      const a = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      st.audioStream = a;
      st.mic = true;
      updateMicBtn();
      await offer();
    } catch (e) {
      if (EO.micError) EO.micError('mic', e);
      EO.toast(micFailText('mic'), { tone: 'warn', ms: 5600 });
    }
  }

  // 마이크가 왜 안 열렸는지 — 권한 거부면 어디서 켜야 하는지까지 알려 준다
  function micFailText(where) {
    const err = global.__EO_MIC_ERR;
    if (err && (!where || err.where === where) && /NotAllowed/i.test(String(err.name || ''))) {
      return '마이크 권한이 꺼져 있어요 · 주소창 왼쪽 ≡ → 웹사이트 설정에서 마이크를 허용해 주세요';
    }
    return '마이크를 열 수 없어요 · 권한을 확인해 주세요';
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
    stopMotion();
    if (EO.Noise) EO.Noise.stop();
    if (EO.Tension) EO.Tension.set(0);
    closePc();
    stopSnap(0, true);
    if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; }
    if (st.audioStream) { st.audioStream.getTracks().forEach((t) => t.stop()); st.audioStream = null; }
    if (st.wakeLock) { try { st.wakeLock.release(); } catch (e) { /* 무시 */ } st.wakeLock = null; }
    EO.$('#live').hidden = true;
    EO.$('#idle').hidden = false;
    EO.$('#stealth').hidden = true;
    clearTimeout(hideTimer);
    const camNode = EO.$('#camNode');
    if (camNode) camNode.classList.remove('ui-hidden', 'hud-idle', 'spk-needed');
    global.__EO_HUD = { idle: false, at: Date.now(), speaker: speakerReady() };
    st.stealth = false;
    const node = EO.$('#camNode');
    if (node) node.classList.remove('is-stealth');
    document.body.classList.remove('cam-stealth');
    global.__EO_CAM_STEALTH = false;
    st.link = 'idle';
    renderLink();
  }

  function refreshSpkState() {
    const badge = EO.$('#armedBadge');
    if (badge && st.speakerOnly) badge.textContent = '🔊 스피커 전용 · 수신 대기';
    global.__EO_SPEAKER_ONLY = !!st.speakerOnly;
    // 스피커까지 연결됐으면 조작부를 더 붙들고 있지 않다 (3.2초 뒤 깔끔하게)
    syncHudSpeaker();
    if (st.armed && speakerReady() && hudReason === 'arm' && !hudIdle()) {
      hudReason = 'spk';
      scheduleHide(HUD_ARM_MS);
    }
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
    // 위장 중에는 운영 버튼·무전 서랍·효과 레이어까지 모두 가려 순수 검은 화면을 만든다
    const node = EO.$('#camNode');
    if (node) node.classList.toggle('is-stealth', !!on);
    document.body.classList.toggle('cam-stealth', !!on);
    global.__EO_CAM_STEALTH = !!on;
    if (on) renderStealth();
    else if (st.armed) reveal();   // 위장에서 돌아오면 조작부를 5초 보여 준다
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
    renderMotionBadge();
    hudTick();
    // 스태프가 보기를 끝냈으면 원래 동작(WebRTC 복구 시 스냅샷 종료)으로 돌아간다
    if (snap.forced && !snapWanted()) snap.forced = false;
    // WebRTC가 5초 안에 붙지 않으면 스냅샷 폴백을 시작한다
    if (st.armed) {
      if (st.link === 'live' && !snap.forced) {
        if (snap.on) stopSnap();
      } else if (st.link !== 'live' && st.offerAt && Date.now() - st.offerAt > 5000 && !snap.on && Date.now() > (snap.offUntil || 0)) {
        startSnap(false);
      }
    } else if (snap.on) {
      stopSnap(0, true);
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

  /* ---------------- 🫥 조작부 자동 숨김 (hud-idle) ---------------- */

  function hudNode() { return EO.$('#camNode'); }

  // 스피커(오디오 잠금)가 실제로 풀렸는지 — 아직이면 연결 버튼을 남겨 둔다
  function speakerReady() { return !!(EO.Sound && EO.Sound.armed); }

  // 조작부를 보여 주는 시간 — 스피커 연결 전에는 연결 버튼을 찾을 시간을 넉넉히 준다
  function hudHoldMs() { return speakerReady() ? HUD_ARM_MS : HUD_SPK_WAIT_MS; }

  function hudIdle() {
    const node = hudNode();
    return !!(node && node.classList.contains('ui-hidden'));
  }

  // 스피커가 연결되기 전에는 [🔊 스피커 연결] 버튼만 남긴다 (연결되면 그것도 사라진다)
  function syncHudSpeaker() {
    const node = hudNode();
    if (!node) return false;
    node.classList.toggle('spk-needed', !speakerReady());
    return !speakerReady();
  }

  function showHud() {
    const node = hudNode();
    if (!node) return false;
    node.classList.remove('ui-hidden');
    node.classList.remove('hud-idle');
    syncHudSpeaker();
    global.__EO_HUD = { idle: false, at: Date.now(), speaker: speakerReady() };
    return true;
  }

  function hideHud() {
    const node = hudNode();
    if (!node) return false;
    syncHudSpeaker();
    node.classList.add('ui-hidden');
    node.classList.add('hud-idle');
    global.__EO_HUD = { idle: true, at: Date.now(), speaker: speakerReady() };
    return true;
  }

  // 화면을 한 번 탭하면 조작부가 다시 보이고, 기본 5초 뒤 스스로 사라진다
  function reveal(ms, reason) {
    const hold = typeof ms === 'number' && ms > 0 ? ms : HUD_TAP_MS;
    EO.Sound.prime();
    hudReason = reason || 'tap';
    showHud();
    scheduleHide(hold);
    return true;
  }

  function scheduleHide(ms) {
    clearTimeout(hideTimer);
    const wait = typeof ms === 'number' && ms > 0 ? ms : hudHoldMs();
    hudHoldUntil = Date.now() + wait;
    hideTimer = setTimeout(hideNow, wait);
    return wait;
  }

  // 지금 숨겨도 되는지 — 조작부를 쓰는 중(운영 패널·무전·소음 감지)에는 가리지 않는다
  function hudBusy() {
    if (st.opsOpen || st.chatOpen) return true;
    const nz = EO.$('#noiseCard');
    return !!(nz && !nz.hidden);
  }

  function hideNow() {
    if (!st.armed || st.stealth) return false;
    if (hudBusy()) { hudHoldUntil = Date.now() + HUD_TAP_MS; scheduleHide(HUD_TAP_MS); return false; }
    return hideHud();
  }

  // 1초마다 — 스피커 연결이 늦게 끝나면 남은 시간을 3.2초로 당긴다
  function hudTick() {
    const node = hudNode();
    if (!node) return;
    if (!st.armed) { node.classList.remove('spk-needed'); return; }
    syncHudSpeaker();
    if (hudIdle()) return;
    // 연결 직후 창(arm)에서 스피커까지 끝났으면 남은 시간을 3.2초로 당긴다
    // (탭으로 연 조작부는 5초를 그대로 지킨다)
    const left = hudHoldUntil - Date.now();
    if (hudReason === 'arm' && speakerReady() && left > HUD_ARM_MS) {
      hudReason = 'spk';
      scheduleHide(HUD_ARM_MS);
    }
  }

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    clearTimeout(hideTimer);
    stopAll();
  }

  global.EO = global.EO || {};
  global.EO.Cam = {
    mount, unmount, state: st, reveal, hideHud, hudIdle,
    hudTiming: { arm: HUD_ARM_MS, tap: HUD_TAP_MS, spkWait: HUD_SPK_WAIT_MS }
  };
})(window);
