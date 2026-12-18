/* ESCAPE OPS — 진입 라우터 */
(function (global) {
  'use strict';

  const MODES = {
    control: { title: '관제실', fn: () => EO.Control },
    cam1: { title: 'CAM 1', fn: () => EO.Cam, cam: 1 },
    cam2: { title: 'CAM 2', fn: () => EO.Cam, cam: 2 },
    cam3: { title: 'CAM 3', fn: () => EO.Cam, cam: 3 },
    cam4: { title: 'CAM 4', fn: () => EO.Cam, cam: 4 },
    cam5: { title: 'CAM 5', fn: () => EO.Cam, cam: 5 },
    tv: { title: 'TV 디스플레이', fn: () => EO.Tv },
    staff: { title: '스태프 무전', fn: () => EO.Staff },
    comm: { title: '스태프 연락 전용', fn: () => EO.Comm },
    clue: { title: '단서 기록', fn: () => EO.Clue },
    drawer: { title: '서랍 폰', fn: () => EO.Drawer }
  };

  const q = new URLSearchParams(location.search);
  const mode = (q.get('mode') || '').toLowerCase();
  const clueId = Math.max(1, parseInt(q.get('id') || '1', 10) || 1);
  const room = EO.normalizeRoom(q.get('room') || EO.store.get('room', 'ROOM-1026')) || 'ROOM-1026';
  EO.store.set('room', room);

  const app = document.getElementById('app');
  const landing = document.getElementById('landing');

  // 관제실 관리자 비밀번호
  const CTL_PIN = '102613';
  const AUTH_KEY = 'eo_ctl_auth_';

  function isCtlAuthed(room) {
    try { return sessionStorage.getItem(AUTH_KEY + room) === '1'; } catch (e) { return false; }
  }

  function setCtlAuthed(room) {
    try { sessionStorage.setItem(AUTH_KEY + room, '1'); } catch (e) { /* 무시 */ }
  }

  /* ---------------- 🔐 얼굴 인증 (2단계 잠금) ----------------
   * 아이폰·아이패드 Safari  → WebAuthn Face ID (platform authenticator)
   * 인앱 브라우저·기타      → 전면 카메라 얼굴 특징 벡터 (8x8 밝기/윤곽 정규화, 코사인 0.88 이상)
   * 등록은 기기별 1회. 한 번 등록하면(eo_ctl_face_enabled_<room> = '1') PIN 만으로는 열리지 않는다.
   */

  const FACE_KEY = 'eo_ctl_face_';
  const FACE_ON = 'eo_ctl_face_enabled_';
  const FACE_METHOD = 'eo_ctl_face_method_';
  const FACE_CRED = 'eo_ctl_face_cred_';
  const FACE_AT = 'eo_ctl_face_at_';
  const FACE_THRESHOLD = 0.88;
  const FACE_SCAN_MS = 1500;
  const FACE_GRID = 8;

  function localGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function localSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 무시 */ } }
  function localDel(k) { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } }
  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  // 영상 중앙(얼굴 영역)을 8x8 밝기로 줄이고 평균·크기를 정규화한다
  function faceVector(video) {
    const vw = video.videoWidth || 0;
    const vh = video.videoHeight || 0;
    if (!vw || !vh) return null;
    if (!faceVector.canvas) faceVector.canvas = document.createElement('canvas');
    const c = faceVector.canvas;
    c.width = FACE_GRID;
    c.height = FACE_GRID;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, vw * 0.2, vh * 0.15, vw * 0.6, vh * 0.7, 0, 0, FACE_GRID, FACE_GRID);
    let d;
    try { d = ctx.getImageData(0, 0, FACE_GRID, FACE_GRID).data; } catch (e) { return null; }
    const raw = [];
    for (let i = 0; i < d.length; i += 4) raw.push((d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255);
    const n = raw.length;
    let mean = 0;
    raw.forEach((v) => { mean += v; });
    mean /= n;
    let spread = 0;
    raw.forEach((v) => { spread += (v - mean) * (v - mean); });
    spread = Math.sqrt(spread / n);
    // 너무 어둡거나 밋밋한 화면(손가락·벽)은 얼굴로 보지 않는다
    if (mean < 0.06 || spread < 0.02) return { vec: null, flat: true, mean: mean, spread: spread };
    const out = raw.map((v) => v - mean);
    let norm = 0;
    out.forEach((v) => { norm += v * v; });
    norm = Math.sqrt(norm);
    if (norm < 1e-6) return { vec: null, flat: true, mean: mean, spread: spread };
    return { vec: out.map((v) => v / norm), flat: false, mean: mean, spread: spread };
  }

  function cosine(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
    let dot = 0;
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot;
  }

  function averageVector(list) {
    if (!list.length) return null;
    const n = list[0].length;
    const out = new Array(n).fill(0);
    list.forEach((v) => { for (let i = 0; i < n; i++) out[i] += v[i]; });
    let norm = 0;
    for (let i = 0; i < n; i++) { out[i] /= list.length; norm += out[i] * out[i]; }
    norm = Math.sqrt(norm);
    if (norm < 1e-6) return null;
    return out.map((v) => v / norm);
  }

  function loadFaceVector(room) {
    try {
      const v = JSON.parse(localGet(FACE_KEY + room) || 'null');
      return Array.isArray(v) && v.length === FACE_GRID * FACE_GRID ? v : null;
    } catch (e) { return null; }
  }

  function b64Url(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function unb64Url(str) {
    const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }

  async function webauthnAvailable() {
    try {
      if (!global.PublicKeyCredential) return false;
      if (!navigator.credentials || !navigator.credentials.create) return false;
      if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') return false;
      return !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch (e) { return false; }
  }

  function cameraAvailable() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  function faceErr(e, fallback) {
    const n = String((e && e.name) || '');
    if (n === 'NotAllowedError' || n === 'SecurityError') return new Error('얼굴 인증이 취소되었거나 권한이 거부됐어요');
    if (n === 'InvalidStateError') return new Error('이 기기에 이미 등록된 얼굴이 있어요 · 등록 해제 후 다시 시도해 주세요');
    if (n === 'NotSupportedError') return new Error('이 브라우저는 얼굴 인증을 지원하지 않아요 · 카메라 방식을 써 주세요');
    return new Error((e && e.message) || fallback);
  }

  async function openFaceCamera() {
    if (!cameraAvailable()) throw new Error('이 브라우저에서는 카메라를 쓸 수 없어요');
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 640 } }
      });
    } catch (e) {
      const n = String((e && e.name) || '');
      if (n === 'NotAllowedError' || n === 'SecurityError') throw new Error('카메라 권한이 필요해요 · 카메라 허용을 눌러 주세요');
      if (n === 'NotFoundError' || n === 'OverconstrainedError') throw new Error('전면 카메라를 찾지 못했어요');
      if (n === 'NotReadableError') throw new Error('카메라가 다른 앱에서 쓰이는 중이에요 · 잠시 뒤 다시 시도해 주세요');
      throw e;
    }
  }

  function stopStream(stream) {
    if (!stream) return;
    try { stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* 무시 */ }
  }

  async function attachVideo(video, stream) {
    video.srcObject = stream;
    video.muted = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    try { await Promise.race([video.play(), sleep(2500)]); } catch (e) { /* 자동재생 실패는 무시하고 프레임을 기다린다 */ }
    const t0 = Date.now();
    while (Date.now() - t0 < 4000) {
      if (video.videoWidth > 0) return true;
      await sleep(80);
    }
    return video.videoWidth > 0;
  }

  const Face = {
    enabled(room) { return localGet(FACE_ON + room) === '1'; },
    method(room) { return localGet(FACE_METHOD + room) || 'camera'; },
    at(room) { return Number(localGet(FACE_AT + room) || 0); },
    reset(room) {
      [FACE_KEY, FACE_ON, FACE_METHOD, FACE_CRED, FACE_AT].forEach((k) => localDel(k + room));
      global.__EO_FACE_RESET = { room: room, at: Date.now() };
    },
    async detect() {
      if (Face._detected) return Face._detected;
      const ok = await webauthnAvailable();
      Face._detected = ok ? 'webauthn' : 'camera';
      return Face._detected;
    },
    // 카메라 등록 — 1.4초 동안 프레임을 모아 평균 특징 벡터를 저장
    async enrollCamera(room, video, status) {
      const stream = await openFaceCamera();
      const ok = await attachVideo(video, stream);
      if (!ok) { stopStream(stream); throw new Error('카메라 화면을 열 수 없어요'); }
      const list = [];
      const t0 = Date.now();
      while (Date.now() - t0 < 1400) {
        const f = faceVector(video);
        if (f && f.vec) {
          list.push(f.vec);
          if (status) status('얼굴을 잡는 중… ' + Math.min(100, Math.round(((Date.now() - t0) / 1400) * 100)) + '%');
        } else if (status) status('얼굴이 잘 보이게 비춰 주세요');
        await sleep(90);
      }
      stopStream(stream);
      const avg = averageVector(list);
      if (!avg) throw new Error('얼굴을 찾지 못했어요 · 밝은 곳에서 다시 시도해 주세요');
      localSet(FACE_KEY + room, JSON.stringify(avg));
      localSet(FACE_METHOD + room, 'camera');
      localSet(FACE_ON + room, '1');
      localSet(FACE_AT + room, String(Date.now()));
      global.__EO_FACE_ENROLLED = { room: room, method: 'camera', frames: list.length, at: Date.now() };
      return { method: 'camera', frames: list.length };
    },
    // 카메라 인증 — 1.5초 스캔, 코사인 유사도 0.88 이상이면 통과
    async verifyCamera(room, video, status) {
      const stored = loadFaceVector(room);
      if (!stored) throw new Error('등록된 얼굴이 없어요');
      const stream = await openFaceCamera();
      const ok = await attachVideo(video, stream);
      if (!ok) { stopStream(stream); throw new Error('카메라 화면을 열 수 없어요'); }
      let best = 0;
      let frames = 0;
      const t0 = Date.now();
      while (Date.now() - t0 < FACE_SCAN_MS) {
        const f = faceVector(video);
        if (f && f.vec) {
          frames++;
          best = Math.max(best, cosine(stored, f.vec));
          if (status) status('얼굴 확인 중… ' + Math.round(Math.min(1, (Date.now() - t0) / FACE_SCAN_MS) * 100) + '%');
          if (best >= FACE_THRESHOLD) break;
        } else if (status) {
          status('얼굴이 잘 보이게 비춰 주세요');
        }
        await sleep(90);
      }
      stopStream(stream);
      const pass = frames > 0 && best >= FACE_THRESHOLD;
      global.__EO_FACE_CHECK = { room: room, method: 'camera', score: Math.round(best * 1000) / 1000, frames: frames, pass: pass, at: Date.now() };
      if (!pass) throw new Error(frames ? '얼굴이 등록된 얼굴과 달라요 (유사도 ' + best.toFixed(2) + ')' : '얼굴을 찾지 못했어요');
      return { score: best, frames: frames };
    },
    async enrollWebauthn(room) {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge: challenge,
          rp: { id: location.hostname, name: 'ESCAPE OPS' },
          user: { id: userId, name: 'escape-' + (room || 'room'), displayName: '관제실 관리자' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
          timeout: 60000,
          attestation: 'none'
        }
      });
      if (!cred) throw new Error('Face ID 등록이 취소되었습니다');
      localSet(FACE_CRED + room, b64Url(cred.rawId));
      localSet(FACE_METHOD + room, 'webauthn');
      localSet(FACE_ON + room, '1');
      localSet(FACE_AT + room, String(Date.now()));
      global.__EO_FACE_ENROLLED = { room: room, method: 'webauthn', at: Date.now() };
      return { method: 'webauthn' };
    },
    async verifyWebauthn(room) {
      const id = localGet(FACE_CRED + room);
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const publicKey = { challenge: challenge, timeout: 60000, userVerification: 'required', rpId: location.hostname };
      if (id) publicKey.allowCredentials = [{ type: 'public-key', id: unb64Url(id) }];
      const res = await navigator.credentials.get({ publicKey: publicKey });
      const pass = !!res;
      global.__EO_FACE_CHECK = { room: room, method: 'webauthn', pass: pass, at: Date.now() };
      if (!pass) throw new Error('Face ID 인증에 실패했어요');
      return { pass: true };
    },
    openSetup(room) {
      const box = document.createElement('div');
      box.className = 'face-setup';
      const m = EO.modal('🔐 얼굴 잠금 설정', box);
      renderFaceSetup(box, room, m);
    }
  };

  EO.Face = Face;

  /* ---------------- 🔒 관제실 잠금 화면 (1단계 PIN → 2단계 얼굴 인증) ---------------- */

  function brandHtml(tag) {
    return '<div class="lock-brand"><b>ESCAPE</b><i>OPS</i><em>' + (tag || '관제실') + '</em></div>';
  }

  function lockShell(inner) {
    const card = document.getElementById('lockCard');
    if (!card) return;
    card.classList.remove('shake');
    card.innerHTML = inner;
  }

  function lockStage(stage, room) {
    global.__EO_FACE_STAGE = stage;
    global.__EO_READY = { mode: 'control', room: room, locked: true, stage: stage };
  }

  function mountCtlLock(room) {
    lockStage('pin', room);
    app.innerHTML = '' +
      '<div class="ctl-lock">' +
        '<div class="lock-card" id="lockCard"></div>' +
      '</div>';
    lockPin(room);
  }

  // 1단계 — 비밀번호 6자리
  function lockPin(room) {
    lockStage('pin', room);
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '확인'];
    lockShell(brandHtml('관제실') +
      '<h2>관리자 잠금</h2>' +
      '<p class="lock-sub">ROOM ' + room + ' · 비밀번호 6자리</p>' +
      '<input id="ctlPin" class="lock-pin" type="password" inputmode="numeric" pattern="[0-9]*"' +
        ' maxlength="6" autocomplete="off" spellcheck="false" aria-label="관리자 비밀번호" placeholder="••••••">' +
      '<div class="lock-msg" id="lockMsg" role="status" aria-live="polite"></div>' +
      '<div class="lock-pad" id="lockPad">' +
        keys.map((k) => '<button class="lock-key' + (k === '확인' ? ' ok' : '') + '" data-key="' + k + '">' + k + '</button>').join('') +
      '</div>' +
      '<button class="btn btn-blood lock-go" id="ctlPinGo">다음 단계 →</button>' +
      '<div class="lock-step" id="lockStep">🔐 1단계 비밀번호 · 2단계 얼굴 인증</div>' +
      '<a class="lock-back" href="' + EO.baseUrl() + '">← 처음으로</a>');

    const pin = document.getElementById('ctlPin');
    const msg = document.getElementById('lockMsg');
    const card = document.getElementById('lockCard');

    function fail(text) {
      msg.textContent = text || '비밀번호가 틀렸어요';
      msg.className = 'lock-msg bad';
      pin.value = '';
      card.classList.add('shake');
      setTimeout(() => card.classList.remove('shake'), 600);
      try { pin.focus(); } catch (e) { /* 무시 */ }
      if (navigator.vibrate) { try { navigator.vibrate([40, 60, 40]); } catch (e) { /* 무시 */ } }
    }

    function submit() {
      const v = String(pin.value || '').trim();
      if (!v) { msg.textContent = '비밀번호를 입력해 주세요'; msg.className = 'lock-msg bad'; return; }
      if (v !== CTL_PIN) { fail(); return; }
      msg.textContent = '';
      global.__EO_PIN_OK = { room: room, at: Date.now() };
      lockAfterPin(room);
    }

    document.getElementById('ctlPinGo').addEventListener('click', submit);
    document.getElementById('lockPad').addEventListener('click', (e) => {
      const b = e.target.closest('[data-key]');
      if (!b) return;
      const k = b.dataset.key;
      if (k === '⌫') { pin.value = pin.value.slice(0, -1); msg.textContent = ''; msg.className = 'lock-msg'; }
      else if (k === '확인') submit();
      else if (pin.value.length < 6) { pin.value += k; msg.textContent = ''; msg.className = 'lock-msg'; }
      try { pin.focus(); } catch (e) { /* 무시 */ }
    });
    pin.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
    setTimeout(() => { try { pin.focus(); } catch (e) { /* 무시 */ } }, 200);
  }

  // 2단계 진입 — 등록되어 있으면 인증, 아니면 등록 안내
  function lockAfterPin(room) {
    if (Face.enabled(room)) { lockVerify(room); return; }
    lockEnroll(room);
  }

  function enterControl(room) {
    setCtlAuthed(room);
    app.innerHTML = '';
    EO.Control.mount(app, { room: room });
    global.__EO_READY = { mode: 'control', room: room, locked: false, stage: 'done' };
    global.__EO_FACE_STAGE = 'done';
  }

  // 2-A. 이미 등록된 기기 — 반드시 얼굴 인증을 통과해야 열린다
  function lockVerify(room) {
    lockStage('verify', room);
    const method = Face.method(room);
    const bio = method === 'webauthn';
    lockShell(brandHtml('관제실') +
      '<h2>🔐 얼굴 인증</h2>' +
      '<p class="lock-sub">비밀번호 확인 완료 · ' + (bio ? 'Face ID로 본인 확인' : '얼굴을 비춰 주세요') + '</p>' +
      '<div class="lock-face" id="lockFace">' +
        (bio
          ? '<div class="lock-face-ic" id="lockFaceIcon">🔐</div>'
          : '<video id="lockFaceVideo" class="lock-video" autoplay playsinline muted></video>') +
      '</div>' +
      '<div class="lock-msg" id="lockFaceMsg">' + (bio ? 'Face ID 인증을 시작합니다…' : '카메라를 준비하고 있어요…') + '</div>' +
      '<button class="btn btn-blood lock-go" id="lockFaceGo">' + (bio ? '🔐 Face ID로 인증' : '📷 다시 인증') + '</button>' +
      '<button class="btn btn-ghost btn-sm lock-back-btn" id="lockFaceBack">← 비밀번호 다시 입력</button>');

    const msg = document.getElementById('lockFaceMsg');
    const goBtn = document.getElementById('lockFaceGo');
    const video = document.getElementById('lockFaceVideo');
    let busy = false;

    function status(text, bad) {
      if (!msg) return;
      msg.textContent = text;
      msg.className = 'lock-msg' + (bad ? ' bad' : '');
    }

    async function run() {
      if (busy) return;
      busy = true;
      goBtn.disabled = true;
      try {
        if (bio) await Face.verifyWebauthn(room);
        else await Face.verifyCamera(room, video, status);
        status('✅ 인증 완료 · 관제실을 엽니다');
        global.__EO_FACE_OK = { room: room, method: method, at: Date.now() };
        setTimeout(() => enterControl(room), 180);
      } catch (e) {
        status('❌ ' + faceErr(e, '인증에 실패했어요').message + ' · 다시 시도해 주세요', true);
        global.__EO_FACE_FAIL = { room: room, method: method, at: Date.now() };
        if (navigator.vibrate) { try { navigator.vibrate([40, 60, 40]); } catch (err) { /* 무시 */ } }
      } finally {
        busy = false;
        goBtn.disabled = false;
      }
    }

    goBtn.addEventListener('click', run);
    document.getElementById('lockFaceBack').addEventListener('click', () => mountCtlLock(room));
    // 카메라 방식만 바로 스캔을 시작한다 (Face ID 는 탭(사용자 제스처)이 있어야 창이 뜬다)
    if (!bio) setTimeout(run, 260);
    else status('🔐 아래 버튼을 누르면 아이폰 Face ID 창이 떠요');
  }

  // 2-B. 아직 등록 전 — 이번만 PIN으로 입장하거나 지금 등록
  function lockEnroll(room, opts) {
    opts = opts || {};
    lockStage('enroll', room);
    const inLock = opts.from !== 'setup';
    lockShell(brandHtml('관제실') +
      '<h2>🔐 얼굴 인증 설정</h2>' +
      '<p class="lock-sub">비밀번호 확인 완료 · 이 기기에서는 한 번만 등록하면<br>다음부터 <b>비밀번호 + 얼굴 인증</b>으로 열립니다</p>' +
      '<div class="lock-methods" id="lockMethods">' +
        '<button type="button" class="lock-method" data-face-method="camera"><b>📷 카메라 얼굴 스캔</b>' +
          '<small>인앱 브라우저 · 모든 기기</small></button>' +
        '<button type="button" class="lock-method" data-face-method="webauthn"><b>🔐 Face ID</b>' +
          '<small>아이폰 · 아이패드 Safari</small></button>' +
      '</div>' +
      '<div class="lock-face" id="lockFace" hidden>' +
        '<video id="lockFaceVideo" class="lock-video" autoplay playsinline muted></video>' +
      '</div>' +
      '<div class="lock-msg" id="lockFaceMsg"></div>' +
      '<button class="btn btn-blood lock-go" id="lockFaceEnroll">지금 등록하기</button>' +
      (inLock ? '<button class="btn btn-ghost btn-sm lock-back-btn" id="lockFaceSkip">이번엔 비밀번호만으로 입장</button>' : '') +
      (inLock ? '<a class="lock-back" href="' + EO.baseUrl() + '">← 처음으로</a>' : ''));

    const msg = document.getElementById('lockFaceMsg');
    const video = document.getElementById('lockFaceVideo');
    const faceBox = document.getElementById('lockFace');
    const goBtn = document.getElementById('lockFaceEnroll');
    let method = 'camera';
    let busy = false;

    function select(m) {
      method = m;
      document.querySelectorAll('#lockMethods [data-face-method]').forEach((b) => {
        b.classList.toggle('on', b.dataset.faceMethod === m);
      });
      if (faceBox) faceBox.hidden = true;
      if (msg) { msg.textContent = m === 'webauthn' ? 'Face ID 등록을 누르면 아이폰 Face ID 창이 떠요' : '등록을 누르면 전면 카메라로 얼굴을 1.4초 스캔해요'; msg.className = 'lock-msg'; }
    }

    document.querySelectorAll('#lockMethods [data-face-method]').forEach((b) => {
      b.addEventListener('click', () => select(b.dataset.faceMethod));
    });
    select('camera');

    // 환경에 맞는 방식을 추천 (아이폰 Safari → Face ID)
    Face.detect().then((m) => {
      select(m);
      const b = document.querySelector('#lockMethods [data-face-method="' + m + '"]');
      if (b && !b.querySelector('.lock-rec')) {
        const tag = document.createElement('i');
        tag.className = 'lock-rec';
        tag.textContent = '추천';
        b.appendChild(tag);
      }
    });

    const skip = document.getElementById('lockFaceSkip');
    if (skip) {
      skip.addEventListener('click', () => {
        EO.toast('비밀번호만으로 입장했어요 · 얼굴 인증은 [🔐 얼굴 잠금]에서 등록할 수 있어요', { ms: 3600 });
        global.__EO_FACE_SKIPPED = { room: room, at: Date.now() };
        enterControl(room);
      });
    }

    async function enroll() {
      if (busy) return;
      busy = true;
      goBtn.disabled = true;
      const status = (t, bad) => { if (msg) { msg.textContent = t; msg.className = 'lock-msg' + (bad ? ' bad' : ''); } };
      try {
        if (method === 'webauthn') {
          status('Face ID 등록 중…');
          await Face.enrollWebauthn(room);
        } else {
          if (faceBox) faceBox.hidden = false;
          status('전면 카메라로 얼굴을 등록해요 · 잠시 정면을 봐 주세요');
          await Face.enrollCamera(room, video, status);
        }
        status('✅ 얼굴 인증을 등록했어요');
        setTimeout(() => enterControl(room), 220);
      } catch (e) {
        status('❌ ' + faceErr(e, '등록하지 못했어요').message + ' · 다시 시도해 주세요', true);
      } finally {
        busy = false;
        goBtn.disabled = false;
      }
    }

    goBtn.addEventListener('click', enroll);
  }

  // 관제실 상단 [🔐 얼굴 잠금] — 언제든 등록·재등록·해제
  function renderFaceSetup(box, room, modalEl) {
    const on = Face.enabled(room);
    const method = Face.method(room);
    const at = Face.at(room);
    const when = at ? new Date(at) : null;
    box.innerHTML =
      '<p class="face-state' + (on ? ' on' : '') + '">' +
        (on
          ? '✅ 등록됨 · ' + (method === 'webauthn' ? 'Face ID' : '카메라 얼굴') +
            (when ? ' · ' + when.toLocaleDateString() + ' ' + String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0') : '')
          : '⚪ 아직 등록되지 않았어요 · 지금 등록하면 다음부터 비밀번호 + 얼굴 인증으로 열립니다') +
      '</p>' +
      '<div class="lock-methods" id="faceSetupMethods">' +
        '<button type="button" class="lock-method" data-face-method="camera"><b>📷 카메라 얼굴 스캔</b>' +
          '<small>인앱 브라우저 · 모든 기기</small></button>' +
        '<button type="button" class="lock-method" data-face-method="webauthn"><b>🔐 Face ID</b>' +
          '<small>아이폰 · 아이패드 Safari</small></button>' +
      '</div>' +
      '<div class="lock-face" id="faceSetupCam" hidden>' +
        '<video id="faceSetupVideo" class="lock-video" autoplay playsinline muted></video>' +
      '</div>' +
      '<div class="lock-msg" id="faceSetupMsg"></div>' +
      '<div class="face-setup-btns">' +
        '<button class="btn btn-blood btn-sm" id="faceSetupGo">' + (on ? '새로 등록하기' : '지금 등록하기') + '</button>' +
        (on ? '<button class="btn btn-ghost btn-sm" id="faceSetupReset">등록 해제</button>' : '') +
      '</div>' +
      '<p class="face-setup-tip">등록하면 이 기기에서는 비밀번호(<b>' + CTL_PIN + '</b>)만으로는 관제실이 열리지 않고, 얼굴 인증까지 통과해야 열립니다.</p>';

    const msg = box.querySelector('#faceSetupMsg');
    const cam = box.querySelector('#faceSetupCam');
    const video = box.querySelector('#faceSetupVideo');
    const go = box.querySelector('#faceSetupGo');
    let pick = method || 'camera';
    let busy = false;

    function status(t, bad) {
      if (!msg) return;
      msg.textContent = t;
      msg.className = 'lock-msg' + (bad ? ' bad' : '');
    }

    function select(m) {
      pick = m;
      box.querySelectorAll('[data-face-method]').forEach((b) => b.classList.toggle('on', b.dataset.faceMethod === m));
      if (cam) cam.hidden = true;
    }
    box.querySelectorAll('[data-face-method]').forEach((b) => {
      b.addEventListener('click', () => select(b.dataset.faceMethod));
    });
    select(pick);

    go.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      go.disabled = true;
      try {
        if (pick === 'webauthn') {
          status('Face ID 등록 중…');
          await Face.enrollWebauthn(room);
        } else {
          if (cam) cam.hidden = false;
          status('전면 카메라로 얼굴을 등록해요 · 잠시 정면을 봐 주세요');
          await Face.enrollCamera(room, video, status);
        }
        EO.toast('🔐 얼굴 인증을 등록했어요 · 다음부터 얼굴 인증까지 통과해야 열립니다', { ms: 4000 });
        renderFaceSetup(box, room, modalEl);
      } catch (e) {
        status('❌ ' + faceErr(e, '등록하지 못했어요').message, true);
      } finally {
        busy = false;
      }
    });

    const reset = box.querySelector('#faceSetupReset');
    if (reset) {
      reset.addEventListener('click', () => {
        Face.reset(room);
        EO.toast('얼굴 잠금을 해제했어요 · 다시 비밀번호만으로 열립니다', { ms: 3600 });
        renderFaceSetup(box, room, modalEl);
      });
    }
  }

  if (MODES[mode]) {
    if (landing) landing.hidden = true;
    app.hidden = false;
    document.body.classList.add('mode-' + mode);
    document.title = 'ESCAPE OPS · ' + MODES[mode].title + ' · ' + room;
    if (mode === 'control' && !isCtlAuthed(room)) {
      mountCtlLock(room);
    } else {
      const mod = MODES[mode].fn();
      mod.mount(app, { room, cam: MODES[mode].cam, clue: clueId });
      global.__EO_READY = { mode, room, locked: false, clue: clueId };
    }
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
