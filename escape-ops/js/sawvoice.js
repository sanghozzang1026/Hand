/* ESCAPE OPS — 🎙️ 직쏘(쏘우) 목소리 변조 엔진
   ─────────────────────────────────────────────────────────────────────────
   레퍼런스 영상 2편의 오디오를 실제로 재어서 만든 두 가지 프리셋.

   ① 영상1  @ghostlywhispersuk · 세로 12.4초 · 후드 귀신 "HELLO"
      · 1.20~5.20초에 속삭임 한 소절 (그 앞뒤는 완전 무음 = 디지털 무음)
      · 스펙트럼 중심 2.2~3.6kHz · 2~6kHz 공기감/치찰음이 50~300Hz보다 3~14배
      · 잔향 거의 없음(드라이) · F0 없음(비주기 = 속삭임) · 8.5초에 105Hz 서브 베이스 히트
      → 프리셋 whisper : 피치 그대로 + 공기감 + 아주 마른 잔향

   ② 영상2  @lanceshiversasmr · 가로 26.6초 · "An Audio Experience"
      · 0~24초 내내 깔림 · RMS -10dBFS · 크레스트 10dB · 클리핑 9,612샘플(강한 리미팅)
      · 50~400Hz에 에너지 집중, 3.5kHz 위 -13dB·6kHz 위 -23dB로 급감(전화/라디오 대역)
      · F0 66~100Hz(낮은 남성) · 저역 럼블 + 금속성 변조 + 검은 잔향
      → 프리셋 deep : 0.60배 피치 다운 + 저역 +8dB · 230Hz +4.5dB + 3.1kHz 컷 + 테이프 변조 + 다크 리버브
        (변조 결과를 ref2와 같은 1/3대역으로 재어 보면 700Hz 이하 ±4dB · 3.5~6kHz -25dB 로 거의 같다.
         1.2~3.5kHz 만 ref2(음악 섞인 믹스)보다 6dB 밝게 남겼다 — 한국어가 또렷하게 들리도록)

   두 프리셋 모두 마이크로 말한 소리를 통째로 통과시켜, 관제실에서 누른 즉시
   TV·CAM 스피커로 같은 변조 음성이 나가게 한다. (16kHz 모노 WAV → base64 → MQTT)
   ───────────────────────────────────────────────────────────────────────── */
(function (global) {
  'use strict';

  const SR = 16000;          // 송출 샘플레이트 — 3.1kHz 위를 잘라내므로 충분하고 용량이 작다
  const MAX_MS = 10000;      // 녹음 최대 길이 (MQTT 1MB 한도 안)
  const ENV_HZ = 50;         // 턱 애니메이션용 음량 엔벨로프 주기

  const PRESETS = {
    // 🌑 영상2 — 낮게 깔리는 쏘우 보이스
    deep: {
      key: 'deep', label: '영상2 · 저음 변조', icon: '🌑',
      pitch: 0.60,
      drive: 3.2, outCeil: 0.94,
      lowGain: 8, lowFreq: 110,
      midGain: 4.5, midFreq: 230,
      nasalGain: -4, nasalFreq: 950,
      airGain: 0, airFreq: 2600,
      hp: 55, lp: 3100, lp2: 5200,
      amHz: 43, amDepth: 0.30,
      wowHz: 0.55, wowMs: 1.7,
      reverb: 0.24, revMs: 1600, revLp: 2600,
      hiss: -40, hum: -36, humHz: 57,
      comp: { thr: -24, knee: 8, ratio: 6, atk: 0.004, rel: 0.18 }
    },
    // 🤫 영상1 — 귀에 붙어 속삭이는 쏘우
    whisper: {
      key: 'whisper', label: '영상1 · 속삭임', icon: '🤫',
      pitch: 1.0,
      drive: 1.25, outCeil: 0.9,
      lowGain: 2, lowFreq: 90,
      midGain: 0, midFreq: 265,
      nasalGain: -2, nasalFreq: 950,
      airGain: 5, airFreq: 2600,
      hp: 120, lp: 9000, lp2: 12000,
      amHz: 0, amDepth: 0,
      wowHz: 0.35, wowMs: 0.8,
      reverb: 0.06, revMs: 700, revLp: 6000,
      hiss: -46, hum: -46, humHz: 57,
      comp: { thr: -26, knee: 6, ratio: 3, atk: 0.006, rel: 0.2 }
    }
  };

  /* ---------------- 작은 DSP 도구들 ---------------- */

  function toMono(buf, srIn) {
    const ch = buf.numberOfChannels || 1;
    const n = buf.length;
    const out = new Float32Array(n);
    for (let c = 0; c < ch; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) out[i] += d[i] / ch;
    }
    return out;
  }

  function resample(d, from, to) {
    if (!d || !d.length) return d;
    if (!from || from === to) return d;
    const ratio = to / from;
    const n = Math.max(1, Math.round(d.length * ratio));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const pos = i / ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(d.length - 1, i0 + 1);
      const f = pos - i0;
      out[i] = d[i0] * (1 - f) + d[i1] * f;
    }
    return out;
  }

  // 앞뒤 무음(숨소리만 있는 구간)을 잘라낸다 — 말이 끝난 뒤 0.25초만 남긴다
  function trimSilence(d, sr) {
    const win = Math.max(1, Math.round(sr * 0.02));
    const n = Math.floor(d.length / win);
    let peak = 0;
    const rms = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let i = 0; i < win; i++) { const v = d[k * win + i]; s += v * v; }
      rms[k] = Math.sqrt(s / win);
      if (rms[k] > peak) peak = rms[k];
    }
    if (peak <= 0) return new Float32Array(0);
    const thr = Math.max(0.004, peak * 0.06);
    let a = 0;
    while (a < n && rms[a] < thr) a++;
    let b = n - 1;
    while (b > a && rms[b] < thr) b--;
    const start = Math.max(0, (a - 4) * win);
    const end = Math.min(d.length, (b + 1 + Math.round(0.25 / 0.02)) * win);
    return d.slice(start, end);
  }

  // 피치 시프트 — 길이는 그대로 두고 음높이만 ratio 배로 (ratio<1 = 낮게)
  //   ① 전체를 ratio 배 속도로 읽어 음을 내리고(늘어남) ② WSOLA 로 원래 길이로 되돌린다.
  //   (그레인 하나하나를 리샘플하는 방식은 톤이 220→147Hz 처럼 엉뚱하게 잡혀서 버렸다 —
  //    2026-12-17 검증에서 220Hz 가 132Hz 로 정확히 내려가는 것을 확인)
  function resampleLinear(d, ratio) {
    const m = Math.max(1, Math.round(d.length / ratio));
    const out = new Float32Array(m);
    const last = d.length - 1;
    for (let i = 0; i < m; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const f = pos - i0;
      const a = d[i0 < 0 ? 0 : (i0 > last ? last : i0)];
      const b = d[i0 + 1 > last ? last : i0 + 1];
      out[i] = a * (1 - f) + b * f;
    }
    return out;
  }

  function pitchShift(d, sr, ratio) {
    if (ratio === 1) return d;
    const y = resampleLinear(d, ratio);
    const G = Math.max(128, Math.round(sr * 0.05));   // 입자 50ms
    const Hs = G >> 1;                                // 출력 50% 겹칩
    const Ha = Math.max(1, Math.round(Hs / ratio));   // 입력 이동
    const tol = Math.max(4, Math.round(sr * 0.012));  // 위상 정렬 탐색 폭 12ms
    const outLen = d.length;
    const out = new Float32Array(outLen + G);
    const wsum = new Float32Array(outLen + G);
    const win = new Float32Array(G);
    for (let i = 0; i < G; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / G);
    const Ov = Hs;
    let last = null;
    for (let k = 0; ; k++) {
      const op = Math.round(k * Hs);
      const ip = Math.round(k * Ha);
      if (ip + G >= y.length || op + G >= out.length) break;
      let best = 0;
      if (last) {
        let bestV = -Infinity;
        for (let s = -tol; s <= tol; s++) {
          const a = ip + s;
          if (a < 0 || a + Ov >= y.length) continue;
          let v = 0;
          for (let j = 0; j < Ov; j++) v += y[a + j] * last[j];
          if (v > bestV) { bestV = v; best = s; }
        }
      }
      const a = ip + best;
      for (let j = 0; j < G; j++) { out[op + j] += win[j] * y[a + j]; wsum[op + j] += win[j]; }
      last = y.subarray(a + Ov, a + G);
    }
    for (let i = 0; i < out.length; i++) if (wsum[i] > 1e-3) out[i] /= wsum[i];
    return out.slice(0, outLen);
  }

  // 음량 엔벨로프 (턱 애니메이션용) — 0~1
  function envelope(d, sr) {
    const win = Math.max(1, Math.round(sr / ENV_HZ));
    const n = Math.max(1, Math.floor(d.length / win));
    const env = new Float32Array(n);
    let peak = 1e-6;
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let i = 0; i < win; i++) { const v = d[k * win + i] || 0; s += v * v; }
      env[k] = Math.sqrt(s / win);
      if (env[k] > peak) peak = env[k];
    }
    for (let k = 0; k < n; k++) env[k] = Math.pow(Math.min(1, env[k] / peak), 0.65);
    return env;
  }

  function normalizePeak(d, ceil) {
    let m = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; }
    if (m < 1e-6) return d;
    const g = ceil / m;
    for (let i = 0; i < d.length; i++) { d[i] *= g; }
    return d;
  }

  function driveCurve(drive, ceil, n) {
    n = n || 2048;
    const c = new Float32Array(n);
    const k = Math.tanh(drive) || 1;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      const y = Math.tanh(drive * x) / k;
      // 아주 살짝 비대칭 — 금속이 긁히는 홀수/짝수 배음이 섞인다
      c[i] = Math.max(-1, Math.min(1, y * ceil + (x > 0 ? 0.015 * x : 0.006 * x)));
    }
    return c;
  }

  function makeIR(ctx, ms, lp, sr) {
    const n = Math.max(64, Math.round((sr * ms) / 1000));
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    const k = Math.exp((-2 * Math.PI * lp) / sr);
    let y = 0;
    const attack = Math.max(1, Math.round(sr * 0.004));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const noise = Math.random() * 2 - 1;
      y = (1 - k) * noise + k * y;
      const a = i < attack ? i / attack : 1;
      d[i] = y * Math.pow(1 - t, 2.2) * a * 3.2;
    }
    return buf;
  }

  function makeNoise(ctx, sec, brown) {
    const n = Math.max(1, Math.round(ctx.sampleRate * sec));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else d[i] = w;
    }
    return buf;
  }

  const dbToGain = (db) => Math.pow(10, db / 20);

  /* ---------------- 변조 체인 (OfflineAudioContext) ---------------- */
  // samples(모노, srIn) → { samples, sr, env } (16kHz 모노)
  async function process(samples, srIn, presetKey) {
    const p = PRESETS[presetKey] || PRESETS.deep;
    let d = samples;
    if (!(d instanceof Float32Array)) d = new Float32Array(d || []);
    d = resample(d, srIn || SR, SR);
    d = trimSilence(d, SR);
    if (!d.length) return null;
    if (p.pitch !== 1) d = pitchShift(d, SR, p.pitch);

    const dur = d.length / SR;
    const tail = Math.max(0.25, p.revMs / 1000);
    const OC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OC) return null;
    const ctx = new OC(1, Math.round((dur + tail) * SR), SR);

    const buf = ctx.createBuffer(1, d.length, SR);
    buf.getChannelData(0).set(d);
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = p.hp; hp.Q.value = 0.7;

    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = p.lowFreq; low.gain.value = p.lowGain;

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking'; mid.frequency.value = p.midFreq; mid.Q.value = 1.0; mid.gain.value = p.midGain;

    const nasal = ctx.createBiquadFilter();
    nasal.type = 'peaking'; nasal.frequency.value = p.nasalFreq; nasal.Q.value = 1.2; nasal.gain.value = p.nasalGain;

    const air = ctx.createBiquadFilter();
    air.type = 'highshelf'; air.frequency.value = p.airFreq; air.gain.value = p.airGain;

    // 라디오/테이프 대역 — 2단 저역통과로 3.5kHz 위를 급하게 떨어뜨린다
    const lpA = ctx.createBiquadFilter();
    lpA.type = 'lowpass'; lpA.frequency.value = p.lp; lpA.Q.value = 0.7;
    const lpB = ctx.createBiquadFilter();
    lpB.type = 'lowpass'; lpB.frequency.value = p.lp2; lpB.Q.value = 0.7;

    const shaper = ctx.createWaveShaper();
    shaper.curve = driveCurve(p.drive, p.outCeil);
    shaper.oversample = '2x';

    // 금속성 변조(AM) — 43Hz로 진폭을 흔들어 기계가 울리는 듯한 거친 결을 준다
    const am = ctx.createGain();
    am.gain.value = 1 - p.amDepth * 0.5;
    if (p.amHz > 0 && p.amDepth > 0) {
      const amOsc = ctx.createOscillator();
      amOsc.type = 'sine'; amOsc.frequency.value = p.amHz;
      const amDepth = ctx.createGain();
      amDepth.gain.value = p.amDepth * 0.5;
      amOsc.connect(amDepth); amDepth.connect(am.gain);
      amOsc.start(0); amOsc.stop(dur + tail);
    }

    // 테이프 떨림 — 짧은 지연을 아주 느리게 흔든다
    const wow = ctx.createDelay(0.08);
    wow.delayTime.value = 0.02;
    if (p.wowMs > 0) {
      const wowOsc = ctx.createOscillator();
      wowOsc.type = 'sine'; wowOsc.frequency.value = p.wowHz;
      const wowDepth = ctx.createGain();
      wowDepth.gain.value = p.wowMs / 1000;
      wowOsc.connect(wowDepth); wowDepth.connect(wow.delayTime);
      wowOsc.start(0); wowOsc.stop(dur + tail);
    }

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = p.comp.thr;
    comp.knee.value = p.comp.knee;
    comp.ratio.value = p.comp.ratio;
    comp.attack.value = p.comp.atk;
    comp.release.value = p.comp.rel;

    const dry = ctx.createGain(); dry.gain.value = 1 - p.reverb * 0.55;
    const wet = ctx.createGain(); wet.gain.value = p.reverb;
    const conv = ctx.createConvolver(); conv.buffer = makeIR(ctx, p.revMs, 2600, SR);

    const master = ctx.createGain(); master.gain.value = 1;

    // 테이프 히스 + 낮은 험
    const bed = ctx.createGain(); bed.gain.value = 1;
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = makeNoise(ctx, dur + tail, true);
    hissSrc.loop = true;
    const hissGain = ctx.createGain(); hissGain.gain.value = dbToGain(p.hiss);
    hissSrc.connect(hissGain); hissGain.connect(bed);
    const humOsc = ctx.createOscillator();
    humOsc.type = 'sine'; humOsc.frequency.value = p.humHz;
    const humGain = ctx.createGain(); humGain.gain.value = dbToGain(p.hum);
    humOsc.connect(humGain); humGain.connect(bed);
    hissSrc.start(0); humOsc.start(0);
    hissSrc.stop(dur + tail); humOsc.stop(dur + tail);

    src.connect(hp); hp.connect(low); low.connect(mid); mid.connect(nasal);
    nasal.connect(air); air.connect(lpA); lpA.connect(lpB); lpB.connect(shaper);
    shaper.connect(am); am.connect(wow); wow.connect(comp);
    comp.connect(dry); comp.connect(conv); conv.connect(wet);
    dry.connect(master); wet.connect(master);
    bed.connect(master);
    master.connect(ctx.destination);

    src.start(0);
    const rendered = await ctx.startRendering();
    const out = normalizePeak(rendered.getChannelData(0).slice(0), 0.95);
    return { samples: out, sr: SR, dur: out.length / SR, env: envelope(out, SR) };
  }

  /* ---------------- WAV / base64 ---------------- */

  function wavBytes(samples, sr) {
    const n = samples.length;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) {
      let s = samples[i];
      if (s > 1) s = 1; else if (s < -1) s = -1;
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
    return new Uint8Array(buf);
  }

  function base64(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return global.btoa(s);
  }

  function b64FromSamples(samples, sr) {
    return base64(wavBytes(samples, sr || SR));
  }

  function bytesFromB64(b64) {
    const bin = global.atob(String(b64 || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* ---------------- 🎙️ 마이크 녹음 → 변조 ---------------- */

  const Sv = {
    preset: 'deep',
    last: null,            // { samples, sr, dur, b64, preset, at }
    onState: null,         // (state, info)  state: 'idle'|'rec'|'processing'
    onClip: null,          // (clip)
    onError: null,         // (code, info)
    _state: 'idle',
    _t0: 0,

    PRESETS: PRESETS,
    SR: SR,
    MAX_MS: MAX_MS,

    presetInfo(key) { return PRESETS[key] || PRESETS.deep; },

    setPreset(key) {
      if (!PRESETS[key]) return this.preset;
      this.preset = key;
      global.__EO_SAW_VOICE_PRESET = { key: key, label: PRESETS[key].label, at: Date.now() };
      return this.preset;
    },

    recActive() {
      const R = global.EO && global.EO.Radio;
      return !!(R && R.active);
    },

    recElapsed() {
      return this._state === 'rec' ? Date.now() - this._t0 : 0;
    },

    state() {
      return {
        state: this._state,
        preset: this.preset,
        recMs: this.recElapsed(),
        last: this.last ? {
          dur: Math.round(this.last.dur * 1000), bytes: this.last.bytes,
          b64: this.last.b64.length, preset: this.last.preset, at: this.last.at
        } : null
      };
    },

    _emit(state, info) {
      this._state = state;
      global.__EO_SAW_VOICE = this.state();
      if (typeof this.onState === 'function') {
        try { this.onState(state, info || {}); } catch (e) { /* 무시 */ }
      }
    },

    // 마이크를 열고 녹음을 시작한다 (관제실 버튼 제스처 안에서 호출)
    async startRec() {
      const EO = global.EO;
      const R = EO && EO.Radio;
      if (!R) return false;
      if (R.active) return true;
      if (!R.supported()) {
        this._emit('idle', { error: 'unsupported' });
        if (typeof this.onError === 'function') this.onError('unsupported');
        return false;
      }
      this._t0 = Date.now();
      R.onFail = () => {
        this._emit('idle', { error: 'empty' });
        if (typeof this.onError === 'function') this.onError('empty');
      };
      R.onDone = (rec) => this._finish(rec);
      const ok = await R.start({
        maxMs: MAX_MS,
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });
      if (!ok) {
        this._emit('idle', { error: 'mic' });
        if (typeof this.onError === 'function') this.onError('mic');
        return false;
      }
      this._emit('rec', { at: Date.now() });
      return true;
    },

    stopRec() {
      const R = global.EO && global.EO.Radio;
      if (R && R.active) R.stop();
      return true;
    },

    // 녹음이 끝나면 변조 체인을 통과시켜 송출용 클립으로 만든다
    async _finish(rec) {
      const EO = global.EO;
      this._emit('processing', { at: Date.now() });
      try {
        if (!rec || !rec.data) throw new Error('empty');
        const bytes = bytesFromB64(rec.data);
        if (!bytes.length) throw new Error('empty');
        const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        const decoded = await EO.Sound.decode(ab);
        if (!decoded) throw new Error('decode');
        const mono = toMono(decoded, decoded.sampleRate);
        const out = await process(mono, decoded.sampleRate, this.preset);
        if (!out) throw new Error('render');
        const bytesOut = wavBytes(out.samples, out.sr);
        const clip = {
          samples: out.samples, env: out.env, sr: out.sr, dur: out.dur,
          b64: base64(bytesOut), bytes: bytesOut.length,
          preset: this.preset, at: Date.now(), rawMs: rec.dur || 0
        };
        this.last = clip;
        this._emit('idle', { clip: { dur: clip.dur, bytes: clip.bytes, preset: clip.preset } });
        if (typeof this.onClip === 'function') this.onClip(clip);
        return clip;
      } catch (e) {
        this._emit('idle', { error: (e && e.message) || 'fail' });
        if (typeof this.onError === 'function') this.onError((e && e.message) || 'fail');
        return null;
      }
    },

    // 같은 마이크 없이 지금 설정으로 레퍼런스 MP3 를 변조해 보는 검증용 경로
    async processBuffer(buffer, presetKey) {
      const mono = toMono(buffer, buffer.sampleRate);
      const out = await process(mono, buffer.sampleRate, presetKey || this.preset);
      if (!out) return null;
      return {
        samples: out.samples, env: out.env, sr: out.sr, dur: out.dur,
        b64: b64FromSamples(out.samples, out.sr),
        bytes: out.samples.length * 2 + 44, preset: presetKey || this.preset, at: Date.now()
      };
    },

    process: process,
    pitchShift: pitchShift,
    envelope: envelope,
    wavBytes: wavBytes,
    b64FromSamples: b64FromSamples,
    bytesFromB64: bytesFromB64
  };

  if (!global.EO) global.EO = {};
  global.EO.SawVoice = Sv;
})(typeof window !== 'undefined' ? window : this);
