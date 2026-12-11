/* ============================================================
   NEON PULSE :: dj.js  —  DJ 턴테이블 모드
   두 개의 바이닐 덱(스크래치/템포), 크로스페이더, FX, 8개 비트 패드
   ============================================================ */
(function (root) {
  'use strict';

  var STYLES = [
    { key: 'house', label: 'HOUSE', bpm: 122, color: '#ffb038' },
    { key: 'synth', label: 'SYNTH', bpm: 124, color: '#26e8ff' },
    { key: 'trap', label: 'TRAP', bpm: 140, color: '#ff2ea6' }
  ];

  var PADS = [
    { id: 'kick', label: 'KICK', sub: '킥', color: '#26e8ff' },
    { id: 'snare', label: 'SNARE', sub: '스네어', color: '#b6ff3b' },
    { id: 'hat', label: 'HAT', sub: '하이햇', color: '#ffb038' },
    { id: 'drop', label: '808', sub: '베이스 드롭', color: '#ff2ea6' },
    { id: 'horn', label: 'HORN', sub: '에어혼', color: '#9a5cff' },
    { id: 'chord', label: 'CHORD', sub: '신스 코드', color: '#26e8ff' },
    { id: 'laser', label: 'LASER', sub: '레이저', color: '#b6ff3b' },
    { id: 'riser', label: 'RISER', sub: '상승 FX', color: '#ff2ea6' }
  ];

  var decks = [];
  var raf = 0, lastT = 0, active = false, entered = false;
  var mix = 0;
  var echoOn = false;
  var scratchF = null, scratchR = null;
  var lastScratchT = 0;
  var padVoices = [], padEcho = [], padIdx = [];
  var els = {};

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }
  function $(id) { return document.getElementById(id); }

  /* 짧은 안내 토스트 */
  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'npToast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    if (toastT) root.clearTimeout(toastT);
    toastT = root.setTimeout(function () { toastEl.classList.remove('on'); toastT = 0; }, 2600);
  }

  /* 파일명을 덱 안에 들어가는 길이로 줄임 */
  function shortName(name, max) {
    var s = String(name || '');
    s = s.replace(/\.[A-Za-z0-9]{2,5}$/, '');
    max = max || 10;
    if (s.length <= max) return s;
    return s.slice(0, max - 1) + '…';
  }

  /* ================= Deck ================= */
  function Deck(tag, color, styleIdx) {
    this.tag = tag;
    this.color = color;
    this.styleIdx = styleIdx;
    this.loop = null;
    this.el = null;
    this.mode = 'loop';          /* 'loop' = 내장 루프, 'file' = 내 음악 파일 */
    this.fileName = '';
    this.objUrl = null;
    this.playing = false;
    this.loading = false;
    this.angle = 0;
    this.tempo = 0;
    this.gain = 1;
    this.muted = false;
    this.dragging = false;
    this.grabPlaying = false;
    this.lastAng = 0;
    this.lastMoveT = 0;
    this.ui = {
      card: $('deck' + tag),
      platter: $('pl' + tag),
      vinyl: $('vin' + tag),
      ring: $('ring' + tag),
      play: $('play' + tag),
      cue: $('cue' + tag),
      style: $('style' + tag),
      styleName: $('styleName' + tag),
      label: $('label' + tag),
      wave: $('wave' + tag),
      tempo: $('tempo' + tag),
      tempoVal: $('tempo' + tag + 'Val'),
      tag: $('tag' + tag),
      pick: $('fileBtn' + tag),
      fileInput: $('fileInput' + tag)
    };
    if (this.ui.tag) this.ui.tag.textContent = 'DECK ' + tag;
  }

  Deck.prototype.mount = function () {
    var self = this;
    var u = this.ui;

    if (u.play) u.play.addEventListener('click', function () { self.toggle(); });
    if (u.cue) u.cue.addEventListener('click', function () { self.cue(); });
    if (u.style) u.style.addEventListener('click', function () { self.cycleStyle(); });
    if (u.tempo) {
      u.tempo.addEventListener('input', function () {
        self.tempo = parseFloat(u.tempo.value) || 0;
        if (u.tempoVal) u.tempoVal.textContent = (self.tempo > 0 ? '+' : '') + self.tempo.toFixed(1) + '%';
        self.applyRate();
      });
    }

    if (u.pick && u.fileInput) {
      u.pick.addEventListener('click', function () {
        try { u.fileInput.value = ''; } catch (e) {}
        u.fileInput.click();
      });
      u.fileInput.addEventListener('change', function () {
        var f = u.fileInput.files && u.fileInput.files[0];
        if (f) self.loadFile(f);
      });
    }

    if (u.platter) {
      u.platter.addEventListener('pointerdown', function (e) { self.grabStart(e); }, { passive: false });
      u.platter.addEventListener('pointermove', function (e) { self.grabMove(e); }, { passive: false });
      u.platter.addEventListener('pointerup', function (e) { self.grabEnd(e); }, { passive: false });
      u.platter.addEventListener('pointercancel', function (e) { self.grabEnd(e); }, { passive: false });
      u.platter.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
  };

  Deck.prototype.styleInfo = function () { return STYLES[this.styleIdx]; };

  Deck.prototype.setLabel = function (txt) {
    if (this.ui.styleName) this.ui.styleName.textContent = txt;
    if (this.ui.label) this.ui.label.textContent = txt;
    if (this.ui.style) this.ui.style.textContent = txt + ' ▸';
  };

  Deck.prototype.cycleStyle = function () {
    var next = (this.styleIdx + 1) % STYLES.length;
    var wasPlaying = this.playing || this.loading;
    this.loadStyle(next, wasPlaying);
  };

  Deck.prototype.loadStyle = function (idx, autoplay) {
    var self = this;
    this._tok = (this._tok || 0) + 1;
    var tok = this._tok;
    this.styleIdx = idx;
    var st = STYLES[idx];
    this.loading = true;
    this.pause();
    this.clearFile();
    this.setLabel(st.label + '…');
    if (this.ui.card) this.ui.card.classList.add('loading');
    if (this.ui.style) this.ui.style.style.borderColor = st.color;
    root.setTimeout(function () {
      if (tok !== self._tok) return;
      var loop = NPAudio.buildLoop(st.key, st.bpm);
      if (tok !== self._tok) return;
      self.loop = loop;
      self.mode = 'loop';
      self.loading = false;
      self.setLabel(st.label);
      if (self.ui.card) self.ui.card.classList.remove('loading');
      if (self.el) {
        NPAudio.stopEl(self.el, true);
        if (self.el.parentNode) self.el.parentNode.removeChild(self.el);
      }
      self.el = NPAudio.makeEl(loop.url, true);
      document.body.appendChild(self.el);
      self.applyRate();
      self.applyGain();
      if (autoplay) self.play();
      else { self.playing = false; self.syncPlay(); }
      self._ringDirty = true;
      root.setTimeout(function () { self.drawWave(); }, 30);
    }, 40);
  };

  Deck.prototype.hasLoop = function () { return !!this.el; };

  /* --- 내 음악 파일 --- */
  Deck.prototype.clearFile = function () {
    if (this.objUrl) {
      try { URL.revokeObjectURL(this.objUrl); } catch (e) {}
    }
    this.objUrl = null;
    this.fileName = '';
    this.mode = 'loop';
    if (this.ui.card) this.ui.card.classList.remove('file');
    if (this.ui.style) this.ui.style.classList.remove('file');
    if (this.ui.styleName) this.ui.styleName.classList.remove('file');
    if (this.ui.pick) this.ui.pick.classList.remove('file');
  };

  Deck.prototype.setFileName = function (name) {
    this.fileName = name;
    this.mode = 'file';
    if (this.ui.styleName) this.ui.styleName.textContent = name;
    if (this.ui.label) this.ui.label.textContent = shortName(name, 9);
    if (this.ui.style) this.ui.style.textContent = '파일 ▸';
    if (this.ui.card) this.ui.card.classList.add('file');
    if (this.ui.style) this.ui.style.classList.add('file');
    if (this.ui.styleName) this.ui.styleName.classList.add('file');
    if (this.ui.pick) this.ui.pick.classList.add('file');
  };

  Deck.prototype.loadFile = function (file) {
    if (!file) return;
    var name = file.name || '내 음원';
    var audioOk = !file.type || /^audio\//i.test(file.type) || /\.(mp3|m4a|m4b|mp4|aac|wav|wave|ogg|oga|opus|flac|aiff?|weba|caf)$/i.test(name);
    if (!audioOk) {
      toast('오디오 파일만 불러올 수 있어 (MP3 · M4A · WAV)');
      return;
    }
    this._tok = (this._tok || 0) + 1;
    this.loading = false;
    if (this.ui.card) this.ui.card.classList.remove('loading');
    this.pause();
    this.clearFile();
    if (this.el) {
      NPAudio.stopEl(this.el, true);
      if (this.el.parentNode) this.el.parentNode.removeChild(this.el);
      this.el = null;
    }
    this.loop = null;
    this.angle = 0;
    this._dur = 0;
    var url = null;
    try { url = URL.createObjectURL(file); } catch (e) { url = null; }
    if (!url) { toast('파일을 열지 못했어. 다시 시도해 줘'); return; }
    this.objUrl = url;
    var el = NPAudio.makeEl(url, false);
    this.el = el;
    document.body.appendChild(el);
    this.setFileName(name);
    var self = this;
    var onMeta = function () {
      self._dur = (el.duration && isFinite(el.duration)) ? el.duration : 0;
      self._ringDirty = true;
      self.drawWave();
    };
    el.addEventListener('loadedmetadata', onMeta);
    el.addEventListener('durationchange', onMeta);
    el.addEventListener('ended', function () {
      self.playing = false;
      self.syncPlay();
      if (self.ui.card) self.ui.card.classList.remove('playing');
      self.drawWave();
    });
    this.applyRate();
    this.applyGain();
    this.syncPlay();
    this._ringDirty = true;
    root.setTimeout(function () { self.drawWave(); }, 40);
    toast('DECK ' + this.tag + '에 ' + shortName(name, 18) + ' 불러왔어');
  };

  Deck.prototype.play = function () {
    if (!this.el) { this.loadStyle(this.styleIdx, true); return; }
    this.playing = true;
    if (this.mode === 'file') {
      try {
        var p = this.el.play();
        if (p && p.then) p.then(null, function () {});
      } catch (e) {}
    } else {
      NPAudio.playEl(this.el, null);
    }
    this.syncPlay();
    if (this.ui.card) this.ui.card.classList.add('playing');
  };

  Deck.prototype.pause = function () {
    this.playing = false;
    if (this.el) NPAudio.stopEl(this.el, false);
    this.syncPlay();
    if (this.ui.card) this.ui.card.classList.remove('playing');
  };

  Deck.prototype.toggle = function () {
    if (this.playing) this.pause(); else this.play();
  };

  Deck.prototype.cue = function () {
    this.playing = false;
    if (this.el) { NPAudio.stopEl(this.el, true); }
    this.syncPlay();
    this.angle = 0;
    if (this.ui.card) this.ui.card.classList.remove('playing');
    this.drawWave();
    var u = this.ui.vinyl;
    if (u) {
      u.classList.add('cueflash');
      root.setTimeout(function () { u.classList.remove('cueflash'); }, 260);
    }
    var el = this.ui.platter;
    if (el) el.classList.add('cued');
    root.setTimeout(function () { if (el) el.classList.remove('cued'); }, 380);
  };

  Deck.prototype.syncPlay = function () {
    var b = this.ui.play;
    if (!b) return;
    b.textContent = this.playing ? '❚❚' : '▶';
    b.classList.toggle('on', this.playing);
  };

  Deck.prototype.applyRate = function () {
    if (!this.el) return;
    try { this.el.playbackRate = clamp(1 + this.tempo / 100, 0.5, 1.5); } catch (e) {}
  };

  Deck.prototype.applyGain = function () {
    if (!this.el) return;
    NPAudio.setGain(this.el, this.muted ? 0 : this.gain);
  };

  Deck.prototype.setGain = function (v, muted) {
    this.gain = v;
    this.muted = !!muted;
    this.applyGain();
  };

  /* --- 스크래치 --- */
  Deck.prototype.angleAt = function (e) {
    var el = this.ui.platter;
    if (!el) return 0;
    var r = el.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  };

  Deck.prototype.grabStart = function (e) {
    e.preventDefault();
    this.dragging = true;
    this.grabPlaying = this.playing;
    this.lastAng = this.angleAt(e);
    this.lastMoveT = now();
    if (this.el) { try { this.el.pause(); } catch (err) {} }
    if (this.ui.platter) {
      this.ui.platter.classList.add('grabbing');
      if (this.ui.platter.setPointerCapture) { try { this.ui.platter.setPointerCapture(e.pointerId); } catch (err) {} }
    }
  };

  Deck.prototype.grabMove = function (e) {
    if (!this.dragging) return;
    e.preventDefault();
    var a = this.angleAt(e);
    var d = a - this.lastAng;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    this.lastAng = a;
    this.angle += d * 2.4;
    var t = now();
    var dt = Math.max(6, t - this.lastMoveT) / 1000;
    this.lastMoveT = t;
    var speed = Math.abs(d * 2.4) / dt;
    if (Math.abs(d) > 0.5) {
      scratchSound(d > 0 ? 1 : -1, speed);
      if (this.ui.platter) this.ui.platter.classList.add('scratching');
      /* 판을 돌린 만큼 실제 재생 위치도 이동 (스크럽) */
      var dur = this.mode === 'file' ? (this._dur || 0) : (this.loop ? this.loop.dur : 0);
      if (this.el && dur > 0) {
        try {
          var cur = this.el.currentTime || 0;
          this.el.currentTime = clamp(cur + (d / 360) * 0.7, 0, Math.max(0, dur - 0.05));
        } catch (err) {}
      }
    }
  };

  Deck.prototype.grabEnd = function (e) {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.ui.platter) this.ui.platter.classList.remove('grabbing', 'scratching');
    if (this.grabPlaying && this.playing && this.el) {
      if (this.mode === 'file') {
        try {
          var p = this.el.play();
          if (p && p.then) p.then(null, function () {});
        } catch (e) {}
      } else {
        NPAudio.playEl(this.el, null);
      }
    }
    this.grabPlaying = false;
    this.drawWave();
  };

  /* 루프 파형 + 재생 위치 */
  Deck.prototype.drawWave = function () {
    var c = this.ui.wave;
    if (!c) return;
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      this._wctx = null;
    }
    var g = this._wctx;
    if (!g) g = this._wctx = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var i, bw, x, played, px;

    if (!this.loop || !this.loop.wave) {
      /* 내 파일: 파형 대신 재생 진행률 바 */
      if (this.mode !== 'file' || !this.el) return;
      var dur = this._dur || 0;
      var cur = 0;
      try { cur = this.el.currentTime || 0; } catch (e) { cur = 0; }
      if (!dur && this.el.duration && isFinite(this.el.duration)) dur = this.el.duration;
      var fpos = dur > 0 ? clamp(cur / dur, 0, 1) : 0;
      var segs = 56, sw = w / segs, bh = Math.max(2, h * 0.44);
      for (i = 0; i < segs; i++) {
        played = (i / segs) <= fpos;
        g.fillStyle = played ? this.color : 'rgba(120,170,220,.24)';
        g.fillRect(i * sw + 0.5, (h - bh) / 2, Math.max(1, sw - 1.5), bh);
      }
      px = fpos * w;
      g.fillStyle = '#ffffff';
      g.fillRect(px - 0.75, 2, 1.5, h - 4);
      return;
    }

    var wave = this.loop.wave, n = wave.length;
    bw = w / n;
    var pos = 0;
    if (this.el && this.loop.dur) {
      try { pos = ((this.el.currentTime || 0) % this.loop.dur) / this.loop.dur; } catch (e) { pos = 0; }
    }
    for (i = 0; i < n; i++) {
      var amp = wave[i];
      var bh2 = Math.max(1.5, amp * (h - 8));
      x = i * bw;
      played = (i / n) <= pos;
      g.fillStyle = played ? this.color : 'rgba(120,170,220,.28)';
      g.fillRect(x + 0.5, (h - bh2) / 2, Math.max(1, bw - 1), bh2);
    }
    px = pos * w;
    g.fillStyle = '#ffffff';
    g.fillRect(px - 0.75, 2, 1.5, h - 4);
  };

  Deck.prototype.tick = function (dt) {
    if (!this.dragging && this.playing) {
      this.angle += 210 * (1 + this.tempo / 100) * dt;
    }
    if (this.angle > 3600) this.angle -= 3600;
    if (this.angle < -3600) this.angle += 3600;
    if (this.angle !== this._drawnAngle) {
      this._drawnAngle = this.angle;
      var v = this.ui.vinyl;
      if (v) v.style.transform = 'rotate(' + this.angle.toFixed(1) + 'deg)';
      this._ringDirty = true;
    }
    this._wt = (this._wt || 0) + dt;
    if (this._wt > 0.08) { this._wt = 0; this.drawWave(); }
  };

  Deck.prototype.needsRing = function () {
    return !!this._ringDirty;
  };

  /* ================= 스크래치 사운드 ================= */
  function scratchSound(dir, speed) {
    var t = now();
    if (t - lastScratchT < 70) return;
    lastScratchT = t;
    var el = dir > 0 ? scratchF : scratchR;
    if (!el) return;
    try { el.playbackRate = clamp(0.5 + speed / 1400, 0.5, 2.3); } catch (e) {}
    NPAudio.playEl(el, 0);
  }

  /* ================= 크로스페이더 ================= */
  function setMix(v) {
    mix = clamp(v, -1, 1);
    var a = 0.5, b = 0.5;
    if (NPAudio.volSupported) {
      a = Math.cos((mix + 1) / 2 * Math.PI / 2);
      b = Math.sin((mix + 1) / 2 * Math.PI / 2);
    } else {
      a = mix > 0.55 ? 0 : 1;
      b = mix < -0.55 ? 0 : 1;
    }
    decks[0].setGain(a * a, a <= 0.001);
    decks[1].setGain(b * b, b <= 0.001);
    if (els.knob && els.track) {
      var w = els.track.clientWidth - 34;
      els.knob.style.left = (17 + (mix + 1) / 2 * Math.max(0, w)) + 'px';
    }
    if (els.xfA) els.xfA.classList.toggle('lit', mix < 0.4);
    if (els.xfB) els.xfB.classList.toggle('lit', mix > -0.4);
  }

  function bindXf() {
    var tr = els.track;
    if (!tr) return;
    var dragging = false;
    function pos(e) {
      var r = tr.getBoundingClientRect();
      var p = (e.clientX - r.left) / Math.max(1, r.width);
      setMix(p * 2 - 1);
    }
    tr.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      dragging = true;
      if (tr.setPointerCapture) { try { tr.setPointerCapture(e.pointerId); } catch (err) {} }
      pos(e);
    }, { passive: false });
    tr.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      e.preventDefault();
      pos(e);
    }, { passive: false });
    tr.addEventListener('pointerup', function () { dragging = false; });
    tr.addEventListener('pointercancel', function () { dragging = false; });
  }

  /* ================= 패드 ================= */
  function buildPads() {
    var host = els.pads;
    if (!host) return;
    host.innerHTML = '';
    for (var i = 0; i < PADS.length; i++) {
      (function (idx) {
        var p = PADS[idx];
        var b = document.createElement('button');
        b.className = 'djpad';
        b.setAttribute('data-i', String(idx));
        b.style.setProperty('--pc', p.color);
        b.innerHTML = '<b>' + p.label + '</b><i>' + p.sub + '</i>';
        b.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          hitPad(idx);
        }, { passive: false });
        b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        host.appendChild(b);
      })(i);
    }
    for (var k = 0; k < PADS.length; k++) {
      var pool = [];
      for (var v = 0; v < 2; v++) {
        var el = NPAudio.makeEl(NPAudio.shot(PADS[k].id), false);
        document.body.appendChild(el);
        pool.push(el);
      }
      padVoices.push(pool);
      padIdx.push(0);
    }
  }

  function hitPad(i) {
    var pool = padVoices[i];
    if (!pool) return;
    var v = padIdx[i] = (padIdx[i] + 1) % pool.length;
    NPAudio.playEl(pool[v], 0);
    var btn = els.pads ? els.pads.children[i] : null;
    if (btn) {
      btn.classList.remove('hit');
      void btn.offsetWidth;
      btn.classList.add('hit');
    }
    if (echoOn) {
      var v2 = (v + 1) % pool.length;
      root.setTimeout(function () { NPAudio.playEl(pool[v2], 0); }, 165);
      root.setTimeout(function () { NPAudio.playEl(pool[v], 0); }, 330);
    }
  }

  /* ================= FX ================= */
  var fxPool = {};
  function fxEl(name) {
    if (!fxPool[name]) {
      fxPool[name] = NPAudio.makeEl(NPAudio.shot(name), false);
      document.body.appendChild(fxPool[name]);
    }
    return fxPool[name];
  }

  function bindFx() {
    if (els.fxFilter) els.fxFilter.addEventListener('click', function () {
      NPAudio.playEl(fxEl('fxfilter'), 0);
      flash(els.fxFilter);
    });
    if (els.fxBass) els.fxBass.addEventListener('click', function () {
      NPAudio.playEl(fxEl('fxbass'), 0);
      flash(els.fxBass);
      var host = $('s-dj');
      if (host) {
        host.classList.remove('shake');
        void host.offsetWidth;
        host.classList.add('shake');
        root.setTimeout(function () { host.classList.remove('shake'); }, 420);
      }
    });
    if (els.fxEcho) els.fxEcho.addEventListener('click', function () {
      echoOn = !echoOn;
      els.fxEcho.classList.toggle('on', echoOn);
      els.fxEcho.classList.toggle('lit', echoOn);
      NPAudio.playEl(fxEl(echoOn ? 'fxecho' : 'tick'), 0);
    });
  }

  function flash(el) {
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  /* ================= 파형 링 ================= */
  function sizeRing(d) {
    var c = d.ui.ring;
    if (!c) return;
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      d._ctx = null;
    }
  }

  function drawRing(d, force) {
    var c = d.ui.ring;
    if (!c) return;
    sizeRing(d);
    if (!c.width) return;
    var g = d._ctx;
    if (!g) { g = d._ctx = c.getContext('2d'); }
    var dpr = c.width / Math.max(1, c.clientWidth);
    var W = c.clientWidth, H = c.clientHeight;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var cx = W / 2, cy = H / 2;
    var base = Math.min(W, H) * 0.485;
    var wave = (d.loop && d.loop.wave) ? d.loop.wave : null;
    var n = wave ? wave.length : 64;
    var ang0 = d.angle * Math.PI / 180;
    g.save();
    g.translate(cx, cy);
    g.rotate(ang0);
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var amp = wave ? wave[i] : 0.3;
      var len = 3 + amp * Math.min(W, H) * 0.09;
      var x1 = Math.cos(a) * (base - len), y1 = Math.sin(a) * (base - len);
      var x2 = Math.cos(a) * base, y2 = Math.sin(a) * base;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokeStyle = (i % 4 === 0) ? d.color : 'rgba(120,190,255,0.35)';
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
  }

  /* ================= 프레임 ================= */
  var lastRingT = 0;
  function frame(ts) {
    raf = 0;
    if (!active) return;
    if (!ts) ts = now();
    var dt = Math.min(0.05, (ts - (lastT || ts)) / 1000);
    lastT = ts;
    var rings = (ts - lastRingT) > 34;
    if (rings) lastRingT = ts;
    for (var i = 0; i < decks.length; i++) {
      var d = decks[i];
      d.tick(dt);
      if (rings && (d._ringDirty || d.dragging)) { drawRing(d, false); d._ringDirty = false; }
    }
    raf = root.requestAnimationFrame(frame);
  }

  function ensureLoop() {
    if (!raf) { lastT = now(); raf = root.requestAnimationFrame(frame); }
  }

  /* ================= 스크롤 안내 페이드 ================= */
  var scrollEl = null, fadeEl = null;
  function updateFade() {
    if (!scrollEl || !fadeEl) return;
    var more = (scrollEl.scrollHeight - scrollEl.clientHeight - scrollEl.scrollTop) > 6;
    fadeEl.classList.toggle('on', more);
  }

  /* ================= 공개 ================= */
  function init() {
    els.track = $('xfTrack');
    els.knob = $('xfKnob');
    els.xfA = $('xfA');
    els.xfB = $('xfB');
    els.pads = $('djPads');
    els.fxFilter = $('fxFilter');
    els.fxBass = $('fxBass');
    els.fxEcho = $('fxEcho');

    decks = [new Deck('A', '#26e8ff', 1), new Deck('B', '#ff2ea6', 2)];
    for (var i = 0; i < decks.length; i++) decks[i].mount();

    scratchF = NPAudio.makeEl(NPAudio.shot('scratch'), false);
    scratchR = NPAudio.makeEl(NPAudio.shot('scratchRev'), false);
    document.body.appendChild(scratchF);
    document.body.appendChild(scratchR);

    buildPads();
    bindXf();
    bindFx();
    setMix(0);
    scrollEl = $('djScroll');
    fadeEl = $('djFade');
    if (scrollEl) {
      scrollEl.addEventListener('scroll', updateFade, { passive: true });
      if (root.ResizeObserver) {
        try { new root.ResizeObserver(updateFade).observe(scrollEl); } catch (e) {}
      }
    }
    if (root.NPYT && root.NPYT.init) root.NPYT.init();
    updateFade();
  }

  function enter() {
    active = true;
    if (document.body) document.body.classList.add('in-dj');
    ensureLoop();
    if (!entered) {
      entered = true;
      decks[0].loadStyle(decks[0].styleIdx, false);
      root.setTimeout(function () { decks[1].loadStyle(decks[1].styleIdx, false); }, 30);
    } else {
      for (var i = 0; i < decks.length; i++) { decks[i].applyGain(); decks[i].applyRate(); }
    }
    setMix(mix);
    for (var k = 0; k < decks.length; k++) sizeRing(decks[k]);
    root.setTimeout(updateFade, 60);
    root.setTimeout(updateFade, 400);
  }

  function leave() {
    active = false;
    if (document.body) document.body.classList.remove('in-dj');
    if (raf) { root.cancelAnimationFrame(raf); raf = 0; }
    for (var i = 0; i < decks.length; i++) {
      if (decks[i].playing) decks[i].pause();
    }
    if (root.NPYT && root.NPYT.pause) root.NPYT.pause();
  }

  function stopAll() {
    for (var i = 0; i < decks.length; i++) decks[i].pause();
    if (root.NPYT && root.NPYT.pause) root.NPYT.pause();
  }

  function layout() {
    for (var i = 0; i < decks.length; i++) {
      sizeRing(decks[i]);
      decks[i]._ctx = null;
      decks[i]._ringDirty = true;
      drawRing(decks[i], true);
      decks[i].drawWave();
    }
    setMix(mix);
    updateFade();
  }

  root.NPDJ = {
    init: init,
    enter: enter,
    leave: leave,
    stopAll: stopAll,
    layout: layout,
    decks: function () { return decks; }
  };
})(window);
