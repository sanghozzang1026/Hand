/* ESCAPE OPS — 합성 효과음(WAV) 엔진 + 화면 연출 */
(function (global) {
  'use strict';

  const SR = 22050;

  /* ================= WAV 합성 ================= */

  function encodeWav(samples, sampleRate) {
    const n = samples.length;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const w = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE');
    w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);            // PCM
    v.setUint16(22, 1, true);            // mono
    v.setUint32(24, sampleRate, true);
    v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) {
      let s = samples[i];
      if (s > 1) s = 1; else if (s < -1) s = -1;
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function normalize(s, peak) {
    peak = peak || 0.92;
    let m = 0;
    for (let i = 0; i < s.length; i++) { const a = Math.abs(s[i]); if (a > m) m = a; }
    if (m > 0.0001) { const g = peak / m; for (let i = 0; i < s.length; i++) s[i] *= g; }
    return s;
  }

  // 간단한 콤 필터 잔향 (인-플레이스 피드백)
  function reverb(s, mix, taps) {
    taps = taps || [[0.031, 0.42], [0.058, 0.3], [0.089, 0.22], [0.131, 0.15], [0.19, 0.1]];
    const out = Float32Array.from(s);
    for (let k = 0; k < taps.length; k++) {
      const d = Math.round(taps[k][0] * SR);
      const g = taps[k][1] * (mix === undefined ? 1 : mix);
      for (let i = d; i < out.length; i++) {
        const x = out[i] + out[i - d] * g;
        out[i] = y_limit(x);
      }
    }
    return out;
  }
  function y_limit(x) { return x > 1.4 ? 1.4 : (x < -1.4 ? -1.4 : x); }

  const builders = {
    // 😱 비명 / 점프스케어
    scream() {
      const dur = 1.7, n = Math.floor(dur * SR), s = new Float32Array(n);
      let ph = 0, lp = 0, lp2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const f = 780 * Math.pow(0.5, Math.min(1, t / 1.25)) * (1 + 0.05 * Math.sin(2 * Math.PI * 6.1 * t));
        ph += 2 * Math.PI * f / SR;
        const saw = 2 * ((ph / (2 * Math.PI)) % 1) - 1;
        const noise = Math.random() * 2 - 1;
        lp += 0.3 * (noise - lp);
        lp2 += 0.09 * (lp - lp2);
        let x = saw * 0.45 + (lp - lp2) * 1.6 + Math.sin(ph * 2.03) * 0.22;
        x += Math.sin(ph * 3.01) * 0.08 * Math.sin(t * 40);
        const env = Math.min(1, t / 0.045) * Math.exp(-Math.max(0, t - 1.1) * 3.4);
        s[i] = Math.tanh(x * 2.4) * env;
      }
      return normalize(reverb(s, 1.0), 0.95);
    },

    // 👻 귀신 속삭임
    whisper() {
      const dur = 3.8, n = Math.floor(dur * SR), s = new Float32Array(n);
      let low = 0, band = 0, low2 = 0, band2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const syl = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 1.25 * t + 0.7 * Math.sin(2 * Math.PI * 0.37 * t))), 2.4);
        const f1 = 2 * Math.sin(Math.PI * (880 + 620 * Math.sin(2 * Math.PI * 0.63 * t)) / SR);
        const x = (Math.random() * 2 - 1);
        const high = x - low - 0.15 * band;
        band += f1 * high; low += f1 * band;
        const f2 = 2 * Math.sin(Math.PI * (2500 + 500 * Math.sin(2 * Math.PI * 1.07 * t)) / SR);
        const high2 = x - low2 - 0.3 * band2;
        band2 += f2 * high2; low2 += f2 * band2;
        const env = Math.min(1, t / 0.4) * Math.min(1, (dur - t) / 0.5);
        s[i] = (band * 0.85 + band2 * 0.3) * (0.18 + 0.9 * syl) * 0.5 * env;
      }
      return normalize(reverb(s, 0.55), 0.8);
    },

    // 🚪 철문 쾅
    slam() {
      const dur = 1.6, n = Math.floor(dur * SR), s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const thud = Math.sin(2 * Math.PI * (72 * Math.exp(-t * 6.5) + 34) * t) * Math.exp(-t * 6.2) * 1.0;
        const crash = (Math.random() * 2 - 1) * Math.exp(-t * 30) * 0.9;
        const ring =
          (Math.sin(2 * Math.PI * 1180 * t) * 0.3 +
           Math.sin(2 * Math.PI * 1970 * t) * 0.2 +
           Math.sin(2 * Math.PI * 3040 * t) * 0.12) * Math.exp(-t * 3.4);
        s[i] = thud + crash + ring * 0.7;
      }
      return normalize(reverb(s, 0.85), 0.95);
    },

    // 💓 심장박동 BGM (4초 루프)
    heart() {
      const dur = 4.0, n = Math.floor(dur * SR), s = new Float32Array(n);
      const beat = (t0, amp, len) => {
        const start = Math.floor(t0 * SR);
        const stop = Math.min(n, Math.floor((t0 + len) * SR));
        for (let i = start; i < stop; i++) {
          const t = i / SR - t0;
          const f = 54 * Math.exp(-t * 4.5) + 28;
          s[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 19) * amp;
        }
      };
      for (let c = 0; c < 4; c++) { beat(c * 1.0, 1.0, 0.6); beat(c * 1.0 + 0.31, 0.6, 0.5); }
      for (let i = 0; i < n; i++) s[i] += (Math.random() * 2 - 1) * 0.012;
      return normalize(s, 0.85);
    },

    // 🔔 힌트 알림음
    chime() {
      const dur = 2.6, n = Math.floor(dur * SR), s = new Float32Array(n);
      const strike = (t0, base, amp) => {
        const parts = [[1, 1], [2.01, 0.55], [3.02, 0.32], [4.72, 0.18], [6.1, 0.1]];
        for (let k = 0; k < parts.length; k++) {
          const f = base * parts[k][0], a = parts[k][1] * amp;
          const start = Math.floor(t0 * SR);
          for (let i = start; i < n; i++) {
            const t = i / SR - t0;
            s[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (2.6 + k * 1.1)) * a;
          }
        }
      };
      strike(0, 1046.5, 0.7);
      strike(0.34, 784.0, 0.55);
      strike(0.68, 1046.5, 0.35);
      return normalize(reverb(s, 0.5), 0.8);
    },

    // ⚠ 긴급 경고 (사이렌)
    siren() {
      const dur = 3.0, n = Math.floor(dur * SR), s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const f = 520 + 240 * Math.sin(2 * Math.PI * 0.9 * t);
        const env = Math.min(1, t / 0.2) * Math.min(1, (dur - t) / 0.4);
        s[i] = (Math.sin(2 * Math.PI * f * t) * 0.5 + Math.sin(2 * Math.PI * f * 2 * t) * 0.18) * env;
      }
      return normalize(s, 0.85);
    }
  };

  const LABELS = {
    scream: '비명/점프스케어',
    whisper: '귀신 속삭임',
    slam: '철문 쾅',
    heart: '심장박동 BGM',
    chime: '힌트 알림음',
    siren: '긴급 사이렌'
  };

  /* ================= 재생 엔진 ================= */

  const Sound = {
    armed: false,
    blocked: false,
    volume: 0.85,
    urls: {},
    pool: [],
    poolIndex: 0,
    loopEl: null,
    plays: [],       // 디버그/검증용 재생 기록
    built: false,

    build() {
      if (this.built) return;
      Object.keys(builders).forEach((name) => {
        this.urls[name] = URL.createObjectURL(encodeWav(builders[name](), SR));
      });
      this.silent = URL.createObjectURL(encodeWav(new Float32Array(Math.floor(SR * 0.05)), SR));
      this.built = true;
    },

    // 반드시 사용자 제스처(탭) 안에서 호출
    async arm() {
      this.build();
      if (this.armed) return true;
      const mk = (src, loop) => {
        const a = new Audio();
        a.preload = 'auto';
        a.setAttribute('playsinline', '');
        a.loop = !!loop;
        a.src = src;
        a.volume = this.volume;
        const p = a.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
        return a;
      };
      try {
        for (let i = 0; i < 6; i++) this.pool.push(mk(this.silent, false));
        this.loopEl = mk(this.urls.heart, true);
        this.loopEl.pause();
        this.loopEl.currentTime = 0;
        // 무전 오디오용 요소도 제스처 안에서 미리 만들어 둔다 (iOS 잠금 해제)
        this.radioEl = mk(this.silent, false);
        // TTS 잠금 해제
        if ('speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(' ');
          u.volume = 0;
          u.lang = 'ko-KR';
          speechSynthesis.speak(u);
          speechSynthesis.cancel();
        }
        // 무음 재생 후 정지
        setTimeout(() => {
          this.pool.forEach((a) => { try { a.pause(); a.currentTime = 0; } catch (e) { /* 무시 */ } });
        }, 120);
        this.armed = true;
        return true;
      } catch (e) {
        console.warn('[escape-ops] audio arm 실패', e);
        return false;
      }
    },

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      this.pool.forEach((a) => { a.volume = this.volume; });
      if (this.loopEl) this.loopEl.volume = this.volume * 0.75;
    },

    // iOS가 잠금을 다시 걸었을 때를 대비해, 탭할 때마다 유휴 요소를 조용히 깨운다
    prime() {
      if (!this.armed || !this.silent) return;
      this.pool.forEach((a) => {
        if (!a.paused) return;
        try {
          a.src = this.silent;
          const p = a.play();
          if (p && p.catch) p.catch(() => {});
          setTimeout(() => { try { a.pause(); a.currentTime = 0; } catch (e) { /* 무시 */ } }, 80);
        } catch (e) { /* 무시 */ }
      });
    },

    play(name, opts) {
      opts = opts || {};
      if (name === 'stop') { this.stop(); return false; }
      if (!builders[name]) return false;
      this.build();
      this.plays.push({ name, at: Date.now() });
      if (this.plays.length > 60) this.plays.shift();
      global.__EO_LAST_SOUND = name;

      if (name === 'heart') {
        if (!this.loopEl) {
          const a = new Audio(this.urls.heart);
          a.loop = true;
          a.setAttribute('playsinline', '');
          this.loopEl = a;
        }
        this.loopEl.volume = (opts.volume || this.volume) * 0.8;
        const p = this.loopEl.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
        return true;
      }

      if (!this.pool.length) {
        const a = new Audio();
        a.setAttribute('playsinline', '');
        this.pool.push(a);
      }
      const a = this.pool[this.poolIndex % this.pool.length];
      this.poolIndex++;
      try {
        a.pause();
        a.loop = false;
        a.src = this.urls[name];
        a.currentTime = 0;
        a.volume = opts.volume === undefined ? this.volume : opts.volume;
        const p = a.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
      } catch (e) {
        this.blocked = true;
      }
      return true;
    },

    stop() {
      this.pool.forEach((a) => { try { a.pause(); a.currentTime = 0; } catch (e) { /* 무시 */ } });
      if (this.loopEl) { try { this.loopEl.pause(); this.loopEl.currentTime = 0; } catch (e) { /* 무시 */ } }
      if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ } }
      global.__EO_LAST_SOUND = 'stop';
    },

    // 🎧 스피커 연결 확인 — 알림음 + 짧은 한국어 음성
    // 반드시 사용자 탭(제스처) 안에서 호출한다.
    testSpeaker(text, opts) {
      opts = opts || {};
      const msg = String(text || '스피커 연결 확인');
      this.build();
      global.__EO_LAST_SPEAKER = { text: msg, at: Date.now() };
      global.__EO_LAST_SOUND = 'chime';
      this.arm().then(() => {
        this.play('chime', { volume: 0.95 });
        setTimeout(() => this.speak(msg, { rate: 0.95, pitch: 0.62, volume: 1 }), 650);
        setTimeout(() => {
          if (this.blocked || !this.armed) {
            EO.toast('소리가 안 들리면 아이폰 설정 > 블루투스에서 스피커 연결을 확인하고, 무음 모드를 꺼 주세요.', { ms: 6500, tone: 'warn' });
          } else {
            EO.toast('테스트 소리를 보냈어요 · 안 들리면 설정 > 블루투스 · 무음 모드를 확인', { ms: 3800 });
          }
        }, 1500);
      });
      return msg;
    },

    speak(text, opts) {
      opts = opts || {};
      if (!text || !('speechSynthesis' in window)) return false;
      try {
        const u = new SpeechSynthesisUtterance(String(text));
        u.lang = 'ko-KR';
        u.rate = opts.rate || 0.87;
        u.pitch = opts.pitch === undefined ? 0.42 : opts.pitch;
        u.volume = opts.volume === undefined ? this.volume : opts.volume;
        const voices = speechSynthesis.getVoices() || [];
        const ko = voices.find((v) => /ko[-_]?KR/i.test(v.lang)) || voices.find((v) => /^ko/i.test(v.lang));
        if (ko) u.voice = ko;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
        global.__EO_LAST_SPEECH = String(text);
        return true;
      } catch (e) {
        return false;
      }
    },

    label(name) { return LABELS[name] || name; },

    // 스태프 무전 음성 재생 (data URL)
    playRadio(src, mime) {
      if (!src) return false;
      const url = src.indexOf('data:') === 0 ? src : 'data:' + (mime || 'audio/webm') + ';base64,' + src;
      global.__EO_LAST_RADIO_PLAY = { mime: mime || 'audio/webm', len: String(src).length };
      try {
        if (!this.radioEl) {
          this.radioEl = new Audio();
          this.radioEl.setAttribute('playsinline', '');
        }
        this.radioEl.pause();
        this.radioEl.src = url;
        this.radioEl.volume = this.volume;
        const p = this.radioEl.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
        return true;
      } catch (e) {
        return false;
      }
    }
  };

  /* ================= 화면 연출 ================= */

  function clearFx(layer, cls) {
    if (!layer) return;
    layer.querySelectorAll(cls || '.fx').forEach((n) => n.remove());
  }

  const Visual = {
    flash(layer) {
      if (!layer) return;
      const n = document.createElement('div');
      n.className = 'fx fx-flash';
      layer.appendChild(n);
      setTimeout(() => n.remove(), 1500);
      global.__EO_LAST_FX = 'flash';
    },

    blackout(layer, ms) {
      if (!layer) return;
      const n = document.createElement('div');
      n.className = 'fx fx-blackout';
      n.innerHTML = '<div class="fx-bo-text">암전<span>잠시 후 다시 시작됩니다</span></div>';
      layer.appendChild(n);
      setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 700); }, ms || 4000);
      global.__EO_LAST_FX = 'blackout';
    },

    alert(layer, text) {
      if (!layer) return;
      clearFx(layer, '.fx-alert');
      const n = document.createElement('div');
      n.className = 'fx fx-alert';
      n.innerHTML = '<div class="fx-alert-bar">⚠ ' + (text || '긴급 경고') + ' ⚠</div>';
      n.addEventListener('click', () => n.remove());
      layer.appendChild(n);
      setTimeout(() => n.remove(), 7000);
      global.__EO_LAST_FX = 'alert';
    },

    hint(layer, text, dur) {
      if (!layer) return;
      clearFx(layer, '.fx-hint');
      const n = document.createElement('div');
      n.className = 'fx fx-hint';
      const p = document.createElement('div');
      p.className = 'fx-hint-card';
      const lab = document.createElement('div');
      lab.className = 'fx-hint-label';
      lab.textContent = 'H I N T';
      const body = document.createElement('div');
      body.className = 'fx-hint-text';
      body.textContent = text;
      const tip = document.createElement('div');
      tip.className = 'fx-hint-tip';
      tip.textContent = '탭하면 닫힙니다';
      p.appendChild(lab); p.appendChild(body); p.appendChild(tip);
      n.appendChild(p);
      n.addEventListener('click', () => n.remove());
      layer.appendChild(n);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 600);
      setTimeout(() => { if (n.parentNode) { n.classList.add('out'); setTimeout(() => n.remove(), 500); } }, dur || 16000);
      global.__EO_LAST_HINT = text;
    },

    clearAll(layer) { clearFx(layer); }
  };

  /* ================= 유튜브 (IFrame Player API) ================= */

  const YT_API_SRC = 'https://www.youtube.com/iframe_api';
  const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  // youtu.be/ID · youtube.com/watch?v=ID · youtube.com/shorts/ID · live/embed/music.youtube.com
  function parseYtId(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(/^[<"'\s]+/, '').replace(/[>"'\s]+$/, '');
    if (!s) return '';
    if (YT_ID_RE.test(s)) return s;
    let url = s;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
    let u;
    try { u = new URL(url); } catch (e) { return ''; }
    const host = String(u.hostname || '').toLowerCase().replace(/^(www|m)\./, '');
    if (!/^(youtube\.com|youtu\.be|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)) return '';
    let id = '';
    if (host === 'youtu.be') {
      const seg = String(u.pathname || '').split('/').filter(Boolean);
      id = seg[0] || '';
    } else {
      try { id = u.searchParams.get('v') || ''; } catch (e) { id = ''; }
      if (!id) {
        const m = String(u.pathname || '').match(/^\/(?:shorts|live|embed|v|e)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
        if (m) id = m[1];
      }
    }
    return YT_ID_RE.test(id) ? id : '';
  }

  const Yt = {
    apiState: 'idle',        // idle | loading | ready | failed
    waiters: [],
    player: null,
    ready: false,
    videoId: '',
    state: 'idle',           // idle | loading | playing | paused | stopped | blocked | offline | error
    host: null,
    badge: null,
    onChange: null,
    calls: [],
    checkTimer: 0,

    parseId: parseYtId,

    init(opts) {
      opts = opts || {};
      this.host = typeof opts.host === 'string' ? document.querySelector(opts.host) : (opts.host || null);
      this.badge = typeof opts.badge === 'string' ? document.querySelector(opts.badge) : (opts.badge || null);
      if (this.badge && !this.badge.__eoBound) {
        this.badge.__eoBound = true;
        this.badge.addEventListener('click', () => this.unlock());
      }
      this.renderBadge();
      return this;
    },

    setState(s) {
      if (this.state === s) return;
      this.state = s;
      global.__EO_YT_STATE = s;
      this.renderBadge();
      if (typeof this.onChange === 'function') {
        try { this.onChange(s, this.videoId); } catch (e) { /* 무시 */ }
      }
    },

    renderBadge() {
      if (!this.badge) return;
      this.badge.hidden = this.state !== 'blocked';
    },

    flush(err) {
      const q = this.waiters;
      this.waiters = [];
      q.forEach((fn) => { try { fn(err); } catch (e) { /* 무시 */ } });
    },

    load(cb) {
      if (global.YT && global.YT.Player) { this.apiState = 'ready'; if (cb) cb(null); return; }
      if (this.apiState === 'failed') { if (cb) cb(new Error('api-failed')); return; }
      if (typeof cb === 'function') this.waiters.push(cb);
      if (this.apiState === 'loading') return;
      this.apiState = 'loading';
      const prev = global.onYouTubeIframeAPIReady;
      global.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') { try { prev(); } catch (e) { /* 무시 */ } }
        this.apiState = 'ready';
        this.flush(null);
      };
      const s = document.createElement('script');
      s.src = YT_API_SRC;
      s.async = true;
      s.onerror = () => { this.apiState = 'failed'; this.flush(new Error('api-failed')); };
      document.head.appendChild(s);
      setTimeout(() => {
        if (this.apiState !== 'loading') return;
        if (global.YT && global.YT.Player) { this.apiState = 'ready'; this.flush(null); }
        else { this.apiState = 'failed'; this.flush(new Error('api-failed')); }
      }, 9000);
    },

    ensureHost() {
      if (!this.host) return null;
      this.host.hidden = false;
      if (!document.getElementById('ytPlayerHost')) {
        this.host.innerHTML = '';
        const d = document.createElement('div');
        d.id = 'ytPlayerHost';
        this.host.appendChild(d);
      }
      return 'ytPlayerHost';
    },

    createPlayer(id) {
      const elId = this.ensureHost();
      if (!elId || !global.YT || !global.YT.Player) return false;
      const vars = {
        playsinline: 1, enablejsapi: 1, autoplay: 0, controls: 0,
        rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3
      };
      try { if (/^https?:/.test(location.protocol)) vars.origin = location.origin; } catch (e) { /* 무시 */ }
      try {
        this.player = new global.YT.Player(elId, {
          videoId: id,
          playerVars: vars,
          events: {
            onReady: () => {
              this.ready = true;
              this.applyVolume();
              try { this.player.playVideo(); } catch (e) { /* 무시 */ }
              this.scheduleCheck();
            },
            onStateChange: (e) => this.onPlayerState(e && e.data),
            onError: () => this.setState('error')
          }
        });
        return true;
      } catch (e) {
        this.player = null;
        return false;
      }
    },

    applyVolume() {
      try { this.player.setVolume(Math.round((EO.Sound.volume || 0.85) * 100)); } catch (e) { /* 무시 */ }
    },

    onPlayerState(d) {
      if (d === 1) this.setState('playing');
      else if (d === 2) this.setState('paused');
      else if (d === 0) this.setState('stopped');
    },

    scheduleCheck() {
      clearTimeout(this.checkTimer);
      this.checkTimer = setTimeout(() => this.checkBlocked(), 1600);
    },

    playerState() {
      if (!this.ready || !this.player) return -9;
      try { return this.player.getPlayerState(); } catch (e) { return -9; }
    },

    // iOS 자동재생 정책으로 멈춰 있으면 배지를 띄운다
    checkBlocked() {
      const ps = this.playerState();
      if (ps === 1) { this.setState('playing'); return; }
      if (ps === 2) { this.setState('paused'); return; }
      if (ps === 0) { this.setState('stopped'); return; }
      this.setState('blocked');
    },

    play(id) {
      id = id || this.videoId;
      if (!id) { EO.toast('유튜브 링크를 먼저 넣어 주세요'); return false; }
      this.videoId = id;
      this.calls.push({ fn: 'play', id });
      this.setState('loading');
      this.load((err) => {
        if (err || !global.YT || !global.YT.Player) {
          this.setState('offline');
          EO.toast('유튜브 플레이어를 불러오지 못했어요 · 링크를 확인해 주세요', { tone: 'warn' });
          return;
        }
        if (this.player && this.ready) {
          try { this.player.loadVideoById(this.videoId); this.player.playVideo(); }
          catch (e) { this.createPlayer(this.videoId); }
        } else {
          this.createPlayer(this.videoId);
        }
        this.scheduleCheck();
      });
      return true;
    },

    pause() {
      this.calls.push({ fn: 'pause' });
      if (this.ready && this.player) {
        try { this.player.pauseVideo(); } catch (e) { /* 무시 */ }
        this.setState('paused');
      } else {
        this.setState('idle');
      }
    },

    stop() {
      this.calls.push({ fn: 'stop' });
      if (this.ready && this.player) {
        try { this.player.stopVideo(); } catch (e) { /* 무시 */ }
      }
      this.setState('stopped');
      if (this.host) this.host.hidden = true;
      if (this.badge) this.badge.hidden = true;
    },

    // ▶ 유튜브 소리 켜기 — 탭 한 번으로 자동재생 잠금 해제
    unlock() {
      this.calls.push({ fn: 'unlock' });
      if (!this.player) { this.play(this.videoId); return; }
      try {
        this.player.unMute();
        this.applyVolume();
        this.player.playVideo();
      } catch (e) { /* 무시 */ }
      this.setState('playing');
      this.scheduleCheck();
    }
  };

  /* ================= 스태프 무전 녹음 (MediaRecorder) ================= */

  function blobToBase64(blob) {
    return new Promise((resolve) => {
      try {
        const fr = new FileReader();
        fr.onload = () => {
          const s = String(fr.result || '');
          const i = s.indexOf(',');
          resolve(i >= 0 ? s.slice(i + 1) : '');
        };
        fr.onerror = () => resolve('');
        fr.readAsDataURL(blob);
      } catch (e) {
        resolve('');
      }
    });
  }

  const Radio = {
    maxMs: 12000,
    rec: null,
    stream: null,
    chunks: [],
    startedAt: 0,
    timer: 0,
    active: false,
    mime: '',
    last: null,
    onDone: null,
    onFail: null,

    supported() {
      return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && global.MediaRecorder);
    },

    pickMime() {
      const list = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      if (!global.MediaRecorder) return '';
      if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
      for (let i = 0; i < list.length; i++) {
        try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* 무시 */ }
      }
      return '';
    },

    async start() {
      if (this.active) return false;
      if (!this.supported()) return false;
      if (!this.stream) {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      }
      this.mime = this.pickMime();
      this.chunks = [];
      try {
        this.rec = this.mime ? new global.MediaRecorder(this.stream, { mimeType: this.mime }) : new global.MediaRecorder(this.stream);
      } catch (e) {
        try { this.rec = new global.MediaRecorder(this.stream); } catch (e2) { return false; }
      }
      this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.rec.onstop = () => this.finish();
      try { this.rec.start(); } catch (e) { return false; }
      this.active = true;
      this.startedAt = Date.now();
      global.__EO_RADIO_ACTIVE = true;
      this.timer = setTimeout(() => this.stop(), this.maxMs);
      return true;
    },

    stop() {
      if (!this.active) return;
      clearTimeout(this.timer);
      this.timer = 0;
      this.active = false;
      global.__EO_RADIO_ACTIVE = false;
      try { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); } catch (e) { /* 무시 */ }
    },

    release() {
      if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    },

    async finish() {
      const dur = Date.now() - this.startedAt;
      const type = (this.rec && this.rec.mimeType) || this.mime || 'audio/webm';
      this.release();
      const blob = new Blob(this.chunks, { type: type });
      this.chunks = [];
      if (!blob.size) {
        if (typeof this.onFail === 'function') { try { this.onFail('empty'); } catch (e) { /* 무시 */ } }
        return;
      }
      const data = await blobToBase64(blob);
      this.last = { mime: type, data: data, dur: dur, bytes: blob.size };
      global.__EO_LAST_RADIO = { mime: type, dur: dur, bytes: blob.size, len: data.length };
      if (typeof this.onDone === 'function') { try { this.onDone(this.last); } catch (e) { /* 무시 */ } }
    }
  };

  global.EO = global.EO || {};
  global.EO.Sound = Sound;
  global.EO.Visual = Visual;
  global.EO.Yt = Yt;
  global.EO.Radio = Radio;
  global.EO.parseYtId = parseYtId;
})(window);
