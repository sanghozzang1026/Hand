/* ESCAPE OPS — 🎛️ 아이패드 관제실 */
(function (global) {
  'use strict';

  const AREAS = [
    { n: 1, name: '칠판', icon: '🖤' },
    { n: 2, name: '사물함 12', icon: '🗄️' },
    { n: 3, name: '교탁 / 책장', icon: '📚' },
    { n: 4, name: '귀신의 관', icon: '⚰️' },
    { n: 5, name: '폐교 구역', icon: '🏚️' },
    { n: 6, name: '최종 도어락', icon: '🔐' }
  ];

  const PRESETS = [
    '칠판 숫자를 다시 보세요',
    '12번 사물함을 확인하세요',
    '교탁 서랍을 열어 보세요',
    '귀신의 관 속을 들여다보세요',
    '폐교 구역의 문을 찾으세요',
    '마지막 도어락, 숫자는 4자리',
    '시간이 얼마 남지 않았어요'
  ];

  const SOUNDS = [
    { key: 'scream', icon: '😱', label: '비명 / 점프스케어' },
    { key: 'whisper', icon: '👻', label: '귀신 속삭임' },
    { key: 'slam', icon: '🚪', label: '철문 쿵' },
    { key: 'heart', icon: '💓', label: '심장박동 BGM' },
    { key: 'chime', icon: '🔔', label: '힌트 알림음' },
    { key: 'siren', icon: '🚨', label: '긴급 사이렌' },
    // 🎧 사용자가 직접 녹화한 영상에서 뽑아낸 MP3 12종 (assets/sfx/*.mp3)
    { key: 'ghost_scream', icon: '👻', label: '귀신 비명 (리얼)', mp3: true },
    { key: 'creepy_fx', icon: '🤡', label: '섬뜩한 효과음', mp3: true },
    { key: 'girl_singing', icon: '👧', label: '소녀의 동요', mp3: true },
    { key: 'girl_singing_climax', icon: '🕯️', label: '소녀 동요 (클라이맥스)', mp3: true },
    { key: 'whisper_scary', icon: '🗣️', label: '귀신 속삭임 (리얼)', mp3: true },
    { key: 'ecg_monitor', icon: '📟', label: '심전도 삐- 소리', mp3: true },
    { key: 'heartbeat_real', icon: '💓', label: '리얼 심장박동', mp3: true },
    { key: 'bell_ding', icon: '🔔', label: '종소리 (딩)', mp3: true },
    { key: 'quiz_ding', icon: '✨', label: '정답 딩!', mp3: true },
    { key: 'door_knock_real', icon: '🚪', label: '나무문 노크', mp3: true },
    { key: 'iron_gate', icon: '⛓️', label: '녹슨 철문 삐걱', mp3: true },
    { key: 'siren_zombie', icon: '🚨', label: '사일런트힐 사이렌', mp3: true }
  ];

  const TARGETS = [
    { key: 'all', label: '전체' },
    { key: 'cam1', label: '1번 폰' },
    { key: 'cam2', label: '2번 폰' },
    { key: 'cam3', label: '3번 폰' },
    { key: 'cam4', label: '4번 폰' },
    { key: 'cam5', label: '5번 폰' },
    { key: 'tv', label: 'TV' }
  ];

  // 빠른 공포 BGM 프리셋 (유튜브 링크)
  const YT_PRESETS = [
    { id: 'Z6ylGHfLrdI', icon: '🌫', name: '앰비언스' },
    { id: 'nKE-P3ozh38', icon: '🩸', name: '긴장감' },
    { id: '2ow2cdWc3r0', icon: '🕯', name: '심연' }
  ];

  const YT_STATE_KO = {
    idle: '대기', loading: '불러오는 중', playing: '재생 중', paused: '일시정지',
    stopped: '정지', blocked: '탭 필요', offline: '연결 실패', error: '재생 불가'
  };

  const STAFF_QUICK = ['다음 팀 입장 준비', '방 정리 완료', '잠깐 대기요', '힌트/도움 필요'];

  const GHOST = ['뒤돌아보지 마', '발밑을 봐', '아직 한 명 더 있어', '숨 쉬지 마'];
  const DRAWER_SMS = ['너 지금 내 자리 앞에 서 있어.', '방금 문 뒤에서 소리 들렸지?', '고개 들지 마. 천장 보지 마.'];

  // 👻 귀신 화면 14종 — fx.js 의 GhostArt 목록을 그대로 쓴다 (이미지 · 이름 · 썸네일 동일)
  //    앞 7종 사진(JPG) + 뒤 7종 움짤(GIF, 2026-12-15 추가)
  const GHOST_FALLBACK = [
    { key: 'noise_ghost', label: '🚪 문 두드리는 귀신', url: './assets/img/noise_ghost.gif' },
    { key: 'ghost_red_skull', label: '😈 붉은 해골', url: './assets/img/ghost_red_skull.jpg' },
    { key: 'ghost_clockwork_doll', label: '🪆 태엽 인형', url: './assets/img/ghost_clockwork_doll.jpg' },
    { key: 'ghost_red_dog', label: '🩸 붉은 괴물', url: './assets/img/ghost_red_dog.jpg' },
    { key: 'ghost_boiled_one', label: '👁️ 붉은 얼굴', url: './assets/img/ghost_boiled_one.jpg' },
    { key: 'ghost_blood_tears', label: '🩸 피눈물 귀신', url: './assets/img/ghost_blood_tears.jpg' },
    { key: 'ghost_stare', label: '😶 응시하는 얼굴', url: './assets/img/ghost_stare.jpg' },
    { key: 'ghost_crawl_corridor', label: '🚪 복도 기어오는 귀신', url: './assets/img/ghost_crawl_corridor.gif', thumb: './assets/img/ghost_crawl_corridor_thumb.jpg' },
    { key: 'ghost_sliding_door', label: '🪟 미닫이문 손', url: './assets/img/ghost_sliding_door.gif', thumb: './assets/img/ghost_sliding_door_thumb.jpg' },
    { key: 'ghost_forest_lady', label: '🌲 숲속 흰옷 귀신', url: './assets/img/ghost_forest_lady.gif', thumb: './assets/img/ghost_forest_lady_thumb.jpg' },
    { key: 'ghost_mirror_girl', label: '🪞 거울 속 소녀', url: './assets/img/ghost_mirror_girl.gif', thumb: './assets/img/ghost_mirror_girl_thumb.jpg' },
    { key: 'ghost_doorway_stare', label: '🕳️ 어둠의 문가 응시', url: './assets/img/ghost_doorway_stare.gif', thumb: './assets/img/ghost_doorway_stare_thumb.jpg' },
    { key: 'ghost_hood_smile', label: '😁 후드 쓴 웃는 여자', url: './assets/img/ghost_hood_smile.gif', thumb: './assets/img/ghost_hood_smile_thumb.jpg' },
    { key: 'ghost_glitch_face', label: '🌀 일그러진 얼굴', url: './assets/img/ghost_glitch_face.gif', thumb: './assets/img/ghost_glitch_face_thumb.jpg' }
  ];
  const GS_SOUNDS = [
    { key: '', label: '🔇 무음' },
    { key: 'ghost_scream', label: '👻 귀신 비명' },
    { key: 'scream', label: '😱 내장 비명' },
    { key: 'siren_zombie', label: '🚨 사이렌' },
    { key: 'ghost_laugh', label: '🤡 기괴한 웃음' },
    { key: 'whisper_scary', label: '🗣️ 귀신 속삭임' },
    { key: 'slam', label: '🚪 철문 쿵' },
    { key: 'knife_slash', label: '🔪 칼 베는 소리' }
  ];

  function ghostList() {
    try {
      if (global.EO && EO.Visual && typeof EO.Visual.ghosts === 'function') {
        const l = EO.Visual.ghosts();
        if (Array.isArray(l) && l.length) return l;
      }
    } catch (e) { /* 무시 */ }
    return GHOST_FALLBACK;
  }

  let relayTimers = [];
  let tensionTimer = 0;

  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  const DEFAULT_TOTAL = 600000;

  const st = {
    room: '',
    total: DEFAULT_TOTAL,
    remain: DEFAULT_TOTAL,
    running: false,
    endAt: 0,
    step: 1,
    done: [false, false, false, false, false, false],
    target: 'all',
    tts: true,
    preview: true,        // 🔊 내 기기 미리듣기 — 관제실에서도 같은 소리를 함께 재생
    loop: false,          // 🔁 연속 재생 — 사운드 버튼을 누르면 멈출 때까지 반복
    blackout: false,      // ⬛ 암전 송출 중 — 해제 버튼(다시 누름)까지 유지
    devices: {},
    cams: {},
    ytStates: {},
    ytVid: '',
    ytPending: null,
    ytNone: null,
    clues: null,
    waitCount: 0,
    waitTeams: 0,
    waitTs: 0,
    radioLog: [],
    hintLog: [],
    mounted: false,
    // 🚪 스태프 요청창 — 입장 요청 / 실행 승인 요청 대기 목록 (플로팅 큐와 패널이 같은 목록을 쓴다)
    joinReqs: [],
    aprReqs: [],
    // ROOM_STATE (단일 상태 저장) — 새로고침·재접속에도 이어지는 값
    endTime: 0,
    roomState: null,
    joins: [],
    // 📺 TV 표시 모드 — black(순수 검정) | clock(시계만) | full(기본)
    tvDisplay: 'black',
    // 🌙 캠 야간투시 — off | nvg(적외선 그린) | ir(흑백 고감도), 캠별 재정의 가능
    nv: 'off',
    nvCam: {},
    // 👻 귀신 + 소리 선택 송출
    gsTargets: ['all'],
    ghostKind: 'noise_ghost',
    gsSound: '',
    // 🤡 쏘우(SAW) 오프닝 & 탈출자 명단
    escapees: [],
    sawPick: '',
    sawTimer: false,
    // 🗣️ 참가자 이름 귀속말
    names: ['', ''],
    // 📺 TV 공포 연출
    cctv: false,
    cctvTarget: 'tv',
    sawTarget: 'tv',
    silStep: 0,
    runaway: false,
    // 🩺 헬스체크
    health: {},
    healthAskedAt: 0,
    healthTimer: 0,
    healthDone: false,
    // 🎥 움직임 감지
    motionOn: true,
    motionSound: 'door_knock_real',
    motionThreshold: 3,
    motionAt: {},
    motionTimers: {},
    // 🎙️ 도청 에코
    wireFrom: 'cam1',
    wireTo: 'cam3',
    // 🪫 가짜 배터리
    batteryTarget: 'all'
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let pubTimer = 0;
  let uiTimer = 0;
  let roomTimer = 0;
  let syncBeat = 0;

  const OPS = () => global.EO.OpsLog;

  /* ---------------- 마운트 ---------------- */

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room;
    st.total = DEFAULT_TOTAL;
    st.remain = DEFAULT_TOTAL;
    st.running = false;
    st.step = 1;
    st.done = [false, false, false, false, false, false];
    st.devices = {};
    st.cams = {};
    st.ytStates = {};
    st.ytPending = null;
    st.ytNone = null;
    st.clues = loadClues();
    st.preview = EO.store.get('soundPreview', true) !== false;   // 기본값 ON
    st.loop = EO.store.get('soundLoop', false) === true;        // 기본값 OFF
    st.waitCount = 0;
    st.waitTeams = 0;
    st.radioLog = [];
    st.joins = [];
    st.joinReqs = [];
    st.aprReqs = [];

    root.innerHTML = template();
    wire();
    restoreRoom();          // ROOM_STATE(타이머·구역·단서·체크리스트·로그) 복구
    startBus();
    renderAll();
    renderOpsLog();
    tick();
    uiTimer = setInterval(renderLive, 1000);
    roomTimer = setInterval(roomTick, 200);   // endTime - Date.now() 기준 200ms 계산
    // 🎯 사람 추적 — 관제실에서만 시작한다 (참가자 화면에는 아무 것도 만들지 않음)
    if (global.EO.Track) { try { EO.Track.start(root); } catch (e) { /* 무시 */ } }
    EO.Wake.auto();
    st.mounted = true;
  }

  function template() {
    return '' +
    '<div class="ctl">' +
      '<header class="topbar">' +
        '<div class="brand"><b>ESCAPE</b><i>OPS</i><em>관제실</em></div>' +
        '<button type="button" class="online-badge" id="onlineBadge" aria-label="현재 접속 인원" title="접속 기기 보기">' +
          '<span class="ob-ico" aria-hidden="true">👥</span>' +
          '<b id="onlinePeople">1</b><span class="ob-t">명 접속 중</span>' +
        '</button>' +
        '<div class="roombox">' +
          '<span class="lbl">ROOM</span>' +
          '<input id="roomCode" class="room-input" spellcheck="false" autocomplete="off" maxlength="16" aria-label="룸 코드">' +
          '<button class="btn btn-ghost btn-sm" id="btnRollRoom" title="새 룸 코드 생성" aria-label="새 룸 코드">🎲</button>' +
          '<button class="btn btn-ghost btn-sm" id="btnQr">QR · 링크</button>' +
          '<button class="btn btn-ghost btn-sm" id="btnTv">📺 TV 연결</button>' +
          '<button class="btn btn-ghost btn-sm btn-spk" id="btnSpeaker">🎧 스피커</button>' +
          '<button class="btn btn-ghost btn-sm face-lock-btn" id="btnFaceLock" title="얼굴 잠금 설정 · 등록/재등록" aria-label="얼굴 잠금 설정">🔐 얼굴잠금</button>' +
        '</div>' +
        '<div class="devices" id="devices"></div>' +
        '<button class="btn btn-blood btn-sm panic-btn" id="btnPanic">🛑 PANIC</button>' +
        '<div class="live" id="live"><i class="dot"></i><span class="live-t">연결 중…</span></div>' +
        '<div class="who-list" id="whoList" aria-label="접속자 목록"></div>' +
      '</header>' +

      '<div class="ptt-banner" id="pttBusy" hidden role="status" aria-live="polite">' +
        '<span class="ptt-dot"></span><b id="pttBusyName">스태프</b><span>님이 무전 말하는 중…</span>' +
      '</div>' +

      '<div class="prepanic" id="prePanic" hidden role="alertdialog" aria-labelledby="prePanicTitle">' +
        '<div class="prepanic-card">' +
          '<div class="prepanic-h"><span class="prepanic-ic">⚠️</span>' +
            '<h3 id="prePanicTitle">예비 패닉 경고</h3>' +
            '<span class="prepanic-time" id="prePanicTime"></span></div>' +
          '<div class="prepanic-who"><span>보낸 사람</span><b id="prePanicFrom">—</b></div>' +
          '<div class="prepanic-reason" id="prePanicReason">—</div>' +
          '<div class="prepanic-btns">' +
            '<button class="btn btn-blood" id="prePanicGo">🛑 실제 패닉 발동</button>' +
            '<button class="btn btn-ghost" id="prePanicOk">✅ 문제없음 (해제)</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<aside class="apr-queue" id="ctrlApprovalQueue" aria-live="polite" aria-label="승인 요청 대기열"></aside>' +
      '<aside class="join-queue" id="ctrl-join-queue" aria-live="polite" aria-label="스태프 입장 요청"></aside>' +

      '<section class="panel timer-panel">' +
        '<div class="timer-left">' +
          '<div class="t-label">남은 시간</div>' +
          '<div class="t-digits" id="tDigits">10:00</div>' +
          '<div class="t-bar"><i id="tBar"></i></div>' +
        '</div>' +
        '<div class="timer-actions">' +
          '<button class="btn btn-blood btn-lg" id="btnStart"><span id="startLabel">▶ 시작</span></button>' +
          '<div class="t-sub">' +
            '<button class="btn btn-sm" id="btnPlus">+1분</button>' +
            '<button class="btn btn-sm" id="btnMinus">−1분</button>' +
            '<button class="btn btn-sm btn-ghost" id="btnReset">10:00 리셋</button>' +
          '</div>' +
          '<div class="t-preset">' +
            '<button class="btn btn-sm btn-blood" id="btn6min" title="오늘 운영 제한시간 6분">⏱ 6:00 세팅</button>' +
            '<button class="btn btn-sm" id="btn10min" title="기본 10분">⏱ 10:00 세팅</button>' +
          '</div>' +
          '<div class="macro-row" id="macroRow">' +
            '<button class="btn btn-xs" data-macro="opening">🎬 오프닝</button>' +
            '<button class="btn btn-xs" data-macro="powercut">⚡ 정전 연출</button>' +
            '<button class="btn btn-xs" data-macro="ending">🏁 엔딩</button>' +
          '</div>' +
        '</div>' +
        '<div class="progress">' +
          '<div class="p-head"><span>진행 구역</span>' +
            '<span class="p-head-btns">' +
              '<button class="btn btn-xs" id="btnProgNext">현재 완료 ✓</button>' +
              '<button class="btn btn-xs btn-ghost" id="btnProgReset">초기화</button>' +
            '</span>' +
          '</div>' +
          '<div class="p-list" id="progList"></div>' +
        '</div>' +
        '<div class="waitbox" id="waitBox">' +
          '<div class="wait-item">' +
            '<span class="wait-k">대기 인원</span>' +
            '<button class="wait-btn" data-wait="count" data-delta="-1" aria-label="대기 인원 줄이기">−</button>' +
            '<b class="wait-v" id="waitCount">0</b>' +
            '<button class="wait-btn" data-wait="count" data-delta="1" aria-label="대기 인원 늘리기">+</button>' +
          '</div>' +
          '<div class="wait-item">' +
            '<span class="wait-k">대기 팀</span>' +
            '<button class="wait-btn" data-wait="teams" data-delta="-1" aria-label="대기 팀 줄이기">−</button>' +
            '<b class="wait-v" id="waitTeams">0</b>' +
            '<button class="wait-btn" data-wait="teams" data-delta="1" aria-label="대기 팀 늘리기">+</button>' +
          '</div>' +
          '<button class="btn btn-xs btn-ghost" id="btnWaitReset">대기 0</button>' +
        '</div>' +
      '</section>' +

      '<main class="ctl-main">' +
        '<div class="cams-col">' +
        '<div class="cams-head">' +
          '<span class="cams-title">🎥 CAM 1~5</span>' +
          '<button type="button" class="btn btn-xs nv-btn" id="btnNvAll" data-nv="off" aria-pressed="false" title="어두운 방을 밝게 — 적외선 야간투시">🌙 야간투시 OFF</button>' +
          '<button type="button" class="btn btn-xs trk-btn" id="btnTrackAll" data-on="0" aria-pressed="false" title="모든 CAM 에서 움직이는 사람을 자동으로 따라갑니다">🎯 사람 추적 OFF</button>' +
          '<button type="button" class="btn btn-xs trk-btn trk-zoom" id="btnTrackZoom" data-on="0" aria-pressed="false" title="감지된 사람을 화면 가운데로 확대해서 따라갑니다">🔍 추적 줌 OFF</button>' +
          '<small class="cams-tip">어두운 교실에서 윤곽·움직임이 보이게 밝기·대비를 올립니다</small>' +
        '</div>' +
        '<div class="cams" id="cams">' + [1, 2, 3, 4, 5].map(camTile).join('') + extTile() + '</div>' +
        '</div>' +

        '<div class="ops">' +
          '<div class="panel ops-panel drawer-panel" id="drawerPanel">' +
            '<div class="panel-h"><span>📵 서랍 폰 연결 · 무음 문자</span><small id="drawerState">대기</small></div>' +
            '<div class="drawer-conn">' +
              '<span class="drawer-badge off" id="drawerConnBadge">⚪ 서랍 폰 미연결</span>' +
              '<button type="button" class="btn btn-xs" id="btnDrawerQr">📱 서랍 폰 연결 QR</button>' +
            '</div>' +
            '<div class="mini-btns" id="drawerPresets">' +
              DRAWER_SMS.map((s) => '<button class="btn btn-xs" data-sms="' + esc(s) + '">' + esc(s) + '</button>').join('') +
              '<button class="btn btn-xs btn-ghost" data-sms="clear">clear · 다시 암전</button>' +
            '</div>' +
            '<div class="yt-row"><input id="drawerText" class="staff-input" placeholder="직접 문구" maxlength="60"><button class="btn btn-xs btn-blood" id="btnDrawerSend">전송</button></div>' +
            '<p class="drawer-tip">이 문자는 <b>서랍 폰(?mode=drawer)</b>에만 도착합니다 · 폰 · TV · 스태프 화면으로는 가지 않아요</p>' +
          '</div>' +
          '<div class="panel ops-panel">' +
            '<div class="panel-h"><span>원격 사운드 · 연출</span><small>폰 · 블루투스 스피커</small></div>' +
            '<div class="chips" id="targetChips">' +
              TARGETS.map((t, i) => '<button class="chip' + (i === 0 ? ' active' : '') + '" data-target="' + t.key + '">' + t.label + '</button>').join('') +
            '</div>' +
            '<div class="pv-row" id="previewRow" data-on="1">' +
              '<label class="switch pv-sw" title="관제실 기기에서도 같은 소리를 함께 들어요">' +
                '<input type="checkbox" id="previewOn" checked>' +
                '<i aria-hidden="true"></i>' +
                '<span id="previewLbl">🔊 내 기기 미리듣기</span>' +
              '</label>' +
              '<small class="pv-hint">끄면 원격 기기로만</small>' +
            '</div>' +
            '<div class="loop-row" id="loopRow" data-on="0">' +
              '<label class="switch pv-sw" title="누른 사운드를 멈출 때까지 반복 재생해요">' +
                '<input type="checkbox" id="loopOn">' +
                '<i aria-hidden="true"></i>' +
                '<span id="loopLbl">🔁 연속 재생</span>' +
              '</label>' +
              '<small class="pv-hint">🔇 정지로 멈춤</small>' +
            '</div>' +
            '<div class="sound-grid" id="soundGrid">' +
              SOUNDS.map((s) =>
                '<button class="sound-btn" data-sound="' + s.key + '">' +
                  '<b>' + s.icon + '</b><span>' + s.label + '</span>' +
                '</button>').join('') +
            '</div>' +
            '<div class="fx-row">' +
              '<button class="btn btn-sm" data-fx="strobe-single">⚡ 단발 섬광</button>' +
              '<button class="btn btn-sm" data-fx="strobe-double">⚡⚡ 2연타 번개</button>' +
              '<button class="btn btn-sm" data-fx="strobe-flicker">💀 형광등 점멸</button>' +
              '<button class="btn btn-sm" data-fx="blackout" data-on="0" aria-pressed="false">⬛ 암전</button>' +
              '<button class="btn btn-sm" data-fx="glitch">📺 글리치</button>' +
              '<button class="btn btn-sm btn-warn" data-fx="alert">⚠ 긴급 경고</button>' +
              '<button class="btn btn-sm btn-ghost" data-fx="stop">🔇 정지</button>' +
            '</div>' +

            '<div class="mini-sec">' +
              '<div class="mini-h"><span>💓 공포 텐션</span><b id="tensionVal">0% · 45 BPM</b></div>' +
              '<input type="range" id="tension" class="range" min="0" max="100" step="1" value="0" aria-label="공포 텐션">' +
              '<div class="mini-btns">' +
                '<button class="btn btn-xs" data-tension="30">30%</button>' +
                '<button class="btn btn-xs" data-tension="60">60%</button>' +
                '<button class="btn btn-xs" data-tension="100">100%</button>' +
                '<button class="btn btn-xs btn-ghost" id="btnTensionOff">0%</button>' +
              '</div>' +
            '</div>' +

            '<div class="mini-sec">' +
              '<div class="mini-h"><span>👣 폰 3대 입체 발소리</span></div>' +
              '<div class="mini-btns">' +
                '<button class="btn btn-xs" data-step="fwd">👣 1 → 2 → 3</button>' +
                '<button class="btn btn-xs" data-step="back">👣 3 → 2 → 1</button>' +
                '<button class="btn btn-xs" data-step="rand">👻 사방 무작위</button>' +
              '</div>' +
            '</div>' +

            '<div class="mini-sec">' +
              '<div class="mini-h"><span>📺 TV 암전 공포</span><b id="ghostOpVal">0.18</b></div>' +
              '<input type="range" id="ghostOpacity" class="range" min="0.08" max="0.6" step="0.04" value="0.18" aria-label="TV 귀신 투명도">' +
              '<div class="mini-btns ghost-presets" id="ghostPresets">' +
                GHOST.map((g) => '<button class="btn btn-xs" data-ghost="' + esc(g) + '">' + g + '</button>').join('') +
                '<button class="btn btn-xs btn-ghost" data-ghost-opt="eyes">👁️ 눈동자만</button>' +
              '</div>' +
              '<div class="yt-row"><input id="ghostText" class="staff-input" placeholder="직접 문구" maxlength="40"><button class="btn btn-xs btn-blood" id="btnGhostSend">2.5초 송출</button></div>' +
            '</div>' +

            '<div class="mini-sec">' +
              '<div class="mini-h"><span>🤫 소음 감지기 원격</span><b id="noiseCfgVal">40</b></div>' +
              '<input type="range" id="noiseThr" class="range" min="15" max="90" step="1" value="40" aria-label="소음 기준">' +
              '<div class="mini-btns">' +
                '<button class="btn btn-xs btn-blood" id="btnNoiseOn">감지 켜기</button>' +
                '<button class="btn btn-xs btn-ghost" id="btnNoiseOff">끄기</button>' +
              '</div>' +
            '</div>' +
            '<div class="yt-box" id="ytBox">' +
              '<div class="yt-head"><span>유튜브 BGM · 사운드</span><span class="yt-state" id="ytStatus" data-state="idle">대기</span></div>' +
              '<div class="yt-presets" id="ytPresets">' +
                YT_PRESETS.map((p) => '<button class="yt-preset" data-yt-preset="' + p.id + '" data-yt-name="' + p.name + '">' + p.icon + ' ' + p.name + '</button>').join('') +
              '</div>' +
              '<div class="yt-row">' +
                '<input id="ytUrl" class="yt-input" type="url" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="youtu.be/… · youtube.com/watch?v=…">' +
              '</div>' +
              '<div class="yt-row yt-btns">' +
                '<button class="btn btn-sm btn-blood" id="btnYtPlay">▶ 유튜브 재생</button>' +
                '<button class="btn btn-sm" id="btnYtPause">⏸ 일시정지</button>' +
                '<button class="btn btn-sm btn-ghost" id="btnYtStop">■ 정지</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel ghost-send-panel" id="ghostSendPanel">' +
            '<div class="panel-h"><span>👻 귀신 + 소리 선택 송출</span><small id="gsState">전체 · 무음</small></div>' +
            '<div class="gs-lab"><span>송출 대상</span><small>여러 개 선택 가능</small></div>' +
            '<div class="chips gs-targets" id="gsTargets">' +
              '<button type="button" class="chip active" data-gs-target="all">전체</button>' +
              '<button type="button" class="chip" data-gs-target="tv">📺 TV</button>' +
              '<button type="button" class="chip" data-gs-target="cam1">CAM 1</button>' +
              '<button type="button" class="chip" data-gs-target="cam2">CAM 2</button>' +
              '<button type="button" class="chip" data-gs-target="cam3">CAM 3</button>' +
              '<button type="button" class="chip" data-gs-target="cam4">CAM 4</button>' +
              '<button type="button" class="chip" data-gs-target="cam5">CAM 5</button>' +
            '</div>' +
            '<div class="gs-lab"><span>귀신 화면</span><small id="gsGhostName">문 두드리는 귀신</small></div>' +
            '<div class="ghost-grid" id="ghostGrid"></div>' +
            '<div class="gs-lab"><span>소리</span><small id="gsSoundName">무음</small></div>' +
            '<div class="gs-sounds" id="gsSounds"></div>' +
            '<button class="btn btn-blood gs-send" id="btnGhostBroadcast">👻 송출</button>' +
          '</div>' +

          '<div class="panel ops-panel saw-panel" id="sawPanel">' +
            '<div class="panel-h"><span>🤡 쏘우(SAW) · 빌리 인형</span><small id="sawCount">0명</small></div>' +
            '<div class="saw-row">' +
              '<input id="sawName" class="staff-input" placeholder="탈출한 사람 이름" maxlength="12" autocomplete="off">' +
              '<button class="btn btn-sm" id="btnSawAdd">추가</button>' +
            '</div>' +
            '<div class="saw-chips" id="sawChips"></div>' +
            '<div class="saw-row saw-textrow">' +
              '<textarea id="sawText" class="staff-input saw-text" rows="2" maxlength="120" autocomplete="off"' +
                ' placeholder="빌리에게 말할 대사 — 입력한 그대로 음성으로 나갑니다"></textarea>' +
            '</div>' +
            '<div class="saw-row">' +
              '<button class="btn btn-sm btn-blood" id="btnSawSpeak">🗣️ 말하기</button>' +
              '<button class="btn btn-sm" id="btnSawVoice">🤡 직쏘 원음</button>' +
              '<button class="btn btn-sm" id="btnSawPreview">▶ 화면</button>' +
            '</div>' +
            '<div class="saw-row saw-microw">' +
              '<button class="btn btn-sm btn-blood" id="btnSawRec">🎙️ 직쏘 변조 녹음</button>' +
              '<b class="saw-rec" id="sawRecState">대기</b>' +
              '<button class="btn btn-xs btn-ghost" id="btnSawRecResend">🔁 다시 송출</button>' +
            '</div>' +
            '<div class="saw-row saw-presets" id="sawPresets">' +
              '<button type="button" class="chip active" data-saw-preset="deep">🌑 저음 변조</button>' +
              '<button type="button" class="chip" data-saw-preset="whisper">🤫 속삭임</button>' +
              '<button type="button" class="btn btn-xs" id="btnSawRefWhisper">🤫 영상1 원음</button>' +
              '<button type="button" class="btn btn-xs" id="btnSawRefDeep">🌑 영상2 원음</button>' +
            '</div>' +
            '<p class="saw-tip">마이크로 말한 그대로 — 영상1·2의 결(저음·금속·테이프·잔향)로 변조해 송출해요</p>' +
            '<div class="saw-row">' +
              '<button class="btn btn-sm" id="btnSawSend">📺 송출</button>' +
              '<label class="saw-tgt"><span>대상</span>' +
                '<select id="sawTarget" class="sel-mini" aria-label="쏘우 송출 대상">' +
                  '<option value="tv">📺 TV</option>' +
                  '<option value="cam1">CAM 1</option>' +
                  '<option value="cam2">CAM 2</option>' +
                  '<option value="cam3">CAM 3</option>' +
                  '<option value="cam4">CAM 4</option>' +
                  '<option value="cam5">CAM 5</option>' +
                  '<option value="all">전체</option>' +
                '</select>' +
              '</label>' +
              '<button class="btn btn-sm btn-blood" id="btnSawGlitch">📺 글리치로 끄기</button>' +
              '<button class="btn btn-xs btn-ghost" id="btnSawStop">해제</button>' +
            '</div>' +
            '<div class="saw-row">' +
              '<label class="ck"><input type="checkbox" id="sawTimerOn"><span>오프닝 끝나면 타이머 시작</span></label>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel names-panel" id="namesPanel">' +
            '<div class="panel-h"><span>🗣️ 참가자 이름 · 귓속말</span><small id="namesState">0/2</small></div>' +
            '<div class="saw-row">' +
              '<input id="ctlName1" class="staff-input" placeholder="이름 1" maxlength="12" autocomplete="off">' +
              '<input id="ctlName2" class="staff-input" placeholder="이름 2" maxlength="12" autocomplete="off">' +
            '</div>' +
            '<div class="tool-row">' +
              '<select id="whisperTarget" class="sel-mini" aria-label="균속말 대상 기기">' +
                '<option value="cam3">CAM 3 · 등 뒤</option>' +
                '<option value="cam1">CAM 1</option>' +
                '<option value="cam2">CAM 2</option>' +
                '<option value="cam4">CAM 4</option>' +
                '<option value="cam5">CAM 5</option>' +
                '<option value="tv">TV</option>' +
                '<option value="all">전체</option>' +
              '</select>' +
              '<button class="btn btn-sm btn-blood" id="btnWhisperName">🗣️ 이름 귓속말</button>' +
            '</div>' +
            '<p class="drawer-tip">입력한 문장 그대로 · 높고 또렷한 귓속말(pitch 0.92) + 숨결 + 에코</p>' +
          '</div>' +

          '<div class="panel ops-panel tvscare-panel" id="tvScarePanel">' +
            '<div class="panel-h"><span>📺 TV 공포 연출</span><small id="tvScareState">대기</small></div>' +
            '<div class="tool-row">' +
              '<button class="btn btn-sm" id="btnCctvToggle" aria-pressed="false">👁️ CCTV 빈 허공 생체감지</button>' +
              '<select id="cctvTarget" class="sel-mini" aria-label="CCTV 송출 대상">' +
                '<option value="tv">📺 TV</option>' +
                '<option value="cam1">CAM 1</option>' +
                '<option value="cam2">CAM 2</option>' +
                '<option value="cam3">CAM 3</option>' +
                '<option value="cam4">CAM 4</option>' +
                '<option value="cam5">CAM 5</option>' +
                '<option value="all">전체</option>' +
              '</select>' +
            '</div>' +
            '<div class="tool-row">' +
              '<button class="btn btn-sm" id="btnSilNext">👣 실루엣 접근 +1</button>' +
              '<b class="tv-step-v" id="silStep">0 / 5</b>' +
              '<button class="btn btn-xs btn-ghost" id="btnSilReset">초기화</button>' +
            '</div>' +
            '<div class="tool-sec">' +
              '<div class="tool-k"><span>📺 TV 화면 모드</span><small id="tvDispState">순수 검정</small></div>' +
              '<div class="tool-row tv-disp-row" id="tvDispRow">' +
                '<button type="button" class="btn btn-sm active" data-tvdisp="black">⬛ 순수 검정</button>' +
                '<button type="button" class="btn btn-sm" data-tvdisp="clock">⏱️ 시계만</button>' +
                '<button type="button" class="btn btn-sm" data-tvdisp="full">📋 기본</button>' +
              '</div>' +
            '</div>' +
            '<div class="tool-row">' +
              '<button class="btn btn-sm btn-blood" id="btnRunaway" aria-pressed="false">⏱️ 타이머 폭주 ("늦었어")</button>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel tools-panel" id="toolsPanel">' +
            '<div class="panel-h"><span>🩺 전 기기 헬스체크</span><small id="healthState">대기</small></div>' +
            '<button class="btn btn-blood" id="btnHealthCheck">🩺 전 기기 헬스체크</button>' +
            '<div class="health-table" id="healthTable"><div class="health-empty">버튼을 누르면 접속 기기의 배터리·오디오·마이크를 확인해요</div></div>' +
            '<div class="tool-sec">' +
              '<div class="tool-k"><span>🎥 움직임 감지 → 소리</span><small id="motionState">켜짐</small></div>' +
              '<div class="tool-row">' +
                '<button class="btn btn-sm" id="btnMotionToggle" aria-pressed="true">🎥 움직임 감지 켜짐</button>' +
                '<select id="motionSens" class="sel-mini" aria-label="움직임 감도">' +
                  '<option value="1.5">민감 1.5%</option>' +
                  '<option value="3">보통 3%</option>' +
                  '<option value="7">둔감 7%</option>' +
                '</select>' +
                '<select id="motionSound" class="sel-mini" aria-label="움직임 효과음">' +
                  '<option value="door_knock_real">🚪 문 두드림</option>' +
                  '<option value="knife_slash">🔪 칼 베기</option>' +
                  '<option value="whisper_scary">🗣️ 속삭임</option>' +
                  '<option value="scream">😱 비명</option>' +
                '</select>' +
              '</div>' +
            '</div>' +
            '<div class="tool-sec">' +
              '<div class="tool-k"><span>🎙️ 3초 도청 → 5초 뒤 등 뒤 재생</span><small>에코</small></div>' +
              '<div class="tool-row">' +
                '<label>녹음<select id="wireTapFrom" class="sel-mini" aria-label="녹음 기기">' +
                  '<option value="cam1">CAM 1</option><option value="cam2">CAM 2</option><option value="cam3">CAM 3</option><option value="cam4">CAM 4</option><option value="cam5">CAM 5</option>' +
                '</select></label>' +
                '<label>재생<select id="wireTapTo" class="sel-mini" aria-label="재생 기기">' +
                  '<option value="cam3">CAM 3</option><option value="cam1">CAM 1</option><option value="cam2">CAM 2</option><option value="cam4">CAM 4</option><option value="cam5">CAM 5</option><option value="tv">TV</option>' +
                '</select></label>' +
              '</div>' +
              '<div class="tool-row"><button class="btn btn-sm btn-blood" id="btnWiretap">🎙️ 3초 도청 → 5초 뒤 등 뒤 재생</button></div>' +
              '<div class="tool-k"><small id="wiretapState">대기</small></div>' +
            '</div>' +
            '<div class="tool-sec">' +
              '<div class="tool-k"><span>🔊 초자연 소리</span></div>' +
              '<div class="tool-row">' +
                '<button class="btn btn-sm" id="btnTinnitus">🩸 이명 12kHz</button>' +
                '<button class="btn btn-sm" id="btnClockWarp">🕰 시계 박자 비틀기</button>' +
                '<button class="btn btn-sm" id="btnBreathPan">🌬 좌우 숨소리</button>' +
              '</div>' +
            '</div>' +
            '<div class="tool-sec">' +
              '<div class="tool-k"><span>🪫 가짜 배터리 1% 꺼짐</span><small id="batteryState">대기</small></div>' +
              '<div class="tool-row">' +
                '<select id="batteryTarget" class="sel-mini" aria-label="가짜 배터리 대상">' +
                  '<option value="all">전체</option><option value="tv">TV</option><option value="cam1">CAM 1</option><option value="cam2">CAM 2</option><option value="cam3">CAM 3</option><option value="cam4">CAM 4</option><option value="cam5">CAM 5</option><option value="drawer">서랍 폰</option>' +
                '</select>' +
                '<button class="btn btn-sm btn-blood" id="btnBatteryDie">🪫 발동</button>' +
                '<button class="btn btn-sm btn-ghost" id="btnBatteryOff">해제</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel staff-req-panel" id="staffReqPanel">' +
            '<div class="panel-h"><span>🚪 스태프 요청창</span><small id="staffReqBadge">대기 0</small></div>' +
            '<div class="sr-sec">' +
              '<div class="sr-h"><span>입장 요청</span><small id="panelJoinCount">0</small></div>' +
              '<div class="sr-list" id="panelJoinList"></div>' +
            '</div>' +
            '<div class="sr-sec">' +
              '<div class="sr-h"><span>실행 승인 요청</span><small id="panelAprCount">0</small></div>' +
              '<div class="sr-list" id="panelAprList"></div>' +
            '</div>' +
            '<div class="sr-sec">' +
              '<div class="sr-h"><span>승인된 스태프</span><small id="panelApprovedCount">0</small></div>' +
              '<div class="sr-list" id="panelApprovedList"></div>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel staff-panel">' +
            '<div class="panel-h"><span>스태프 무전</span><small id="staffCount">0</small></div>' +
            '<div class="staff-quick" id="staffQuick">' +
              STAFF_QUICK.map((q) => '<button class="staff-q" data-staff-msg="' + esc(q) + '">' + q + '</button>').join('') +
            '</div>' +
            '<div class="staff-row">' +
              '<input id="staffText" class="staff-input" placeholder="스태프에게 전할 말" maxlength="80">' +
              '<button class="btn btn-sm btn-blood" id="btnStaffText">전송</button>' +
            '</div>' +
            '<div class="staff-row">' +
              '<button class="btn btn-sm btn-blood page-all-btn" id="btnPageAll">🚨 단체 호출!</button>' +
            '</div>' +
            '<div class="staff-row">' +
              '<button class="btn btn-sm btn-blood" id="btnStaffTalk">🎙 스태프에게 말하기</button>' +
            '</div>' +
            '<div class="staff-row">' +
              '<button class="btn btn-sm" id="btnStaffCall">🔔 스태프 호출</button>' +
              '<button class="btn btn-sm btn-ghost" id="btnStaffListen">🔊 무전 듣기</button>' +
            '</div>' +
            '<ul class="radio-log" id="radioLog"><li class="radio-empty">스태프 무전 대기 중</li></ul>' +
          '</div>' +

          '<div class="panel ops-panel">' +
            '<div class="panel-h"><span>힌트 전송 · TTS</span>' +
              '<label class="switch"><input type="checkbox" id="ttsOn" checked><i></i><span>음성</span></label>' +
            '</div>' +
            '<textarea id="hintText" class="hint-text" rows="2" placeholder="힌트 문구를 입력하세요"></textarea>' +
            '<div class="presets" id="presets">' +
              PRESETS.map((p) => '<button class="preset" data-preset="' + esc(p) + '">' + p + '</button>').join('') +
            '</div>' +
            '<div class="hint-row">' +
              '<button class="btn btn-blood" id="btnSendHint">힌트 전송</button>' +
              '<button class="btn btn-ghost btn-sm" id="btnSpeakOnly">음성만</button>' +
            '</div>' +
            '<ul class="hint-log" id="hintLog"></ul>' +
          '</div>' +

          '<div class="panel ops-panel clue-panel">' +
            '<div class="panel-h"><span>📍 단서 발견 현황</span><small id="clueCount">0 / 6</small></div>' +
            '<ul class="clue-list" id="clueList"></ul>' +
            '<div class="clue-btns">' +
              '<button class="btn btn-xs" id="btnClueQr">📜 단서 QR</button>' +
              '<button class="btn btn-xs btn-ghost" id="btnClueReset">초기화</button>' +
            '</div>' +
          '</div>' +

          '<div class="panel ops-panel log-panel">' +
            '<div class="panel-h"><span>🗂 통합 운영 로그</span><small id="logCount">0</small></div>' +
            '<ul class="log ops-log-list" id="log" aria-label="통합 운영 로그"></ul>' +
          '</div>' +
        '</div>' +
      '</main>' +
    '</div>';
  }

  function renderFaceLockBtn() {
    const b = EO.$('#btnFaceLock');
    if (!b) return;
    const on = !!(EO.Face && EO.Face.enabled && EO.Face.enabled(st.room));
    b.classList.toggle('on', on);
    b.textContent = on ? '🔐 얼굴잠금 ON' : '🔐 얼굴잠금';
    b.title = on ? '얼굴 잠금 등록됨 · 눌러서 다시 등록/해제' : '얼굴 잠금 설정 (등록)';
  }

  function camTile(n) {
    return '' +
    '<div class="cam" id="cam' + n + '" data-cam="' + n + '">' +
      '<div class="cam-stage">' +
        '<video class="cam-video" id="v' + n + '" autoplay playsinline webkit-playsinline muted preload="auto"></video>' +
        '<img class="cam-snap" id="snap' + n + '" alt="CAM ' + n + ' 스냅샷" hidden>' +
        '<div class="cam-empty" id="e' + n + '">' +
          '<div class="cam-empty-ic">▣</div>' +
          '<div class="cam-empty-t">CAM ' + n + '</div>' +
          '<div class="cam-empty-s">폰에서 <b>?mode=cam' + n + '</b> 접속</div>' +
          '<button class="btn btn-xs" data-qr="' + n + '">QR 보기</button>' +
        '</div>' +
        '<span class="cam-mode" id="m' + n + '" hidden>스냅샷</span>' +
        '<span class="cam-nv-badge" id="nv' + n + '" hidden>NVG</span>' +
        '<i class="cam-nv-scan" aria-hidden="true"></i>' +
        '<canvas class="cam-track" id="trk' + n + '" aria-hidden="true"></canvas>' +
        '<div class="cam-motion-bar">' +
          '<span class="cam-motion-badge" id="mo' + n + '" hidden>🚨 움직임 감지!</span>' +
          '<button class="cam-motion-snd" type="button" data-msnd="' + n + '" title="이 CAM 에 선택한 효과음을 보냄">🔊 소리 내기</button>' +
        '</div>' +
      '</div>' +
      '<div class="cam-bar">' +
        '<span class="cam-name">CAM ' + n + '</span>' +
        '<span class="cam-bat" id="b' + n + '" hidden></span>' +
        '<span class="cam-state" id="s' + n + '">대기</span>' +
        '<span class="cam-btns">' +
          '<button class="ibtn" data-nvbtn="' + n + '" title="야간투시 (OFF → NVG → IR)" aria-label="야간투시" aria-pressed="false">🌙</button>' +
          '<button class="ibtn" data-trkbtn="' + n + '" title="CAM ' + n + ' 사람 추적 OFF" aria-label="사람 추적" aria-pressed="false">🎯</button>' +
          '<button class="ibtn" data-snap="' + n + '" title="스냅샷 모드" aria-label="스냅샷 모드" aria-pressed="false">▤</button>' +
          '<button class="ibtn" data-fs="' + n + '" title="전체화면" aria-label="전체화면">⛶</button>' +
          '<button class="ibtn" data-re="' + n + '" title="다시 연결" aria-label="다시 연결">⟳</button>' +
        '</span>' +
      '</div>' +
    '</div>';
  }

  function extTile() {
    return '' +
    '<div class="cam cam-ext">' +
      '<div class="cam-ext-head">외부 카메라 슬롯<small>A9 / X5 등 전용 앱</small></div>' +
      '<label class="ck"><input type="checkbox" data-ext="0"><span>앱 실행 · 와이파이 연결</span></label>' +
      '<label class="ck"><input type="checkbox" data-ext="1"><span>4번 방 고정 거치 완료</span></label>' +
      '<label class="ck"><input type="checkbox" data-ext="2"><span>녹화 · 클라우드 확인</span></label>' +
      '<input class="ext-note" id="extNote" placeholder="메모 (예: 5번 폐교 구역 창가)" maxlength="60">' +
    '</div>';
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- 배선 ---------------- */

  function wire() {
    const $ = EO.$;

    // 👥 접속 인원 배지 — 누르면 지금 접속 중인 기기 목록을 토스트로 보여준다
    const ob = $('#onlineBadge');
    if (ob) {
      ob.addEventListener('click', () => {
        const list = onlineList();
        EO.toast('👥 접속 중 ' + list.length + '기기 · ' + list.map(devLabel).join(' · '), { ms: 4000 });
      });
    }

    $('#roomCode').value = st.room;
    $('#roomCode').addEventListener('change', (e) => {
      const next = EO.normalizeRoom(e.target.value);
      if (!next || next === st.room) { e.target.value = st.room; return; }
      st.room = next;
      EO.store.set('room', next);
      const u = new URL(location.href);
      u.searchParams.set('room', next);
      location.href = u.toString();
    });

    EO.$('#btnQr').addEventListener('click', () => showQr());
    EO.$('#btnRollRoom').addEventListener('click', () => {
      const code = 'ROOM-' + String(Math.floor(1000 + Math.random() * 9000));
      EO.$('#roomCode').value = code;
      EO.$('#roomCode').dispatchEvent(new Event('change'));
    });

    $('#btnStart').addEventListener('click', () => {
      if (st.running) pauseTimer(); else startTimer();
    });
    $('#btnPlus').addEventListener('click', () => bump(60000));
    $('#btnMinus').addEventListener('click', () => bump(-60000));
    $('#btnReset').addEventListener('click', resetTimer);
    EO.$('#btn6min').addEventListener('click', () => setTimerPreset(360000));
    EO.$('#btn10min').addEventListener('click', () => setTimerPreset(DEFAULT_TOTAL));
    EO.$$('#tvDispRow [data-tvdisp]').forEach((b) => {
      b.addEventListener('click', () => setTvDisplay(b.dataset.tvdisp));
    });
    renderTvDisplay();

    $('#btnProgNext').addEventListener('click', () => {
      st.done[st.step - 1] = true;
      if (st.step < 6) st.step++;
      publishProgress();
      renderProgress();
      addLog('구역 ' + st.step + ' 진행 시작');
    });
    $('#btnProgReset').addEventListener('click', () => {
      st.step = 1;
      st.done = [false, false, false, false, false, false];
      publishProgress();
      renderProgress();
      addLog('진행 구역 초기화', 'dim');
    });

    EO.$$('#targetChips .chip').forEach((c) => {
      c.addEventListener('click', () => {
        st.target = c.dataset.target;
        EO.$$('#targetChips .chip').forEach((x) => x.classList.toggle('active', x === c));
      });
    });

    // 🔊 내 기기 미리듣기 토글 (기본값 ON · 끄면 원격 기기로만 조용히 전송)
    const pv = EO.$('#previewOn');
    if (pv) {
      pv.addEventListener('change', () => {
        st.preview = !!pv.checked;
        EO.store.set('soundPreview', st.preview);
        renderPreview();
        global.__EO_PREVIEW_CHANGED = { on: st.preview, at: Date.now() };
        if (st.preview) {
          EO.toast('🔊 관제실에서도 같은 소리를 재생해요', { ms: 2400 });
        } else {
          // 조용히 조종 모드 — 관제실에서 울리던 소리도 함께 멈춘다 (원격 기기는 그대로)
          try { EO.Sound.stop(); } catch (e) { /* 무시 */ }
          try { EO.Tension.set(0); } catch (e) { /* 무시 */ }
          EO.toast('🔇 관제실 소리 끔 · 원격 기기로만 전송해요', { ms: 2800 });
        }
      });
    }
    renderPreview();

    // 🔁 연속 재생 토글 (기본 OFF · 누른 사운드를 멈출 때까지 반복)
    const lp = EO.$('#loopOn');
    if (lp) {
      lp.addEventListener('change', () => {
        st.loop = !!lp.checked;
        EO.store.set('soundLoop', st.loop);
        renderLoop();
        global.__EO_LOOP_CHANGED = { on: st.loop, at: Date.now() };
        EO.toast(st.loop
          ? '🔁 연속 재생 ON · 사운드가 멈출 때까지 반복돼요'
          : '▶ 연속 재생 OFF · 한 번만 재생해요', { ms: 2400 });
      });
    }
    renderLoop();

    EO.$$('#soundGrid .sound-btn').forEach((b) => {
      b.addEventListener('click', () => sendSound(b.dataset.sound, b));
    });

    EO.$$('.fx-row [data-fx]').forEach((b) => {
      b.addEventListener('click', () => sendFx(b.dataset.fx));
    });
    renderBlackout();
    EO.$$('#macroRow [data-macro]').forEach((b) => {
      b.addEventListener('click', () => runMacro(b.dataset.macro));
    });

    EO.$$('.presets .preset').forEach((p) => {
      p.addEventListener('click', () => {
        $('#hintText').value = p.dataset.preset;
        $('#hintText').focus();
      });
    });

    $('#ttsOn').addEventListener('change', (e) => { st.tts = e.target.checked; });
    $('#btnSendHint').addEventListener('click', () => sendHint(true));
    $('#btnSpeakOnly').addEventListener('click', () => sendHint(false));

    EO.$$('.cam-btns [data-fs]').forEach((b) => {
      b.addEventListener('click', () => fullscreen(b.dataset.fs));
    });
    EO.$$('.cam-btns [data-re]').forEach((b) => {
      b.addEventListener('click', () => requestStream(parseInt(b.dataset.re, 10), true));
    });
    EO.$$('[data-qr]').forEach((b) => {
      b.addEventListener('click', () => showQr(parseInt(b.dataset.qr, 10)));
    });
    EO.$$('[data-snap]').forEach((b) => {
      b.addEventListener('click', () => toggleSnap(parseInt(b.dataset.snap, 10)));
    });

    // 🌙 야간투시 — 전체 순환(OFF → NVG → IR) + 캠별 버튼
    const nvAll = EO.$('#btnNvAll');
    if (nvAll) nvAll.addEventListener('click', cycleNvAll);
    EO.$$('[data-nvbtn]').forEach((b) => {
      b.addEventListener('click', () => cycleNvTile(parseInt(b.dataset.nvbtn, 10)));
    });
    applyNv();

    // 📺 TV 연결 (OPS / HDMI)
    EO.$('#btnTv').addEventListener('click', showTvConnect);

    // 📍 단서 현황
    EO.$('#btnClueReset').addEventListener('click', resetClues);
    EO.$('#btnClueQr').addEventListener('click', () => showQr(null, true));

    // 🎧 스피커 연결 확인
    EO.$('#btnSpeaker').addEventListener('click', () => EO.Sound.testSpeaker('관제실 스피커 확인'));

    // 🔐 얼굴 잠금 설정 (등록·재등록·해제)
    const faceBtn = EO.$('#btnFaceLock');
    if (faceBtn) {
      faceBtn.addEventListener('click', () => {
        if (EO.Face && EO.Face.openSetup) EO.Face.openSetup(st.room);
      });
      renderFaceLockBtn();
    }

    // 🛑 비상 정지 (PANIC)
    EO.$('#btnPanic').addEventListener('click', panic);

    // ⚠️ 예비 패닉 수신 팝업
    EO.$('#prePanicGo').addEventListener('click', prePanicGo);
    EO.$('#prePanicOk').addEventListener('click', prePanicClear);

    // 💓 공포 텐션
    const tr = EO.$('#tension');
    tr.addEventListener('input', () => { setTension(parseInt(tr.value, 10), 300); });
    EO.$$('[data-tension]').forEach((b) => {
      b.addEventListener('click', () => {
        tr.value = b.dataset.tension;
        setTension(parseInt(b.dataset.tension, 10), 0);
      });
    });
    EO.$('#btnTensionOff').addEventListener('click', () => { tr.value = '0'; setTension(0, 0); });

    // 👣 발소리 릴레이
    EO.$$('[data-step]').forEach((b) => {
      b.addEventListener('click', () => footstepRelay(b.dataset.step));
    });

    // 📺 TV 암전 공포 연출
    const op = EO.$('#ghostOpacity');
    op.addEventListener('input', () => { EO.$('#ghostOpVal').textContent = Number(op.value).toFixed(2); });
    EO.$$('[data-ghost]').forEach((b) => {
      b.addEventListener('click', () => sendGhost(b.dataset.ghost, true));
    });
    EO.$$('[data-ghost-opt]').forEach((b) => {
      b.addEventListener('click', () => sendGhost('', false));
    });
    EO.$('#btnGhostSend').addEventListener('click', () => {
      const t = (EO.$('#ghostText').value || '').trim();
      if (!t) { EO.toast('띄울 문구를 입력해 주세요'); return; }
      sendGhost(t, false);
      EO.$('#ghostText').value = '';
    });

    // 📵 서랍 폰 무음 문자
    EO.$$('[data-sms]').forEach((b) => {
      b.addEventListener('click', () => sendGhostSms(b.dataset.sms));
    });
    EO.$('#btnDrawerSend').addEventListener('click', () => {
      const t = (EO.$('#drawerText').value || '').trim();
      if (!t) { EO.toast('보낼 문구를 입력해 주세요'); return; }
      sendGhostSms(t);
      EO.$('#drawerText').value = '';
    });
    // 📱 서랍 폰 전용 연결 QR — ?mode=drawer 링크를 바로 띄운다
    EO.$('#btnDrawerQr').addEventListener('click', () => openQr('drawer'));
    renderDrawerState();

    // 🤫 소음 감지기 원격 설정
    const nth = EO.$('#noiseThr');
    nth.addEventListener('input', () => { EO.$('#noiseCfgVal').textContent = nth.value; });
    EO.$('#btnNoiseOn').addEventListener('click', () => sendNoiseCfg(true));
    EO.$('#btnNoiseOff').addEventListener('click', () => sendNoiseCfg(false));

    // 대기 인원 · 대기 팀
    EO.$$('[data-wait]').forEach((b) => {
      b.addEventListener('click', () => bumpWait(b.dataset.wait, parseInt(b.dataset.delta, 10)));
    });
    EO.$('#btnWaitReset').addEventListener('click', () => setWait(0, 0, true));

    // 유튜브 BGM
    EO.$('#btnYtPlay').addEventListener('click', () => sendYt('play'));
    EO.$('#btnYtPause').addEventListener('click', () => sendYt('pause'));
    EO.$('#btnYtStop').addEventListener('click', () => sendYt('stop'));
    EO.$$('#ytPresets .yt-preset').forEach((b) => {
      b.addEventListener('click', () => {
        EO.$('#ytUrl').value = 'https://youtu.be/' + b.dataset.ytPreset;
        sendYt('play', b.dataset.ytPreset, b.dataset.ytName);
      });
    });

    // 🚪 스태프 요청창 — 패널 안에서 바로 처리 (바깥 플로팅 큐와 같은 목록이라 어느 쪽에서 눌러도 함께 사라진다)
    const pj = EO.$('#panelJoinList');
    if (pj) {
      pj.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pj]');
        if (!b) return;
        const row = b.closest('[data-sid]');
        if (row) resolveJoin(row.dataset.sid, b.dataset.pj === 'ok');
      });
    }
    const pa = EO.$('#panelAprList');
    if (pa) {
      pa.addEventListener('click', (e) => {
        const b = e.target.closest('[data-pa]');
        if (!b) return;
        const row = b.closest('[data-req]');
        if (row) resolveApproval(row.dataset.req, b.dataset.pa === 'ok');
      });
    }
    const pr = EO.$('#panelApprovedList');
    if (pr) {
      pr.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rel]');
        if (b) releaseStaff(b.dataset.rel);
      });
    }
    renderStaffReqPanel();

    // 스태프 무전
    EO.$$('#staffQuick .staff-q').forEach((b) => {
      b.addEventListener('click', () => sendStaffText(b.dataset.staffMsg));
    });
    EO.$('#btnStaffText').addEventListener('click', onStaffTextSend);
    EO.$('#staffText').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); onStaffTextSend(); }
    });
    EO.$('#btnStaffTalk').addEventListener('click', onStaffTalk);
    EO.$('#btnStaffCall').addEventListener('click', () => {
      EO.Sound.arm();
      sendStaffCall();
    });
    EO.$('#btnPageAll').addEventListener('click', () => {
      EO.Sound.arm();
      pageAll('관제실');
    });
    EO.$('#btnStaffListen').addEventListener('click', () => {
      EO.Sound.arm().then(() => {
        const b = EO.$('#btnStaffListen');
        if (b) b.classList.add('on');
        EO.toast('무전 소리 준비 완료');
      });
    });

    reinforceVideos();
    document.addEventListener('pointerdown', retryAllVideos, true);

    // 외부 카메라 체크리스트 기억
    const saved = EO.store.get('extCam', { cks: [false, false, false], note: '' });
    EO.$$('[data-ext]').forEach((cb) => {
      cb.checked = !!saved.cks[cb.dataset.ext];
      cb.addEventListener('change', saveExt);
    });
    const note = $('#extNote');
    note.value = saved.note || '';
    note.addEventListener('change', saveExt);

    /* ---------- 2026-12-13 · 👻 공포 연출 14종 & 관제 확장 배선 ---------- */

    // 👻 귀신 + 소리 선택 송출
    EO.$$('#gsTargets [data-gs-target]').forEach((c) => {
      c.addEventListener('click', () => toggleGsTarget(c.dataset.gsTarget));
    });
    if ($('#btnGhostBroadcast')) $('#btnGhostBroadcast').addEventListener('click', () => sendGhostBroadcast());

    // 🤡 쏘우 오프닝 & 탈출자 명단
    if ($('#btnSawAdd')) $('#btnSawAdd').addEventListener('click', () => addEscapee());
    if ($('#sawName')) $('#sawName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addEscapee(); }
    });
    if ($('#btnSawPreview')) $('#btnSawPreview').addEventListener('click', () => previewSaw(false));
    if ($('#btnSawSend')) $('#btnSawSend').addEventListener('click', () => previewSaw(true));
    if ($('#btnSawSpeak')) $('#btnSawSpeak').addEventListener('click', () => speakSaw());
    if ($('#btnSawVoice')) $('#btnSawVoice').addEventListener('click', () => voiceSaw());
    if ($('#btnSawRec')) $('#btnSawRec').addEventListener('click', () => sawRecPress());
    if ($('#btnSawRecResend')) $('#btnSawRecResend').addEventListener('click', () => sawRecResend());
    if ($('#btnSawRefWhisper')) $('#btnSawRefWhisper').addEventListener('click', () => sendSawRef('saw_ref_whisper'));
    if ($('#btnSawRefDeep')) $('#btnSawRefDeep').addEventListener('click', () => sendSawRef('saw_ref_deep'));
    EO.$$('#sawPresets [data-saw-preset]').forEach((b) => {
      b.addEventListener('click', () => setSawPreset(b.dataset.sawPreset));
    });
    if ($('#btnSawGlitch')) $('#btnSawGlitch').addEventListener('click', () => glitchSaw());
    if ($('#btnSawStop')) $('#btnSawStop').addEventListener('click', () => stopSaw());
    if ($('#sawText')) $('#sawText').addEventListener('keydown', (e) => {
      // Enter 는 줄바꿈, Ctrl/⌘+Enter 로 바로 말한다
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); speakSaw(); }
    });
    if ($('#sawTimerOn')) $('#sawTimerOn').addEventListener('change', (e) => {
      st.sawTimer = !!e.target.checked;
      global.__EO_SAW_LIST = Object.assign({}, global.__EO_SAW_LIST, { timer: st.sawTimer });
    });

    // 🗣️ 이름 귓속말
    ['#ctlName1', '#ctlName2'].forEach((sel) => {
      const inp = $(sel);
      if (!inp) return;
      inp.addEventListener('input', () => namesFromInputs());
      inp.addEventListener('change', () => saveNames());
    });
    if ($('#btnWhisperName')) $('#btnWhisperName').addEventListener('click', () => sendWhisperName());

    // 📺 TV 공포 연출
    if ($('#btnCctvToggle')) $('#btnCctvToggle').addEventListener('click', () => setCctv(!st.cctv));
    if ($('#cctvTarget')) $('#cctvTarget').addEventListener('change', (e) => {
      const prev = st.cctvTarget;
      const next = e.target.value;
      st.cctvTarget = next;
      // 켜 둔 상태에서 대상만 바꾸면 이전 대상은 끄고 새 대상으로 옮긴다
      if (st.cctv) {
        if (prev && prev !== next) setCctv(false, prev);
        setCctv(true, next);
      }
      renderTvScare();
    });
    if ($('#sawTarget')) $('#sawTarget').addEventListener('change', (e) => {
      const prev = st.sawTarget;
      st.sawTarget = e.target.value;
      // 빌리가 떠 있는 중에 대상만 바꾸면 이전 기기에서 내리고 새 기기에 다시 띄운다
      if (st.sawLive && prev && prev !== st.sawTarget) {
        bus.pub('s', { k: 'tv_saw_stop', target: prev });
        previewSaw(true);
        return;
      }
      renderSawPanel();
    });
    if ($('#btnSilNext')) $('#btnSilNext').addEventListener('click', () => silStepNext());
    if ($('#btnSilReset')) $('#btnSilReset').addEventListener('click', () => silReset());
    if ($('#btnRunaway')) $('#btnRunaway').addEventListener('click', () => toggleRunaway());

    // 🩺 헬스체크
    if ($('#btnHealthCheck')) $('#btnHealthCheck').addEventListener('click', () => runHealthCheck());

    // 🎥 움직임 감지
    if ($('#btnMotionToggle')) $('#btnMotionToggle').addEventListener('click', () => setMotion(!st.motionOn));
    if ($('#motionSens')) {
      $('#motionSens').value = String(st.motionThreshold);
      $('#motionSens').addEventListener('change', (e) => setMotionThreshold(e.target.value));
    }
    if ($('#motionSound')) {
      $('#motionSound').value = st.motionSound;
      $('#motionSound').addEventListener('change', (e) => {
        st.motionSound = e.target.value;
        saveRoomState({ motionCfg: { enabled: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold } });
        publishMotionCfg('all');
        global.__EO_CTL_MOTION_CFG = { on: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold };
      });
    }
    EO.$$('[data-msnd]').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); sendMotionSound(parseInt(b.dataset.msnd, 10), b); });
    });

    // 🎙 도청 에코
    if ($('#wireTapFrom')) $('#wireTapFrom').addEventListener('change', (e) => { st.wireFrom = e.target.value; });
    if ($('#wireTapTo')) $('#wireTapTo').addEventListener('change', (e) => { st.wireTo = e.target.value; });
    if ($('#btnWiretap')) $('#btnWiretap').addEventListener('click', () => sendWiretap());

    // 🔊 초자연 소리
    if ($('#btnTinnitus')) $('#btnTinnitus').addEventListener('click', () => sendSoundTool('tinnitus'));
    if ($('#btnClockWarp')) $('#btnClockWarp').addEventListener('click', () => sendSoundTool('clock_warp'));
    if ($('#btnBreathPan')) $('#btnBreathPan').addEventListener('click', () => sendSoundTool('breath_pan'));

    // 🪫 가짜 배터리
    if ($('#btnBatteryDie')) $('#btnBatteryDie').addEventListener('click', () => sendBatteryTrap(true));
    if ($('#btnBatteryOff')) $('#btnBatteryOff').addEventListener('click', () => sendBatteryTrap(false));

    renderGhostSend();
    renderSawPanel();
    initSawVoice();          // 🎙️ 직쏘 변조 녹음 엔진 ↔ 관제실 UI
    renderNames();
    renderTvScare();
    renderHealth(false);
    syncMotionUI();

    // 키보드 단축키 (키보드 독 사용 시)
    document.addEventListener('keydown', onKey);

    // 진행 구역 칩
    renderProgress();
  }

  function onKey(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); st.running ? pauseTimer() : startTimer(); }
    else if (k === 'ArrowUp' || k === '+') { e.preventDefault(); bump(60000); }
    else if (k === 'ArrowDown' || k === '-') { e.preventDefault(); bump(-60000); }
    else if (k === 'r' || k === 'R') { resetTimer(); }
  }

  function saveExt() {
    const cks = EO.$$('[data-ext]').map((cb) => cb.checked);
    EO.store.set('extCam', { cks, note: EO.$('#extNote').value });
  }

  /* ---------------- 버스 ---------------- */

  function startBus() {
    bus = EO.Bus;
    bus.payload = { label: '관제실' };
    bus.on('status', onBusStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('sig', onSignal);
    bus.on('snap', onSnap);
    bus.on('stf', onRadio);
    bus.on('up', () => {
      // 관제실이 방의 단일 진실 — 접속·재접속할 때마다 움직임 설정을 폰에 다시 맞긴다
      publishMotionCfg('all');
    });
    bus.start({ room: st.room, role: 'control', prefix: 'ctl' });
  }

  function onBusStatus(kind, info) {
    const el = EO.$('#live');
    if (kind === 'online') {
      el.className = 'live on';
      EO.$('.live-t', el).textContent = '실시간 연결됨';
      addLog('브로커 연결 · ' + shortBroker(info));
    } else if (kind === 'connecting') {
      el.className = 'live';
      EO.$('.live-t', el).textContent = '연결 중…';
    } else if (kind === 'offline') {
      el.className = 'live off';
      EO.$('.live-t', el).textContent = '연결 끊김 · 재시도';
      addLog('브로커 연결 끊김', 'warn');
    } else if (kind === 'failover') {
      addLog('예비 브로커로 전환', 'warn');
    }
  }

  function shortBroker(u) {
    return String(u || '').replace(/^wss:\/\//, '').replace(/\/mqtt$/, '');
  }

  function onState(msg) {
    if (msg.k === 'hello' && msg.role !== 'control') {
      // 새 기기가 들어오면 현재 상태를 다시 뿌린다
      publishTimer();
      publishProgress();
      publishWait();
      syncChat();
      pushSync(msg.from || msg.cid || '');
      // 폰은 연결 직후 관제실의 움직임 설정을 바로 받아야 화면·실제 상태가 어긋나지 않는다
      const cm = /^cam([123])$/.exec(String(msg.role || ''));
      if (cm) publishMotionCfg('cam' + cm[1]);
    } else if (msg.k === 'sync_req') {
      // 스태프·폰·TV가 접속/재접속하며 전체 상태를 요청
      const target = msg.from || msg.cid || '';
      pushSync(target);
      if (msg.role === 'staff' && msg.staffId && OPS().read(st.room).approvedIds.indexOf(msg.staffId) >= 0) {
        // 이미 승인된 기기는 조용히 통과시켜 준다
        bus.pub('s', { k: 'join_res', targetId: msg.staffId, approved: true, nick: msg.nick || '', silent: true, from: '관제실' });
      }
      global.__EO_SYNC_REQ = { from: msg.role || '', at: Date.now() };
    } else if (msg.k === 'sync_state') {
      // 관제실이 단일 진실이므로 다른 기기가 보낸 상태는 무시
      return;
    } else if (msg.k === 'ops_log') {
      if (msg.entry && OPS().mergeAndSaveLog(st.room, [msg.entry]).added) renderOpsLog();
    } else if (msg.k === 'room_patch') {
      if (msg.from !== 'control') applyRoomPatch(msg.patch);
    } else if (msg.k === 'wait') {
      applyWait(msg, false);
    } else if (msg.k === 'chat_sync') {
      if (EO.Chat.merge(st.room, msg.items)) renderRadioLog();
    } else if (msg.k === 'yt_state') {
      if (!msg.role) return;
      st.ytStates[msg.role] = { state: msg.state, vid: msg.vid || '', at: Date.now() };
      renderYtStatus();
    } else if (msg.k === 'page_all') {
      // 다른 기기가 보낸 단체 호출 — 내 화면에서도 울린다
      EO.Alarm.fire(msg.from || '전체');
      pushRadio({ id: 'p' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'call', text: '전체 호출', from: msg.from || '전체', at: Date.now(), dir: 'in' });
      addLog('🚨 단체 호출 수신 · ' + (msg.from || '전체'), 'warn');
    } else if (msg.k === 'clue_found') {
      markClue(msg.id, msg.title, msg.time || Date.now());
      pushRadio({ id: 'c' + msg.id + (msg.ts || ''), kind: 'text', text: '📍 단서 발견 · ' + (msg.title || ('단서 ' + msg.id)), from: '단서', at: Date.now(), dir: 'in' });
      addLog('📍 단서 발견 · ' + (msg.title || msg.id), 'good');
    } else if (msg.k === 'clue_reset') {
      st.clues = {};
      saveClues();
      renderClues();
      saveRoomState({ foundClues: {} });
      addLog('📍 단서 현황 초기화 수신', 'dim', 'system');
    } else if (msg.k === 'clue_set') {
      EO.saveClue(st.room, msg.id, { title: msg.title, body: msg.body });
      renderClues();
      addLog('📜 단서 ' + msg.id + ' 수정 수신', 'dim');
    } else if (msg.k === 'noise_alert') {
      const who = 'CAM ' + (msg.cam || '?');
      addLog('⚠️ ' + who + ' 소음 초과 (' + (msg.volume || 0) + ')', 'warn');
      EO.toast('⚠️ ' + who + ' 소음 초과 · 볼륨 ' + (msg.volume || 0), { tone: 'warn', ms: 4200 });
    } else if (msg.k === 'motion_alert') {
      // 🎥 폰이 감지한 움직임 — 해당 CAM 타일에 배지 + 소리 버튼
      handleMotionAlert(msg);
    } else if (msg.k === 'health_pong') {
      // 🩺 기기 헬스체크 응답
      addHealth(msg.role, Object.assign({ __cid: msg.cid || '' }, msg));
    } else if (msg.k === 'wiretap_fail') {
      const from = String(msg.from || 'cam').toUpperCase();
      const s = EO.$('#wiretapState');
      if (s) s.textContent = '❌ ' + from + ' 녹음 실패 · ' + (msg.reason || '마이크 오류');
      addLog('🎙 도청 녹음 실패 · ' + from + ' (' + (msg.reason || 'error') + ')', 'warn');
      EO.toast('🎙 ' + from + ' 마이크를 열 수 없어요 · 권한을 확인해 주세요', { tone: 'warn', ms: 3600 });
      global.__EO_WIRETAP_FAIL = { from: msg.from || '', reason: msg.reason || '', at: Date.now() };
    } else if (msg.k === 'saw_done') {
      addLog('🤡 쏘우 오프닝 종료 · 화면 꺼짐' + (msg.startTimer ? ' · 타이머 시작' : ''), 'warn', 'effect');
      global.__EO_SAW_DONE = { at: Date.now(), startTimer: !!msg.startTimer };
      if (msg.startTimer && !st.running) startTimer();
    } else if (msg.k === 'panic') {
      // 다른 기기가 누른 비상 정지
      if (st.running) pauseTimer();
      stopRelay();
      const tr2 = EO.$('#tension');
      if (tr2) tr2.value = '0';
      const tv2 = EO.$('#tensionVal');
      if (tv2) tv2.textContent = '0% · 45 BPM';
      EO.Panic.fire(msg.from || '전체');
      pushRadio({ id: 'x' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'panic', text: '비상 정지 (PANIC)', from: msg.from || '전체', at: Date.now(), dir: 'in' });
      addLog('🛑 PANIC 수신 · ' + (msg.from || '전체'), 'warn');
    }
  }

  function onPresence(msg, cid) {
    st.devices[cid] = { role: msg.role, at: Date.now(), bat: msg.bat || null, label: msg.label || '' };
    if (msg.role && msg.role !== 'control') {
      const cur = st.devices[cid].role;
      if (/^cam\d+$/.test(cur)) {
        const n = parseInt(cur.slice(3), 10);
        if (st.cams[n]) st.cams[n].nodeSeen = Date.now();
      }
    }
    renderDevices();
  }

  /* ---------------- 🗂 ROOM_STATE (단일 상태 저장) ---------------- */

  // 관제실이 방의 단일 진실(authority). 접속/재접속 기기는 SYNC_REQ → SYNC_STATE 로 전체를 받는다.
  function currentRoomState() {
    const s = OPS().read(st.room);
    return {
      room: st.room,
      rev: s.rev,
      timer: {
        durationSec: Math.max(1, Math.round((st.total || DEFAULT_TOTAL) / 1000)),
        isRunning: !!st.running,
        endTime: st.running ? Math.round(st.endAt) : 0,
        remainingMs: Math.max(0, Math.round(st.remain))
      },
      currentZone: st.step,
      zoneDone: st.done.slice(),
      tvDisplay: st.tvDisplay || 'black',
      waitPeople: st.waitCount,
      waitTeams: st.waitTeams,
      foundClues: st.clues || {},
      checklist: Array.isArray(s.checklist) ? s.checklist : [false, false, false, false],
      // 🤡 탈출자 명단 · 🗣️ 참가자 이름 · 🎥 움직임 설정
      escapees: Array.isArray(s.escapees) ? s.escapees.slice(0, 20) : st.escapees.slice(0, 20),
      names: Array.isArray(s.names) ? s.names.slice(0, 2) : st.names.slice(0, 2),
      motionCfg: { enabled: !!st.motionOn, sound: st.motionSound, threshold: Number(st.motionThreshold) || 3 },
      chatLogs: s.chatLogs.slice(0, 100),
      approvedIds: s.approvedIds.slice(0, 50),
      approvedStaff: OPS().approvedStaffOf(s),
      revokedIds: (s.revokedIds || []).slice(-50),
      updatedAt: Date.now()
    };
  }

  function saveTimerState() {
    if (!OPS()) return;
    OPS().patch(st.room, {
      timer: {
        durationSec: Math.max(1, Math.round((st.total || DEFAULT_TOTAL) / 1000)),
        isRunning: !!st.running,
        endTime: st.running ? Math.round(st.endAt) : 0,
        remainingMs: Math.max(0, Math.round(st.remain))
      }
    });
  }

  function saveRoomState(part) {
    if (!OPS()) return;
    OPS().patch(st.room, part || {});
  }

  function restoreRoom() {
    if (!OPS()) return;
    OPS().migrateChat(st.room);
    const s = OPS().read(st.room);
    st.roomState = s;
    // 타이머 — endTime 타임스탬프 기준이라 새로고침·재접속해도 오차 없이 이어진다
    st.total = Math.max(60000, (Number(s.timer.durationSec) || 600) * 1000);
    if (s.timer.isRunning && s.timer.endTime) {
      st.endAt = Number(s.timer.endTime);
      st.remain = Math.max(0, st.endAt - Date.now());
      st.running = st.remain > 0;
      if (!st.running) { st.remain = 0; OPS().patch(st.room, { timer: { isRunning: false, endTime: 0, remainingMs: 0 } }); }
    } else {
      st.running = false;
      st.remain = Math.max(0, Number(s.timer.remainingMs) || st.total);
      if (st.remain <= 0 && !s.timer.remainingMs) st.remain = st.total;
    }
    st.endTime = st.endAt;
    st.step = Math.max(1, Math.min(6, Number(s.currentZone) || 1));
    st.done = Array.isArray(s.zoneDone) && s.zoneDone.length === 6 ? s.zoneDone.slice() : [false, false, false, false, false, false];
    st.waitCount = Math.max(0, Number(s.waitPeople) || 0);
    st.waitTeams = Math.max(0, Number(s.waitTeams) || 0);
    if (s.foundClues && Object.keys(s.foundClues).length) {
      st.clues = Object.assign({}, st.clues || {}, s.foundClues);
      saveClues();
    }
    // 🤡 탈출자 명단 · 🗣️ 이름 · 🎥 움직임 설정 복구 (ROOM_STATE + localStorage)
    st.escapees = Array.isArray(s.escapees) ? s.escapees.map(String).slice(0, 20) : (EO.store.get('escapees_' + st.room, []) || []).map(String).slice(0, 20);
    st.names = Array.isArray(s.names) ? s.names.slice(0, 2).map((n) => String(n || '').slice(0, 12)) : (EO.store.get('names_' + st.room, []) || []).slice(0, 2).map((n) => String(n || ''));
    while (st.names.length < 2) st.names.push('');
    if (s.motionCfg && typeof s.motionCfg === 'object') {
      st.motionOn = s.motionCfg.enabled !== false;
      if (s.motionCfg.sound) st.motionSound = s.motionCfg.sound;
      const thr = Number(s.motionCfg.threshold);
      if (isFinite(thr) && thr > 0) st.motionThreshold = thr;
    }
    global.__EO_ROOM_STATE = s;
  }

  function roomTick() {
    if (!st.mounted) return;
    // 200ms 마다 endTime - Date.now() 로 남은 시간을 다시 계산한다
    if (st.running) {
      const left = st.endAt - Date.now();
      if (left <= 0) {
        st.remain = 0;
        st.running = false;
        st.endTime = 0;
        renderTimer();
        saveTimerState();
        publishTimer();
        addLog('시간 종료', 'warn', 'system');
      } else {
        st.remain = left;
        if (st.endTime !== st.endAt) st.endTime = st.endAt;
        renderTimer();
      }
    }
    // 하트비트: 새 기기가 타이머를 놓치지 않게 주기적으로 상태를 다시 뿌린다
    syncBeat = (syncBeat || 0) + 1;
    if (syncBeat % 50 === 0 && bus && bus.connected) publishTimer();  // 10초
  }

  function applyRoomPatch(part) {
    if (!part || typeof part !== 'object') return;
    if (typeof part.currentZone === 'number') {
      st.step = Math.max(1, Math.min(6, part.currentZone));
      renderProgress();
    }
    if (Array.isArray(part.zoneDone) && part.zoneDone.length === 6) {
      st.done = part.zoneDone.slice();
      renderProgress();
    }
    if (typeof part.waitPeople === 'number' || typeof part.waitTeams === 'number') {
      if (typeof part.waitPeople === 'number') st.waitCount = Math.max(0, Math.round(part.waitPeople));
      if (typeof part.waitTeams === 'number') st.waitTeams = Math.max(0, Math.round(part.waitTeams));
      renderWait();
      publishWait();
    }
    if (part.foundClues && typeof part.foundClues === 'object') {
      st.clues = Object.assign({}, st.clues || {}, part.foundClues);
      saveClues();
      renderClues();
    }
    if (Array.isArray(part.escapees)) {
      st.escapees = part.escapees.map(String).slice(0, 20);
      renderSawPanel();
    }
    if (Array.isArray(part.names)) {
      st.names = part.names.slice(0, 2).map((n) => String(n || '').slice(0, 12));
      while (st.names.length < 2) st.names.push('');
      renderNames();
    }
    if (part.motionCfg && typeof part.motionCfg === 'object') {
      st.motionOn = part.motionCfg.enabled !== false;
      if (part.motionCfg.sound) st.motionSound = part.motionCfg.sound;
      const thr = Number(part.motionCfg.threshold);
      if (isFinite(thr) && thr > 0) st.motionThreshold = thr;
      syncMotionUI();
      publishMotionCfg('all');
    }
    saveRoomState(part);
  }

  // 요청한 기기에 전체 ROOM_STATE 회신 (SYNC_REQ → SYNC_STATE)
  function pushSync(target) {
    if (!bus || !bus.connected) return false;
    const state = currentRoomState();
    return bus.pub('s', { k: 'sync_state', target: target || '', state: state, from: 'control' });
  }

  /* ---------------- 타이머 ---------------- */

  function startTimer() {
    if (st.remain <= 0) st.remain = st.total;
    st.endAt = Date.now() + st.remain;   // 벽시계 기준 (새로고침·재접속에도 이어짐)
    st.endTime = st.endAt;
    st.running = true;
    publishTimer();
    renderTimer();
    saveTimerState();
    // TV는 검정 대기에서 시계만 보이는 화면으로 자연스럽게 넘어간다
    if (st.tvDisplay === 'black') setTvDisplay('clock');
    addLog('타이머 시작 · ' + EO.fmt(st.remain), 'system', 'system');
  }

  function pauseTimer() {
    st.remain = Math.max(0, st.endAt - Date.now());
    st.running = false;
    st.endTime = 0;
    publishTimer();
    renderTimer();
    saveTimerState();
    addLog('타이머 일시정지 · ' + EO.fmt(st.remain), 'system', 'system');
  }

  function bump(ms) {
    if (st.running) {
      st.endAt += ms;
      st.remain = Math.max(0, st.endAt - Date.now());
    } else {
      st.remain = Math.max(0, st.remain + ms);
    }
    if (st.remain > 99 * 60000) st.remain = 99 * 60000;
    publishTimer();
    renderTimer();
    saveTimerState();
    addLog((ms > 0 ? '+1분' : '−1분') + ' · ' + EO.fmt(st.remain), 'dim', 'system');
  }

  // ⏱ 프리셋 — 오늘은 6분 운영이 기본 (기존 10분도 그대로 선택 가능)
  function setTimerPreset(ms) {
    const total = Math.max(60000, Math.round(ms));
    st.running = false;
    st.total = total;
    st.remain = total;
    st.endTime = 0;
    publishTimer();
    renderTimer();
    saveTimerState();
    addLog('타이머 ' + EO.fmt(total) + ' 세팅', 'dim', 'system');
    EO.toast('⏱ ' + EO.fmt(total) + ' 세팅 · 시작을 누르면 카운트다운', { ms: 2600 });
    global.__EO_TIMER_PRESET = { total: total, at: Date.now() };
    return total;
  }

  // 📺 TV 표시 모드 원격 전환
  const TV_DISP_LABEL = { black: '순수 검정', clock: '시계만', full: '기본' };

  function setTvDisplay(mode) {
    const m = TV_DISP_LABEL[mode] ? mode : 'black';
    st.tvDisplay = m;
    if (bus) bus.pub('s', { k: 'tv_display', mode: m, from: '관제실' });
    saveRoomState({ tvDisplay: m });
    renderTvDisplay();
    addLog('📺 TV 화면 → ' + TV_DISP_LABEL[m], 'system', 'system');
    global.__EO_TV_DISPLAY_SET = { mode: m, at: Date.now() };
    return m;
  }

  function renderTvDisplay() {
    const el = EO.$('#tvDispState');
    if (el) el.textContent = TV_DISP_LABEL[st.tvDisplay] || '순수 검정';
    EO.$$('#tvDispRow [data-tvdisp]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tvdisp === st.tvDisplay);
    });
  }

  function resetTimer() {
    st.running = false;
    st.total = DEFAULT_TOTAL;
    st.remain = DEFAULT_TOTAL;
    st.endTime = 0;
    publishTimer();
    renderTimer();
    saveTimerState();
    addLog('타이머 리셋 · 10:00', 'dim', 'system');
  }

  function setStep(n) {
    st.step = Math.max(1, Math.min(6, n));
    st.done = [false, false, false, false, false, false];
    publishProgress();
    renderProgress();
  }

  /* ---------------- 🎬 시퀀스 매크로 ---------------- */

  function runMacro(kind) {
    if (kind === 'opening') {
      // 1번 구역 + 10:00 타이머 시작 + 심장박동 BGM
      setStep(1);
      st.remain = DEFAULT_TOTAL;
      st.running = false;
      startTimer();
      pubSound('heart', 'all');
      addLog('🎬 오프닝 · 구역 1 · 10:00 시작 · 심장박동 BGM', 'good', 'system');
      EO.toast('🎬 오프닝 시작 · 1구역 · 10:00 · 심장박동');
    } else if (kind === 'powercut') {
      // TV/전체 암전 + 철문 쿵 + 귀신 속삭임
      bus.pub('s', { k: 'fx', kind: 'blackout', target: 'all', dur: 5200 });
      setTimeout(() => pubSound('slam', 'all'), 250);
      setTimeout(() => pubSound('whisper', 'all'), 1600);
      addLog('⚡ 정전 연출 · 암전 + 철문 쿵 + 속삭임', 'good');
      EO.toast('⚡ 정전 연출 송출');
    } else if (kind === 'ending') {
      // 타이머 정지 + BGM 정지 + 사이렌/알림
      if (st.running) pauseTimer();
      bus.pub('s', { k: 'fx', kind: 'stop', target: 'all' });
      previewSound('stop');
      setTimeout(() => pubSound('siren', 'all'), 220);
      setTimeout(() => pubSound('chime', 'all'), 1700);
      addLog('🏁 엔딩 · 타이머 정지 · 사이렌 + 알림', 'good');
      EO.toast('🏁 엔딩 연출 · 타이머 정지 + 사이렌');
    }
    EO.haptic(14);
  }

  function publishTimer() {
    bus.pub('s', { k: 'timer', t: Math.round(st.remain), run: st.running, total: st.total, tsec: Math.round(st.remain / 1000) });
  }

  function publishProgress() {
    bus.pub('s', { k: 'prog', step: st.step, done: st.done.slice() });
    saveRoomState({ currentZone: st.step, zoneDone: st.done.slice() });
  }

  function tick() {
    if (st.running) {
      const left = st.endAt - Date.now();
      if (left <= 0) {
        st.remain = 0;
        st.running = false;
        publishTimer();
        saveTimerState();
        addLog('시간 종료', 'warn', 'system');
      } else {
        st.remain = left;
      }
    }
    renderTimer();
    rafId = requestAnimationFrame(tick);
  }

  function renderTimer() {
    const d = EO.$('#tDigits');
    if (!d) return;
    d.textContent = EO.fmt(st.remain);
    d.classList.toggle('warn', st.remain <= 60000);
    d.classList.toggle('dead', st.remain <= 0);
    const bar = EO.$('#tBar');
    if (bar) bar.style.width = Math.max(0, Math.min(100, (st.remain / st.total) * 100)) + '%';
    const lbl = EO.$('#startLabel');
    if (lbl) lbl.textContent = st.running ? '⏸ 일시정지' : '▶ 시작';
  }

  function renderProgress() {
    const list = EO.$('#progList');
    if (!list) return;
    list.innerHTML = AREAS.map((a, i) => {
      const isDone = st.done[i];
      const isActive = st.step === a.n && !isDone;
      return '<button class="p-chip' + (isDone ? ' done' : '') + (isActive ? ' active' : '') + '" data-step="' + a.n + '">' +
        '<i>' + (isDone ? '✓' : a.n) + '</i><span>' + a.name + '</span>' +
      '</button>';
    }).join('');
    EO.$$('#progList .p-chip').forEach((c) => {
      c.addEventListener('click', () => {
        const n = parseInt(c.dataset.step, 10);
        st.step = n;
        for (let i = 0; i < n - 1; i++) st.done[i] = true;
        st.done[n - 1] = false;
        publishProgress();
        renderProgress();
        addLog('구역 ' + n + ' · ' + AREAS[n - 1].name);
      });
    });
  }

  /* ---------------- 🛑 비상 정지 (PANIC) ---------------- */

  function panic() {
    if (st.running) pauseTimer();          // 1) 타이머 즉시 정지
    stopRelay();                            // 2) 발소리 릴레이 타이머 중단
    clearTimeout(tensionTimer);
    const tr = EO.$('#tension');
    if (tr) tr.value = '0';
    const tv = EO.$('#tensionVal');
    if (tv) tv.textContent = '0% · 45 BPM';
    bus.pub('s', { k: 'panic', from: '관제실' });   // 3) 전 기기 브로드캐스트
    panicLocal('관제실');                    // 4) 이 화면도 즉시 정리
    saveTimerState();
    addLog('🛑 비상 정지 (PANIC) → 전 기기', 'warn', 'panic');
    EO.toast('🛑 비상 정지 · 모든 사운드와 연출을 멈췄어요', { tone: 'warn', ms: 4200 });
  }

  function panicLocal(from) {
    EO.Panic.fire(from);
    pushRadio({ id: 'x' + Date.now().toString(36), kind: 'panic', text: '비상 정지 (PANIC)', from: from || '관제실', at: Date.now(), dir: from ? 'in' : 'out' });
  }

  function clock(ts) {
    const d = new Date(ts || Date.now());
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function resetClues() {
    st.clues = {};
    saveClues();
    renderClues();
    saveRoomState({ foundClues: {} });
    bus.pub('s', { k: 'clue_reset' });
    addLog('📍 단서 현황 초기화', 'dim', 'system');
    EO.toast('단서 현황을 초기화했어요');
  }

  /* ---------------- 🎙 무전 겹침 방지 상태바 ---------------- */

  let pttBusyTimer = 0;

  function showPttBusy(from, active) {
    const box = EO.$('#pttBusy');
    if (!box) return;
    clearTimeout(pttBusyTimer);
    if (!active) { box.hidden = true; return; }
    EO.$('#pttBusyName').textContent = from || '스태프';
    box.hidden = false;
    global.__EO_PTT_BUSY = { from: from || '스태프', at: Date.now() };
    pttBusyTimer = setTimeout(() => { box.hidden = true; }, 6000);
  }

  function pubPtt(active) {
    if (bus && bus.connected) bus.pub('stf', { k: 'ptt_busy', active: !!active, from: '관제실' });
  }

  /* ---------------- ⚠️ 예비 패닉(pre_panic) — 스태프 보고 → 관제실 판단 ---------------- */

  let prePanicCur = null;

  function onPrePanic(msg) {
    prePanicCur = msg;
    const from = msg.sender || '스태프';
    const box = EO.$('#prePanic');
    if (!box) return;
    EO.$('#prePanicFrom').textContent = from;
    EO.$('#prePanicReason').textContent = msg.reason || '사유 미상';
    EO.$('#prePanicTime').textContent = clock(msg.time);
    box.hidden = false;
    EO.Sound.beepTone(660, 'triangle', 200);
    setTimeout(() => { try { EO.Sound.beepTone(660, 'triangle', 160); } catch (e) { /* 무시 */ } }, 260);
    EO.toast('⚠️ ' + from + ' · 예비 패닉 경고', { tone: 'warn', ms: 4800 });
    addLog('⚠️ 예비 패닉 경고 · ' + from + ' · ' + (msg.reason || ''), 'warn');
    global.__EO_PRE_PANIC = msg;
  }

  function prePanicGo() {
    const from = (prePanicCur && prePanicCur.sender) || '스태프';
    global.__EO_PRE_PANIC_GO = { sender: from, at: Date.now() };
    closePrePanic();
    addLog('🛑 예비 경고 승인 → 실제 PANIC (' + from + ')', 'warn');
    panic();
  }

  function prePanicClear() {
    const from = (prePanicCur && prePanicCur.sender) || '스태프';
    closePrePanic();
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const body = '✅ [관제실] 이상 없음 확인, 계속 진행합니다.';
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, from: '관제실', role: 'control', target: 'staff', id: id });
    pushRadio({ id: id, kind: 'text', text: body, from: '관제실', at: Date.now(), dir: 'out' });
    addLog('✅ 예비 경고 해제 · 스태프에게 계속 진행 안내', 'good');
    EO.toast('✅ 이상 없음 · 스태프에게 계속 진행을 알렸어요', { ms: 3600 });
    global.__EO_PRE_PANIC_CLEAR = { sender: from, at: Date.now() };
  }

  function closePrePanic() {
    const box = EO.$('#prePanic');
    if (box) box.hidden = true;
    prePanicCur = null;
  }

  /* ---------------- 🔐 스태프 실행 허락 대기열 ---------------- */

  const APPROVED_RUN = {
    RESET_TIMER: '타이머 10:00 리셋',
    RESET_CLUES: '단서 현황 초기화',
    NEXT_TEAM_ENTER: '다음 팀 입장 · 오프닝',
    GROUP_ALERT: '단체 호출'
  };

  // 실행 허락 요청을 대기 목록에 넣고 플로팅 큐·전용 패널을 함께 다시 그린다
  function addAprReq(msg) {
    if (!msg || !msg.reqId) return false;
    if (st.aprReqs.some((r) => r.reqId === msg.reqId)) return false;
    st.aprReqs.push({
      reqId: msg.reqId,
      actionKey: msg.actionKey || '',
      actionLabel: msg.actionLabel || '',
      sender: msg.sender || '스태프',
      time: msg.time || Date.now()
    });
    renderAprQueue();
    return true;
  }

  function aprCardEl(req) {
    const label = req.actionLabel || APPROVED_RUN[req.actionKey] || req.actionKey || '액션';
    const card = document.createElement('div');
    card.className = 'apr-card';
    card.dataset.req = req.reqId || '';
    card.dataset.key = req.actionKey || '';
    card.innerHTML = '<div class="apr-h">🔔 실행 허락 요청</div>' +
      '<div class="apr-who"><b>' + esc(req.sender || '스태프') + '</b> → ' + esc(label) + '</div>' +
      '<div class="apr-t">' + clock(req.time) + '</div>' +
      '<div class="apr-btns">' +
        '<button class="btn btn-sm btn-ok" data-apr="ok">✅ 허락</button>' +
        '<button class="btn btn-sm btn-ghost" data-apr="no">❌ 거절</button>' +
      '</div>';
    card.querySelector('[data-apr="ok"]').addEventListener('click', () => resolveApproval(req.reqId, true));
    card.querySelector('[data-apr="no"]').addEventListener('click', () => resolveApproval(req.reqId, false));
    return card;
  }

  function renderAprQueue() {
    const q = EO.$('#ctrlApprovalQueue');
    if (q) {
      q.innerHTML = '';
      st.aprReqs.forEach((r) => q.appendChild(aprCardEl(r)));
      q.classList.toggle('on', st.aprReqs.length > 0);
    }
    renderStaffReqPanel();
  }

  function onApprovalReq(msg) {
    if (!addAprReq(msg)) return;
    const label = msg.actionLabel || APPROVED_RUN[msg.actionKey] || msg.actionKey || '액션';
    EO.Sound.beepTone(880, 'triangle', 140);
    addLog('🔔 실행 허락 요청 · ' + (msg.sender || '스태프') + ' · ' + label, 'warn');
    EO.toast('🔔 ' + (msg.sender || '스태프') + ' · ' + label + ' 허락 요청', { tone: 'warn', ms: 5000 });
    global.__EO_APPROVAL_REQ = msg;
  }

  function runApproved(key, req) {
    if (key === 'RESET_TIMER') resetTimer();
    else if (key === 'RESET_CLUES') resetClues();
    else if (key === 'NEXT_TEAM_ENTER') runMacro('opening');
    else if (key === 'GROUP_ALERT') pageAll((req && req.sender) || '스태프');
  }

  function resolveApproval(reqId, approved) {
    const req = st.aprReqs.filter((r) => r.reqId === reqId)[0];
    if (!req) return;
    st.aprReqs = st.aprReqs.filter((r) => r.reqId !== reqId);
    const label = req.actionLabel || APPROVED_RUN[req.actionKey] || req.actionKey || '액션';
    if (approved) runApproved(req.actionKey, req);
    bus.pub('stf', {
      k: 'approval_res', reqId: req.reqId, approved: !!approved,
      actionKey: req.actionKey, actionLabel: label, sender: req.sender, from: '관제실'
    });
    renderAprQueue();
    global.__EO_APPROVAL_RES = { reqId: req.reqId, approved: !!approved, actionKey: req.actionKey };
    EO.toast((approved ? '✅ 허락 · ' : '❌ 거절 · ') + label + ' · ' + (req.sender || ''),
      { tone: approved ? undefined : 'warn' });
    addLog((approved ? '✅ 허락 · ' : '❌ 거절 · ') + label + ' (' + (req.sender || '') + ')', approved ? 'good' : 'warn', 'system');
  }

  /* ---------------- 🚪 스태프 입장 승인 (JOIN_REQ / JOIN_RES) ---------------- */

  function joinCardEl(req) {
    const card = document.createElement('div');
    card.className = 'apr-card join-card';
    card.dataset.join = req.staffId || '';
    card.innerHTML = '<div class="apr-h">🚪 스태프 입장 요청</div>' +
      '<div class="apr-who">닉네임: <b>' + esc(req.nick || '스태프') + '</b></div>' +
      '<div class="apr-t">' + clock(req.time) + ' · ' + esc(String(req.staffId || '').slice(0, 14)) + '</div>' +
      '<div class="apr-btns">' +
        '<button class="btn btn-sm btn-ok" data-join="ok">✅ 수락</button>' +
        '<button class="btn btn-sm btn-ghost" data-join="no">❌ 거절</button>' +
      '</div>';
    card.querySelector('[data-join="ok"]').addEventListener('click', () => resolveJoin(req.staffId, true));
    card.querySelector('[data-join="no"]').addEventListener('click', () => resolveJoin(req.staffId, false));
    return card;
  }

  function renderJoinQueue() {
    const q = EO.$('#ctrl-join-queue');
    if (q) {
      q.innerHTML = '';
      st.joinReqs.forEach((r) => q.appendChild(joinCardEl(r)));
      q.classList.toggle('on', st.joinReqs.length > 0);
    }
    renderStaffReqPanel();
  }

  // 같은 기기의 재요청은 카드를 늘리지 않고 시각만 갱신한다
  function addJoinReq(msg) {
    if (!msg || !msg.staffId) return false;
    const cur = st.joinReqs.filter((r) => r.staffId === msg.staffId)[0];
    if (cur) {
      cur.time = msg.time || Date.now();
      if (msg.nick) cur.nick = msg.nick;
      if (msg.clientId) cur.clientId = msg.clientId;
      renderJoinQueue();
      return false;
    }
    st.joinReqs.push({
      staffId: msg.staffId,
      clientId: msg.clientId || '',
      nick: msg.nick || '',
      time: msg.time || Date.now()
    });
    renderJoinQueue();
    return true;
  }

  function onJoinReq(msg) {
    if (!msg.staffId) return;
    const state = OPS().read(st.room);
    const auto = OPS().approvedFor(state, msg.staffId, msg.nick);
    if (auto) {
      // 이미 승인된 기기(또는 승인된 닉네임) — 다시 요청받지 않고 조용히 들여보낸다
      const nick = msg.nick || (auto.entry && auto.entry.nick) || '';
      OPS().approveStaff(st.room, { staffId: msg.staffId, nick: nick, at: Date.now() });
      st.joinReqs = st.joinReqs.filter((r) => r.staffId !== msg.staffId);
      renderJoinQueue();
      bus.pub('stf', { k: 'join_res', targetId: msg.staffId, approved: true, nick: nick, silent: true, from: '관제실' });
      pushSync(msg.clientId || msg.staffId);
      addLog('🚪 스태프 자동 재입장 · ' + (nick || '스태프') + (auto.via === 'nick' ? ' (승인된 닉네임)' : ''), 'system', 'system');
      global.__EO_JOIN_AUTO = { staffId: msg.staffId, nick: nick, via: auto.via, at: Date.now() };
      return;
    }
    const fresh = addJoinReq(msg);
    if (!fresh) return;   // 같은 기기의 재전송 — 카드만 유지
    try { EO.Sound.beepTone(760, 'triangle', 150); } catch (e) { /* 무시 */ }
    addLog('🚪 스태프 입장 요청 · ' + (msg.nick || '스태프'), 'system', 'system');
    EO.toast('🚪 ' + (msg.nick || '스태프') + ' 입장 요청', { tone: 'warn', ms: 4200 });
    global.__EO_JOIN_REQ = { staffId: msg.staffId, nick: msg.nick || '', at: Date.now() };
  }

  function resolveJoin(staffId, approved) {
    const req = st.joinReqs.filter((r) => r.staffId === staffId)[0];
    if (!req) return;
    st.joinReqs = st.joinReqs.filter((r) => r.staffId !== staffId);
    if (approved) {
      OPS().approveStaff(st.room, { staffId: req.staffId, nick: req.nick, at: Date.now() });
      pushSync(req.clientId || req.staffId);
    } else {
      // 거절 — 다시 요청하면 새 카드로 판단하게 한다 (자동 재입장 대상에서는 뺀다)
      OPS().revokeStaff(st.room, req.staffId);
    }
    bus.pub('stf', {
      k: 'join_res', targetId: req.staffId, approved: !!approved,
      nick: req.nick || '', from: '관제실'
    });
    renderJoinQueue();
    addLog((approved ? '✅ 스태프 입장 수락 · ' : '❌ 스태프 입장 거절 · ') + (req.nick || req.staffId), 'system', 'system');
    global.__EO_JOIN_RES = { staffId: req.staffId, approved: !!approved, nick: req.nick || '', at: Date.now() };
  }

  // 🚫 승인된 스태프 해제 — 기기에 다시 게이트가 뜨고, 저장된 승인 표시도 지운다
  function releaseStaff(staffId) {
    const sid = String(staffId || '');
    if (!sid) return;
    const prev = OPS().approvedStaffOf(OPS().read(st.room)).filter((e) => e.staffId === sid)[0];
    const nick = (prev && prev.nick) || '';
    OPS().revokeStaff(st.room, sid);
    st.joinReqs = st.joinReqs.filter((r) => r.staffId !== sid);
    renderJoinQueue();
    bus.pub('stf', { k: 'join_res', targetId: sid, approved: false, revoked: true, nick: nick, from: '관제실' });
    addLog('🚫 스태프 승인 해제 · ' + (nick || sid), 'warn', 'system');
    EO.toast('🚫 승인을 해제했어요 · ' + (nick || sid), { tone: 'warn', ms: 3600 });
    global.__EO_STAFF_RELEASE = { staffId: sid, nick: nick, at: Date.now() };
  }

  /* ---------------- 🚪 스태프 요청창 (관리자칸 전용 패널) ---------------- */

  // approvedIds + approvedStaff 를 합쳐 보여줄 목록으로 만든다
  function approvedList(state) {
    const byId = {};
    OPS().approvedStaffOf(state).forEach((e) => {
      byId[e.staffId] = { staffId: e.staffId, nick: e.nick || '', at: e.at || 0 };
    });
    (Array.isArray(state.approvedIds) ? state.approvedIds : []).forEach((id) => {
      if (id && !byId[id]) byId[id] = { staffId: id, nick: '', at: 0 };
    });
    return Object.keys(byId).map((k) => byId[k]).sort((a, b) => (b.at || 0) - (a.at || 0));
  }

  function srRow(inner, cls, attrs) {
    return '<div class="sr-row' + (cls ? ' ' + cls : '') + '" ' + (attrs || '') + '>' + inner + '</div>';
  }

  let srSig = '';

  function renderStaffReqPanel() {
    const panel = EO.$('#staffReqPanel');
    if (!panel || !OPS()) return;
    const pending = st.joinReqs.length + st.aprReqs.length;
    const badge = EO.$('#staffReqBadge');
    if (badge) {
      const txt = '대기 ' + pending;
      if (badge.textContent !== txt) badge.textContent = txt;
      badge.classList.toggle('hot', pending > 0);
    }
    const state = OPS().read(st.room);
    const approved = approvedList(state);
    const sig = JSON.stringify([st.joinReqs, st.aprReqs, approved]);
    if (sig === srSig) return;
    srSig = sig;

    const jl = EO.$('#panelJoinList');
    if (jl) {
      jl.innerHTML = st.joinReqs.length
        ? st.joinReqs.map((r) => srRow(
            '<div class="sr-main"><b>' + esc(r.nick || '스태프') + '</b>' +
              '<span>' + clock(r.time) + ' · ' + esc(String(r.staffId || '').slice(0, 14)) + '</span></div>' +
            '<div class="sr-btns">' +
              '<button type="button" class="sr-btn ok" data-pj="ok">✅ 수락</button>' +
              '<button type="button" class="sr-btn no" data-pj="no">❌ 거절</button>' +
            '</div>', 'sr-join', 'data-sid="' + esc(r.staffId) + '"')).join('')
        : '<p class="sr-empty">대기 중인 입장 요청 없음</p>';
    }
    const jc = EO.$('#panelJoinCount');
    if (jc) jc.textContent = String(st.joinReqs.length);

    const al = EO.$('#panelAprList');
    if (al) {
      al.innerHTML = st.aprReqs.length
        ? st.aprReqs.map((r) => {
            const label = r.actionLabel || APPROVED_RUN[r.actionKey] || r.actionKey || '액션';
            return srRow(
              '<div class="sr-main"><b>' + esc(r.sender || '스태프') + '</b>' +
                '<span>→ ' + esc(label) + ' · ' + clock(r.time) + '</span></div>' +
              '<div class="sr-btns">' +
                '<button type="button" class="sr-btn ok" data-pa="ok">✅ 허락</button>' +
                '<button type="button" class="sr-btn no" data-pa="no">❌ 거절</button>' +
              '</div>', 'sr-apr', 'data-req="' + esc(r.reqId) + '"');
          }).join('')
        : '<p class="sr-empty">대기 중인 실행 승인 요청 없음</p>';
    }
    const ac = EO.$('#panelAprCount');
    if (ac) ac.textContent = String(st.aprReqs.length);

    const pl = EO.$('#panelApprovedList');
    if (pl) {
      pl.innerHTML = approved.length
        ? approved.map((e) => srRow(
            '<div class="sr-main"><b>' + esc(e.nick || '스태프') + '</b>' +
              '<span>' + (e.at ? clock(e.at) : '—') + ' · ' + esc(String(e.staffId || '').slice(0, 14)) + '</span></div>' +
            '<button type="button" class="sr-btn rel" data-rel="' + esc(e.staffId) + '">해제</button>',
            'sr-approved', 'data-sid="' + esc(e.staffId) + '"')).join('')
        : '<p class="sr-empty">아직 승인된 스태프 없음</p>';
    }
    const pc = EO.$('#panelApprovedCount');
    if (pc) pc.textContent = String(approved.length);
  }

  function renderLive() {
    renderDevices();
    renderCamStates();
    renderBattery();
    renderWait();
    renderStaffCount();
    renderYtStatus();
    renderStaffReqPanel();
    renderDrawerState();
    renderMotionAll();
    // 뒤늦게 접속한 기기가 상태를 놓치지 않도록 주기적으로 현재 상태를 다시 뿌린다
    st.beat = (st.beat || 0) + 1;
    if (st.beat % 5 === 0 && bus.connected) publishTimer();
    if (st.beat % 15 === 0 && bus.connected) publishProgress();
    if (st.beat % 30 === 0 && bus.connected) publishWait();
    // 15초 이상 소식 없는 기기는 오프라인 처리
    const now = Date.now();
    Object.keys(st.devices).forEach((cid) => {
      if (now - st.devices[cid].at > 15000) delete st.devices[cid];
    });

    // 카메라 스냅샷 폴백 — WebRTC가 막혀도 실제 화면이 보이게
    for (let n = 1; n <= 3; n++) {
      const c = camState(n);
      const v = EO.$('#v' + n);
      c.videoOk = !!(v && v.videoWidth > 0);
      if (c.videoOk) {
        if (!c.snapForce && c.snapShown) {
          hideSnap(n);
          if (c.snapOn) {
            c.snapOn = false;
            bus.pub('s', { k: 'snapoff', cam: n, target: 'cam' + n });
          }
          c.snapLogged = false;
          addLog('CAM ' + n + ' 실시간 영상 복구 · 스냅샷 종료', 'good');
        }
      } else if (c.pc && c.negoAt && now - c.negoAt > 5000 && now > (c.snapOffUntil || 0) && now - (c.lastSnapReq || 0) > 4000) {
        c.lastSnapReq = now;
        bus.pub('s', { k: 'snapreq', cam: n, target: 'cam' + n, force: !!c.snapForce });
        if (!c.snapReqLogged) {
          c.snapReqLogged = true;
          addLog('CAM ' + n + ' 스냅샷 요청 · WebRTC 미연결', 'warn');
        }
      }
      if (c.snapShown && now - (c.snapAt || 0) > 6000) {
        hideSnap(n);
        c.snapOn = false;
        c.snapLogged = false;
      }
    }

    // 20초 넘게 연결 중인 카메라는 한 번씩 재협상
    for (let n = 1; n <= 3; n++) {
      const c = st.cams[n];
      if (!c || !c.pc || c.state !== 'connecting') continue;
      c.connSince = c.connSince || now;
      if (now - c.connSince > 20000 && now - (c.lastReqAt || 0) > 20000) {
        c.lastReqAt = now;
        requestStream(n, true);
        addLog('CAM ' + n + ' 응답 없음 · 재협상', 'warn');
      }
    }
  }

  function renderAll() {
    renderTimer();
    renderProgress();
    renderDevices();
    renderCamStates();
    renderWait();
    renderStaffCount();
    renderClues();
    renderStaffReqPanel();
    renderDrawerState();
    renderGhostSend();
    renderSawPanel();
    renderNames();
    renderTvScare();
    renderHealth(false);
    syncMotionUI();
  }

  // 🔋 폰 배터리 잔량 (getBattery 지원 기기만 payload.bat으로 보내온다)
  function renderBattery() {
    for (let n = 1; n <= 3; n++) {
      const el = EO.$('#b' + n);
      if (!el) continue;
      let best = null;
      Object.keys(st.devices).forEach((cid) => {
        const d = st.devices[cid];
        if (!d || d.role !== 'cam' + n || !d.bat) return;
        if (Date.now() - d.at > 15000) return;
        if (!best || d.at > best.at) best = d;
      });
      if (best && typeof best.bat.level === 'number') {
        el.textContent = (best.bat.charging ? '⚡' : '🔋') + ' ' + best.bat.level + '%';
        el.hidden = false;
        el.className = 'cam-bat' + (best.bat.level <= 20 ? ' low' : '');
      } else {
        el.textContent = '';
        el.hidden = true;
      }
    }
  }

  // 👥 접속 인원 — 15초 안에 presence를 보낸 기기 + 자기 자신
  function onlineList() {
    const now = Date.now();
    const list = [{ role: 'control', self: true }];
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (d && now - d.at < 15000) list.push(d);
    });
    return list;
  }

  function devLabel(d) {
    const r = (d && d.role) || '';
    if (r === 'control') return d && d.self ? '관제실 (나)' : '관제실';
    if (r === 'staff') return d.label || '스태프';
    if (r === 'comm') return (d.label ? d.label + ' · 연락' : '스태프 연락');
    if (r === 'tv') return 'TV';
    if (r === 'clue') return '단서 폰';
    if (r === 'drawer') return '서랍 폰';
    const m = /^cam([123])$/.exec(r);
    if (m) return 'CAM ' + m[1];
    return r || '기기';
  }

  let lastOnline = 0;
  let whoSig = '';

  function whoChipsHtml(list) {
    return list.map((d) => {
      const label = devLabel(d);
      const role = (d && d.role) || 'etc';
      return '<span class="who-chip who-' + role + '" title="' + esc(label) + '"><i></i>' + esc(label) + '</span>';
    }).join('');
  }

  function renderOnlineBadge() {
    const badge = EO.$('#onlineBadge');
    const num = EO.$('#onlinePeople');
    if (!badge || !num) return;
    const list = onlineList();
    const n = list.length;
    const txt = String(n);
    if (num.textContent !== txt) num.textContent = txt;
    badge.dataset.n = txt;
    badge.classList.toggle('solo', n <= 1);
    badge.title = '👥 접속 중 ' + n + '기기 · ' + list.map(devLabel).join(' · ');
    if (n > lastOnline && lastOnline > 0) {
      badge.classList.remove('up');
      void badge.offsetWidth;
      badge.classList.add('up');
      setTimeout(() => badge.classList.remove('up'), 700);
    }
    lastOnline = n;
    const html = whoChipsHtml(list);
    if (html !== whoSig) {
      whoSig = html;
      const wl = EO.$('#whoList');
      if (wl) wl.innerHTML = html;
    }
  }

  function renderDevices() {
    renderOnlineBadge();
    const box = EO.$('#devices');
    if (!box) return;
    const seen = {};
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (!seen[d.role] || seen[d.role].at < d.at) seen[d.role] = d;
    });
    const roles = [
      { key: 'cam1', label: 'CAM 1' },
      { key: 'cam2', label: 'CAM 2' },
      { key: 'cam3', label: 'CAM 3' },
      { key: 'cam4', label: 'CAM 4' },
      { key: 'cam5', label: 'CAM 5' },
      { key: 'tv', label: 'TV' }
    ];
    const live = Date.now() - 12000;
    box.innerHTML = roles.map((r) => {
      const d = seen[r.key];
      const on = !!d && d.at > live;
      return '<span class="dev-badge' + (on ? ' on' : '') + '"><i></i>' + r.label + '</span>';
    }).join('');
  }

  /* ---------------- 비디오 재생 보강 ---------------- */

  function reinforceVideo(v) {
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('muted', '');
    v.autoplay = true;
    v.preload = 'auto';
  }

  function tryPlay(v) {
    if (!v) return;
    try {
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* 첫 탭에서 다시 시도 */ });
    } catch (e) { /* 무시 */ }
  }

  function reinforceVideos() {
    for (let n = 1; n <= 3; n++) {
      const v = EO.$('#v' + n);
      if (!v) continue;
      reinforceVideo(v);
      ['loadedmetadata', 'canplay', 'canplaythrough'].forEach((ev) => {
        v.addEventListener(ev, () => { tryPlay(v); refreshLiveState(n); });
      });
    }
  }

  // 관제실 문서의 첫 탭(제스처)에서 재생이 막힌 비디오를 다시 재생한다
  function retryAllVideos() {
    for (let n = 1; n <= 3; n++) {
      const v = EO.$('#v' + n);
      if (!v || !v.srcObject) continue;
      if (v.paused || v.videoWidth === 0) tryPlay(v);
      refreshLiveState(n);
    }
  }

  // LIVE 표시는 실제 프레임(videoWidth>0) 또는 연결 완료일 때만
  function refreshLiveState(n) {
    const c = camState(n);
    const v = EO.$('#v' + n);
    if (!c || !v) return;
    const vw = v.videoWidth || 0;
    c.videoOk = vw > 0;
    if (vw > 0) {
      if (c.state !== 'live') {
        setCamState(n, 'live');
        addLog('CAM ' + n + ' LIVE · ' + vw + '×' + (v.videoHeight || 0), 'good');
      }
      return;
    }
    const conn = c.pc ? c.pc.connectionState : 'new';
    if (conn === 'connected') {
      if (c.state !== 'live') setCamState(n, 'live');
      return;
    }
    if (conn === 'failed') { setCamState(n, 'failed'); return; }
    if (conn === 'connecting' || conn === 'new') {
      if (c.state !== 'connecting') setCamState(n, 'connecting');
    }
  }

  /* ---------------- 스냅샷 폴백 ---------------- */

  function showSnap(n, src) {
    const c = camState(n);
    const img = EO.$('#snap' + n);
    if (!c || !img) return;
    if (src && img.getAttribute('src') !== src) img.src = src;
    img.hidden = false;
    img.classList.add('on');
    c.snapShown = true;
    c.snapOn = true;
    c.snapAt = Date.now();
    if (!c.snapLogged) {
      c.snapLogged = true;
      addLog('CAM ' + n + ' 스냅샷 폴백 수신', 'good');
    }
    renderCamStates();
  }

  function hideSnap(n) {
    const c = camState(n);
    const img = EO.$('#snap' + n);
    if (!c) return;
    if (img) { img.hidden = true; img.classList.remove('on'); img.removeAttribute('src'); }
    c.snapShown = false;
    renderCamStates();
  }

  function onSnap(msg) {
    const n = parseInt(msg.cam, 10);
    if (!n || !msg.d) return;
    const c = camState(n);
    if (Date.now() < (c.snapOffUntil || 0)) return;   // 사용자가 스냅샷 모드를 껐다
    if (c.videoOk && !c.snapForce) return;            // 실제 영상이 들어오면 스냅샷은 무시
    showSnap(n, msg.d);
  }

  function toggleSnap(n) {
    const c = camState(n);
    c.snapForce = !c.snapForce;
    if (c.snapForce) {
      c.snapOffUntil = 0;
      c.lastSnapReq = Date.now();
      bus.pub('s', { k: 'snapreq', cam: n, target: 'cam' + n, force: true });
      addLog('CAM ' + n + ' 스냅샷 모드 켬', 'dim');
    } else {
      c.snapOffUntil = Date.now() + 20000;
      bus.pub('s', { k: 'snapoff', cam: n, target: 'cam' + n });
      c.snapOn = false;
      hideSnap(n);
      addLog('CAM ' + n + ' 스냅샷 모드 끔', 'dim');
    }
    renderCamStates();
  }

  /* ---------------- 카메라 (WebRTC 수신) ---------------- */

  function camState(n) {
    return st.cams[n] || (st.cams[n] = {
      pc: null, state: 'idle', queue: [], nodeSeen: 0,
      snapShown: false, snapAt: 0, snapOn: false, snapForce: false, videoOk: false,
      negoAt: 0, lastSnapReq: 0, snapOffUntil: 0
    });
  }

  function setCamState(n, state) {
    const c = camState(n);
    c.state = state;
    c.connSince = 0;
    renderCamStates();
  }

  const CAM_MAX = 5;

  /* ---------------- 🌙 캠 야간투시 (밝기·대비 증폭 + 적외선 필터) ----------------
   * 어두운 방탈출 교실에서 윤곽·움직임이 보이도록 video·snapshot 모두에 CSS 필터를 건다.
   * off → nvg(적외선 그린) → ir(흑백 고감도) 3단계. 캠별로 따로 켤 수도 있다. */
  const NV_MODES = ['off', 'nvg', 'ir'];
  const NV_LABEL = { off: 'OFF', nvg: 'NVG 그린', ir: 'IR 흑백' };

  function nvOf(n) {
    return st.nvCam[n] || st.nv || 'off';
  }

  function applyNv() {
    const cams = {};
    for (let n = 1; n <= CAM_MAX; n++) {
      const mode = nvOf(n);
      cams[n] = mode;
      const tile = EO.$('#cam' + n);
      if (tile) {
        tile.dataset.nv = mode;
        tile.classList.toggle('is-nv', mode !== 'off');
      }
      const badge = EO.$('#nv' + n);
      if (badge) {
        badge.hidden = mode === 'off';
        badge.textContent = mode === 'ir' ? 'IR' : 'NVG';
        badge.className = 'cam-nv-badge ' + mode;
      }
      const btn = EO.$('[data-nvbtn="' + n + '"]');
      if (btn) {
        btn.classList.toggle('on', mode !== 'off');
        btn.setAttribute('aria-pressed', mode !== 'off' ? 'true' : 'false');
        btn.title = '야간투시 ' + NV_LABEL[mode] + ' (눌러서 단계 변경)';
      }
    }
    const all = EO.$('#btnNvAll');
    if (all) {
      const perCam = Object.keys(st.nvCam).some((k) => st.nvCam[k] !== st.nv);
      all.textContent = '🌙 야간투시 ' + NV_LABEL[st.nv || 'off'] + (perCam ? ' · 캠별' : '');
      all.dataset.nv = st.nv || 'off';
      all.classList.toggle('on', st.nv !== 'off');
      all.setAttribute('aria-pressed', st.nv !== 'off' ? 'true' : 'false');
    }
    global.__EO_NV = { mode: st.nv || 'off', cams: cams, labels: NV_LABEL, at: Date.now() };
    return cams;
  }

  function cycleNvAll() {
    st.nv = NV_MODES[(NV_MODES.indexOf(st.nv || 'off') + 1) % NV_MODES.length];
    st.nvCam = {};
    applyNv();
    EO.toast('🌙 야간투시 ' + NV_LABEL[st.nv] + (st.nv === 'off' ? ' · 원래 화면' : ' · 어두운 방을 밝게'), { ms: 2200 });
    return st.nv;
  }

  function cycleNvTile(n) {
    if (!(n >= 1 && n <= CAM_MAX)) return 'off';
    const cur = nvOf(n);
    st.nvCam[n] = NV_MODES[(NV_MODES.indexOf(cur) + 1) % NV_MODES.length];
    applyNv();
    return st.nvCam[n];
  }

  function renderCamStates() {
    for (let n = 1; n <= CAM_MAX; n++) {
      const c = st.cams[n];
      if (!c) continue;
      const tile = EO.$('#cam' + n);
      const label = EO.$('#s' + n);
      if (!tile || !label) continue;
      const map = { idle: '대기', connecting: '연결 중', live: 'LIVE', failed: '끊김', closed: '대기' };
      label.textContent = (c.snapShown && c.state !== 'live') ? '스냅샷' : (map[c.state] || c.state);
      tile.classList.toggle('is-live', c.state === 'live');
      tile.classList.toggle('is-failed', c.state === 'failed');
      tile.classList.toggle('is-snap', !!c.snapShown);
      const empty = EO.$('#e' + n);
      if (empty) empty.style.display = (c.state === 'live' || c.snapShown) ? 'none' : 'flex';
      const img = EO.$('#snap' + n);
      if (img) img.hidden = !c.snapShown;
      const mode = EO.$('#m' + n);
      if (mode) mode.hidden = !c.snapShown;
      const btn = EO.$('[data-snap="' + n + '"]');
      if (btn) {
        btn.classList.toggle('on', !!c.snapForce);
        btn.setAttribute('aria-pressed', c.snapForce ? 'true' : 'false');
      }
    }
  }

  function ensurePc(n) {
    const c = camState(n);
    if (c.pc) return c.pc;
    const pc = new RTCPeerConnection(ICE);
    c.pc = pc;

    pc.onicecandidate = (e) => {
      if (e.candidate) bus.pub('sig/control/ice', { cam: n, cand: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      const v = EO.$('#v' + n);
      if (!v) return;
      reinforceVideo(v);
      const stream = (e.streams && e.streams[0]) || new MediaStream([e.track]);
      if (v.srcObject !== stream) v.srcObject = stream;
      tryPlay(v);
      const again = () => { tryPlay(v); refreshLiveState(n); };
      ['loadedmetadata', 'canplay', 'canplaythrough'].forEach((ev) => v.addEventListener(ev, again, { once: true }));
      if (camState(n).state !== 'live') setCamState(n, 'connecting');
      addLog('CAM ' + n + ' 영상 트랙 수신', 'good');
      setTimeout(() => refreshLiveState(n), 600);
      setTimeout(() => refreshLiveState(n), 1600);
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') refreshLiveState(n);
      else if (s === 'connecting' || s === 'new') setCamState(n, 'connecting');
      else if (s === 'disconnected') setCamState(n, 'connecting');
      else if (s === 'failed') {
        setCamState(n, 'failed');
        addLog('CAM ' + n + ' 연결 실패 · 재요청', 'warn');
        setTimeout(() => requestStream(n, true), 1500);
      }
    };
    return pc;
  }

  function onSignal(msg, kind) {
    if (/^cam\d+\/offer$/.test(kind)) {
      const n = parseInt(kind.slice(3), 10);
      if (!(n >= 1 && n <= CAM_MAX)) return;
      acceptOffer(n, msg);
    } else if (kind.indexOf('/ice') > 0) {
      // cam{n}/ice = 폰 -> 관제실
      const n = parseInt(kind.slice(3), 10);
      if (isNaN(n) || n < 1 || n > CAM_MAX) return;
      addIce(n, msg.cand);
    }
  }

  async function acceptOffer(n, msg) {
    const pc = ensurePc(n);
    try {
      if (pc.signalingState !== 'stable') {
        // 이미 협상 중이면 새 제안을 위해 초기화
        try { pc.close(); } catch (e) { /* 무시 */ }
        camState(n).pc = null;
        return acceptOffer(n, msg);
      }
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: msg.sdp }));
      flushIce(n);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      bus.pub('sig/cam' + n + '/answer', { cam: n, sdp: pc.localDescription.sdp, type: pc.localDescription.type });
      setCamState(n, 'connecting');
      camState(n).negoAt = Date.now();
      camState(n).lastSnapReq = 0;
      addLog('CAM ' + n + ' 협상 완료', 'dim');
    } catch (e) {
      console.warn('[escape-ops] offer 처리 실패', e);
      addLog('CAM ' + n + ' 협상 오류', 'warn');
      setCamState(n, 'failed');
    }
  }

  function addIce(n, cand) {
    const c = camState(n);
    if (!cand) return;
    if (!c.pc || !c.pc.remoteDescription) { c.queue.push(cand); return; }
    c.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => { /* 무시 */ });
  }

  function flushIce(n) {
    const c = camState(n);
    if (!c.pc) return;
    c.queue.forEach((cand) => {
      c.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => { /* 무시 */ });
    });
    c.queue = [];
  }

  function requestStream(n, force) {
    if (force && st.cams[n] && st.cams[n].pc) {
      try { st.cams[n].pc.close(); } catch (e) { /* 무시 */ }
      st.cams[n].pc = null;
      st.cams[n].queue = [];
      const v = EO.$('#v' + n);
      if (v) v.srcObject = null;
    }
    setCamState(n, 'connecting');
    bus.pub('sig/control/req', { cam: n, t: Date.now() });
    addLog('CAM ' + n + ' 다시 연결 요청', 'dim');
  }

  function fullscreen(n) {
    const v = EO.$('#v' + n);
    if (!v) return;
    const el = v;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => { /* 무시 */ });
    else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  }

  /* ---------------- 🔊 내 기기 미리듣기 ---------------- */

  // 토글 UI(체크박스·라벨·행 상태)를 현재 st.preview 에 맞춘다
  function renderPreview() {
    const on = st.preview !== false;
    const cb = EO.$('#previewOn');
    const lbl = EO.$('#previewLbl');
    const row = EO.$('#previewRow');
    if (cb) cb.checked = on;
    if (lbl) lbl.textContent = on ? '🔊 내 기기 미리듣기' : '🔇 내 기기 미리듣기 꺼짐';
    if (row) { row.classList.toggle('off', !on); row.dataset.on = on ? '1' : '0'; }
    global.__EO_PREVIEW = on;
    return on;
  }

  // 🔁 연속 재생 토글 UI(체크박스·라벨·행 상태)를 st.loop 에 맞춘다
  function renderLoop() {
    const on = st.loop === true;
    const cb = EO.$('#loopOn');
    const lbl = EO.$('#loopLbl');
    const row = EO.$('#loopRow');
    if (cb) cb.checked = on;
    if (lbl) lbl.textContent = on ? '🔁 연속 재생 켜짐' : '🔁 연속 재생';
    if (row) { row.classList.toggle('on', on); row.dataset.on = on ? '1' : '0'; }
    global.__EO_LOOP = on;
    return on;
  }

  // 미리듣기 ON일 때 관제실(아이패드)에서도 같은 효과음을 재생한다.
  // 첫 탭 전(iOS 자동재생 잠금)에는 arm() 을 마친 뒤 재생한다.
  function previewSound(name, opts) {
    opts = opts || {};
    if (st.preview === false) return false;
    if (!global.EO || !EO.Sound) return false;
    try {
      if (name === 'stop') { EO.Sound.stop(); return true; }
      // 잠금이 안 풀렸으면 같은 제스처 안에서 '동기적으로' 먼저 열고 바로 재생한다.
      // (Promise.then 안에서 재생하면 iOS 가 제스처 밖으로 보고 막는 경우가 있었다)
      if (!EO.Sound.armed) { try { EO.Sound.unlock ? EO.Sound.unlock() : EO.Sound.arm(); } catch (e) { /* 무시 */ } }
      return EO.Sound.play(name, opts);
    } catch (e) {
      return false;
    }
  }

  // 원격 사운드 1발 — 전송 + (미리듣기 ON이면) 관제실에서도 재생
  // (매크로·연출용 — 🔁 연속 재생은 사운드 버튼에서만 적용한다)
  function pubSound(name, target) {
    bus.pub('s', { k: 'fx', kind: 'sound', sound: name, target: target || st.target });
    previewSound(name);
    return name;
  }

  /* ---------------- 명령 전송 ---------------- */

  function sendSound(name, btn) {
    const loop = st.loop === true;
    const msg = { k: 'fx', kind: 'sound', sound: name, target: st.target };
    if (loop) msg.loop = true;
    bus.pub('s', msg);
    previewSound(name, loop ? { loop: true } : undefined);   // 🔊 미리듣기 ON이면 관제실에서도 같이 재생
    if (btn) {
      btn.classList.add('hit');
      setTimeout(() => btn.classList.remove('hit'), 420);
    }
    addLog('사운드 ' + EO.Sound.label(name) + (loop ? ' 🔁' : '') + ' → ' + targetLabel());
    EO.haptic(10);
  }

  // ⬛ 암전 버튼 상태(라벨 · 활성 표시)를 현재 송출 상태에 맞춘다
  function renderBlackout() {
    const b = EO.$('.fx-row [data-fx="blackout"]');
    if (b) {
      b.classList.toggle('fx-on', !!st.blackout);
      b.dataset.on = st.blackout ? '1' : '0';
      b.setAttribute('aria-pressed', st.blackout ? 'true' : 'false');
      b.textContent = st.blackout ? '⬛ 암전 해제' : '⬛ 암전';
    }
    global.__EO_CTL_BLACKOUT = !!st.blackout;
    return !!st.blackout;
  }

  function sendFx(kind) {
    if (kind.indexOf('strobe-') === 0) {
      const pattern = kind.slice(7);
      bus.pub('s', { k: 'fx', kind: 'strobe', pattern: pattern, target: st.target });
      addLog('번개 연출 · ' + pattern + ' → ' + targetLabel());
      EO.haptic(10);
      return;
    }
    // ⬛ 암전 토글 — 켜면 관제실에서 해제를 누를 때까지 글씨 없는 완전한 검은 화면
    if (kind === 'blackout') {
      if (st.blackout) {
        bus.pub('s', { k: 'fx', kind: 'blackout_off', target: st.target });
        st.blackout = false;
        renderBlackout();
        addLog('암전 해제 → ' + targetLabel());
        EO.toast('⬛ 암전 해제 — 화면이 돌아왔습니다', { ms: 2600 });
      } else {
        bus.pub('s', { k: 'fx', kind: 'blackout', target: st.target, dur: 0 });
        st.blackout = true;
        renderBlackout();
        addLog('암전 → ' + targetLabel() + ' · 해제 눌를 때까지 유지');
        EO.toast('⬛ 암전 ON · 같은 버튼(⬛ 암전 해제)을 누르면 풀려요', { ms: 3400 });
      }
      EO.haptic(10);
      return;
    }
    if (kind === 'stop') {
      bus.pub('s', { k: 'fx', kind: 'stop', target: st.target });
      if (st.blackout) { st.blackout = false; renderBlackout(); }
    } else {
      bus.pub('s', { k: 'fx', kind: kind, target: st.target });
    }
    // 소리가 동반되는 연출은 미리듣기 ON이면 관제실에서도 그대로 반영한다
    // (긴급 경고 = 사이렌, 정지 = 관제실에서 나던 소리까지 정지)
    if (kind === 'stop') previewSound('stop');
    else if (kind === 'alert') previewSound('siren');
    addLog('연출 ' + kind + ' → ' + targetLabel());
    EO.haptic(10);
  }

  function sendHint(withPopup) {
    const ta = EO.$('#hintText');
    const text = (ta.value || '').trim();
    if (!text) { EO.toast('힌트 문구를 입력하세요'); ta.focus(); return; }
    bus.pub('s', {
      k: 'hint',
      text: text,
      target: st.target,
      popup: withPopup,
      tts: st.tts,
      id: 'h' + Date.now()
    });
    st.hintLog.unshift({ text, at: Date.now(), target: st.target });
    st.hintLog = st.hintLog.slice(0, 6);
    renderHintLog();
    addLog('힌트 전송 → ' + targetLabel() + ' · "' + text.slice(0, 18) + '"');
    EO.haptic(14);
    ta.value = '';
  }

  function renderHintLog() {
    const ul = EO.$('#hintLog');
    if (!ul) return;
    ul.innerHTML = st.hintLog.map((h, i) =>
      '<li><button class="hl-re" data-re="' + i + '" title="다시 보내기">↻</button>' +
      '<span class="hl-t">' + esc(h.text) + '</span>' +
      '<span class="hl-m">' + h.target + '</span></li>'
    ).join('');
    EO.$$('#hintLog .hl-re').forEach((b) => {
      b.addEventListener('click', () => {
        const h = st.hintLog[parseInt(b.dataset.re, 10)];
        if (!h) return;
        bus.pub('s', { k: 'hint', text: h.text, target: st.target, popup: true, tts: st.tts, id: 'h' + Date.now() });
        addLog('힌트 재전송 · "' + h.text.slice(0, 18) + '"');
      });
    });
  }

  function targetLabel() {
    const t = TARGETS.find((x) => x.key === st.target);
    return t ? t.label : st.target;
  }

  /* ---------------- 👻 귀신 + 소리 선택 송출 ---------------- */

  const GS_TARGET_LABEL = { all: '전체', tv: 'TV', cam1: 'CAM 1', cam2: 'CAM 2', cam3: 'CAM 3', cam4: 'CAM 4', cam5: 'CAM 5', drawer: '서랍 폰' };

  function gsTargetLabel() {
    return st.gsTargets.map((k) => GS_TARGET_LABEL[k] || k).join('+');
  }

  function ghostLabel(key) {
    const g = ghostList().find((x) => x.key === key);
    return g ? g.label : key;
  }

  function renderGhostSend() {
    const grid = EO.$('#ghostGrid');
    if (grid) {
      const list = ghostList();
      grid.innerHTML = list.map((g) =>
        '<button type="button" class="ghost-pick' + (g.key === st.ghostKind ? ' active' : '') + '" data-ghost="' + esc(g.key) + '" title="' + esc(g.label) + ' · ' + esc(g.key) + '">' +
          '<img src="' + esc(g.thumb || g.url) + '" alt="" loading="lazy" decoding="async" draggable="false">' +
          '<span>' + esc(g.label) + '</span>' +
        '</button>').join('');
      EO.$$('#ghostGrid .ghost-pick').forEach((b) => {
        b.addEventListener('click', () => { st.ghostKind = b.dataset.ghost; renderGhostSend(); });
      });
    }
    const snd = EO.$('#gsSounds');
    if (snd) {
      snd.innerHTML = GS_SOUNDS.map((s) =>
        '<button type="button" class="btn btn-xs' + (s.key === st.gsSound ? ' on' : '') + '" data-gs-sound="' + s.key + '">' + s.label + '</button>').join('');
      EO.$$('#gsSounds [data-gs-sound]').forEach((b) => {
        b.addEventListener('click', () => { st.gsSound = b.dataset.gsSound; renderGhostSend(); });
      });
    }
    EO.$$('#gsTargets [data-gs-target]').forEach((c) => {
      c.classList.toggle('active', st.gsTargets.indexOf(c.dataset.gsTarget) >= 0);
    });
    const gn = EO.$('#gsGhostName');
    if (gn) gn.textContent = ghostLabel(st.ghostKind);
    const sn = EO.$('#gsSoundName');
    const sRec = GS_SOUNDS.find((x) => x.key === st.gsSound);
    if (sn) sn.textContent = sRec ? sRec.label : '무음';
    const stt = EO.$('#gsState');
    if (stt) stt.textContent = gsTargetLabel() + ' · ' + (sRec ? sRec.label : '무음');
    global.__EO_CTL_GHOST = {
      targets: st.gsTargets.slice(), ghost: st.ghostKind, ghostLabel: ghostLabel(st.ghostKind),
      sound: st.gsSound, soundLabel: sRec ? sRec.label : '무음', count: ghostList().length
    };
  }

  function toggleGsTarget(key) {
    if (key === 'all') {
      st.gsTargets = ['all'];
    } else {
      const i = st.gsTargets.indexOf(key);
      if (i >= 0) st.gsTargets.splice(i, 1);
      else st.gsTargets.push(key);
      st.gsTargets = st.gsTargets.filter((k) => k !== 'all');
      if (!st.gsTargets.length) st.gsTargets = ['all'];
    }
    renderGhostSend();
  }

  function sendGhostBroadcast() {
    const list = st.gsTargets.slice();
    const targets = list.indexOf('all') >= 0 ? ['all'] : list;
    if (!targets.length) return false;
    targets.forEach((t) => bus.pub('s', { k: 'fx', kind: 'ghost', ghost: st.ghostKind, ms: 6500, target: t }));
    if (st.gsSound) targets.forEach((t) => bus.pub('s', { k: 'fx', kind: 'sound', sound: st.gsSound, target: t }));
    if (st.gsSound) previewSound(st.gsSound);
    const sRec = GS_SOUNDS.find((x) => x.key === st.gsSound);
    addLog('👻 귀신 송출 · ' + ghostLabel(st.ghostKind) + ' + ' + (sRec ? sRec.label : '무음') + ' → ' + gsTargetLabel(), 'warn', 'effect');
    EO.toast('👻 ' + ghostLabel(st.ghostKind) + ' 송출 → ' + gsTargetLabel(), { ms: 2400 });
    EO.haptic(14);
    global.__EO_GHOST_SEND = {
      targets: targets.slice(), ghost: st.ghostKind, sound: st.gsSound,
      at: Date.now(), ms: 6500, fullscreen: true
    };
    return true;
  }

  /* ---------------- 🤡 쏘우(SAW) 오프닝 & 탈출자 명단 ---------------- */

  function saveEscapees() {
    saveRoomState({ escapees: st.escapees.slice() });
    try { EO.store.set('escapees_' + st.room, st.escapees.slice()); } catch (e) { /* 무시 */ }
  }

  // 이름 → 대사 기본 문장 · 이름 칩을 누르면 입력창에 채워진다 (자동 발화 없음)
  function sawLineFor(name) {
    const nm = String(name || '').trim();
    return nm ? (nm + '… 너도 탈출할 수 있을 것인가?') : '너도 탈출할 수 있을 것인가?';
  }

  function fillSawText(name) {
    const inp = EO.$('#sawText');
    if (!inp) return '';
    inp.value = sawLineFor(name);
    global.__EO_SAW_TEXT = inp.value;
    return inp.value;
  }

  function renderSawPanel() {
    const box = EO.$('#sawChips');
    if (box) {
      if (!st.escapees.length) {
        box.innerHTML = '<span class="saw-empty">탈출한 이름을 추가하면 명단에 올라갑니다</span>';
      } else {
        box.innerHTML = st.escapees.map((n, i) =>
          '<button type="button" class="saw-chip' + (st.sawPick === n ? ' on' : '') + '" data-saw-pick="' + esc(n) + '" title="누르면 이 이름으로 오프닝">' +
            esc(n) + '<b data-saw-del="' + i + '" title="명단에서 삭제">✕</b></button>').join('');
        EO.$$('#sawChips [data-saw-pick]').forEach((b) => {
          b.addEventListener('click', (e) => {
            const del = e.target && e.target.getAttribute && e.target.getAttribute('data-saw-del');
            if (del !== null && del !== undefined && del !== '') {
              removeEscapee(parseInt(del, 10));
              return;
            }
            st.sawPick = b.dataset.sawPick;
            fillSawText(st.sawPick);      // 이름 칩 → 입력창에 대사가 채워진다 (말하지 않는다)
            renderSawPanel();
          });
        });
      }
    }
    const c = EO.$('#sawCount');
    if (c) c.textContent = st.escapees.length + '명';
    const t = EO.$('#sawTimerOn');
    if (t) t.checked = !!st.sawTimer;
    const tg = EO.$('#sawTarget');
    if (tg) tg.value = st.sawTarget || 'tv';
    const sendBtn = EO.$('#btnSawSend');
    if (sendBtn) sendBtn.textContent = '📺 송출 · ' + (GS_TARGET_LABEL[st.sawTarget || 'tv'] || st.sawTarget || 'tv');
    global.__EO_SAW_LIST = {
      names: st.escapees.slice(), pick: st.sawPick, timer: !!st.sawTimer,
      target: st.sawTarget || 'tv'
    };
  }

  // 쏘우·생체감지 공통 송출 대상 (TV / CAM 1~3 / 전체)
  function sawTargetValue() {
    const s = EO.$('#sawTarget');
    st.sawTarget = s ? s.value : (st.sawTarget || 'tv');
    return st.sawTarget;
  }

  function addEscapee() {
    const inp = EO.$('#sawName');
    if (!inp) return null;
    const name = String(inp.value || '').trim().slice(0, 12);
    if (!name) { EO.toast('탈출자 이름을 입력하세요'); inp.focus(); return null; }
    if (st.escapees.indexOf(name) < 0) st.escapees.push(name);
    st.sawPick = name;
    inp.value = '';
    fillSawText(name);      // 추가한 이름으로 기본 대사를 채워 준다 (말은 버튼으로만)
    saveEscapees();
    renderSawPanel();
    EO.toast('🤡 명단에 추가 · ' + name, { ms: 1800 });
    return name;
  }

  function removeEscapee(i) {
    const name = st.escapees[i];
    if (!name) return false;
    st.escapees.splice(i, 1);
    if (st.sawPick === name) st.sawPick = st.escapees[st.escapees.length - 1] || '';
    saveEscapees();
    renderSawPanel();
    return true;
  }

  function previewSaw(send) {
    const names = st.escapees.slice();
    const pick = st.sawPick || names[names.length - 1] || '';
    if (send) {
      const target = sawTargetValue();
      const to = GS_TARGET_LABEL[target] || target;
      // 화면만 띄운다 — 말은 [🗣️ 말하기] 버튼을 눌렀을 때만
      bus.pub('s', {
        k: 'tv_saw', names: names, name: pick, blackout: true,
        startTimer: !!st.sawTimer, target: target
      });
      addLog('🤡 쏘우 오프닝 화면 → ' + to + ' · 명단 ' + names.length + '명 (대사 대기)' +
        (st.sawTimer ? ' · 타이머 시작' : ''), 'warn', 'effect');
      EO.toast('📺 ' + to + ' 에 빌리 인형을 띄웠어요 · 대사를 입력하고 [🗣️ 말하기]', { ms: 2600 });
      global.__EO_SAW_SEND = { names: names.slice(), name: pick, timer: !!st.sawTimer, target: target, at: Date.now() };
      st.sawLive = true;
    } else {
      EO.Visual.saw({ names: names, name: pick, blackout: false });
      global.__EO_SAW_PREVIEW = { names: names.slice(), name: pick, at: Date.now() };
      EO.toast('🤡 관제실 화면으로 미리보기 (소리는 TV 로만 나갑니다)', { ms: 2200 });
    }
    EO.haptic(12);
    return true;
  }

  // 🗣️ 입력한 대사 그대로(한 글자도 바꾸지 않고) TV 의 빌리 인형이 말한다
  function speakSaw() {
    const inp = EO.$('#sawText');
    const raw = inp ? String(inp.value) : '';
    if (!raw.trim()) {
      EO.toast('빌리에게 말할 대사를 입력하세요');
      if (inp) inp.focus();
      return false;
    }
    const pick = st.sawPick || st.escapees[st.escapees.length - 1] || '';
    const target = sawTargetValue();
    bus.pub('s', { k: 'tv_saw_speak', text: raw, name: pick, startTimer: !!st.sawTimer, target: target });
    addLog('🤡 빌리 발화 → "' + raw.slice(0, 60) + (raw.length > 60 ? '…' : '') + '" (' + (GS_TARGET_LABEL[target] || target) + ')', 'warn', 'effect');
    EO.toast('🗣️ 빌리가 말합니다 · ' + (GS_TARGET_LABEL[target] || target), { ms: 1800 });
    global.__EO_SAW_SPEAK_SEND = { text: raw, target: target, at: Date.now() };
    EO.haptic(10);
    return true;
  }

  // 🤡 직쏘 원음 ("안녕하신가.")
  function voiceSaw() {
    const pick = st.sawPick || st.escapees[st.escapees.length - 1] || '';
    const target = sawTargetValue();
    bus.pub('s', { k: 'tv_saw_voice', text: '안녕하신가.', name: pick, startTimer: !!st.sawTimer, target: target });
    addLog('🤡 직쏘 원음 → "안녕하신가." (' + (GS_TARGET_LABEL[target] || target) + ')', 'warn', 'effect');
    EO.toast('🤡 직쏘 원음 재생', { ms: 1600 });
    global.__EO_SAW_VOICE_SEND = { target: target, at: Date.now() };
    EO.haptic(10);
    return true;
  }

  /* ---------------- 🎙️ 직쏘 변조 녹음 (레퍼런스 영상 1·2 튜닝) ---------------- */

  let sawRecTick = 0;

  // 변조 엔진과 관제실 UI를 연결한다 (페이지 준비 단계에서 한 번만)
  function initSawVoice() {
    const SV = EO.SawVoice;
    if (!SV) return false;
    SV.onState = (state, info) => renderSawRec(state, info);
    SV.onClip = (clip) => sendSawClip(clip);
    SV.onError = (code) => {
      const msg = code === 'mic' || code === 'unsupported'
        ? '🎙️ 마이크를 열 수 없어요 · 설정 > Safari > 마이크를 확인해 주세요'
        : '🎙️ 녹음을 변조하지 못했어요 · 다시 시도해 주세요';
      EO.toast(msg, { tone: 'warn', ms: 4200 });
      addLog('🎙️ 직쏘 변조 실패 · ' + code, 'warn');
    };
    renderSawRec('idle');
    setSawPreset(SV.preset, true);
    return true;
  }

  function renderSawRec(state, info) {
    const SV = EO.SawVoice;
    const el = EO.$('#sawRecState');
    const btn = EO.$('#btnSawRec');
    const on = state === 'rec';
    const busy = state === 'processing';
    if (el) {
      let txt = '대기';
      if (on) txt = '● 녹음 중 ' + ((info && info.sec) || (SV ? (SV.recElapsed() / 1000).toFixed(1) : '0.0')) + 's';
      else if (busy) txt = '⚙️ 변조 중…';
      else if (SV && SV.last) txt = '마지막 ' + SV.last.dur.toFixed(1) + 's';
      el.textContent = txt;
      el.classList.toggle('on', on);
      el.classList.toggle('busy', busy);
    }
    if (btn) {
      btn.textContent = on ? '■ 녹음 끝내기' : '🎙️ 직쏘 변조 녹음';
      btn.classList.toggle('rec', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.disabled = busy;
    }
    const rs = EO.$('#btnSawRecResend');
    if (rs) rs.disabled = !(SV && SV.last) || on || busy;
    global.__EO_SAW_REC = { state: state, sec: info && info.sec ? info.sec : 0, at: Date.now() };
  }

  function setSawPreset(key, silent) {
    const SV = EO.SawVoice;
    if (!SV) return false;
    const k = SV.setPreset(key);
    EO.$$('#sawPresets [data-saw-preset]').forEach((b) => {
      const on = b.dataset.sawPreset === k;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (!silent) {
      addLog('🎙️ 직쏘 목소리 · ' + SV.presetInfo(k).label, 'dim');
      EO.toast(SV.presetInfo(k).icon + ' 직쏘 목소리 ' + SV.presetInfo(k).label, { ms: 1800 });
    }
    return k;
  }

  function sawRecPress() {
    const SV = EO.SawVoice;
    if (!SV) return false;
    if (SV.recActive()) { SV.stopRec(); return true; }
    if (SV.state().state === 'processing') return false;
    SV.startRec().then((ok) => {
      if (!ok) return;
      EO.toast('🎙️ 녹음 중 · 다 말한 뒤 빨간 버튼을 다시 누르세요', { ms: 3200 });
      clearInterval(sawRecTick);
      sawRecTick = setInterval(() => {
        if (!SV.recActive()) { clearInterval(sawRecTick); sawRecTick = 0; return; }
        renderSawRec('rec', { sec: (SV.recElapsed() / 1000).toFixed(1) });
      }, 100);
    });
    return true;
  }

  // 마지막 변조 음성을 녹음 없이 다시 송출
  function sawRecResend() {
    const SV = EO.SawVoice;
    if (!SV || !SV.last) { EO.toast('🎙️ 먼저 녹음해 주세요'); return false; }
    return sendSawClip(SV.last, true);
  }

  // 변조된 음성(16kHz WAV base64)을 선택한 대상(TV·CAM)으로 보낸다
  function sendSawClip(clip, resend) {
    clip = clip || {};
    if (!clip.b64) return false;
    const target = sawTargetValue();
    const label = GS_TARGET_LABEL[target] || target;
    const sec = (clip.dur || 0).toFixed(1);
    // 연결이 끊겼으면 조용히 삼키지 않고 알린다 (관제실에서만 들리고 끝나면 큰일)
    if (!bus.connected) {
      EO.toast('📡 브로커 연결이 끊겨 송출 실패 · 연결되면 🔁 다시 송출을 누르세요', { tone: 'warn', ms: 4200 });
      addLog('🎙️ 직쏘 변조 음성 송출 실패 · 브로커 연결 끊김', 'warn');
      if (st.preview !== false) {
        try { EO.Sound.playSamples(clip.samples, clip.sr, { volume: 1 }); } catch (e) { /* 무시 */ }
      }
      global.__EO_SAW_CLIP_FAIL = { reason: 'offline', dur: Math.round((clip.dur || 0) * 1000), at: Date.now() };
      return false;
    }
    // 화면이 아직 없으면 빌리 화면부터 띄운다 — 소리와 화면이 같이 가야 한다
    if (!st.sawLive) { try { previewSaw(true); } catch (e) { /* 무시 */ } }
    const msg = {
      k: 'tv_saw_clip', b64: clip.b64, mime: 'audio/wav',
      dur: Math.round((clip.dur || 0) * 1000), target: target,
      preset: clip.preset || '', name: st.sawPick || ''
    };
    if (st.sawTimer) msg.startTimer = true;
    bus.pub('s', msg);
    const pInfo = EO.SawVoice ? EO.SawVoice.presetInfo(clip.preset) : { label: clip.preset || '' };
    addLog('🎙️ 직쏘 변조 음성 ' + sec + 's · ' + pInfo.label + (resend ? ' (다시)' : '') + ' → ' + label, 'warn', 'effect');
    EO.toast('🎙️ 직쏘 변조 음성 송출 · ' + sec + '초 → ' + label, { ms: 2600, tone: 'warn' });
    if (st.preview !== false) {
      try { EO.Sound.playSamples(clip.samples, clip.sr, { volume: 1 }); } catch (e) { /* 무시 */ }
    }
    global.__EO_SAW_CLIP_SEND = {
      dur: Math.round((clip.dur || 0) * 1000), bytes: clip.bytes || 0,
      b64: String(clip.b64 || '').length, target: target,
      preset: clip.preset || '', resend: !!resend, at: Date.now()
    };
    EO.haptic(20);
    return true;
  }

  // 🎬 레퍼런스 영상에서 뽑은 원음을 그대로 송출
  function sendSawRef(name) {
    const target = sawTargetValue();
    const label = GS_TARGET_LABEL[target] || target;
    const loop = st.loop === true;
    const msg = { k: 'fx', kind: 'sound', sound: name, target: target };
    if (loop) msg.loop = true;
    bus.pub('s', msg);
    if (st.preview !== false) previewSound(name, loop ? { loop: true } : undefined);
    addLog('🎬 ' + EO.Sound.label(name) + ' → ' + label, 'warn', 'effect');
    EO.toast('🎬 ' + EO.Sound.label(name) + ' · ' + label, { ms: 2200 });
    global.__EO_SAW_REF_SEND = { sound: name, target: target, at: Date.now() };
    EO.haptic(10);
    return true;
  }

  // 📺 글리치로 끄기 — CRT 노이즈 뒤 검은 화면
  function glitchSaw() {
    const target = sawTargetValue();
    st.sawLive = false;
    bus.pub('s', { k: 'tv_saw_glitch', blackout: true, startTimer: !!st.sawTimer, target: target });
    addLog('📺 쏘우 · 글리치로 끄기 (' + (GS_TARGET_LABEL[target] || target) + ')' + (st.sawTimer ? ' · 타이머 시작' : ''), 'dim');
    EO.toast('📺 브라운관이 꺼집니다', { ms: 2000 });
    global.__EO_SAW_GLITCH_SEND = { target: target, at: Date.now(), startTimer: !!st.sawTimer };
    return true;
  }

  function stopSaw() {
    const target = sawTargetValue();
    st.sawLive = false;
    try { EO.Visual.sawStop(); } catch (e) { /* 무시 */ }
    bus.pub('s', { k: 'tv_saw_stop', target: target });
    bus.pub('s', { k: 'fx', kind: 'blackout_off', target: target });
    bus.pub('s', { k: 'fx', kind: 'stop', target: target });
    addLog('🤡 쏘우 오프닝 해제 (' + (GS_TARGET_LABEL[target] || target) + ')', 'dim');
    EO.toast('🤡 쏘우 오프닝 · 화면 복귀', { ms: 2000 });
  }

  /* ---------------- 🗣️ 참가자 이름 귓속말 ---------------- */

  function renderNames() {
    const a = EO.$('#ctlName1');
    const b = EO.$('#ctlName2');
    if (a && document.activeElement !== a) a.value = st.names[0] || '';
    if (b && document.activeElement !== b) b.value = st.names[1] || '';
    const s = EO.$('#namesState');
    if (s) s.textContent = st.names.filter(Boolean).length + '/2';
    global.__EO_NAMES = st.names.slice();
  }

  function namesFromInputs() {
    const a = EO.$('#ctlName1');
    const b = EO.$('#ctlName2');
    st.names = [
      a ? String(a.value || '').trim().slice(0, 12) : '',
      b ? String(b.value || '').trim().slice(0, 12) : ''
    ];
    const s = EO.$('#namesState');
    if (s) s.textContent = st.names.filter(Boolean).length + '/2';
    return st.names.slice();
  }

  function saveNames() {
    const names = namesFromInputs();
    saveRoomState({ names: names });
    try { EO.store.set('names_' + st.room, names); } catch (e) { /* 무시 */ }
    return names;
  }

  // 🗣️ 귓속말로 나갈 대사 — 입력한 문장이면 그대로, 이름 한 단어면 무서운 대사를 붙인다
  function whisperLine(raw) {
    const t = String(raw || '').trim();
    if (!t) return '';
    const isSentence = /[\s?!.,~]/.test(t) || t.length >= 4;
    return isSentence ? t : (t + '아… 거기 서 있지 마…');
  }

  function sendWhisperName() {
    const names = namesFromInputs();
    saveRoomState({ names: names });   // 입력한 이름은 ROOM_STATE 에 남긴다
    const who = names.filter(Boolean);
    if (!who.length) {
      // 관제실에 저장된 이름이 없으면 스태프가 저장한 이름을 쓴다
      const stored = OPS() ? (OPS().read(st.room).names || []) : [];
      stored.filter(Boolean).forEach((n) => who.push(String(n).slice(0, 12)));
    }
    if (!who.length) { EO.toast('참가자 이름을 입력하세요'); return false; }
    const sel = EO.$('#whisperTarget');
    const target = sel ? sel.value : 'cam3';
    who.slice(0, 2).forEach((n) => {
      bus.pub('s', { k: 'fx', kind: 'whisper_name', name: n, text: whisperLine(n), target: target });
    });
    // 관제실에서도 같은 목소리를 미리 들어본다
    previewWhisper(who[0]);
    addLog('🗣️ 귓속말 · "' + whisperLine(who[0]) + '" → ' + (GS_TARGET_LABEL[target] || target), 'warn', 'effect');
    EO.toast('🗣️ "' + whisperLine(who[0]) + '" → ' + (GS_TARGET_LABEL[target] || target), { ms: 3000 });
    global.__EO_WHISPER_SEND = {
      names: who.slice(0, 2), target: target, at: Date.now(),
      lines: who.slice(0, 2).map(whisperLine), text: whisperLine(who[0])
    };
    return true;
  }

  function previewWhisper(name) {
    if (st.preview === false) return false;
    try {
      if (!EO.Sound.armed) EO.Sound.arm();
      return EO.Sound.whisperName(name, { text: whisperLine(name) });
    } catch (e) { return false; }
  }

  /* ---------------- 📺 TV 공포 연출 ---------------- */

  function renderTvScare() {
    const cb = EO.$('#btnCctvToggle');
    if (cb) {
      cb.classList.toggle('btn-blood', !!st.cctv);
      cb.setAttribute('aria-pressed', st.cctv ? 'true' : 'false');
      cb.textContent = st.cctv ? '👁️ CCTV 생체감지 켜짐' : '👁️ CCTV 빈 허공 생체감지';
    }
    const ct = EO.$('#cctvTarget');
    if (ct) ct.value = st.cctvTarget || 'tv';
    const sv = EO.$('#silStep');
    if (sv) sv.textContent = st.silStep + ' / 5';
    const rb = EO.$('#btnRunaway');
    if (rb) {
      rb.classList.toggle('btn-on', !!st.runaway);
      rb.setAttribute('aria-pressed', st.runaway ? 'true' : 'false');
      rb.textContent = st.runaway ? '⏱️ 타이머 폭주 해제' : '⏱️ 타이머 폭주 ("늦었어")';
    }
    const s = EO.$('#tvScareState');
    if (s) s.textContent = [st.cctv ? 'CCTV ' + (GS_TARGET_LABEL[st.cctvTarget || 'tv'] || st.cctvTarget) : '', st.silStep ? '실루엣 ' + st.silStep : '', st.runaway ? '폭주' : ''].filter(Boolean).join(' · ') || '대기';
    global.__EO_CTL_TVSCARE = { cctv: !!st.cctv, cctvTarget: st.cctvTarget || 'tv', silhouette: st.silStep, runaway: !!st.runaway };
  }

  function setCctv(on, target) {
    st.cctv = !!on;
    const sel = EO.$('#cctvTarget');
    st.cctvTarget = target || (sel ? sel.value : (st.cctvTarget || 'tv'));
    bus.pub('s', { k: 'cctv_ghost', on: st.cctv, spot: st.cctvSpot || 0, target: st.cctvTarget });
    const to = GS_TARGET_LABEL[st.cctvTarget] || st.cctvTarget;
    addLog('👁️ CCTV 빈 허공 생체감지 ' + (st.cctv ? 'ON' : 'OFF') + ' → ' + to, 'warn', 'effect');
    global.__EO_CTL_CCTV_SEND = { on: st.cctv, target: st.cctvTarget, at: Date.now() };
    renderTvScare();
  }

  function silStepNext() {
    st.silStep = st.silStep >= 5 ? 1 : st.silStep + 1;
    bus.pub('s', { k: 'tv_silhouette', step: st.silStep, target: 'tv' });
    addLog('👣 실루엣 접근 ' + st.silStep + '단계 → TV', 'warn', 'effect');
    EO.haptic(8);
    renderTvScare();
  }

  function silReset() {
    st.silStep = 0;
    bus.pub('s', { k: 'tv_silhouette', step: 0, target: 'tv' });
    addLog('👣 실루엣 초기화', 'dim');
    renderTvScare();
  }

  function toggleRunaway() {
    st.runaway = !st.runaway;
    bus.pub('s', { k: 'tv_timer_runaway', on: st.runaway, target: 'tv' });
    addLog('⏱️ 타이머 폭주 ' + (st.runaway ? 'ON · "늦었어"' : 'OFF · 실제 타이머 복구'), 'warn', 'effect');
    renderTvScare();
  }

  /* ---------------- 🩺 전 기기 헬스체크 ---------------- */

  function healthStatus(rep) {
    if (!rep) return { cls: 'bad', text: '미연결' };
    const a = rep.audio || {};
    const b = rep.battery || {};
    const warn = [];
    if (a.state && a.state !== 'running' && !a.armed) return { cls: 'bad', text: '오디오 잠김' };
    if (b.supported && typeof b.level === 'number' && b.level <= 20 && !b.charging) warn.push('배터리 ' + b.level + '%');
    if (rep.mic && rep.mic.state === 'denied') warn.push('마이크 거부');
    if (!rep.mqtt || !rep.mqtt.connected) warn.push('MQTT 끊김');
    return warn.length ? { cls: 'warn', text: '주의 · ' + warn.join(' · ') } : { cls: 'ok', text: '정상' };
  }

  function healthMeta(rep) {
    const b = rep.battery || {};
    const a = rep.audio || {};
    const bat = b.supported ? ('배터리 ' + b.level + '%' + (b.charging ? ' ⚡' : '')) : ('배터리 ' + (b.text || b.note || '미지원'));
    const aud = '오디오 ' + (a.state || '?') + (a.armed ? '' : '·잠김');
    const sfx = 'SFX ' + (a.sfx || ('0/' + (a.sfxTotal || 0)));
    const mic = '마이크 ' + ((rep.mic && rep.mic.state) || '?');
    const mq = rep.mqtt && rep.mqtt.connected ? 'MQTT online' : 'MQTT off';
    return [bat, aud, sfx, mic, mq].join(' · ');
  }

  function renderHealth(pending) {
    const box = EO.$('#healthTable');
    if (!box) return;
    const order = { control: 0, tv: 1, cam1: 2, cam2: 3, cam3: 4, cam4: 5, cam5: 6, staff: 7, comm: 8, drawer: 9 };
    const entries = Object.keys(st.health).map((k) => st.health[k])
      .sort((x, y) => (order[x.role] === undefined ? 9 : order[x.role]) - (order[y.role] === undefined ? 9 : order[y.role]));
    if (!st.healthAskedAt && !entries.length) {
      box.innerHTML = '<div class="health-empty">버튼을 누르면 접속 기기의 배터리·오디오·마이크를 확인해요</div>';
      return;
    }
    const seen = {};
    entries.forEach((r) => { seen[r.role] = true; });
    const html = entries.map((rep) => {
      const s = healthStatus(rep);
      const lab = rep.label || (rep.role || '?').toUpperCase();
      const extra = (rep.role || '').toUpperCase() + (rep.platform ? ' · ' + rep.platform : '');
      return '<div class="health-row ' + s.cls + '" data-role="' + esc(rep.role || '') + '">' +
        '<i class="hdot"></i><b>' + esc(lab) + '</b>' +
        '<span class="hmeta" title="' + esc(extra + ' · ' + healthMeta(rep)) + '">' + esc(s.text + ' · ' + healthMeta(rep)) + '</span></div>';
    }).join('');
    const missing = ['tv', 'cam1', 'cam2', 'cam3', 'cam4', 'cam5'].filter((r) => !seen[r]);
    const missHtml = pending ? '<div class="health-empty">응답을 기다리는 중…</div>'
      : missing.map((r) => '<div class="health-row bad" data-role="' + r + '"><i class="hdot"></i><b>' + r.toUpperCase() + '</b><span class="hmeta">미연결 · 응답 없음</span></div>').join('');
    box.innerHTML = html + (pending && !entries.length ? '<div class="health-empty">응답을 기다리는 중…</div>' : '') + missHtml || '<div class="health-empty">응답한 기기가 없어요</div>';
    const sEl = EO.$('#healthState');
    if (sEl) sEl.textContent = pending ? '확인 중…' : ('응답 ' + entries.length + '기기' + (missing.length ? ' · 미연결 ' + missing.length : ''));
    global.__EO_HEALTH_TABLE = {
      pending: !!pending, entries: entries.length, missing: missing,
      rows: entries.map((r) => ({ role: r.role, label: r.label, status: healthStatus(r).cls, meta: healthMeta(r), battery: r.battery }))
    };
  }

  function addHealth(role, rep) {
    if (!rep) return;
    const key = (role || '?') + ':' + (rep.__cid || 'self');
    st.health[key] = Object.assign({ role: role, label: rep.label || (role || '?').toUpperCase() }, rep);
    renderHealth(!st.healthDone);
  }

  function runHealthCheck() {
    st.health = {};
    st.healthDone = false;
    st.healthAskedAt = Date.now();
    renderHealth(true);
    bus.pub('s', { k: 'health_ping', from: '관제실' });
    if (EO.Health) {
      EO.Health.report('control', { label: '관제실', __cid: 'self' })
        .then((rep) => addHealth('control', rep)).catch(() => { /* 무시 */ });
    }
    clearTimeout(st.healthTimer);
    st.healthTimer = setTimeout(() => { st.healthDone = true; renderHealth(false); }, 3200);
    addLog('🩺 전 기기 헬스체크 · 배터리·오디오·마이크 확인 요청');
    EO.haptic(10);
  }

  /* ---------------- 🎥 움직임 감지 ---------------- */

  const MOTION_BADGE_MS = 6000;   // 관제실 타일 배지를 띄우는 시간

  // 토글·감도·효과음 UI 를 현재 상태(st)에 맞춘다 — 마운트 직후·ROOM_STATE 복구 후 화면과 실제가 어긋나지 않게
  function syncMotionUI() {
    const b = EO.$('#btnMotionToggle');
    if (b) {
      b.classList.toggle('btn-on', !!st.motionOn);
      b.setAttribute('aria-pressed', st.motionOn ? 'true' : 'false');
      b.textContent = st.motionOn ? '🎥 움직임 감지 켜짐' : '🎥 움직임 감지 꺼짐';
    }
    const s = EO.$('#motionState');
    if (s) s.textContent = st.motionOn ? '켜짐' : '꺼짐';
    const sel = EO.$('#motionSound');
    if (sel) sel.value = st.motionSound;
    const sen = EO.$('#motionSens');
    if (sen) {
      const v = String(Number(st.motionThreshold) || 3);
      sen.value = v;
      // 저장된 값이 목록에 없으면(직접 지정) 목록에 한 칸 더해 표시한다
      if (sen.value !== v) {
        const o = document.createElement('option');
        o.value = v; o.textContent = v + '%';
        sen.appendChild(o);
        sen.value = v;
      }
    }
    renderMotionAll();
    return true;
  }

  // 관제실 → 폰( cam1~3 ) 움직임 설정 배포. target 을 생략하면 전 기기
  function publishMotionCfg(target) {
    if (!bus || !bus.connected) return false;
    return bus.pub('s', {
      k: 'motion_cfg', enabled: !!st.motionOn, sound: st.motionSound,
      threshold: Number(st.motionThreshold) || 3, target: target || 'all'
    });
  }

  function renderMotion(n) {
    const b = EO.$('#mo' + n);
    if (!b) return;
    const m = st.motionAt[n];
    const fresh = !!(m && Date.now() - m.at < MOTION_BADGE_MS);
    b.hidden = !fresh;
    if (fresh) b.textContent = '🚨 움직임 감지! ' + Math.round(m.level || 0) + '%';
    // 소리 내기 버튼도 같은 시간만큼 확실히 강조한다
    const snd = EO.$('.cam-motion-snd[data-msnd="' + n + '"]');
    if (snd) snd.classList.toggle('hot', fresh && !!st.motionOn);
    global['__EO_CTL_MOTION' + n] = { cam: n, at: m ? m.at : 0, fresh: fresh, level: m ? m.level : 0 };
  }

  function renderMotionAll() {
    for (let n = 1; n <= CAM_MAX; n++) renderMotion(n);
    global.__EO_CTL_MOTION = { on: !!st.motionOn, sound: st.motionSound, threshold: Number(st.motionThreshold) || 3, at: st.motionAt };
  }

  function handleMotionAlert(msg) {
    const n = Number(msg.cam) || 0;
    if (!n) return;
    const level = Math.round((Number(msg.level) || 0) * 10) / 10;
    const now = Date.now();
    st.motionAt[n] = { at: now, level: level };
    renderMotion(n);
    // 배지는 매번 갱신하지만, 로그(전 기기 브로드캐스트)는 캠당 8초에 한 줄만 남긴다
    // — 2.5초마다 찍히면 현장 로그가 움직임으로 덜어져 중요 기록이 밀려난다
    st.motionLogAt = st.motionLogAt || {};
    if (now - (st.motionLogAt[n] || 0) >= 8000) {
      st.motionLogAt[n] = now;
      addLog('🎥 CAM ' + n + ' 움직임 감지 (' + level + '%)', 'warn', 'effect');
    }
    global.__EO_CTL_MOTION_HIT = { cam: n, level: level, at: now };
    st.motionTimers = st.motionTimers || {};
    clearTimeout(st.motionTimers[n]);
    st.motionTimers[n] = setTimeout(() => renderMotion(n), MOTION_BADGE_MS + 200);
  }

  function sendMotionSound(n, btn) {
    const sound = st.motionSound;
    bus.pub('s', { k: 'fx', kind: 'sound', sound: sound, target: 'cam' + n });
    previewSound(sound);
    addLog('🔊 CAM ' + n + ' 움직임 효과음 ' + sound, 'warn', 'effect');
    if (btn) { btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 420); }
    global.__EO_MOTION_SEND = { cam: n, sound: sound, at: Date.now() };
    EO.haptic(10);
  }

  function setMotion(on) {
    st.motionOn = !!on;
    syncMotionUI();
    publishMotionCfg('all');
    saveRoomState({ motionCfg: { enabled: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold } });
    global.__EO_CTL_MOTION_CFG = { on: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold };
    EO.toast(st.motionOn ? '🎥 움직임 감지 켜짐 · 감도 ' + st.motionThreshold + '%' : '🎥 움직임 감지 꺼짐', { ms: 2400 });
    return st.motionOn;
  }

  function setMotionThreshold(v) {
    const thr = Number(v);
    if (!isFinite(thr) || thr <= 0) return st.motionThreshold;
    st.motionThreshold = thr;
    syncMotionUI();
    publishMotionCfg('all');
    saveRoomState({ motionCfg: { enabled: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold } });
    global.__EO_CTL_MOTION_CFG = { on: st.motionOn, sound: st.motionSound, threshold: st.motionThreshold };
    EO.toast('🎥 움직임 감도 ' + thr + '% 로 조절', { ms: 2400 });
    return thr;
  }

  /* ---------------- 🎙 도청 에코 / 초자연 소리 / 🪫 가짜 배터리 ---------------- */

  function sendWiretap() {
    const from = (EO.$('#wireTapFrom') || {}).value || 'cam1';
    const to = (EO.$('#wireTapTo') || {}).value || 'cam3';
    if (from === to) { EO.toast('녹음 기기와 재생 기기가 같아요 · 다른 기기를 골라 주세요', { tone: 'warn' }); return false; }
    st.wireFrom = from; st.wireTo = to;
    bus.pub('s', { k: 'wiretap', record: from, to: to, ms: 3000, delay: 5000 });
    const s = EO.$('#wiretapState');
    if (s) s.textContent = '🎙 ' + from.toUpperCase() + ' 녹음 중… 3초 → 5초 뒤 ' + to.toUpperCase();
    addLog('🎙 ' + from.toUpperCase() + ' 3초 도청 → 5초 뒤 ' + to.toUpperCase() + ' 등 뒤 재생', 'warn', 'effect');
    EO.toast('🎙 녹음 3초 → 5초 뒤 재생 · 마이크 권한이 필요해요', { ms: 3200 });
    global.__EO_WIRETAP_SEND = { from: from, to: to, ms: 3000, delay: 5000, at: Date.now() };
    return true;
  }

  function sendSoundTool(kind) {
    if (kind === 'breath_pan') {
      // 전체/관제실은 CAM1(−1) → CAM2(+1) 두 폰으로 좌우를 만든다
      if (st.target === 'all') {
        bus.pub('s', { k: 'fx', kind: 'breath_pan', pan: -1, target: 'cam1' });
        bus.pub('s', { k: 'fx', kind: 'breath_pan', pan: 1, target: 'cam2' });
      } else {
        bus.pub('s', { k: 'fx', kind: 'breath_pan', target: st.target });
      }
      previewSound(null);
      try { EO.Sound.breathPan(null); } catch (e) { /* 무시 */ }
      addLog('🌬 좌우 이동 숨소리 → ' + targetLabel(), 'warn', 'effect');
    } else if (kind === 'tinnitus') {
      bus.pub('s', { k: 'fx', kind: 'tinnitus', seconds: 10, target: st.target });
      try { EO.Sound.tinnitusDrop({ seconds: 10 }); } catch (e) { /* 무시 */ }
      addLog('🩸 이명 12kHz · 10초 상승 → 정적 → ' + targetLabel(), 'warn', 'effect');
    } else if (kind === 'clock_warp') {
      bus.pub('s', { k: 'fx', kind: 'clock_warp', target: st.target });
      try { EO.Sound.clockWarp(); } catch (e) { /* 무시 */ }
      addLog('🕰 시계 초침 박자 비틀기 → ' + targetLabel(), 'warn', 'effect');
    }
    EO.haptic(8);
    global.__EO_SOUND_TOOL = { kind: kind, target: st.target, at: Date.now() };
  }

  function sendBatteryTrap(on) {
    const sel = EO.$('#batteryTarget');
    const target = sel ? sel.value : 'all';
    st.batteryTarget = target;
    if (on) bus.pub('s', { k: 'fx', kind: 'battery_die', target: target, stepMs: 900 });
    else bus.pub('s', { k: 'fx', kind: 'battery_die_off', target: target });
    const s = EO.$('#batteryState');
    if (s) s.textContent = on ? '발동 · ' + (GS_TARGET_LABEL[target] || target) : '대기';
    addLog('🪫 가짜 배터리 1% ' + (on ? '발동 → ' : '해제 → ') + (GS_TARGET_LABEL[target] || target), 'warn', 'effect');
    global.__EO_BATTERY_SEND = { on: !!on, target: target, at: Date.now() };
  }

  /* ---------------- 🗂 통합 운영 로그 ---------------- */

  // 문구로 카테고리를 추정한다 (명시적으로 넘기면 그 값을 우선)
  const PANIC_RE = /PANIC|비상 정지|예비 패닉|예비 경고/;
  const EFFECT_RE = /^(사운드 |번개 연출|연출 |🎬|⚡|🏁|👣|📺 TV 귀신|📵 서랍|🤫 소음 감지|▶ 유튜브|유튜브 |텐션)/;

  function guessCat(text, tone) {
    const t = String(text || '');
    if (PANIC_RE.test(t)) return 'panic';
    if (EFFECT_RE.test(t)) return 'effect';
    if (tone === 'staff') return 'staff';
    return 'system';
  }

  function logOps(text, category, actor) {
    const e = OPS().emit(st.room, {
      text: text,
      category: category || 'system',
      actor: actor || '관제실'
    });
    renderOpsLog();
    return e;
  }

  function renderOpsLog() {
    if (!OPS()) return 0;
    return OPS().renderOpsLogs('#log', st.room, {
      limit: 100,
      countEl: '#logCount',
      empty: '아직 기록이 없어요'
    });
  }

  // 기존 호출부 호환: addLog(문구, 톤) / addLog(문구, 톤, 카테고리)
  function addLog(text, tone, category) {
    const cat = category || guessCat(text, tone);
    return logOps(text, cat);
  }

  /* ---------------- 대기 인원 / 대기 팀 ---------------- */

  function publishWait() {
    bus.pub('s', { k: 'wait', waitCount: st.waitCount, waitTeams: st.waitTeams });
    saveRoomState({ waitPeople: st.waitCount, waitTeams: st.waitTeams });
  }

  function applyWait(msg) {
    if (typeof msg.waitCount === 'number') st.waitCount = Math.max(0, Math.min(999, Math.round(msg.waitCount)));
    if (typeof msg.waitTeams === 'number') st.waitTeams = Math.max(0, Math.min(999, Math.round(msg.waitTeams)));
    renderWait();
    saveRoomState({ waitPeople: st.waitCount, waitTeams: st.waitTeams });
  }

  function setWait(count, teams, publish) {
    st.waitCount = Math.max(0, Math.min(999, count));
    st.waitTeams = Math.max(0, Math.min(999, teams));
    renderWait();
    if (publish) publishWait();
  }

  function bumpWait(kind, delta) {
    if (kind === 'teams') setWait(st.waitCount, st.waitTeams + delta, true);
    else setWait(st.waitCount + delta, st.waitTeams, true);
    addLog('대기 ' + (kind === 'teams' ? '팀' : '인원') + ' ' + (delta > 0 ? '+1' : '−1') +
      ' · ' + st.waitTeams + '팀 / ' + st.waitCount + '명', 'dim');
  }

  function renderWait() {
    const c = EO.$('#waitCount');
    const t = EO.$('#waitTeams');
    if (c) c.textContent = String(st.waitCount);
    if (t) t.textContent = String(st.waitTeams);
  }

  /* ---------------- 유튜브 원격 재생 ---------------- */

  function renderYtStatus() {
    const el = EO.$('#ytStatus');
    if (!el) return;
    const now = Date.now();

    // 대상 기기가 없어서 재생을 보내지 못한 경우 (8초 동안 안내 유지)
    if (st.ytNone && now - st.ytNone.at < 8000) {
      setYtStatus('대상 기기 없음', 'offline');
      return;
    }

    const roles = targetRoles().filter((r) => st.ytStates[r] && now - st.ytStates[r].at < 20000);
    if (roles.length) {
      const blocked = roles.filter((r) => st.ytStates[r].state === 'blocked');
      if (blocked.length) {
        st.ytPending = null;
        setYtStatus(blocked.map(roleKo).join(' · ') + '에서 ▶ 탭 필요', 'blocked');
        return;
      }
      const latest = roles.map((r) => st.ytStates[r]).sort((a, b) => b.at - a.at)[0];
      setYtStatus(roles.map((r) => roleKo(r) + ' ' + (YT_STATE_KO[st.ytStates[r].state] || st.ytStates[r].state)).join(' · '), latest.state);
      if (roles.some((r) => st.ytStates[r].state !== 'loading')) st.ytPending = null;
      return;
    }

    // 명령은 보냈지만 기기 응답이 없는 경우
    const p = st.ytPending;
    if (p) {
      const age = now - p.at;
      if (age < 4000) return;                                  // '명령 전송…' 유지
      if (age < 12000) { setYtStatus('응답 대기 중 (폰 화면 확인)', 'loading'); return; }
      setYtStatus('응답 없음 · 폰 화면 확인', 'offline');
      return;
    }

    if (el.dataset.state !== 'idle') setYtStatus('대기', 'idle');
  }

  function setYtStatus(text, state) {
    const el = EO.$('#ytStatus');
    if (!el) return;
    el.textContent = text;
    el.dataset.state = state;
    el.className = 'yt-state st-' + state;
  }

  function roleKo(r) {
    return r === 'tv' ? 'TV' : r.slice(3) + '번';
  }

  function targetRoles() {
    return st.target === 'all' ? ['cam1', 'cam2', 'cam3', 'tv'] : [st.target];
  }

  // 관제실이 최근(15초) 본 기기 중 대상 역할만
  function onlineTargetRoles() {
    const now = Date.now();
    const seen = {};
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (now - d.at < 15000) seen[d.role] = true;
    });
    return targetRoles().filter((r) => seen[r]);
  }

  function sendYt(cmd, id, name) {
    if (cmd === 'play') {
      const input = EO.$('#ytUrl');
      const vid = id || EO.parseYtId(input ? input.value : '');
      if (!vid) {
        EO.toast('유튜브 링크를 넣어 주세요 · youtu.be/… 또는 youtube.com/watch?v=…', { tone: 'warn', ms: 3400 });
        if (input) input.focus();
        return;
      }
      // 온라인 기기가 한 대도 없으면 무한 '명령 전송…' 대신 바로 알린다
      const online = onlineTargetRoles();
      if (!online.length) {
        st.ytPending = null;
        st.ytNone = { at: Date.now(), target: st.target };
        setYtStatus('대상 기기 없음', 'offline');
        EO.toast('연결된 폰이나 TV가 없어요 · 먼저 기기를 연결해 주세요', { tone: 'warn', ms: 4200 });
        addLog('유튜브 재생 불가 · 대상 기기 없음 (' + targetLabel() + ')', 'warn');
        return;
      }
      st.ytNone = null;
      st.ytVid = vid;
      st.ytPending = { at: Date.now(), vid: vid, target: st.target, roles: online };
      online.forEach((r) => { delete st.ytStates[r]; });
      bus.pub('s', { k: 'yt_play', vid: vid, url: 'https://youtu.be/' + vid, target: st.target });
      addLog('유튜브 재생 → ' + targetLabel() + (name ? ' · ' + name : ' · ' + vid));
      setYtStatus('명령 전송…', 'loading');
    } else if (cmd === 'pause') {
      st.ytPending = null;
      st.ytNone = null;
      bus.pub('s', { k: 'yt_pause', target: st.target });
      addLog('유튜브 일시정지 → ' + targetLabel(), 'dim');
      setYtStatus('일시정지 전송…', 'loading');
    } else {
      st.ytPending = null;
      st.ytNone = null;
      bus.pub('s', { k: 'yt_stop', target: st.target });
      addLog('유튜브 정지 → ' + targetLabel(), 'dim');
      setYtStatus('정지 전송…', 'loading');
    }
    EO.haptic(10);
  }

  /* ---------------- 📍 단서 발견 현황 ---------------- */

  function loadClues() {
    try {
      const raw = localStorage.getItem('eo_cluefound_' + st.room);
      const obj = raw ? JSON.parse(raw) : null;
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }

  function saveClues() {
    try { localStorage.setItem('eo_cluefound_' + st.room, JSON.stringify(st.clues || {})); } catch (e) { /* 무시 */ }
  }

  function markClue(id, title, at) {
    st.clues = st.clues || {};
    st.clues[id] = { title: title || '', at: at || Date.now() };
    saveClues();
    renderClues();
    saveRoomState({ foundClues: st.clues });
  }

  function renderClues() {
    const ul = EO.$('#clueList');
    if (!ul) return;
    const found = st.clues || {};
    const defs = (EO.CLUES || []);
    ul.innerHTML = defs.map((c) => {
      const f = found[c.id];
      const title = EO.clueOf(st.room, c.id).title || c.title;
      let when = '';
      if (f) {
        const d = new Date(f.at);
        when = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      }
      return '<li class="clue-row' + (f ? ' found' : '') + '" data-clue="' + c.id + '">' +
        '<span class="clue-id">' + c.id + '</span>' +
        '<span class="clue-name">' + esc(title) + '</span>' +
        '<span class="clue-state">' + (f ? '✅ 발견 ' + when : '대기 중') + '</span>' +
      '</li>';
    }).join('');
    const n = Object.keys(found).filter((k) => found[k]).length;
    const cnt = EO.$('#clueCount');
    if (cnt) cnt.textContent = n + ' / ' + defs.length;
    global.__EO_CLUES = found;
    EO.$$('#clueList .clue-row').forEach((li) => {
      li.addEventListener('click', () => editClue(parseInt(li.dataset.clue, 10)));
    });
  }

  // 제목/본문을 룸 상태로 수정 → 단서 QR 화면에 바로 반영
  function editClue(id) {
    const c = EO.clueOf(st.room, id);
    const box = document.createElement('div');
    box.className = 'clue-edit';
    box.innerHTML =
      '<label>제목<input id="clueEditTitle" class="staff-input" maxlength="40" value="' + esc(c.title) + '"></label>' +
      '<label>본문<textarea id="clueEditBody" class="hint-text" rows="5" maxlength="600"></textarea></label>' +
      '<div class="clue-edit-btns"><button class="btn btn-sm btn-blood" id="clueEditSave">저장 · 단서 화면 반영</button></div>';
    const m = EO.modal('📜 단서 ' + id + ' 편집', box);
    const ta = EO.$('#clueEditBody', m);
    ta.value = c.body || '';
    EO.$('#clueEditSave', m).addEventListener('click', () => {
      const title = (EO.$('#clueEditTitle', m).value || '').trim() || c.title;
      const body = (EO.$('#clueEditBody', m).value || '').trim() || c.body;
      EO.saveClue(st.room, id, { title: title, body: body });
      bus.pub('s', { k: 'clue_set', id: id, title: title, body: body });
      renderClues();
      addLog('📜 단서 ' + id + ' 수정 · ' + title, 'dim');
      EO.toast('단서를 저장하고 전 기기에 반영했어요');
      m.close();
    });
  }

  /* ---------------- 💓 텐션 · 👣 발소리 · 📺 귀신 · 📵 문자 ---------------- */

  function setTension(level, debounce) {
    const v = Math.max(0, Math.min(100, level || 0));
    const bpm = Math.round(45 + (v / 100) * 110);
    const el = EO.$('#tensionVal');
    if (el) el.textContent = v + '% · ' + bpm + ' BPM';
    global.__EO_TENSION_SENT = v;
    clearTimeout(tensionTimer);
    const send = () => {
      bus.pub('s', { k: 'tension', level: v, target: st.target });
      if (st.preview !== false) {   // 🔊 미리듣기 ON이면 관제실에서도 드론·박동이 들린다
        try { EO.Tension.set(v); } catch (e) { /* 무시 */ }
      }
      if (st.tensionShown !== v) {
        st.tensionShown = v;
        addLog('💓 공포 텐션 ' + v + '% → ' + targetLabel() + ' · ' + bpm + ' BPM', 'dim', 'effect');
      }
    };
    if (debounce) tensionTimer = setTimeout(send, debounce);
    else send();
  }

  function footstepRelay(kind) {
    relayTimers.forEach((t) => clearTimeout(t));
    relayTimers = [];
    const order = kind === 'back' ? [3, 2, 1]
      : kind === 'rand' ? (Math.random() < 0.5 ? [1, 3, 2] : [2, 3, 1])
        : [1, 2, 3];
    const vol = kind === 'fwd' ? 0.55 : kind === 'back' ? 0.9 : 0.75;
    order.forEach((cam, i) => {
      const t = setTimeout(() => {
        bus.pub('s', { k: 'fx', kind: 'footstep', target: 'cam' + cam, volume: kind === 'fwd' ? 0.5 + i * 0.2 : vol });
      }, i * 900);
      relayTimers.push(t);
    });
    addLog('👣 발소리 릴레이 · ' + order.join(' → '), 'good');
    EO.haptic(12);
    global.__EO_RELAY = order.join('-');
  }

  function stopRelay() {
    relayTimers.forEach((t) => clearTimeout(t));
    relayTimers = [];
  }

  function sendGhost(text, showEyes) {
    const op = EO.$('#ghostOpacity');
    const opacity = Math.max(0.08, Math.min(0.6, parseFloat(op ? op.value : 0.18) || 0.18));
    bus.pub('s', {
      k: 'tv_ghost',
      text: String(text || ''),
      showEyes: !!showEyes || !text,
      opacity: opacity,
      durationMs: 2500,
      target: 'tv'
    });
    addLog('📺 TV 귀신 연출 · ' + (text || '눈동자만') + ' · ' + opacity);
    EO.toast('📺 TV에 ' + (text || '눈동자') + ' 송출 (2.5초)');
  }

  function sendGhostSms(text) {
    const body = String(text || '').trim();
    if (!body) return;
    // target: 'drawer' — 서랍에 있는 폰(?mode=drawer)에게만 간다
    const ok = bus.pub('s', { k: 'ghost_sms', text: body === 'clear' ? 'clear' : body, target: 'drawer' });
    const d = EO.$('#drawerState');
    if (d) d.textContent = body === 'clear' ? '암전 복귀' : '전송됨';
    addLog('📵 서랍 폰 문자 · ' + (body === 'clear' ? 'clear' : '"' + body.slice(0, 16) + '"'), 'good');
    const conn = drawerCount();
    if (!ok) EO.toast('📵 실시간 연결이 끊겼어요 · 다시 시도해 주세요', { tone: 'warn', ms: 3200 });
    else if (!conn) EO.toast('📵 서랍 폰이 아직 연결되지 않았어요 · [📱 서랍 폰 연결 QR]로 먼저 연결해 주세요', { tone: 'warn', ms: 4200 });
    else EO.toast(body === 'clear' ? '📵 서랍 화면을 다시 암전했어요' : '📵 서랍 폰에 문자를 보냈어요', { ms: 3200 });
  }

  // 📵 지금 연결된 서랍 폰 수 (15초 안에 presence를 보낸 기기)
  function drawerCount() {
    const now = Date.now();
    let n = 0;
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (d && d.role === 'drawer' && now - d.at < 15000) n++;
    });
    return n;
  }

  // 📵 서랍 폰 연결 상태 배지 · QR 버튼 강조
  function renderDrawerState() {
    const badge = EO.$('#drawerConnBadge');
    if (!badge) return;
    const n = drawerCount();
    const text = n ? '🟢 서랍 폰 연결됨 (' + n + '대)' : '⚪ 서랍 폰 미연결';
    if (badge.textContent !== text) badge.textContent = text;
    badge.className = 'drawer-badge ' + (n ? 'on' : 'off');
    const btn = EO.$('#btnDrawerQr');
    if (btn) btn.classList.toggle('hot', !n);
    global.__EO_DRAWER_CONN = n;
  }

  function sendNoiseCfg(enabled) {
    const thr = parseInt(EO.$('#noiseThr').value, 10) || 40;
    bus.pub('s', { k: 'noise_cfg', enabled: !!enabled, threshold: thr, target: st.target });
    addLog('🤫 소음 감지 ' + (enabled ? '켜기' : '끄기') + ' · 기준 ' + thr, 'dim');
    EO.toast(enabled ? '🤫 소음 감지기를 켰어요 (기준 ' + thr + ')' : '🤫 소음 감지기를 껐어요');
  }

  /* ---------------- 스태프 무전 ---------------- */

  // 💬 대화 기록 저장/동기화
  function syncChat() {
    const items = EO.Chat.all(st.room).filter((e) => e.kind !== 'voice').slice(-30);
    if (items.length) bus.pub('s', { k: 'chat_sync', items: items });
  }

  function pushRadio(entry) {
    EO.Chat.add(st.room, Object.assign({ dir: 'in' }, entry));
    st.radioLog = EO.Chat.recent(st.room, 12);
    renderRadioLog();
    renderStaffCount();
  }

  function renderRadioLog() {
    const ul = EO.$('#radioLog');
    if (!ul) return;
    const list = EO.Chat.recent(st.room, 12);
    if (!list.length) {
      ul.innerHTML = '<li class="radio-empty">스태프 무전 대기 중</li>';
      return;
    }
    ul.innerHTML = list.map((r, i) => {
      const d = new Date(r.at || Date.now());
      const time = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      const body = r.kind === 'voice'
        ? '음성 무전 · ' + (Math.round((r.dur || 0) / 100) / 10) + '초'
        : (r.kind === 'call' ? '🚨 ' + esc(r.text || '전체 호출')
          : (r.kind === 'panic' ? '🛑 ' + esc(r.text || '비상 정지') : esc(r.text || '')));
      return '<li class="radio-item' + (r.dir === 'out' ? ' out' : '') + '" data-radio="' + i + '">' +
        '<span class="radio-play">' + (r.kind === 'voice' ? '▶' : (r.kind === 'call' ? '🚨' : (r.kind === 'panic' ? '🛑' : '💬'))) + '</span>' +
        '<span class="radio-t">' + body + '</span>' +
        '<span class="radio-from">' + esc(r.from || '') + '</span>' +
        '<time>' + time + '</time>' +
      '</li>';
    }).join('');
    EO.$$('#radioLog .radio-item').forEach((li) => {
      li.addEventListener('click', () => {
        const r = list[parseInt(li.dataset.radio, 10)];
        if (!r) return;
        if (r.kind === 'voice') {
          const data = EO.Chat.voice[r.id];
          if (data) EO.Sound.playRadio(data, r.mime);
          else EO.toast('음성은 다시 들을 수 없어요 · 새 무전을 기다려 주세요', { tone: 'warn' });
        } else if (r.kind === 'call') {
          EO.Alarm.fire(r.from || '전체');
        } else if (r.kind === 'panic') {
          EO.toast('🛑 비상 정지 기록 · ' + (r.from || ''), { ms: 3000 });
        } else {
          EO.toast(r.from + ' · ' + r.text, { ms: 5000 });
        }
      });
    });
  }

  function renderStaffCount() {
    const el = EO.$('#staffCount');
    if (!el) return;
    const now = Date.now();
    let n = 0;
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if ((d.role === 'staff' || d.role === 'comm') && now - d.at < 15000) n++;
    });
    el.textContent = n ? '스태프 ' + n + '명' : '스태프 없음';
  }

  // 🚨 단체 호출 — s 채널로 모든 기기(관제실·스태프·폰·TV)에 동시 알람
  function pageAll(from) {
    const who = from || '관제실';
    EO.Alarm.fire(who);
    bus.pub('s', { k: 'page_all', from: who });
    pushRadio({ id: 'p' + Date.now().toString(36), kind: 'call', text: '전체 호출', from: who, at: Date.now(), dir: 'out' });
    addLog('🚨 단체 호출 → 전 기기', 'warn', 'system');
  }

  function sendStaffCall() {
    const body = '관제실에서 호출합니다';
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, call: true, from: '관제실', role: 'control', target: 'staff', id: id });
    pushRadio({ id: id, kind: 'call', text: body, from: '관제실', at: Date.now(), dir: 'out' });
    addLog('🔔 스태프 호출 → 스태프 전체', 'warn', 'staff');
    EO.toast('🔔 스태프 전체에 호출을 보냈어요', { ms: 3600 });
    EO.haptic([40, 60, 40]);
  }

  function onRadio(msg) {
    if (!msg || !msg.k) return;
    if (msg.k === 'ptt_busy') { showPttBusy(msg.from || '스태프', !!msg.active); return; }
    if (msg.k === 'join_req') { onJoinReq(msg); return; }
    if (msg.k === 'pre_panic') { onPrePanic(msg); return; }
    if (msg.k === 'approval_req') { onApprovalReq(msg); return; }
    if (msg.k !== 'radio') return;
    if (msg.target === 'staff') return;   // 스태프끼리 오가는 무전은 관제실에서 조용히
    const from = msg.from || '스태프';
    if (msg.kind === 'voice' && msg.data) {
      pushRadio({ id: msg.id, kind: 'voice', mime: msg.mime, data: msg.data, dur: msg.dur, from: from, at: Date.now(), dir: 'in' });
      EO.Sound.play('chime');
      setTimeout(() => EO.Sound.playRadio(msg.data, msg.mime), 260);
      EO.toast('🔊 ' + from + ' 음성 무전', { ms: 3000 });
      addLog('음성 무전 · ' + from, 'good', 'staff');
      EO.haptic([30, 50, 30]);
    } else if (msg.kind === 'text' && msg.text) {
      pushRadio({ id: msg.id, kind: msg.call ? 'call' : 'text', text: msg.text, from: from, at: Date.now(), dir: 'in' });
      EO.Sound.play('chime');
      if (EO.Sound.armed) setTimeout(() => EO.Sound.speak('무전. ' + from + '. ' + msg.text, { rate: 1, pitch: 0.72 }), 650);
      EO.toast('📢 ' + from + ' · ' + msg.text, { ms: 6000 });
      addLog('무전 · ' + from + ' "' + msg.text.slice(0, 18) + '"', 'good', 'staff');
      EO.haptic([40, 60, 40]);
    }
  }

  function sendStaffText(text) {
    const body = String(text || '').trim();
    if (!body) { EO.toast('전할 말을 입력하세요'); const i = EO.$('#staffText'); if (i) i.focus(); return; }
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, from: '관제실', role: 'control', target: 'staff', id: id });
    pushRadio({ id: id, kind: 'text', text: body, from: '관제실', at: Date.now(), dir: 'out' });
    addLog('무전 → 스태프 · "' + body.slice(0, 18) + '"', 'system', 'staff');
    const inp = EO.$('#staffText');
    if (inp) inp.value = '';
    EO.haptic(12);
  }

  function onStaffTextSend() {
    sendStaffText(EO.$('#staffText') ? EO.$('#staffText').value : '');
  }

  function setTalkBtn(on) {
    const b = EO.$('#btnStaffTalk');
    if (!b) return;
    b.classList.toggle('rec', on);
    b.textContent = on ? '● 녹음 중 · 누르면 멈춤' : '🎙 스태프에게 말하기';
  }

  function onStaffTalk() {
    // 관제실도 무전 수신 소리가 무조건 나도록 제스처 안에서 잠금 해제
    EO.Sound.arm();
    if (EO.Radio.active) { EO.Radio.stop(); setTalkBtn(false); pubPtt(false); return; }
    if (!EO.Radio.supported()) {
      EO.toast('이 브라우저는 녹음을 지원하지 않아요 · 텍스트 무전을 써 주세요', { tone: 'warn', ms: 4000 });
      return;
    }
    EO.Radio.onDone = (rec) => {
      setTalkBtn(false);
      pubPtt(false);
      if (!rec || !rec.data) return;
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      bus.pub('stf', { k: 'radio', kind: 'voice', mime: rec.mime, dur: rec.dur, data: rec.data, from: '관제실', role: 'control', target: 'staff', id: id });
      pushRadio({ id: id, kind: 'voice', mime: rec.mime, data: rec.data, dur: rec.dur, from: '관제실', at: Date.now(), dir: 'out' });
      addLog('음성 무전 → 스태프 · ' + (Math.round(rec.dur / 100) / 10) + '초', 'system', 'staff');
    };
    EO.Radio.start().then((ok) => {
      if (!ok) { EO.toast('마이크를 열 수 없어요 · 텍스트 무전을 써 주세요', { tone: 'warn' }); return; }
      setTalkBtn(true);
      pubPtt(true);
      setTimeout(() => { if (EO.Radio.active) { EO.Radio.stop(); setTalkBtn(false); pubPtt(false); } }, 12300);
    }).catch(() => EO.toast('마이크 권한을 확인해 주세요', { tone: 'warn' }));
  }

  /* ---------------- 📺 TV 연결 ---------------- */

  function tvOnline() {
    const now = Date.now();
    return Object.keys(st.devices).some((cid) => st.devices[cid].role === 'tv' && now - st.devices[cid].at < 12000);
  }

  function showTvConnect() {
    const url = EO.link('tv', st.room);
    const on = tvOnline();
    const box = document.createElement('div');
    box.className = 'tvx';
    box.innerHTML =
      '<div class="tvx-status' + (on ? ' on' : '') + '"><i class="dot' + (on ? ' on' : '') + '"></i>' +
        'TV 모드 <b>' + (on ? '온라인' : '대기 중') + '</b><span class="tvx-room">' + st.room + '</span>' +
      '</div>' +
      '<div class="tvx-tabs" role="tablist">' +
        '<button class="tvx-tab active" data-tvx-tab="ops" role="tab" aria-selected="true">🖥 OPS (TV 내장 PC)</button>' +
        '<button class="tvx-tab" data-tvx-tab="hdmi" role="tab" aria-selected="false">🔌 HDMI (노트북·태블릿)</button>' +
      '</div>' +
      '<p class="tvx-note">웹페이지가 TV의 외부입력(HDMI/OPS)을 직접 바꿀 수는 없어요. 리모컨으로 입력만 맞춰 주세요.</p>' +
      '<ol class="tvx-steps" data-tvx-panel="ops">' +
        '<li>TV 리모컨 <b>입력(Input)</b> → <b>OPS / PC</b> 선택</li>' +
        '<li>TV에 붙은 내장 PC에서 브라우저를 열고 아래 <b>TV 링크</b> 접속 (QR 스캔도 가능)</li>' +
        '<li><b>🔊 사운드 켜기</b> 탭 → <b>F</b> 키로 전체화면</li>' +
      '</ol>' +
      '<ol class="tvx-steps" data-tvx-panel="hdmi" hidden>' +
        '<li>노트북·태블릿을 <b>HDMI 케이블</b>로 TV에 연결</li>' +
        '<li>TV 리모컨 <b>입력</b> → <b>HDMI 1 / 2 / 3</b> 선택</li>' +
        '<li>연결한 기기 브라우저에서 아래 <b>TV 링크</b> 접속 → <b>F</b> 키 전체화면</li>' +
      '</ol>' +
      '<div class="tvx-link">' +
        '<div class="tvx-qr" id="tvxQr"></div>' +
        '<div class="tvx-info">' +
          '<div class="tvx-url" id="tvxUrl">' + esc(url.replace(/^https?:\/\//, '')) + '</div>' +
          '<div class="tvx-btns">' +
            '<button class="btn btn-sm" id="tvxCopy">TV 링크 복사</button>' +
            '<button class="btn btn-sm btn-ghost" id="tvxOpen">새 창에서 TV 열기</button>' +
          '</div>' +
          '<p class="tvx-tip">같은 룸 코드(' + st.room + ')로 열려야 타이머·힌트가 동기화됩니다.</p>' +
        '</div>' +
      '</div>';

    const m = EO.modal('📺 TV 연결 · OPS / HDMI', box);
    const qr = EO.$('#tvxQr', m);
    if (qr) qr.appendChild(EO.qrNode(url, 190));
    EO.$$('.tvx-tab', m).forEach((tab) => {
      tab.addEventListener('click', () => {
        EO.$$('.tvx-tab', m).forEach((x) => {
          const isOn = x === tab;
          x.classList.toggle('active', isOn);
          x.setAttribute('aria-selected', isOn ? 'true' : 'false');
        });
        EO.$$('[data-tvx-panel]', m).forEach((p) => { p.hidden = p.dataset.tvxPanel !== tab.dataset.tvxTab; });
      });
    });
    EO.$('#tvxCopy', m).addEventListener('click', () => {
      EO.copy(url).then((ok) => EO.toast(ok ? 'TV 링크를 복사했어요' : '복사 실패 · 길게 눌러 복사해 주세요'));
    });
    EO.$('#tvxOpen', m).addEventListener('click', () => {
      window.open(url, '_blank', 'noopener');
    });
    addLog('TV 연결 안내 열람', 'dim');
  }

  /* ---------------- QR 모달 ---------------- */

  function openQr(mode) { return showQr(mode); }

  function showQr(onlyCam, clueOnly) {
    // 문자열을 넣으면 그 모드 하나만 QR로 띄운다 (예: openQr('drawer'))
    const single = typeof onlyCam === 'string' && onlyCam ? onlyCam : '';
    const singleLabel = { drawer: '📵 서랍 폰 · 무음 문자', staff: '📢 스태프 · 무전', comm: '💬 스태프 연락 전용', tv: 'TV · 노트북/디스플레이' };
    const rooms = single
      ? [{ mode: single, label: singleLabel[single] || single }]
      : onlyCam
      ? [{ mode: 'cam' + onlyCam, label: 'CAM ' + onlyCam + ' (폰)' }]
      : [
          { mode: 'cam1', label: 'CAM 1 · 1번 폰' },
          { mode: 'cam2', label: 'CAM 2 · 2번 폰' },
          { mode: 'cam3', label: 'CAM 3 · 3번 폰' },
          { mode: 'cam4', label: 'CAM 4 · 4번 폰' },
          { mode: 'cam5', label: 'CAM 5 · 5번 폰' },
          { mode: 'tv', label: 'TV · 노트북/디스플레이' },
          { mode: 'staff', label: '📢 스태프 · 무전' },
          { mode: 'comm', label: '💬 스태프 연락 전용' },
          { mode: 'drawer', label: '📵 서랍 폰' },
          { mode: 'control', label: '관제실 · 아이패드' }
        ];
    const clueItems = [{ mode: 'clue1', label: '📜 단서 1' }, { mode: 'clue2', label: '📜 단서 2' }, { mode: 'clue3', label: '📜 단서 3' }];
    const items = clueOnly ? clueItems : (single || onlyCam ? rooms : rooms.concat(clueItems));

    const wrap = document.createElement('div');
    wrap.className = 'qr-grid';
    items.forEach((it) => {
      const url = it.mode.indexOf('clue') === 0 ? EO.linkClue(st.room, it.mode.slice(4)) : EO.link(it.mode, st.room);
      const cell = document.createElement('div');
      cell.className = 'qr-cell';
      const t = document.createElement('div');
      t.className = 'qr-label';
      t.textContent = it.label;
      cell.appendChild(t);
      cell.appendChild(EO.qrNode(url, 200));
      const u = document.createElement('div');
      u.className = 'qr-url';
      u.textContent = url.replace(/^https?:\/\//, '');
      cell.appendChild(u);
      const b = document.createElement('button');
      b.className = 'btn btn-sm';
      b.textContent = '링크 복사';
      b.addEventListener('click', () => {
        EO.copy(url).then((ok) => EO.toast(ok ? '링크를 복사했어요' : '복사 실패 · 길게 눌러 복사해 주세요'));
      });
      cell.appendChild(b);
      wrap.appendChild(cell);
    });

    const m = EO.modal(clueOnly ? '룸 ' + st.room + ' · 단서 QR'
      : (single ? '룸 ' + st.room + ' · ' + (singleLabel[single] || single) + ' 연결'
        : '룸 ' + st.room + ' · 기기 접속'), wrap);
    const hint = document.createElement('p');
    hint.className = 'qr-foot';
    hint.textContent = clueOnly
      ? '단서 문서를 인쇄해 방에 붙이고, 플레이어가 QR을 찍으면 그 자리에서 단서를 열람합니다.'
      : (single === 'drawer'
        ? '서랍에 넣을 폰에서 이 QR을 찍으면 암전 대기 화면이 열립니다. 이 폰에만 무음 문자가 도착합니다.'
        : '같은 와이파이에서 QR을 스캔하면 바로 그 모드로 열립니다.');
    EO.$('.eo-modal-body', m).appendChild(hint);
  }

  /* ---------------- 정리 ---------------- */

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    clearInterval(roomTimer);
    if (global.EO.Track) { try { EO.Track.stop(); } catch (e) { /* 무시 */ } }
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('pointerdown', retryAllVideos, true);
    if (EO.Radio && EO.Radio.active) EO.Radio.stop();
    Object.keys(st.cams).forEach((n) => {
      const c = st.cams[n];
      if (c && c.pc) { try { c.pc.close(); } catch (e) { /* 무시 */ } }
    });
    st.cams = {};
    st.mounted = false;
  }

  global.EO = global.EO || {};
  global.EO.Control = { mount, unmount, state: st };
})(window);
