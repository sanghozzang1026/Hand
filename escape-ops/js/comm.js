/* ESCAPE OPS — 💬 스태프 연락 전용 (카메라 없이 연락만)
 *
 * 역할 분리 (사용자 지시 2026-12-15):
 *   ?mode=cam1~5  = 순수 CCTV (영상 촬영·송출·움직임 감지). 비상/호출/연락 UI 없음.
 *   ?mode=staff   = 현장 상황판 + 무전 + 캠 모니터
 *   ?mode=comm    = 이 화면. 카메라 권한을 절대 요청하지 않고 연락(지시·답장·무전·호출·승인)만 한다.
 *
 * - 입장: 닉네임 + 룸 코드 → 관제실 승인(JOIN_REQ/RES) · 재입장 세션 유지 (staff.js 와 같은 규약)
 * - 수신: 관제실(stf) 지시를 큰 카드로 표시 + 진동/알림음 + 음성 무전 재생
 * - 송신: 빠른 답장 · 자유 입력 · PTT 음성 무전 · 긴급 호출 · 예비 패닉 · 실행 승인 요청
 * - 어두운 교실용 순수 검정 위장(스텔스) 화면
 */
(function (global) {
  'use strict';

  const NICKS = ['복도 질서', '입구 안내', '소품/리셋', '내부 대기', '연락 담당'];
  const NICKS_ICON = { '복도 질서': '🚶', '입구 안내': '🧭', '소품/리셋': '🧰', '내부 대기': '⏳', '연락 담당': '💬' };
  // 현장 상태 보고 — 관제실 로그에 그대로 남는 원터치
  const STATUS = [
    { key: 'cleanup', icon: '🧹', label: '정리 완료', tone: 'good' },
    { key: 'nextteam', icon: '🟢', label: '다음 팀 준비', tone: 'good' },
    { key: 'help', icon: '🆘', label: '도움 필요', tone: 'warn' }
  ];
  // 관제실 지시를 한 번에 되돌려 보내는 빠른 답장
  const REPLY = [
    { key: 'ok', icon: '✅', label: '확인' },
    { key: 'moving', icon: '🏃', label: '이동 중' },
    { key: 'need', icon: '🆘', label: '도움 필요' },
    { key: 'ready', icon: '🟢', label: '준비 완료' }
  ];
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

  const COOKIE_ID = 'eo_staffId';
  const COOKIE_MAX = 2592000;   // 30일

  const st = {
    room: '',
    nick: '',
    staffId: '',
    approved: false,
    joinSent: 0,
    syncAt: 0,
    devices: {},
    armed: false,
    approvals: {},
    lastOrder: null,
    stealth: false,
    cameraAsked: 0,     // 테스트·검증용 — 0 이어야 한다 (카메라 권한을 요청하지 않는다)
    sent: 0,
    got: 0
  };

  let root = null;
  let bus = null;
  let joinTimer = 0;
  let beatTimer = 0;
  let pttTimer = 0;
  let uiTimer = 0;

  function mount(el, ctx) {
    root = el;
    st.room = ctx.room;
    st.approved = false;
    st.devices = {};
    st.approvals = {};
    st.lastOrder = null;
    st.stealth = false;
    st.nick = EO.store.get('staffNick', '') || '';
    st.staffId = deviceId();
    root.innerHTML = template();
    document.body.classList.add('comm-body');
    wire();
    startBus();
    renderAll();
    uiTimer = setInterval(renderLive, 1000);
    EO.Wake.auto();
    if (isLocalApproved()) enter(false);
    else openEntryGate();
    document.addEventListener('visibilitychange', onShowChange);
    global.addEventListener('pageshow', onShowPage);
    global.__EO_READY = { mode: 'comm', room: st.room, locked: false };
    global.__EO_COMM_READY = { room: st.room, staffId: st.staffId, at: Date.now() };
  }

  function template() {
    return '' +
    '<div class="comm" id="commRoot">' +
      '<header class="comm-top">' +
        '<div class="brand"><b>ESCAPE</b><i>OPS</i><em>스태프 연락</em></div>' +
        '<span class="comm-room" id="commRoom">' + esc(st.room) + '</span>' +
        '<span class="comm-nick" id="commNick">' + esc(st.nick || '닉네임 없음') + '</span>' +
        '<button type="button" class="btn btn-xs btn-ghost" id="commNickBtn" title="닉네임 변경">변경</button>' +
        '<button type="button" class="btn btn-xs btn-ghost" id="commStealthBtn" title="어두운 교실용 검정 위장">🕶 위장</button>' +
        '<span class="comm-link" id="commLink"><i class="dot"></i>연결 중</span>' +
      '</header>' +

      '<div class="comm-main" id="commMain">' +
        '<section class="comm-order" id="commOrderCard">' +
          '<div class="comm-order-k">📢 관제실 지시</div>' +
          '<div class="comm-order-text empty" id="commOrderText">아직 받은 지시가 없어요</div>' +
          '<div class="comm-order-meta" id="commOrderMeta">관제실에서 보내는 순서대로 이곳에 크게 표시됩니다</div>' +
        '</section>' +

        '<div class="comm-quick comm-status" id="commStatus">' +
          STATUS.map((s) => '<button type="button" class="staff-q status-q" data-status="' + s.key + '">' +
            s.icon + ' ' + s.label + '</button>').join('') +
        '</div>' +

        '<div class="comm-quick" id="commReply">' +
          REPLY.map((r) => '<button type="button" class="staff-q" data-reply="' + r.key + '">' +
            r.icon + ' ' + r.label + '</button>').join('') +
        '</div>' +

        '<div class="comm-row">' +
          '<input id="commText" class="staff-input" placeholder="관제실에 보낼 메시지" maxlength="80" autocomplete="off">' +
          '<button class="btn btn-sm btn-blood" id="commSend">전송</button>' +
        '</div>' +

        '<button type="button" class="comm-ptt" id="commPtt">🎙 누르고 말하기 (무전)</button>' +
        '<p class="comm-tip" id="commPttTip">꾹 누르는 동안 녹음 · 최대 12초 · 관제실과 다른 스태프에게 전송</p>' +

        '<ul class="comm-thread" id="commThread" aria-label="연락 기록"></ul>' +

        '<section class="comm-sec">' +
          '<div class="comm-sec-h"><span>🚶 복도·대기줄</span><small>누르면 바로 전송</small></div>' +
          '<div class="comm-grid" id="commOrderBtns">' +
            ORDER.map((o) => '<button type="button" class="staff-q order-q" data-order="' + o.key + '">' +
              o.icon + ' ' + o.label + '</button>').join('') +
          '</div>' +
        '</section>' +

        '<section class="comm-sec">' +
          '<div class="comm-sec-h"><span>🔔 호출</span><small>관제실·스태프 전체</small></div>' +
          '<div class="comm-grid">' +
            '<button type="button" class="btn btn-blood" id="commCall">🔔 관제실 호출</button>' +
            '<button type="button" class="btn btn-warn" id="commPanicAll">🚨 긴급 호출 (전 기기)</button>' +
          '</div>' +
        '</section>' +

        '<section class="comm-sec">' +
          '<div class="comm-sec-h"><span>⚠️ 예비 패닉 보고</span><small id="commPreState">관제실에만</small></div>' +
          '<div class="comm-grid" id="commPre">' +
            PRE_PANIC.map((p) => '<button type="button" class="prepanic-btn" data-prepanic="' + p.key + '">' +
              '<b>' + p.icon + '</b><span>' + p.label + '</span></button>').join('') +
          '</div>' +
        '</section>' +

        '<section class="comm-sec">' +
          '<div class="comm-sec-h"><span>🔐 총괄 허락이 필요한 실행</span><small id="commAprState">대기 없음</small></div>' +
          '<div class="comm-grid" id="commApr">' +
            GATED.map((g) => '<button type="button" class="approve-btn" data-approve="' + g.key + '">' +
              '<b>' + g.icon + '</b><span>' + g.label + ' 요청</span></button>').join('') +
          '</div>' +
          '<div class="apr-pending" id="commPending"></div>' +
        '</section>' +
      '</div>' +

      '<div class="comm-stealth" id="commStealth" hidden aria-label="위장 화면 · 탭하면 돌아갑니다"></div>' +
    '</div>';
  }

  function wire() {
    const $ = EO.$;
    $('#commNickBtn').addEventListener('click', openNickGate);
    $('#commStealthBtn').addEventListener('click', () => setStealth(true));
    $('#commStealth').addEventListener('click', () => setStealth(false));

    EO.$$('#commStatus [data-status]').forEach((b) => {
      b.addEventListener('click', () => {
        const s = STATUS.find((x) => x.key === b.dataset.status);
        if (s) reportStatus(s);
      });
    });
    EO.$$('#commReply [data-reply]').forEach((b) => {
      b.addEventListener('click', () => {
        const r = REPLY.find((x) => x.key === b.dataset.reply);
        if (r) sendText(r.icon + ' ' + r.label, { reply: r.key });
      });
    });
    EO.$$('#commOrderBtns [data-order]').forEach((b) => {
      b.addEventListener('click', () => {
        const o = ORDER.find((x) => x.key === b.dataset.order);
        if (o) sendText(o.icon + ' ' + o.label);
      });
    });
    $('#commSend').addEventListener('click', () => {
      const inp = $('#commText');
      const t = (inp.value || '').trim();
      if (!t) { EO.toast('보낼 메시지를 입력하세요'); inp.focus(); return; }
      sendText(t);
      inp.value = '';
    });
    $('#commText').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); $('#commSend').click(); }
    });

    $('#commCall').addEventListener('click', callControl);
    $('#commPanicAll').addEventListener('click', callAll);

    EO.$$('#commPre [data-prepanic]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = PRE_PANIC.find((x) => x.key === b.dataset.prepanic);
        if (p) sendPrePanic(p);
      });
    });
    EO.$$('#commApr [data-approve]').forEach((b) => {
      b.addEventListener('click', () => {
        const g = GATED.find((x) => x.key === b.dataset.approve);
        if (g) requestApproval(g.key, g.label);
      });
    });

    // 🎙 PTT — 누르고 있는 동안 녹음, 떼면 전송
    const ptt = $('#commPtt');
    ptt.addEventListener('pointerdown', (e) => { e.preventDefault(); startTalk(); });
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

    // 첫 터치로 오디오 잠금 해제 (무전 소리가 나도록)
    document.addEventListener('pointerdown', onAnyPointer, true);

    $('#commThread').addEventListener('click', onThreadClick);
  }

  function onAnyPointer() { arm('auto'); }

  function arm(from) {
    if (!EO.Sound || !EO.Sound.arm) return;
    EO.Sound.arm().then((ok) => {
      if (!ok) return;
      st.armed = true;
      if (from === 'listen') EO.toast('무전 소리 준비 완료');
    });
  }

  /* ---------------- 🚪 입장 승인 (staff.js 와 같은 규약) ---------------- */

  function deviceId() {
    let id = '';
    try { id = localStorage.getItem('eo.staffId') || ''; } catch (e) { id = ''; }
    if (!id) { try { id = sessionStorage.getItem('eo.staffId') || ''; } catch (e) { id = ''; } }
    if (!id) id = cookieGet(COOKIE_ID);
    if (!id) id = 'cm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    try { localStorage.setItem('eo.staffId', id); } catch (e) { /* 무시 */ }
    try { sessionStorage.setItem('eo.staffId', id); } catch (e) { /* 무시 */ }
    cookieSet(COOKIE_ID, id);
    return id;
  }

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

  function approvedKey() { return 'eo_join_ok_' + st.room; }

  function isLocalApproved() {
    const s = (EO.OpsLog ? EO.OpsLog.read(st.room) : null);
    if (s && Array.isArray(s.revokedIds) && s.revokedIds.indexOf(st.staffId) >= 0) {
      clearApprovalMarks();
      return false;
    }
    try {
      if (sessionStorage.getItem(approvedKey()) === st.staffId) return true;
      if (localStorage.getItem(approvedKey()) === st.staffId) return true;
    } catch (e) { /* 무시 */ }
    if (cookieGet(approvedKey()) === st.staffId) return true;
    return !!(s && Array.isArray(s.approvedIds) && s.approvedIds.indexOf(st.staffId) >= 0);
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
        '<div class="lock-brand"><b>ESCAPE</b><i>OPS</i><em>연락</em></div>' +
        '<h3 id="entryGateTitle">🚪 스태프 연락 입장</h3>' +
        '<p class="entry-room">ROOM ' + esc(st.room) + ' · 기기 ' + esc(st.staffId) + '</p>' +
        '<div class="entry-step" id="entryGateStepA">' +
          '<p class="entry-sub">관제실(총괄)이 <b>수락</b>하면 연락 화면이 열립니다. 닉네임을 골라 주세요.</p>' +
          '<div class="nick-chips" id="entryGateChips">' +
            NICKS.map((n) => '<button type="button" class="nick-chip" data-nick="' + n + '">' +
              (NICKS_ICON[n] || '🕵️') + ' ' + n + '</button>').join('') +
          '</div>' +
          '<div class="nick-row">' +
            '<input id="entryGateNick" class="staff-input" placeholder="직접 입력 (예: 복도)" maxlength="10" autocomplete="off" value="' + esc(st.nick || '') + '">' +
          '</div>' +
          '<button type="button" class="btn btn-blood entry-go" id="entryGateGo">입장 요청 보내기</button>' +
          '<p class="nick-err" id="entryGateMsg"></p>' +
          '<p class="entry-sub">카메라는 쓰지 않아요 · 연락만 주고받습니다</p>' +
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
    const main = EO.$('#commMain');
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
      role: 'comm',
      time: Date.now()
    });
    st.joinSent = Date.now();
    showJoinStep('B');
    const who = EO.$('#entryGateWho');
    if (who) who.textContent = nick + ' · ' + st.staffId;
    global.__EO_JOIN_SENT = { staffId: st.staffId, nick: nick, at: st.joinSent, sent: !!(bus && bus.connected) };
    if (!joinTimer) {
      let tries = 0;
      joinTimer = setInterval(() => {
        if (st.approved || tries++ > 30) { clearInterval(joinTimer); joinTimer = 0; return; }
        if (bus && bus.connected) {
          bus.pub('stf', { k: 'join_req', staffId: st.staffId, clientId: bus.clientId, nick: st.nick || nick, role: 'comm', time: Date.now() });
        }
      }, 4000);
    }
    return true;
  }

  function onJoinRes(msg) {
    if (!msg) return;
    if (msg.targetId && msg.targetId !== st.staffId) return;
    if (msg.approved) { enter(!msg.silent); return; }
    if (msg.revoked) { revokeLocal(false); return; }
    if (!st.approved) {
      showJoinStep('C');
      global.__EO_JOIN_DENIED = { staffId: st.staffId, at: Date.now() };
    }
  }

  function revokeLocal(silent) {
    st.approved = false;
    clearApprovalMarks();
    if (EO.OpsLog && EO.OpsLog.revokeStaff) EO.OpsLog.revokeStaff(st.room, st.staffId);
    if (beatTimer) { clearInterval(beatTimer); beatTimer = 0; }
    openEntryGate();
    if (!silent) EO.toast('🚫 입장 승인이 해제되었습니다 · 다시 요청해 주세요', { tone: 'warn', ms: 4200 });
    global.__EO_STAFF_REVOKED = { staffId: st.staffId, at: Date.now() };
  }

  function enter(fromApproval) {
    st.approved = true;
    closeEntryGate();
    const main = EO.$('#commMain');
    if (main) main.hidden = false;
    saveApprovalMarks();
    if (EO.OpsLog) {
      if (EO.OpsLog.approveStaff) EO.OpsLog.approveStaff(st.room, { staffId: st.staffId, nick: st.nick || '', at: Date.now() });
      else {
        const s = EO.OpsLog.read(st.room);
        if (s.approvedIds.indexOf(st.staffId) < 0) EO.OpsLog.patch(st.room, { approvedIds: [st.staffId] });
      }
    }
    renderThread();
    requestSync();
    startHeartbeat();
    if (fromApproval) {
      EO.toast('✅ 입장 승인 · 연락 화면을 열었어요', { ms: 3200 });
      EO.haptic([20, 40, 20]);
    }
    global.__EO_STAFF_ENTERED = { staffId: st.staffId, fromApproval: !!fromApproval, at: Date.now() };
    global.__EO_COMM_ENTERED = { staffId: st.staffId, nick: st.nick || '', at: Date.now() };
  }

  function requestSync() {
    if (!bus || !bus.connected) return false;
    bus.pub('s', { k: 'sync_req', from: bus.clientId, role: 'comm', staffId: st.staffId, nick: st.nick || '' });
    return true;
  }

  function startHeartbeat() {
    if (beatTimer) return;
    beatTimer = setInterval(() => {
      if (!st.approved) return;
      if (Date.now() - (st.syncAt || 0) > 6000) requestSync();
    }, 6000);
  }

  /* ---------------- 🕵️ 닉네임 ---------------- */

  function openNickGate() {
    if (EO.$('#nickGate')) return;
    const box = document.createElement('div');
    box.className = 'nick-gate';
    box.innerHTML =
      '<p class="nick-sub">연락에 표시될 이름을 골라 주세요.</p>' +
      '<div class="nick-chips" id="nickChips">' +
        NICKS.map((n) => '<button type="button" class="nick-chip" data-nick="' + n + '">' +
          (NICKS_ICON[n] || '🕵️') + ' ' + n + '</button>').join('') +
      '</div>' +
      '<div class="nick-row">' +
        '<input id="nickGateInput" class="staff-input" placeholder="직접 입력 (예: 복도)" maxlength="10" autocomplete="off" value="' + esc(st.nick || '') + '">' +
        '<button type="button" class="btn btn-blood btn-sm" id="nickGateGo">변경</button>' +
      '</div>' +
      '<p class="nick-err" id="nickGateMsg"></p>';
    const m = EO.modal('🕵️ 닉네임 변경', box);
    const inp = EO.$('#nickGateInput', m);
    EO.$$('.nick-chip', m).forEach((chip) => {
      chip.addEventListener('click', () => {
        EO.$$('.nick-chip', m).forEach((c) => c.classList.toggle('on', c === chip));
        inp.value = chip.dataset.nick;
      });
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyNick(inp.value) && m.close(); }
    });
    EO.$('#nickGateGo', m).addEventListener('click', () => { if (applyNick(inp.value)) m.close(); });
  }

  function applyNick(name, silent) {
    const v = String(name || '').trim().slice(0, 10);
    if (!v) return false;
    st.nick = v;
    EO.store.set('staffNick', v);
    global.__EO_STAFF_NICK = v;
    const el = EO.$('#commNick');
    if (el) el.textContent = v;
    if (bus) { bus.payload = { label: v }; bus.announce(); }
    if (!silent) EO.toast('🕵️ ' + v + '(으)로 변경했어요', { ms: 2200 });
    return true;
  }

  /* ---------------- 🕶 위장 ---------------- */

  function setStealth(on) {
    st.stealth = !!on;
    const s = EO.$('#commStealth');
    if (s) s.hidden = !st.stealth;
    document.body.classList.toggle('comm-stealth-on', st.stealth);
    global.__EO_COMM_STEALTH = st.stealth;
  }

  /* ---------------- 📤 송신 ---------------- */

  function nextId() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function myName() { return st.nick || '스태프'; }

  function sendText(text, extra) {
    const body = String(text || '').trim();
    if (!body) return null;
    const id = nextId();
    const msg = Object.assign({ k: 'radio', kind: 'text', text: body, from: myName(), role: 'comm', target: 'all', id: id }, extra || {});
    if (bus) bus.pub('stf', msg);
    const entry = pushLocal({ id: id, kind: 'text', text: body, from: myName(), at: Date.now(), dir: 'out' });
    EO.haptic(12);
    global.__EO_COMM_SENT = { id: id, text: body, at: entry.at };
    return entry;
  }

  // 🚨 전 기기 단체 호출 (사이렌) — 통합 채널(s)로 보내 TV·CAM·서랍까지 함께 울린다
  function callAll() {
    arm('auto');
    const id = nextId();
    if (bus) {
      bus.pub('stf', { k: 'radio', kind: 'text', text: '🚨 긴급 호출', call: true, target: 'all', from: myName(), role: 'comm', id: id });
      bus.pub('s', { k: 'page_all', from: myName() });
    }
    pushLocal({ id: id, kind: 'call', text: '🚨 긴급 호출', from: myName(), at: Date.now(), dir: 'out' });
    try { EO.Alarm.fire(myName()); } catch (e) { /* 무시 */ }
    EO.haptic([70, 60, 70]);
    global.__EO_COMM_CALL_ALL = { at: Date.now(), from: myName() };
  }

  // 🔔 관제실 호출 (알림음 + 큰 표시)
  function callControl() {
    arm('auto');
    const id = nextId();
    const body = '🔔 관제실 호출';
    if (bus) bus.pub('stf', { k: 'radio', kind: 'text', text: body, call: true, target: 'control', from: myName(), role: 'comm', id: id });
    pushLocal({ id: id, kind: 'call', text: body, from: myName(), at: Date.now(), dir: 'out' });
    EO.haptic([40, 60, 40]);
    EO.toast('🔔 관제실을 호출했어요', { ms: 2400 });
    global.__EO_COMM_CALL = { at: Date.now(), from: myName() };
  }

  // 🧹 정리 완료 · 🟢 다음 팀 준비 · 🆘 도움 필요 — 관제실에 상태 보고
  function reportStatus(s) {
    const entry = sendText(s.icon + ' ' + s.label, { status: s.key });
    if (EO.OpsLog) {
      EO.OpsLog.emit(st.room, {
        actor: myName(),
        text: '📍 현장 보고 · ' + s.icon + ' ' + s.label,
        category: s.tone === 'warn' ? 'panic' : 'staff'
      });
    }
    EO.toast(s.icon + ' ' + s.label + ' · 관제실에 보고했어요', { ms: 2600 });
    global.__EO_COMM_STATUS = { key: s.key, label: s.label, at: Date.now() };
    return entry;
  }

  function sendPrePanic(p) {
    if (bus) bus.pub('stf', { k: 'pre_panic', sender: myName(), reason: p.icon + ' ' + p.label, time: Date.now(), role: 'comm' });
    if (EO.OpsLog) EO.OpsLog.emit(st.room, {
      actor: myName(), text: '⚠️ 예비 패닉 요청 · ' + p.icon + ' ' + p.label, category: 'panic'
    });
    const el = EO.$('#commPreState');
    if (el) el.textContent = '보냄 · 대기';
    EO.toast('⚠️ 관제실에 예비 패닉을 알렸어요 · 지시를 기다리세요', { tone: 'warn', ms: 4200 });
    EO.haptic([30, 60, 30]);
    global.__EO_COMM_PRE_PANIC = { key: p.key, reason: p.icon + ' ' + p.label, at: Date.now() };
  }

  function requestApproval(key, label) {
    const reqId = 'aq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    st.approvals[reqId] = { key: key, label: label, at: Date.now() };
    if (bus) bus.pub('stf', { k: 'approval_req', reqId: reqId, actionKey: key, actionLabel: label, sender: myName(), role: 'comm', time: Date.now() });
    if (EO.OpsLog) EO.OpsLog.emit(st.room, { actor: myName(), text: '🔐 총괄 승인 요청 · ' + label, category: 'system' });
    renderApprovals();
    EO.toast('⏳ [' + label + '] 총괄 허락 대기 중...', { tone: 'warn', ms: 4200 });
    global.__EO_COMM_APPROVAL = { reqId: reqId, key: key, label: label };
  }

  function onApprovalRes(msg) {
    const p = st.approvals[msg.reqId];
    if (!p) return;
    delete st.approvals[msg.reqId];
    renderApprovals();
    const text = msg.approved
      ? '✅ [' + p.label + '] 총괄이 허락했어요'
      : '❌ [' + p.label + '] 총괄이 보류했어요';
    EO.toast(text, { tone: msg.approved ? undefined : 'warn', ms: 4200 });
    if (msg.approved) EO.Sound.play('chime');
    global.__EO_COMM_APPROVAL_RES = { reqId: msg.reqId, approved: !!msg.approved, key: p.key, label: p.label };
  }

  function renderApprovals() {
    const box = EO.$('#commPending');
    const keys = Object.keys(st.approvals);
    const s = EO.$('#commAprState');
    if (s) s.textContent = keys.length ? '대기 ' + keys.length + '건' : '대기 없음';
    if (!box) return;
    box.innerHTML = keys.map((id) => {
      const p = st.approvals[id];
      const d = new Date(p.at);
      const t = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return '<div class="apr-pending-row" data-req="' + id + '">⏳ ' + esc(p.label) +
        ' · 총괄 허락 대기 중 <time>' + t + '</time></div>';
    }).join('');
  }

  /* ---------------- 🎙 PTT ---------------- */

  function setPtt(on, label) {
    const b = EO.$('#commPtt');
    if (!b) return;
    b.classList.toggle('rec', on);
    b.textContent = on ? '● 녹음 중 · 떼면 전송 (' + label + ')' : '🎙 누르고 말하기 (무전)';
  }

  function startTalk() {
    if (EO.Radio.active) return;
    if (!EO.Radio.supported()) {
      EO.toast('이 브라우저는 녹음을 지원하지 않아요 · 메시지로 보내 주세요', { tone: 'warn' });
      return;
    }
    EO.Radio.onDone = (rec) => {
      setPtt(false, '');
      if (!rec || !rec.data) { EO.toast('녹음이 비었어요 · 다시 시도해 주세요', { tone: 'warn' }); return; }
      const id = nextId();
      if (bus) bus.pub('stf', {
        k: 'radio', kind: 'voice', mime: rec.mime, dur: rec.dur, data: rec.data,
        from: myName(), role: 'comm', target: 'all', id: id
      });
      pushLocal({ id: id, kind: 'voice', mime: rec.mime, data: rec.data, dur: rec.dur, from: myName(), at: Date.now(), dir: 'out' });
      EO.haptic([20, 40, 20]);
      global.__EO_COMM_LAST_RADIO = { mime: rec.mime, dur: rec.dur, len: rec.data.length };
    };
    EO.Radio.onFail = () => setPtt(false, '');
    EO.Radio.start().then((ok) => {
      if (!ok) { EO.toast('마이크를 열 수 없어요 · 메시지로 보내 주세요', { tone: 'warn' }); return; }
      setPtt(true, '0.0s');
      clearInterval(pttTimer);
      pttTimer = setInterval(() => {
        if (!EO.Radio.active) { clearInterval(pttTimer); return; }
        const sec = Math.round((Date.now() - EO.Radio.startedAt) / 100) / 10;
        setPtt(true, sec + 's');
      }, 100);
    }).catch(() => EO.toast('마이크 권한을 확인해 주세요', { tone: 'warn' }));
  }

  function stopTalk() {
    clearInterval(pttTimer);
    if (EO.Radio.active) EO.Radio.stop();
  }

  /* ---------------- 📥 수신 ---------------- */

  function startBus() {
    bus = EO.Bus;
    bus.payload = { label: st.nick || '스태프', kind: 'comm' };
    bus.on('status', onStatus);
    bus.on('s', onState);
    bus.on('p', onPresence);
    bus.on('stf', onStf);
    bus.on('up', () => {
      bus.payload = { label: st.nick || '스태프', kind: 'comm' };
      bus.pub('s', { k: 'hello', role: 'comm' });
      if (st.approved) requestSync();
      else if (st.joinSent) bus.pub('stf', { k: 'join_req', staffId: st.staffId, clientId: bus.clientId, nick: st.nick || '', role: 'comm', time: Date.now() });
    });
    bus.start({ room: st.room, role: 'comm', prefix: 'comm' });
  }

  function onStatus(kind) {
    const el = EO.$('#commLink');
    if (!el) return;
    if (kind === 'online') el.innerHTML = '<i class="dot on"></i>실시간 연결';
    else if (kind === 'connecting') el.innerHTML = '<i class="dot"></i>연결 중…';
    else el.innerHTML = '<i class="dot off"></i>연결 끊김 · 재시도';
  }

  function onState(msg) {
    if (!msg) return;
    if (msg.k === 'health_ping') {
      if (EO.Health && bus) {
        EO.Health.report('comm', { label: st.nick || '연락', nick: st.nick || '' }).then((rep) => {
          if (bus) bus.pub('s', Object.assign({ k: 'health_pong' }, rep));
        }).catch(() => { /* 무시 */ });
      }
      return;
    }
    if (msg.k === 'sync_state') {
      if (msg.target && bus && msg.target !== bus.clientId) return;
      applyRoomState(msg.state);
      return;
    }
    if (msg.k === 'ops_log') {
      if (msg.entry && EO.OpsLog.mergeAndSaveLog(st.room, [msg.entry]).added) renderThread();
      return;
    }
    if (msg.k === 'chat_sync') {
      if (EO.Chat.merge(st.room, msg.items)) renderThread();
      return;
    }
    if (msg.k === 'page_all') {
      EO.Alarm.fire(msg.from || '전체');
      pushLocal({ id: 'p' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'call', text: '전체 호출', from: msg.from || '무전', at: Date.now(), dir: 'in' });
      return;
    }
    if (msg.k === 'panic') {
      EO.Panic.fire(msg.from || '전체');
      pushLocal({ id: 'x' + (msg.ts || Date.now()) + (msg.cid || ''), kind: 'panic', text: '비상 정지 (PANIC)', from: msg.from || '전체', at: Date.now(), dir: 'in' });
    }
  }

  function onPresence(msg, cid) {
    st.devices[cid] = { role: msg.role, at: Date.now(), label: msg.label || '' };
  }

  function applyRoomState(state) {
    if (!state || typeof state !== 'object') return;
    st.syncAt = Date.now();
    if (Array.isArray(state.chatLogs) && state.chatLogs.length) {
      const r = EO.OpsLog.mergeAndSaveLog(st.room, state.chatLogs);
      if (r.added) renderThread();
    }
    if (Array.isArray(state.revokedIds) && state.revokedIds.indexOf(st.staffId) >= 0) {
      if (st.approved) revokeLocal(true);
      return;
    }
    if (Array.isArray(state.approvedIds) && !st.approved && state.approvedIds.indexOf(st.staffId) >= 0) enter(false);
    global.__EO_ROOM_STATE = state;
  }

  // 관제실·다른 스태프의 무전 (stf)
  function onStf(msg) {
    if (!msg || !msg.k) return;
    if (msg.k === 'join_res') { onJoinRes(msg); return; }
    if (msg.k === 'approval_res') { onApprovalRes(msg); return; }
    if (msg.k === 'approval_req') {
      if (msg.sender && msg.sender === myName()) return;
      EO.toast('🔔 ' + (msg.sender || '스태프') + ' · ' + (msg.actionLabel || '') + ' 허락을 관제실에서 기다리는 중', { ms: 3000 });
      return;
    }
    if (msg.k === 'pre_panic') {
      if (msg.sender === myName()) return;
      EO.toast('⚠️ ' + (msg.sender || '스태프') + ' · ' + (msg.reason || '예비 패닉 보고'), { tone: 'warn', ms: 3600 });
      return;
    }
    if (msg.k === 'radio') return onRadio(msg);
    // 관제실이 보내는 다른 신호(approval 등)는 조용히 무시
  }

  function onRadio(msg) {
    const from = msg.from || '무전';
    const isOut = from === myName() && msg.role === 'comm';
    if (isOut) return;   // 내가 보낸 것은 이미 로컬에 있다
    if (msg.kind === 'voice' && msg.data) {
      pushLocal({ id: msg.id, kind: 'voice', mime: msg.mime, data: msg.data, dur: msg.dur, from: from, at: Date.now(), dir: 'in' });
      EO.Sound.play('chime');
      setTimeout(() => EO.Sound.playRadio(msg.data, msg.mime), 240);
      EO.toast('🔊 ' + from + ' 음성 무전', { ms: 3000 });
      EO.haptic([30, 50, 30]);
      return;
    }
    if (msg.kind !== 'text' || !msg.text) return;
    // 관제실이 '스태프에게만' 보낸 지시(target: 'control')는 이 화면에 오지 않는다
    const entry = pushLocal({
      id: msg.id, kind: msg.call ? 'call' : 'text', text: msg.text,
      from: from, at: Date.now(), dir: 'in'
    });
    EO.Sound.play('chime');
    if (msg.call) {
      setTimeout(() => EO.Sound.play('chime'), 430);
      EO.haptic([60, 80, 60]);
      global.__EO_COMM_CALL_IN = { text: msg.text, from: from, at: Date.now() };
    } else {
      EO.haptic([30, 45, 30]);
    }
    if (msg.target === 'control') return;   // 관제실 전용 호출은 기록만 남기고 지시 카드에는 올리지 않는다
    showOrder(entry);
  }

  /* ---------------- 🖥 표시 ---------------- */

  function showOrder(entry) {
    st.lastOrder = entry;
    const box = EO.$('#commOrderCard');
    const t = EO.$('#commOrderText');
    const meta = EO.$('#commOrderMeta');
    if (t) {
      t.textContent = entry.text || '지시';
      t.classList.toggle('empty', !entry.text);
    }
    if (meta) {
      const d = new Date(entry.at || Date.now());
      const hh = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      meta.textContent = '관제실 · ' + hh + (entry.kind === 'call' ? ' · 🔔 호출' : '');
    }
    if (box) {
      box.classList.remove('hot');
      void box.offsetWidth;
      box.classList.add('hot');
      setTimeout(() => box.classList.remove('hot'), 2600);
    }
    global.__EO_COMM_ORDER = { text: entry.text || '', from: entry.from || '', at: entry.at || Date.now() };
    if (st.armed) {
      try { EO.Sound.speak(entry.kind === 'call' ? entry.text : ('지시. ' + entry.text), { rate: 1, pitch: 0.72 }); } catch (e) { /* 무시 */ }
    }
  }

  function pushLocal(entry) {
    const e = EO.Chat.add(st.room, Object.assign({ dir: 'in' }, entry));
    st.got++;
    renderThread();
    return e;
  }

  function renderThread() {
    const ul = EO.$('#commThread');
    if (!ul) return;
    const list = EO.Chat.recent(st.room, 40);
    if (!list.length) {
      ul.innerHTML = '<li class="comm-empty">아직 연락이 없어요 · 관제실 지시가 오면 여기에 쌓입니다</li>';
      return;
    }
    ul.innerHTML = list.map((r, i) => {
      const d = new Date(r.at || Date.now());
      const time = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      const body = r.kind === 'voice'
        ? '🎙 음성 무전 · ' + (Math.round((r.dur || 0) / 100) / 10) + '초'
        : (r.kind === 'call' ? '🚨 ' + esc(r.text || '호출')
          : (r.kind === 'panic' ? '🛑 ' + esc(r.text || '비상 정지') : esc(r.text || '')));
      const cls = 'comm-item' + (r.dir === 'out' ? ' out' : '') + (r.kind === 'call' ? ' call' : '');
      return '<li class="' + cls + '" data-comm="' + i + '">' +
        '<span class="from">' + esc(r.from || '') + '</span>' +
        '<span class="txt">' + body + '</span>' +
        '<time>' + time + '</time>' +
      '</li>';
    }).join('');
  }

  function onThreadClick(e) {
    const li = e.target.closest('[data-comm]');
    if (!li) return;
    const list = EO.Chat.recent(st.room, 40);
    const r = list[parseInt(li.dataset.comm, 10)];
    if (!r) return;
    if (r.kind === 'voice') {
      const data = EO.Chat.voice[r.id];
      if (data) EO.Sound.playRadio(data, r.mime);
      else EO.toast('음성은 다시 들을 수 없어요', { tone: 'warn' });
    } else {
      EO.toast((r.from || '') + ' · ' + (r.text || ''), { ms: 4000 });
    }
  }

  function renderAll() {
    renderThread();
    renderApprovals();
    const n = EO.$('#commNick');
    if (n) n.textContent = st.nick || '닉네임 없음';
  }

  function renderLive() {
    const now = Date.now();
    Object.keys(st.devices).forEach((cid) => {
      if (now - st.devices[cid].at > 20000) delete st.devices[cid];
    });
  }

  function onShowChange() {
    if (document.visibilityState === 'hidden') return;
    if (st.approved) { if (bus && bus.connected) requestSync(); }
    else if (isLocalApproved()) enter(false);
    else openEntryGate();
  }

  function onShowPage() { onShowChange(); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function unmount() {
    clearInterval(uiTimer);
    clearInterval(joinTimer);
    clearInterval(beatTimer);
    clearInterval(pttTimer);
    document.removeEventListener('visibilitychange', onShowChange);
    document.removeEventListener('pointerdown', onAnyPointer, true);
    global.removeEventListener('pageshow', onShowPage);
    stopTalk();
    if (root) root.innerHTML = '';
    document.body.classList.remove('comm-body');
    document.body.classList.remove('comm-stealth-on');
  }

  // 🎥 이 화면은 카메라를 절대 요청하지 않는다 — getUserMedia(video) 호출 자체가 없다.
  global.EO = global.EO || {};
  global.EO.Comm = { mount, unmount, state: st };
})(window);
