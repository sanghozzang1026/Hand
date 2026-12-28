// SUNSET VICE — procedural Web Audio (engine, skid, siren, horn, crash, chimes, synthwave BGM)
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfx = null;
    this.music = null;
    this.unlocked = false;
    this.muted = false;
    this.bgmOn = true;
    this.engine = null;
    this.skid = null;
    this.siren = null;
    this.noiseBuf = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmNext = 0;
    this._bgmMuted = false;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      comp.connect(ctx.destination);
      this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.82; this.master.connect(comp);
      this.sfx = ctx.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.master);
      this.music = ctx.createGain(); this.music.gain.value = this.bgmOn ? 0.34 : 0; this.music.connect(this.master);
      // white noise buffer
      const len = ctx.sampleRate * 1.0;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // ---- engine
      {
        const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
        const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 28;
        const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 28;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 0.8;
        const g = ctx.createGain(); g.gain.value = 0;
        o1.connect(lp); o2.connect(lp); sub.connect(lp); lp.connect(g); g.connect(this.sfx);
        o1.start(); o2.start(); sub.start();
        this.engine = { o1, o2, sub, lp, g };
      }
      // ---- tyre skid
      {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1150; bp.Q.value = 1.1;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(bp); bp.connect(g); g.connect(this.sfx);
        src.start();
        this.skid = { src, bp, g };
      }
      // ---- siren
      {
        const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 760;
        const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 600;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.7;
        const g = ctx.createGain(); g.gain.value = 0;
        o1.connect(bp); o2.connect(bp); bp.connect(g); g.connect(this.sfx);
        o1.start(); o2.start();
        this.siren = { o1, o2, bp, g };
      }
      // ---- city ambience loop (ocean / distant city hum)
      {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.4;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(lp); lp.connect(g); g.connect(this.sfx); src.start();
        this.ambience = { src, lp, g };
      }
      // ---- rain loop
      {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; hp.Q.value = 0.5;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7200;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.sfx); src.start();
        this.rain = { src, hp, lp, g };
      }
      this.unlocked = true;
      ctx.resume().catch(() => {});
      this.startBgm();
    } catch (e) {
      /* audio is an optional enhancement */
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.82, this.ctx.currentTime, 0.04);
  }
  setBgm(on) {
    this.bgmOn = !!on;
    if (this.ctx) this.music.gain.setTargetAtTime(this.bgmOn ? 0.34 : 0, this.ctx.currentTime, 0.08);
  }
  setPaused(paused) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(paused || !this.bgmOn ? 0.12 : 0.34, t, 0.12);
  }

  // ---- continuous loops (call every frame from the game loop)
  updateEngine(active, speedRatio, throttle, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ratio = Math.max(0, Math.min(1.35, speedRatio));
    const base = 46 + ratio * 165 + (boosting ? 28 : 0) + Math.max(0, throttle) * 12;
    this.engine.o1.frequency.setTargetAtTime(base, t, 0.05);
    this.engine.o2.frequency.setTargetAtTime(base * 0.5, t, 0.06);
    this.engine.sub.frequency.setTargetAtTime(base * 0.25, t, 0.07);
    this.engine.lp.frequency.setTargetAtTime(320 + ratio * 1500 + Math.max(0, throttle) * 400 + (boosting ? 500 : 0), t, 0.06);
    const gain = active ? 0.05 + Math.max(0, throttle) * 0.045 + ratio * 0.055 + (boosting ? 0.025 : 0) : 0;
    this.engine.g.gain.setTargetAtTime(gain, t, 0.06);
  }
  updateSkid(level) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    this.skid.g.gain.setTargetAtTime(lv * 0.19, t, 0.05);
    this.skid.bp.frequency.setTargetAtTime(900 + lv * 600, t, 0.08);
  }
  updateSiren(level, time) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    this.siren.g.gain.setTargetAtTime(lv * 0.13, t, 0.1);
    if (lv > 0.005) {
      const wail = 790 + 260 * Math.sin(t * 4.4);
      this.siren.o1.frequency.setTargetAtTime(wail, t, 0.03);
      this.siren.o2.frequency.setTargetAtTime(wail * 0.72, t, 0.03);
      this.siren.bp.frequency.setTargetAtTime(900 + 300 * Math.sin(t * 4.4), t, 0.05);
    }
  }

  // ---- one-shots
  _tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.2, gain = 0.2, delay = 0, attack = 0.008, filter = null, dest = null }) {
    if (!this.ctx) return;
    try {
      const ctx = this.ctx, t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let last = o;
      if (filter) {
        const f = ctx.createBiquadFilter(); f.type = filter.type || 'lowpass'; f.frequency.value = filter.freq || 900; f.Q.value = filter.q || 0.8;
        o.connect(f); last = f;
      }
      last.connect(g); g.connect(dest || this.sfx);
      o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* audio is optional */ }
  }
  _noise({ dur = 0.2, gain = 0.2, type = 'lowpass', freq = 800, freqEnd = null, q = 0.8, delay = 0, attack = 0.004, dest = null }) {
    if (!this.ctx || !this.noiseBuf) return;
    try {
      const ctx = this.ctx, t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
      if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(dest || this.sfx);
      src.start(t0); src.stop(t0 + dur + 0.05);
    } catch (e) { /* noop */ }
  }
  horn() {
    const dur = 0.42;
    this._tone({ type: 'square', f0: 392, f1: 392, dur, gain: 0.11, filter: { type: 'lowpass', freq: 1600 } });
    this._tone({ type: 'square', f0: 494, f1: 494, dur, gain: 0.09, filter: { type: 'lowpass', freq: 1600 } });
    this._tone({ type: 'sawtooth', f0: 196, f1: 196, dur, gain: 0.05, filter: { type: 'lowpass', freq: 800 } });
  }
  crash(intensity = 1) {
    const d = Math.max(0.25, Math.min(1, intensity));
    this._noise({ dur: 0.34, gain: 0.34 * d, type: 'lowpass', freq: 900, freqEnd: 110, q: 0.7 });
    this._noise({ dur: 0.16, gain: 0.22 * d, type: 'bandpass', freq: 2400, q: 1.0 });
    this._tone({ type: 'sine', f0: 95, f1: 38, dur: 0.3, gain: 0.34 * d });
  }
  smash(intensity = 1) {
    // metal / plastic street prop being wrecked: sharp clang + debris clatter + low thump
    const d = Math.max(0.3, Math.min(1, intensity));
    this._noise({ dur: 0.11, gain: 0.26 * d, type: 'bandpass', freq: 3100, freqEnd: 1400, q: 2.2 });
    this._tone({ type: 'triangle', f0: 1480, f1: 620, dur: 0.16, gain: 0.10 * d });
    this._tone({ type: 'square', f0: 880, f1: 300, dur: 0.10, gain: 0.06 * d, filter: { type: 'bandpass', freq: 1800 } });
    this._tone({ type: 'sine', f0: 110, f1: 42, dur: 0.22, gain: 0.30 * d });
    this._noise({ dur: 0.30, gain: 0.10 * d, type: 'highpass', freq: 2600, delay: 0.06 });
  }
  hydrantBurst() {
    // water jet hiss when a hydrant is sheared off
    this._noise({ dur: 1.1, gain: 0.12, type: 'bandpass', freq: 2400, freqEnd: 5200, q: 0.7, attack: 0.04 });
    this._tone({ type: 'sine', f0: 220, f1: 90, dur: 0.25, gain: 0.16 });
  }
  skim(intensity = 0.5) {
    this._noise({ dur: 0.14, gain: 0.12 * intensity, type: 'bandpass', freq: 1600, q: 1.6 });
  }
  money(amount = 500) {
    const notes = amount >= 2000 ? [659.3, 830.6, 987.8, 1318.5, 1661.2] : [784, 987.8, 1174.7, 1568];
    notes.forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.22, gain: 0.14, delay: i * 0.065 });
      this._tone({ type: 'sine', f0: f * 2, f1: f * 2, dur: 0.15, gain: 0.04, delay: i * 0.065 });
    });
  }
  missionStart() {
    [392, 523.3, 659.3].forEach((f, i) => this._tone({ type: 'sawtooth', f0: f, f1: f, dur: 0.2, gain: 0.09, delay: i * 0.07, filter: { type: 'lowpass', freq: 1600 } }));
  }
  missionSuccess() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => {
      this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.34, gain: 0.14, delay: i * 0.085 });
      this._tone({ type: 'sawtooth', f0: f / 2, f1: f / 2, dur: 0.3, gain: 0.045, delay: i * 0.085, filter: { type: 'lowpass', freq: 1200 } });
    });
    this._noise({ dur: 0.5, gain: 0.06, type: 'highpass', freq: 5000, delay: 0.05 });
  }
  missionFail() {
    [392, 329.6, 261.6, 196].forEach((f, i) => this._tone({ type: 'sawtooth', f0: f, f1: f * 0.94, dur: 0.3, gain: 0.1, delay: i * 0.11, filter: { type: 'lowpass', freq: 900 } }));
  }
  wantedUp() {
    this._tone({ type: 'sawtooth', f0: 220, f1: 330, dur: 0.16, gain: 0.1, filter: { type: 'lowpass', freq: 1100 } });
    this._tone({ type: 'square', f0: 440, f1: 660, dur: 0.14, gain: 0.05, delay: 0.12 });
  }
  wantedClear() {
    [659.3, 880, 1174.7].forEach((f, i) => this._tone({ type: 'sine', f0: f, f1: f, dur: 0.25, gain: 0.12, delay: i * 0.09 }));
  }
  nitroBurst() {
    this._noise({ dur: 0.55, gain: 0.16, type: 'bandpass', freq: 500, freqEnd: 3200, q: 0.9, attack: 0.05 });
  }
  uiClick() { this._tone({ type: 'triangle', f0: 880, f1: 660, dur: 0.07, gain: 0.07 }); }
  dialogBlip() { this._tone({ type: 'triangle', f0: 720, f1: 860, dur: 0.045, gain: 0.035 }); }
  footstep(surface = 'street') {
    const sand = surface === 'sand' || surface === 'boardwalk';
    this._noise({ dur: sand ? 0.075 : 0.055, gain: sand ? 0.055 : 0.075, type: sand ? 'lowpass' : 'bandpass', freq: sand ? 520 : 980, q: sand ? 0.5 : 1.1 });
    this._tone({ type: 'sine', f0: 72, f1: 48, dur: 0.05, gain: sand ? 0.025 : 0.04 });
  }
  thunder() {
    this._noise({ dur: 1.9, gain: 0.42, type: 'lowpass', freq: 180, freqEnd: 42, q: 0.6, attack: 0.03 });
    this._noise({ dur: 0.38, gain: 0.24, type: 'bandpass', freq: 820, freqEnd: 180, q: 0.7 });
    this._tone({ type: 'sine', f0: 58, f1: 24, dur: 1.4, gain: 0.3, attack: 0.04 });
  }
  updateAmbience({ rain = 0, wind = 0.2, sea = 0.4 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.rain) {
      this.rain.g.gain.setTargetAtTime(Math.max(0, Math.min(1, rain)) * 0.2, t, 0.25);
      this.rain.lp.frequency.setTargetAtTime(7200 - Math.min(1, wind) * 2600, t, 0.2);
    }
    if (this.ambience) {
      this.ambience.g.gain.setTargetAtTime((0.045 + wind * 0.045) * Math.max(0.25, sea), t, 0.35);
      this.ambience.lp.frequency.setTargetAtTime(380 + wind * 420, t, 0.3);
    }
  }

  // ---- synthwave BGM sequencer (Am – F – C – G, 104 BPM)
  startBgm() {
    if (!this.ctx || this.bgmTimer) return;
    this.bgmNext = this.ctx.currentTime + 0.15;
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => this._bgmTick(), 55);
  }
  _bgmTick() {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') return;
    const sixteenth = 60 / 104 / 4;
    let guard = 0;
    while (this.bgmNext < this.ctx.currentTime + 0.18 && guard++ < 8) {
      if (this.bgmOn && !this.muted) this._scheduleBgmStep(this.bgmStep, this.bgmNext, sixteenth);
      this.bgmNext += sixteenth;
      this.bgmStep = (this.bgmStep + 1) % 64;
    }
  }
  _scheduleBgmStep(step, t0, sixteenth) {
    const ctx = this.ctx;
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const roots = [110.0, 87.31, 130.81, 98.0];        // A2, F2, C3, G2
    const chords = [
      [220.0, 261.63, 329.63, 440.0],   // Am
      [174.61, 220.0, 261.63, 349.23],  // F
      [261.63, 329.63, 392.0, 523.25],  // C
      [196.0, 246.94, 293.66, 392.0],   // G
    ];
    const root = roots[bar];
    const chord = chords[bar];
    const addTone = (type, f0, t, dur, gain, fType = 'lowpass', fFreq = 1200, detune = 0) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let last = o;
      if (fType) { const f = ctx.createBiquadFilter(); f.type = fType; f.frequency.value = fFreq; f.Q.value = 0.8; o.connect(f); last = f; }
      last.connect(g); g.connect(this.music);
      o.start(t); o.stop(t + dur + 0.03);
    };
    // bass — eighth notes with octave pop
    if (s % 2 === 0) {
      const oct = (s === 6 || s === 14) ? 2 : 1;
      addTone('sawtooth', root * oct, t0, sixteenth * 1.8, 0.085, 'lowpass', 420);
      addTone('triangle', root * oct * 0.5, t0, sixteenth * 1.8, 0.07, null, 0);
    }
    // arpeggio plucks
    if (s % 2 === 1 || s === 0) {
      const idx = [0, 2, 1, 3, 2, 0, 3, 1][(s + bar * 3) % 8];
      addTone('triangle', chord[idx] * 2, t0, 0.16, 0.038, null, 0);
    }
    // pad at bar start (detuned saws)
    if (s === 0) {
      for (const f of chord.slice(0, 3)) {
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.5, t0); o.detune.value = det;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 0.6;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.026, t0 + 0.45);
          g.gain.setValueAtTime(0.026, t0 + sixteenth * 14); g.gain.linearRampToValueAtTime(0.0001, t0 + sixteenth * 17);
          o.connect(lp); lp.connect(g); g.connect(this.music); o.start(t0); o.stop(t0 + sixteenth * 17.2);
        }
      }
    }
    // drums
    if (s === 0 || s === 6 || s === 8 || s === 14) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(125, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.13);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      o.connect(g); g.connect(this.music); o.start(t0); o.stop(t0 + 0.2);
    }
    if (s === 4 || s === 12) {
      try {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
        const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1800; hp.Q.value = 0.8;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.11, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        src.connect(hp); hp.connect(g); g.connect(this.music); src.start(t0); src.stop(t0 + 0.18);
        addTone('triangle', 190, t0, 0.09, 0.06, null, 0);
      } catch (e) {}
    }
    if (s % 2 === 0) {
      try {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7800;
        const g = ctx.createGain(); g.gain.setValueAtTime(s % 4 === 0 ? 0.035 : 0.02, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
        src.connect(hp); hp.connect(g); g.connect(this.music); src.start(t0); src.stop(t0 + 0.06);
      } catch (e) {}
    }
  }
}
