/* ============================================================
   NEON PULSE :: ytdeck.js  —  유튜브 링크 덱
   YouTube IFrame Player API 로 DJ 화면 안에서 인라인 재생.
   PLAY/PAUSE · CUE · SET CUE · ±5s · 배속 · 진행 바
   ============================================================ */
(function (root) {
  'use strict';

  var API_SRC = 'https://www.youtube.com/iframe_api';
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  var OWN_HOSTS = /^(youtube\.com|youtu\.be|youtube-nocookie\.com|music\.youtube\.com)$/;

  var MSG = {
    empty: '링크를 먼저 붙여넣어 줘! (예: youtu.be/dQw4w9WgXcQ)',
    bad: '주소 형식이 조금 이상해. youtube.com/watch?v=… 처럼 다시 넣어 줘.',
    host: '유튜브 주소가 아니야. youtube.com이나 youtu.be 링크를 넣어 줘.',
    noid: '영상 ID를 찾지 못했어. 예) https://youtu.be/dQw4w9WgXcQ',
    loading: '플레이어를 불러오는 중…',
    ok: '영상을 불러왔어! PLAY를 눌러 봐.',
    apifail: '유튜브 플레이어를 못 불러왔어. 잠시 뒤 다시 시도해 줘.',
    notready: '아직 플레이어가 준비 중이야. 잠깐만 기다려 줘.',
    err2: '영상 주소가 올바르지 않아. 링크를 다시 확인해 줘.',
    err5: '브라우저가 이 영상을 재생하지 못했어. 잠시 뒤 다시 시도해 줘.',
    err100: '영상을 찾을 수 없어. 삭제됐거나 비공개일 수 있어.',
    err101: '이 영상은 외부 사이트 재생이 막혀 있어. 유튜브 앱에서 열어 줘.',
    err150: '이 영상은 외부 사이트 재생이 막혀 있어. 유튜브 앱에서 열어 줘.'
  };

  /* ---------- 링크 파싱 ---------- */
  function clean(raw) {
    return String(raw == null ? '' : raw).replace(/^[\s<>"'`]+/, '').replace(/[\s<>"'`]+$/, '');
  }

  function parseId(raw) {
    var s = clean(raw);
    if (!s) return { ok: false, reason: 'empty' };
    if (ID_RE.test(s)) return { ok: true, id: s };

    var url = s;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
      url = 'https://' + url.replace(/^\/+/, '');
    }
    var u;
    try { u = new URL(url); } catch (e) { return { ok: false, reason: 'bad' }; }

    var host = String(u.hostname || '').toLowerCase().replace(/^(www|m)\./, '');
    if (!OWN_HOSTS.test(host)) return { ok: false, reason: 'host' };

    var id = null;
    if (host === 'youtu.be') {
      var seg = String(u.pathname || '').split('/').filter(Boolean);
      id = seg[0] || null;
    } else {
      try { id = u.searchParams ? u.searchParams.get('v') : null; } catch (e) { id = null; }
      if (!id) {
        var m = String(u.pathname || '').match(/^\/(?:shorts|live|embed|v|e)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
        if (m) id = m[1];
      }
    }
    if (id && ID_RE.test(id)) return { ok: true, id: id };
    return { ok: false, reason: 'noid' };
  }

  function messageFor(reason) { return MSG[reason] || MSG.bad; }

  /* ---------- 상태 ---------- */
  var api = { state: 0, wait: [], timer: 0 };           /* 0 idle · 1 loading · 2 ready · 3 failed */
  var st = {
    player: null, ready: false, videoId: '', duration: 0,
    cue: 0, cueSet: false, rate: 1, tick: 0, open: false, playing: false
  };
  var els = {};

  function $(id) { return document.getElementById(id); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  function fmtTime(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    var mm = h && m < 10 ? '0' + m : String(m);
    return (h ? h + ':' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function setMsg(text, kind) {
    if (!els.msg) return;
    els.msg.textContent = text || '';
    els.msg.className = 'ytMsg' + (kind ? ' ' + kind : '');
  }

  function setState(text) {
    if (els.state) els.state.textContent = text || '';
  }

  function setOpen(v) {
    var next = !!v;
    /* 접을 때 재생 중이면 멈춤 (숨긴 iframe 이 소리만 내는 상황 방지) */
    if (!next && st.open && st.ready && playerState() === 1) {
      pause();
      setMsg('영상을 접었어. 다시 펼치고 PLAY를 누르면 이어서 재생돼.');
    }
    st.open = next;
    if (els.deck) els.deck.classList.toggle('open', st.open);
    if (els.head) els.head.setAttribute('aria-expanded', st.open ? 'true' : 'false');
    if (root.NPDJ && root.NPDJ.layout) root.setTimeout(function () { root.NPDJ.layout(); }, 30);
  }

  /* ---------- IFrame API 로더 ---------- */
  function flushApi(err) {
    var q = api.wait; api.wait = [];
    for (var i = 0; i < q.length; i++) { try { q[i](err); } catch (e) {} }
  }

  function loadApi(cb) {
    if (root.YT && root.YT.Player) { cb(null); return; }
    if (api.state === 3) { cb(new Error('api-failed')); return; }
    api.wait.push(cb);
    if (api.state === 1) return;
    api.state = 1;
    var prev = root.onYouTubeIframeAPIReady;
    root.onYouTubeIframeAPIReady = function () {
      if (typeof prev === 'function') { try { prev(); } catch (e) {} }
      if (api.timer) { root.clearTimeout(api.timer); api.timer = 0; }
      api.state = 2;
      flushApi(null);
    };
    var s = document.createElement('script');
    s.src = API_SRC;
    s.async = true;
    s.onerror = function () {
      api.state = 3;
      flushApi(new Error('api-failed'));
    };
    document.head.appendChild(s);
    api.timer = root.setTimeout(function () {
      api.timer = 0;
      if (root.YT && root.YT.Player) { api.state = 2; flushApi(null); }
      else if (api.state === 1) { api.state = 3; flushApi(new Error('api-failed')); }
    }, 10000);
  }

  /* ---------- 플레이어 ---------- */
  function playerState() {
    if (!st.ready || !st.player) return -9;
    try { return st.player.getPlayerState(); } catch (e) { return -9; }
  }

  function syncUi() {
    var ps = playerState();
    st.playing = (ps === 1);
    if (els.play) {
      els.play.textContent = st.playing ? 'PAUSE' : 'PLAY';
      els.play.classList.toggle('on', st.playing);
    }
    if (st.fail) setState('재생 불가');
    else if (!st.videoId) setState('링크를 붙여넣어 봐');
    else if (!st.ready) setState('불러오는 중');
    else if (ps === 1) setState('재생 중');
    else if (ps === 2) setState('일시정지');
    else if (ps === 3) setState('버퍼링…');
    else if (ps === 5 || ps === -1 || ps === 0) setState('준비됨');
    else setState('대기 중');
  }

  function stopTick() {
    if (st.tick) { root.clearInterval(st.tick); st.tick = 0; }
  }

  function startTick() {
    if (st.tick) return;
    st.tick = root.setInterval(updateProgress, 250);
  }

  function updateProgress() {
    if (!st.ready || !st.player) return;
    var dur = 0, cur = 0;
    try { dur = st.player.getDuration() || 0; } catch (e) {}
    try { cur = st.player.getCurrentTime() || 0; } catch (e) {}
    if (dur > 0) st.duration = dur;
    if (els.time) els.time.textContent = fmtTime(cur);
    if (els.dur) els.dur.textContent = st.duration > 0 ? fmtTime(st.duration) : '--:--';
    var f = st.duration > 0 ? Math.min(1, cur / st.duration) : 0;
    if (els.fill) els.fill.style.width = (f * 100).toFixed(2) + '%';
    if (els.cueMark) {
      if (st.cueSet && st.duration > 0) {
        els.cueMark.style.display = 'block';
        els.cueMark.style.left = (Math.min(1, st.cue / st.duration) * 100).toFixed(2) + '%';
      } else {
        els.cueMark.style.display = 'none';
      }
    }
  }

  function onReady() {
    st.ready = true;
    try { st.player.setPlaybackRate(st.rate); } catch (e) {}
    updateProgress();
    syncUi();
    setMsg(MSG.ok, 'ok');
    startTick();
    if (st.pendingPlay) {
      st.pendingPlay = false;
      try { st.player.playVideo(); } catch (e) {}
    }
  }

  function onState(e) {
    var d = e && e.data;
    if (d === 0) { /* ended */ }
    if (d === 1 || d === 2) { setMsg(''); }
    syncUi();
  }

  function onError(e) {
    var code = (e && e.data) || 0;
    var key = 'err' + code;
    st.fail = true;
    setMsg(MSG[key] || MSG.err2, 'err');
    syncUi();
  }

  function destroyPlayer() {
    stopTick();
    if (st.player) {
      try { st.player.pauseVideo(); } catch (e) {}
      try { st.player.destroy(); } catch (e) {}
    }
    st.player = null;
    st.ready = false;
    st.playing = false;
  }

  function createPlayer(id) {
    destroyPlayer();
    if (!els.host) return;
    els.host.innerHTML = '';
    var ph = document.createElement('div');
    ph.id = 'ytPlayer';
    els.host.appendChild(ph);
    var vars = {
      playsinline: 1,
      enablejsapi: 1,
      rel: 0,
      modestbranding: 1,
      autoplay: 0,
      controls: 1
    };
    try {
      if (root.location && /^https?:/.test(root.location.protocol)) vars.origin = root.location.origin;
    } catch (e) {}
    try {
      st.player = new root.YT.Player('ytPlayer', {
        videoId: id,
        playerVars: vars,
        events: { onReady: onReady, onStateChange: onState, onError: onError }
      });
    } catch (e) {
      st.player = null;
      st.fail = true;
      setMsg(MSG.apifail, 'err');
      syncUi();
    }
  }

  /* ---------- 동작 ---------- */
  function play() {
    if (!st.ready) { setMsg(MSG.notready); return; }
    try { st.player.playVideo(); } catch (e) {}
    root.setTimeout(syncUi, 120);
  }

  function pause() {
    if (st.player && st.ready) { try { st.player.pauseVideo(); } catch (e) {} }
    root.setTimeout(syncUi, 120);
  }

  function toggle() {
    if (!st.ready) { setMsg(MSG.notready); return; }
    if (playerState() === 1) pause(); else play();
  }

  function seekTo(t) {
    if (!st.ready) return;
    var dur = st.duration || 0;
    var nt = Math.max(0, dur > 0 ? Math.min(dur - 0.15, t) : t);
    try { st.player.seekTo(nt, true); } catch (e) {}
    updateProgress();
  }

  function cueBack() {
    if (!st.ready) { setMsg(MSG.notready); return; }
    try { st.player.pauseVideo(); } catch (e) {}
    seekTo(st.cueSet ? st.cue : 0);
    root.setTimeout(syncUi, 120);
  }

  function setCue() {
    if (!st.ready) { setMsg(MSG.notready); return; }
    var t = 0;
    try { t = st.player.getCurrentTime() || 0; } catch (e) {}
    st.cue = t;
    st.cueSet = true;
    updateProgress();
    if (els.deck) {
      els.deck.classList.remove('cueset');
      void els.deck.offsetWidth;
      els.deck.classList.add('cueset');
      root.setTimeout(function () { if (els.deck) els.deck.classList.remove('cueset'); }, 500);
    }
    setMsg('큐 지점을 ' + fmtTime(t) + '에 잡았어. CUE를 누르면 여기로 와.', 'ok');
  }

  function nudge(delta) {
    if (!st.ready) { setMsg(MSG.notready); return; }
    var cur = 0;
    try { cur = st.player.getCurrentTime() || 0; } catch (e) {}
    seekTo(cur + delta);
  }

  function setRate(r) {
    st.rate = r;
    if (st.ready) { try { st.player.setPlaybackRate(r); } catch (e) {} }
    if (els.rates) {
      var bs = els.rates.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) {
        bs[i].classList.toggle('on', parseFloat(bs[i].getAttribute('data-rate')) === r);
      }
    }
  }

  function loadVideo(id) {
    st.videoId = id;
    st.fail = false;
    st.cue = 0;
    st.cueSet = false;
    st.duration = 0;
    if (els.time) els.time.textContent = '0:00';
    if (els.dur) els.dur.textContent = '--:--';
    if (els.fill) els.fill.style.width = '0%';
    if (els.cueMark) els.cueMark.style.display = 'none';
    setOpen(true);
    syncUi();
    setMsg(MSG.loading);
    setState('불러오는 중');
    if (api.state === 3) api.state = 0;
    loadApi(function (err) {
      if (err || !root.YT || !root.YT.Player) {
        st.fail = true;
        setMsg(MSG.apifail, 'err');
        syncUi();
        return;
      }
      if (st.player && st.ready) {
        try {
          st.player.cueVideoById(id);
          st.player.setPlaybackRate(st.rate);
        } catch (e) {
          createPlayer(id);
          return;
        }
        setMsg(MSG.ok, 'ok');
        syncUi();
        startTick();
      } else {
        createPlayer(id);
      }
    });
  }

  function loadFromInput() {
    var res = parseId(els.url ? els.url.value : '');
    if (!res.ok) {
      setMsg(messageFor(res.reason), 'err');
      setState('링크 확인');
      setOpen(true);
      if (els.deck) {
        els.deck.classList.remove('badlink');
        void els.deck.offsetWidth;
        els.deck.classList.add('badlink');
        root.setTimeout(function () { if (els.deck) els.deck.classList.remove('badlink'); }, 600);
      }
      return;
    }
    loadVideo(res.id);
  }

  function clearAll() {
    if (els.url) els.url.value = '';
    st.videoId = '';
    st.fail = false;
    st.cue = 0;
    st.cueSet = false;
    st.duration = 0;
    destroyPlayer();
    if (els.host) els.host.innerHTML = '<p class="ytPh" id="ytPh">링크를 불러오면 여기서 인라인으로 재생돼</p>';
    if (els.time) els.time.textContent = '0:00';
    if (els.dur) els.dur.textContent = '--:--';
    if (els.fill) els.fill.style.width = '0%';
    if (els.cueMark) els.cueMark.style.display = 'none';
    setMsg('');
    setState('링크를 붙여넣어 봐');
    syncUi();
  }

  /* ---------- 초기화 ---------- */
  function init() {
    if (els.deck) return;
    els.deck = $('ytDeck');
    els.head = $('ytHead');
    els.state = $('ytState');
    els.url = $('ytUrl');
    els.load = $('ytLoad');
    els.clear = $('ytClear');
    els.msg = $('ytMsg');
    els.host = $('ytHost');
    els.body = $('ytBody');
    els.play = $('ytPlay');
    els.cue = $('ytCue');
    els.setCue = $('ytSetCue');
    els.back = $('ytBack');
    els.fwd = $('ytFwd');
    els.time = $('ytTime');
    els.dur = $('ytDur');
    els.fill = $('ytProgFill');
    els.cueMark = $('ytCueMark');
    els.prog = $('ytProg');
    els.rates = $('ytRates');
    if (!els.deck) return;

    on(els.head, 'click', function () { setOpen(!st.open); });
    on(els.load, 'click', loadFromInput);
    on(els.clear, 'click', clearAll);
    on(els.url, 'keydown', function (e) {
      if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); loadFromInput(); }
    });
    on(els.url, 'input', function () { if (els.msg && els.msg.classList.contains('err')) setMsg(''); });
    on(els.play, 'click', toggle);
    on(els.cue, 'click', cueBack);
    on(els.setCue, 'click', setCue);
    on(els.back, 'click', function () { nudge(-5); });
    on(els.fwd, 'click', function () { nudge(5); });
    if (els.rates) {
      on(els.rates, 'click', function (e) {
        var t = e.target;
        while (t && t !== els.rates && !t.getAttribute('data-rate')) t = t.parentNode;
        if (!t || t === els.rates) return;
        var r = parseFloat(t.getAttribute('data-rate'));
        if (r > 0) setRate(r);
      });
    }
    if (els.prog) {
      var seekAt = function (e) {
        if (!st.ready || !st.duration) return;
        var r = els.prog.getBoundingClientRect();
        var p = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        seekTo(p * st.duration);
      };
      on(els.prog, 'pointerdown', function (e) { e.preventDefault(); seekAt(e); });
      on(els.prog, 'keydown', function (e) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-5); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); nudge(5); }
      });
    }
    syncUi();
  }

  root.NPYT = {
    init: init,
    parseId: parseId,
    messageFor: messageFor,
    loadVideo: loadVideo,
    clear: clearAll,
    pause: pause,
    play: play,
    toggle: toggle,
    setOpen: setOpen,
    isOpen: function () { return st.open; },
    player: function () { return st.player; },
    state: function () { return { ready: st.ready, playing: st.playing, cue: st.cue, cueSet: st.cueSet, rate: st.rate, duration: st.duration, videoId: st.videoId }; }
  };
})(window);
