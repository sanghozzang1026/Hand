/* ============================================================
   👻 1-9반 방탈출 퀴즈 — app.js
   문제·정답·힌트는 quizzes.js 에서 고치면 됩니다.
   ============================================================ */
(function () {
  'use strict';

  var QUIZ = window.ESCAPE_QUIZ;
  if (!QUIZ || !Array.isArray(QUIZ.questions) || !QUIZ.questions.length) {
    document.body.innerHTML = '<p style="color:#fff;font:16px sans-serif;padding:24px">quizzes.js 를 불러오지 못했습니다.</p>';
    return;
  }

  var TOTAL = QUIZ.questions.length;
  var GHOSTS = (QUIZ.ghosts || []).map(function (g) { return typeof g === 'string' ? g : g.src; }).filter(Boolean);

  // ---- timing constants ----
  var JUMPSCARE_MS = 1600;     // 점프스케어 전체 길이
  var EARLY_DISMISS_MS = 600;  // 이 시간이 지나면 탭해서 빨리 닫을 수 있음
  var OUT_MS = 240;            // 점프스케어 페이드아웃
  var SUCCESS_MS = 1150;       // 정답 오버레이 보여주는 시간

  // ---- element helpers ----
  var $ = function (sel) { return document.querySelector(sel); };

  var screenStart = $('#screen-start');
  var screenQuiz = $('#screen-quiz');
  var screenClear = $('#screen-clear');

  var btnStart = $('#btn-start');
  var btnRestart = $('#btn-restart');

  var qNowEl = $('#q-now');
  var qTotalEl = $('#q-total');
  var timerEl = $('#timer');
  var segmentsEl = $('#segments');
  var btnSound = $('#btn-sound');
  var btnHint = $('#btn-hint');
  var hintLabelEl = $('#hint-label');
  var btnReset = $('#btn-reset');

  var stageEl = $('#stage');
  var qCard = $('#q-card');
  var qImageBtn = $('#q-image-btn');
  var qImage = $('#q-image');
  var answerForm = $('#answer-form');
  var qPromptEl = $('#q-prompt');
  var wrongBadge = $('#wrong-badge');
  var answerInput = $('#answer-input');
  var feedbackEl = $('#feedback');

  var statTime = $('#stat-time');
  var statWrong = $('#stat-wrong');
  var statHints = $('#stat-hints');
  var clearRank = $('#clear-rank');

  var jsOverlay = $('#jumpscare');
  var jsImg = $('#js-img');

  var successOverlay = $('#success');
  var okLabel = $('#ok-label');
  var okSub = $('#ok-sub');

  var hintModal = $('#hint-modal');
  var hintKicker = $('#hint-kicker');
  var hintImg = $('#hint-img');
  var hintCaption = $('#hint-caption');

  var zoomModal = $('#zoom-modal');
  var zoomScroll = $('#zoom-scroll');
  var zoomImg = $('#zoom-img');
  var zoomOutBtn = $('#zoom-out');
  var zoomInBtn = $('#zoom-in');
  var zoomCloseBtn = $('#zoom-close');

  var resetModal = $('#reset-modal');
  var btnResetCancel = $('#btn-reset-cancel');
  var btnResetOk = $('#btn-reset-ok');

  // ---- state ----
  var state = {
    screen: 'start',     // 'start' | 'quiz' | 'clear'
    idx: 0,
    wrongTotal: 0,
    wrongInQ: 0,
    hintsUsed: [],       // 이번 판에 힌트를 연 문제 id 들
    startedAt: 0,
    endedAt: 0,
    timerId: null,
    locked: false,
    soundOn: true,
    ghostDeck: [],
    lastGhost: -1
  };

  // ---- audio ----
  var scream = new Audio('assets/sfx/scream.mp3');
  scream.preload = 'auto';
  var ding = new Audio('assets/sfx/ding.mp3');
  ding.preload = 'auto';
  var audioCtx = null;
  var screamStopTimer = null;

  function ensureAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { /* noop */ }
  }

  function playScream() {
    if (!state.soundOn) return;
    try {
      clearTimeout(screamStopTimer);
      scream.pause();
      scream.currentTime = 0;
      var p = scream.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* noop */ }
    stingBoom();
  }

  function stopScream(fadeMs) {
    clearTimeout(screamStopTimer);
    screamStopTimer = setTimeout(function () {
      try { scream.pause(); scream.currentTime = 0; } catch (e) {}
    }, Math.max(0, fadeMs || 0));
  }

  /* Web Audio: 낮게 꺼지는 공포 '쿵' + 노이즈 버스트 (스킬 사운드 위에 얇게 깔림) */
  function stingBoom() {
    if (!state.soundOn || !audioCtx) return;
    try {
      var t = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 0.55);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.42, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      osc.connect(g); g.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + 0.8);

      var len = Math.floor(audioCtx.sampleRate * 0.45);
      var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        var env = 1 - i / len;
        d[i] = (Math.random() * 2 - 1) * env * env;
      }
      var src = audioCtx.createBufferSource();
      src.buffer = buf;
      var bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, t);
      bp.frequency.exponentialRampToValueAtTime(420, t + 0.42);
      bp.Q.value = 0.9;
      var ng = audioCtx.createGain();
      ng.gain.setValueAtTime(0.3, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      src.connect(bp); bp.connect(ng); ng.connect(audioCtx.destination);
      src.start(t);
    } catch (e) { /* noop */ }
  }

  /* Web Audio: 정답 공개음 (A 메이저 아르페지오) + ding.mp3 */
  function playUnlockChime() {
    if (!state.soundOn) return;
    try {
      ding.pause();
      ding.currentTime = 0;
      var p = ding.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* noop */ }
    if (!audioCtx) return;
    try {
      var t = audioCtx.currentTime;
      var notes = [440, 554.37, 659.25, 880];
      for (var i = 0; i < notes.length; i++) {
        var o = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        o.type = 'triangle';
        o.frequency.value = notes[i];
        var s = t + i * 0.065;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.16, s + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(s); o.stop(s + 0.55);
      }
    } catch (e) { /* noop */ }
  }

  // ---- helpers ----
  function curQ() { return QUIZ.questions[state.idx]; }

  function normalize(s) {
    return String(s == null ? '' : s).replace(/\s+/g, '').toUpperCase();
  }

  function isCorrect(q, raw) {
    var v = normalize(raw);
    if (!v) return false;
    for (var i = 0; i < q.answers.length; i++) {
      if (normalize(q.answers[i]) === v) return true;
    }
    return false;
  }

  function fmtTime(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(s / 60);
    var sec = s % 60;
    return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function finePointer() {
    try { return window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { return false; }
  }

  function shuffleInPlace(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  // ---- timer ----
  function tickTimer() {
    if (state.screen !== 'quiz') return;
    timerEl.textContent = fmtTime(Date.now() - state.startedAt);
  }
  function startTimer() {
    stopTimer();
    state.startedAt = Date.now();
    state.endedAt = 0;
    timerEl.textContent = '00:00';
    state.timerId = setInterval(tickTimer, 250);
  }
  function stopTimer() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    if (state.startedAt && !state.endedAt) state.endedAt = Date.now();
  }

  // ---- screens ----
  function showScreen(name) {
    state.screen = name;
    screenStart.classList.toggle('is-active', name === 'start');
    screenQuiz.classList.toggle('is-active', name === 'quiz');
    screenClear.classList.toggle('is-active', name === 'clear');
  }

  function updateSegments(doneUpTo, currentIdx) {
    var bars = segmentsEl.children;
    for (var i = 0; i < bars.length; i++) {
      bars[i].className = i <= doneUpTo ? 'done' : (i === currentIdx ? 'now' : '');
    }
  }

  // ---- modals ----
  var modals = { hint: hintModal, zoom: zoomModal, reset: resetModal };
  function anyModalOpen() {
    return !hintModal.hidden || !zoomModal.hidden || !resetModal.hidden;
  }
  function openModal(name) {
    modals[name].hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal(name) {
    var m = modals[name];
    if (!m || m.hidden) return;
    m.hidden = true;
    if (name === 'zoom') zoomW = 0;
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
    if (name === 'hint' && state.screen === 'quiz') btnHint.focus({ preventScroll: true });
    if (name === 'reset' && state.screen === 'quiz') btnReset.focus({ preventScroll: true });
  }
  function hideAllModals() {
    hintModal.hidden = true;
    zoomModal.hidden = true;
    resetModal.hidden = true;
    zoomW = 0;
    document.body.classList.remove('modal-open');
  }

  // ---- hints ----
  function hintUsed(q) {
    return state.hintsUsed.indexOf(q.id || state.idx) !== -1;
  }
  function updateHintButton() {
    var q = curQ();
    var used = hintUsed(q);
    btnHint.classList.toggle('is-used', used);
    hintLabelEl.textContent = used ? '힌트 ✓' : '힌트';
    btnHint.setAttribute('aria-label', used ? '힌트 다시 보기 (이미 사용함)' : '힌트 보기');
  }
  function openHint() {
    if (state.screen !== 'quiz' || state.locked) return;
    var q = curQ();
    var key = q.id || state.idx;
    if (state.hintsUsed.indexOf(key) === -1) state.hintsUsed.push(key);
    hintKicker.textContent = 'HINT · Q' + (state.idx + 1) + ' / ' + TOTAL;
    hintImg.src = q.hint.image;
    hintImg.alt = q.hint.alt || ('Q' + (state.idx + 1) + ' 힌트 이미지');
    hintCaption.textContent = q.hint.caption || '';
    openModal('hint');
    updateHintButton();
    var closeBtn = hintModal.querySelector('.btn-outline');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  // ---- question render ----
  function renderQuestion(i) {
    var q = QUIZ.questions[i];
    state.idx = i;
    state.wrongInQ = 0;
    state.locked = false;

    qNowEl.textContent = String(i + 1);
    qTotalEl.textContent = String(TOTAL);
    updateSegments(i - 1, i);

    qPromptEl.textContent = q.prompt || '정답 입력';
    qImage.src = q.image;
    qImage.alt = q.imageAlt || ('Q' + (i + 1) + ' 문제 이미지');

    answerInput.value = '';
    answerInput.disabled = false;
    answerInput.placeholder = q.placeholder || '정답 입력';
    feedbackEl.textContent = '';
    feedbackEl.className = 'feedback';
    wrongBadge.hidden = true;
    wrongBadge.textContent = '오답 0회';
    answerInput.classList.remove('is-wrong');

    updateHintButton();

    qCard.classList.remove('qt-in');
    void qCard.offsetWidth;
    qCard.classList.add('qt-in');
    stageEl.scrollTop = 0;

    // 다음 문제 미리 불러오기
    var next = QUIZ.questions[i + 1];
    if (next) {
      preloadUrl(next.image);
      preloadUrl(next.hint && next.hint.image);
    }
    if (finePointer()) answerInput.focus({ preventScroll: true });
  }

  function setFeedback(text, kind) {
    feedbackEl.textContent = text;
    feedbackEl.className = 'feedback' + (kind ? ' is-' + kind : '');
    if (kind === 'error') {
      // 같은 문구여도 다시 톡 튀도록 애니메이션 재시작
      void feedbackEl.offsetWidth;
    }
  }

  function updateWrongBadge() {
    if (state.wrongInQ > 0) {
      wrongBadge.textContent = '이 문제 오답 ' + state.wrongInQ + '회';
      wrongBadge.hidden = false;
    } else {
      wrongBadge.hidden = true;
    }
  }

  // ---- jumpscare ----
  var jsTimers = [];
  var jsStart = 0;
  var jsDismissing = false;

  function clearJsTimers() {
    for (var i = 0; i < jsTimers.length; i++) clearTimeout(jsTimers[i]);
    jsTimers = [];
  }

  function buildGhostDeck() {
    // 0번(첫 번째 귀신)은 판의 첫 오답 전용 → 덱에서는 제외
    var pool = [];
    for (var i = 1; i < GHOSTS.length; i++) pool.push(i);
    shuffleInPlace(pool);
    state.ghostDeck = pool;
  }

  function pickGhost() {
    if (!GHOSTS.length) return '';
    if (state.wrongTotal === 1) {           // 이번 판의 첫 오답 → 대표 귀신
      state.lastGhost = 0;
      return GHOSTS[0];
    }
    if (!state.ghostDeck.length) buildGhostDeck();
    var i = state.ghostDeck.shift();
    if (i === state.lastGhost) {            // 바로 전과 같은 귀신은 피하기
      if (state.ghostDeck.length) {
        var j = state.ghostDeck.shift();
        state.ghostDeck.push(i);
        i = j;
      } else {
        var pool = [];
        for (var k = 1; k < GHOSTS.length; k++) if (k !== state.lastGhost) pool.push(k);
        i = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    state.lastGhost = i;
    return GHOSTS[i];
  }

  function showJumpscare() {
    clearJsTimers();
    jsDismissing = false;
    var src = pickGhost();
    if (src) jsImg.src = src;

    jsOverlay.classList.remove('is-on', 'is-out');
    void jsOverlay.offsetWidth;             // 애니메이션 처음부터 다시
    jsOverlay.classList.add('is-on');
    jsOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('js-lock');

    jsStart = (window.performance && performance.now) ? performance.now() : Date.now();
    jsTimers.push(setTimeout(dismissJumpscare, JUMPSCARE_MS));
  }

  function dismissJumpscare() {
    if (jsDismissing || !jsOverlay.classList.contains('is-on')) return;
    jsDismissing = true;
    clearJsTimers();
    jsOverlay.classList.add('is-out');
    stopScream(170);
    jsTimers.push(setTimeout(function () {
      jsOverlay.classList.remove('is-on', 'is-out');
      jsOverlay.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('js-lock');

      // 같은 문제로 복귀: 입력칸 비우고 빨간 경고
      state.locked = false;
      answerInput.value = '';
      answerInput.disabled = false;
      setFeedback('틀렸습니다. 다시 시도하세요.', 'error');
      answerInput.classList.remove('is-wrong');
      void answerInput.offsetWidth;
      answerInput.classList.add('is-wrong');
      if (finePointer()) answerInput.focus({ preventScroll: true });
    }, OUT_MS));
  }

  // ---- answer flow ----
  function submitAnswer() {
    if (state.screen !== 'quiz' || state.locked) return;
    ensureAudio();
    var q = curQ();
    var raw = answerInput.value;

    if (!normalize(raw)) {
      setFeedback('정답을 입력해 주세요.', 'info');
      answerInput.classList.remove('is-wrong');
      void answerInput.offsetWidth;
      answerInput.classList.add('is-wrong');
      answerInput.focus();
      return;
    }

    if (isCorrect(q, raw)) {
      onCorrect();
    } else {
      onWrong();
    }
  }

  function onWrong() {
    state.locked = true;
    state.wrongTotal += 1;
    state.wrongInQ += 1;
    updateWrongBadge();

    try { answerInput.blur(); } catch (e) {}   // 모바일 키보드 먼저 내리기
    answerInput.value = '';
    setFeedback('', '');

    playScream();
    showJumpscare();
  }

  var successTimer = null;

  function onCorrect() {
    state.locked = true;
    try { answerInput.blur(); } catch (e) {}
    setFeedback('', '');
    playUnlockChime();

    var last = state.idx === TOTAL - 1;
    okLabel.textContent = 'Q' + (state.idx + 1) + ' CLEAR';
    okSub.textContent = last ? '마지막 문제 통과! 문이 열립니다...' : '다음 문제로 이동합니다...';

    successOverlay.classList.remove('is-on', 'is-out');
    void successOverlay.offsetWidth;
    successOverlay.classList.add('is-on');
    successOverlay.setAttribute('aria-hidden', 'false');

    clearTimeout(successTimer);
    successTimer = setTimeout(function () {
      successOverlay.classList.add('is-out');
      successTimer = setTimeout(function () {
        successOverlay.classList.remove('is-on', 'is-out');
        successOverlay.setAttribute('aria-hidden', 'true');
        if (last) {
          goClear();
        } else {
          renderQuestion(state.idx + 1);
        }
      }, 200);
    }, SUCCESS_MS);
  }

  // ---- clear screen ----
  function rankText(wrong, hints) {
    if (wrong === 0 && hints === 0) return '힌트도 오답도 없이 완벽한 탈출! 진짜 마스터다.';
    if (wrong === 0) return '한 번도 틀리지 않고 탈출했다. 대단한데?';
    if (wrong <= 2) return '약간 놀랐지만 무사히 문을 열었다.';
    return '귀신한테 몇 번 놀렸지만... 결국 빠져나왔다.';
  }

  function goClear() {
    stopTimer();
    var totalMs = (state.endedAt || Date.now()) - state.startedAt;
    statTime.textContent = fmtTime(totalMs);
    statWrong.textContent = state.wrongTotal + '회';
    statHints.textContent = state.hintsUsed.length + ' / ' + TOTAL + '개';
    clearRank.textContent = rankText(state.wrongTotal, state.hintsUsed.length);
    updateSegments(TOTAL - 1, -1);
    showScreen('clear');
  }

  // ---- reset / start ----
  function resetRun() {
    stopTimer();
    state.idx = 0;
    state.wrongTotal = 0;
    state.wrongInQ = 0;
    state.hintsUsed = [];
    state.startedAt = 0;
    state.endedAt = 0;
    state.lastGhost = -1;
    state.locked = false;
    buildGhostDeck();

    clearTimeout(successTimer);
    clearJsTimers();
    jsDismissing = false;
    jsOverlay.classList.remove('is-on', 'is-out');
    jsOverlay.setAttribute('aria-hidden', 'true');
    successOverlay.classList.remove('is-on', 'is-out');
    successOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('js-lock', 'modal-open');
    hideAllModals();

    answerInput.value = '';
    answerInput.classList.remove('is-wrong');
    try { answerInput.blur(); } catch (e) {}
    timerEl.textContent = '00:00';
    feedbackEl.textContent = '';
    feedbackEl.className = 'feedback';
    wrongBadge.hidden = true;
    updateSegments(-1, 0);
    updateHintButton();
  }

  function startQuiz() {
    resetRun();
    ensureAudio();
    showScreen('quiz');
    renderQuestion(0);
    startTimer();
    preloadQuestions();
    setTimeout(preloadGhosts, 250);
  }

  function backToStart() {
    resetRun();
    showScreen('start');
    preloadQuestions();
  }

  // ---- sound toggle ----
  function loadSoundPref() {
    try {
      var v = localStorage.getItem('escape-quiz-sound');
      if (v === '0') state.soundOn = false;
    } catch (e) { /* noop */ }
    updateSoundButton();
  }
  function updateSoundButton() {
    btnSound.textContent = state.soundOn ? '🔊' : '🔇';
    btnSound.setAttribute('aria-pressed', String(state.soundOn));
    btnSound.setAttribute('aria-label', state.soundOn ? '소리 끄기' : '소리 켜기');
    btnSound.title = state.soundOn ? '소리 끄기' : '소리 켜기';
    btnSound.classList.toggle('is-muted', !state.soundOn);
  }

  // ---- zoom modal ----
  var zoomW = 0;
  var zoomMin = 0;
  var zoomMax = 0;

  function openZoom() {
    if (state.screen !== 'quiz' || state.locked) return;
    var q = curQ();
    zoomImg.alt = q.imageAlt || ('Q' + (state.idx + 1) + ' 문제 이미지');
    zoomW = 0;
    zoomImg.style.visibility = 'hidden';   // 크기 잡기 전에 큰 원본이 번쩍이지 않게
    var start = function () {
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      var nw = zoomImg.naturalWidth || 1200;
      var nh = zoomImg.naturalHeight || 900;
      var fit = Math.min((vw - 24) / nw, (vh - 140) / nh, 1);
      var fitW = nw * fit;
      zoomMin = Math.max(160, Math.round(fitW));
      zoomMax = Math.round(Math.max(nw * 1.6, fitW * 4));
      var isSmall = vw < 760;
      var initial = isSmall ? Math.min(zoomMax, Math.max(fitW * 1.9, vw * 1.5)) : fitW;
      setZoomWidth(Math.round(initial), true);
      zoomImg.style.visibility = 'visible';
    };
    zoomImg.onload = function () { requestAnimationFrame(start); };
    zoomImg.src = q.image;
    openModal('zoom');
    if (zoomImg.complete && zoomImg.naturalWidth) {
      zoomImg.onload = null;
      requestAnimationFrame(start);
    }
  }

  function setZoomWidth(w, recenter) {
    var el = zoomScroll;
    var cx = recenter ? 0.5 : (el.scrollLeft + el.clientWidth / 2) / Math.max(1, el.scrollWidth);
    var cy = recenter ? 0.5 : (el.scrollTop + el.clientHeight / 2) / Math.max(1, el.scrollHeight);
    zoomW = Math.round(Math.max(zoomMin, Math.min(zoomMax, w)));
    zoomImg.style.width = zoomW + 'px';
    zoomOutBtn.disabled = zoomW <= zoomMin + 1;
    zoomInBtn.disabled = zoomW >= zoomMax - 1;
    requestAnimationFrame(function () {
      el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2;
      el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2;
    });
  }

  // ---- preload ----
  var preloadKeep = [];
  function preloadUrl(u) {
    if (!u) return;
    var img = new Image();
    img.decoding = 'async';
    img.src = u;
    preloadKeep.push(img);
  }
  function preloadQuestions() {
    for (var i = 0; i < QUIZ.questions.length; i++) {
      var q = QUIZ.questions[i];
      preloadUrl(q.image);
      preloadUrl(q.hint && q.hint.image);
    }
  }
  function preloadGhosts() {
    for (var i = 0; i < GHOSTS.length; i++) preloadUrl(GHOSTS[i]);
  }

  // ---- events ----
  btnStart.addEventListener('click', startQuiz);

  answerForm.addEventListener('submit', function (e) {
    e.preventDefault();
    submitAnswer();
  });

  // 입력을 다시 시작하면 빨간 경고를 살짝 지워 준다
  answerInput.addEventListener('input', function () {
    if (feedbackEl.classList.contains('is-error')) setFeedback('', '');
  });

  btnHint.addEventListener('click', openHint);

  btnSound.addEventListener('click', function () {
    state.soundOn = !state.soundOn;
    try { localStorage.setItem('escape-quiz-sound', state.soundOn ? '1' : '0'); } catch (e) {}
    if (!state.soundOn) {
      try { scream.pause(); ding.pause(); } catch (e) {}
    } else {
      ensureAudio();
    }
    updateSoundButton();
  });

  btnReset.addEventListener('click', function () {
    if (state.screen !== 'quiz' || state.locked) return;
    openModal('reset');
    btnResetCancel.focus({ preventScroll: true });
  });
  btnResetCancel.addEventListener('click', function () { closeModal('reset'); });
  btnResetOk.addEventListener('click', function () { backToStart(); });

  btnRestart.addEventListener('click', backToStart);

  qImageBtn.addEventListener('click', openZoom);

  zoomOutBtn.addEventListener('click', function () { if (zoomW) setZoomWidth(zoomW / 1.25, false); });
  zoomInBtn.addEventListener('click', function () { if (zoomW) setZoomWidth(zoomW * 1.25, false); });
  zoomCloseBtn.addEventListener('click', function () { closeModal('zoom'); });

  jsOverlay.addEventListener('click', function () {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (now - jsStart >= EARLY_DISMISS_MS) dismissJumpscare();
  });

  // data-close 가 달린 배경·버튼
  var closeEls = document.querySelectorAll('[data-close]');
  for (var ci = 0; ci < closeEls.length; ci++) {
    (function (el) {
      el.addEventListener('click', function () { closeModal(el.getAttribute('data-close')); });
    })(closeEls[ci]);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!zoomModal.hidden) { closeModal('zoom'); return; }
    if (!hintModal.hidden) { closeModal('hint'); return; }
    if (!resetModal.hidden) { closeModal('reset'); return; }
  });

  // ---- init ----
  function init() {
    // 진행 세그먼트 만들기
    segmentsEl.innerHTML = '';
    for (var i = 0; i < TOTAL; i++) segmentsEl.appendChild(document.createElement('i'));
    qTotalEl.textContent = String(TOTAL);
    statHints.textContent = '0 / ' + TOTAL + '개';
    updateSegments(-1, 0);

    loadSoundPref();
    resetRun();

    // 미리 불러오기 (시작 화면에 있는 동안 캐시 채우기)
    preloadQuestions();
    setTimeout(preloadGhosts, 500);
    try { scream.load(); ding.load(); } catch (e) {}
  }

  init();
})();
