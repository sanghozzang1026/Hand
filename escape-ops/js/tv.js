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
    lastHint: '',
    blackout: false,
    ghostOn: false,
    ghostTimer: 0,
    cctv: false,
    silhouette: 0,
    runaway: false,
    runawayTimer: 0,
    // 표시 모드 — black(순수 검정) | clock(시계만) | full(기본)
    display: 'black',
    autoClock: true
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
    st.display = 'black';
    root.innerHTML = template();
    applyDisplay();
    document.body.classList.add('tv-body');
    wire();
    EO.Yt.init({ host: '#ytHost', badge: '#ytUnlock' });
    EO.Wake.auto();
    // ⛶ TV는 주소창·탭바가 보이면 몰입이 깨진다 — 진입 시 조용히, 그리고 화면을 누를 때마다 조용히 전체화면
    if (EO.fullscreen) st.fsCleanup = EO.fullscreen.auto({ delay: 250 });
    startBus();
    renderArea();
    renderTimer();
    tick();
    uiTimer = setInterval(renderLinked, 1000);
  }

  function template() {
    return '' +
    '<div class="tv" id="tvRoot" data-display="' + st.display + '">' +
      '<div class="tv-bg"></div>' +
      // 상단 UI(로고·룸코드·스피커·암전 버튼)는 두지 않는다 — 켜자마자 순수 검정
      '<div class="tv-wake" id="tvWake" aria-label="화면을 한 번 누르면 시작합니다"></div>' +
      '<div class="tv-muted" id="tvMuted" hidden aria-hidden="true">🔇</div>' +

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

      '<div class="yt-host tv-yt" id="ytHost" hidden></div>' +
      '<button class="yt-unlock" id="ytUnlock" hidden>▶ 유튜브 소리 켜기</button>' +
      '<div class="tv-ghost" id="tvGhost" hidden>' +
        '<svg id="tvGhostEyes" viewBox="0 0 200 60" aria-hidden="true">' +
          '<ellipse cx="52" cy="30" rx="26" ry="15" />' +
          '<ellipse cx="148" cy="30" rx="26" ry="15" />' +
          '<circle cx="52" cy="30" r="5.5" fill="#000" />' +
          '<circle cx="148" cy="30" r="5.5" fill="#000" />' +
        '</svg>' +
        '<div class="tv-ghost-text" id="tvGhostText"></div>' +
      '</div>' +
      '<div class="fx-layer" id="fxLayer"></div>' +
    '</div>';
  }

  function wire() {
    // 화면 아무 곳이나 터치 → 보이는 변화 없이 오디오 잠금 해제 + 조용히 전체화면.
    //  · '순수 검정' 모드가 아닐 때(시계만·기본)는 #tvWake 가 탭을 받지 않으므로,
    //    문서 전체에서 잡아 어떤 화면 상태에서도 첫 탭에 소리가 열리게 한다.
    const wake = EO.$('#tvWake');
    if (wake) {
      wake.addEventListener('pointerdown', wakeUp, { capture: true });
      wake.addEventListener('touchstart', wakeUp, { capture: true, passive: true });
    }
    ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) => {
      try { document.addEventListener(ev, wakeUp, { capture: true, passive: true }); }
      catch (e) { try { document.addEventListener(ev, wakeUp, { capture: true }); } catch (e2) { /* 무시 */ } }
    });
    EO.$('#tvRoot').addEventListener('click', () => { if (st.blackout || st.ghostOn) setBlackout(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'f' || e.key === 'F') {
        if (!EO.fullscreen) return;
        if (EO.fullscreen.isOn()) EO.fullscreen.exit(); else EO.fullscreen.request('key');
      } else if (e.key === 'b' || e.key === 'B') {
        setBlackout(!st.blackout);
      }
    });
  }

  // 관제실이 TV 표시 모드를 원격 전환한다 (black / clock / full)
  const TV_MODES = ['black', 'clock', 'full'];

  function applyDisplay() {
    const r = EO.$('#tvRoot');
    if (r) r.dataset.display = st.display;
    document.body.classList.toggle('tv-display-black', st.display === 'black');
    const w = EO.$('#tvWake');
    if (w) w.classList.toggle('on', st.display === 'black');
    global.__EO_TV_DISPLAY = { mode: st.display, at: Date.now() };
    return st.display;
  }

  function setDisplay(mode) {
    const m = TV_MODES.indexOf(mode) >= 0 ? mode : 'black';
    st.display = m;
    applyDisplay();
    // ⚠️ 여기서 st.armed 를 true 로 만들면 안 된다 — 실제 잠금 해제 없이 '준비됨'이 되어
    //    모든 효과음이 조용히 건너뛰어진다(이전 버전의 무음 원인). 실제 상태만 반영한다.
    st.armed = !!(EO.Sound && EO.Sound.armed);
    return m;
  }

  // 🔊 어떤 화면 상태에서든 첫 제스처에 오디오를 실제로 열고, 이후 제스처에서는 다시 깨운다
  function wakeUp() {
    if (EO.Sound && EO.Sound.unlock) {
      try { EO.Sound.unlock(); } catch (e) { /* 무시 */ }
    } else if (EO.Sound && EO.Sound.arm) {
      try { EO.Sound.arm(); } catch (e) { /* 무시 */ }
    }
    st.armed = !!(EO.Sound && EO.Sound.armed);
    if (st.armed) hideMuted();
    try { EO.Yt.load(); } catch (e) { /* 무시 */ }
    global.__EO_TV_WAKE = { at: Date.now(), mode: st.display, armed: !!st.armed };
    if (EO.fullscreen && !EO.fullscreen.isOn()) EO.fullscreen.request('wake');
  }

  function setBlackout(on) {
    st.blackout = !!on;
    const r = EO.$('#tvRoot');
    if (r) r.classList.toggle('is-black', st.blackout);
    if (st.blackout) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      hideGhost();
    }
    global.__EO_TV_BLACKOUT = !!st.blackout;
  }

  function showGhost(text, showEyes, opacity, durationMs) {
    const box = EO.$('#tvGhost');
    if (!box) return;
    const eyes = EO.$('#tvGhostEyes');
    const t = EO.$('#tvGhostText');
    if (t) { t.textContent = text || ''; t.hidden = !text; }
    if (eyes) eyes.style.display = showEyes === false ? 'none' : 'block';
    if (!text && showEyes === false) return;
    box.hidden = false;
    st.ghostOn = true;
    const op = Math.max(0.08, Math.min(0.6, Number(opacity) || 0.18));
    box.style.opacity = '0';
    // 강제 리플로우 후 지정 투명도로 스르르
    void box.offsetWidth;
    box.style.opacity = String(op);
    global.__EO_TV_GHOST = { text: text || '', opacity: op, at: Date.now(), eyes: showEyes !== false };
    clearTimeout(st.ghostTimer);
    st.ghostTimer = setTimeout(() => {
      box.style.opacity = '0';
      setTimeout(() => hideGhost(), 1250);
    }, Math.max(500, Number(durationMs) || 2500));
  }

  function hideGhost() {
    const box = EO.$('#tvGhost');
    if (box) { box.style.opacity = '0'; box.hidden = true; }
    st.ghostOn = false;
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
    bus.on('up', () => {
      bus.pub('s', { k: 'hello', role: 'tv' });
      // 재접속하면 ROOM_STATE 회신을 요청해 타이머·구역을 즉시 복구
      bus.pub('s', { k: 'sync_req', from: bus.clientId, role: 'tv' });
    });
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

  // 👻 소음 초과 — TV 화면 가득 귀신 문 두드림 + (스피커 연결 시) 비명·문 치는 소리
  let noiseScareAt = 0;
  function fireNoiseScare(cam, volume) {
    const now = Date.now();
    if (now - noiseScareAt < 1200) {   // 폰 3대가 거의 동시에 감지해도 한 번만
      global.__EO_TV_NOISE_SCARE_SKIP = (global.__EO_TV_NOISE_SCARE_SKIP || 0) + 1;
      return false;
    }
    noiseScareAt = now;
    EO.Visual.noiseScare(EO.$('#fxLayer'));
    st.armed = !!(EO.Sound && EO.Sound.armed);
    const sounded = EO.Sound && EO.Sound.ready() ? (EO.Sound.noiseScare(), true) : false;
    global.__EO_TV_NOISE_SCARE = { cam: cam || 0, volume: volume || 0, at: now, sound: sounded };
    return true;
  }

  function onState(msg) {
    if (msg.k === 'sync_state') {
      if (msg.target && bus && msg.target !== bus.clientId) return;
      applyRoomState(msg.state);
      return;
    }
    if (msg.k === 'tv_display') {
      // 관제실이 보낸 표시 모드 — black(순수 검정) / clock(시계만) / full(기본)
      if (msg.mode) setDisplay(msg.mode);
      return;
    }
    if (msg.k === 'timer') {
      st.timer.apply(msg);
      // 타이머가 실제로 돌기 시작하면 검정 대기에서 시계만 보이는 화면으로 스스로 전환한다
      if (msg.run && st.autoClock && (st.display === 'black' || st.display === undefined)) setDisplay('clock');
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
    } else if (msg.k === 'page_all') {
      // 🚨 단체 호출 — 대상과 무관하게 모든 기기가 울린다
      EO.Alarm.fire(msg.from || '전체');
    } else if (msg.k === 'panic') {
      // 🛑 비상 정지 — 화면 연출·사운드·유튜브 즉시 종료
      hideGhost();
      if (st.runaway) setRunaway(false);
      setCctv(false);
      setSilhouette(0);
      EO.Panic.fire(msg.from || '전체');
    } else if (msg.k === 'tv_ghost') {
      showGhost(msg.text, msg.showEyes, msg.opacity, msg.durationMs);
    } else if (msg.k === 'tension') {
      EO.Tension.set(msg.level);
    } else if (msg.k === 'noise_alert') {
      // 👻 폰이 소음 초과를 알리면 TV 화면에도 즉시 띄운다
      fireNoiseScare(msg.cam, msg.volume);
    } else if (msg.k === 'health_ping') {
      // 🩺 전 기기 헬스체크
      if (EO.Health && bus) {
        EO.Health.report('tv', { label: 'TV', armed: !!st.armed }).then((rep) => {
          if (bus) bus.pub('s', Object.assign({ k: 'health_pong' }, rep));
        }).catch(() => { /* 무시 */ });
      }
    } else if (msg.k === 'cctv_ghost') {
      if (!tvTargeted(msg)) return;
      setCctv(msg.on !== false, msg.spot);
    } else if (msg.k === 'tv_silhouette') {
      setSilhouette(msg.step || 0);
    } else if (msg.k === 'tv_saw') {
      if (!tvTargeted(msg)) return;
      startSaw(msg);
    } else if (msg.k === 'tv_saw_speak') {
      if (!tvTargeted(msg)) return;
      sawSpeak(msg);
    } else if (msg.k === 'tv_saw_voice') {
      if (!tvTargeted(msg)) return;
      sawVoice(msg);
    } else if (msg.k === 'tv_saw_clip') {
      if (!tvTargeted(msg)) return;
      sawClip(msg);
    } else if (msg.k === 'tv_saw_glitch') {
      if (!tvTargeted(msg)) return;
      sawGlitch(msg);
    } else if (msg.k === 'tv_saw_stop') {
      if (!tvTargeted(msg)) return;
      EO.Visual.sawStop();
      EO.Visual.blackoutOff();
      global.__EO_TV_SAW = { active: false, at: Date.now() };
    } else if (msg.k === 'tv_timer_runaway') {
      setRunaway(msg.on !== false);
    } else if (msg.k === 'whisper_name') {
      if (msg.target === 'all' || msg.target === 'tv') EO.Sound.whisperName(msg.name, { text: msg.text });
    }
  }

  /* ---------------- 🤡 쏘우(SAW) 오프닝 ---------------- */

  // TV·CAM·전체 중 이 화면이 대상인지 (대상이 없으면 예전처럼 TV 로 본다)
  function tvTargeted(msg) {
    const t = msg && msg.target;
    return !t || t === 'all' || t === 'tv';
  }

  // 화면만 띄운다 — 절대 스스로 말하지 않는다 (관제실 [🗣️ 말하기] 로만 발화)
  function startSaw(msg) {
    st.blackout = false;
    const r = EO.$('#tvRoot');
    if (r) r.classList.remove('is-black');
    setCctv(false);
    setSilhouette(0);
    if (st.runaway) setRunaway(false);
    EO.Visual.saw({
      names: Array.isArray(msg.names) ? msg.names : [],
      name: msg.name || '',
      text: msg.text || '',
      blackout: msg.blackout !== false,
      onEnd: () => {
        global.__EO_TV_SAW_DONE = { at: Date.now(), startTimer: !!msg.startTimer };
        if (msg.startTimer && bus) bus.pub('s', { k: 'saw_done', startTimer: true, from: 'tv' });
      }
    });
    global.__EO_TV_SAW = {
      active: true, names: msg.names || [], name: msg.name || '', at: Date.now(),
      startTimer: !!msg.startTimer, spoke: false
    };
  }

  // 관제실에서 입력한 대사를 그대로 말한다 (화면이 없으면 먼저 띄운다)
  function sawSpeak(msg) {
    const text = msg && msg.text !== undefined && msg.text !== null ? String(msg.text) : '';
    if (!EO.Visual.sawOn()) {
      startSaw({ names: (global.__EO_SAW && global.__EO_SAW.names) || [], name: msg.name || '',
                 blackout: msg.blackout !== false, startTimer: !!msg.startTimer });
    }
    const r = EO.Visual.sawSpeak(text);
    if (global.__EO_TV_SAW) {
      global.__EO_TV_SAW.spoke = true;
      global.__EO_TV_SAW.lastText = text;
      global.__EO_TV_SAW.speakAt = Date.now();
    }
    global.__EO_TV_SAW_SPEAK = { text: text, ok: !!r, at: Date.now() };
    return r;
  }

  // 🤡 직쏘 원음 ("안녕하신가.")
  function sawVoice(msg) {
    if (!EO.Visual.sawOn()) {
      startSaw({ names: (global.__EO_SAW && global.__EO_SAW.names) || [], name: msg.name || '',
                 blackout: msg.blackout !== false, startTimer: !!msg.startTimer });
    }
    const r = EO.Visual.sawVoice({ text: msg.text || '안녕하신가.' });
    global.__EO_TV_SAW_VOICE = { ok: !!r, at: Date.now() };
    if (global.__EO_TV_SAW) { global.__EO_TV_SAW.spoke = true; global.__EO_TV_SAW.lastText = msg.text || '안녕하신가.'; }
    return r;
  }

  // 🎙️ 관제실 마이크 변조 음성 — 화면(빌리) 위에서 그대로 재생
  function sawClip(msg) {
    if (!EO.Visual.sawOn()) {
      startSaw({ names: (global.__EO_SAW && global.__EO_SAW.names) || [], name: msg.name || '',
                 blackout: msg.blackout !== false, startTimer: !!msg.startTimer });
    }
    const r = EO.Visual.sawClip(msg.b64 || msg.data, msg.mime || 'audio/wav', {
      dur: msg.dur, preset: msg.preset, text: msg.text
    });
    global.__EO_TV_SAW_CLIP = { ok: !!r, dur: Number(msg.dur) || 0, len: String(msg.b64 || '').length, at: Date.now() };
    if (global.__EO_TV_SAW) {
      global.__EO_TV_SAW.spoke = true;
      global.__EO_TV_SAW.speakAt = Date.now();
      global.__EO_TV_SAW.lastText = '직쏘 변조 음성';
    }
    return r;
  }

  // 📺 글리치로 끄기 — CRT 노이즈 뒤 검은 화면(타이머 연동)
  function sawGlitch(msg) {
    msg = msg || {};
    if (!EO.Visual.sawOn()) return false;
    const r = EO.Visual.sawGlitch({
      blackout: msg.blackout !== false,
      onEnd: () => {
        global.__EO_TV_SAW_DONE = { at: Date.now(), startTimer: !!msg.startTimer };
        if (msg.startTimer && bus) bus.pub('s', { k: 'saw_done', startTimer: true, from: 'tv' });
      }
    });
    global.__EO_TV_SAW_GLITCH = { ok: !!r, at: Date.now(), startTimer: !!msg.startTimer };
    return r;
  }

  /* ---------------- 👁️ CCTV 빈 허공 생체감지 ---------------- */

  function setCctv(on, spot) {
    st.cctv = !!on;
    if (st.cctv) EO.Visual.cctv(true, { spot: spot || 0 });
    else EO.Visual.cctvOff();
    global.__EO_TV_CCTV_ON = st.cctv;
    return st.cctv;
  }

  /* ---------------- 👣 실루엣 접근 ---------------- */

  function setSilhouette(step) {
    st.silhouette = Math.max(0, Math.min(5, Number(step) || 0));
    EO.Visual.silhouette(st.silhouette);
    global.__EO_TV_SIL_STEP = st.silhouette;
    return st.silhouette;
  }

  /* ---------------- ⏱️ 타이머 폭주 ("늦었어") ---------------- */

  function setRunaway(on) {
    st.runaway = !!on;
    const el = EO.$('#tvTimer');
    clearInterval(st.runawayTimer);
    st.runawayTimer = 0;
    if (!st.runaway) {
      if (el) { el.classList.remove('runaway', 'late'); }
      renderTimer();
      global.__EO_TV_RUNAWAY = { active: false, at: Date.now() };
      return false;
    }
    const seq = ['01:30', '00:45', '00:12', '00:00'];
    let i = 0;
    const glyphs = '#@%&$*!?';
    global.__EO_TV_RUNAWAY = { active: true, phase: 'running', sequence: seq.slice(), at: Date.now(), late: false };
    if (el) el.classList.add('runaway');
    const step = () => {
      if (!st.runaway || !el) return;
      if (i < seq.length) {
        const g = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
        el.textContent = seq[i] + (Math.random() < 0.6 ? ' ' + g + g : '');
        i++;
      } else {
        el.textContent = '늦었어';
        el.classList.remove('runaway');
        el.classList.add('late');
        const lab = EO.$('#tvTimerLabel');
        if (lab) lab.textContent = '시간 종료';
        global.__EO_TV_RUNAWAY = { active: true, phase: 'late', sequence: seq.slice(), at: Date.now(), late: true, text: '늦었어' };
        return;   // 늦었어 로 멈춘다 (해제 전까지)
      }
      st.runawayTimer = setTimeout(step, 330);
    };
    step();
    return true;
  }

  function applyRoomState(state) {
    if (!state || typeof state !== 'object') return;
    if (state.tvDisplay && TV_MODES.indexOf(state.tvDisplay) >= 0) setDisplay(state.tvDisplay);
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
    if (typeof state.waitTeams === 'number' || typeof state.waitPeople === 'number') {
      const el = EO.$('#tvWait');
      if (el) el.textContent = '대기 ' + (state.waitTeams || 0) + '팀 · ' + (state.waitPeople || 0) + '명';
    }
    global.__EO_ROOM_STATE = state;
  }

  function showHint(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.popup !== false) EO.Visual.hint(layer, msg.text, 20000);
    const bar = EO.$('#tvHintbar');
    if (bar) {
      bar.textContent = '힌트 · ' + msg.text;
      bar.classList.add('has');
    }
    // 예전엔 #tvArm 버튼을 참조했는데 그 버튼이 없어져 null 예외가 났다 — 소리 준비 여부만 확인한다
    if (msg.tts) {
      playSfx('chime');
      setTimeout(() => { try { EO.Sound.speak(msg.text, { pitch: 0.35, rate: 0.82 }); } catch (e) { /* 무시 */ } }, 700);
    }
  }

  // 🌸 소리가 잠겨 있어 효과음을 놓쳤을 때만 잠짐 6초 작은 🔇 표시 (누구나 한 번 탭하면 사라짐)
  let mutedTimer = 0;
  function flashMuted() {
    const el = EO.$('#tvMuted');
    if (!el) return;
    el.hidden = false;
    el.classList.add('on');
    clearTimeout(mutedTimer);
    mutedTimer = setTimeout(() => { el.classList.remove('on'); el.hidden = true; }, 6000);
  }
  function hideMuted() {
    const el = EO.$('#tvMuted');
    if (!el) return;
    clearTimeout(mutedTimer);
    el.classList.remove('on');
    el.hidden = true;
  }

  // 🔊 TV 효과음 재생 — 잠금이 풀린 상태에서만 시도하고, 못 내면 기록을 남긴다
  function playSfx(name, loop) {
    if (!EO.Sound) return false;
    st.armed = !!EO.Sound.armed;
    if (!EO.Sound.ready()) {
      global.__EO_TV_SOUND_DROPPED = { name: name, at: Date.now(), armed: !!EO.Sound.armed,
        ctx: (EO.Sound.webAudioState ? EO.Sound.webAudioState().state : 'none') };
      flashMuted();
      return false;
    }
    try { return EO.Sound.play(name, { loop: !!loop }); } catch (e) { return false; }
  }

  function applyFx(msg) {
    const layer = EO.$('#fxLayer');
    if (msg.kind === 'sound') playSfx(msg.sound, !!msg.loop);
    else if (msg.kind === 'flash') EO.Visual.flash(layer);
    else if (msg.kind === 'strobe') EO.Visual.strobe(layer, msg.pattern, null);
    else if (msg.kind === 'glitch') EO.Visual.glitch(layer);
    else if (msg.kind === 'blackout') EO.Visual.blackout(layer, (msg.dur === undefined || msg.dur === null) ? 4500 : msg.dur);
    else if (msg.kind === 'blackout_off') EO.Visual.blackoutOff();
    else if (msg.kind === 'alert') { EO.Visual.alert(layer, '긴급 경고'); playSfx('siren'); }
    else if (msg.kind === 'ghost') EO.Visual.ghost(layer, msg.ghost || msg.art || 'noise_ghost', { ms: msg.ms });
    else if (msg.kind === 'ghost_off') EO.Visual.ghostOff();
    else if (msg.kind === 'whisper_name') EO.Sound.whisperName(msg.name, { text: msg.text });
    else if (msg.kind === 'tinnitus') EO.Sound.tinnitusDrop({ seconds: msg.seconds });
    else if (msg.kind === 'clock_warp') EO.Sound.clockWarp();
    else if (msg.kind === 'breath_pan') EO.Sound.breathPan(msg.pan);
    else if (msg.kind === 'battery_die') EO.Visual.batteryDie({ stepMs: msg.stepMs });
    else if (msg.kind === 'battery_die_off') EO.Visual.batteryDieOff();
    else if (msg.kind === 'stop') { EO.Sound.stop(); EO.Visual.clearAll(layer); }
  }

  function renderTimer() {
    const el = EO.$('#tvTimer');
    if (!el) return;
    if (st.runaway) return;   // ⏱️ 폭주 중에는 실제 타이머가 글자를 덮어쓰지 않는다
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
    clearTimeout(st.runawayTimer);
    try { EO.Visual.cctvOff(); } catch (e) { /* 무시 */ }
    try { EO.Visual.silhouetteReset(); } catch (e) { /* 무시 */ }
    try { EO.Visual.sawStop(); } catch (e) { /* 무시 */ }
    document.body.classList.remove('tv-body');
    if (typeof st.fsCleanup === 'function') st.fsCleanup();
  }

  global.EO = global.EO || {};
  global.EO.Tv = { mount, unmount, state: st };
})(window);
