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
    // 😱 비명 / 점프스케어 — '그림자 복도의 살기누나'(증오를 흩뿌리는 그림자) 스타일 고음 비명
    scream() {
      const dur = 2.6, n = Math.floor(dur * SR), s = new Float32Array(n);
      const F_LO = 950, F_HI = 1320;   // 낮게 깔리던 신음이 고음 비명으로 치솟는 두 끝
      let ph = 0;                      // 성대 기본 주파수 위상
      let f1l = 0, f1b = 0, f2l = 0, f2b = 0;   // 성대 포르만트(F1·F2) 밴드패스 상태
      let low = 0, band = 0;           // 1800~2800Hz 비명 공명 밴드패스 상태
      let low2 = 0, band2 = 0;         // 3200Hz 날카로운 호흡/비명 성분
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        // ① 0~0.38초: 950Hz 에서 1320Hz 까지 폭발적으로 치솟는다
        const rise = Math.min(1, t / 0.38);
        // ② 1.05초부터는 떨리다 꺾여 0.42배까지 주저앉는다 (숨이 끊기는 듯한 하강)
        const brk = Math.min(1, Math.max(0, t - 1.05) / 0.85);
        // ③ 불규칙한 성대 떨림 — 11Hz 이중 비브라토 + 31Hz 거친 래습(보컬 프라이)
        const vib = 0.021 * Math.sin(2 * Math.PI * 11 * t + 1.3 * Math.sin(2 * Math.PI * 2.7 * t))
                  + 0.016 * Math.sin(2 * Math.PI * 31 * t) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 1.7 * t + 0.6));
        const f = (F_LO + (F_HI - F_LO) * Math.pow(rise, 0.7)) * (1 - 0.42 * brk * brk) * (1 + vib);
        ph += 2 * Math.PI * f / SR;
        const saw = 2 * ((ph / (2 * Math.PI)) % 1) - 1;
        // 성대 포르만트: F1 950→1150Hz(가슴을 울리는 비명 몸통), F2 2250→2600Hz(이를 드러내는 날)
        const bf1 = 2 * Math.sin(Math.PI * (950 + 200 * rise) / SR);
        const h1 = saw - f1l - 0.32 * f1b; f1b += bf1 * h1; f1l += bf1 * f1b;
        const bf2 = 2 * Math.sin(Math.PI * (2250 + 350 * rise) / SR);
        const h2 = saw - f2l - 0.24 * f2b; f2b += bf2 * h2; f2l += bf2 * f2b;
        const noise = Math.random() * 2 - 1;
        // 1800~2800Hz 대역을 훑는 비명 공명 (2300Hz 중심 ±500Hz)
        const bp = 2 * Math.sin(Math.PI * (2300 + 500 * Math.sin(2 * Math.PI * 3.1 * t)) / SR);
        const hp = noise - low - 0.3 * band;
        band += bp * hp; low += bp * band;
        // 3200Hz: 이빨 사이로 새는 날카로운 비명 숨결
        const bp2 = 2 * Math.sin(Math.PI * (3200 + 240 * Math.sin(2 * Math.PI * 5.3 * t + 1.1)) / SR);
        const hp2 = noise - low2 - 0.55 * band2;
        band2 += bp2 * hp2; low2 += bp2 * band2;
        // 31Hz 래습 변조 — 성대가 찢어지는 듯한 거친 떨림
        const rasp = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 31 * t)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 1.9 * t + 2.1));
        let x = f1b * 0.5 + f2b * 0.42
              + saw * 0.14
              + Math.sin(ph * 1.51) * 0.16      // 불협화 고배음
              + Math.sin(ph * 2.03) * 0.12
              + band * 0.4 * (0.4 + 0.6 * rasp)
              + band2 * 0.3 * (0.3 + 0.7 * rise);
        x += noise * 0.035 * rasp;
        // 숨이 끊기고 다시 터지는 대강: 폭발 → 유지 → 꺾임(1.5초 숨 고르는 골) → 재폭발 → 소멸
        const dip = 1 - 0.5 * Math.exp(-Math.pow((t - 1.52) / 0.15, 2));
        const swell = Math.min(1, t / 0.013) * (0.72 + 0.28 * Math.min(1, t / 0.9));
        const sob = 0.86 + 0.14 * Math.sin(2 * Math.PI * 3.3 * t + 0.9 * Math.sin(2 * Math.PI * 0.7 * t));
        const env = swell * dip * sob * Math.min(1, Math.max(0, (dur - t) / 0.3));
        s[i] = Math.tanh(x * 2.0) * env;
      }
      const out = reverb(s, 1.35);
      // 잔향이 만든 저역 웅웅거림(콤 공진 30~70Hz)과 한쪽 쏠림을 걸러 스피커가 뭉개지지 않게 한다
      let hp1 = 0, hp2 = 0, px1 = 0, px2 = 0;
      const a = 0.975;
      for (let i = 0; i < n; i++) {
        const xn = out[i];
        hp1 = a * (hp1 + xn - px1); px1 = xn;
        hp2 = a * (hp2 + hp1 - px2); px2 = hp1;
        out[i] = hp2;
      }
      // 잔향 꼬리 끝은 부드럽게 닫는다 (끊김 클릭 방지)
      const fadeN = Math.floor(0.04 * SR);
      for (let i = 0; i < n; i++) {
        const k = n - i;
        if (k < fadeN) out[i] *= k / fadeN;
      }
      return normalize(out, 0.96);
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

    // 🚪 철문 쿵 — 오콘스 대형 철문: 경첩 삐걱임 → 문이 닫히는 묵직한 충격 + 걸쇠 찰칵 → 철판 울림·복도 잔향
    slam() {
      const dur = 2.2, n = Math.floor(dur * SR), s = new Float32Array(n);
      const HIT = 0.27;                 // 문이 닫히는 순간
      let cLow = 0, cBand = 0, cLow2 = 0, cBand2 = 0;   // 경첩 마찰 밴드패스 상태
      let creakPh = 0, subPh = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let x = 0;

        /* ① 0~0.26초: 경첩이 삐걱이는 마찰음 (280→460Hz 스틱-슬립) */
        if (t < 0.26) {
          const k = Math.min(1, t / 0.2);
          const cf = 280 + 180 * k + 26 * Math.sin(2 * Math.PI * 7.3 * t) + 12 * Math.sin(2 * Math.PI * 23 * t);
          creakPh += 2 * Math.PI * cf / SR;
          const slip = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 11.5 * t + 1.1 * Math.sin(2 * Math.PI * 3.7 * t))), 1.6);
          const noise = Math.random() * 2 - 1;
          const bp = 2 * Math.sin(Math.PI * cf / SR);
          const hp = noise - cLow - 0.5 * cBand;
          cBand += bp * hp; cLow += bp * cBand;
          const bp2 = 2 * Math.sin(Math.PI * Math.min(0.95, cf * 2.7 / SR));
          const hp2 = noise - cLow2 - 0.4 * cBand2;
          cBand2 += bp2 * hp2; cLow2 += bp2 * cBand2;
          const cenv = Math.min(1, t / 0.03) * Math.min(1, (0.26 - t) / 0.035);
          x += (Math.sin(creakPh) * 0.16 + cBand * 0.5 + cBand2 * 0.16) * (0.25 + 0.75 * slip) * cenv;
        }

        /* ② 0.27초: 묵직한 대형 철문이 닫히는 순간 */
        if (t >= HIT) {
          const u = t - HIT;
          // 서브 펀치 140Hz → 36Hz 로 빠르게 가라앉는 울림
          const fsub = 36 + 104 * Math.exp(-u / 0.075);
          subPh += 2 * Math.PI * fsub / SR;
          x += Math.sin(subPh) * Math.exp(-u * 7.5) * 0.72;
          // 문틀에 부딪히는 광대역 크래시와 철판 울림(비정수 배음 모드)
          x += (Math.random() * 2 - 1) * Math.exp(-u * 30) * 0.42;
          x += (Math.sin(2 * Math.PI * 137 * u) * 0.26
              + Math.sin(2 * Math.PI * 219 * u) * 0.22
              + Math.sin(2 * Math.PI * 331 * u) * 0.18) * Math.exp(-u * 2.3);
          // 철판이 팽팽하게 지그시 우는 중·고역 모드
          x += (Math.sin(2 * Math.PI * 610 * u) * 0.14
              + Math.sin(2 * Math.PI * 1180 * u) * 0.1) * Math.exp(-u * 3.0);
          // 걸쇠 '찰칵' — 900Hz/2300Hz 비정수 금속 타격, 충격 직후 짧게 링잉
          const ck = u - 0.035;
          if (ck > 0) {
            x += (Math.sin(2 * Math.PI * 900 * ck) * 0.5
                + Math.sin(2 * Math.PI * 2300 * ck) * 0.4
                + Math.sin(2 * Math.PI * 3400 * ck) * 0.16) * Math.exp(-ck * 12);
          }
        }
        s[i] = x;
      }
      // 잔향 꼬리 끝을 부드럽게 닫는다 (끊김 클릭 방지)
      const out = reverb(s, 1.15);
      const fadeN = Math.floor(0.06 * SR);
      for (let i = 0; i < n; i++) {
        const k = n - i;
        if (k < fadeN) out[i] *= k / fadeN;
      }
      return normalize(out, 0.95);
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

    // 🔔 스피커 확인용 2톤 "띵-동" (짧고 또렷한 확인음)
    chime2() {
      const dur = 1.6, n = Math.floor(dur * SR), s = new Float32Array(n);
      const tone = (t0, f, amp) => {
        const start = Math.floor(t0 * SR);
        for (let i = start; i < n; i++) {
          const t = i / SR - t0;
          s[i] += (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2 * t))
            * Math.exp(-t * 3.4) * amp;
        }
      };
      tone(0, 880, 0.75);
      tone(0.22, 1318.5, 0.6);
      return normalize(s, 0.85);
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
    },

    // 🤡 기괴한 웃음소리 (히히히… 하하하…) — 목이 찢어지는 듯한 저음 웃음 신스
    //   숨을 들이쉴 때마다 끊기는 8음절 + 점점 느려지며 낮아지는 음정 + 복도 잔향
    ghost_laugh() {
      const dur = 3.4, n = Math.floor(dur * SR), s = new Float32Array(n);
      // 웃음 음절 시작 시각 (점점 간격이 벌어져 숨이 차오르는 느낌)
      const starts = [0.02, 0.30, 0.55, 0.86, 1.20, 1.62, 2.10, 2.66];
      for (let k = 0; k < starts.length; k++) {
        const t0 = starts[k];
        const syll = 0.24 + k * 0.012;              // 음절 길이
        const f0 = 210 - k * 9;                     // 음정 하강 210 → 147Hz
        const i0 = Math.floor(t0 * SR);
        const len = Math.floor((syll + 0.09) * SR);
        let ph = 0, f1l = 0, f1b = 0, f2l = 0, f2b = 0;
        for (let j = 0; j < len; j++) {
          const i = i0 + j;
          if (i >= n) break;
          const t = j / SR;
          // '하' — 숨이 터지며 시작해 배로 울리고 목에서 끊긴다
          const env = Math.min(1, t / 0.012) * Math.exp(-t * 5.2) * Math.min(1, Math.max(0, (syll + 0.09 - t) / 0.06));
          const jitter = 1 + 0.06 * Math.sin(2 * Math.PI * 17 * (t + t0) + k);
          ph += 2 * Math.PI * f0 * jitter / SR;
          const saw = 2 * ((ph / (2 * Math.PI)) % 1) - 1;
          // 성대 포르만트 F1 620Hz · F2 1180Hz — 사람 웃음의 '하' 모음
          const bf1 = 2 * Math.sin(Math.PI * (620 + 90 * Math.sin(2 * Math.PI * 3 * t + k)) / SR);
          const h1 = saw - f1l - 0.28 * f1b; f1b += bf1 * h1; f1l += bf1 * f1b;
          const bf2 = 2 * Math.sin(Math.PI * 1180 / SR);
          const h2 = saw - f2l - 0.22 * f2b; f2b += bf2 * h2; f2l += bf2 * f2b;
          const breath = (Math.random() * 2 - 1) * 0.16;
          s[i] += (f1b * 0.55 + f2b * 0.3 + saw * 0.12 + breath) * env * (1 - k * 0.03);
        }
        // 웃음 사이 코웃음(들이쉬는 숨)
        const gi0 = Math.floor((t0 + syll + 0.02) * SR);
        const glen = Math.floor(0.05 * SR);
        for (let j = 0; j < glen; j++) {
          const i = gi0 + j;
          if (i >= n) break;
          const w = j / glen;
          s[i] += (Math.random() * 2 - 1) * 0.05 * Math.sin(Math.PI * w);
        }
      }
      const out = reverb(s, 1.7);
      // 저역 웅웅거림 정리
      let hp1 = 0, px1 = 0;
      for (let i = 0; i < n; i++) {
        const xn = out[i];
        hp1 = 0.985 * (hp1 + xn - px1); px1 = xn;
        out[i] = hp1;
      }
      return normalize(out, 0.9);
    },

    // 🔪 칼로 베는 소리 — 공기를 가르는 날카로운 휘슬 + 금속 마찰 단발
    knife_slash() {
      const dur = 0.72, n = Math.floor(dur * SR), s = new Float32Array(n);
      let low = 0, band = 0, low2 = 0, band2 = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const x = Math.random() * 2 - 1;
        // ① 4kHz → 900Hz 로 떨어지는 칼날 휘슬 (공기 절단)
        const f = 4200 - 3300 * Math.min(1, t / 0.34);
        const bp = 2 * Math.sin(Math.PI * f / SR);
        const h = x - low - 0.22 * band; band += bp * h; low += bp * band;
        // ② 6kHz 대역 금속 마찰 — 아주 짧게
        const bp2 = 2 * Math.sin(Math.PI * 6200 / SR);
        const h2 = x - low2 - 0.5 * band2; band2 += bp2 * h2; low2 += bp2 * band2;
        const env = Math.min(1, t / 0.006) * Math.exp(-t * 7.5);
        const swipe = band * 0.85 * env + band2 * 0.35 * env * Math.exp(-t * 22);
        // ③ 금속벨 본체 (칼날이 부딪히는 '챙')
        const bell = Math.sin(2 * Math.PI * 2350 * t) * Math.exp(-t * 9) * 0.12
                   + Math.sin(2 * Math.PI * 3520 * t) * Math.exp(-t * 12) * 0.08;
        s[i] = swipe + bell;
      }
      return normalize(reverb(s, 0.7), 0.94);
    }
  };

  const LABELS = {
    scream: '비명/점프스케어',
    whisper: '귀신 속삭임',
    slam: '철문 쾅',
    heart: '심장박동 BGM',
    chime: '힌트 알림음',
    chime2: '스피커 확인음',
    siren: '긴급 사이렌',
    ghost_laugh: '기괴한 웃음소리',
    knife_slash: '칼 베는 소리'
  };

  /* ================= 사용자 녹화 MP3 효과음 =================
     사용자가 직접 화면 녹화한 영상에서 뽑아낸 MP3 4종.
     WAV 합성(builders) 대신 원본 파일을 fetch → decodeAudioData 로 디코딩해
     내장 효과음과 똑같이 AudioBufferSourceNode 로 즉시 재생한다. */

  const CUSTOM_SFX = {
    ghost_scream:        { url: './assets/sfx/ghost_scream.mp3',        label: '귀신 비명 (리얼)',       icon: '👻' },
    creepy_fx:           { url: './assets/sfx/creepy_fx.mp3',           label: '섬뜩한 효과음',          icon: '🤡' },
    girl_singing:        { url: './assets/sfx/girl_singing.mp3',        label: '소녀의 동요',            icon: '👧' },
    girl_singing_climax: { url: './assets/sfx/girl_singing_climax.mp3', label: '소녀 동요 (클라이맥스)', icon: '🕯️' },
    whisper_scary:       { url: './assets/sfx/whisper_scary.mp3',       label: '귀신 속삭임 (리얼)',      icon: '🗣️' },
    ecg_monitor:         { url: './assets/sfx/ecg_monitor.mp3',         label: '심전도 삐- 소리',       icon: '📟' },
    heartbeat_real:      { url: './assets/sfx/heartbeat_real.mp3',      label: '리얼 심장박동',          icon: '💓' },
    bell_ding:           { url: './assets/sfx/bell_ding.mp3',           label: '종소리 (딩)',            icon: '🔔' },
    quiz_ding:           { url: './assets/sfx/quiz_ding.mp3',           label: '정답 딩!',               icon: '✨' },
    door_knock_real:     { url: './assets/sfx/door_knock_real.mp3',     label: '나무문 노크',            icon: '🚪' },
    iron_gate:           { url: './assets/sfx/iron_gate.mp3',           label: '녹슨 철문 삐걱',         icon: '⛓️' },
    siren_zombie:        { url: './assets/sfx/siren_zombie.mp3',        label: '사일런트힐 사이렌',      icon: '🚨' },
    saw_voice:           { url: './assets/sfx/saw_voice.mp3',           label: '직쏘 원음',              icon: '🤡' },
    // 🎬 상호님이 보낸 레퍼런스 영상 2편에서 뽑아낸 직쏘 목소리 (2026-12-17)
    saw_ref_whisper:     { url: './assets/sfx/saw_ref_whisper.mp3',     label: '직쏘 속삭임 (영상1)',    icon: '🤫' },
    saw_ref_deep:        { url: './assets/sfx/saw_ref_deep.mp3',        label: '직쏘 심연 (영상2)',      icon: '🌑' }
  };

  // './assets/sfx/x.mp3' → 페이지(escape-ops/index.html) 기준 절대 URL
  function customUrl(name) {
    const rec = CUSTOM_SFX[name];
    if (!rec) return '';
    try {
      const base = (global.document && global.document.baseURI) || global.location.href;
      return new URL(rec.url, base).href;
    } catch (e) {
      return rec.url;
    }
  }

  /* ================= 재생 엔진 ================= */

  /* ================= Web Audio 공용 컨텍스트 ================= */

  let sharedCtx = null;

  // 🍎 iOS Safari 무음 스위치가 켜져 있어도 Web Audio 가 나오도록 재생 세션을 'playback' 으로 올린다.
  // (AudioSession API — 지원 기기에서만 동작하고, 없는 브라우저는 조용히 건너뛴다)
  function playbackSession() {
    if (sessionBusy()) return false;   // 🎙 마이크를 잡고 있는 동안은 재생 전용으로 되돌리지 않는다
    try {
      const ses = global.navigator && global.navigator.audioSession;
      if (!ses) return false;
      ses.type = 'playback';
      global.__EO_AUDIO_SESSION = ses.type || 'playback';
      return true;
    } catch (e) {
      return false;
    }
  }

  // 🎙 녹음·소음 감지처럼 마이크 입력이 필요한 동안은 'play-and-record' 로 올린다.
  // (iPadOS 17+ 에서 재생 전용 세션이 잡혀 있으면 getUserMedia 가 막히거나 실패한다)
  function recordSession() {
    try {
      const ses = global.navigator && global.navigator.audioSession;
      if (!ses) return false;
      ses.type = 'play-and-record';
      global.__EO_AUDIO_SESSION = ses.type || 'play-and-record';
      return true;
    } catch (e) {
      return false;
    }
  }

  // 마이크를 쓰고 있는 중인가 (소음 감지 · 무전 녹음)
  function sessionBusy() {
    try {
      const EO = global.EO;
      if (!EO) return false;
      if (EO.Noise && EO.Noise.enabled) return true;
      if (EO.Radio && EO.Radio.active) return true;
    } catch (e) { /* 무시 */ }
    return false;
  }

  // 마이크 실패 원인을 남긴다 — 화면에서 권한 안내 문구를 골라 쓰기 위함
  function micError(where, e) {
    const name = (e && e.name) || 'Error';
    global.__EO_MIC_ERR = {
      where: where, name: name, message: (e && e.message) || '', at: Date.now()
    };
    return name;
  }

  // 둥근 사각 경로 (구형 사파리에도 roundRect 가 없을 수 있어 직접 그린다)
  function roundPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(Number(r) || 0, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  // ---------------- 🗣 iOS 사파리 speechSynthesis 헬퍼 --------------
  //  · cancel() 직후 같은 틱에 speak() 하면 iOS WebKit 이 새 발화를 통째로 삼킨다(무음).
  //  · 그래서 말 중일 때만 취소하고 70ms 뒤에 말한다. 대기 중인 게 없으면 취소 자체를 하지 않는다.

  function koVoice() {
    try {
      const voices = speechSynthesis.getVoices() || [];
      return voices.find((v) => /ko[-_]?KR/i.test(v.lang)) || voices.find((v) => /^ko/i.test(v.lang)) || null;
    } catch (e) { return null; }
  }

  // 🎬 직쏘 전용 — 레퍼런스 영상 2의 낮은 남성 목소리에 가장 가까운 한국어 보이스를 고른다.
  //    (아이폰 기본은 유나(여성) 하나뿐이라, 남성 보이스가 깔린 기기에서만 갈아탄다)
  function koVoiceLow() {
    try {
      const voices = speechSynthesis.getVoices() || [];
      const ko = voices.filter((v) => /^ko/i.test(v.lang));
      if (!ko.length) return null;
      const male = ko.find((v) => /(male|man|남|minsu|minsang|jinho|sanghoon|junho)/i.test(String(v.name || '')));
      return male || koVoice();
    } catch (e) { return koVoice(); }
  }

  function speakSafe(u) {
    if (!('speechSynthesis' in global) || !u) return false;
    const busy = !!(speechSynthesis.speaking || speechSynthesis.pending);
    const go = () => {
      try { speechSynthesis.resume(); } catch (e) { /* 무시 */ }
      try { speechSynthesis.speak(u); } catch (e) { /* 무시 */ }
    };
    if (busy) {
      try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
      setTimeout(go, 70);
    } else {
      go();
    }
    return true;
  }

  // iOS 사파리 원격 발화 잠금 해제 — 공백을 volume .01 로 끝까지 읽게 둔다.
  //  (예전처럼 speak() 직후 같은 틱에 cancel() 하면 잠금이 실제로 풀리지 않는다)
  function ttsUnlock() {
    if (!('speechSynthesis' in global)) return false;
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.lang = 'ko-KR';
      u.volume = 0.01;
      u.rate = 1.5;
      u.pitch = 1;
      const ko = koVoice();
      if (ko) u.voice = ko;
      if (speechSynthesis.paused) { try { speechSynthesis.resume(); } catch (e) { /* 무시 */ } }
      speechSynthesis.speak(u);          // cancel() 금지 — 끝까지 재생돼야 잠금이 풀린다
      global.__EO_TTS_UNLOCK = { at: Date.now(), canceled: false, volume: 0.01, text: ' ' };
      return true;
    } catch (e) { return false; }
  }

  function audioCtx() {
    playbackSession();
    if (sharedCtx) return sharedCtx;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try { sharedCtx = new AC(); } catch (e) { return null; }
    playbackSession();
    return sharedCtx;
  }

  function resumeCtx(ctx) {
    if (!ctx) return;
    // 'suspended' 는 물론, iOS 백그라운드 복귀의 'interrupted' 도 다시 깨워 준다
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try { ctx.resume(); } catch (e) { /* 무시 */ }
    }
  }

  // 샘플레이트가 다르면 선형 보간으로 맞춘다 (22050 → 44100/48000)
  function resample(data, from, to) {
    if (!data || !data.length) return data;
    if (!from || from === to) return data;
    const ratio = to / from;
    const n = Math.max(1, Math.round(data.length * ratio));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const pos = i / ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(data.length - 1, i0 + 1);
      const f = pos - i0;
      out[i] = data[i0] * (1 - f) + data[i1] * f;
    }
    return out;
  }

  // "audio/mp4;codecs=opus" → "audio/mp4"
  // iOS Safari는 codecs 파라미터가 붙은 data: URL / src를 재생하지 못하는 경우가 있다
  function pureMime(mime) {
    const m = String(mime || '').split(';')[0].trim().toLowerCase();
    return /^audio\/[a-z0-9.+-]+$/.test(m) ? m : 'audio/webm';
  }

  // base64 → Uint8Array (직쏘 변조 음성 수신용)
  function b64ToBytes(b64) {
    try {
      const bin = atob(String(b64 || ''));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch (e) { return null; }
  }

  // base64 → Uint8Array → Blob → ObjectURL (iOS Safari 호환)
  function base64ToBlobUrl(b64, mime) {
    try {
      const bin = atob(String(b64 || ''));
      const n = bin.length;
      if (!n) return '';
      const bytes = new Uint8Array(n);
      for (let i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: mime }));
    } catch (e) {
      return '';
    }
  }

  // data: URL → codecs 없는 순수 MIME + base64 본문
  function cleanDataUrl(data, type) {
    const s = String(data || '');
    if (s.indexOf('data:') !== 0) return 'data:' + type + ';base64,' + s;
    const comma = s.indexOf(',');
    if (comma < 0) return s;
    return 'data:' + type + ';base64,' + s.slice(comma + 1);
  }

  const Sound = {
    armed: false,
    blocked: false,
    radioArmed: false,   // 무전용 <audio>가 사용자 제스처 안에서 열렸는지
    radioEl: null,
    radioUrl: '',        // 직전 ObjectURL (정리용)
    volume: 0.85,
    urls: {},
    pool: [],
    poolIndex: 0,
    loopEl: null,
    silentEl: null,  // 🔓 잠금 해제 전용 무음 <audio> — 제스처마다 이 요소로 오디오 세션을 다시 연다
    lastTtsAt: 0,
    lastDrop: null,  // 마지막으로 '소리 안 났던' 재생 (검증·현장 진단용)
    dropped: 0,
    plays: [],       // 디버그/검증용 재생 기록
    built: false,
    // 🎧 커스텀 MP3 — key → { buffer, pending, url, failed }
    custom: {},
    loopNode: null,  // 🔁 연속 재생 중인 AudioBufferSourceNode
    loopGain: null,
    loopName: '',
    mp3El: null,     // 커스텀 MP3 <audio> 폴백 (setSinkId 출력·디코딩 실패 시)
    mp3Name: '',
    // 🔊 Web Audio 직결 재생 (iOS 자동재생 차단 없음 · 다중 동시 재생)
    buffers: {},     // name@sampleRate → AudioBuffer
    srcNodes: [],    // 살아있는 일회성 BufferSource
    heartNode: null,
    heartGain: null,
    ctxPlays: 0,
    webAudio: true,  // setSinkId 외부 출력을 쓰는 기기에서는 <audio> 경로를 우선

    build() {
      if (this.built) return;
      Object.keys(builders).forEach((name) => {
        this.urls[name] = URL.createObjectURL(encodeWav(builders[name](), SR));
      });
      this.silent = URL.createObjectURL(encodeWav(new Float32Array(Math.floor(SR * 0.05)), SR));
      this.built = true;
      this.preloadCustom();   // 🎧 녹화 MP3 4종을 미리 fetch+decode 해 둔다
    },

    /* ---------- 🎧 커스텀 MP3 (녹화 효과음) ---------- */

    customRec(name) {
      if (!CUSTOM_SFX[name]) return null;
      if (!this.custom[name]) {
        this.custom[name] = { buffer: null, pending: null, url: customUrl(name), failed: false };
      }
      return this.custom[name];
    },

    // 4개 MP3 를 미리 받아 디코딩한다 (페이지 로드·arm 시). 실패해도 조용히 넘어가고
    // 실제 재생 순간에 다시 시도한다.
    preloadCustom() {
      Object.keys(CUSTOM_SFX).forEach((n) => {
        try { this.fetchCustom(n); } catch (e) { /* 무시 */ }
      });
    },

    // fetch → arrayBuffer → decodeAudioData → Sound.buffers 캐시
    fetchCustom(name) {
      const rec = this.customRec(name);
      if (!rec) return Promise.resolve(null);
      if (rec.buffer) return Promise.resolve(rec.buffer);
      if (rec.pending) return rec.pending;
      const ctx = audioCtx();
      if (!ctx || typeof global.fetch !== 'function') { rec.failed = true; return Promise.resolve(null); }
      rec.pending = global.fetch(rec.url, { cache: 'no-store' })
        .then((r) => {
          if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
          return r.arrayBuffer();
        })
        .then((ab) => new Promise((res, rej) => {
          // 구형 Safari 는 콜백형만 지원하므로 두 방식 모두 받아 둔다
          try {
            const p = ctx.decodeAudioData(ab, res, rej);
            if (p && typeof p.then === 'function') p.then(res, rej);
          } catch (e) { rej(e); }
        }))
        .then((buf) => {
          rec.buffer = buf;
          rec.pending = null;
          this.buffers[name + '@' + buf.sampleRate] = buf;
          global.__EO_CUSTOM_SFX = Object.assign(global.__EO_CUSTOM_SFX || {}, {
            [name]: {
              loaded: true, duration: Math.round(buf.duration * 1000),
              sampleRate: buf.sampleRate, frames: buf.length, url: rec.url
            }
          });
          return buf;
        })
        .catch(() => {
          rec.pending = null;
          rec.failed = true;
          return null;
        });
      return rec.pending;
    },

    // 🎧 JS 객체 형태의 커스텀 MP3 상태 (검증용)
    customState(name) {
      const rec = this.customRec(name);
      if (!rec) return null;
      return {
        name: name, url: rec.url, loaded: !!rec.buffer, pending: !!rec.pending, failed: !!rec.failed,
        duration: rec.buffer ? Math.round(rec.buffer.duration * 1000) : 0,
        sampleRate: rec.buffer ? rec.buffer.sampleRate : 0,
        looping: this.loopName === name && !!this.loopNode,
        playingEl: this.mp3Name === name && !!this.mp3El && !this.mp3El.paused
      };
    },

    // 🍎 지금 실제로 소리를 낼 수 있는가 (잠금 해제 + 컨텍스트 running)
    ready() {
      if (!this.armed) return false;
      const ctx = sharedCtx;
      return !ctx || ctx.state === 'running';
    },

    // 제스처마다 조용히 다시 깨우기 — iOS 는 백그라운드·전체화면 전환 뒤 오디오를 다시 잠근다.
    // 화면에 아무 변화도 주지 않는다 (무음 0.05초 재생 + resume 뿐).
    revive() {
      playbackSession();
      resumeCtx(sharedCtx);
      if (!this.armed) return false;
      let opened = false;
      try {
        const a = this.silentEl;
        if (a) {
          a.volume = 0;
          if (!a.src) a.src = this.silent;
          const p = a.play();
          if (p && p.catch) p.catch(() => { /* 무시 */ });
          opened = true;
          setTimeout(() => { try { a.pause(); a.currentTime = 0; } catch (e) { /* 무시 */ } }, 120);
        }
      } catch (e) { /* 무시 */ }
      if (Date.now() - this.lastTtsAt > 1500 && !(global.speechSynthesis && global.speechSynthesis.speaking)) {
        this.lastTtsAt = Date.now();
        ttsUnlock();
      }
      global.__EO_SOUND_REVIVE = { at: Date.now(), ctx: sharedCtx ? sharedCtx.state : 'none', opened: opened };
      return opened;
    },

    // 🔓 모든 제스처에서 불러도 안전한 잠금 해제 — 첫 제스처면 완전히 열고, 이후엔 조용히 되살린다
    unlock() {
      this.build();
      playbackSession();
      const ctx = audioCtx();
      resumeCtx(ctx);
      if (!this.armed) return this.arm();
      this.revive();
      return true;
    },

    // 반드시 사용자 제스처(탭) 안에서 호출
    async arm() {
      this.build();
      playbackSession();       // 🍎 무음 모드에서도 소리가 나도록 재생 세션 유지
      // 이미 열려 있어도 컨텍스트·TTS 를 다시 깨운다 (전체화면 전환·백그라운드 복귀 뒤 무음 방지)
      if (this.armed) {
        resumeCtx(audioCtx());
        this.revive();
        return true;
      }
      const armAt = Date.now();
      const mk = (src, loop, vol) => {
        const a = new Audio();
        a.preload = 'auto';
        a.setAttribute('playsinline', '');
        a.loop = !!loop;
        a.src = src;
        a.volume = vol === undefined ? this.volume : vol;
        const p = a.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
        return a;
      };
      try {
        // 여러 번 호출돼도 요소가 계속 늘어나지 않게 — 풀은 한 번만 만든다
        if (!this.pool.length) {
          for (let i = 0; i < 6; i++) this.pool.push(mk(this.silent, false));
        }
        if (!this.silentEl) this.silentEl = mk(this.silent, false, 0);
        if (!this.loopEl) {
          this.loopEl = mk(this.urls.heart, true);
          this.loopEl.pause();
          this.loopEl.currentTime = 0;
        }
        // 무전 오디오 요소도 반드시 제스처 안에서 미리 열어 둔다.
        // (효과음 pool만 열면 비동기 수신 시 radioEl.play()가 iOS에서 차단된다)
        // 무음 WAV를 volume 0으로 재생 → 잠금 해제, 이어 chime을 무음으로 한 번 더 재생
        if (!this.radioEl) this.radioEl = mk(this.silent, false, 0);
        this.radioEl.loop = false;
        this.radioEl.volume = 0;
        if (this.outputId) this.setOutput(this.outputId);
        try {
          this.radioEl.src = this.urls.chime;
          const rp = this.radioEl.play();
          if (rp && rp.catch) rp.catch(() => { this.blocked = true; });
        } catch (e) { /* 무시 */ }
        this.radioArmed = true;
        global.__EO_RADIO_ARMED = true;
        // Web Audio 컨텍스트도 함께 깨운다 (텐션·발소리·소음 감지 공용)
        const wctx = audioCtx();
        resumeCtx(wctx);
        Tension.init && Tension.init();
        // TTS 잠금 해제 — iOS 사파리는 cancel() 을 같은 틱에 부르면 잠금이 풀리지 않는다.
        // 아주 작은 소리(volume .01)의 짧은 발화를 끝까지 재생해 두어야 이후 원격 발화가 들린다.
        ttsUnlock();
        this.lastTtsAt = Date.now();
        // 무음 재생 후 정지 (요소는 열린 상태로 유지)
        // — arm 도중에 이미 play()가 시작된 소리(chime 등)는 건드리지 않는다
        setTimeout(() => {
          this.pool.forEach((a) => {
            try {
              if ((a.__eoPlayAt || 0) >= armAt) return;
              a.pause();
              a.currentTime = 0;
            } catch (e) { /* 무시 */ }
          });
          try {
            if (this.radioEl) {
              this.radioEl.pause();
              this.radioEl.currentTime = 0;
              this.radioEl.src = this.silent;
              this.radioEl.volume = this.volume;
            }
          } catch (e) { /* 무시 */ }
        }, 130);
        this.armed = true;
        refreshSpeakerPanels();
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
      if (this.radioEl) this.radioEl.volume = this.volume;
      if (this.mp3El) { try { this.mp3El.volume = this.volume; } catch (e) { /* 무시 */ } }
      if (this.loopGain) { try { this.loopGain.gain.value = this.volume; } catch (e) { /* 무시 */ } }
      if (this.heartGain) { try { this.heartGain.gain.value = this.volume; } catch (e) { /* 무시 */ } }
    },

    /* ---------- 🔊 Web Audio 직결 재생 ---------- */

    // builders[name]() 의 Float32Array 를 AudioBuffer 로 복사·캐시 (디코딩 없이 즉시)
    // 커스텀 MP3 는 디코딩된 AudioBuffer 를 그대로 돌려준다 (아직이면 null)
    bufferFor(name) {
      const ctx = audioCtx();
      if (!ctx) return null;
      if (!this.built) this.build();
      const key = name + '@' + ctx.sampleRate;
      if (this.buffers[key]) return this.buffers[key];
      if (CUSTOM_SFX[name]) { const rec = this.customRec(name); return (rec && rec.buffer) || null; }
      if (!builders[name]) return null;
      let data = builders[name]();
      if (ctx.sampleRate !== SR) data = resample(data, SR, ctx.sampleRate);
      let buf = null;
      try {
        buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buf.getChannelData(0).set(data);
      } catch (e) {
        return null;
      }
      this.buffers[key] = buf;
      return buf;
    },

    // 버퍼를 AudioBufferSourceNode 로 걸어 두기만 한다 (장부 기록 포함)
    startBuffer(ctx, name, buf, opts) {
      opts = opts || {};
      let src = null;
      let gain = null;
      try {
        src = ctx.createBufferSource();
        gain = ctx.createGain();
        src.buffer = buf;
        gain.gain.value = opts.volume === undefined ? this.volume : opts.volume;
        src.connect(gain);
        gain.connect(ctx.destination);
      } catch (e) {
        return false;
      }
      const loop = opts.loop === true || name === 'heart';
      try {
        if (loop) {
          src.loop = true;
          // 기존에 돌고 있던 루프(하트 BGM · 커스텀 연속 재생)를 먼저 정지한다
          this.stopLoops();
          if (name === 'heart') {
            this.heartNode = src;
            this.heartGain = gain;
          } else {
            this.loopNode = src;
            this.loopGain = gain;
            this.loopName = name;
          }
        } else {
          this.srcNodes.push(src);
          if (this.srcNodes.length > 24) { const old = this.srcNodes.shift(); try { old.stop(); } catch (e) { /* 무시 */ } }
          src.onended = () => {
            const i = this.srcNodes.indexOf(src);
            if (i >= 0) this.srcNodes.splice(i, 1);
          };
        }
        src.start(0);
      } catch (e) {
        return false;
      }
      this.ctxPlays++;
      global.__EO_WEB_AUDIO = {
        name: name,
        at: Date.now(),
        sampleRate: ctx.sampleRate,
        bufferRate: buf.sampleRate,
        duration: Math.round(buf.duration * 1000),
        frames: buf.length,
        state: ctx.state,
        loop: loop,
        loopName: loop ? name : '',
        playing: this.srcNodes.length + (this.heartNode ? 1 : 0) + (this.loopNode ? 1 : 0),
        total: this.ctxPlays
      };
      return true;
    },

    // 🔁 돌고 있는 루프(Web Audio 루프 노드 · 하트 BGM · <audio> 루프)를 모두 멈춘다
    stopLoops() {
      ['loopNode', 'heartNode'].forEach((k) => {
        const n = this[k];
        if (!n) return;
        try { n.stop(); } catch (e) { /* 무시 */ }
        this[k] = null;
      });
      this.loopGain = null;
      this.heartGain = null;
      this.loopName = '';
      if (this.loopEl) { try { this.loopEl.pause(); this.loopEl.currentTime = 0; } catch (e) { /* 무시 */ } }
      if (this.mp3El && this.mp3El.loop) { try { this.mp3El.pause(); this.mp3El.currentTime = 0; } catch (e) { /* 무시 */ } }
    },

    // 커스텀 MP3 를 <audio> 로 재생 (외부 스피커 setSinkId · 디코딩 실패 폴백)
    playCustomEl(name, opts) {
      opts = opts || {};
      const rec = this.customRec(name);
      if (!rec) return false;
      try {
        if (!this.mp3El) {
          const a = new Audio();
          a.preload = 'auto';
          a.setAttribute('playsinline', '');
          this.mp3El = a;
        }
        const a = this.mp3El;
        try { a.pause(); } catch (e) { /* 무시 */ }
        if (opts.loop) this.stopLoops();
        a.loop = !!opts.loop;
        a.src = rec.url;
        a.currentTime = 0;
        a.volume = opts.volume === undefined ? this.volume : opts.volume;
        a.__eoPlayAt = Date.now();
        if (this.outputId && typeof a.setSinkId === 'function') {
          // 출력 스피커가 사라진 뒤(기기 해제·블루투스 끊김)에는 프로미스가 거부된다 —
          // 그 거부는 조용히 삼켜 기본 스피커로 재생한다 (pageerror 방지)
          try {
            const sp = a.setSinkId(this.outputId);
            if (sp && typeof sp.catch === 'function') sp.catch(() => { this.outputId = ''; });
          } catch (e) { this.outputId = ''; }
        }
        this.mp3Name = name;
        const p = a.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
        global.__EO_MP3_FALLBACK = { name: name, at: Date.now(), loop: !!opts.loop };
      } catch (e) {
        this.blocked = true;
        return false;
      }
      return true;
    },

    // 🎧 커스텀 MP3 재생 — 미리 디코딩된 버퍼가 있으면 즉시,
    // 없으면 지금 fetch+decode 해서 재생한다. 실패하면 <audio> 폴백.
    playCustom(name, opts) {
      opts = opts || {};
      const rec = this.customRec(name);
      if (!rec) return false;
      const ctx = audioCtx();
      if (this.outputId || !ctx) return this.playCustomEl(name, opts);
      if (rec.buffer) {
        return this.startBuffer(ctx, name, rec.buffer, opts) ? true : this.playCustomEl(name, opts);
      }
      // 디코딩 전 → 즉시 받아서 재생 (수십~수백 ms 지연)
      this.fetchCustom(name).then((buf) => {
        const c = audioCtx();
        if (buf && c) {
          if (!this.startBuffer(c, name, buf, opts)) this.playCustomEl(name, opts);
        } else {
          this.playCustomEl(name, opts);
        }
      });
      return true;
    },

    // Web Audio 로 즉시 재생. 실패하면 false 를 돌려 <audio> 풀 폴백을 쓰게 한다.
    playBuffer(name, opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx) return false;
      playbackSession();
      const suspended = ctx.state !== 'running';
      if (suspended) resumeCtx(ctx);
      const buf = this.bufferFor(name);
      if (!buf) return false;
      if (!suspended && ctx.state === 'running') return this.startBuffer(ctx, name, buf, opts);
      // 🍎 무음 모드·백그라운드 복귀 등으로 suspended/interrupted 인 상태에서는
      //    resume() 이 끝난 뒤에 소스를 걸어야 소리가 난다. (안 되면 다시 resume)
      const p = Promise.resolve(ctx.resume ? ctx.resume() : null);
      p.catch(() => { /* 무시 */ }).then(() => {
        if (ctx.state !== 'running') resumeCtx(ctx);
        this.startBuffer(ctx, name, buf, opts);
      });
      return true;
    },

    webAudioState() {
      const ctx = audioCtx();
      return {
        available: !!ctx,
        state: ctx ? ctx.state : 'none',
        session: (global.navigator && global.navigator.audioSession) ? String(global.navigator.audioSession.type || '') : '',
        armed: !!this.armed,
        ready: this.ready(),
        dropped: this.dropped,
        lastDrop: this.lastDrop,
        sampleRate: ctx ? ctx.sampleRate : 0,
        buffers: Object.keys(this.buffers).length,
        playing: this.srcNodes.length + (this.heartNode ? 1 : 0) + (this.loopNode ? 1 : 0),
        heart: !!this.heartNode,
        loop: !!this.loopNode,
        loopName: this.loopNode ? this.loopName : '',
        custom: Object.keys(CUSTOM_SFX).filter((n) => {
          const r = this.custom[n];
          return !!(r && r.buffer);
        }),
        total: this.ctxPlays
      };
    },

    // 🎙️ 직쏘 변조 음성 — base64/WAV 를 AudioBuffer 로 디코딩해 바로 재생한다.
    // (수신측 TV·폰은 별도 디코딩 라이브러리 없이 브라우저 기본 디코더만 쓴다)
    decode(ab) {
      const ctx = audioCtx();
      if (!ctx || !ab) return Promise.resolve(null);
      return new Promise((resolve) => {
        let done = false;
        const ok = (b) => { if (!done) { done = true; resolve(b || null); } };
        try {
          const p = ctx.decodeAudioData(ab, ok, () => ok(null));
          if (p && typeof p.then === 'function') p.then(ok, () => ok(null));
        } catch (e) { ok(null); }
      });
    },

    // 이미 만들어진 AudioBuffer 를 그대로 재생 (직쏘 변조 음성 · 녹음 미리듣기)
    playBufferData(buf, opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx || !buf) return false;
      playbackSession();
      const out = Object.assign({ volume: opts.volume === undefined ? 1 : opts.volume }, opts);
      if (ctx.state === 'running') return this.startBuffer(ctx, 'saw_clip', buf, out);
      const p = Promise.resolve(ctx.resume ? ctx.resume() : null);
      p.catch(() => { /* 무시 */ }).then(() => {
        if (ctx.state !== 'running') resumeCtx(ctx);
        this.startBuffer(ctx, 'saw_clip', buf, out);
      });
      return true;
    },

    // Float32Array 샘플을 바로 재생 (관제실에서 방금 만든 변조 음성 미리듣기)
    playSamples(data, sr, opts) {
      const ctx = audioCtx();
      if (!ctx || !data || !data.length) return false;
      let buf = null;
      try {
        buf = ctx.createBuffer(1, data.length, sr || ctx.sampleRate);
        buf.getChannelData(0).set(data);
      } catch (e) { return false; }
      return this.playBufferData(buf, opts);
    },

    /* ---------- 출력 스피커 선택 (setSinkId · 안드로이드 크롬 / PC) ---------- */

    sinkSupported() {
      try { return typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype; }
      catch (e) { return false; }
    },

    elements() {
      const list = this.pool.slice();
      if (this.loopEl) list.push(this.loopEl);
      if (this.radioEl) list.push(this.radioEl);
      return list;
    },

    async listOutputs() {
      if (!this.sinkSupported()) return [];
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
        const devs = await navigator.mediaDevices.enumerateDevices();
        return devs.filter((d) => d.kind === 'audiooutput')
          .map((d, i) => ({ id: d.deviceId, label: d.label || ('스피커 ' + (i + 1)) }));
      } catch (e) { return []; }
    },

    async setOutput(deviceId) {
      this.outputId = deviceId || '';
      if (!this.sinkSupported() && !deviceId) return 0;
      let ok = 0;
      // Web Audio 컨텍스트도 지원하면 같이 보낸다 (Chrome 계열)
      const ctx = audioCtx();
      if (ctx && typeof ctx.setSinkId === 'function') {
        try { await ctx.setSinkId(this.outputId); ok++; } catch (e) { /* 미지원/보안 오류 무시 */ }
      }
      const list = this.elements();
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (el && typeof el.setSinkId === 'function') {
          try { await el.setSinkId(this.outputId); ok++; } catch (e) { /* 무시 */ }
        }
      }
      global.__EO_SINK = { id: this.outputId, els: ok };
      return ok;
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
      const isMp3 = !!CUSTOM_SFX[name];
      if (!builders[name] && !isMp3) return false;
      this.build();
      this.plays.push({ name, at: Date.now(), loop: !!opts.loop });
      if (this.plays.length > 60) this.plays.shift();
      global.__EO_LAST_SOUND = name;
      global.__EO_LAST_SOUND_LOOP = !!opts.loop;
      // 잠재된 컨텍스트에서 재생을 시도한 경우 — 현장 진단용으로 남겨 둔다.
      // (이 상태에서는 소리가 나지 않으므로, 다음 제스처에서 revive() 가 다시 깨운다)
      const wasLocked = !!(sharedCtx && sharedCtx.state !== 'running');
      if (wasLocked || !this.armed) {
        this.dropped++;
        this.lastDrop = { name: name, at: Date.now(), armed: !!this.armed,
                          ctx: sharedCtx ? sharedCtx.state : 'none' };
        global.__EO_SOUND_LOCKED = this.lastDrop;
        if (this.armed) this.revive();   // 다음 제스처를 기다리지 않고 한 번 더 시도
      }

      // 🎧 사용자 녹화 MP3 — 디코딩된 버퍼로 재생 (없으면 지금 디코딩)
      if (isMp3) return this.playCustom(name, opts);

      // 1순위: Web Audio 직결 — MQTT 비동기 수신에도 iOS 자동재생 차단이 없다.
      // (외부 스피커 setSinkId 를 지정한 기기만 <audio> 풀을 쓴다)
      if (!this.outputId && this.playBuffer(name, opts)) return true;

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
        a.__eoPlayAt = Date.now();
        const p = a.play();
        if (p && p.catch) p.catch(() => { this.blocked = true; });
      } catch (e) {
        this.blocked = true;
      }
      return true;
    },

    /* ---------- 👻 소음 초과 — 비명 + 문 치는 소리 ---------- */

    // 비명(녹화 MP3 ghost_scream · 없으면 내장 scream)과 묵직한 문 타격(slam)을
    // 같은 순간에 겹쳐 터뜨린다. 여러 소리가 동시에 나도 서로 끊기지 않는다.
    noiseScare(opts) {
      opts = opts || {};
      const vol = opts.volume === undefined ? 1 : Math.max(0, Math.min(1, Number(opts.volume) || 0));
      const rec = this.customRec('ghost_scream');
      const at = Date.now();
      let scream = '';
      if (rec && rec.buffer) {
        if (this.play('ghost_scream', { volume: vol })) scream = 'ghost_scream';
      }
      if (!scream) {
        // 아직 MP3 를 못 받았거나 재생 실패 → 내장 비명으로 즉시 대신 울린다
        this.play('scream', { volume: vol });
        scream = 'scream';
        if (rec && !rec.buffer && !rec.failed) { try { this.fetchCustom('ghost_scream'); } catch (e) { /* 무시 */ } }
      }
      this.play('slam', { volume: vol });   // 문을 치는 묵직한 타격
      const out = { scream: scream, slam: 'slam', at: at, volume: vol };
      global.__EO_NOISE_SCARE_SOUND = out;
      return out;
    },

    stop() {
      // Web Audio 로 재생 중인 소리도 모두 정지
      this.srcNodes.forEach((s) => { try { s.stop(); } catch (e) { /* 무시 */ } });
      this.srcNodes = [];
      // 🔁 연속 재생 루프 · 하트 BGM · MP3 폴백까지 함께 멈춘다
      this.stopLoops();
      this.pool.forEach((a) => { try { a.pause(); a.currentTime = 0; } catch (e) { /* 무시 */ } });
      if (this.loopEl) { try { this.loopEl.pause(); this.loopEl.currentTime = 0; } catch (e) { /* 무시 */ } }
      if (this.mp3El) { try { this.mp3El.pause(); this.mp3El.currentTime = 0; } catch (e) { /* 무시 */ } }
      if (this.radioEl) { try { this.radioEl.pause(); } catch (e) { /* 무시 */ } }
      try { Tension.set(0); } catch (e) { /* 무시 */ }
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
      // ① 제스처 안에서 즉시: 요소 풀을 열고(arm) → 확인음 + 음성을 바로 시작한다.
      //    (arm 의 130ms 정리 타이머는 방금 시작한 소리를 건드리지 않도록 가드되어 있다)
      this.arm();
      this.play('chime', { volume: 0.95 });
      try { this.speak(msg, { rate: 0.95, pitch: 0.62, volume: 1 }); } catch (e) { /* 무시 */ }
      // ② Web Audio 로 한 번 더 또렷한 2톤 확인음 (제스처 없이도 재생됨)
      setTimeout(() => {
        this.play('chime2', { volume: 0.9 });
        refreshSpeakerPanels('✅ 연결 완료 · 원격 재생 대기 중');
      }, 620);
      // ③ 음성이 제스처에서 막혔다면 1.2초 뒤 한 번 더 시도
      setTimeout(() => {
        if (global.__EO_LAST_SPEECH !== msg) {
          try { this.speak(msg, { rate: 0.95, pitch: 0.62, volume: 1 }); } catch (e) { /* 무시 */ }
        }
      }, 1200);
      setTimeout(() => {
        if (this.blocked || !this.armed) {
          EO.toast('소리가 안 들리면 아이폰 설정 > 블루투스에서 스피커 연결을 확인해 주세요. (무음 모드에서도 재생되게 맞춰 두었어요)', { ms: 6500, tone: 'warn' });
        } else {
          EO.toast('테스트 소리를 보냈어요 · 안 들리면 설정 > 블루투스 · 출력 스피커를 확인해 주세요', { ms: 3800 });
        }
      }, 1500);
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
        const ko = koVoice();
        if (ko) u.voice = ko;
        global.__EO_LAST_SPEECH = String(text);
        speakSafe(u);
        return true;
      } catch (e) {
        return false;
      }
    },

    label(name) { return (CUSTOM_SFX[name] && CUSTOM_SFX[name].label) || LABELS[name] || name; },

    // 🎧 커스텀 MP3 목록 (관제실 버튼 · 검증용)
    customSfx: CUSTOM_SFX,

    /* ---------- 🗣️ 낮은 목소리 + 에코 (귓속말 · 쏘우 오프닝) ---------- */

    // 추가 취소 없이 음성 하나를 큐에 넣는다 (에코를 겹쳐 말하려면 cancel 하면 안 된다)
    utter(text, opts) {
      opts = opts || {};
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'ko-KR';
      u.rate = opts.rate === undefined ? 0.78 : opts.rate;
      u.pitch = opts.pitch === undefined ? 0.58 : opts.pitch;
      u.volume = opts.volume === undefined ? 1 : opts.volume;
      const ko = opts.male ? koVoiceLow() : koVoice();
      if (ko) u.voice = ko;
      speechSynthesis.speak(u);
      return u;
    },

    // 낮은 톤으로 말하고, 조금 뒤 마지막 단어를 더 낮고 작게 되풀이해 에코처럼 만든다.
    // opts: { pitch, rate, volume, echo, echoDelay }
    speakEcho(text, opts) {
      opts = opts || {};
      if (!text || !('speechSynthesis' in window)) return false;
      const pitch = opts.pitch === undefined ? 0.58 : opts.pitch;
      const rate = opts.rate === undefined ? 0.78 : opts.rate;
      const vol = opts.volume === undefined ? 1 : opts.volume;
      try {
        const u = new SpeechSynthesisUtterance(String(text));
        u.lang = 'ko-KR';
        u.rate = rate;
        u.pitch = pitch;
        u.volume = vol;
        const ko = opts.male ? koVoiceLow() : koVoice();
        if (ko) u.voice = ko;
        speakSafe(u);   // 말 중일 때만 취소 + 70ms 뒤 speak (iOS 에서 새 발화가 씹히지 않게)
        let echoAt = 0;
        if (opts.echo !== false) {
          const words = String(text).split(/\s+/).filter(Boolean);
          const tail = words.slice(-2).join(' ') || String(text);
          const delay = opts.echoDelay === undefined
            ? Math.max(650, Math.min(3600, 520 + String(text).length * 78))
            : opts.echoDelay;
          const echoVol = opts.echoVolume === undefined ? 0.42 : Math.max(0, Number(opts.echoVolume) || 0);
          echoAt = Date.now() + delay;
          setTimeout(() => {
            try { this.utter(tail, { pitch: Math.max(0.1, pitch - 0.12), rate: rate * 0.94, volume: vol * echoVol, male: !!opts.male }); }
            catch (e) { /* 무시 */ }
          }, delay);
        }
        global.__EO_LAST_SPEECH_ECHO = {
          text: String(text), pitch: pitch, rate: rate, volume: vol,
          echo: opts.echo !== false, echoAt: echoAt, at: Date.now()
        };
        return true;
      } catch (e) {
        return false;
      }
    },

    // 🌬 음산한 바람 소리 (로우패스 노이즈 + 느린 LFO) — 귓속말 배경
    //    바닥의 웅웅거림은 하이패스로 걷어내고, 볼륨은 말소리를 덮지 않을 만큼만 쓴다
    wind(ms, volume) {
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const dur = Math.max(0.4, (Number(ms) || 2600) / 1000);
      const len = Math.floor(ctx.sampleRate * dur);
      try {
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const t = i / ctx.sampleRate;
          const w = Math.random() * 2 - 1;
          last = (last + 0.035 * w) / 1.035;
          const e = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.6);
          d[i] = last * 3.4 * e * (0.55 + 0.45 * Math.sin(2 * Math.PI * 0.37 * t));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = 190;   // 먹먹한 저역 웅웅거림 제거
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 640;
        const g = ctx.createGain();
        g.gain.value = volume === undefined ? 0.5 : Math.max(0, Math.min(1, Number(volume) || 0));
        src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(ctx.destination);
        src.start();
        global.__EO_LAST_WIND = { ms: Math.round(dur * 1000), at: Date.now(), volume: g.gain.value };
        return true;
      } catch (e) { return false; }
    },

    // 🌬 ASMR 숨결 — 귀 바로 옆에서 숨을 내쉬는 느낌.
    //    중고음역(1.6~7kHz) 밴드패스 노이즈만 아주 작게 깔아 치찰음(ㅅ·ㅊ·ㅎ)을 살린다.
    whisperAir(ms, volume) {
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const dur = Math.max(0.4, (Number(ms) || 3400) / 1000);
      const len = Math.floor(ctx.sampleRate * dur);
      const vol = volume === undefined ? 0.07 : Math.max(0, Math.min(0.2, Number(volume) || 0));
      try {
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const t = i / ctx.sampleRate;
          const e = Math.min(1, t / 0.22) * Math.min(1, (dur - t) / 0.45);
          // 숨이 들락날락하는 아주 느린 결 (들숨·날숨)
          const breath = 0.55 + 0.45 * Math.sin(2 * Math.PI * 1.7 * t - 1.2);
          d[i] = (Math.random() * 2 - 1) * e * breath;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = 1600;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 0.85;
        const g = ctx.createGain();
        g.gain.value = vol;
        src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(ctx.destination);
        src.start();
        global.__EO_LAST_WHISPER_AIR = { ms: Math.round(dur * 1000), at: Date.now(), volume: vol };
        return true;
      } catch (e) { return false; }
    },

    // 🗣️ 참가자 이름 귓속말 — ASMR(The Whisperer) 스타일
    //   · 바람은 0.12 로 확 줄여 말소리를 덮지 않게 (0.15 이하)
    //   · pitch 0.92 · rate 0.85 — 모바일 스피커에서도 자음이 살아남는 또렷한 딕션
    //   · 중고음 숨결(whisperAir) + 짧은 공간감 에코로 귀 바로 옆에서 속삭이게
    whisperName(name, opts) {
      opts = opts || {};
      const who = String(name || '').trim();
      if (!who) return false;
      const text = opts.text || (who + '아… 거기 서 있지 마…');
      const windVol = opts.wind === false
        ? 0
        : (opts.windVolume === undefined ? 0.12 : Math.max(0, Math.min(0.15, Number(opts.windVolume) || 0)));
      const airVol = opts.air === false ? 0 : (opts.airVolume === undefined ? 0.07 : Math.max(0, Math.min(0.2, Number(opts.airVolume) || 0)));
      const ms = opts.windMs || 3400;
      if (windVol > 0) this.wind(ms, windVol);
      if (airVol > 0) this.whisperAir(ms, airVol);
      const pitch = opts.pitch === undefined ? 0.92 : opts.pitch;
      const rate = opts.rate === undefined ? 0.85 : opts.rate;
      const ok = this.speakEcho(text, {
        pitch: pitch,
        rate: rate,
        volume: 1,
        echo: opts.echo !== false,
        echoDelay: opts.echoDelay === undefined ? 900 : opts.echoDelay,
        echoVolume: opts.echoVolume === undefined ? 0.3 : opts.echoVolume
      });
      global.__EO_WHISPER_NAME = {
        name: who, text: text, at: Date.now(), pitch: pitch, rate: rate,
        echo: opts.echo !== false, wind: windVol > 0, windVolume: windVol,
        air: airVol > 0, airVolume: airVol, style: 'asmr'
      };
      const log = global.__EO_WHISPER_LOG = global.__EO_WHISPER_LOG || [];
      log.push({ name: who, text: text, pitch: pitch, rate: rate, at: Date.now() });
      if (log.length > 20) log.splice(0, log.length - 20);
      return ok;
    },

    /* ---------- ⑨ 고주파 이명 → 갑작스러운 정적 ---------- */

    // 12kHz 오실레이터를 아주 작은 볼륨(0.001)에서 opts.seconds(기본 10초) 동안 서서히 키우다가
    // 칼같이 0으로 끊고, 그 순간 배경음(루프·하트 BGM)도 함께 뮤트한다.
    tinnitusDrop(opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const sec = Math.max(0.6, Number(opts.seconds) || 10);
      const f = Number(opts.freq) || 12000;
      const peak = opts.peak === undefined ? 0.06 : Number(opts.peak);
      const t0 = ctx.currentTime;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, peak), t0 + sec);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + sec + 0.02);
        const at = Date.now();
        global.__EO_TINNITUS = {
          active: true, phase: 'rising', freq: f, from: 0.001, to: Math.max(0.002, peak),
          seconds: sec, at: at
        };
        this.tinnitusTimer = setTimeout(() => {
          // 칼같이 정적 — 오실레이터는 이미 멈췄고 배경음도 여기서 끊는다
          try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(0, ctx.currentTime); } catch (e) { /* 무시 */ }
          try { this.stopLoops(); } catch (e) { /* 무시 */ }
          try { Tension.set(0); } catch (e) { /* 무시 */ }
          global.__EO_TINNITUS = {
            active: false, phase: 'silence', freq: f, from: 0.001, to: Math.max(0.002, peak),
            seconds: sec, at: at, cutAt: Date.now(), silence: true
          };
        }, Math.round(sec * 1000));
        return true;
      } catch (e) { return false; }
    },

    /* ---------- ⑫ 시계 초침 박자 비틀기 ---------- */

    // 똑… 딱… 규칙적인 4초 뒤 점점 박자가 어긋나며 빨라지고, 마지막에 뚝 멈춘다.
    clockWarp(opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const t0 = ctx.currentTime + 0.05;
      const tickAt = (at, accent) => {
        try {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(accent ? 1950 : 1620, at);
          o.frequency.exponentialRampToValueAtTime(accent ? 880 : 760, at + 0.035);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.14, at + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
          o.connect(g); g.connect(ctx.destination);
          o.start(at); o.stop(at + 0.11);
          // 딱 — 바늘 기계음(짧은 노이즈 클릭)
          const len = Math.floor(ctx.sampleRate * 0.02);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25)) * 0.4;
          const src = ctx.createBufferSource(); src.buffer = buf;
          const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
          src.connect(hp); hp.connect(ctx.destination);
          src.start(at);
        } catch (e) { /* 무시 */ }
      };
      // 0,1,2,3초 규칙 → 4초부터 간격 0.5·0.42·0.34·0.26·0.2·0.15·0.11초로 빨라진다
      const times = [0, 1, 2, 3];
      let at = 3.55;
      [0.5, 0.42, 0.34, 0.26, 0.2, 0.15, 0.11].forEach((gap, i) => {
        at += gap * (1 + (i % 2 === 0 ? 0.12 : -0.12));   // 박자가 살짝 어긋난다
        times.push(at);
      });
      times.forEach((t, i) => tickAt(t0 + t, i === times.length - 1));
      const endSec = times[times.length - 1] + 0.12;
      const atMs = Date.now();
      global.__EO_CLOCK_WARP = { active: true, ticks: times.length, jitter: true, seconds: Math.round(endSec * 100) / 100, at: atMs };
      clearTimeout(this.clockTimer);
      this.clockTimer = setTimeout(() => {
        global.__EO_CLOCK_WARP = { active: false, ticks: times.length, jitter: true, stopped: true, seconds: Math.round(endSec * 100) / 100, at: atMs, endedAt: Date.now() };
      }, Math.round(endSec * 1000));
      return true;
    },

    /* ---------- ⑬ 좌우로 스쳐 지나가는 숨소리 ---------- */

    // 거친 숨소리('하아… 하아…')를 opts.ms(기본 2000ms) 동안 왼쪽에서 오른쪽으로 이동시킨다.
    // pan 값이 고정되어 있으면 그 위치에서 숨만 쉰다 (CAM 1 = -1, CAM 2 = +1).
    breathPan(pan, opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const ms = Math.max(600, Number(opts.ms) || 2000);
      const sec = ms / 1000;
      const len = Math.floor(ctx.sampleRate * sec);
      const fixed = (pan === null || pan === undefined) ? null : Math.max(-1, Math.min(1, Number(pan)));
      try {
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0, band = 0, low = 0;
        for (let i = 0; i < len; i++) {
          const t = i / ctx.sampleRate;
          const w = Math.random() * 2 - 1;
          // 두 번의 숨 (들이쉬기-내쉬기)
          const ph = (t / sec) * 2 * Math.PI * 2;
          const breath = Math.max(0, Math.sin(ph)) ** 1.6;
          // 거친 숨결 — 700Hz 대역 공명 + 저역 바람
          last = (last + 0.06 * w) / 1.06;
          const bp = 2 * Math.sin(Math.PI * 780 / ctx.sampleRate);
          const hp = w - low - 0.35 * band; band += bp * hp; low += bp * band;
          d[i] = (band * 0.85 + last * 1.6) * breath * Math.min(1, (sec - t) / 0.18);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = 0.9;
        const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (panner) {
          if (fixed === null) {
            panner.pan.setValueAtTime(-1, ctx.currentTime);
            panner.pan.linearRampToValueAtTime(1, ctx.currentTime + sec);
          } else {
            panner.pan.setValueAtTime(fixed, ctx.currentTime);
          }
          src.connect(g); g.connect(panner); panner.connect(ctx.destination);
        } else {
          src.connect(g); g.connect(ctx.destination);
        }
        src.start();
        global.__EO_BREATH_PAN = {
          at: Date.now(), ms: ms, fixed: fixed,
          sweep: fixed === null, from: fixed === null ? -1 : fixed, to: fixed === null ? 1 : fixed,
          stereo: !!panner
        };
        return true;
      } catch (e) { return false; }
    },

    /* ---------- ⑦ 도청 에코 — 녹음한 목소리를 변조해 속삭이듯 재생 ---------- */

    // base64(또는 data URL) 오디오를 피치·로우패스·에코로 변조해 재생한다.
    playWiretap(base64, mime, opts) {
      opts = opts || {};
      const ctx = audioCtx();
      if (!ctx || !base64) return false;
      resumeCtx(ctx);
      const type = pureMime(mime);
      const url = cleanDataUrl(base64, type);
      const b64 = String(url).split(',').pop() || '';
      let bytes;
      try {
        const bin = atob(b64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } catch (e) { return false; }
      const rate = opts.rate === undefined ? 0.84 : Number(opts.rate);
      const finish = (buf) => {
        try {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass'; lp.frequency.value = opts.lowpass || 1400; lp.Q.value = 0.8;
          const delay = ctx.createDelay(1.0);
          delay.delayTime.value = 0.19;
          const fb = ctx.createGain(); fb.gain.value = 0.42;
          const wet = ctx.createGain(); wet.gain.value = 0.55;
          const dry = ctx.createGain(); dry.gain.value = 0.85;
          src.connect(lp);
          lp.connect(dry); dry.connect(ctx.destination);
          lp.connect(delay); delay.connect(fb); fb.connect(delay);
          delay.connect(wet); wet.connect(ctx.destination);
          src.start();
          global.__EO_WIRETAP_PLAY = {
            at: Date.now(), rate: rate, lowpass: opts.lowpass || 1400,
            echo: true, echoDelay: 0.19, duration: Math.round((buf.duration / rate) * 1000)
          };
          return true;
        } catch (e) { return false; }
      };
      try {
        const p = ctx.decodeAudioData(bytes.buffer.slice(0), (buf) => finish(buf), () => { /* 디코딩 실패 */ });
        if (p && typeof p.then === 'function') p.then(finish, () => { /* 무시 */ });
      } catch (e) { return false; }
      return true;
    },

    // 👣 묵직한 발소리 3걸음 (Web Audio)
    footstep(volume) {
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const v = volume === undefined ? 0.8 : Math.max(0, Math.min(1, Number(volume) || 0));
      [0, 0.55, 1.1].forEach((start, i) => {
        const at = ctx.currentTime + start;
        try {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(110, at);
          o.frequency.exponentialRampToValueAtTime(38, at + 0.18);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * (0.9 - i * 0.12)), at + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(at);
          o.stop(at + 0.34);
        } catch (e) { /* 무시 */ }
      });
      global.__EO_LAST_FOOTSTEP = { at: Date.now(), volume: v };
      return true;
    },

    // 🔔 알림 비프 (관제실 예비 패닉 · 허락 요청)
    beepTone(freq, type, ms) {
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      const f = Number(freq) || 660;
      const dur = Math.max(40, Number(ms) || 180) / 1000;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(f, ctx.currentTime);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(ctx.currentTime);
        o.stop(ctx.currentTime + dur + 0.02);
      } catch (e) { return false; }
      global.__EO_LAST_BEEP = { freq: f, type: type || 'triangle', ms: Number(ms) || 180, at: Date.now() };
      return true;
    },

    // 스태프 무전 음성 재생 (base64 / data URL / blob)
    // iOS Safari 호환: codecs= 제거 + base64 → Blob ObjectURL
    playRadio(src, mime) {
      if (!src) return false;
      this.build();
      const raw = String(src);
      let type = pureMime(mime);
      let url = '';
      if (raw.indexOf('data:') === 0) {
        const comma = raw.indexOf(',');
        const head = comma > 5 ? raw.slice(5, comma) : '';
        const isB64 = /;base64/i.test(head);
        const hm = /^[a-z]+\/[a-z0-9.+-]+/i.exec(head);
        if (hm) type = pureMime(hm[0]);
        const body = comma >= 0 ? raw.slice(comma + 1) : '';
        if (isB64 && body) url = base64ToBlobUrl(body, type);
        else url = raw;
      } else if (/^(blob:|https?:)/i.test(raw)) {
        url = raw;
      } else {
        url = base64ToBlobUrl(raw, type);
      }
      if (!url) url = cleanDataUrl(raw, type);
      global.__EO_LAST_RADIO_PLAY = { mime: type, len: raw.length, blob: url.indexOf('blob:') === 0 };
      try {
        if (!this.radioEl) {
          this.radioEl = new Audio();
          this.radioEl.preload = 'auto';
          this.radioEl.setAttribute('playsinline', '');
        }
        try { this.radioEl.pause(); } catch (e) { /* 무시 */ }
        // 직전 ObjectURL 정리
        if (this.radioUrl) {
          try { URL.revokeObjectURL(this.radioUrl); } catch (e) { /* 무시 */ }
          this.radioUrl = '';
        }
        this.radioEl.src = url;
        if (url.indexOf('blob:') === 0) this.radioUrl = url;
        this.radioEl.volume = this.volume;
        const p = this.radioEl.play();
        if (p && p.catch) {
          p.catch(() => {
            this.blocked = true;
            global.__EO_RADIO_BLOCKED = (global.__EO_RADIO_BLOCKED || 0) + 1;
            if (global.EO && typeof global.EO.toast === 'function') {
              global.EO.toast('🔊 무전 재생을 누르거나 위 소리 켜기를 탭하세요', { tone: 'warn', ms: 4200 });
            }
          });
        }
        return true;
      } catch (e) {
        this.blocked = true;
        return false;
      }
    }
  };

  /* ================= 💓 공포 텐션 (0~100%) ================= */

  const Tension = {
    ctx: null,
    drone: null,
    droneGain: null,
    timer: 0,
    level: 0,
    bpm: 0,
    beats: 0,

    init() {
      const ctx = audioCtx();
      if (!ctx) return false;
      this.ctx = ctx;
      resumeCtx(ctx);
      if (!this.drone) this.buildDrone();
      return true;
    },

    // 브라운 노이즈 저주파 드론 (180Hz lowpass)
    buildDrone() {
      const ctx = this.ctx || audioCtx();
      if (!ctx) return false;
      this.ctx = ctx;
      try {
        const len = Math.floor(ctx.sampleRate * 2);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.2;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 180;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(lp);
        lp.connect(g);
        g.connect(ctx.destination);
        src.start();
        this.drone = src;
        this.droneGain = g;
        return true;
      } catch (e) { return false; }
    },

    // level: 0~100 → 드론 볼륨 + 45~155 BPM 두근거림
    set(level) {
      const v = Math.max(0, Math.min(100, Number(level) || 0));
      this.level = v;
      global.__EO_TENSION = v;
      if (v <= 0) {
        this.stopBeat();
        this.bpm = 0;
        if (this.droneGain) { try { this.droneGain.gain.value = 0; } catch (e) { /* 무시 */ } }
        return 0;
      }
      if (!this.ctx) this.init();
      const ctx = this.ctx || audioCtx();
      if (!ctx) return 0;
      resumeCtx(ctx);
      if (!this.drone) this.buildDrone();
      if (this.droneGain) { try { this.droneGain.gain.value = 0.02 + (v / 100) * 0.1; } catch (e) { /* 무시 */ } }
      this.bpm = Math.round(45 + (v / 100) * 110);
      global.__EO_TENSION_BPM = this.bpm;
      this.startBeat();
      return this.bpm;
    },

    thump(at, f0, f1, amp) {
      const ctx = this.ctx;
      if (!ctx) return;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f0, at);
        o.frequency.exponentialRampToValueAtTime(f1, at + 0.16);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(at);
        o.stop(at + 0.26);
      } catch (e) { /* 무시 */ }
    },

    beat() {
      const ctx = this.ctx;
      if (!ctx) return;
      const t0 = ctx.currentTime + 0.01;
      const amp = 0.04 + (this.level / 100) * 0.16;
      this.thump(t0, 65, 32, amp);
      this.thump(t0 + 0.24, 55, 28, amp * 0.8);
      this.beats++;
      global.__EO_TENSION_BEATS = this.beats;
    },

    startBeat() {
      if (this.timer) return;
      const loop = () => {
        this.beat();
        const iv = 60000 / Math.max(45, this.bpm || 60);
        this.timer = setTimeout(loop, iv);
      };
      this.timer = setTimeout(loop, 20);
    },

    stopBeat() {
      if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
    }
  };

  /* ================= 🤫 소음 감지기 ================= */

  const Noise = {
    ctx: null,
    analyser: null,
    data: null,
    stream: null,
    raf: 0,
    enabled: false,
    threshold: 40,
    level: 0,
    lastAlert: 0,
    cooldown: 6000,
    onAlert: null,
    onLevel: null,
    alerts: 0,

    supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },

    async start(threshold) {
      if (threshold !== undefined) this.threshold = Math.max(15, Math.min(90, Number(threshold) || 40));
      if (this.enabled) return true;
      if (!this.supported()) return false;
      const ctx = audioCtx();
      if (!ctx) return false;
      this.ctx = ctx;
      resumeCtx(ctx);
      recordSession();   // 🎙 마이크를 열기 직전에 input 가능한 세션으로 올린다
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const src = ctx.createMediaStreamSource(this.stream);
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        src.connect(an);
        this.analyser = an;
        this.data = new Uint8Array(an.fftSize);
        this.enabled = true;
        // 시작 직후 마이크 워밍업 잡음으로 바로 터지지 않게 1.5초 유예
        this.lastAlert = Date.now() - this.cooldown + 1500;
        global.__EO_NOISE_ON = true;
        this.loop();
        return true;
      } catch (e) {
        global.__EO_NOISE = 'fail';
        micError('noise', e);
        if (!sessionBusy()) playbackSession();
        return false;
      }
    },

    stop() {
      this.enabled = false;
      global.__EO_NOISE_ON = false;
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      if (this.stream) {
        try { this.stream.getTracks().forEach((t) => t.stop()); } catch (e) { /* 무시 */ }
        this.stream = null;
      }
      this.analyser = null;
      this.level = 0;
      if (!sessionBusy()) playbackSession();   // 마이크를 놓았으니 재생 세션으로 복구
    },

    read() {
      if (!this.analyser || !this.data) return 0;
      this.analyser.getByteTimeDomainData(this.data);
      let sum = 0;
      for (let i = 0; i < this.data.length; i++) {
        const x = (this.data[i] - 128) / 128;
        sum += x * x;
      }
      const rms = Math.sqrt(sum / this.data.length);
      return Math.max(0, Math.min(100, Math.round(rms * 320)));
    },

    loop() {
      if (!this.enabled) return;
      const lv = this.read();
      this.level = lv;
      global.__EO_NOISE = lv;
      if (typeof this.onLevel === 'function') { try { this.onLevel(lv); } catch (e) { /* 무시 */ } }
      if (lv >= this.threshold && Date.now() - this.lastAlert > this.cooldown) {
        this.lastAlert = Date.now();
        this.alert(lv);
      }
      this.raf = requestAnimationFrame(() => this.loop());
    },

    // "쉬이이잇..." 속삭임 (bandpass 3200Hz · Q 3.5 · 1.4초)
    whisper() {
      const ctx = audioCtx();
      if (!ctx) return false;
      resumeCtx(ctx);
      try {
        const len = Math.floor(ctx.sampleRate * 1.4);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const t = i / ctx.sampleRate;
          const env = Math.min(1, t / 0.12) * Math.min(1, (1.4 - t) / 0.5);
          d[i] = (Math.random() * 2 - 1) * env * (0.5 + 0.5 * Math.sin(2 * Math.PI * 7 * t));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3200;
        bp.Q.value = 3.5;
        const g = ctx.createGain();
        g.gain.value = 1.1;
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start();
        global.__EO_NOISE_WHISPER = Date.now();
        return true;
      } catch (e) { return false; }
    },

    alert(volume) {
      this.alerts++;
      global.__EO_NOISE_ALERTS = this.alerts;
      this.whisper();
      if (typeof this.onAlert === 'function') {
        try { this.onAlert(volume); } catch (e) { /* 무시 */ }
      }
      return true;
    },

    // 테스트·현장 점검용 강제 트리거
    simulate(volume) { return this.alert(volume === undefined ? this.threshold + 12 : volume); }
  };

  /* ================= 화면 연출 ================= */

  function clearFx(layer, cls) {
    if (!layer) return;
    layer.querySelectorAll(cls || '.fx').forEach((n) => n.remove());
  }

  // 안드로이드 크롬 후면 손전등 (미지원 기기는 조용히 무시)
  function setTorch(stream, on) {
    if (!stream || !stream.getVideoTracks) return;
    stream.getVideoTracks().forEach((t) => {
      try {
        if (!t.getCapabilities) return;
        const cap = t.getCapabilities();
        if (!cap || !cap.torch) return;
        const p = t.applyConstraints({ advanced: [{ torch: !!on }] });
        if (p && p.catch) p.catch(() => { /* 무시 */ });
      } catch (e) { /* 무시 */ }
    });
  }

  /* ================= 📺 글리치 — 디지털·CRT 노이즈 → 전원 꺼짐(암전) =================
     캔버스에 매 프레임 매크로블록 리본·테어링·색수차·숫자 파편·스캔라인을 그려
     진짜 깨진 영상처럼 격렬하게 흔든 뒤, CRT가 가로선으로 찌그러지며 꺼지고
     완전한 검은 화면으로 퍽 하고 넘어간다. (탭하면 즉시 종료)
     타임라인: 0~1.35초 노이즈 → 1.09~1.35초 CRT 수축 → 1.35초 암전 → +1.2초 유지 → 페이드 복귀 */

  const GLITCH_MS = 1350;          // 노이즈 구간 전체
  const GLITCH_COLLAPSE_MS = 260;  // 끝나기 직전 CRT 수축
  const GLITCH_HOLD_MS = 1200;     // 완전한 검은 화면 유지
  const GLITCH_FADE_MS = 200;      // 복귀 페이드

  const GLITCH_PAL = ['#39ff14', '#00f0ff', '#ff00d4', '#ffffff', '#ff2d46', '#7a5cff', '#c8ff00', '#00ff9d', '#ffd400'];
  const GLITCH_ACCENT = ['#ff00d4', '#7a5cff', '#00f0ff', '#ff2d46', '#ffffff', '#c8ff00'];
  const GLITCH_GLYPHS = '01%&#@$*+=<>/|_-'.split('');

  const Glitch = {
    node: null,
    cv: null,
    ctx: null,
    crt: null,
    black: null,
    W: 0,
    H: 0,
    dpr: 1,
    raf: 0,
    timers: [],
    running: false,
    phase: 'idle',
    t0: 0,
    last: 0,
    frames: 0,
    density: 1,
    scanPat: null,
    vig: null,
    vigW: 0,
    vigH: 0,

    start() {
      this.stop();
      const node = document.createElement('div');
      node.className = 'fx fx-glitch';
      node.setAttribute('aria-hidden', 'true');
      const cv = document.createElement('canvas');
      cv.className = 'fx-glitch-canvas';
      const black = document.createElement('div');
      black.className = 'fx-glitch-black';
      const crt = document.createElement('div');
      crt.className = 'fx-glitch-crt';
      node.appendChild(cv);
      node.appendChild(black);   // 끊김 없는 검은 화면
      node.appendChild(crt);     // 수축하는 CRT 빔(검은 화면 위)
      document.body.appendChild(node);
      fillViewport(node, 'fixed', 48);   // 구형 TV 에서도 화면을 꽉 덮는다

      this.node = node;
      this.cv = cv;
      this.ctx = cv.getContext('2d');
      this.crt = crt;
      this.black = black;
      this.running = true;
      this.phase = 'noise';
      this.frames = 0;
      this.density = 1;
      this.t0 = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      this.last = 0;
      this.scanPat = null;
      this.vig = null;
      this.timers = [];
      this.resize();

      document.body.classList.add('glitching');
      global.__EO_LAST_FX = 'glitch';
      global.__EO_GLITCH = {
        active: true, phase: 'noise', frames: 0, canvas: true,
        startedAt: Date.now(), w: cv.width, h: cv.height
      };

      const dismiss = () => { if (this.running) this.stop(); };
      node.addEventListener('pointerdown', dismiss);
      node.addEventListener('touchstart', dismiss, { passive: true });
      node.addEventListener('click', dismiss);

      this.raf = requestAnimationFrame((ts) => this.frame(ts));
      this.after(GLITCH_MS - GLITCH_COLLAPSE_MS, () => this.collapse());
      this.after(GLITCH_MS, () => this.powerOff());
      this.after(GLITCH_MS + GLITCH_HOLD_MS, () => this.fadeOut());
      this.after(GLITCH_MS + GLITCH_HOLD_MS + GLITCH_FADE_MS + 40, () => this.stop());
      return true;
    },

    after(ms, fn) {
      const id = setTimeout(() => {
        if (!this.running) return;
        try { fn(); } catch (e) { /* 무시 */ }
      }, ms);
      this.timers.push(id);
      return id;
    },

    // 화면 크기 = 뷰포트 + 흔들림 여유(±48px), 픽셀은 기기 해상도에 맞춘다
    resize() {
      if (!this.node || !this.cv) return;
      const W = Math.max(320, this.node.clientWidth || ((global.innerWidth || 360) + 96));
      const H = Math.max(240, this.node.clientHeight || ((global.innerHeight || 640) + 96));
      const dpr = Math.min(2, Math.max(1, global.devicePixelRatio || 1));
      this.W = W;
      this.H = H;
      this.dpr = dpr;
      this.cv.width = Math.round(W * dpr);
      this.cv.height = Math.round(H * dpr);
      this.scanPat = null;
      this.vig = null;
    },

    frame(ts) {
      if (!this.running) return;
      if (!this.node || !this.node.isConnected) { this.stop(); return; }
      const dt = this.last ? ts - this.last : 16.7;
      this.last = ts;
      // 프레임이 밀리면 밀도만 낮춰 끊김 없이 1.35초를 채운다
      if (dt > 34) this.density = Math.max(0.5, this.density - 0.05);
      else if (dt < 20) this.density = Math.min(1.15, this.density + 0.02);
      const el = ts - this.t0;
      if (el > GLITCH_MS + 260) { this.raf = 0; return; }
      this.frames++;
      this.render(el);
      if (global.__EO_GLITCH && (this.frames % 5 === 0 || this.frames === 1)) {
        global.__EO_GLITCH.frames = this.frames;
        global.__EO_GLITCH.density = Math.round(this.density * 100) / 100;
      }
      this.raf = requestAnimationFrame((t2) => this.frame(t2));
    },

    render(el) {
      const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr;
      if (!ctx) return;
      const t = el / 1000;
      const ramp = Math.min(1, el / 320);
      const inten = 0.68 + 0.32 * ramp;
      const D = this.density;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#03140c';   // 살아있는 화면의 어두운 그린 헤이즈
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;

      this.ribbons(ctx, W, H, inten, D);
      this.blocks(ctx, W, H, inten, D);
      this.chroma(ctx, W, H, D);
      this.tears(ctx, W, H, D);
      this.scanlines(ctx, W, H, t);
      this.glyphs(ctx, W, H, D);
      this.streaks(ctx, W, H, inten);

      // 싱크가 나간 듯한 순간 화이트 플래시 (짧고 드물게)
      if (Math.random() < 0.03) {
        ctx.globalAlpha = 0.16 + Math.random() * 0.24;
        ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#c9fff2';
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      this.vignette(ctx, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },

    // ① 데이터 리본 — 가로로 흐르는 깨진 매크로블록 띠 (레퍼런스 IMG_9538 느낌)
    ribbons(ctx, W, H, inten, D) {
      const n = 4 + Math.round(Math.random() * (7 + 7 * D));
      for (let i = 0; i < n; i++) {
        const y0 = Math.random() * H;
        const hMax = 4 + Math.random() * Math.min(H * 0.09, 78) * inten;
        const base = GLITCH_PAL[(Math.random() * 3) | 0];   // 그린·시안·마젠타 중심
        let x = -30 + Math.random() * 60;
        while (x < W + 20) {
          const bw = 2 + Math.random() * 8;
          const hh = hMax * (0.4 + Math.random() * 0.95);
          const yy = y0 + (Math.random() - 0.5) * hMax * 0.5;
          const r = Math.random();
          ctx.fillStyle = r < 0.62 ? base
            : (r < 0.86 ? GLITCH_ACCENT[(Math.random() * GLITCH_ACCENT.length) | 0]
              : (r < 0.94 ? '#ffffff' : '#000000'));
          ctx.globalAlpha = 0.35 + Math.random() * 0.6;
          ctx.fillRect(x, yy, bw, hh);
          x += bw * (0.75 + Math.random() * 1.1);
        }
        // 띠 한가운데를 지나가는 밝은 주사 흔적
        if (Math.random() < 0.55) {
          ctx.globalAlpha = 0.45 + Math.random() * 0.45;
          ctx.fillStyle = base;
          ctx.fillRect(0, y0 + hMax * 0.5, W, 1 + Math.random() * 1.6);
        }
      }
      ctx.globalAlpha = 1;
    },

    // ② 큰 매크로블록 · 깨진 픽셀 덩어리
    blocks(ctx, W, H, inten, D) {
      const n = 3 + Math.round(Math.random() * (5 + 8 * D));
      for (let i = 0; i < n; i++) {
        const bw = 8 + Math.random() * Math.min(160, W * 0.28);
        const bh = 3 + Math.random() * Math.min(54, H * 0.12);
        const x = Math.random() * W - bw * 0.5;
        const y = Math.random() * H - bh * 0.5;
        ctx.fillStyle = GLITCH_PAL[(Math.random() * GLITCH_PAL.length) | 0];
        ctx.globalAlpha = 0.4 + Math.random() * 0.55 * inten;
        ctx.fillRect(x, y, bw, bh);
        if (Math.random() < 0.35) {
          ctx.globalAlpha = 0.75;
          ctx.strokeStyle = 'rgba(255,255,255,.85)';
          ctx.lineWidth = Math.max(1, Math.random() * 2);
          ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
        }
      }
      ctx.globalAlpha = 1;
    },

    // ③ RGB 색수차 — 같은 띠를 좌우로 밀어 겹치고 적/청 테두리를 남긴다
    chroma(ctx, W, H, D) {
      const cv = this.cv, dpr = this.dpr;
      const n = 2 + Math.round(Math.random() * (2 + 4 * D));
      for (let i = 0; i < n; i++) {
        const y = Math.random() * H * 0.94;
        const h = 4 + Math.random() * Math.min(90, H * 0.14);
        const dx = 3 + Math.random() * 18;
        const sy = Math.max(0, Math.min(cv.height - 1, Math.round(y * dpr)));
        const sh = Math.max(1, Math.min(cv.height - sy, Math.round(h * dpr)));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45;
        try {
          ctx.drawImage(cv, 0, sy, cv.width, sh, Math.round(dx * dpr), sy, cv.width, sh);
          ctx.globalAlpha = 0.3;
          ctx.drawImage(cv, 0, sy, cv.width, sh, Math.round(-dx * dpr), sy, cv.width, sh);
        } catch (e) { /* 자기 복사 미지원 브라우저는 건너뛴다 */ }
        ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ff0040';
        ctx.fillRect(0, y, W, Math.max(1, h * 0.12));
        ctx.fillStyle = '#00e6ff';
        ctx.fillRect(0, y + h * 0.88, W, Math.max(1, h * 0.12));
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    },

    // ④ 수평 테어링 — 화면 일부를 좌우로 어긋나게 밀어 찢는다
    tears(ctx, W, H, D) {
      const cv = this.cv, dpr = this.dpr;
      const n = 2 + Math.round(Math.random() * (3 + 4 * D));
      for (let i = 0; i < n; i++) {
        const y = Math.random() * H * 0.96;
        const h = 3 + Math.random() * Math.min(70, H * 0.1);
        const dx = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * W * 0.08);
        const sy = Math.max(0, Math.min(cv.height - 1, Math.round(y * dpr)));
        const sh = Math.max(1, Math.min(cv.height - sy, Math.round(h * dpr)));
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 0.9;
        try { ctx.drawImage(cv, 0, sy, cv.width, sh, Math.round(dx * dpr), sy, cv.width, sh); } catch (e) { /* 무시 */ }
        ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.7)' : 'rgba(120,255,180,.6)';
        ctx.fillRect(0, y, W, 1);
        ctx.globalAlpha = 1;
      }
    },

    // ⑤ 스캔라인 + 화면을 굴러 내려가는 밝은 주사선
    scanlines(ctx, W, H, t) {
      if (!this.scanPat) {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 4;
        const g = c.getContext('2d');
        if (g) {
          g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 1, 1);
          g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 1, 1, 1);
          g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 2, 1, 2);
          this.scanPat = ctx.createPattern(c, 'repeat');
        }
      }
      if (this.scanPat) {
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = this.scanPat;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      const y = ((t * 1100) % (H + 80)) - 40;
      const grd = ctx.createLinearGradient(0, y - 26, 0, y + 26);
      grd.addColorStop(0, 'rgba(90,255,170,0)');
      grd.addColorStop(0.5, 'rgba(150,255,200,.18)');
      grd.addColorStop(1, 'rgba(90,255,170,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, y - 26, W, 52);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = 'rgba(200,255,225,.55)';
      ctx.fillRect(0, y, W, 1.4);
      ctx.globalAlpha = 1;
    },

    // ⑥ 숫자·기호 파편 (레퍼런스 IMG_9537 느낌) + 데이터 라인
    glyphs(ctx, W, H, D) {
      const size = Math.max(7, Math.round(Math.min(12, H * 0.014)));
      ctx.font = size + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textBaseline = 'top';
      const n = Math.round((40 + Math.random() * 70) * D);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = GLITCH_PAL[(Math.random() * GLITCH_PAL.length) | 0];
        ctx.globalAlpha = 0.25 + Math.random() * 0.7;
        ctx.fillText(GLITCH_GLYPHS[(Math.random() * GLITCH_GLYPHS.length) | 0], Math.random() * W, Math.random() * H);
      }
      // 같은 높이에 몰린 깨진 데이터 라인
      const rows = 3 + Math.round(Math.random() * 5);
      for (let r = 0; r < rows; r++) {
        const len = 6 + Math.round(Math.random() * 20);
        let s = '';
        for (let k = 0; k < len; k++) s += GLITCH_GLYPHS[(Math.random() * GLITCH_GLYPHS.length) | 0];
        ctx.fillStyle = GLITCH_PAL[(Math.random() * GLITCH_PAL.length) | 0];
        ctx.globalAlpha = 0.3 + Math.random() * 0.55;
        ctx.fillText(s, Math.random() * W * 0.85, Math.random() * H);
      }
      ctx.globalAlpha = 1;
      ctx.textBaseline = 'alphabetic';
    },

    // ⑦ 밝은 수평 스트릭
    streaks(ctx, W, H, inten) {
      const n = Math.round(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const y = Math.random() * H;
        const x0 = Math.random() * W * 0.5;
        ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : GLITCH_PAL[(Math.random() * 3) | 0];
        ctx.globalAlpha = 0.3 + Math.random() * 0.55 * inten;
        ctx.fillRect(x0, y, W * (0.25 + Math.random() * 0.75), Math.random() < 0.4 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
    },

    vignette(ctx, W, H) {
      if (!this.vig || this.vigW !== W || this.vigH !== H) {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.82)');
        this.vig = g;
        this.vigW = W;
        this.vigH = H;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = this.vig;
      ctx.fillRect(0, 0, W, H);
    },

    // 마지막 프레임을 CSS 가 세로로 찌그러뜨리기 시작한다
    collapse() {
      this.phase = 'collapse';
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      if (this.node) this.node.classList.add('crt');
      if (global.__EO_GLITCH) global.__EO_GLITCH.phase = 'collapse';
    },

    // 퍽 — CRT 빔이 점으로 줄고 화면이 완전히 꺼진다
    powerOff() {
      this.phase = 'off';
      if (this.node) this.node.classList.add('off');
      document.body.classList.remove('glitching');
      if (global.__EO_GLITCH) { global.__EO_GLITCH.phase = 'off'; global.__EO_GLITCH.blackAt = Date.now(); }
    },

    fadeOut() {
      this.phase = 'fade';
      if (this.node) this.node.classList.add('out');
      if (global.__EO_GLITCH) global.__EO_GLITCH.phase = 'fade';
    },

    stop() {
      const had = this.running;
      this.running = false;
      this.phase = 'idle';
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      for (let i = 0; i < this.timers.length; i++) clearTimeout(this.timers[i]);
      this.timers = [];
      document.body.classList.remove('glitching');
      const n = this.node;
      this.node = null;
      this.cv = null;
      this.ctx = null;
      this.crt = null;
      this.black = null;
      if (n) {
        try { n.remove(); } catch (e) { if (n.parentNode) n.parentNode.removeChild(n); }
      }
      if (global.__EO_GLITCH) {
        global.__EO_GLITCH.active = false;
        global.__EO_GLITCH.phase = 'idle';
        global.__EO_GLITCH.endedAt = Date.now();
      }
      return had;
    }
  };

  /* ================= 📐 풀스크린 고정 — 구형 학교 TV(AHA 전자칠판) 대응 =================
     오래된 안드로이드 TV 브라우저(Chromium < 87)는 CSS `inset: 0` 을 통째로 무시하고,
     부모 높이가 애매하면 `height: 100%` 를 auto 로 풀어 버린다. 그 결과 귀신 화면이
     화면 위쪽 띠로만 잘리고 아래가 검게 남았다(2026-12-15 제보).
     그래서 풀스크린 연출은 만들 때마다 top/left/right/bottom 0 과 픽셀 크기를
     인라인으로 못 박고, 화면 크기가 바뀌면(전체화면 진입·해상도 변경) 다시 맞춘다. */

  const _fillNodes = [];      // [{ n, pos, pad }] — 살아 있는 동안 계속 화면에 맞춘다

  function viewportSize() {
    const d = document.documentElement || {};
    return {
      w: Math.max(1, Math.round(global.innerWidth || d.clientWidth || 1)),
      h: Math.max(1, Math.round(global.innerHeight || d.clientHeight || 1))
    };
  }

  function fillViewport(n, pos, pad) {
    if (!n || !n.style) return n;
    const p = pad ? Math.abs(Number(pad) || 0) : 0;
    const v = viewportSize();
    const s = n.style;
    s.position = pos || 'fixed';
    s.top = (-p) + 'px';
    s.left = (-p) + 'px';
    s.right = (-p) + 'px';
    s.bottom = (-p) + 'px';
    s.width = (v.w + p * 2) + 'px';
    s.height = (v.h + p * 2) + 'px';
    s.minWidth = '0';
    s.minHeight = '0';
    s.maxWidth = 'none';
    s.maxHeight = 'none';
    s.margin = '0';
    let rec = null;
    for (let i = 0; i < _fillNodes.length; i++) { if (_fillNodes[i].n === n) { rec = _fillNodes[i]; break; } }
    if (!rec) _fillNodes.push({ n: n, pos: s.position, pad: p });
    return n;
  }

  function _refillAll() {
    for (let i = _fillNodes.length - 1; i >= 0; i--) {
      const rec = _fillNodes[i];
      if (!rec.n || !rec.n.isConnected) { _fillNodes.splice(i, 1); continue; }
      fillViewport(rec.n, rec.pos, rec.pad);
    }
  }

  if (global.addEventListener) {
    global.addEventListener('resize', _refillAll);
    global.addEventListener('orientationchange', _refillAll);
  }

  /* ================= ⬛ 암전 — 글씨 없는 순수 검은 화면 =================
     ms > 0  : 그 시간 뒤 자동 복귀 (기존 방식 · 정전 매크로 등)
     ms == 0 : 해제(clearAll · 정지 · blackout_off)할 때까지 계속 검은 화면 */

  const Blackout = {
    node: null,
    timer: 0,
    persistent: false,

    on(layer, ms) {
      if (this.node && !this.node.isConnected) this.node = null;
      const dur = (ms === undefined || ms === null) ? 4500 : Number(ms);
      const stay = !(dur > 0);   // 0 · Infinity · NaN → 해제할 때까지 유지
      if (this.node) {
        if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
      } else {
        const n = document.createElement('div');
        n.className = 'fx fx-blackout';
        n.setAttribute('aria-hidden', 'true');
        document.body.appendChild(n);
        fillViewport(n);
        this.node = n;
      }
      this.persistent = stay;
      global.__EO_LAST_FX = 'blackout';
      global.__EO_BLACKOUT = { active: true, persistent: stay, at: Date.now() };
      if (!stay) this.timer = setTimeout(() => this.off(), dur);
      return true;
    },

    off() {
      if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
      const n = this.node;
      this.node = null;
      this.persistent = false;
      if (n) {
        try { n.classList.add('out'); } catch (e) { /* 무시 */ }
        setTimeout(() => { try { n.remove(); } catch (e) { /* 무시 */ } }, 650);
      }
      // 다른 경로로 붙어 남은 암전 노드도 함께 정리
      document.querySelectorAll('.fx-blackout').forEach((x) => {
        if (x === n) return;
        try { x.remove(); } catch (e) { /* 무시 */ }
      });
      global.__EO_BLACKOUT = { active: false, persistent: false, at: Date.now() };
      return !!n;
    },

    isOn() { return !!this.node && this.node.isConnected; }
  };

  /* ================= 👻 소음 초과 — 귀신 문 두드림 =================
     소음 감지기가 기준을 넘으면 화면 전체를 검은 오버레이로 덮고
     귀신이 문을 두드리는 GIF 를 꽉 차게(object-fit: cover) 띄운 뒤,
     문을 치는 타격감에 맞춰 화면을 격렬하게 흔든다.
     탭하면 즉시 닫히고, 기본 4.5초 뒤 자동 종료, clearAll · 🔇 정지 · PANIC 에서 정리된다. */

  const NOISE_SCARE_MS = 4500;

  function noiseGifUrl() {
    try {
      const base = (global.document && global.document.baseURI) || global.location.href;
      return new URL('./assets/img/noise_ghost.gif', base).href;
    } catch (e) {
      return './assets/img/noise_ghost.gif';
    }
  }

  const NoiseScare = {
    node: null,
    timer: 0,

    on(layer, ms) {
      const dur = (ms === undefined || ms === null) ? NOISE_SCARE_MS : Number(ms);
      const hold = dur > 0 ? dur : NOISE_SCARE_MS;
      this.off();   // 겹쳐 뜨지 않게 이전 연출을 먼저 걷어낸다
      const n = document.createElement('div');
      n.className = 'fx fx-noise-scare';
      n.setAttribute('aria-hidden', 'true');
      const img = document.createElement('img');
      img.className = 'fx-noise-gif';
      img.setAttribute('alt', '');
      img.setAttribute('draggable', 'false');
      img.src = noiseGifUrl();
      n.appendChild(img);
      // 탭하면 즉시 닫힌다 (문 두드림이 멈추고 화면이 돌아온다)
      n.addEventListener('click', (e) => { e.stopPropagation(); this.off(); });
      document.body.appendChild(n);
      fillViewport(n);
      this.node = n;
      global.__EO_LAST_FX = 'noise_scare';
      global.__EO_NOISE_SCARE = {
        active: true, at: Date.now(), ms: hold, gif: img.src,
        z: 2147483000, cover: true
      };
      this.timer = setTimeout(() => this.off(), hold);
      return true;
    },

    off() {
      if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
      const n = this.node;
      this.node = null;
      // 탭 · 자동 종료 · 정지 · PANIC 모두 즉시 걷어낸다
      if (n) { try { n.remove(); } catch (e) { if (n.parentNode) n.parentNode.removeChild(n); } }
      // 다른 경로로 붙어 남은 오버레이도 함께 정리
      document.querySelectorAll('.fx-noise-scare').forEach((x) => {
        try { x.remove(); } catch (e) { /* 무시 */ }
      });
      if (global.__EO_NOISE_SCARE) {
        global.__EO_NOISE_SCARE.active = false;
        global.__EO_NOISE_SCARE.endedAt = Date.now();
      }
      return !!n;
    },

    isOn() { return !!this.node && this.node.isConnected; }
  };

  /* ================= 👻 귀신 이미지 14종 (사용자 제공) =================
     관제실에서 고른 귀신을 TV · CAM 폰 화면에 꽉 차게 띄운다.
     모두 #000 배경 위에 object-fit: cover 로 화면을 가득 채운다.
     앞 7종은 사진(JPG), 뒤 7종은 움직이는 움짤(GIF, 2026-12-15 추가)이다. */

  const GHOST_ART = {
    noise_ghost:         { url: './assets/img/noise_ghost.gif',         label: '🚪 문 두드리는 귀신', fit: 'cover' },
    ghost_red_skull:     { url: './assets/img/ghost_red_skull.jpg',     label: '😈 붉은 해골',       fit: 'cover' },
    ghost_clockwork_doll:{ url: './assets/img/ghost_clockwork_doll.jpg',label: '🪆 태엽 인형',       fit: 'cover' },
    ghost_red_dog:       { url: './assets/img/ghost_red_dog.jpg',       label: '🩸 붉은 괴물',       fit: 'cover' },
    ghost_boiled_one:    { url: './assets/img/ghost_boiled_one.jpg',    label: '👁️ 붉은 얼굴',       fit: 'cover' },
    ghost_blood_tears:   { url: './assets/img/ghost_blood_tears.jpg',   label: '🩸 피눈물 귀신',     fit: 'cover' },
    ghost_stare:         { url: './assets/img/ghost_stare.jpg',         label: '😶 응시하는 얼굴',    fit: 'cover' },
    // 🎞 움짤(GIF) 7종 — 2026-12-15 사용자 제공
    //    썸네일(thumb)은 관제실 선택용 가벼운 정지컷 — 움짤 본체는 실제 송출 순간에만 받는다
    ghost_crawl_corridor:{ url: './assets/img/ghost_crawl_corridor.gif',label: '🚪 복도 기어오는 귀신', fit: 'cover', gif: true, thumb: './assets/img/ghost_crawl_corridor_thumb.jpg' },
    ghost_sliding_door:  { url: './assets/img/ghost_sliding_door.gif',  label: '🪟 미닫이문 손',     fit: 'cover', gif: true, thumb: './assets/img/ghost_sliding_door_thumb.jpg' },
    ghost_forest_lady:   { url: './assets/img/ghost_forest_lady.gif',   label: '🌲 숲속 흰옷 귀신',   fit: 'cover', gif: true, thumb: './assets/img/ghost_forest_lady_thumb.jpg' },
    ghost_mirror_girl:   { url: './assets/img/ghost_mirror_girl.gif',   label: '🪞 거울 속 소녀',     fit: 'cover', gif: true, thumb: './assets/img/ghost_mirror_girl_thumb.jpg' },
    ghost_doorway_stare: { url: './assets/img/ghost_doorway_stare.gif', label: '🕳️ 어둠의 문가 응시', fit: 'cover', gif: true, thumb: './assets/img/ghost_doorway_stare_thumb.jpg' },
    ghost_hood_smile:    { url: './assets/img/ghost_hood_smile.gif',    label: '😁 후드 쓴 웃는 여자', fit: 'cover', gif: true, thumb: './assets/img/ghost_hood_smile_thumb.jpg' },
    ghost_glitch_face:   { url: './assets/img/ghost_glitch_face.gif',   label: '🌀 일그러진 얼굴',    fit: 'cover', gif: true, thumb: './assets/img/ghost_glitch_face_thumb.jpg' }
  };

  // 🏚 연출마다 깔리는 실제 장소 사진 (사용자 제공) — 귀신·실루엣·CCTV 배경
  const SCENE_BG = {
    prison_red:   './assets/img/bg_prison_red.jpg',    // 붉은 철창 복도
    bloody_wall:  './assets/img/bg_bloody_wall.jpg',   // 피 묻은 바닥/벽
    dark_tunnel:  './assets/img/bg_dark_tunnel.jpg',   // 어두운 터널
    checker_hall: './assets/img/bg_checker_hall.jpg',  // 체커보드 복도
    glitch_vivid: './assets/img/bg_glitch_vivid.jpg'   // 화려한 글리치
  };

  // 귀신별 배경 사진 — 귀신 사진 뒤에 깔려 화면이 실제 장소처럼 보인다
  const GHOST_SCENE = {
    noise_ghost: SCENE_BG.dark_tunnel,
    ghost_red_skull: SCENE_BG.prison_red,
    ghost_clockwork_doll: SCENE_BG.checker_hall,
    ghost_red_dog: SCENE_BG.bloody_wall,
    ghost_boiled_one: SCENE_BG.prison_red,
    ghost_blood_tears: SCENE_BG.bloody_wall,
    ghost_stare: SCENE_BG.glitch_vivid,
    // 움짤 7종 — 움짤 자체가 실제 장소라 배경은 분위기만 맞춘다
    ghost_crawl_corridor: SCENE_BG.checker_hall,
    ghost_sliding_door:   SCENE_BG.dark_tunnel,
    ghost_forest_lady:    SCENE_BG.dark_tunnel,
    ghost_mirror_girl:    SCENE_BG.bloody_wall,
    ghost_doorway_stare:  SCENE_BG.prison_red,
    ghost_hood_smile:     SCENE_BG.bloody_wall,
    ghost_glitch_face:    SCENE_BG.glitch_vivid
  };

  function assetUrl(p) {
    try { return new URL(p, (global.document && global.document.baseURI) || global.location.href).href; }
    catch (e) { return p; }
  }

  const GhostArt = {
    node: null,
    timer: 0,
    kind: '',

    show(layer, kind, opts) {
      opts = opts || {};
      const key = GHOST_ART[kind] ? kind : 'noise_ghost';
      const rec = GHOST_ART[key];
      this.off();
      const n = document.createElement('div');
      n.className = 'fx fx-ghost-art';
      n.setAttribute('role', 'img');
      n.setAttribute('aria-label', rec.label);
      // 귀신 사진은 어떤 기기에서든 화면을 100% 꽉 채운다 (잘리더라도 빈틈 없이)
      const bg = document.createElement('img');
      bg.className = 'fx-ghost-bg';
      bg.alt = '';
      bg.setAttribute('aria-hidden', 'true');
      bg.draggable = false;
      bg.src = assetUrl(GHOST_SCENE[key] || rec.url);   // 실제 장소 사진을 배경으로
      const img = document.createElement('img');
      img.className = 'fx-ghost-img';
      img.alt = '';
      img.draggable = false;
      img.src = assetUrl(rec.url);
      const applyFit = () => {
        img.style.objectFit = 'cover';
        n.dataset.fit = 'cover';
        if (global.__EO_GHOST && global.__EO_GHOST.kind === key) global.__EO_GHOST.fit = 'cover';
      };
      img.addEventListener('load', applyFit);
      if (img.complete) applyFit();
      const vin = document.createElement('div');
      vin.className = 'fx-ghost-vin';
      n.appendChild(bg);
      n.appendChild(img);
      n.appendChild(vin);
      n.addEventListener('click', (e) => { e.stopPropagation(); this.off(); });
      document.body.appendChild(n);
      fillViewport(n);   // inset 미지원 TV 에서도 화면 전체를 덮는다
      this.node = n;
      this.kind = key;
      const ms = opts.ms === undefined ? 6000 : Number(opts.ms);
      global.__EO_GHOST = {
        active: true, kind: key, label: rec.label, url: img.src, ms: ms,
        fit: 'cover', fullscreen: true, at: Date.now(), layer: layer ? 'page' : 'body',
        scene: bg.src, textOnScreen: false, gif: !!rec.gif
      };
      global.__EO_LAST_FX = 'ghost';
      if (ms > 0) this.timer = setTimeout(() => this.off(), ms);
      return true;
    },

    off() {
      if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
      const n = this.node;
      this.node = null;
      if (n) { try { n.remove(); } catch (e) { /* 무시 */ } }
      document.querySelectorAll('.fx-ghost-art').forEach((x) => { try { x.remove(); } catch (e) { /* 무시 */ } });
      if (global.__EO_GHOST) global.__EO_GHOST.active = false;
      this.kind = '';
      return !!n;
    },

    isOn() { return !!this.node && this.node.isConnected; },

    list() { return Object.keys(GHOST_ART).map((k) => ({ key: k, label: GHOST_ART[k].label, url: assetUrl(GHOST_ART[k].url), gif: !!GHOST_ART[k].gif, thumb: GHOST_ART[k].thumb ? assetUrl(GHOST_ART[k].thumb) : '' })); }
  };

  /* ================= 🤡 쏘우(SAW) 오프닝 — 실제 빌리 인형 · 턱 움직임 =================
     TV 화면에는 글자 하나 없이, 어두운 영화 《쏘우》 VHS 화면처럼 실제 빌리(직쏘)
     인형만 떠 있다. 관제실에서 대사를 입력해 [🗣️ 말하기]를 눌렀을 때만 인형의 턱이
     달각거리며 낮은 목소리로 그 대사를 말하고, [📺 글리치로 끄기]로 브라운관이 꺼진다.
     → 화면 송출(start)은 절대 스스로 말하지 않는다. 발화는 speak() 로만. */

  const Saw = {
    node: null,
    cv: null,
    ctx: null,
    raf: 0,
    timers: [],
    t0: 0,
    names: [],
    target: '',
    text: '',
    phase: 'idle',          // idle | live(대기) | speak | glitch | off
    speaking: false,
    glitching: false,
    opts: null,
    img: null,
    imgReady: false,
    jawOpen: 0,
    jawTarget: 0,
    speakCount: 0,
    speakSeq: 0,
    idleSeed: 0,
    blinkAt: 0,

    BILLY_URL: './assets/img/saw_billy.jpg',
    // 복화술 인형의 아래턱만 — 가로 39~61% · 세로 60.5~78.5% 영역
    //  볼·광대·나비넥타이는 고정한 채 이 조각만 달각거린다.
    JAW_X0: 0.415,
    JAW_X1: 0.585,
    JAW_Y0: 0.598,
    JAW_Y1: 0.752,
    JAW_Y: 0.605,           // 입 선 (이미지 높이 비율)
    JAW_MAX: 0.032,         // 최대 벌어짐 (사진 한 변 비율 ≈ 얼굴 높이의 3.2%)
    jawCv: null,
    jawKey: '',

    after(ms, fn) {
      const id = setTimeout(() => { try { fn(); } catch (e) { /* 무시 */ } }, ms);
      this.timers.push(id);
      return id;
    },

    /* ---------- 실제 빌리 인형 사진 ---------- */
    ensureImg() {
      if (this.img) return this.img;
      const img = new Image();
      img.decoding = 'async';
      img.alt = '';
      img.onload = () => {
        this.imgReady = !!(img.naturalWidth && img.naturalHeight);
        if (global.__EO_SAW) {
          global.__EO_SAW.billyImg = this.imgReady;
          global.__EO_SAW.billyW = img.naturalWidth || 0;
          global.__EO_SAW.billyH = img.naturalHeight || 0;
        }
      };
      img.onerror = () => {
        this.imgReady = false;
        if (global.__EO_SAW) global.__EO_SAW.billyImg = false;
      };
      img.src = assetUrl(this.BILLY_URL);
      this.img = img;
      return img;
    },

    // 기본 대사 — 관제실이 대사를 주지 않았을 때만 쓰는 안전한 기본값
    defaultLine(name) {
      const nm = String(name || this.target || (this.names[this.names.length - 1] || '')).trim();
      return nm ? (nm + '… 너도 탈출할 수 있을 것인가?') : '너도 탈출할 수 있을 것인가?';
    },

    /* ---------- 송출: 화면만 띄우고 조용히 기다린다 ---------- */
    // opts: { names:[], name:'지목 이름', text:'대사', blackout:true, onEnd(fn) }
    start(opts) {
      opts = opts || {};
      this.stop(true);
      // 앞서 떠 있던 귀신 화면은 새 풀스크린 시퀀스에 자리를 넘긴다
      try { GhostArt.off(); } catch (e) { /* 무시 */ }
      const names = (Array.isArray(opts.names) ? opts.names : [])
        .map((x) => String(x || '').trim()).filter(Boolean).slice(0, 20);
      const target = String(opts.name || names[names.length - 1] || '').trim();
      this.names = names;
      this.target = target;
      this.text = String(opts.text || '');
      this.opts = opts;
      this.phase = 'live';        // 말하지 않고 대기
      this.speaking = false;
      this.glitching = false;
      this.speakCount = 0;
      this.speakSeq = 0;
      this.jawOpen = 0;
      this.jawTarget = 0;
      this.lastT = undefined;
      this.idleSeed = Math.random() * 10;
      this.blinkAt = 0;
      this.clipEnv = null;
      this.clipAt = 0;

      const n = document.createElement('div');
      n.className = 'fx fx-saw';
      n.setAttribute('role', 'dialog');
      n.setAttribute('aria-label', '쏘우 오프닝');
      const cv = document.createElement('canvas');
      cv.className = 'fx-saw-canvas';
      // TV 화면에는 어떤 글자도 띄우지 않는다 — 연동용 노드는 숨김 상태로만 둔다
      const body = document.createElement('div');
      body.className = 'fx-saw-body';
      body.hidden = true;
      const list = document.createElement('ul');
      list.className = 'fx-saw-names';
      list.id = 'sawNames';
      list.hidden = true;
      const line = document.createElement('p');
      line.className = 'fx-saw-line';
      line.id = 'sawLine';
      line.hidden = true;
      body.appendChild(list);
      body.appendChild(line);
      n.appendChild(cv);
      n.appendChild(body);
      n.addEventListener('click', () => this.stop());
      document.body.appendChild(n);
      fillViewport(n);

      this.node = n;
      this.cv = cv;
      this.ctx = cv.getContext('2d');
      this.t0 = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      this.ensureImg();
      this.resize();
      this.loop();

      global.__EO_LAST_FX = 'saw';
      global.__EO_SAW = {
        active: true, phase: 'live', names: names.slice(), target: target,
        text: this.text, spoken: false, spokenText: '', speakCount: 0, speaking: false,
        waiting: true, textOnScreen: false, glitch: false, off: false, at: Date.now(),
        billyImg: !!(this.imgReady && this.img),
        billyUrl: (this.img && this.img.src) || assetUrl(this.BILLY_URL),
        billyW: 600, billyH: 600, jawOpen: 0, jawPx: 0, jawY: 0, jawMax: 0
      };
      return true;
    },

    /* ---------- 🗣️ 관제실에서 보낸 대사를 그대로 말한다 (유일한 발화 경로) ---------- */
    speak(text) {
      if (!this.node || !this.node.isConnected) return false;
      if (this.phase === 'glitch' || this.phase === 'off') return false;
      const say = text === undefined || text === null ? this.defaultLine() : String(text);
      if (!say.trim()) return false;
      // 직쏘의 실제 인사("안녕하신가.")는 원음 MP3 로 말한다
      const bare = say.replace(/[\s.,!?~…"'`]+/g, '');
      if (/^안녕하신가$|^안녕하십니까$|^안녕하신가요$/.test(bare)) return this.voice({ text: say });

      this.text = say;
      this.speaking = true;
      this.phase = 'speak';
      this.speakCount++;
      this.clipEnv = null;      // TTS 로 말할 때는 절차적 턱 움직임
      const seq = ++this.speakSeq;
      // 직쏘 원음처럼 아주 낮고 묵직하게(0.74배속) 읽는 시간 — 대사 길이에 맞춰 턱이 움직인다
      const len = Array.from(say).length;
      const durMs = Math.max(1100, Math.min(22000, 500 + len * 178));
      // 직쏘처럼 또렷하게 낮게 깔리는 목소리 — iOS 한국어 보이스에서도 깨지지 않는 톤
      if (global.__EO_SAW) {
        Object.assign(global.__EO_SAW, {
          phase: 'speak', speaking: true, waiting: false, spoken: true,
          text: say, spokenText: say, speakCount: this.speakCount,
          speakAt: Date.now(), speakDur: durMs, jawMoving: true,
          voice: 'tts', voiceFile: false, pitch: 0.58, rate: 0.78, tape: true
        });
      }
      this.tapeBed(durMs);
      try { Sound.wind(1500, 0.22); } catch (e) { /* 무시 */ }
      try {
        Sound.speakEcho(say, {
          pitch: 0.58, rate: 0.78, volume: 1, male: true,
          echoDelay: Math.max(900, Math.min(3400, 700 + len * 70))
        });
      } catch (e) { /* 무시 */ }
      this.endSpeakAfter(durMs, seq);
      return true;
    },

    /* ---------- 🤡 직쏘 원음(대본: "안녕하신가.") ---------- */
    voice(opts) {
      opts = opts || {};
      if (!this.node || !this.node.isConnected) return false;
      if (this.phase === 'glitch' || this.phase === 'off') return false;
      const say = String(opts.text || '안녕하신가.');
      this.text = say;
      this.speaking = true;
      this.phase = 'speak';
      this.speakCount++;
      this.clipEnv = null;
      const seq = ++this.speakSeq;
      let durMs = 2870;
      try {
        const st = Sound.customState('saw_voice');
        if (st && st.duration) durMs = Math.max(600, st.duration);
      } catch (e) { /* 무시 */ }
      if (global.__EO_SAW) {
        Object.assign(global.__EO_SAW, {
          phase: 'speak', speaking: true, waiting: false, spoken: true,
          text: say, spokenText: say, speakCount: this.speakCount,
          speakAt: Date.now(), speakDur: durMs, jawMoving: true,
          voice: 'saw_voice', voiceFile: true, url: './assets/sfx/saw_voice.mp3'
        });
      }
      let played = false;
      try { played = Sound.play('saw_voice', { volume: opts.volume === undefined ? 1 : opts.volume }); } catch (e) { /* 무시 */ }
      if (!played) {
        // 파일을 못 읽으면 같은 대사를 낮은 톤으로 대신 말한다
        try { Sound.speakEcho(say, { pitch: 0.58, rate: 0.78, volume: 1, male: true, echoDelay: 1100 }); } catch (e) { /* 무시 */ }
      }
      this.tapeBed(durMs);
      this.endSpeakAfter(durMs, seq);
      return played;
    },

    /* ---------- 🎙️ 관제실 마이크로 만든 직쏘 변조 음성 (WAV base64) ----------
       상호님이 관제실에서 아무 말이나 녹음하면, 두 레퍼런스 영상의 결(저음·금속·테이프·다크 리버브)을
       통과한 음성이 TV·폰 스피커로 그대로 나간다. 턱은 실제 음량 엔벨로프를 따라 움직인다. */
    clip(b64, mime, opts) {
      opts = opts || {};
      if (!this.node || !this.node.isConnected) return false;
      if (this.phase === 'glitch' || this.phase === 'off') return false;
      const data = String(b64 || '');
      if (!data) return false;
      const say = String(opts.text || '직쏘 변조 음성');
      this.text = say;
      this.speaking = true;
      this.phase = 'speak';
      this.speakCount++;
      this.clipEnv = null;
      const seq = ++this.speakSeq;
      const at = Date.now();
      if (global.__EO_SAW) {
        Object.assign(global.__EO_SAW, {
          phase: 'speak', speaking: true, waiting: false, spoken: true,
          text: say, spokenText: say, speakCount: this.speakCount,
          speakAt: at, jawMoving: true,
          voice: 'clip', voiceFile: false, clipPreset: opts.preset || '',
          clipMs: Number(opts.dur) || 0
        });
      }
      const bytes = b64ToBytes(data);
      if (!bytes || !bytes.length) return false;
      const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      Sound.decode(ab).then((buf) => {
        if (seq !== this.speakSeq) return;            // 그 사이 새 대사가 시작됐다
        if (!buf) { this.phase = 'live'; this.speaking = false; return; }
        const durMs = Math.max(300, buf.duration * 1000);
        try {
          const SV = global.EO && global.EO.SawVoice;
          this.clipEnv = (SV && SV.envelope) ? SV.envelope(buf.getChannelData(0), buf.sampleRate) : null;
        } catch (e) { this.clipEnv = null; }
        this.clipAt = Date.now();
        let played = false;
        try { played = Sound.playBufferData(buf, { volume: opts.volume === undefined ? 1 : opts.volume }); } catch (e) { /* 무시 */ }
        if (global.__EO_SAW_CLIP) {
          global.__EO_SAW_CLIP = { ok: !!played, dur: Math.round(durMs), preset: opts.preset || '', at: Date.now() };
        }
        this.endSpeakAfter(durMs + 160, seq);
      }).catch(() => {
        if (seq !== this.speakSeq) return;
        this.phase = 'live';
        this.speaking = false;
      });
      return true;
    },

    // 말이 끝나면 턱을 닫고 다시 조용히 기다린다 (화면은 그대로)
    endSpeakAfter(durMs, seq) {
      this.after(durMs, () => {
        if (seq !== this.speakSeq) return;          // 그 사이 새 대사가 시작됐다
        if (this.phase !== 'speak') return;
        this.speaking = false;
        this.phase = 'live';
        this.clipEnv = null;
        this.clipAt = 0;
        if (global.__EO_SAW) {
          global.__EO_SAW.speaking = false;
          global.__EO_SAW.phase = 'live';
          global.__EO_SAW.waiting = true;
          global.__EO_SAW.jawMoving = false;
        }
      });
    },

    // 브라운관 테이프 공명 — 아주 낮은 배음과 테이프 잡음이 대사 밑에 깔린다
    tapeBed(ms) {
      try {
        const ctx = audioCtx();
        if (!ctx) return false;
        resumeCtx(ctx);
        const dur = Math.max(0.6, (Number(ms) || 2600) / 1000);
        const now = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.05, now + 0.25);
        g.gain.setValueAtTime(0.05, now + Math.max(0.3, dur - 0.5));
        g.gain.linearRampToValueAtTime(0, now + dur + 0.35);
        g.connect(ctx.destination);
        const o1 = ctx.createOscillator();
        o1.type = 'sine'; o1.frequency.value = 58;
        const o2 = ctx.createOscillator();
        o2.type = 'triangle'; o2.frequency.value = 116;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 320;
        const g2 = ctx.createGain(); g2.gain.value = 0.35;
        o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
        // 테이프 히스
        const len = Math.floor(ctx.sampleRate * (dur + 0.4));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 0.6;
        }
        const src = ctx.createBufferSource(); src.buffer = buf;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        src.connect(hp); hp.connect(g);
        o1.start(now); o2.start(now); src.start(now);
        const end = now + dur + 0.4;
        o1.stop(end); o2.stop(end); src.stop(end);
        this.tapeNode = { g: g, end: end };
        return true;
      } catch (e) { return false; }
    },

    state() {
      return {
        active: this.isActive(), phase: this.phase, speaking: this.speaking,
        speakCount: this.speakCount, text: this.text,
        billyImg: !!(this.imgReady && this.img), jawOpen: Number(this.jawOpen.toFixed(3))
      };
    },

    /* ---------- 📺 글리치로 끄기 — CRT 노이즈 뒤 검은 화면 ---------- */
    glitchOff(opts) {
      if (!this.node || !this.node.isConnected) return false;
      if (this.phase === 'glitch' || this.phase === 'off') return false;
      const o = Object.assign({}, this.opts || {}, opts || {});
      this.phase = 'glitch';
      this.glitching = true;
      this.speaking = false;
      this.clipEnv = null;
      this.clipAt = 0;
      try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
      if (this.tapeNode) { try { this.tapeNode.g.disconnect(); } catch (e) { /* 무시 */ } this.tapeNode = null; }
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      if (this.node) this.node.classList.add('glitch');
      if (global.__EO_SAW) {
        Object.assign(global.__EO_SAW, { phase: 'glitch', glitch: true, speaking: false, jawMoving: false });
      }
      try { Glitch.start(); } catch (e) { /* 무시 */ }
      this.after(2500, () => {
        this.phase = 'off';
        if (this.node) this.node.classList.add('off');
        if (global.__EO_SAW) { global.__EO_SAW.phase = 'off'; global.__EO_SAW.off = true; }
        if (o.blackout !== false) { try { Blackout.on(document.body, 0); } catch (e) { /* 무시 */ } }
        if (typeof o.onEnd === 'function') { try { o.onEnd(); } catch (e) { /* 무시 */ } }
      });
      return true;
    },

    isActive() { return !!this.node && this.node.isConnected && this.phase !== 'off'; },

    resize() {
      if (!this.cv) return;
      const dpr = Math.min(2, Math.max(1, global.devicePixelRatio || 1));
      const W = Math.max(320, global.innerWidth || 360);
      const H = Math.max(240, global.innerHeight || 640);
      this.W = W; this.H = H; this.dpr = dpr;
      this.cv.width = Math.round(W * dpr);
      this.cv.height = Math.round(H * dpr);
    },

    loop() {
      if (this.phase === 'glitch' || this.phase === 'off' || this.phase === 'idle') return;
      const now = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
      this.draw((now - this.t0) / 1000);
      this.raf = requestAnimationFrame(() => this.loop());
    },

    // 불규칙한 발화 리듬 — 문장 사이 짧은 쉼도 섞인다
    speechEnv(t) {
      const a = Math.sin(t * 17.3) * 0.5 + 0.5;
      const b = Math.sin(t * 7.9 + 1.3) * 0.5 + 0.5;
      const c = Math.sin(t * 33.1 + 0.6) * 0.5 + 0.5;
      const v = 0.52 * a + 0.31 * b + 0.17 * c;
      const gate = Math.sin(t * 1.55 + 0.4) > -0.5 ? 1 : 0.34;   // 말 사이 숨 고르기(턱은 계속 움직인다)
      return Math.min(1, Math.max(0, v * gate * 1.25));
    },

    draw(t) {
      const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr;
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // 배경 — 영화 속 비디오테이프처럼 순수 검정
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);

      // 턱 — 말할 때는 발화 리듬, 기다릴 때는 숨 쉬듯 아주 미세하게
      let targetJaw;
      if (this.phase === 'speak') {
        // 🎙️ 녹음 변조 음성은 실제 음량 엔벨로프를 그대로 따라 턱이 움직인다
        let le = null;
        if (this.clipEnv && this.clipAt) {
          const i = Math.floor(((Date.now() - this.clipAt) / 1000) * 50);
          if (i >= 0 && i < this.clipEnv.length) le = 0.10 + 0.90 * this.clipEnv[i];
        }
        targetJaw = le === null ? this.speechEnv(t) : Math.min(1, le);
      } else {
        const br = Math.sin(t * 0.82 + this.idleSeed) * 0.5 + 0.5;
        targetJaw = 0.010 + 0.016 * br;
      }
      this.jawTarget = targetJaw;
      // 프레임레이트와 무관하게(테스트·백그라운드 탭에서도) 턱이 같은 속도로 따라간다
      const dt = Math.max(0.004, Math.min(0.12, (this.lastT === undefined ? 0.016 : t - this.lastT)));
      this.lastT = t;
      const k = 1 - Math.exp(-dt * (targetJaw > this.jawOpen ? 26 : 15));
      this.jawOpen += (targetJaw - this.jawOpen) * k;
      if (this.jawOpen < 0.001) this.jawOpen = 0;

      if (this.imgReady && this.img && this.img.naturalWidth) this.drawBilly(t);
      else this.drawFallback(t);

      this.drawVhs(t);
    },

    /* ---------- 실제 빌리 인형 + 달각거리는 턱 ---------- */
    // 아래턱 조각(가로 39~61% · 세로 60.5~78.5%)만 잘라 캐시하고,
    // 좌우 턱 선과 턱 밑은 부드럽게 깎아 사진이 직선으로 잘린 티가 나지 않게 한다.
    jawPiece(S) {
      const img = this.img;
      if (!img || !img.naturalWidth) return null;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const w = Math.max(4, Math.round(S * (this.JAW_X1 - this.JAW_X0)));
      const h = Math.max(4, Math.round(S * (this.JAW_Y1 - this.JAW_Y0)));
      const key = w + 'x' + h + ':' + iw + 'x' + ih;
      if (this.jawCv && this.jawKey === key) return this.jawCv;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const c = cv.getContext('2d');
      if (!c) return null;
      c.clearRect(0, 0, w, h);
      c.drawImage(img,
        iw * this.JAW_X0, ih * this.JAW_Y0, iw * (this.JAW_X1 - this.JAW_X0), ih * (this.JAW_Y1 - this.JAW_Y0),
        0, 0, w, h);
      c.globalCompositeOperation = 'destination-in';
      // 턱 윗면 — 입 선을 따라 가운데가 살짝 내려간 곡선 (직선으로 잘린 티 제거)
      c.beginPath();
      c.moveTo(0, h);
      c.lineTo(0, h * 0.06);
      c.quadraticCurveTo(w * 0.5, h * 0.20, w, h * 0.06);
      c.lineTo(w, h);
      c.closePath();
      c.fillStyle = '#000';
      c.fill();
      // 좌우 턱 선 · 턱 밑만 부드럽게 (가운데 얼굴은 그대로)
      const fw = Math.max(3, Math.round(w * 0.22));
      const fb = Math.max(3, Math.round(h * 0.26));
      let g = c.createLinearGradient(0, 0, fw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      c.fillStyle = g;
      c.fillRect(0, 0, fw, h);
      g = c.createLinearGradient(w - fw, 0, w, 0);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(w - fw, 0, fw, h);
      g = c.createLinearGradient(0, h - fb, 0, h);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, h - fb, w, fb);
      c.globalCompositeOperation = 'source-over';
      this.jawCv = cv;
      this.jawKey = key;
      return cv;
    },

    drawBilly(t) {
      const ctx = this.ctx, W = this.W, H = this.H;
      const img = this.img;
      const S = Math.min(W * 0.92, H * 0.84);            // 인형 사진 한 변
      const left = (W - S) / 2;
      const top = (H - S) / 2 - H * 0.018;
      const jawY = top + S * this.JAW_Y;                 // 입 선
      const jawX0 = left + S * this.JAW_X0;
      const jawW = S * (this.JAW_X1 - this.JAW_X0);
      const jawH = S * (this.JAW_Y1 - this.JAW_Y0);
      const openPx = this.jawOpen * S * this.JAW_MAX;

      // 미세하게 흔들리는 캠 — 오래된 테이프의 떨림 + 숨쉬는 상하 움직임
      const breath = Math.sin(t * 0.82 + this.idleSeed);
      const jx = Math.sin(t * 0.9) * S * 0.0022 + (Math.random() - 0.5) * S * 0.0012;
      const jy = Math.cos(t * 1.27) * S * 0.0018 + breath * S * 0.0035;
      const jyY = jawY + jy;
      const pieceY = top + jy + S * this.JAW_Y0;         // 턱 조각의 원래 윗면

      // ① 사진 전체 — 볼·광대뻐·나비넥타이는 이 위에 고정된 채로 남는다
      ctx.drawImage(img, left + jx, top + jy, S, S);

      // ② 벌어진 입 안 — 입 틈에만 작은 어두운 렌즈를 채운다 (볼으로 번지지 않게)
      if (openPx > 0.25) {
        const g = ctx.createLinearGradient(0, jyY - S * 0.004, 0, jyY + openPx);
        g.addColorStop(0, 'rgba(5,0,0,0)');
        g.addColorStop(0.4, 'rgba(5,0,0,.92)');
        g.addColorStop(1, 'rgba(5,0,0,1)');
        const cx = jawX0 + jawW / 2;
        const rx = jawW * 0.40;
        const ry = Math.max(openPx * 0.75, jawW * 0.05);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx + jx, jyY + openPx * 0.45, rx, ry + openPx * 0.35, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = g;
        ctx.fillRect(jawX0, jyY - S * 0.01, jawW, openPx + S * 0.02);
        ctx.restore();
      }

      // ③ 아래턱 조각만 아래로 달각 — 최대 얼굴 높이의 3.2% (약 14~20px)
      const piece = this.jawPiece(S);
      if (piece) {
        ctx.drawImage(piece, jawX0 + jx, pieceY + openPx, jawW, jawH);
        // ④ 턱 윗면은 입 안 그늘에 잠겨 있게 — 잘린 테두리가 빛나 보이지 않게
        if (openPx > 0.5) {
          const depth = jawH * 0.26;
          const top = pieceY + openPx;
          const shade = ctx.createLinearGradient(0, top, 0, top + depth);
          shade.addColorStop(0, 'rgba(0,0,0,.66)');
          shade.addColorStop(0.55, 'rgba(0,0,0,.24)');
          shade.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          roundPath(ctx, jawX0 + jx, top, jawW, depth, Math.min(depth * 0.5, jawW * 0.08));
          ctx.clip();
          ctx.fillStyle = shade;
          ctx.fillRect(jawX0 + jx, top, jawW, depth);
          ctx.restore();
        }
      }

      // ③ 사진 네 귀퉁이를 검정으로 녹여 배경과 이어 붙인다 (JPEG 사각 경계 제거)
      const fx = S * 0.10, fyT = S * 0.09, fyB = S * 0.06;
      const fade = (x0, y0, x1, y1) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        return g;
      };
      ctx.fillStyle = fade(0, top + jy, 0, top + jy + fyT);
      ctx.fillRect(left + jx - 2, top + jy - 2, S + 4, fyT + 2);
      ctx.fillStyle = fade(0, top + jy + S, 0, top + jy + S - fyB);
      ctx.fillRect(left + jx - 2, top + jy + S - fyB, S + 4, fyB + 2);
      ctx.fillStyle = fade(left + jx, 0, left + jx + fx, 0);
      ctx.fillRect(left + jx - 2, top + jy - 2, fx + 2, S + 4);
      ctx.fillStyle = fade(left + jx + S, 0, left + jx + S - fx, 0);
      ctx.fillRect(left + jx + S - fx, top + jy - 2, fx + 2, S + 4);

      // ④ 붉은 스포트라이트 — 얼굴에만 떨어지는 어둡고 탁한 빛
      ctx.globalCompositeOperation = 'lighter';
      const spot = ctx.createRadialGradient(left + S * 0.5, top + S * 0.34, S * 0.02,
                                            left + S * 0.5, top + S * 0.34, S * 0.62);
      spot.addColorStop(0, 'rgba(96,10,10,.20)');
      spot.addColorStop(0.45, 'rgba(58,4,6,.10)');
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';

      // ⑤ 눈동자 미세한 붉은 발광 (+ 아주 가끔 깜빡임)
      let blink = 1;
      if (t * 1000 > this.blinkAt) {
        if (Math.random() < 0.006) this.blinkAt = t * 1000 + 260;
      }
      if (t * 1000 < this.blinkAt) blink = 0.45;
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.15) + 0.12 * Math.sin(t * 11.7);
      const eyes = [[0.3667, 0.3583], [0.6367, 0.3583]];
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < eyes.length; i++) {
        const ex = left + jx + S * eyes[i][0], ey = top + jy + S * eyes[i][1];
        const er = S * (0.072 + 0.012 * pulse);
        const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, er);
        eg.addColorStop(0, 'rgba(255,72,48,' + ((0.18 + 0.16 * pulse) * blink).toFixed(3) + ')');
        eg.addColorStop(0.45, 'rgba(210,26,20,' + (0.11 * blink).toFixed(3) + ')');
        eg.addColorStop(1, 'rgba(120,0,0,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';

      // ⑥ 어두운 비네트 — 귀퉁이로 갈수록 검게
      const vg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.20,
                                          W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.62, 'rgba(0,0,0,.40)');
      vg.addColorStop(1, 'rgba(0,0,0,.95)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);

      // E2E 상태 노출
      if (global.__EO_SAW) {
        global.__EO_SAW.jawOpen = Number(this.jawOpen.toFixed(3));
        global.__EO_SAW.jawPx = Number(openPx.toFixed(1));
        global.__EO_SAW.jawY = Math.round(jawY);
        global.__EO_SAW.jawMax = Math.round(S * this.JAW_MAX);
        global.__EO_SAW.jawBox = { x0: this.JAW_X0, x1: this.JAW_X1, y0: this.JAW_Y0, y1: this.JAW_Y1 };
        global.__EO_SAW.speaking = this.speaking;
      }
    },

    /* ---------- 사진 로딩 전·실패 시 폴백 — 예전 도형 삐에로 ---------- */
    drawFallback(t) {
      const ctx = this.ctx, W = this.W, H = this.H;
      const cx = W * 0.5, cy = H * 0.42, R = Math.min(W, H) * 0.27;
      for (let i = 7; i >= 0; i--) {
        const rr = R * (i / 7 + 0.02);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? '#c4161c' : '#8a0a12';
        ctx.fill();
      }
      const spin = t * 0.9;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spin);
      ctx.globalAlpha = 0.5;
      for (let a = 0; a < 6; a++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a0 = (a / 6) * Math.PI * 2;
        ctx.arc(0, 0, R, a0, a0 + 0.42);
        ctx.closePath();
        ctx.fillStyle = a % 2 === 0 ? '#f3e9d8' : '#3a0308';
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
      const faceR = R * 0.52;
      ctx.beginPath(); ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(246,238,224,.94)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx - faceR * 0.55, cy + faceR * 0.18, faceR * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = '#c4161c'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx + faceR * 0.55, cy + faceR * 0.18, faceR * 0.22, 0, Math.PI * 2);
      ctx.fill();
      const blink = Math.sin(t * 1.7) > 0.94 ? 0.18 : 1;
      ctx.fillStyle = '#10060a';
      ctx.beginPath(); ctx.ellipse(cx - faceR * 0.34, cy - faceR * 0.22, faceR * 0.12, faceR * 0.12 * blink, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + faceR * 0.34, cy - faceR * 0.22, faceR * 0.12, faceR * 0.12 * blink, 0, 0, Math.PI * 2); ctx.fill();
      const mouth = this.phase === 'speak' ? (0.25 + 0.75 * Math.abs(Math.sin(t * 7.5))) : 0.18;
      ctx.beginPath();
      ctx.ellipse(cx, cy + faceR * 0.42, faceR * 0.3, faceR * 0.16 * (0.6 + mouth), 0, 0, Math.PI * 2);
      ctx.fillStyle = '#25050a'; ctx.fill();
      if (global.__EO_SAW) {
        global.__EO_SAW.jawOpen = Number(this.jawOpen.toFixed(3));
        global.__EO_SAW.jawPx = Number((this.jawOpen * Math.min(W, H) * 0.27 * 0.115).toFixed(1));
      }
    },

    /* ---------- CRT/VHS — 주사선·그레인·롤링 밴드·트래킹 노이즈 ---------- */
    drawVhs(t) {
      const ctx = this.ctx, W = this.W, H = this.H;

      // 주사선
      ctx.fillStyle = 'rgba(0,0,0,.17)';
      for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = 'rgba(210,220,235,.026)';
      for (let y = 1; y < H; y += 3) ctx.fillRect(0, y, W, 1);

      // 아래로 흐르는 롤링 밴드
      const bandY = ((t * 46) % (H + 160)) - 80;
      const band = ctx.createLinearGradient(0, bandY - 60, 0, bandY + 60);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.5, 'rgba(200,205,215,.032)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, bandY - 60, W, 120);

      // 트래킹 노이즈 — 가끔 지나가는 밝은 줄
      if (Math.random() < 0.07) {
        ctx.fillStyle = 'rgba(190,196,206,' + (0.03 + Math.random() * 0.05).toFixed(3) + ')';
        ctx.fillRect(0, Math.random() * H, W, 1 + Math.random() * 2);
      }

      // 그레인
      ctx.globalAlpha = 0.05;
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = Math.random() < 0.22 ? '#b9aeb0' : '#d7d9de';
        ctx.fillRect(Math.random() * W, Math.random() * H, 1.3, 1.3);
      }
      ctx.globalAlpha = 1;

      // 미세한 플리커 + 차가운 녹청 기운
      ctx.globalAlpha = 0.032 + 0.028 * Math.abs(Math.sin(t * 9.1)) + Math.random() * 0.012;
      ctx.fillStyle = '#0d2026';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;

      // 아주 가끔 화면이 어두워지는 테이프 흔들림
      if (Math.random() < 0.02) {
        ctx.fillStyle = 'rgba(0,0,0,' + (0.10 + Math.random() * 0.18).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    },

    stop(silent) {
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      const n = this.node;
      this.node = null;
      this.cv = null;
      this.ctx = null;
      this.phase = 'idle';
      this.speaking = false;
      this.glitching = false;
      this.jawOpen = 0;
      this.jawTarget = 0;
      this.clipEnv = null;
      this.clipAt = 0;
      this.speakSeq++;
      if (this.tapeNode) { try { this.tapeNode.g.disconnect(); } catch (e) { /* 무시 */ } this.tapeNode = null; }
      if (n) { try { n.remove(); } catch (e) { /* 무시 */ } }
      document.querySelectorAll('.fx-saw').forEach((x) => { try { x.remove(); } catch (e) { /* 무시 */ } });
      if (!silent) { try { Glitch.stop(); } catch (e) { /* 무시 */ } }
      if (global.__EO_SAW) global.__EO_SAW.active = false;
      try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
      return !!n;
    }
  };

  /* ================= 👁️ CCTV 빈 허공 생체감지 (가짜 AI) ================= */

  const Cctv = {
    box: null,
    timer: 0,
    on: false,
    spots: [
      { x: 8, y: 9, w: 22, h: 26 },     // 천장 왼쪽 구석
      { x: 70, y: 7, w: 20, h: 24 },    // 천장 오른쪽
      { x: 6, y: 62, w: 18, h: 24 },    // 바닥 왼쪽
      { x: 74, y: 66, w: 17, h: 22 },   // 바닥 오른쪽
      { x: 40, y: 4, w: 18, h: 16 }     // 천장 중앙 — 사람 얼굴이 있을 자리는 비운다
    ],

    start(opts) {
      opts = opts || {};
      if (!this.box) {
        const n = document.createElement('div');
        n.className = 'tv-cctv';
        n.setAttribute('aria-hidden', 'true');
        // 실제 장소 사진 위에 CCTV 주사선·추적 박스를 얹는다 (빈 허공이 진짜 복도처럼 보이게)
        const ph = document.createElement('img');
        ph.className = 'cctv-photo';
        ph.alt = '';
        ph.setAttribute('aria-hidden', 'true');
        ph.draggable = false;
        ph.src = assetUrl(opts.scene || SCENE_BG.dark_tunnel);
        const fr = document.createElement('div');
        fr.className = 'cctv-frame';
        const tag = document.createElement('div');
        tag.className = 'cctv-tag';
        tag.innerHTML = '<b>● REC</b><span>AI THERMAL · 98.4%</span>';
        const label = document.createElement('div');
        label.className = 'cctv-label';
        label.innerHTML = '<b>생체 감지: 1명 (98.4%)</b><span>UNKNOWN ENTITY</span>';
        const scan = document.createElement('div');
        scan.className = 'cctv-scan';
        const grid = document.createElement('div');
        grid.className = 'cctv-grid';
        fr.appendChild(tag);
        fr.appendChild(label);
        n.appendChild(ph);
        n.appendChild(grid);
        n.appendChild(fr);
        n.appendChild(scan);
        document.body.appendChild(n);
        fillViewport(n);
        this.box = n;
      }
      this.box.hidden = false;
      this.on = true;
      this.place(opts.spot === undefined ? 0 : opts.spot);
      clearInterval(this.timer);
      this.timer = setInterval(() => {
        if (!this.on) return;
        // 미세하게 흔들리는 추적 박스 — 빈 허공을 계속 쫓는다
        const fr = this.box && this.box.querySelector('.cctv-frame');
        if (!fr) return;
        const jx = (Math.random() - 0.5) * 1.6;
        const jy = (Math.random() - 0.5) * 1.6;
        fr.style.transform = 'translate(' + jx.toFixed(2) + '%, ' + jy.toFixed(2) + '%)';
      }, 900);
      global.__EO_CCTV = { active: true, at: Date.now(), label: '생체 감지: 1명 (98.4%)', entity: 'UNKNOWN ENTITY', spot: opts.spot === undefined ? 0 : opts.spot, scene: (opts.scene || SCENE_BG.dark_tunnel) };
      return true;
    },

    place(i) {
      if (!this.box) return;
      const s = this.spots[(Number(i) || 0) % this.spots.length];
      const fr = this.box.querySelector('.cctv-frame');
      if (!fr) return;
      fr.style.left = s.x + '%';
      fr.style.top = s.y + '%';
      fr.style.width = s.w + '%';
      fr.style.height = s.h + '%';
    },

    stop() {
      this.on = false;
      clearInterval(this.timer);
      this.timer = 0;
      if (this.box) { try { this.box.remove(); } catch (e) { /* 무시 */ } }
      this.box = null;
      if (global.__EO_CCTV) global.__EO_CCTV.active = false;
      return true;
    }
  };

  /* ================= 👣 점점 다가오는 실루엣 (TV) ================= */

  const Silhouette = {
    node: null,
    cv: null,
    ctx: null,
    step: 0,
    photo: null,
    photoReady: false,

    // 실제 장소 사진(어두운 터널)을 배경으로 쓴다 — 로드 전에는 그림 복도로 그린다
    ensurePhoto() {
      if (this.photo) return this.photo;
      const img = new Image();
      img.decoding = 'async';
      img.alt = '';
      img.onload = () => {
        this.photoReady = !!(img.naturalWidth && img.naturalHeight);
        if (this.step) this.draw(this.step);
        if (global.__EO_TV_SILHOUETTE) global.__EO_TV_SILHOUETTE.photo = this.photoReady;
      };
      img.onerror = () => { this.photoReady = false; };
      img.src = assetUrl(SCENE_BG.dark_tunnel);
      this.photo = img;
      return img;
    },

    init() {
      if (this.node) return;
      const n = document.createElement('div');
      n.className = 'tv-sil';
      n.setAttribute('aria-hidden', 'true');
      const cv = document.createElement('canvas');
      cv.className = 'tv-sil-canvas';
      n.appendChild(cv);
      document.body.appendChild(n);
      fillViewport(n);
      this.node = n;
      this.cv = cv;
      this.ctx = cv.getContext('2d');
      this.resize();
      this.ensurePhoto();
    },

    resize() {
      if (!this.cv) return;
      const dpr = Math.min(2, Math.max(1, global.devicePixelRatio || 1));
      const W = Math.max(320, global.innerWidth || 360);
      const H = Math.max(240, global.innerHeight || 720);
      this.W = W; this.H = H; this.dpr = dpr;
      this.cv.width = Math.round(W * dpr);
      this.cv.height = Math.round(H * dpr);
    },

    set(step) {
      if (!this.node) this.init();
      this.step = Math.max(0, Math.min(5, Number(step) || 0));
      if (this.step === 0) { this.hide(); return; }
      this.node.hidden = false;
      this.draw(this.step);
      global.__EO_TV_SILHOUETTE = {
        active: true, step: this.step,
        scale: [0, 0.16, 0.3, 0.48, 0.76, 1.18][this.step],
        at: Date.now(), scene: 'corridor',
        photo: !!this.photoReady, bg: this.photoReady ? SCENE_BG.dark_tunnel : ''
      };
    },

    // 사진 배경 — cover 로 꿉 채우고, 어둡게 깔아 실루엣이 묻히지 않게 한다
    drawPhotoBg(img, W, H) {
      const ctx = this.ctx;
      const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s, dh = ih * s;
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.fillStyle = 'rgba(3,4,7,.66)';
      ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,.34)');
      g.addColorStop(0.5, 'rgba(0,0,0,.04)');
      g.addColorStop(1, 'rgba(0,0,0,.42)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },

    hide() {
      if (this.node) this.node.hidden = true;
      this.step = 0;
      if (global.__EO_TV_SILHOUETTE) global.__EO_TV_SILHOUETTE.active = false;
    },

    // 어두운 학교 복도 — 원근 소실점으로 이어지는 복도와, 단계마다 커지는 실루엣
    draw(step) {
      const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr;
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const horizon = H * 0.44;
      const cx = W / 2;

      // ① 실제 장소 사진이 있으면 그것을 꿉 채워 배경으로 (없으면 그림 복도)
      const photo = this.photoReady ? this.photo : null;
      if (photo) this.drawPhotoBg(photo, W, H);

      if (!photo) {
      // 벽(위) · 바닥(아래) — 아주 어두운 회색빛 복도
      const wall = ctx.createLinearGradient(0, 0, 0, horizon);
      wall.addColorStop(0, '#05070b');
      wall.addColorStop(1, '#181d27');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, W, horizon);
      const floor = ctx.createLinearGradient(0, horizon, 0, H);
      floor.addColorStop(0, '#1b212b');
      floor.addColorStop(0.45, '#0c1017');
      floor.addColorStop(1, '#05070a');
      ctx.fillStyle = floor;
      ctx.fillRect(0, horizon, W, H - horizon);

      // 원근 복도 선
      ctx.strokeStyle = 'rgba(150,170,205,.22)';
      ctx.lineWidth = 1.2;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.02, horizon);
        ctx.lineTo(cx + side * W * 0.62, H);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.02, horizon);
        ctx.lineTo(cx + side * W * 0.62, 0);
        ctx.stroke();
      });
      // 바닥 타일 가로줄 (원근 간격)
      for (let i = 1; i <= 7; i++) {
        const k = Math.pow(i / 7, 2.1);
        const y = horizon + (H - horizon) * k;
        ctx.globalAlpha = Math.max(0.05, 0.34 - k * 0.2);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 양옆 사물함/교실 문 (원근)
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 4; i++) {
          const k = i / 4;
          const near = 0.66 - k * 0.5;
          const far = near - 0.1;
          const x1 = cx + side * W * near;
          const x2 = cx + side * W * far;
          const yTop = horizon - H * (0.34 - k * 0.24);
          const yBot = horizon + H * (0.36 - k * 0.26);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(32,40,53,.9)' : 'rgba(22,28,38,.92)';
          ctx.fillRect(Math.min(x1, x2), yTop, Math.abs(x1 - x2), yBot - yTop);
          ctx.strokeStyle = 'rgba(140,160,195,.2)';
          ctx.strokeRect(Math.min(x1, x2) + 0.5, yTop + 0.5, Math.max(1, Math.abs(x1 - x2) - 1), yBot - yTop - 1);
        }
      }

      // 복도 끝 문 + 문틈 빛
      const dw = W * 0.075, dh = H * 0.16;
      ctx.fillStyle = '#0a0d13';
      ctx.fillRect(cx - dw / 2, horizon - dh * 0.72, dw, dh);
      ctx.strokeStyle = 'rgba(190,210,235,.34)';
      ctx.strokeRect(cx - dw / 2 + 0.5, horizon - dh * 0.72 + 0.5, dw - 1, dh - 1);
      const gap = ctx.createLinearGradient(cx, horizon - dh * 0.7, cx, horizon + dh * 0.6);
      gap.addColorStop(0, 'rgba(220,232,255,.12)');
      gap.addColorStop(1, 'rgba(220,232,255,0)');
      ctx.fillStyle = gap;
      ctx.fillRect(cx - dw * 0.07, horizon - dh * 0.72, dw * 0.14, dh * 1.4);

      // 천장 형광등 + 바닥 빛웅덩이
      for (let i = 0; i < 3; i++) {
        const y = horizon - H * (0.06 + i * 0.1);
        const w = W * (0.07 + i * 0.05);
        const g = ctx.createLinearGradient(cx - w / 2, y, cx + w / 2, y);
        g.addColorStop(0, 'rgba(200,220,245,0)');
        g.addColorStop(0.5, 'rgba(210,228,250,.3)');
        g.addColorStop(1, 'rgba(200,220,245,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - w / 2, y - 2, w, 4);
      }
      const poolY = horizon + (H - horizon) * 0.24;
      const pool = ctx.createRadialGradient(cx, poolY, 4, cx, poolY, W * 0.26);
      pool.addColorStop(0, 'rgba(190,210,240,.12)');
      pool.addColorStop(1, 'rgba(190,210,240,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(0, horizon, W, H - horizon);
      }

      // 실루엣 — 단계마다 커지며 코앞까지
      const scale = [0, 0.16, 0.3, 0.48, 0.76, 1.18][step] || 0.16;
      const bodyH = H * 0.62 * scale;
      const bodyW = bodyH * 0.42;
      const fx = W * 0.5;
      const bottom = horizon + (H - horizon) * (0.26 + scale * 0.46);
      // 복도 빛에 역광으로 생기는 옅은 후광
      const halo = ctx.createRadialGradient(fx, bottom - bodyH * 0.55, bodyH * 0.1, fx, bottom - bodyH * 0.55, bodyH * 0.8);
      halo.addColorStop(0, 'rgba(150,170,200,.16)');
      halo.addColorStop(1, 'rgba(150,170,200,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(fx - bodyH, bottom - bodyH * 1.35, bodyH * 2, bodyH * 1.5);

      ctx.save();
      ctx.fillStyle = '#010204';
      // 머리
      ctx.beginPath();
      ctx.ellipse(fx, bottom - bodyH * 0.88, bodyW * 0.28, bodyH * 0.105, 0, 0, Math.PI * 2);
      ctx.fill();
      // 목
      ctx.fillRect(fx - bodyW * 0.09, bottom - bodyH * 0.83, bodyW * 0.18, bodyH * 0.07);
      // 몸통 — 어깨에서 아래로 퍼지는 긴 옷
      ctx.beginPath();
      ctx.moveTo(fx - bodyW * 0.16, bottom - bodyH * 0.79);
      ctx.quadraticCurveTo(fx - bodyW * 0.5, bottom - bodyH * 0.58, fx - bodyW * 0.44, bottom);
      ctx.lineTo(fx + bodyW * 0.44, bottom);
      ctx.quadraticCurveTo(fx + bodyW * 0.5, bottom - bodyH * 0.58, fx + bodyW * 0.16, bottom - bodyH * 0.79);
      ctx.closePath();
      ctx.fill();
      // 긴 팔
      ctx.strokeStyle = '#010204';
      ctx.lineWidth = Math.max(2, bodyW * 0.13);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx - bodyW * 0.28, bottom - bodyH * 0.7);
      ctx.quadraticCurveTo(fx - bodyW * 0.52, bottom - bodyH * 0.4, fx - bodyW * 0.4, bottom - bodyH * 0.04);
      ctx.moveTo(fx + bodyW * 0.28, bottom - bodyH * 0.7);
      ctx.quadraticCurveTo(fx + bodyW * 0.52, bottom - bodyH * 0.4, fx + bodyW * 0.4, bottom - bodyH * 0.04);
      ctx.stroke();
      // 눈 — 가까울수록 붉은 두 점
      if (step >= 3) {
        ctx.fillStyle = 'rgba(230,40,52,' + Math.min(0.95, 0.4 + step * 0.1) + ')';
        const ey = bottom - bodyH * 0.885;
        const er = Math.max(1.5, bodyW * 0.045);
        ctx.beginPath(); ctx.arc(fx - bodyW * 0.085, ey, er, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(fx + bodyW * 0.085, ey, er, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 비네트 + 그레인
      const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.2, W / 2, H * 0.55, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,.9)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.055;
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);
      }
      ctx.globalAlpha = 1;
    }
  };

  /* ================= 🪫 가짜 배터리 1% · 강제 종료 트랩 ================= */

  const BatteryDie = {
    node: null,
    timers: [],

    on(opts) {
      opts = opts || {};
      this.off(true);
      const n = document.createElement('div');
      n.className = 'fx fx-battery';
      n.setAttribute('role', 'alertdialog');
      n.setAttribute('aria-label', '배터리 부족');
      const card = document.createElement('div');
      card.className = 'bat-card';
      const ic = document.createElement('div');
      ic.className = 'bat-ic';
      ic.textContent = '🪫';
      const h = document.createElement('h3');
      h.className = 'bat-h';
      h.textContent = '배터리 부족';
      const p = document.createElement('p');
      p.className = 'bat-t';
      p.innerHTML = '잔여 <b>1%</b> — <b class="bat-sec">3초 후</b> 전원이 꺼집니다';
      const cnt = document.createElement('div');
      cnt.className = 'bat-count';
      cnt.textContent = '3';
      const spin = document.createElement('div');
      spin.className = 'bat-spin';
      spin.hidden = true;
      spin.innerHTML = '<i></i><span>전원을 끄는 중…</span>';
      const hint = document.createElement('div');
      hint.className = 'bat-hint';
      hint.textContent = '충전기를 연결하세요';
      card.appendChild(ic);
      card.appendChild(h);
      card.appendChild(p);
      card.appendChild(cnt);
      card.appendChild(spin);
      card.appendChild(hint);
      n.appendChild(card);
      // 탭해도 꺼지지 않는다 — 관제실의 '해제'만 풀 수 있다
      n.addEventListener('click', (e) => { e.stopPropagation(); });
      n.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
      document.body.appendChild(n);
      fillViewport(n);
      this.node = n;
      const at = Date.now();
      global.__EO_BATTERY_DIE = {
        active: true, phase: 'countdown', count: 3, text: '배터리 부족', percent: 1,
        message: '배터리 부족 · 잔여 1% — 3초 후 전원이 꺼집니다', persistent: true, at: at
      };
      global.__EO_LAST_FX = 'battery_die';
      this.timers = [];
      const stepMs = Math.max(300, Number(opts.stepMs) || 900);
      [3, 2, 1].forEach((num, i) => {
        this.timers.push(setTimeout(() => {
          cnt.textContent = String(num);
          if (global.__EO_BATTERY_DIE) { global.__EO_BATTERY_DIE.count = num; }
        }, i * stepMs));
      });
      this.timers.push(setTimeout(() => {
        // 3 → 2 → 1 → 꺼짐 스피너 → 완전 검은 화면
        if (global.__EO_BATTERY_DIE) global.__EO_BATTERY_DIE.phase = 'shutdown';
        cnt.hidden = true;
        p.hidden = true;
        hint.hidden = true;
        spin.hidden = false;
        n.classList.add('dead');
        if (global.__EO_BATTERY_DIE) { global.__EO_BATTERY_DIE.phase = 'black'; global.__EO_BATTERY_DIE.blackAt = Date.now(); }
      }, stepMs * 3 + 260));
      return true;
    },

    off(silent) {
      this.timers.forEach((id) => clearTimeout(id));
      this.timers = [];
      const n = this.node;
      this.node = null;
      if (n) { try { n.remove(); } catch (e) { /* 무시 */ } }
      document.querySelectorAll('.fx-battery').forEach((x) => { try { x.remove(); } catch (e) { /* 무시 */ } });
      if (global.__EO_BATTERY_DIE) global.__EO_BATTERY_DIE.active = false;
      return !!n;
    },

    isOn() { return !!this.node && this.node.isConnected; }
  };

  const Visual = {
    flash(layer) {
      if (!layer) return;
      const n = document.createElement('div');
      n.className = 'fx fx-flash';
      layer.appendChild(n);
      setTimeout(() => n.remove(), 1500);
      global.__EO_LAST_FX = 'flash';
    },

    // ⬛ 암전 — 글씨 없는 완전한 검은 화면 (ms 0 이면 해제할 때까지 유지)
    blackout(layer, ms) { return Blackout.on(layer, ms); },
    blackoutOff() { return Blackout.off(); },
    blackoutOn() { return Blackout.isOn(); },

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

    // 👻 소음 초과 — 귀신 문 두드림 GIF 풀스크린 (탭하면 닫힘 · 기본 4.5초)
    noiseScare(layer, ms) { return NoiseScare.on(layer, ms); },
    noiseScareOff() { return NoiseScare.off(); },
    noiseScareOn() { return NoiseScare.isOn(); },

    // 🔇 정지 · clearAll — 글리치·암전·소음 연출을 포함한 모든 연출을 즉시 걷어낸다
    clearAll(layer) {
      Glitch.stop();
      Blackout.off();
      NoiseScare.off();
      GhostArt.off();
      Saw.stop();
      Cctv.stop();
      Silhouette.hide();
      BatteryDie.off();
      clearFx(layer);
    },

    // ⚡ 번개 / 형광등 섬광 (single · double · flicker) + 지원 기기 손전등
    strobe(layer, pattern, stream) {
      const host = layer || document.body;
      clearFx(host, '.fx-strobe');
      const n = document.createElement('div');
      n.className = 'fx fx-strobe';
      host.appendChild(n);
      const pat = pattern || 'single';
      const seq = pat === 'double' ? [[0, 120], [380, 160]]
        : pat === 'flicker' ? [[0, 80], [150, 60], [400, 90], [900, 120]]
          : [[0, 100]];
      const torch = (on) => setTorch(stream, on);
      seq.forEach((step) => {
        setTimeout(() => { n.style.opacity = '1'; torch(true); }, step[0]);
        setTimeout(() => { n.style.opacity = '0'; torch(false); }, step[0] + step[1]);
      });
      const last = seq[seq.length - 1];
      setTimeout(() => {
        n.style.opacity = '0';
        torch(false);
        n.remove();
      }, last[0] + last[1] + 600);
      global.__EO_LAST_STROBE = pat;
      global.__EO_LAST_FX = 'strobe';
      return true;
    },

    panicBanner(text) {
      const prev = document.querySelectorAll('.panic-banner');
      prev.forEach((n) => n.remove());
      const n = document.createElement('div');
      n.className = 'panic-banner';
      n.textContent = text || '🛑 비상 정지 (PANIC)';
      document.body.appendChild(n);
      setTimeout(() => n.classList.add('out'), 2600);
      setTimeout(() => n.remove(), 3400);
    },

    // 🛑 비상 정지 때 방 불을 켠 것처럼 화면을 하얗게 밝힌다
    panicLights(text) {
      const prev = document.querySelectorAll('.panic-lights');
      prev.forEach((n) => n.remove());
      const n = document.createElement('div');
      n.className = 'panic-lights';
      const card = document.createElement('div');
      card.className = 'panic-lights-card';
      card.textContent = text || '🛑 비상 정지 · 불 켜기';
      n.appendChild(card);
      document.body.appendChild(n);
      setTimeout(() => n.classList.add('out'), 4800);
      setTimeout(() => n.remove(), 6000);
    },

    // 📺 고퀄리티 디지털·CRT 글리치 → 퍽 꺼지는 암전 (탭하면 즉시 종료)
    glitch(layer) { return Glitch.start(layer); },
    glitchStop() { return Glitch.stop(); },
    glitchOn() { return !!Glitch.running; },

    // 🚨 단체 호출 배너 — 어느 화면(관제실·스태프·폰·TV)에서든 전체 화면 배너 + 플래시
    pageAll(from) {
      const who = String(from == null ? '' : from).trim() || '전체';
      const prev = document.querySelectorAll('.page-all');
      prev.forEach((n) => n.remove());
      const n = document.createElement('div');
      n.className = 'page-all';
      const card = document.createElement('div');
      card.className = 'page-all-card';
      const b = document.createElement('b');
      b.textContent = '🚨 ' + who + ' 전체 호출!';
      const s = document.createElement('span');
      s.textContent = '전 기기 알람 · 탭하면 닫힙니다';
      card.appendChild(b);
      card.appendChild(s);
      n.appendChild(card);
      n.addEventListener('click', () => n.remove());
      document.body.appendChild(n);
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 600);
      setTimeout(() => n.remove(), 8000);
      global.__EO_LAST_FX = 'page_all';
      return true;
    },

    /* ---------- 👻 귀신 화면 송출 (7종) ---------- */
    ghost(layer, kind, opts) { return GhostArt.show(layer, kind, opts); },
    ghostOff() { return GhostArt.off(); },
    ghostOn() { return GhostArt.isOn(); },
    ghosts() { return GhostArt.list(); },

    /* ---------- 🤡 쏘우(SAW) 오프닝 ---------- */
    saw(opts) { return Saw.start(opts); },
    sawSpeak(text, opts) { return Saw.speak(text, opts); },
    sawVoice(opts) { return Saw.voice(opts); },
    sawClip(b64, mime, opts) { return Saw.clip(b64, mime, opts); },
    sawGlitch(opts) { return Saw.glitchOff(opts); },
    sawStop() { return Saw.stop(); },
    sawOn() { return !!Saw.node && Saw.node.isConnected; },
    sawState() { return Saw.state(); },

    /* ---------- 👁️ CCTV 빈 허공 생체감지 ---------- */
    cctv(on, opts) { return on === false ? Cctv.stop() : Cctv.start(opts); },
    cctvOff() { return Cctv.stop(); },
    cctvOn2() { return !!Cctv.on; },

    /* ---------- 👣 실루엣 접근 1→5단계 ---------- */
    silhouette(step) { return Silhouette.set(step); },
    silhouetteReset() { return Silhouette.hide(); },

    /* ---------- 🪫 가짜 배터리 1% ---------- */
    batteryDie(opts) { return BatteryDie.on(opts); },
    batteryDieOff() { return BatteryDie.off(); },
    batteryDieOn() { return BatteryDie.isOn(); }
  };

  /* ================= 🛑 비상 정지 (PANIC) ================= */

  const Panic = {
    // 모든 기기에서: 효과음·유튜브·TTS·연출을 즉시 강제 종료 + 상태 배너
    fire(from) {
      const who = String(from == null ? '' : from).trim() || '전체';
      global.__EO_PANIC = { from: who, at: Date.now() };
      try { Sound.stop(); } catch (e) { /* 무시 */ }
      try { if (global.EO && global.EO.Yt && global.EO.Yt.stop) global.EO.Yt.stop(); } catch (e) { /* 무시 */ }
      try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
      // 플래시·암전·힌트·단체 호출 배너·소음 연출까지 전부 지운다
      try { NoiseScare.off(); } catch (e) { /* 무시 */ }
      try { GhostArt.off(); } catch (e) { /* 무시 */ }
      try { Saw.stop(); } catch (e) { /* 무시 */ }
      try { Cctv.stop(); } catch (e) { /* 무시 */ }
      try { Silhouette.hide(); } catch (e) { /* 무시 */ }
      try { BatteryDie.off(); } catch (e) { /* 무시 */ }
      try { document.querySelectorAll('.fx, .page-all, .panic-banner').forEach((n) => n.remove()); } catch (e) { /* 무시 */ }
      try { Tension.set(0); } catch (e) { /* 무시 */ }
      try { Noise.stop(); } catch (e) { /* 무시 */ }
      Visual.panicBanner('🛑 비상 정지 (PANIC)');
      Visual.panicLights('🛑 비상 정지 · 불 켜기');
      if (global.EO && typeof global.EO.haptic === 'function') {
        try { global.EO.haptic([120, 80, 120]); } catch (e) { /* 무시 */ }
      }
      return true;
    }
  };

  /* ================= 🔆 화면 꺼짐 방지 (WakeLock) ================= */

  const Wake = {
    lock: null,
    autoBound: false,

    async request() {
      global.__EO_WAKELOCK_TRIES = (global.__EO_WAKELOCK_TRIES || 0) + 1;
      if (!('wakeLock' in navigator) || !navigator.wakeLock) {
        global.__EO_WAKELOCK = 'unsupported';
        return false;
      }
      try {
        if (this.lock && !this.lock.released) return true;
        this.lock = await navigator.wakeLock.request('screen');
        global.__EO_WAKELOCK = 'on';
        this.lock.addEventListener('release', () => { global.__EO_WAKELOCK = 'released'; this.lock = null; });
        return true;
      } catch (e) {
        global.__EO_WAKELOCK = 'fail';
        return false;
      }
    },

    release() {
      try { if (this.lock) this.lock.release(); } catch (e) { /* 무시 */ }
      this.lock = null;
    },

    // 첫 사용자 상호작용 + 화면 복귀 시 자동 재요청
    auto() {
      if (this.autoBound) return;
      this.autoBound = true;
      const go = () => { this.request(); };
      document.addEventListener('pointerdown', go, { passive: true });
      document.addEventListener('keydown', go);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.request();
      });
    }
  };

  /* ================= 🔊 스피커 연결 패널 (공용) ================= */

  function speakerPanelHTML(opts) {
    opts = opts || {};
    const arm = opts.armLabel || '🔊 스피커 연결 시작';
    const test = opts.testLabel || '🔔 스피커 테스트';
    return '' +
      '<div class="spk-panel' + (opts.cls ? ' ' + opts.cls : '') + '" data-spk="' + (opts.key || 'spk') + '">' +
        '<button type="button" class="btn btn-spk spk-arm' + (opts.armCls ? ' ' + opts.armCls : '') + '" id="' + (opts.armId || 'spkArm') + '">' +
          arm + ' <em>(필수 터치)</em></button>' +
        '<div class="spk-state-row"><i class="spk-dot"></i><span class="spk-state">대기 중</span></div>' +
        '<label class="spk-out-wrap" hidden><span class="spk-out-k">출력</span>' +
          '<select class="spk-out" aria-label="출력 스피커"></select></label>' +
        '<button type="button" class="btn btn-sm btn-ghost spk-test" id="' + (opts.testId || 'spkTest') + '">' + test + '</button>' +
      '</div>';
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // root: 셀렉터 또는 요소. opts: { onArm, testText, volume, wakeLock }
  const spkPanels = [];

  // 어느 버튼이든 오디오 잠금이 풀리면 페이지의 모든 스피커 패널 상태를 함께 갱신
  function refreshSpeakerPanels(text) {
    spkPanels.forEach((p) => {
      try { p.paint(text); } catch (e) { /* 무시 */ }
    });
    return spkPanels.length;
  }

  function bindSpeakerPanel(root, opts) {
    opts = opts || {};
    const panel = typeof root === 'string' ? document.querySelector(root) : root;
    if (!panel || panel.__eoSpk) return panel ? panel.__eoSpk : null;
    const armBtn = panel.querySelector('.spk-arm');
    const stateEl = panel.querySelector('.spk-state');
    const sel = panel.querySelector('.spk-out');
    const wrap = panel.querySelector('.spk-out-wrap');
    const testBtn = panel.querySelector('.spk-test');

    function paint(text) {
      const on = !!Sound.armed;
      panel.dataset.state = on ? 'on' : 'idle';
      if (armBtn) armBtn.classList.toggle('done', on);
      if (stateEl) stateEl.textContent = on ? (text || '✅ 연결 완료 · 원격 재생 대기 중') : '대기 중';
    }

    async function refreshOutputs() {
      if (!sel || !wrap) return;
      if (!Sound.sinkSupported()) { wrap.hidden = true; return; }
      const list = await Sound.listOutputs();
      wrap.hidden = false;
      sel.innerHTML = '<option value="">기본 스피커</option>' +
        list.map((d) => '<option value="' + escHtml(d.id) + '">' + escHtml(d.label) + '</option>').join('');
      if (Sound.outputId) sel.value = Sound.outputId;
    }

    if (armBtn) {
      armBtn.addEventListener('click', async () => {
        paint('연결 중…');
        const ok = await Sound.arm();
        if (ok && opts.volume !== undefined) Sound.setVolume(opts.volume);
        if (opts.wakeLock !== false) Wake.request();
        paint(ok ? '✅ 연결 완료 · 원격 재생 대기 중' : '잠금 해제 실패 · 다시 탭해 주세요');
        if (typeof opts.onArm === 'function') { try { opts.onArm(ok); } catch (e) { /* 무시 */ } }
        refreshOutputs();
      });
    }
    if (testBtn) {
      testBtn.addEventListener('click', () => {
        Sound.testSpeaker(opts.testText || '스피커 테스트');
        refreshSpeakerPanels('✅ 연결 완료 · 원격 재생 대기 중');
      });
    }
    if (sel) {
      sel.addEventListener('change', () => {
        Sound.setOutput(sel.value);
        if (global.EO && global.EO.toast) global.EO.toast(sel.value ? '출력 스피커를 바꿨어요' : '기본 스피커로 바꿨어요');
      });
    }
    refreshOutputs();
    paint();
    panel.__eoSpk = { paint, refreshOutputs, panel };
    spkPanels.push(panel.__eoSpk);
    return panel.__eoSpk;
  }

  const Alarm = {
    // 모든 기기(관제실·스태프·폰·TV)에서 동일하게: 사이렌 + 알림음 2회 + 배너 + 진동
    fire(from) {
      const who = String(from == null ? '' : from).trim() || '전체';
      global.__EO_PAGE_ALL = { from: who, at: Date.now() };
      try {
        Sound.build();
        Sound.play('siren', { volume: 1 });
        setTimeout(() => { try { Sound.play('chime', { volume: 1 }); } catch (e) { /* 무시 */ } }, 1150);
      } catch (e) { /* 무시 */ }
      Visual.pageAll(who);
      if (global.EO && typeof global.EO.haptic === 'function') {
        try { global.EO.haptic([90, 60, 90, 60, 140]); } catch (e) { /* 무시 */ }
      }
      return true;
    }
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
      if (this.apiState === 'failed') {
        this.setState('offline');
        if (cb) cb(new Error('api-failed'));
        return;
      }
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
      s.onerror = () => { this.apiState = 'failed'; this.setState('offline'); this.flush(new Error('api-failed')); };
      document.head.appendChild(s);
      // 6초 안에 API가 준비되지 않으면 offline으로 명확히 알린다
      setTimeout(() => {
        if (this.apiState !== 'loading') return;
        if (global.YT && global.YT.Player) { this.apiState = 'ready'; this.flush(null); }
        else {
          this.apiState = 'failed';
          this.setState('offline');
          this.flush(new Error('api-failed'));
        }
      }, 6000);
    },

    ensureHost() {
      if (!this.host) return null;
      this.host.hidden = false;
      // iOS Safari는 IFrame 플레이어가 화면에 보이는 크기(>200px)로 있어야 초기화된다
      this.host.style.opacity = '1';
      this.host.style.pointerEvents = 'auto';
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
              this.bufferRetry = false;
              this.applyVolume();
              try { this.player.playVideo(); } catch (e) { /* 무시 */ }
              this.scheduleCheck(1500);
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
      else if (d === 0) {
        this.setState('stopped');
        // 영상이 끝나면 미니 플레이어를 닫아 TV/타이머 화면으로 깔끔하게 복귀
        if (this.host) this.host.hidden = true;
        if (this.badge) this.badge.hidden = true;
      }
    },

    scheduleCheck(ms) {
      clearTimeout(this.checkTimer);
      this.checkTimer = setTimeout(() => this.checkBlocked(), ms || 1600);
    },

    playerState() {
      if (!this.ready || !this.player) return -9;
      try { return this.player.getPlayerState(); } catch (e) { return -9; }
    },

    // iOS 자동재생 정책으로 멈춰 있으면 배지를 띄운다
    checkBlocked() {
      const ps = this.playerState();
      if (ps === 1) { this.setState('playing'); return; }
      // 버퍼링(3)은 네트워크 지연일 수 있으니 한 번만 더 기다린다
      if (ps === 3 && !this.bufferRetry) {
        this.bufferRetry = true;
        this.scheduleCheck(1500);
        return;
      }
      this.bufferRetry = false;
      if (ps === 2) { this.setState('paused'); return; }
      if (ps === 0) { this.setState('stopped'); return; }
      this.setState('blocked');
    },

    play(id) {
      id = id || this.videoId;
      if (!id) { EO.toast('유튜브 링크를 먼저 넣어 주세요'); return false; }
      this.videoId = id;
      this.bufferRetry = false;
      this.calls.push({ fn: 'play', id });
      // 정지로 숨겨둔 미리보기를 다시 띄운다 (숨겨지면 iOS는 플레이어를 재생하지 않는다)
      this.ensureHost();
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
        this.scheduleCheck(1500);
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
      this.bufferRetry = false;
      if (!this.player) { this.play(this.videoId); return; }
      this.ensureHost();
      try {
        this.player.unMute();
        this.applyVolume();
        this.player.playVideo();
      } catch (e) { /* 무시 */ }
      this.setState('playing');
      this.scheduleCheck(1500);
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

    async start(opts) {
      opts = opts || {};
      if (this.active) return false;
      if (!this.supported()) return false;
      if (!this.stream) {
        recordSession();   // 🎙 마이크를 열기 직전에 input 가능한 세션으로 올린다
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({
            audio: opts.audio || { echoCancellation: true, noiseSuppression: true }
          });
        } catch (e) {
          micError('radio', e);
          if (!sessionBusy()) playbackSession();
          return false;
        }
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
      const maxMs = Math.max(1000, Math.min(60000, Number(opts.maxMs) || this.maxMs));
      this.timer = setTimeout(() => this.stop(), maxMs);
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
      if (!sessionBusy()) playbackSession();   // 녹음이 끝났으니 재생 세션으로 복구
      if (typeof this.onDone === 'function') { try { this.onDone(this.last); } catch (e) { /* 무시 */ } }
    }
  };

  /* ================= 💬 대화방 저장 (localStorage) ================= */

  const Chat = {
    voice: {},        // 세션 내 음성 재생용 (id → base64). 저장되지 않는다

    key(room) { return 'eo_chat_' + String(room || 'ROOM'); },

    slim(e) { const c = Object.assign({}, e); delete c.data; return c; },

    all(room) {
      try {
        const raw = localStorage.getItem(this.key(room));
        if (!raw) return [];
        const list = JSON.parse(raw);
        return Array.isArray(list) ? list : [];
      } catch (e) { return []; }
    },

    save(room, list) {
      const out = (list || []).map((e) => this.slim(e)).slice(-100);
      try { localStorage.setItem(this.key(room), JSON.stringify(out)); } catch (e) { /* 무시 */ }
      return out;
    },

    add(room, entry) {
      const e = Object.assign({
        id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        at: Date.now()
      }, entry || {});
      if (e.data) this.voice[e.id] = e.data;
      const list = this.all(room);
      if (!list.some((x) => x.id === e.id)) list.push(this.slim(e));
      list.sort((a, b) => (a.at || 0) - (b.at || 0));
      this.save(room, list);
      return e;
    },

    merge(room, items) {
      if (!items || !items.length) return 0;
      const list = this.all(room);
      const seen = {};
      list.forEach((x) => { if (x && x.id) seen[x.id] = true; });
      let added = 0;
      items.forEach((raw) => {
        if (!raw || !raw.id || seen[raw.id]) return;
        list.push(this.slim(raw));
        seen[raw.id] = true;
        added++;
      });
      if (added) {
        list.sort((a, b) => (a.at || 0) - (b.at || 0));
        this.save(room, list);
      }
      return added;
    },

    // 최신 n개 (최신이 앞)
    recent(room, n) { return this.all(room).slice(-(n || 12)).reverse(); },

    clear(room) { try { localStorage.removeItem(this.key(room)); } catch (e) { /* 무시 */ } }
  };

  /* ================= 🩺 기기 헬스체크 (배터리 · 오디오 · 마이크 · MQTT) =================
     * 배터리는 지원하는 브라우저(안드로이드 크롬 · PC)만 사실대로 보고하고,
     * iOS 사파리처럼 Battery API 가 없는 곳은 가짜 % 없이 '미지원(iOS)'으로 표기한다. */

  function isIOS() {
    try {
      const ua = String((global.navigator && global.navigator.userAgent) || '');
      if (/iPad|iPhone|iPod/.test(ua)) return true;
      // iPadOS 13+ 는 맥으로 보인다 (터치 지원 + 맥 플랫폼)
      return /Macintosh/.test(ua) && !!(global.navigator && global.navigator.maxTouchPoints > 1);
    } catch (e) { return false; }
  }

  function platformName() {
    const ua = String((global.navigator && global.navigator.userAgent) || '');
    if (isIOS()) return 'iOS';
    if (/Android/i.test(ua)) return 'Android';
    if (/Macintosh/i.test(ua)) return 'macOS';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Linux/i.test(ua)) return 'Linux';
    return 'unknown';
  }

  const Health = {
    lastBattery: null,

    async battery() {
      if (!(global.navigator && typeof global.navigator.getBattery === 'function')) {
        return {
          supported: false, platform: platformName(),
          note: isIOS() ? '미지원(iOS)' : '미지원', text: isIOS() ? '미지원(iOS)' : '미지원',
          level: null, charging: null
        };
      }
      try {
        const b = await global.navigator.getBattery();
        const out = {
          supported: true, platform: platformName(), note: '',
          level: Math.round((b.level || 0) * 100), charging: !!b.charging
        };
        out.text = out.level + '%' + (out.charging ? ' ⚡충전' : '');
        this.lastBattery = out;
        return out;
      } catch (e) {
        return { supported: false, platform: platformName(), note: 'fail', text: '읽기 실패', level: null, charging: null };
      }
    },

    async mic() {
      try {
        if (!(global.navigator && global.navigator.permissions && global.navigator.permissions.query)) {
          return { state: 'unknown', supported: false };
        }
        const st = await global.navigator.permissions.query({ name: 'microphone' });
        return { state: st && st.state ? st.state : 'unknown', supported: true };
      } catch (e) {
        return { state: 'unknown', supported: false };
      }
    },

    audio() {
      let web = null;
      try { web = Sound.webAudioState(); } catch (e) { web = null; }
      const total = Object.keys(CUSTOM_SFX).length;
      let loaded = 0;
      Object.keys(CUSTOM_SFX).forEach((n) => {
        const r = Sound.custom && Sound.custom[n];
        if (r && r.buffer) loaded++;
      });
      return {
        state: web ? web.state : 'none',
        available: !!(web && web.available),
        armed: !!Sound.armed,
        blocked: !!Sound.blocked,
        sfxLoaded: loaded,
        sfxTotal: total,
        sfx: loaded + '/' + total,
        volume: Sound.volume
      };
    },

    mqtt() {
      const b = global.EO && global.EO.Bus;
      return {
        connected: !!(b && b.connected),
        state: b && typeof b.status === 'function' ? b.status() : 'idle',
        broker: b && typeof b.brokerUrl === 'function' ? b.brokerUrl() : ''
      };
    },

    // 전체 보고 — health_pong 페이로드
    async report(role, extra) {
      const [bat, mic] = await Promise.all([this.battery(), this.mic()]);
      const out = {
        role: role || '',
        platform: platformName(),
        battery: bat,
        audio: this.audio(),
        mic: mic,
        mqtt: this.mqtt(),
        at: Date.now()
      };
      if (extra && typeof extra === 'object') Object.assign(out, extra);
      global.__EO_HEALTH = out;
      return out;
    }
  };

  /* ================= 🔊 첫 터치/클릭으로 오디오 전역 잠금 해제 =================
     iOS Safari는 "사용자 제스처 안에서" 연 AudioContext 만 계속 소리를 낸다.
     · 첫 제스처에서는 완전히 열고(arm),
     · 그 뒤에도 모든 제스처·전체화면 전환·탭 복귀에서 조용히 다시 깨운다(revive).
     (이전엔 첫 제스처 한 번만 열어서, 전체화면 진입이나 백그라운드 복귀 뒤 모든 소리가
      통째로 잠기는 일이 있었다 — 이번 수리의 핵심) */

  function globalUnlock() {
    try {
      Sound.unlock();
      global.__EO_AUTO_ARM = global.__EO_AUTO_ARM || Date.now();
    } catch (e) { /* 무시 */ }
  }

  // 첫 제스처 — 완전 잠금 해제 (once)
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) => {
    try {
      document.addEventListener(ev, globalUnlock, { once: true, capture: true, passive: true });
    } catch (e) {
      try { document.addEventListener(ev, globalUnlock, { once: true, capture: true }); } catch (e2) { /* 무시 */ }
    }
  });

  // 이후의 모든 제스처 — 잠겼을 때만 조용히 되살린다 (화면 변화 없음)
  let lastSoft = 0;
  function softUnlock() {
    if (!Sound.armed) { globalUnlock(); return; }
    const ctx = sharedCtx;
    if (ctx && ctx.state !== 'running') { resumeCtx(ctx); Sound.revive(); return; }
    const now = Date.now();
    if (now - lastSoft < 4000) return;      // 4초에 한 번만 TTS·무음 재생 점검
    lastSoft = now;
    Sound.revive();
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((ev) => {
    try { document.addEventListener(ev, softUnlock, { capture: true, passive: true }); }
    catch (e) { try { document.addEventListener(ev, softUnlock, { capture: true }); } catch (e2) { /* 무시 */ } }
  });

  // 탭이 다시 보이거나 전체화면을 드나들 때 iOS 가 잠그는 경우
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Sound.armed) Sound.revive();
  });
  ['fullscreenchange', 'webkitfullscreenchange', 'pageshow'].forEach((ev) => {
    document.addEventListener(ev, () => { if (Sound.armed) setTimeout(() => Sound.revive(), 60); });
  });


  global.EO = global.EO || {};
  global.EO.Sound = Sound;
  global.EO.recordSession = recordSession;
  global.EO.playbackSession = playbackSession;
  global.EO.micError = micError;
  global.EO.Visual = Visual;
  global.EO.Glitch = Glitch;
  global.EO.Blackout = Blackout;
  global.EO.Alarm = Alarm;
  global.EO.Panic = Panic;
  global.EO.Wake = Wake;
  global.EO.Tension = Tension;
  global.EO.Noise = Noise;
  global.EO.Chat = Chat;
  global.EO.speakerPanelHTML = speakerPanelHTML;
  global.EO.bindSpeakerPanel = bindSpeakerPanel;
  global.EO.refreshSpeakerPanels = refreshSpeakerPanels;
  global.EO.Yt = Yt;
  global.EO.Radio = Radio;
  global.EO.parseYtId = parseYtId;
  global.EO.Health = Health;
  global.EO.GhostArt = GhostArt;
  global.EO.Saw = Saw;
  global.EO.Cctv = Cctv;
  global.EO.Silhouette = Silhouette;
  global.EO.BatteryDie = BatteryDie;
})(window);
