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
    { key: 'siren', icon: '🚨', label: '긴급 사이렌' }
  ];

  const TARGETS = [
    { key: 'all', label: '전체' },
    { key: 'cam1', label: '1번 폰' },
    { key: 'cam2', label: '2번 폰' },
    { key: 'cam3', label: '3번 폰' },
    { key: 'tv', label: 'TV' }
  ];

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
    devices: {},
    cams: {},
    hintLog: [],
    mounted: false
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let pubTimer = 0;
  let uiTimer = 0;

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

    root.innerHTML = template();
    wire();
    startBus();
    renderAll();
    tick();
    uiTimer = setInterval(renderLive, 1000);
    st.mounted = true;
  }

  function template() {
    return '' +
    '<div class="ctl">' +
      '<header class="topbar">' +
        '<div class="brand"><b>ESCAPE</b><i>OPS</i><em>관제실</em></div>' +
        '<div class="roombox">' +
          '<span class="lbl">ROOM</span>' +
          '<input id="roomCode" class="room-input" spellcheck="false" autocomplete="off" maxlength="16" aria-label="룸 코드">' +
          '<button class="btn btn-ghost btn-sm" id="btnRollRoom" title="새 룸 코드 생성" aria-label="새 룸 코드">🎲</button>' +
          '<button class="btn btn-ghost btn-sm" id="btnQr">QR · 링크</button>' +
        '</div>' +
        '<div class="devices" id="devices"></div>' +
        '<div class="live" id="live"><i class="dot"></i><span class="live-t">연결 중…</span></div>' +
      '</header>' +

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
      '</section>' +

      '<main class="ctl-main">' +
        '<div class="cams" id="cams">' + camTile(1) + camTile(2) + camTile(3) + extTile() + '</div>' +

        '<div class="ops">' +
          '<div class="panel ops-panel">' +
            '<div class="panel-h"><span>원격 사운드 · 연출</span><small>폰 · 블루투스 스피커</small></div>' +
            '<div class="chips" id="targetChips">' +
              TARGETS.map((t, i) => '<button class="chip' + (i === 0 ? ' active' : '') + '" data-target="' + t.key + '">' + t.label + '</button>').join('') +
            '</div>' +
            '<div class="sound-grid" id="soundGrid">' +
              SOUNDS.map((s) =>
                '<button class="sound-btn" data-sound="' + s.key + '">' +
                  '<b>' + s.icon + '</b><span>' + s.label + '</span>' +
                '</button>').join('') +
            '</div>' +
            '<div class="fx-row">' +
              '<button class="btn btn-sm" data-fx="flash">⚡ 플래시</button>' +
              '<button class="btn btn-sm" data-fx="blackout">⬛ 암전</button>' +
              '<button class="btn btn-sm btn-warn" data-fx="alert">⚠ 긴급 경고</button>' +
              '<button class="btn btn-sm btn-ghost" data-fx="stop">🔇 정지</button>' +
            '</div>' +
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

          '<div class="panel ops-panel log-panel">' +
            '<div class="panel-h"><span>관제 로그</span><small id="logCount">0</small></div>' +
            '<ul class="log" id="log"></ul>' +
          '</div>' +
        '</div>' +
      '</main>' +
    '</div>';
  }

  function camTile(n) {
    return '' +
    '<div class="cam" id="cam' + n + '" data-cam="' + n + '">' +
      '<div class="cam-stage">' +
        '<video class="cam-video" id="v' + n + '" autoplay playsinline muted></video>' +
        '<div class="cam-empty" id="e' + n + '">' +
          '<div class="cam-empty-ic">▣</div>' +
          '<div class="cam-empty-t">CAM ' + n + '</div>' +
          '<div class="cam-empty-s">폰에서 <b>?mode=cam' + n + '</b> 접속</div>' +
          '<button class="btn btn-xs" data-qr="' + n + '">QR 보기</button>' +
        '</div>' +
      '</div>' +
      '<div class="cam-bar">' +
        '<span class="cam-name">CAM ' + n + '</span>' +
        '<span class="cam-state" id="s' + n + '">대기</span>' +
        '<span class="cam-btns">' +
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

    EO.$$('#soundGrid .sound-btn').forEach((b) => {
      b.addEventListener('click', () => sendSound(b.dataset.sound, b));
    });

    EO.$$('.fx-row [data-fx]').forEach((b) => {
      b.addEventListener('click', () => sendFx(b.dataset.fx));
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

    // 외부 카메라 체크리스트 기억
    const saved = EO.store.get('extCam', { cks: [false, false, false], note: '' });
    EO.$$('[data-ext]').forEach((cb) => {
      cb.checked = !!saved.cks[cb.dataset.ext];
      cb.addEventListener('change', saveExt);
    });
    const note = $('#extNote');
    note.value = saved.note || '';
    note.addEventListener('change', saveExt);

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
    }
  }

  function onPresence(msg, cid) {
    st.devices[cid] = { role: msg.role, at: Date.now() };
    if (msg.role && msg.role !== 'control') {
      const cur = st.devices[cid].role;
      if (cur === 'cam1' || cur === 'cam2' || cur === 'cam3') {
        const n = parseInt(cur.slice(3), 10);
        if (st.cams[n]) st.cams[n].nodeSeen = Date.now();
      }
    }
    renderDevices();
  }

  /* ---------------- 타이머 ---------------- */

  function startTimer() {
    if (st.remain <= 0) st.remain = st.total;
    st.endAt = performance.now() + st.remain;
    st.running = true;
    publishTimer();
    renderTimer();
    addLog('타이머 시작 · ' + EO.fmt(st.remain));
  }

  function pauseTimer() {
    st.remain = Math.max(0, st.endAt - performance.now());
    st.running = false;
    publishTimer();
    renderTimer();
    addLog('타이머 일시정지 · ' + EO.fmt(st.remain));
  }

  function bump(ms) {
    if (st.running) {
      st.endAt += ms;
      st.remain = Math.max(0, st.endAt - performance.now());
    } else {
      st.remain = Math.max(0, st.remain + ms);
    }
    if (st.remain > 99 * 60000) st.remain = 99 * 60000;
    publishTimer();
    renderTimer();
    addLog((ms > 0 ? '+1분' : '−1분') + ' · ' + EO.fmt(st.remain), 'dim');
  }

  function resetTimer() {
    st.running = false;
    st.total = DEFAULT_TOTAL;
    st.remain = DEFAULT_TOTAL;
    publishTimer();
    renderTimer();
    addLog('타이머 리셋 · 10:00', 'dim');
  }

  function publishTimer() {
    bus.pub('s', { k: 'timer', t: Math.round(st.remain), run: st.running, total: st.total, tsec: Math.round(st.remain / 1000) });
  }

  function publishProgress() {
    bus.pub('s', { k: 'prog', step: st.step, done: st.done.slice() });
  }

  function tick() {
    if (st.running) {
      const left = st.endAt - performance.now();
      if (left <= 0) {
        st.remain = 0;
        st.running = false;
        publishTimer();
        addLog('시간 종료', 'warn');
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

  function renderLive() {
    renderDevices();
    renderCamStates();
    // 뒤늦게 접속한 기기가 상태를 놓치지 않도록 주기적으로 현재 상태를 다시 뿌린다
    st.beat = (st.beat || 0) + 1;
    if (st.beat % 5 === 0 && bus.connected) publishTimer();
    if (st.beat % 15 === 0 && bus.connected) publishProgress();
    // 15초 이상 소식 없는 기기는 오프라인 처리
    const now = Date.now();
    Object.keys(st.devices).forEach((cid) => {
      if (now - st.devices[cid].at > 15000) delete st.devices[cid];
    });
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
  }

  function renderDevices() {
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
      { key: 'tv', label: 'TV' }
    ];
    const live = Date.now() - 12000;
    box.innerHTML = roles.map((r) => {
      const d = seen[r.key];
      const on = !!d && d.at > live;
      return '<span class="dev-badge' + (on ? ' on' : '') + '"><i></i>' + r.label + '</span>';
    }).join('');
  }

  /* ---------------- 카메라 (WebRTC 수신) ---------------- */

  function camState(n) {
    return st.cams[n] || (st.cams[n] = { pc: null, state: 'idle', queue: [], nodeSeen: 0 });
  }

  function setCamState(n, state) {
    const c = camState(n);
    c.state = state;
    c.connSince = 0;
    renderCamStates();
  }

  function renderCamStates() {
    for (let n = 1; n <= 3; n++) {
      const c = st.cams[n];
      if (!c) continue;
      const tile = EO.$('#cam' + n);
      const label = EO.$('#s' + n);
      if (!tile || !label) continue;
      const map = { idle: '대기', connecting: '연결 중', live: 'LIVE', failed: '끊김', closed: '대기' };
      label.textContent = map[c.state] || c.state;
      tile.classList.toggle('is-live', c.state === 'live');
      tile.classList.toggle('is-failed', c.state === 'failed');
      const empty = EO.$('#e' + n);
      if (empty) empty.style.display = c.state === 'live' ? 'none' : 'flex';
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
      const stream = (e.streams && e.streams[0]) || new MediaStream([e.track]);
      if (v.srcObject !== stream) v.srcObject = stream;
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* 사용자 탭으로 재생 */ });
      setCamState(n, 'live');
      addLog('CAM ' + n + ' 영상 수신 시작', 'good');
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'connected') setCamState(n, 'live');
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
    if (kind === 'cam1/offer' || kind === 'cam2/offer' || kind === 'cam3/offer') {
      const n = parseInt(kind[3], 10);
      acceptOffer(n, msg);
    } else if (kind.indexOf('/ice') > 0) {
      // cam{n}/ice = 폰 -> 관제실
      const n = parseInt(kind[3], 10);
      if (isNaN(n)) return;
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

  /* ---------------- 명령 전송 ---------------- */

  function sendSound(name, btn) {
    bus.pub('s', { k: 'fx', kind: 'sound', sound: name, target: st.target });
    if (btn) {
      btn.classList.add('hit');
      setTimeout(() => btn.classList.remove('hit'), 420);
    }
    addLog('사운드 ' + EO.Sound.label(name) + ' → ' + targetLabel());
    EO.haptic(10);
  }

  function sendFx(kind) {
    if (kind === 'blackout') bus.pub('s', { k: 'fx', kind: 'blackout', target: st.target, dur: 4500 });
    else if (kind === 'stop') bus.pub('s', { k: 'fx', kind: 'stop', target: st.target });
    else bus.pub('s', { k: 'fx', kind: kind, target: st.target });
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

  function addLog(text, tone) {
    const ul = EO.$('#log');
    if (!ul) return;
    const li = document.createElement('li');
    if (tone) li.className = 't-' + tone;
    const t = new Date();
    li.innerHTML = '<time>' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + '</time><span></span>';
    li.querySelector('span').textContent = text;
    ul.insertBefore(li, ul.firstChild);
    while (ul.children.length > 40) ul.removeChild(ul.lastChild);
    const c = EO.$('#logCount');
    if (c) c.textContent = String(ul.children.length);
  }

  /* ---------------- QR 모달 ---------------- */

  function showQr(onlyCam) {
    const items = onlyCam
      ? [{ mode: 'cam' + onlyCam, label: 'CAM ' + onlyCam + ' (폰)' }]
      : [
          { mode: 'cam1', label: 'CAM 1 · 1번 폰' },
          { mode: 'cam2', label: 'CAM 2 · 2번 폰' },
          { mode: 'cam3', label: 'CAM 3 · 3번 폰' },
          { mode: 'tv', label: 'TV · 노트북/디스플레이' },
          { mode: 'control', label: '관제실 · 아이패드' }
        ];

    const wrap = document.createElement('div');
    wrap.className = 'qr-grid';
    items.forEach((it) => {
      const url = EO.link(it.mode, st.room);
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

    const m = EO.modal('룸 ' + st.room + ' · 기기 접속', wrap);
    const hint = document.createElement('p');
    hint.className = 'qr-foot';
    hint.textContent = '같은 와이파이에서 QR을 스캔하면 바로 그 모드로 열립니다.';
    EO.$('.eo-modal-body', m).appendChild(hint);
  }

  /* ---------------- 정리 ---------------- */

  function unmount() {
    cancelAnimationFrame(rafId);
    clearInterval(uiTimer);
    document.removeEventListener('keydown', onKey);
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
