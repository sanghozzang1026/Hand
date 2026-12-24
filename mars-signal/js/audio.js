// Fully procedural Mars soundscape via Web Audio API — no audio files needed.
// Thin CO2 wind, in-helmet breathing, regolith footsteps, rover drive, hab hum,
// NASA-style Quindar comms beeps, dust-storm klaxon and a subtle ambient pad.

export class MarsAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.enabled = true;
    this.t = 0;
    this.breathPhase = 0;
    this.storm = 0;
    this.inside = 0;
    this.habProx = 0;
    this.driving = false;
    this.roverSpeed = 0;
    this.volume = 0.85;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ready) this.master.gain.setTargetAtTime(this.enabled ? 0.85 * this.volume : 0, this.ctx.currentTime, 0.05);
  }

  async unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { await this.ctx.resume(); } catch (e) { } } return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this._build();
      this.ready = true;
      if (this.ctx.state === 'suspended') { try { await this.ctx.resume(); } catch (e) { } }
    } catch (e) {
      console.warn('Audio init failed', e);
      this.ctx = null; this.ready = false;
    }
  }

  _noise(seconds, kind = 'pink') {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; }
      else d[i] = w;
    }
    return buf;
  }

  _loopSource(kind, seconds = 4) {
    const s = this.ctx.createBufferSource();
    s.buffer = this._noise(seconds, kind); s.loop = true; s.start();
    return s;
  }

  _build() {
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = this.enabled ? 0.85 * this.volume : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.01; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);

    // ---------- wind (thin CO2 atmosphere) ----------
    this.windG1 = ctx.createGain(); this.windG1.gain.value = 0.0; this.windG1.connect(this.master);
    this.windBP = ctx.createBiquadFilter(); this.windBP.type = 'bandpass'; this.windBP.frequency.value = 320; this.windBP.Q.value = 0.85;
    this.windBP.connect(this.windG1);
    this._loopSource('pink', 5).connect(this.windBP);

    this.windG2 = ctx.createGain(); this.windG2.gain.value = 0.0; this.windG2.connect(this.master);
    this.windLP = ctx.createBiquadFilter(); this.windLP.type = 'lowpass'; this.windLP.frequency.value = 180;
    this.windLP.connect(this.windG2);
    this._loopSource('brown', 5).connect(this.windLP);

    this.whistleG = ctx.createGain(); this.whistleG.gain.value = 0.0; this.whistleG.connect(this.master);
    this.whistleBP = ctx.createBiquadFilter(); this.whistleBP.type = 'bandpass'; this.whistleBP.frequency.value = 980; this.whistleBP.Q.value = 9;
    this.whistleBP.connect(this.whistleG);
    this._loopSource('white', 4).connect(this.whistleBP);

    // ---------- breathing inside helmet ----------
    this.breathG = ctx.createGain(); this.breathG.gain.value = 0.0; this.breathG.connect(this.master);
    this.breathLP = ctx.createBiquadFilter(); this.breathLP.type = 'lowpass'; this.breathLP.frequency.value = 520;
    this.breathLP.connect(this.breathG);
    this._loopSource('pink', 3).connect(this.breathLP);

    // ---------- rover electric drive ----------
    this.roverG = ctx.createGain(); this.roverG.gain.value = 0.0; this.roverG.connect(this.master);
    this.roverLP = ctx.createBiquadFilter(); this.roverLP.type = 'lowpass'; this.roverLP.frequency.value = 260;
    this.roverOsc = ctx.createOscillator(); this.roverOsc.type = 'sawtooth'; this.roverOsc.frequency.value = 48;
    const roverOsc2 = ctx.createOscillator(); roverOsc2.type = 'triangle'; roverOsc2.frequency.value = 96;
    this.roverOsc.connect(this.roverLP); roverOsc2.connect(this.roverLP); this.roverLP.connect(this.roverG);
    this.roverOsc.start(); roverOsc2.start();

    this.gravelG = ctx.createGain(); this.gravelG.gain.value = 0.0; this.gravelG.connect(this.master);
    this.gravelBP = ctx.createBiquadFilter(); this.gravelBP.type = 'bandpass'; this.gravelBP.frequency.value = 1400; this.gravelBP.Q.value = 0.7;
    this.gravelBP.connect(this.gravelG);
    this._loopSource('white', 3).connect(this.gravelBP);

    // ---------- hab life-support hum ----------
    this.habG = ctx.createGain(); this.habG.gain.value = 0.0; this.habG.connect(this.master);
    const habLP = ctx.createBiquadFilter(); habLP.type = 'lowpass'; habLP.frequency.value = 190;
    const h1 = ctx.createOscillator(); h1.type = 'sine'; h1.frequency.value = 46;
    const h2 = ctx.createOscillator(); h2.type = 'triangle'; h2.frequency.value = 92;
    const h2g = ctx.createGain(); h2g.gain.value = 0.35;
    h1.connect(habLP); h2.connect(h2g); h2g.connect(habLP); habLP.connect(this.habG);
    h1.start(); h2.start();

    // ---------- subtle ambient pad ----------
    this.padG = ctx.createGain(); this.padG.gain.value = 0.045; this.padG.connect(this.master);
    const padLP = ctx.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 420;
    for (const [f, type, g] of [[55, 'sine', 1], [82.4, 'triangle', 0.55], [110.2, 'sine', 0.35], [164.8, 'sine', 0.12]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 14;
      const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(padLP); o.start();
    }
    padLP.connect(this.padG);

    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 1.0; this.sfxBus.connect(this.master);
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.ready) this.master.gain.setTargetAtTime(on ? 0.85 * this.volume : 0.0, this.ctx.currentTime, 0.06);
  }

  update(dt, st = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.t += dt;
    const storm = st.storm ?? this.storm;
    const windLvl = (0.23 + storm * 0.82) * (0.78 + 0.14 * Math.sin(this.t * 0.42) + 0.08 * Math.sin(this.t * 1.07));
    this.windG1.gain.setTargetAtTime(windLvl, t, 0.15);
    this.windBP.frequency.setTargetAtTime(300 + storm * 420 + 110 * Math.sin(this.t * 0.21), t, 0.2);
    this.windG2.gain.setTargetAtTime(windLvl * 0.55, t, 0.15);
    this.windLP.frequency.setTargetAtTime(150 + storm * 140, t, 0.3);
    this.whistleG.gain.setTargetAtTime(Math.max(0, 0.012 + storm * 0.055 + 0.012 * Math.sin(this.t * 0.33)), t, 0.2);
    this.whistleBP.frequency.setTargetAtTime(880 + 260 * Math.sin(this.t * 0.17) + storm * 380, t, 0.2);

    // breathing cycle (≈ 4.4 s)
    this.breathPhase = (this.breathPhase + dt) % 4.4;
    const bp = this.breathPhase;
    let env = 0;
    if (bp < 1.5) env = Math.pow(Math.sin(Math.PI * bp / 1.5), 1.4) * 0.9;
    else if (bp > 2.2 && bp < 4.1) env = Math.pow(Math.sin(Math.PI * (bp - 2.2) / 1.9), 1.3) * 0.75;
    this.breathG.gain.setTargetAtTime(env * 0.17, t, 0.04);

    // hab hum based on proximity / inside
    const inside = st.inside ?? this.inside;
    const prox = st.habProx ?? this.habProx;
    this.habG.gain.setTargetAtTime(inside ? 0.15 : prox * 0.075, t, 0.25);

    // rover
    const driving = st.driving ?? this.driving;
    const rspd = st.roverSpeed ?? this.roverSpeed;
    this.roverG.gain.setTargetAtTime(driving ? 0.13 + Math.min(0.08, rspd * 0.008) : 0, t, 0.12);
    this.roverOsc.frequency.setTargetAtTime(44 + Math.abs(rspd) * 5.2, t, 0.1);
    this.gravelG.gain.setTargetAtTime(driving ? Math.min(0.17, Math.abs(rspd) * 0.026) : 0, t, 0.1);
    this.gravelBP.frequency.setTargetAtTime(1100 + Math.abs(rspd) * 90, t, 0.2);
  }

  // ---------- one-shot SFX ----------
  _tone(freq, start, dur, type = 'sine', gain = 0.14, bus = null) {
    const ctx = this.ctx; if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + start);
    g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur + 0.02);
  }

  _static(start, dur = 0.14, gain = 0.05, freq = 1800) {
    const ctx = this.ctx; if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = this._noise(Math.max(0.2, dur + 0.05), 'white');
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
    src.connect(bp); bp.connect(g); g.connect(this.sfxBus);
    src.start(ctx.currentTime + start); src.stop(ctx.currentTime + start + dur + 0.05);
  }

  footstep(run = false) {
    if (!this.ready) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const amp = run ? 0.34 : 0.22;
    const src = ctx.createBufferSource(); src.buffer = this._noise(0.3, 'white');
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (run ? 760 : 480) + Math.random() * 220; bp.Q.value = 0.9;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + (run ? 0.14 : 0.17));
    src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(this.sfxBus);
    src.start(t0); src.stop(t0 + 0.25);
    // little low thud (suit boot on regolith)
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(84, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.09);
    og.gain.setValueAtTime(amp * 0.5, t0); og.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.1);
    o.connect(og); og.connect(this.sfxBus); o.start(t0); o.stop(t0 + 0.12);
  }

  uiClick() { if (this.ready) this._tone(1250, 0, 0.05, 'triangle', 0.06); }

  comms(kind = 'sample') {
    if (!this.ready) return;
    if (kind === 'sample') {
      this._tone(2525, 0, 0.07, 'sine', 0.10); // Quindar intro
      this._static(0.08, 0.08, 0.035, 2200);
      this._tone(880, 0.17, 0.09, 'sine', 0.13);
      this._tone(1320, 0.27, 0.12, 'sine', 0.13);
    } else if (kind === 'beacon') {
      this._tone(2525, 0, 0.07, 'sine', 0.10);
      this._static(0.08, 0.1, 0.04, 1600);
      this._tone(660, 0.2, 0.12, 'sine', 0.13);
      this._tone(880, 0.33, 0.12, 'sine', 0.13);
      this._tone(1320, 0.46, 0.2, 'sine', 0.14);
      this._static(0.68, 0.2, 0.045, 1900);
    } else if (kind === 'objective') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, i * 0.09, 0.22, 'triangle', 0.11));
    } else if (kind === 'chapter') {
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this._tone(f, i * 0.11, 0.4, 'triangle', 0.12));
      this._tone(261.6, 0.66, 1.4, 'sine', 0.1);
      this._tone(392, 0.66, 1.4, 'sine', 0.07);
    }
  }

  klaxon() {
    if (!this.ready) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    for (let i = 0; i < 8; i++) {
      const f = i % 2 === 0 ? 440 : 620;
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1400;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0 + i * 0.3);
      g.gain.setValueAtTime(0.0001, t0 + i * 0.3);
      g.gain.linearRampToValueAtTime(0.085, t0 + i * 0.3 + 0.02);
      g.gain.setValueAtTime(0.085, t0 + i * 0.3 + 0.24);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.3 + 0.29);
      o.connect(lp); lp.connect(g); g.connect(this.sfxBus);
      o.start(t0 + i * 0.3); o.stop(t0 + i * 0.32);
    }
  }

  roverDismount() { if (this.ready) { this._tone(300, 0, 0.12, 'sine', 0.08); this._tone(200, 0.1, 0.16, 'sine', 0.08); } }
  error() { if (this.ready) { this._tone(180, 0, 0.12, 'square', 0.05); this._tone(140, 0.13, 0.16, 'square', 0.05); } }
}
