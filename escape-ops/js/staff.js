/* ESCAPE OPS — 📢 스태프 무전 & 대기 상황판 */
(function (global) {
  'use strict';

  const AREA_NAMES = ['칠판', '사물함 12', '교탁 / 책장', '귀신의 관', '폐교 구역', '최종 도어락'];
  const QUICK = ['다음 팀 입장 준비', '방 정리 완료', '잠깐 대기요', '힌트/도움 필요'];
  // 🚶 복도·대기줄 질서유지 퀵 버튼
  const ORDER = [
    { key: 'quiet', icon: '🤫', label: '복도 정숙 부탁해요' },
    { key: 'lineup', icon: '🚶', label: '다음 팀 줄 세우는 중' },
    { key: 'bags', icon: '🎒', label: '짐/폰 보관 안내 완료' },
    { key: 'check', icon: '🚨', label: '현장 확인 필요!' }
  ];
  // ⚠️ 예비 패닉 보고 — 실제 패닉이 아니라 관제실에만 전달
  const PRE_PANIC = [
    { key: 'site', icon: '🌐', label: '사이트·연결 이상' },
    { key: 'tv', icon: '📺', label: 'TV·소리 안 나옴' },
    { key: 'player', icon: '😰', label: '참가자 중단·과호흡' },
    { key: 'gear', icon: '🔧', label: '소품·장치 고장' }
  ];
  // 🔐 총괄 허락이 필요한 실행
  const GATED = [
    { key: 'RESET_TIMER', icon: '⏱', label: '타이머 10:00 리셋' },
    { key: 'RESET_CLUES', icon: '📍', label: '단서 현황 초기화' },
    { key: 'NEXT_TEAM_ENTER', icon: '▶', label: '다음 팀 입장 · 오프닝' }
  ];
  const NICKS = ['복도 질서', '입구 안내', '소품/리셋', '내부 대기'];
  const NICKS_ICON = { '복도 질서': '🚶', '입구 안내': '🧭', '소품/리셋': '🧰', '내부 대기': '⏳' };
  const CHECK = ['자물쇠 0000 초기화', '소품 제자리', '스피커 볼륨 확인', '타이머 리셋'];

  const st = {
    room: '',
    timer: null,
    step: 1,
    done: [false, false, false, false, false, false],
    waitCount: 0,
    waitTeams: 0,
    nick: '',
    radioLog: [],
    armed: false,
    devices: {},
    lastControl: 0,
    online: 1,
    approvals: {},
    // 🚪 입장 승인 게이트 + ROOM_STATE 동기화
    staffId: '',
    approved: false,
    joinSent: 0,
    syncAt: 0,
    roomState: null,
    // 📹 현장 캠 모니터
    cams: {},
    camFold: false,
    camFocus: 0,
    camNv: 'off',
    snapReqAt: 0,
    snapFrames: 0,
    // ❌ 오답 카운터 (숨은 스태프) + 🗣️ 참가자 이름
    wrong: 0,
    wrongSound: 'door_knock_real',
    wrongTarget: 'all',
    names: []
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let uiTimer = 0;
  let recog = null;
  let holdTimer = 0;
  let joinTimer = 0;
  let beatTimer = 0;
  let camReqTimer = 0;
  let checks = [false, false, false, false];

  // 📹 캠 스냅샷 — 캠 폰이 보내는 1.2초 간격 JPEG(320×180)를 그대로 보여 준다
  const CAM_IDS = [1, 2, 3, 4, 5];
  const SNAP_FRESH = 6000;    // 이 시간 안에 프레임이 오면 '수신 중'
  const SNAP_OFFLINE = 30000; // 이 시간 넘게 조용하면 '오프라인'
  const SNAP_REQ_EVERY = 12000;

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room;
    st.timer = new EO.TimerSync();
    st.step = 1;
    st.done = [false, false, false, false, false, false];
    st.waitCount = 0;
    st.waitTeams = 0;
    st.radioLog = [];
    st.devices = {};
    st.approvals = {};
    st.cams = {};
    st.camFold = false;
    st.camFocus = 0;
    st.snapReqAt = 0;
    st.snapFrames = 0;
    st.nick = EO.store.get('staffNick', '') || '';
    st.staffId = deviceId();
    st.approved = false;
    st.joinSent = 0;
    st.syncAt = 0;
    checks = loadChecks();
    st.clues = loadClues();
    root.innerHTML = template();
    document.body.classList.add('staff-body');
    wire();
    startBus();
    renderAll();
    renderOpsLog();
    tick();
    uiTimer = setInterval(renderLive, 1000);
    EO.Wake.auto();
    // 🚪 아직 승인되지 않은 기기는 본문을 숨기고 입장 승인 게이트를 띄운다
    if (isLocalApproved()) enterStaff(false);
    else openEntryGate();
    // 앱 전환·되돌아오기(visibilitychange / pageshow)에도 승인이 풀리지 않게 다시 확인한다
    document.addEventListener('visibilitychange', onShowChange);
    global.addEventListener('pageshow', onShowPage);
  }

  function onShowChange() {
    if (document.visibilityState === 'hidden') return;
    recheckEntry();
  }

  function onShowPage() { recheckEntry(); }

  // 이미 승인된 기기면 게이트를 다시 띄우지 않고 조용히 동기화만 한다
  function recheckEntry() {
    if (st.approved) {
      if (bus && bus.connected) requestSync();
      return;
    }
    if (isLocalApproved()) { enterStaff(false); return; }
    openEntryGate();
  }

  function template() {
    return '' +
    '<div class="staff">' +
      '<header class="staff-top">' +
        '<div class="brand"><b>ESCAPE</b><i>OPS</i><em>스태프 무전</em></div>' +
        '<button type="button" class="online-badge" id="staffOnlineBadge" aria-label="현재 접속 인원" title="접속 기기 보기">' +
          '<span class="ob-ico" aria-hidden="true">👥</span>' +
          '<b id="staffOnlinePeople">1</b><span class="ob-t">명 접속 중</span>' +
        '</button>' +
        '<span class="staff-room" id="staffRoom">' + st.room + '</span>' +
        '<div class="nick-wrap">' +
          '<input id="nickInput" class="staff-nick" placeholder="닉네임 (예: 복도)" maxlength="10" autocomplete="off" aria-label="스태프 닉네임">' +
          '<button class="btn btn-xs btn-ghost nick-change" id="btnNickChange" title="닉네임 다시 고르기" aria-label="닉네임 변경">변경</button>' +
        '</div>' +
        '<button class="btn btn-sm btn-ghost" id="btnQrShare">📱 QR 공유</button>' +
        '<button class="btn btn-sm btn-ghost" id="btnListen">🔊 무전 듣기 켜기</button>' +
        '<span class="staff-link" id="staffLink"><i class="dot"></i>연결 중</span>' +
        '<div class="who-list" id="staffWhoList" aria-label="접속자 목록"></div>' +
      '</header>' +

      '<div class="ptt-banner" id="pttBusy" hidden role="status" aria-live="polite">' +
        '<span class="ptt-dot"></span><b id="pttBusyName">스태프</b><span>님이 무전 말하는 중…</span>' +
      '</div>' +

      '<main class="staff-main" id="staff-main-content">' +
        '<section class="panel staff-card staff-cam-panel" id="staffCamPanel">' +
          '<div class="panel-h">' +
            '<span>📹 현장 캠 모니터</span>' +
            '<small id="staffCamState">신호 대기</small>' +
            '<span class="scam-tools">' +
              '<button type="button" class="btn btn-xs btn-ghost" id="btnStaffCamNv" data-nv="off" aria-pressed="false" title="어두운 방 — 야간투시">🌙 야간투시</button>' +
              '<button type="button" class="btn btn-xs btn-ghost" id="btnStaffCamReq">📡 화면 요청</button>' +
              '<button type="button" class="btn btn-xs btn-ghost" id="btnStaffCamFold" aria-expanded="true" aria-controls="staffCamGrid">접기</button>' +
            '</span>' +
          '</div>' +
          '<div class="staff-cam-grid" id="staffCamGrid" data-focus="0">' +
            CAM_IDS.map(camTileHTML).join('') +
          '</div>' +
          '<p class="scam-tip" id="staffCamTip">캠 폰이 켜져 있으면 1~2초마다 화면이 갱신돼요 · 타일을 탭하면 크게 볼 수 있어요</p>' +
        '</section>' +

        '<section class="panel staff-card">' +
          '<div class="panel-h"><span>실시간 상황판</span><small id="staffOnline">기기 1</small></div>' +
          '<div class="sv-time" id="svTime">10:00</div>' +
          '<div class="sv-sub" id="svSub">남은 시간</div>' +
          '<div class="sv-area" id="svArea">1 · 칠판</div>' +
          '<div class="sv-dots" id="svDots"></div>' +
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
          '</div>' +
        '</section>' +

        '<section class="panel staff-card clue-panel">' +
          '<div class="panel-h"><span>📍 단서 발견 현황</span><small id="clueCount">0 / 6</small></div>' +
          '<ul class="clue-list" id="clueList"></ul>' +
          '<p class="clue-note">관제실에서 발견 현황을 관리합니다</p>' +
        '</section>' +

        '<section class="panel staff-card staff-check">' +
          '<div class="panel-h"><span>다음 팀 준비 점검</span><small id="checkCount">0 / 4</small></div>' +
          '<div class="check-list" id="checkList">' +
            CHECK.map((c, i) => '<label class="ck check-item"><input type="checkbox" data-check="' + i + '"><span>' + c + '</span></label>').join('') +
          '</div>' +
          '<button class="btn btn-sm btn-blood" id="btnTeamReady">✅ 다음 팀 준비 완료 (초기화)</button>' +
        '</section>' +

        '<section class="panel staff-card staff-wrong">' +
          '<div class="panel-h"><span>❌ 오답 카운터 (숨은 스태프)</span><small id="wrongState">0/3</small></div>' +
          '<button class="btn btn-blood wrong-plus" id="btnWrongPlus">+1 오답</button>' +
          '<div class="wrong-row">' +
            '<b id="wrongCount">0</b>' +
            '<span id="wrongHint">3회부터 소리 트랩 자동 발동</span>' +
            '<button class="btn btn-sm btn-ghost" id="btnWrongReset">초기화</button>' +
          '</div>' +
          '<div class="wrong-sel">' +
            '<select class="sel-mini" id="wrongSound" aria-label="오답 트랩 소리">' +
              '<option value="door_knock_real">🚪 문 두드리는 소리</option>' +
              '<option value="knife_slash">🔪 칼로 베는 소리</option>' +
              '<option value="slam">🚪 철문 쾅</option>' +
              '<option value="ghost_scream">👻 비명</option>' +
            '</select>' +
            '<select class="sel-mini" id="wrongTarget" aria-label="오답 트랩 스피커">' +
              '<option value="all">전체 스피커</option>' +
              '<option value="tv">TV</option>' +
              '<option value="cam1">CAM 1</option>' +
              '<option value="cam2">CAM 2</option>' +
              '<option value="cam3">CAM 3</option>' +
            '</select>' +
          '</div>' +
          '<div class="tool-sec">' +
            '<div class="tool-k"><span>🗣️ 참가자 실제 이름 (관제실 귓속말)</span><small id="staffNamesState">0/2</small></div>' +
            '<div class="saw-row">' +
              '<input id="staffName1" class="staff-input" placeholder="이름 1" maxlength="12">' +
              '<input id="staffName2" class="staff-input" placeholder="이름 2" maxlength="12">' +
              '<button class="btn btn-sm btn-blood" id="btnStaffNames">저장</button>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="panel staff-card staff-radio">' +
          '<div class="panel-h"><span>무전기</span><small id="radioState">대기</small></div>' +
          '<button class="ptt" id="btnPtt"><span>🎙</span> 누르고 말하기 (무전기)</button>' +
          '<p class="ptt-tip" id="pttTip">꾹 누르는 동안 녹음 · 최대 12초 · 같은 방 관제실·스태프에게 전송</p>' +
          '<div class="staff-row">' +
            '<button class="btn btn-sm btn-spk" id="btnSpeaker">🎧 스피커</button>' +
            '<button class="btn btn-sm btn-blood page-all-btn" id="btnPageAll">🚨 단체 호출!</button>' +
          '</div>' +
          '<div class="staff-quick" id="staffQuick">' +
            QUICK.map((q) => '<button class="staff-q" data-quick="' + q + '">' + q + '</button>').join('') +
          '</div>' +
          '<div class="staff-quick order-quick" id="staffOrder">' +
            ORDER.map((o) => '<button class="staff-q order-q" data-order="' + o.key + '">' + o.icon + ' ' + o.label + '</button>').join('') +
          '</div>' +
          '<div class="staff-row">' +
            '<input id="radioText" class="staff-input" placeholder="직접 메시지 무전" maxlength="80">' +
            '<button class="btn btn-sm btn-blood" id="btnRadioSend">전송</button>' +
          '</div>' +
          '<ul class="radio-log" id="radioLog"><li class="radio-empty">무전 기록이 여기에 쌓여요</li></ul>' +
        '</section>' +
        '<section class="panel staff-card staff-opslog">' +
          '<div class="panel-h"><span>🗂 통합 운영 로그</span><small id="staffOpsCount">0</small></div>' +
          '<ul class="ops-log-list" id="staffOpsLog" aria-label="통합 운영 로그"></ul>' +
        '</section>' +
        '<section class="panel staff-card staff-prep">' +
          '<div class="panel-h"><span>⚠️ 현장·웹사이트 이상 시 (관제실 보고)</span><small>실제 패닉 아님</small></div>' +
          '<div class="prepanic-grid" id="prePanicGrid">' +
            PRE_PANIC.map((p) => '<button class="prepanic-btn" data-prepanic="' + p.key + '">' +
              '<b>' + p.icon + '</b><span>' + p.label + '</span></button>').join('') +
          '</div>' +
          '<p class="prepanic-note" id="prePanicNote">관제실(총괄)에만 예비 경고가 전달됩니다 · 방 안 폰·TV 스피커로는 나가지 않아요.</p>' +
        '</section>' +

        '<section class="panel staff-card staff-approve">' +
          '<div class="panel-h"><span>🔐 총괄 허락이 필요한 실행</span><small id="approveState">대기 없음</small></div>' +
          '<div class="approve-grid" id="approveList">' +
            GATED.map((g) => '<button class="approve-btn" data-approve="' + g.key + '">' +
              '<b>' + g.icon + '</b><span>' + g.label + ' 요청</span></button>').join('') +
          '</div>' +
          '<div class="apr-pending" id="staffPending"></div>' +
          '<p class="approve-tip">🚨 단체 호출도 총괄 허락을 받은 뒤 실행됩니다.</p>' +
        '</section>' +
      '</main>' +
    '</div>';
  }

  function camTileHTML(n) {
    return '<figure class="staff-cam-tile" data-cam="' + n + '" tabindex="0" role="button" aria-pressed="false" aria-label="CAM ' + n + ' 크게 보기">' +
      '<img class="scam-shot" id="staffSnap' + n + '" alt="CAM ' + n + ' 현장 화면" hidden>' +
      '<div class="scam-off" id="staffCamOff' + n + '"><b>CAM ' + n + '</b><span>신호 대기</span></div>' +
      '<figcaption class="scam-cap">' +
        '<b>CAM ' + n + '</b>' +
        '<time id="staffCamTime' + n + '"></time>' +
        '<span class="scam-badge off" id="staffCamBadge' + n + '">오프라인</span>' +
      '</figcaption>' +
    '</figure>';
  }

  function wire() {
    const $ = EO.$;
    const nick = $('#nickInput');
    nick.value = st.nick;
    nick.addEventListener('input', () => {
      st.nick = nick.value.trim().slice(0, 10);
      EO.store.set('staffNick', st.nick);
      global.__EO_STAFF_NICK = st.nick;
      if (bus) { bus.payload = { label: st.nick || '스태프' }; bus.announce(); }
      renderOnline();
    });

    // 🕵️ 닉네임 다시 고르기
    $('#btnNickChange').addEventListener('click', () => openNickGate(true));

    // 🎧 스피커 연결 확인 (눈에 띄는 버튼)
    $('#btnSpeaker').addEventListener('click', () => {
      armStaff('auto');
      EO.Sound.testSpeaker('스태프 스피커 확인');
    });

    // 📱 QR 공유 — 관제실을 거치지 않고 폰/TV/스태프 접속 QR을 바로 띄운다
    // 👥 접속 인원 배지 — 누르면 지금 접속 중인 기기 목록을 토스트로 보여준다
    $('#staffOnlineBadge').addEventListener('click', () => {
      const list = onlineList();
      EO.toast('👥 접속 중 ' + list.length + '기기 · ' + list.map(devLabel).join(' · '), { ms: 4000 });
    });

    $('#btnQrShare').addEventListener('click', () => {
      EO.shareQr(st.room);
      global.__EO_STAFF_QR = Date.now();
    });

    // 📹 현장 캠 모니터 — 화면 요청 / 접기 / 타일 크게 보기
    $('#btnStaffCamReq').addEventListener('click', () => {
      const ok = requestCams();
      EO.toast(ok ? '📡 캠에 화면을 요청했어요 · 1~2초 뒤 갱신됩니다' : '아직 실시간 연결이 아니에요 · 잠시 뒤 다시 시도해 주세요',
        { ms: 2600 });
    });
    $('#btnStaffCamFold').addEventListener('click', toggleCamFold);
    $('#btnStaffCamNv').addEventListener('click', cycleCamNv);
    EO.$$('#staffCamGrid .staff-cam-tile').forEach((t) => {
      t.addEventListener('click', () => focusCam(parseInt(t.dataset.cam, 10)));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusCam(parseInt(t.dataset.cam, 10)); }
      });
    });
    renderCamBadges();

    // ✅ 다음 팀 준비 점검 체크리스트
    EO.$$('[data-check]').forEach((cb) => {
      cb.checked = !!checks[cb.dataset.check];
      cb.addEventListener('change', () => {
        checks[cb.dataset.check] = cb.checked;
        saveChecks();
        renderChecks();
        // ROOM_STATE 에도 체크리스트를 반영 (새로고침·다른 기기 복구용)
        if (bus) bus.pub('s', { k: 'room_patch', from: 'staff', patch: { checklist: checks.slice() } });
      });
    });
    $('#btnTeamReady').addEventListener('click', teamReady);
    renderChecks();


    EO.$$('[data-wait]').forEach((b) => {
      b.addEventListener('click', () => bumpWait(b.dataset.wait, parseInt(b.dataset.delta, 10)));
    });

    // 🚨 단체 호출 — 총괄(관제실) 허락 후 전 기기에 동시 알람
    $('#btnPageAll').addEventListener('click', () => {
      armStaff('auto');
      requestApproval('GROUP_ALERT', '단체 호출');
    });

    // 🚶 복도·대기줄 질서유지 퀵 버튼
    EO.$$('#staffOrder [data-order]').forEach((b) => {
      b.addEventListener('click', () => {
        const o = ORDER.find((x) => x.key === b.dataset.order);
        if (!o) return;
        sendText(o.label);
        EO.toast(o.icon + ' ' + o.label + ' · 무전 전송', { ms: 2600 });
      });
    });

    // ⚠️ 예비 패닉 보고 — 실제 패닉 없이 관제실에만 알림
    EO.$$('#prePanicGrid [data-prepanic]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = PRE_PANIC.find((x) => x.key === b.dataset.prepanic);
        if (p) sendPrePanic(p);
      });
    });

    // 🔐 총괄 허락 요청
    EO.$$('#approveList [data-approve]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = GATED.find((x) => x.key === b.dataset.approve);
        if (g) requestApproval(g.key, g.label);
      });
    });

    EO.$$('#staffQuick .staff-q').forEach((b) => {
      b.addEventListener('click', () => sendText(b.dataset.quick));
    });
    $('#btnRadioSend').addEventListener('click', () => {
      const inp = $('#radioText');
      const text = (inp.value || '').trim();
      if (!text) { EO.toast('보낼 메시지를 입력하세요'); inp.focus(); return; }
      sendText(text);
      inp.value = '';
    });
    $('#radioText').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); $('#btnRadioSend').click(); }
    });

    // ❌ 오답 카운터 (숨은 스태프) — 3회 이상이면 자동으로 소리 트랩
    const wp = $('#btnWrongPlus');
    if (wp) wp.addEventListener('click', () => bumpWrong());
    const wr = $('#btnWrongReset');
    if (wr) wr.addEventListener('click', () => resetWrong(true));
    const ws = $('#wrongSound');
    if (ws) ws.addEventListener('change', () => { st.wrongSound = ws.value; saveWrong(); });
    const wt = $('#wrongTarget');
    if (wt) wt.addEventListener('change', () => { st.wrongTarget = wt.value; saveWrong(); });
    const n1 = $('#staffName1');
    const n2 = $('#staffName2');
    if (n1) n1.addEventListener('input', onNamesInput);
    if (n2) n2.addEventListener('input', onNamesInput);
    const nb = $('#btnStaffNames');
    if (nb) nb.addEventListener('click', saveNames);
    loadWrong();
    renderWrong();

    $('#btnListen').addEventListener('click', () => {
      armStaff('listen');
    });

    // 스태프 화면의 어떤 버튼을 처음 탭해도 오디오 잠금을 먼저 해제한다.
    // ("🔊 무전 듣기"를 누르기 전에 다른 버튼을 누르면 iOS가 무전 재생을 막는 문제)
    document.addEventListener('pointerdown', onAnyPointer, true);
    document.addEventListener('keydown', onAnyKey, true);

    const ptt = $('#btnPtt');
    ptt.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      startTalk();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
      ptt.addEventListener(ev, () => stopTalk());
    });
    window.addEventListener('pointerup', () => stopTalk());
    ptt.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); startTalk(); }
    });
    ptt.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stopTalk(); }
    });
  }

  /* ---------------- 오디오 잠금 해제 ---------------- */

  function onAnyPointer() { armStaff('auto'); }

  function onAnyKey(e) {
    if (e && (e.key === ' ' || e.key === 'Enter')) armStaff('auto');
  }

  function armStaff(from) {
    if (!EO.Sound || !EO.Sound.arm) return;
    EO.Sound.arm().then((ok) => {
      if (!ok) return;
      st.armed = true;
      const b = EO.$('#btnListen');
      if (b) {
        b.classList.add('on');
        b.textContent = '🔊 무전 듣는 중';
      }
      if (from === 'listen') EO.toast('무전 소리 준비 완료');
      else global.__EO_STAFF_AUTO_ARM = Date.now();
    });
  }

  /* ---------------- 🚪 입장 승인 게이트 (JOIN_REQ / JOIN_RES) ---------------- */

  function deviceId() {
    let id = '';
    try { id = localStorage.getItem('eo.staffId') || ''; } catch (e) { id = ''; }
    if (!id) { try { id = sessionStorage.getItem('eo.staffId') || ''; } catch (e) { id = ''; } }
    if (!id) id = cookieGet(COOKIE_ID);
    if (!id) id = 'stf-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    // 한 곳이라도 지워져도 살아남도록 세 곳에 함께 남긴다
    try { localStorage.setItem('eo.staffId', id); } catch (e) { /* 무시 */ }
    try { sessionStorage.setItem('eo.staffId', id); } catch (e) { /* 무시 */ }
    cookieSet(COOKIE_ID, id);
    return id;
  }

  function approvedKey() { return 'eo_join_ok_' + st.room; }

  /* 아이폰 인앱 브라우저·앱 전환에서도 살아남는 쿠키 (30일) */
  const COOKIE_ID = 'eo_staffId';
  const COOKIE_MAX = 2592000;   // 30일

  function cookieGet(name) {
    try {
      const all = String(document.cookie || '').split(';');
      for (let i = 0; i < all.length; i++) {
        const s = all[i];
        const eq = s.indexOf('=');
        if (eq < 0) continue;
        if (s.slice(0, eq).trim() !== name) continue;
        return decodeURIComponent(s.slice(eq + 1).trim());
      }
    } catch (e) { /* 무시 */ }
    return '';
  }

  function cookieSet(name, val) {
    try {
      document.cookie = name + '=' + encodeURIComponent(String(val || '')) +
        '; path=/; SameSite=Lax; max-age=' + COOKIE_MAX;
    } catch (e) { /* 무시 */ }
  }

  function cookieDel(name) {
    try { document.cookie = name + '=; path=/; SameSite=Lax; max-age=0'; } catch (e) { /* 무시 */ }
  }

  // 이 기기가 이미 승인되었는지 (세션 · 로컬 · 쿠키 · ROOM_STATE) — 해제된 기기는 제외
  function isLocalApproved() {
    let revoked = false;
    const s = (EO.OpsLog ? EO.OpsLog.read(st.room) : null);
    if (s && Array.isArray(s.revokedIds) && s.revokedIds.indexOf(st.staffId) >= 0) {
      // 관제실에서 승인을 해제한 기기 — 저장된 표시가 남아 있어도 들여보내지 않는다
      clearApprovalMarks();
      revoked = true;
    }
    if (!revoked) {
      try {
        if (sessionStorage.getItem(approvedKey()) === st.staffId) return true;
        if (localStorage.getItem(approvedKey()) === st.staffId) return true;
      } catch (e) { /* 무시 */ }
      if (cookieGet(approvedKey()) === st.staffId) return true;
      return !!(s && Array.isArray(s.approvedIds) && s.approvedIds.indexOf(st.staffId) >= 0);
    }
    return false;
  }

  function clearApprovalMarks() {
    try { sessionStorage.removeItem(approvedKey()); } catch (e) { /* 무시 */ }
    try { localStorage.removeItem(approvedKey()); } catch (e) { /* 무시 */ }
    cookieDel(approvedKey());
  }

  function saveApprovalMarks() {
    try { sessionStorage.setItem(approvedKey(), st.staffId); } catch (e) { /* 무시 */ }
    try { localStorage.setItem(approvedKey(), st.staffId); } catch (e) { /* 무시 */ }
    cookieSet(approvedKey(), st.staffId);
  }

  function openEntryGate() {
    // 이미 승인된 기기면 어떤 경우에도 게이트를 다시 띄우지 않는다
    if (st.approved) return;
    if (EO.$('#entry-gate-modal')) return;
    const gate = document.createElement('div');
    gate.className = 'entry-gate';
    gate.id = 'entry-gate-modal';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'entryGateTitle');
    gate.innerHTML =
      '<div class="entry-gate-card">' +
        '<div class="lock-brand"><b>ESCAPE</b><i>OPS</i><em>스태프</em></div>' +
        '<h3 id="entryGateTitle">🚪 스태프 입장 승인</h3>' +
        '<p class="entry-room">ROOM ' + esc(st.room) + ' · 기기 ' + esc(st.staffId) + '</p>' +
        '<div class="entry-step" id="entryGateStepA">' +
          '<p class="entry-sub">관제실(총괄)이 <b>수락</b>하면 스태프 화면이 열립니다. 닉네임을 골라 주세요.</p>' +
          '<div class="nick-chips" id="entryGateChips">' +
            NICKS.map((n) => '<button type="button" class="nick-chip" data-nick="' + n + '">' +
              (NICKS_ICON[n] || '🕵️') + ' ' + n + '</button>').join('') +
            '</div>' +
          '<div class="nick-row">' +
            '<input id="entryGateNick" class="staff-input" placeholder="직접 입력 (예: 복도)" maxlength="10" autocomplete="off" value="' + esc(st.nick || '') + '">' +
          '</div>' +
          '<button type="button" class="btn btn-blood entry-go" id="entryGateGo">입장 요청 보내기</button>' +
          '<p class="nick-err" id="entryGateMsg"></p>' +
        '</div>' +
        '<div class="entry-step" id="entryGateStepB" hidden>' +
          '<p class="entry-wait">⏳ 입장 승인 대기 중...</p>' +
          '<p class="entry-who" id="entryGateWho"></p>' +
          '<p class="entry-sub">관제실 우측 상단의 <b>🚪 스태프 입장 요청</b> 카드를 총괄이 수락하면 자동으로 열립니다.</p>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="entryGateRetry">요청 다시 보내기</button>' +
        '</div>' +
        '<div class="entry-step" id="entryGateStepC" hidden>' +
          '<p class="entry-deny">🚫 입장이 거절되었습니다</p>' +
          '<p class="entry-sub">닉네임을 바꾼 뒤 총괄에게 다시 요청할 수 있어요.</p>' +
          '<button type="button" class="btn btn-blood btn-sm" id="entryGateAgain">다시 요청</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(gate);
    document.body.classList.add('staff-gated');
    const main = EO.$('#staff-main-content');
    if (main) main.hidden = true;

    const inp = EO.$('#entryGateNick');
    const msg = EO.$('#entryGateMsg');
    EO.$$('#entryGateChips .nick-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        EO.$$('#entryGateChips .nick-chip').forEach((c) => c.classList.toggle('on', c === chip));
        inp.value = chip.dataset.nick;
        if (msg) { msg.textContent = ''; msg.className = 'nick-err'; }
      });
    });
    if (st.nick) {
      EO.$$('#entryGateChips .nick-chip').forEach((c) => c.classList.toggle('on', c.dataset.nick === st.nick));
    }
    inp.addEventListener('input', () => {
      EO.$$('#entryGateChips .nick-chip').forEach((c) => c.classList.toggle('on', c.dataset.nick === inp.value.trim()));
      if (msg) { msg.textContent = ''; msg.className = 'nick-err'; }
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendJoinReq(); } });
    EO.$('#entryGateGo').addEventListener('click', sendJoinReq);
    EO.$('#entryGateRetry').addEventListener('click', sendJoinReq);
    EO.$('#entryGateAgain').addEventListener('click', () => {
      showJoinStep('A');
      const i = EO.$('#entryGateNick');
      if (i) { try { i.focus(); } catch (e) { /* 무시 */ } }
    });

    showJoinStep('A');
    global.__EO_ENTRY_GATE = true;
    setTimeout(() => { try { inp.focus(); } catch (e) { /* 무시 */ } }, 180);
  }

  function showJoinStep(step) {
    const map = { A: 'entryGateStepA', B: 'entryGateStepB', C: 'entryGateStepC' };
    Object.keys(map).forEach((k) => {
      const el = EO.$('#' + map[k]);
      if (el) el.hidden = k !== step;
    });
    const gate = EO.$('#entry-gate-modal');
    if (gate) gate.dataset.step = step;
    global.__EO_JOIN_STEP = step;
  }

  function closeEntryGate() {
    const gate = EO.$('#entry-gate-modal');
    if (gate && gate.parentNode) gate.parentNode.removeChild(gate);
    document.body.classList.remove('staff-gated');
    if (joinTimer) { clearInterval(joinTimer); joinTimer = 0; }
    global.__EO_ENTRY_GATE = false;
  }

  function sendJoinReq() {
    const inp = EO.$('#entryGateNick');
    const nick = String((inp ? inp.value : '') || st.nick || '').trim().slice(0, 10);
    const msg = EO.$('#entryGateMsg');
    if (!nick) {
      if (msg) { msg.textContent = '닉네임을 골라 주세요 (1~10자)'; msg.className = 'nick-err bad'; }
      return false;
    }
    applyNick(nick, true);
    if (bus) bus.pub('stf', {
      k: 'join_req',
      staffId: st.staffId,
      clientId: bus.clientId,
      nick: nick,
      time: Date.now()
    });
    st.joinSent = Date.now();
    showJoinStep('B');
    const who = EO.$('#entryGateWho');
    if (who) who.textContent = nick + ' · ' + st.staffId;
    global.__EO_JOIN_SENT = {
      staffId: st.staffId, nick: nick, at: st.joinSent,
      sent: !!(bus && bus.connected)
    };
    if (!joinTimer) {
      let tries = 0;
      joinTimer = setInterval(() => {
        if (st.approved || tries++ > 30) { clearInterval(joinTimer); joinTimer = 0; return; }
        if (bus && bus.connected) {
          bus.pub('stf', { k: 'join_req', staffId: st.staffId, clientId: bus.clientId, nick: st.nick || nick, time: Date.now() });
        }
      }, 4000);
    }
    return true;
  }

  function onJoinRes(msg) {
    if (!msg) return;
    if (msg.targetId && msg.targetId !== st.staffId) return;
    if (msg.approved) {
      enterStaff(!msg.silent);
      return;
    }
    if (msg.revoked) {
      // 🚫 관제실이 승인을 해제 — 저장된 승인 표시를 지우고 게이트를 다시 띄운다
      revokeLocal(false);
      return;
    }
    if (!st.approved) {
      showJoinStep('C');
      global.__EO_JOIN_DENIED = { staffId: st.staffId, at: Date.now() };
    }
  }

  // 승인 해제 — 기기에 남은 승인 흔적을 모두 지운다
  function revokeLocal(silent) {
    st.approved = false;
    clearApprovalMarks();
    if (EO.OpsLog && EO.OpsLog.revokeStaff) EO.OpsLog.revokeStaff(st.room, st.staffId);
    if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
    openEntryGate();
    if (!silent) EO.toast('🚫 입장 승인이 해제되었습니다 · 다시 요청해 주세요', { tone: 'warn', ms: 4200 });
    global.__EO_STAFF_REVOKED = { staffId: st.staffId, at: Date.now() };
  }

  function enterStaff(fromApproval) {
    st.approved = true;
    closeEntryGate();
    const main = EO.$('#staff-main-content');
    if (main) main.hidden = false;
    saveApprovalMarks();
    if (EO.OpsLog) {
      if (EO.OpsLog.approveStaff) EO.OpsLog.approveStaff(st.room, { staffId: st.staffId, nick: st.nick || '', at: Date.now() });
      else {
        const s = EO.OpsLog.read(st.room);
        if (s.approvedIds.indexOf(st.staffId) < 0) EO.OpsLog.patch(st.room, { approvedIds: [st.staffId] });
      }
    }
    renderAll();
    renderOpsLog();
    requestSync();
    startHeartbeat();
    // 📹 승인 직후 바로 캠 화면을 요청해 둔다 (관제실이 꺼져 있어도 캠 폰이 직접 보낸다)
    startCamReq();
    requestCams();
    if (fromApproval) {
      EO.toast('✅ 입장 승인 · 스태프 화면을 열었어요', { ms: 3200 });
      EO.haptic([20, 40, 20]);
    }
    global.__EO_STAFF_ENTERED = { staffId: st.staffId, fromApproval: !!fromApproval, at: Date.now() };
  }

  function requestSync() {
    if (!bus) return false;
    if (!bus.connected) return false;
    bus.pub('s', { k: 'sync_req', from: bus.clientId, role: 'staff', staffId: st.staffId, nick: st.nick || '' });
    global.__EO_SYNC_SENT = (global.__EO_SYNC_SENT || 0) + 1;
    return true;
  }

  function startHeartbeat() {
    if (beatTimer) return;
    beatTimer = setInterval(() => {
      if (!st.approved) return;
      // 6초 동안 ROOM_STATE 를 못 받았으면 다시 요청
      if (Date.now() - (st.syncAt || 0) > 6000) requestSync();
    }, 6000);
  }

  // 관제실이 보내준 ROOM_STATE 복구 (새로고침·재접속 후에도 그대로)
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
    if (typeof state.waitPeople === 'number') st.waitCount = Math.max(0, state.waitPeople);
    if (typeof state.waitTeams === 'number') st.waitTeams = Math.max(0, state.waitTeams);
    renderWait();
    if (state.foundClues && typeof state.foundClues === 'object') {
      st.clues = state.foundClues;
      saveClues();
      renderClues();
    }
    if (Array.isArray(state.checklist) && state.checklist.length) {
      checks = state.checklist.slice(0, 4);
      saveChecks();
      renderChecks();
    }
    if (Array.isArray(state.chatLogs) && state.chatLogs.length) {
      const r = EO.OpsLog.mergeAndSaveLog(st.room, state.chatLogs);
      if (r.added) { renderOpsLog(); renderRadioLog(); }
    }
    if (Array.isArray(state.revokedIds) && state.revokedIds.indexOf(st.staffId) >= 0) {
      // 관제실이 해제한 기기 — 승인 목록이 와도 다시 들어가지 않는다
      if (st.approved) revokeLocal(true);
      return;
    }
    if (Array.isArray(state.approvedStaff)) {
      EO.OpsLog.patch(st.room, { approvedStaff: state.approvedStaff });
    }
    if (Array.isArray(state.approvedIds)) {
      EO.OpsLog.patch(st.room, { approvedIds: state.approvedIds });
      if (!st.approved && state.approvedIds.indexOf(st.staffId) >= 0) enterStaff(false);
    }
    if (Array.isArray(state.names)) {
      st.names = state.names.slice(0, 2).map((n) => String(n || '').slice(0, 12));
      paintNames();
    }
    global.__EO_ROOM_STATE = state;
  }

  function renderOpsLog() {
    if (!EO.OpsLog) return 0;
    return EO.OpsLog.renderOpsLogs('#staffOpsLog', st.room, {
      limit: 100,
      countEl: '#staffOpsCount',
      empty: '아직 기록이 없어요'
    });
  }

  // 무전·메시지를 통합 운영 로그에도 남긴다 (id 기준이라 중복 저장되지 않음)
  function logRadioOps(entry) {
    if (!EO.OpsLog || !entry) return null;
    const cat = entry.kind === 'panic' ? 'panic' : (entry.kind === 'call' ? 'system' : 'staff');
    const text = entry.kind === 'voice'
      ? '음성 무전 · ' + (Math.round((entry.dur || 0) / 100) / 10) + '초'
      : (entry.text || '무전');
    return EO.OpsLog.emit(st.room, {
      id: entry.id,
      actor: entry.from || st.nick || '스태프',
      text: text,
      category: cat,
      ts: entry.at || Date.now()
    });
  }

  /* ---------------- 🕵️ 스태프 입장 · 닉네임 ---------------- */

  function openNickGate(isChange) {
    if (EO.$('#nickGate')) return;
    const box = document.createElement('div');
    box.className = 'nick-gate';
    box.id = 'nickGate';
    box.innerHTML =
      '<p class="nick-sub">지금 무전에 표시될 이름을 골라 주세요.' +
        (isChange ? ' 언제든 [변경]으로 다시 고를 수 있어요.' : ' 관제실 화면의 접속자 목록에도 이 이름이 보입니다.') + '</p>' +
      '<div class="nick-chips" id="nickChips">' +
        NICKS.map((n) => '<button type="button" class="nick-chip" data-nick="' + n + '">' +
          (NICKS_ICON[n] || '🕵️') + ' ' + n + '</button>').join('') +
      '</div>' +
      '<div class="nick-row">' +
        '<input id="nickGateInput" class="staff-input" placeholder="직접 입력 (예: 복도)" maxlength="10" autocomplete="off" value="' + (st.nick || '') + '">' +
        '<button type="button" class="btn btn-blood btn-sm" id="nickGateGo">' + (isChange ? '변경' : '입장') + '</button>' +
      '</div>' +
      '<p class="nick-err" id="nickGateMsg">' + (st.nick ? '현재 닉네임: ' + st.nick : '') + '</p>';

    const m = EO.modal('🕵️ 스태프 입장', box, {
      onClose: () => { global.__EO_NICK_GATE = false; }
    });
    const inp = EO.$('#nickGateInput', m);
    const msg = EO.$('#nickGateMsg', m);

    EO.$$('.nick-chip', m).forEach((chip) => {
      chip.addEventListener('click', () => {
        EO.$$('.nick-chip', m).forEach((c) => c.classList.toggle('on', c === chip));
        inp.value = chip.dataset.nick;
        msg.textContent = '';
      });
    });
    if (st.nick) {
      EO.$$('.nick-chip', m).forEach((c) => c.classList.toggle('on', c.dataset.nick === st.nick));
    }
    inp.addEventListener('input', () => {
      EO.$$('.nick-chip', m).forEach((c) => c.classList.toggle('on', c.dataset.nick === inp.value.trim()));
      msg.textContent = '';
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); go(); }
    });
    EO.$('#nickGateGo', m).addEventListener('click', go);

    function go() {
      if (!applyNick(inp.value)) {
        msg.textContent = '닉네임을 골라 주세요 (1~10자)';
        msg.className = 'nick-err bad';
        return;
      }
      m.close();
    }
    global.__EO_NICK_GATE = true;
    setTimeout(() => { try { inp.focus(); } catch (e) { /* 무시 */ } }, 200);
  }

  function applyNick(name, silent) {
    const v = String(name || '').trim().slice(0, 10);
    if (!v) return false;
    st.nick = v;
    EO.store.set('staffNick', v);
    global.__EO_STAFF_NICK = v;
    const inp = EO.$('#nickInput');
    if (inp) inp.value = v;
    if (bus) { bus.payload = { label: v }; bus.announce(); }
    renderOnline();
    if (!silent) EO.toast('🕵️ ' + v + '(으)로 입장했어요', { ms: 2600 });
    return true;
  }

  /* ---------------- ⚠️ 예비 패닉 보고 ---------------- */

  function sendPrePanic(p) {
    const sender = st.nick || '스태프';
    bus.pub('stf', { k: 'pre_panic', sender: sender, reason: p.icon + ' ' + p.label, time: Date.now() });
    if (EO.OpsLog) {
      EO.OpsLog.emit(st.room, {
        actor: sender,
        text: '⚠️ 예비 패닉 요청 · ' + p.icon + ' ' + p.label,
        category: 'panic'
      });
      renderOpsLog();
    }
    const note = EO.$('#prePanicNote');
    const text = '✅ 관제실(총괄)에 예비 경고를 보냈습니다. 지시를 기다리세요.';
    if (note) { note.textContent = text; note.classList.add('sent'); }
    EO.toast(text, { ms: 4800 });
    EO.haptic([30, 60, 30]);
    global.__EO_PRE_PANIC_SENT = { key: p.key, reason: p.icon + ' ' + p.label, sender: sender, at: Date.now() };
  }

  /* ---------------- 🔐 총괄 허락 요청 ---------------- */

  function requestApproval(key, label) {
    const sender = st.nick || '스태프';
    const reqId = 'aq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    st.approvals[reqId] = { key: key, label: label, at: Date.now() };
    bus.pub('stf', {
      k: 'approval_req', reqId: reqId, actionKey: key, actionLabel: label,
      sender: sender, time: Date.now()
    });
    const pending = '⏳ [' + label + '] 총괄 허락 대기 중...';
    if (EO.OpsLog) {
      EO.OpsLog.emit(st.room, {
        actor: sender,
        text: '🔐 총괄 승인 요청 · ' + label,
        category: 'system'
      });
      renderOpsLog();
    }
    EO.toast(pending, { tone: 'warn', ms: 4200 });
    renderApprovals();
    global.__EO_APPROVAL_PENDING = { reqId: reqId, key: key, label: label, sender: sender, toast: pending };
  }

  function onApprovalRes(msg) {
    const p = st.approvals[msg.reqId];
    if (!p) return;   // 내가 요청한 것이 아니면 조용히
    delete st.approvals[msg.reqId];
    renderApprovals();
    const text = msg.approved
      ? '✅ [' + p.label + '] 총괄이 허락해서 실행됐습니다!'
      : '❌ [' + p.label + '] 총괄이 보류(거절)했습니다.';
    EO.toast(text, { tone: msg.approved ? undefined : 'warn', ms: 4600 });
    if (msg.approved) EO.Sound.play('chime');
    global.__EO_APPROVAL_RES = { reqId: msg.reqId, approved: !!msg.approved, key: p.key, label: p.label, toast: text };
  }

  function renderApprovals() {
    const box = EO.$('#staffPending');
    const keys = Object.keys(st.approvals);
    const stEl = EO.$('#approveState');
    if (stEl) stEl.textContent = keys.length ? '대기 ' + keys.length + '건' : '대기 없음';
    if (!box) return;
    if (!keys.length) { box.innerHTML = ''; return; }
    box.innerHTML = keys.map((id) => {
      const p = st.approvals[id];
      const d = new Date(p.at);
      const t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return '<div class="apr-pending-row" data-req="' + id + '">⏳ ' + esc(p.label) +
        ' · 총괄 허락 대기 중 <time>' + t + '</time></div>';
    }).join('');
  }

  /* ---------------- 📹 현장 캠 모니터 ---------------- */

  // 캠 폰이 보낸 스냅샷 1장을 해당 타일에 칠해 넣는다 (관제실과 같은 320×180 JPEG)
  function onSnapFrame(msg) {
    if (!msg || !msg.d) return;
    const n = parseInt(msg.cam, 10);
    if (!(n >= 1 && n <= CAM_IDS.length)) return;
    const c = st.cams[n] || (st.cams[n] = { at: 0, seq: 0, frames: 0 });
    if (msg.seq && c.seq && msg.seq < c.seq) return;   // 늦게 도착한 옛 프레임은 버린다
    if (msg.seq) c.seq = msg.seq;
    c.at = Date.now();
    c.frames++;
    st.snapFrames++;
    const img = EO.$('#staffSnap' + n);
    if (img) {
      img.src = msg.d;
      img.hidden = false;
    }
    const off = EO.$('#staffCamOff' + n);
    if (off) off.hidden = true;
    const t = EO.$('#staffCamTime' + n);
    if (t) t.textContent = clockShort(c.at);
    renderCamBadges();
    global.__EO_STAFF_SNAP = { cam: n, at: c.at, seq: c.seq, frames: st.snapFrames };
  }

  function clockShort(ts) {
    const d = new Date(ts);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) +
      ':' + ('0' + d.getSeconds()).slice(-2);
  }

  // 이 캠 폰이 지금 접속해 있는지 (hello/presence 기준 15초)
  function camOnline(n) {
    const now = Date.now();
    let on = false;
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (d && d.role === 'cam' + n && now - d.at < 15000) on = true;
    });
    return on;
  }

  function camBadgeOf(n) {
    const now = Date.now();
    const c = st.cams[n] || {};
    const age = c.at ? now - c.at : Infinity;
    if (age < SNAP_FRESH) return { key: 'live', text: '스냅샷 수신 중' };
    if (camOnline(n) || age < SNAP_OFFLINE) return { key: 'idle', text: '대기 중' };
    return { key: 'off', text: '오프라인' };
  }

  function renderCamBadges() {
    let live = 0;
    let wait = 0;
    CAM_IDS.forEach((n) => {
      const b = camBadgeOf(n);
      if (b.key === 'live') live++;
      else if (b.key === 'idle') wait++;
      const el = EO.$('#staffCamBadge' + n);
      if (el && el.textContent !== b.text) {
        el.textContent = b.text;
        el.className = 'scam-badge ' + b.key;
      }
      const tile = EO.$('#staffCamGrid .staff-cam-tile[data-cam="' + n + '"]');
      if (tile) tile.classList.toggle('is-live', b.key === 'live');
    });
    const sum = EO.$('#staffCamState');
    if (sum) {
      const text = live ? live + '대 수신 중' : (wait ? '신호 대기' : '오프라인');
      if (sum.textContent !== text) sum.textContent = text;
    }
    const tip = EO.$('#staffCamTip');
    if (tip) tip.hidden = !!live;
    global.__EO_STAFF_CAM_BADGES = CAM_IDS.map((n) => camBadgeOf(n).key);
  }

  // 관제실이 없거나 WebRTC로만 보고 있어도 스냅샷이 끊기지 않게 주기적으로 요청한다
  function requestCams() {
    if (!bus || !bus.connected) return false;
    const ok = bus.pub('s', { k: 'snapreq', cam: 0, from: 'staff', role: 'staff', target: 'all' });
    st.snapReqAt = Date.now();
    const prev = global.__EO_STAFF_SNAPREQ || { count: 0 };
    global.__EO_STAFF_SNAPREQ = {
      at: st.snapReqAt, cam: 0, from: 'staff', sent: !!ok, count: (prev.count || 0) + 1
    };
    return !!ok;
  }

  function startCamReq() {
    if (camReqTimer) return;
    camReqTimer = setInterval(() => {
      if (!st.approved) return;
      if (st.camFold) return;            // 접혀 있으면 요청도 쉰다 (배터리·트래픽)
      requestCams();
    }, SNAP_REQ_EVERY);
  }

  // 🌙 야간투시 — 스냅샷에도 같은 필터를 걸어 어두운 교실에서 윤곽이 보이게 한다
  const CAM_NV_MODES = ['off', 'nvg', 'ir'];

  function cycleCamNv() {
    st.camNv = CAM_NV_MODES[(CAM_NV_MODES.indexOf(st.camNv || 'off') + 1) % CAM_NV_MODES.length];
    const grid = EO.$('#staffCamGrid');
    if (grid) grid.dataset.nv = st.camNv;
    const b = EO.$('#btnStaffCamNv');
    if (b) {
      b.textContent = '🌙 ' + (st.camNv === 'off' ? '야간투시' : (st.camNv === 'nvg' ? 'NVG 그린' : 'IR 흑백'));
      b.dataset.nv = st.camNv;
      b.classList.toggle('on', st.camNv !== 'off');
      b.setAttribute('aria-pressed', st.camNv !== 'off' ? 'true' : 'false');
    }
    global.__EO_STAFF_NV = st.camNv;
    EO.haptic(8);
    return st.camNv;
  }

  function toggleCamFold() {
    st.camFold = !st.camFold;
    const grid = EO.$('#staffCamGrid');
    if (grid) grid.hidden = st.camFold;
    const b = EO.$('#btnStaffCamFold');
    if (b) {
      b.textContent = st.camFold ? '펼치기' : '접기';
      b.setAttribute('aria-expanded', st.camFold ? 'false' : 'true');
    }
    const tip = EO.$('#staffCamTip');
    if (tip) tip.hidden = st.camFold || !!(EO.$('#staffCamBadge1') && EO.$('#staffCamBadge1').classList.contains('live'));
    global.__EO_STAFF_CAM_FOLD = st.camFold;
    if (!st.camFold) requestCams();
    EO.haptic(8);
  }

  function focusCam(n) {
    if (!(n >= 1 && n <= CAM_IDS.length)) return;
    st.camFocus = st.camFocus === n ? 0 : n;
    const grid = EO.$('#staffCamGrid');
    if (grid) grid.dataset.focus = String(st.camFocus);
    EO.$$('#staffCamGrid .staff-cam-tile').forEach((t) => {
      const on = parseInt(t.dataset.cam, 10) === st.camFocus;
      t.classList.toggle('big', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    global.__EO_STAFF_CAM_FOCUS = st.camFocus;
    if (st.camFocus) requestCams();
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
    if (bus && bus.connected) bus.pub('stf', { k: 'ptt_busy', active: !!active, from: st.nick || '스태프' });
  }

  /* ---------------- 버스 ---------------- */

  function startBus() {
    bus = EO.Bus;
    bus.payload = { label: st.nick || '스태프' };
    bus.on('status', onStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('stf', onRadio);
    bus.on('snap', onSnapFrame);
    bus.on('up', () => {
      bus.payload = { label: st.nick || '스태프' };
      bus.pub('s', { k: 'hello', role: 'staff' });
      if (st.approved) { requestSync(); requestCams(); }
      else if (st.joinSent) bus.pub('stf', { k: 'join_req', staffId: st.staffId, clientId: bus.clientId, nick: st.nick || '', time: Date.now() });
    });
    bus.start({ room: st.room, role: 'staff', prefix: 'stf' });
  }

  function onStatus(kind) {
    const el = EO.$('#staffLink');
    if (!el) return;
    if (kind === 'online') el.innerHTML = '<i class="dot on"></i>실시간 연결';
    else if (kind === 'connecting') el.innerHTML = '<i class="dot"></i>연결 중…';
    else el.innerHTML = '<i class="dot off"></i>연결 끊김 · 재시도';
  }

  function onState(msg) {
    if (msg.k === 'health_ping') {
      // 🩺 전 기기 헬스체크
      if (EO.Health && bus) {
        EO.Health.report('staff', { label: st.nick || '스태프', nick: st.nick || '' }).then((rep) => {
          if (bus) bus.pub('s', Object.assign({ k: 'health_pong' }, rep));
        }).catch(() => { /* 무시 */ });
      }
      return;
    }
    if (msg.k === 'sync_state') {
      if (msg.target && bus && msg.target !== bus.clientId) return;
      applyRoomState(msg.state);
    } else if (msg.k === 'ops_log') {
      if (msg.entry && EO.OpsLog.mergeAndSaveLog(st.room, [msg.entry]).added) {
        renderOpsLog();
        renderRadioLog();
      }
    } else if (msg.k === 'timer') {
      st.timer.apply(msg);
      renderTimer();
    } else if (msg.k === 'prog') {
      st.step = msg.step || 1;
      st.done = msg.done || st.done;
      renderArea();
    } else if (msg.k === 'wait') {
      applyWait(msg);
    } else if (msg.k === 'page_all') {
      // 단체 호출 — 같은 방 모든 기기에서 울린다
      EO.Alarm.fire(msg.from || '전체');
      pushRadio({ id: 'p' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'call', text: '전체 호출', from: msg.from || '무전', at: Date.now(), dir: 'in' });
    } else if (msg.k === 'chat_sync') {
      if (EO.Chat.merge(st.room, msg.items)) renderRadioLog();
    } else if (msg.k === 'panic') {
      // 🛑 비상 정지 — 사운드·연출 즉시 종료 + 기록
      EO.Panic.fire(msg.from || '전체');
      pushRadio({ id: 'x' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'panic', text: '비상 정지 (PANIC)', from: msg.from || '전체', at: Date.now(), dir: 'in' });
    } else if (msg.k === 'clue_found') {
      markClue(msg.id, msg.title, msg.time || Date.now());
      pushRadio({ id: 'c' + msg.id + (msg.ts || ''), kind: 'text', text: '📍 단서 발견 · ' + (msg.title || ('단서 ' + msg.id)), from: '단서', at: Date.now(), dir: 'in' });
    } else if (msg.k === 'clue_reset') {
      st.clues = {};
      saveClues();
      renderClues();
    } else if (msg.k === 'clue_set') {
      EO.saveClue(st.room, msg.id, { title: msg.title, body: msg.body });
      renderClues();
    }
  }

  function onPresence(msg, cid) {
    st.devices[cid] = { role: msg.role, at: Date.now(), label: msg.label || '' };
    if (msg.role === 'control') {
      st.lastControl = Date.now();
    }
    renderOnline();
  }

  /* ---------------- ❌ 오답 카운터 (숨은 스태프) ---------------- */

  function loadWrong() {
    const s = EO.store.get('wrong_' + st.room, null);
    if (s && typeof s === 'object') {
      st.wrong = Math.max(0, Math.min(99, Number(s.count) || 0));
      if (s.sound) st.wrongSound = s.sound;
      if (s.target) st.wrongTarget = s.target;
    }
    const names = EO.store.get('names_' + st.room, []);
    st.names = Array.isArray(names) ? names.slice(0, 2).map((n) => String(n || '').slice(0, 12)) : [];
    const ws = EO.$('#wrongSound');
    if (ws) ws.value = st.wrongSound;
    const wt = EO.$('#wrongTarget');
    if (wt) wt.value = st.wrongTarget;
    paintNames();
  }

  function saveWrong() {
    EO.store.set('wrong_' + st.room, { count: st.wrong, sound: st.wrongSound, target: st.wrongTarget });
  }

  function renderWrong() {
    const c = EO.$('#wrongCount');
    if (c) c.textContent = String(st.wrong);
    const s = EO.$('#wrongState');
    if (s) s.textContent = st.wrong >= 3 ? st.wrong + '+ / 3' : st.wrong + '/3';
    const hint = EO.$('#wrongHint');
    if (hint) hint.textContent = st.wrong >= 3 ? '🚨 트랩 발동 · 누를 때마다 다시 울림' : (3 - st.wrong) + '회 더 틀리면 소리 트랩';
    const card = EO.$('.staff-wrong');
    if (card) card.classList.toggle('armed', st.wrong >= 3);
    global.__EO_STAFF_WRONG = {
      count: st.wrong, fired: st.wrong >= 3, sound: st.wrongSound, target: st.wrongTarget,
      threshold: 3, label: st.wrong >= 3 ? st.wrong + '+' : st.wrong + '/3'
    };
  }

  function bumpWrong() {
    st.wrong = Math.min(99, st.wrong + 1);
    saveWrong();
    renderWrong();
    if (st.wrong >= 3) fireWrongTrap('count');
    return st.wrong;
  }

  function resetWrong(manual) {
    st.wrong = 0;
    saveWrong();
    renderWrong();
    if (manual) EO.toast('❌ 오답 카운터 초기화', { ms: 1800 });
    return 0;
  }

  // 3회 이상이면 선택한 스피커로 공포 효과음을 보낸다 (이 전용 트랩 창만 허용)
  function fireWrongTrap(reason) {
    if (st.wrong < 3) return false;
    const sound = st.wrongSound || 'door_knock_real';
    const target = st.wrongTarget || 'all';
    if (bus && bus.connected) bus.pub('s', { k: 'fx', kind: 'sound', sound: sound, target: target });
    try { EO.Sound.play(sound); } catch (e) { /* 무시 */ }
    try {
      if (EO.OpsLog) EO.OpsLog.emit(st.room, { text: '오답 ' + st.wrong + '회 · 소리 트랩 ' + sound + ' → ' + target, category: 'effect', actor: st.nick || '스태프' });
    } catch (e) { /* 무시 */ }
    EO.toast('❌ 오답 ' + st.wrong + '회 — 소리 트랩 발동!', { tone: 'warn', ms: 2600 });
    global.__EO_STAFF_WRONG_TRAP = { count: st.wrong, sound: sound, target: target, at: Date.now(), reason: reason || '' };
    return true;
  }

  /* ---------------- 🗣️ 참가자 실제 이름 ---------------- */

  function paintNames() {
    const a = EO.$('#staffName1');
    const b = EO.$('#staffName2');
    if (a && document.activeElement !== a) a.value = st.names[0] || '';
    if (b && document.activeElement !== b) b.value = st.names[1] || '';
    const s = EO.$('#staffNamesState');
    if (s) s.textContent = st.names.filter(Boolean).length + '/2';
    global.__EO_STAFF_NAMES = st.names.slice();
  }

  function onNamesInput() {
    const a = EO.$('#staffName1');
    const b = EO.$('#staffName2');
    st.names = [a ? a.value.trim().slice(0, 12) : '', b ? b.value.trim().slice(0, 12) : ''];
    const s = EO.$('#staffNamesState');
    if (s) s.textContent = st.names.filter(Boolean).length + '/2';
  }

  function saveNames() {
    onNamesInput();
    EO.store.set('names_' + st.room, st.names);
    if (bus) bus.pub('s', { k: 'room_patch', from: 'staff', patch: { names: st.names.slice() } });
    EO.toast('🗣️ 이름 저장 · ' + (st.names.filter(Boolean).join(', ') || '없음'), { ms: 2400 });
    return st.names.slice();
  }

  /* ---------------- 상황판 ---------------- */

  function publishWait() {
    bus.pub('s', { k: 'wait', waitCount: st.waitCount, waitTeams: st.waitTeams });
  }

  function applyWait(msg) {
    if (typeof msg.waitCount === 'number') st.waitCount = Math.max(0, Math.min(999, Math.round(msg.waitCount)));
    if (typeof msg.waitTeams === 'number') st.waitTeams = Math.max(0, Math.min(999, Math.round(msg.waitTeams)));
    renderWait();
  }

  function bumpWait(kind, delta) {
    if (kind === 'teams') st.waitTeams = Math.max(0, st.waitTeams + delta);
    else st.waitCount = Math.max(0, st.waitCount + delta);
    renderWait();
    publishWait();
    EO.haptic(10);
  }

  function renderWait() {
    const c = EO.$('#waitCount');
    const t = EO.$('#waitTeams');
    if (c) c.textContent = String(st.waitCount);
    if (t) t.textContent = String(st.waitTeams);
  }

  function renderTimer() {
    const el = EO.$('#svTime');
    if (!el) return;
    const v = st.timer.value();
    el.textContent = EO.fmt(v);
    el.classList.toggle('warn', v <= 60000);
    el.classList.toggle('dead', v <= 0);
    const sub = EO.$('#svSub');
    if (sub) sub.textContent = v <= 0 ? '시간 종료' : (st.timer.run ? '남은 시간' : '일시정지');
  }

  function renderArea() {
    const a = EO.$('#svArea');
    if (a) a.textContent = st.step + ' · ' + (AREA_NAMES[st.step - 1] || '—');
    const dots = EO.$('#svDots');
    if (!dots) return;
    dots.innerHTML = AREA_NAMES.map((name, i) => {
      const n = i + 1;
      const cls = st.done[i] ? 'done' : (n === st.step ? 'active' : '');
      return '<span class="sv-dot ' + cls + '"><i>' + (st.done[i] ? '✓' : n) + '</i>' + name + '</span>';
    }).join('');
  }

  // 👥 접속 인원 — 15초 안에 presence를 보낸 기기 + 자기 자신
  function onlineList() {
    const now = Date.now();
    const list = [{ role: 'staff', self: true, label: st.nick || '' }];
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (d && now - d.at < 15000) list.push(d);
    });
    return list;
  }

  function devLabel(d) {
    const r = (d && d.role) || '';
    if (r === 'staff') {
      if (d.self) return (d.label || '스태프') + ' (나)';
      return d.label || '스태프';
    }
    if (r === 'comm') return d.label ? d.label + ' · 연락' : '스태프 연락';
    if (r === 'control') return '관제실';
    if (r === 'tv') return 'TV';
    if (r === 'clue') return '단서 폰';
    if (r === 'drawer') return '서랍 폰';
    const m = /^cam([123])$/.exec(r);
    if (m) return 'CAM ' + m[1];
    return r || '기기';
  }

  let whoSig = '';

  function renderOnline() {
    const now = Date.now();
    const list = onlineList();
    st.online = list.length;
    const badge = EO.$('#staffOnlineBadge');
    const num = EO.$('#staffOnlinePeople');
    if (num && num.textContent !== String(st.online)) num.textContent = String(st.online);
    if (badge) {
      badge.dataset.n = String(st.online);
      badge.title = '👥 접속 중 ' + st.online + '기기 · ' + list.map(devLabel).join(' · ');
      badge.classList.toggle('solo', st.online <= 1);
    }
    const html = list.map((d) => {
      const label = devLabel(d);
      const role = (d && d.role) || 'etc';
      return '<span class="who-chip who-' + role + '" title="' + esc(label) + '"><i></i>' + esc(label) + '</span>';
    }).join('');
    if (html !== whoSig) {
      whoSig = html;
      const wl = EO.$('#staffWhoList');
      if (wl) wl.innerHTML = html;
    }
    const el = EO.$('#staffOnline');
    if (el) el.textContent = '기기 ' + st.online + ' · ' + (st.lastControl && now - st.lastControl < 12000 ? '관제실 연결' : '관제실 대기');
  }

  /* ---------------- ✅ 다음 팀 준비 점검 ---------------- */

  function loadChecks() {
    try {
      const raw = localStorage.getItem('eo_check_' + st.room);
      const list = raw ? JSON.parse(raw) : null;
      return Array.isArray(list) ? list : [false, false, false, false];
    } catch (e) { return [false, false, false, false]; }
  }

  function saveChecks() {
    try { localStorage.setItem('eo_check_' + st.room, JSON.stringify(checks)); } catch (e) { /* 무시 */ }
  }

  function renderChecks() {
    const done = checks.filter(Boolean).length;
    const c = EO.$('#checkCount');
    if (c) c.textContent = done + ' / ' + CHECK.length;
    const b = EO.$('#btnTeamReady');
    if (b) b.classList.toggle('ready', done === CHECK.length);
    EO.$$('[data-check]').forEach((cb) => {
      cb.checked = !!checks[cb.dataset.check];
      const row = cb.closest('.check-item');
      if (row) row.classList.toggle('on', !!cb.checked);
    });
    global.__EO_STAFF_CHECKS = checks.slice();
  }

  function teamReady() {
    const done = checks.filter(Boolean).length;
    if (done < CHECK.length) {
      EO.toast('점검 ' + (CHECK.length - done) + '개가 남았어요 · 모두 확인해 주세요', { tone: 'warn', ms: 3200 });
      return;
    }
    checks = [false, false, false, false];
    saveChecks();
    renderChecks();
    // 다른 기기·관제실 ROOM_STATE 에도 초기화된 점검표를 반영한다
    // (이걸 보내지 않으면 잠시 뒤 sync_state 가 옛 체크리스트를 되돌려 놓는다)
    if (bus) bus.pub('s', { k: 'room_patch', from: 'staff', patch: { checklist: checks.slice() } });
    sendText('다음 팀 준비 완료');
    EO.toast('✅ 다음 팀 준비 완료 · 점검표를 초기화했어요');
    EO.haptic([30, 40, 30]);
  }

  /* ---------------- 📍 단서 현황 ---------------- */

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
  }

  function renderClues() {
    const ul = EO.$('#clueList');
    if (!ul) return;
    const found = st.clues || {};
    const defs = EO.CLUES || [];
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
  }

  function renderAll() {
    renderTimer();
    renderArea();
    renderWait();
    renderOnline();
    renderRadioLog();
    renderChecks();
    renderClues();
    renderApprovals();
    renderOpsLog();
    renderCamBadges();
  }

  function renderLive() {
    renderTimer();
    renderOnline();
    renderCamBadges();
    const now = Date.now();
    Object.keys(st.devices).forEach((cid) => {
      if (now - st.devices[cid].at > 20000) delete st.devices[cid];
    });
    if (EO.Radio.active) {
      const el = EO.$('#radioState');
      if (el) el.textContent = '녹음 중…';
    } else {
      const el = EO.$('#radioState');
      if (el && el.textContent === '녹음 중…') el.textContent = '대기';
    }
  }

  /* ---------------- 무전 ---------------- */

  function sendText(text) {
    const body = String(text || '').trim();
    if (!body) return;
    const from = st.nick || '스태프';
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    bus.pub('stf', { k: 'radio', kind: 'text', text: body, from: from, role: 'staff', target: 'all', id: id });
    pushRadio({ id: id, kind: 'text', text: body, from: from, at: Date.now(), dir: 'out' });
    EO.haptic(12);
  }

  function setPtt(on, label) {
    const b = EO.$('#btnPtt');
    if (!b) return;
    b.classList.toggle('rec', on);
    b.innerHTML = on ? '<span>●</span> 녹음 중 · 떼면 전송 (' + label + ')' : '<span>🎙</span> 누르고 말하기 (무전기)';
  }

  function startTalk() {
    if (EO.Radio.active) return;
    if (!EO.Radio.supported()) {
      startRecognition();
      return;
    }
    EO.Radio.onDone = (rec) => {
      setPtt(false, '');
      pubPtt(false);
      if (!rec || !rec.data) {
        EO.toast('녹음이 비었어요 · 다시 시도해 주세요', { tone: 'warn' });
        return;
      }
      const from = st.nick || '스태프';
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      bus.pub('stf', { k: 'radio', kind: 'voice', mime: rec.mime, dur: rec.dur, data: rec.data, from: from, role: 'staff', target: 'all', id: id });
      pushRadio({ id: id, kind: 'voice', mime: rec.mime, data: rec.data, dur: rec.dur, from: from, at: Date.now(), dir: 'out' });
      EO.haptic([20, 40, 20]);
    };
    EO.Radio.onFail = () => {
      setPtt(false, '');
      pubPtt(false);
      EO.toast('녹음이 비었어요 · 다시 시도해 주세요', { tone: 'warn' });
    };
    EO.Radio.start().then((ok) => {
      if (!ok) { startRecognition(); return; }
      setPtt(true, '0.0s');
      pubPtt(true);
      clearInterval(holdTimer);
      holdTimer = setInterval(() => {
        if (!EO.Radio.active) { clearInterval(holdTimer); return; }
        const sec = Math.round((Date.now() - EO.Radio.startedAt) / 100) / 10;
        setPtt(true, sec + 's');
      }, 100);
    }).catch(() => {
      EO.toast('마이크 권한을 확인해 주세요', { tone: 'warn' });
      startRecognition();
    });
  }

  function stopTalk() {
    clearInterval(holdTimer);
    if (EO.Radio.active) { EO.Radio.stop(); pubPtt(false); }
  }

  // MediaRecorder 미지원 시 음성인식 → 텍스트 무전 폴백
  function startRecognition() {
    const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SR) {
      EO.toast('이 브라우저는 녹음을 지원하지 않아요 · 아래에 메시지를 입력해 전송해 주세요', { tone: 'warn', ms: 4200 });
      const inp = EO.$('#radioText');
      if (inp) inp.focus();
      return;
    }
    try {
      if (recog) { recog.abort(); recog = null; return; }
      recog = new SR();
      recog.lang = 'ko-KR';
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      const b = EO.$('#btnPtt');
      if (b) b.classList.add('rec');
      recog.onresult = (e) => {
        const text = (e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '') || '';
        if (text) sendText(text);
      };
      recog.onerror = () => EO.toast('음성인식을 못 했어요 · 다시 시도해 주세요', { tone: 'warn' });
      recog.onend = () => {
        recog = null;
        if (b) b.classList.remove('rec');
      };
      recog.start();
    } catch (e) {
      EO.toast('음성인식을 시작할 수 없어요 · 텍스트로 보내 주세요', { tone: 'warn' });
    }
  }

  function onRadio(msg) {
    if (!msg || !msg.k) return;
    if (msg.k === 'join_res') { onJoinRes(msg); return; }
    if (msg.k === 'ptt_busy') { showPttBusy(msg.from || '스태프', !!msg.active); return; }
    if (msg.k === 'approval_res') { onApprovalRes(msg); return; }
    if (msg.k === 'approval_req') {
      EO.toast('🔔 ' + (msg.sender || '스태프') + ' · ' + (msg.actionLabel || '') + ' 허락을 관제실에서 기다리는 중', { ms: 3000 });
      return;
    }
    if (msg.k === 'pre_panic') return;   // 다른 스태프의 보고는 관제실에서만 본다
    if (msg.k !== 'radio') return;
    if (msg.target === 'control') return;   // 관제실 전용 지시는 스태프 화면에서 조용히
    const from = msg.from || '무전';
    if (msg.kind === 'voice' && msg.data) {
      pushRadio({ id: msg.id, kind: 'voice', mime: msg.mime, data: msg.data, dur: msg.dur, from: from, at: Date.now(), dir: 'in' });
      EO.Sound.play('chime');
      setTimeout(() => EO.Sound.playRadio(msg.data, msg.mime), 240);
      EO.toast('🔊 ' + from + ' 음성 무전', { ms: 3000 });
      EO.haptic([30, 50, 30]);
    } else if (msg.kind === 'text' && msg.text) {
      pushRadio({ id: msg.id, kind: msg.call ? 'call' : 'text', text: msg.text, from: from, at: Date.now(), dir: 'in' });
      EO.Sound.play('chime');
      if (msg.call) {
        // 관제실 호출 — 알림음을 두 번 울리고 바로 읽어 준다
        global.__EO_STAFF_CALL = { text: msg.text, from: from, at: Date.now() };
        setTimeout(() => EO.Sound.play('chime'), 430);
      }
      if (st.armed || EO.Sound.armed) {
        const spoken = msg.call ? msg.text : ('무전. ' + from + '. ' + msg.text);
        setTimeout(() => EO.Sound.speak(spoken, { rate: 1, pitch: msg.call ? 0.62 : 0.72 }), 600);
      }
      EO.toast((msg.call ? '🔔 ' : '📢 ') + from + ' · ' + msg.text, { ms: 6000 });
      EO.haptic([40, 60, 40]);
    }
  }

  function pushRadio(entry) {
    EO.Chat.add(st.room, Object.assign({ dir: 'in' }, entry));
    st.radioLog = EO.Chat.recent(st.room, 14);
    renderRadioLog();
    logRadioOps(entry);
    renderOpsLog();
  }

  function renderRadioLog() {
    const ul = EO.$('#radioLog');
    if (!ul) return;
    const list = EO.Chat.recent(st.room, 14);
    if (!list.length) {
      ul.innerHTML = '<li class="radio-empty">무전 기록이 여기에 쌓여요</li>';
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

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function tick() {
    renderTimer();
    rafId = requestAnimationFrame(tick);
  }

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    clearInterval(holdTimer);
    clearInterval(joinTimer);
    clearInterval(beatTimer);
    clearInterval(camReqTimer);
    camReqTimer = 0;
    document.removeEventListener('visibilitychange', onShowChange);
    global.removeEventListener('pageshow', onShowPage);
    stopTalk();
    document.removeEventListener('pointerdown', onAnyPointer, true);
    document.removeEventListener('keydown', onAnyKey, true);
    if (recog) { try { recog.abort(); } catch (e) { /* 무시 */ } recog = null; }
    document.body.classList.remove('staff-body');
  }

  global.EO = global.EO || {};
  global.EO.Staff = { mount, unmount, state: st };
})(window);
