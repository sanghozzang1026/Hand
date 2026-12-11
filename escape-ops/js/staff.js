/* ESCAPE OPS — 📢 스태프 무전 & 대기 상황판 */
(function (global) {
  'use strict';

  const AREA_NAMES = ['칠판', '사물함 12', '교탁 / 책장', '귀신의 관', '폐교 구역', '최종 도어락'];
  const QUICK = ['다음 팀 입장 준비', '방 정리 완료', '잠깐 대기요', '힌트/도움 필요'];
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
    online: 1
  };

  let root = null;
  let bus = null;
  let rafId = 0;
  let uiTimer = 0;
  let recog = null;
  let holdTimer = 0;
  let checks = [false, false, false, false];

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
    st.nick = EO.store.get('staffNick', '') || '';
    checks = loadChecks();
    st.clues = loadClues();
    root.innerHTML = template();
    document.body.classList.add('staff-body');
    wire();
    startBus();
    renderAll();
    tick();
    uiTimer = setInterval(renderLive, 1000);
    EO.Wake.auto();
  }

  function template() {
    return '' +
    '<div class="staff">' +
      '<header class="staff-top">' +
        '<div class="brand"><b>ESCAPE</b><i>OPS</i><em>스태프 무전</em></div>' +
        '<span class="staff-room" id="staffRoom">' + st.room + '</span>' +
        '<input id="nickInput" class="staff-nick" placeholder="닉네임 (예: 복도)" maxlength="10" autocomplete="off" aria-label="스태프 닉네임">' +
        '<button class="btn btn-sm btn-ghost" id="btnQrShare">📱 QR 공유</button>' +
        '<button class="btn btn-sm btn-ghost" id="btnListen">🔊 무전 듣기 켜기</button>' +
        '<span class="staff-link" id="staffLink"><i class="dot"></i>연결 중</span>' +
      '</header>' +

      '<main class="staff-main">' +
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
          '<div class="staff-row">' +
            '<input id="radioText" class="staff-input" placeholder="직접 메시지 무전" maxlength="80">' +
            '<button class="btn btn-sm btn-blood" id="btnRadioSend">전송</button>' +
          '</div>' +
          '<ul class="radio-log" id="radioLog"><li class="radio-empty">무전 기록이 여기에 쌓여요</li></ul>' +
        '</section>' +
      '</main>' +
    '</div>';
  }

  function wire() {
    const $ = EO.$;
    const nick = $('#nickInput');
    nick.value = st.nick;
    nick.addEventListener('input', () => {
      st.nick = nick.value.trim().slice(0, 10);
      EO.store.set('staffNick', st.nick);
      if (bus) bus.payload = { label: st.nick || '스태프' };
    });

    // 🎧 스피커 연결 확인 (눈에 띄는 버튼)
    $('#btnSpeaker').addEventListener('click', () => {
      armStaff('auto');
      EO.Sound.testSpeaker('스태프 스피커 확인');
    });

    // 📱 QR 공유 — 관제실을 거치지 않고 폰/TV/스태프 접속 QR을 바로 띄운다
    $('#btnQrShare').addEventListener('click', () => {
      EO.shareQr(st.room);
      global.__EO_STAFF_QR = Date.now();
    });

    // ✅ 다음 팀 준비 점검 체크리스트
    EO.$$('[data-check]').forEach((cb) => {
      cb.checked = !!checks[cb.dataset.check];
      cb.addEventListener('change', () => {
        checks[cb.dataset.check] = cb.checked;
        saveChecks();
        renderChecks();
      });
    });
    $('#btnTeamReady').addEventListener('click', teamReady);
    renderChecks();


    EO.$$('[data-wait]').forEach((b) => {
      b.addEventListener('click', () => bumpWait(b.dataset.wait, parseInt(b.dataset.delta, 10)));
    });

    // 🚨 단체 호출 — 관제실·스태프·폰·TV 전부에 동시 알람
    $('#btnPageAll').addEventListener('click', () => {
      armStaff('auto');
      const from = st.nick || '스태프';
      EO.Alarm.fire(from);
      bus.pub('s', { k: 'page_all', from: from });
      pushRadio({ id: 'p' + Date.now().toString(36), kind: 'call', text: '전체 호출', from: from, at: Date.now(), dir: 'out' });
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

  /* ---------------- 버스 ---------------- */

  function startBus() {
    bus = EO.Bus;
    bus.payload = { label: st.nick || '스태프' };
    bus.on('status', onStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('stf', onRadio);
    bus.on('up', () => {
      bus.payload = { label: st.nick || '스태프' };
      bus.pub('s', { k: 'hello', role: 'staff' });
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
    if (msg.k === 'timer') {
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

  function renderOnline() {
    const now = Date.now();
    const roles = {};
    Object.keys(st.devices).forEach((cid) => {
      const d = st.devices[cid];
      if (now - d.at > 15000) return;
      roles[d.role] = true;
    });
    const n = Object.keys(roles).length;
    st.online = n || 1;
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
  }

  function renderLive() {
    renderTimer();
    renderOnline();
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
      EO.toast('녹음이 비었어요 · 다시 시도해 주세요', { tone: 'warn' });
    };
    EO.Radio.start().then((ok) => {
      if (!ok) { startRecognition(); return; }
      setPtt(true, '0.0s');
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
    if (EO.Radio.active) EO.Radio.stop();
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
    if (!msg || msg.k !== 'radio') return;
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
    stopTalk();
    document.removeEventListener('pointerdown', onAnyPointer, true);
    document.removeEventListener('keydown', onAnyKey, true);
    if (recog) { try { recog.abort(); } catch (e) { /* 무시 */ } recog = null; }
    document.body.classList.remove('staff-body');
  }

  global.EO = global.EO || {};
  global.EO.Staff = { mount, unmount, state: st };
})(window);
