/* ============================================================
   NEON PULSE :: audio.js
   모든 소리는 이 파일에서 직접 합성해 WAV 데이터 URL 로 만든다.
   iPhone 웹뷰에는 AudioContext 가 없으므로 <audio> 요소만 사용한다.
   ============================================================ */
(function (root) {
  'use strict';

  var SR = 22050;                 // 샘플레이트 (모노 16bit)
  var TAU = Math.PI * 2;
  var B64C = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rndSeed(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------------- base64 ---------------- */
  function b64(bytes) {
    var n = bytes.length, parts = [], i = 0, full = n - (n % 3), s = '';
    for (; i < full; i += 3) {
      var b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
      s += B64C[b0 >> 2] + B64C[((b0 & 3) << 4) | (b1 >> 4)] +
           B64C[((b1 & 15) << 2) | (b2 >> 6)] + B64C[b2 & 63];
      if (s.length >= 16384) { parts.push(s); s = ''; }
    }
    var r = n % 3;
    if (r === 1) { var x = bytes[full]; s += B64C[x >> 2] + B64C[(x & 3) << 4] + '=='; }
    else if (r === 2) { var y = bytes[full], z = bytes[full + 1]; s += B64C[y >> 2] + B64C[((y & 3) << 4) | (z >> 4)] + B64C[(z & 15) << 2] + '='; }
    parts.push(s);
    return parts.join('');
  }

  /* ---------------- buffer -> data URL ---------------- */
  function toWavUrl(buf, peakTarget, rmsTarget) {
    var n = buf.length, peak = 0, sum = 0, i, v;
    for (i = 0; i < n; i++) { v = buf[i]; if (v < 0) v = -v; if (v > peak) peak = v; sum += v * v; }
    var g;
    if (rmsTarget) {
      var rms = Math.sqrt(sum / Math.max(1, n));
      g = rmsTarget / Math.max(1e-6, rms);
      if (peak * g > 0.95) g = 0.95 / peak;
    } else {
      g = peak > 1e-6 ? (peakTarget || 0.92) / peak : 1;
    }
    var bytes = new Uint8Array(44 + n * 2);
    var dv = new DataView(bytes.buffer);
    function wstr(off, str) { for (var k = 0; k < str.length; k++) dv.setUint8(off + k, str.charCodeAt(k)); }
    wstr(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    wstr(36, 'data'); dv.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) {
      v = buf[i] * g;
      if (v > 1) v = 1; else if (v < -1) v = -1;
      dv.setInt16(44 + i * 2, (v * 32767) | 0, true);
    }
    return 'data:audio/wav;base64,' + b64(bytes);
  }

  /* ---------------- write with loop wrap ---------------- */
  function add(buf, start, len, fn) {
    var n = buf.length;
    var i = start % n; if (i < 0) i += n;
    for (var k = 0; k < len; k++) {
      buf[i] += fn(k);
      i++; if (i === n) i = 0;
    }
  }

  /* ============================================================
     드럼 / 악기 보이스
     ============================================================ */

  function kick(buf, t, g, tune) {
    g = g === undefined ? 1 : g; tune = tune || 1;
    var ph = 0, len = Math.round(0.46 * SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var f = (44 + 128 * Math.exp(-s * 34)) * tune;
      ph += f / SR;
      var v = Math.sin(TAU * ph) * Math.exp(-s * 7.0);
      if (k < 120) v += (Math.random() * 2 - 1) * 0.55 * (1 - k / 120);
      return v * g;
    });
  }

  function snare(buf, t, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(0.30 * SR), hp = 0, prev = 0, lp = 0;
    var a = 1 / (1 + TAU * 1400 / SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var nz = Math.random() * 2 - 1;
      hp = a * (hp + nz - prev); prev = nz;
      lp += (hp - lp) * 0.55;
      var env = Math.exp(-s * 20);
      var body = Math.sin(TAU * 186 * s) * Math.exp(-s * 30) * 0.45;
      return (lp * 1.9 + body) * env * g * 0.72;
    });
  }

  function clap(buf, t, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(0.26 * SR), hp = 0, prev = 0, lp = 0;
    var a = 1 / (1 + TAU * 900 / SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var nz = Math.random() * 2 - 1;
      hp = a * (hp + nz - prev); prev = nz;
      lp += (hp - lp) * 0.4;
      var spike = 0;
      if (s < 0.013) spike = 1.0;
      else if (s > 0.018 && s < 0.030) spike = 0.8;
      else if (s > 0.036 && s < 0.049) spike = 0.65;
      var env = spike * Math.exp(-s * 6) + Math.exp(-s * 22) * 0.35;
      return lp * env * g * 1.5;
    });
  }

  function hat(buf, t, g, open) {
    g = g === undefined ? 1 : g;
    var len = Math.round((open ? 0.22 : 0.048) * SR), hp = 0, prev = 0, hp2 = 0, prev2 = 0;
    var a = 1 / (1 + TAU * 6500 / SR), a2 = 1 / (1 + TAU * 9000 / SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var nz = Math.random() * 2 - 1;
      hp = a * (hp + nz - prev); prev = nz;
      hp2 = a2 * (hp2 + hp - prev2); prev2 = hp;
      var env = Math.exp(-s * (open ? 11 : 70));
      return hp2 * env * g * 1.25;
    });
  }

  function crash(buf, t, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(1.4 * SR), hp = 0, prev = 0, lp = 0;
    var a = 1 / (1 + TAU * 5200 / SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var nz = Math.random() * 2 - 1;
      hp = a * (hp + nz - prev); prev = nz;
      lp += (hp - lp) * 0.7;
      return lp * Math.exp(-s * 3.2) * g * 0.9;
    });
  }

  /* 베이스: 톱니파 + 필터 엔벨로프 */
  function bass(buf, t, dur, midi, g, drive) {
    g = g === undefined ? 1 : g;
    var f = mtof(midi), ph = 0, lp = 0, len = Math.round(dur * SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      ph += f / SR; if (ph >= 1) ph -= 1;
      var saw = 2 * ph - 1;
      var fc = 130 + 1500 * Math.exp(-s * 26);
      var c = Math.min(0.92, TAU * fc / SR);
      lp += (saw - lp) * c;
      var rel = Math.min(1, (dur - s) * 220);
      if (rel < 0) rel = 0;
      var env = Math.min(1, s * 500) * Math.exp(-s * 3.4) * rel;
      var out = lp * env * g;
      if (drive) out = Math.tanh(out * 1.8) * 0.8;
      return out;
    });
  }

  /* 808 서브베이스 (글라이드) */
  function sub808(buf, t, dur, midi, g, glideFrom) {
    g = g === undefined ? 1 : g;
    var f1 = mtof(midi), f0 = mtof(glideFrom || midi - 5);
    var ph = 0, len = Math.round(dur * SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var f = f0 + (f1 - f0) * Math.min(1, s * 8);
      ph += f / SR; if (ph >= 1) ph -= 1;
      var rel = Math.min(1, (dur - s) * 90); if (rel < 0) rel = 0;
      var env = Math.min(1, s * 260) * Math.exp(-s * 1.1) * rel;
      return Math.tanh(Math.sin(TAU * ph) * env * g * 2.2) * 0.72;
    });
  }

  /* 리드 / 아르페지오: 디튠 톱니 2개 */
  function lead(buf, t, dur, midi, g, bright) {
    g = g === undefined ? 1 : g;
    var f = mtof(midi), p1 = 0, p2 = 0, lp = 0, len = Math.round(dur * SR);
    bright = bright || 2600;
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      p1 += f * 1.0035 / SR; if (p1 >= 1) p1 -= 1;
      p2 += f * 0.9965 / SR; if (p2 >= 1) p2 -= 1;
      var v = (2 * p1 - 1) + (2 * p2 - 1);
      var fc = 400 + bright * Math.exp(-s * 16);
      var c = Math.min(0.95, TAU * fc / SR);
      lp += (v - lp) * c;
      var rel = Math.min(1, (dur - s) * 300); if (rel < 0) rel = 0;
      var env = Math.min(1, s * 900) * Math.exp(-s * 7.5) * rel;
      return lp * env * g * 0.55;
    });
  }

  /* 벨 / 플럭 */
  function bell(buf, t, dur, midi, g) {
    g = g === undefined ? 1 : g;
    var f = mtof(midi), len = Math.round(dur * SR);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var env = Math.exp(-s * 5.5) * Math.min(1, s * 800) * Math.min(1, (dur - s) * 200);
      if (env < 0) env = 0;
      var v = Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 2.01 * s) + 0.22 * Math.sin(TAU * f * 3.02 * s);
      return v * env * g * 0.5;
    });
  }

  /* 패드: 3화음 × 디튠 톱니 2개 */
  function pad(buf, t, dur, midis, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(dur * SR), n = midis.length;
    var ph = [], fe = [];
    for (var i = 0; i < n; i++) { ph.push(0, 0); fe.push(mtof(midis[i])); }
    var lp = 0;
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var v = 0;
      for (var i = 0; i < n; i++) {
        var f = fe[i];
        ph[i * 2] += f * 1.004 / SR; if (ph[i * 2] >= 1) ph[i * 2] -= 1;
        ph[i * 2 + 1] += f * 0.996 / SR; if (ph[i * 2 + 1] >= 1) ph[i * 2 + 1] -= 1;
        v += (2 * ph[i * 2] - 1) + (2 * ph[i * 2 + 1] - 1);
      }
      v /= (n * 2);
      var fc = 300 + 900 * Math.min(1, s * 2.5);
      var c = Math.min(0.6, TAU * fc / SR);
      lp += (v - lp) * c;
      var att = Math.min(1, s * 2.6);
      var rel = Math.min(1, (dur - s) * 1.6); if (rel < 0) rel = 0;
      return lp * att * rel * g;
    });
  }

  /* 코드 스탭 */
  function stab(buf, t, dur, midis, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(dur * SR), n = midis.length, ph = [], fe = [];
    for (var i = 0; i < n; i++) { ph.push(0, 0); fe.push(mtof(midis[i])); }
    var lp = 0;
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR, v = 0;
      for (var i = 0; i < n; i++) {
        var f = fe[i];
        ph[i * 2] += f * 1.005 / SR; if (ph[i * 2] >= 1) ph[i * 2] -= 1;
        ph[i * 2 + 1] += f * 0.995 / SR; if (ph[i * 2 + 1] >= 1) ph[i * 2 + 1] -= 1;
        v += (2 * ph[i * 2] - 1) + (2 * ph[i * 2 + 1] - 1);
      }
      v /= (n * 2);
      var fc = 700 + 2600 * Math.exp(-s * 12);
      var c = Math.min(0.94, TAU * fc / SR);
      lp += (v - lp) * c;
      var env = Math.exp(-s * 9) * Math.min(1, s * 900) * Math.min(1, (dur - s) * 200);
      if (env < 0) env = 0;
      return lp * env * g;
    });
  }

  /* ---------- 필터 / 이펙트 (TPT 상태변수 필터: 안정) ---------- */
  function svfBand(state, x, fc, q) {
    var gg = Math.tan(Math.PI * Math.min(fc, SR * 0.45) / SR);
    var k = 1 / q;
    var a1 = 1 / (1 + gg * (gg + k));
    var a2 = gg * a1;
    var a3 = gg * a2;
    var v3 = x - state[1];
    var v1 = a1 * state[0] + a2 * v3;
    var v2 = state[1] + a2 * state[0] + a3 * v3;
    state[0] = 2 * v1 - state[0];
    state[1] = 2 * v2 - state[1];
    return { band: v1, low: v2 };
  }

  function sweepNoise(buf, t, dur, g, f0, f1) {
    g = g === undefined ? 1 : g;
    var len = Math.round(dur * SR), st = [0, 0];
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var x = Math.random() * 2 - 1;
      var p = Math.min(1, s / dur);
      var fc = f0 + (f1 - f0) * (p < 0.45 ? p / 0.45 * 0.45 : 1 - (p - 0.45) / 0.55 * 0.35);
      var r = svfBand(st, x, fc, 3.2);
      var env = Math.min(1, s * 10) * Math.min(1, (dur - s) * 5);
      if (env < 0) env = 0;
      return r.band * env * g * 1.6;
    });
  }

  function riser(buf, t, dur, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(dur * SR), st = [0, 0], ph = 0;
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR, p = s / dur;
      var x = Math.random() * 2 - 1;
      var fc = 350 + 5200 * p * p;
      var r = svfBand(st, x, fc, 2.2);
      ph += (180 + 900 * p * p) / SR; if (ph >= 1) ph -= 1;
      var tone = Math.sin(TAU * ph) * 0.12;
      var env = Math.min(1, s * 3) * Math.min(1, (dur - s) * 8);
      if (env < 0) env = 0;
      return (r.band * 1.1 + tone) * env * g * (0.4 + 0.6 * p);
    });
  }

  function airhorn(buf, t, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(0.95 * SR), ph1 = 0, ph2 = 0, ph3 = 0, lp = 0;
    var f1 = mtof(57), f2 = mtof(61);
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var vib = 1 + 0.012 * Math.sin(TAU * 6.2 * s);
      ph1 += f1 * vib / SR; if (ph1 >= 1) ph1 -= 1;
      ph2 += f2 * vib / SR; if (ph2 >= 1) ph2 -= 1;
      ph3 += f1 * 2.01 * vib / SR; if (ph3 >= 1) ph3 -= 1;
      var v = (2 * ph1 - 1) * 0.6 + (2 * ph2 - 1) * 0.4 + Math.sign(Math.sin(TAU * ph3)) * 0.25;
      lp += (v - lp) * 0.35;
      var env = Math.min(1, s * 40) * Math.exp(-s * 1.4) * Math.min(1, (0.95 - s) * 20);
      return Math.tanh(lp * env * g * 1.6) * 0.75;
    });
  }

  function laser(buf, t, g) {
    g = g === undefined ? 1 : g;
    var len = Math.round(0.42 * SR), ph = 0;
    add(buf, Math.round(t * SR), len, function (k) {
      var s = k / SR;
      var f = 2200 * Math.exp(-s * 9) + 120;
      ph += f / SR; if (ph >= 1) ph -= 1;
      var v = Math.sin(TAU * ph) * 0.8 + Math.sin(TAU * ph * 2) * 0.2;
      return v * Math.exp(-s * 6.5) * g * 0.8;
    });
  }

  /* ============================================================
     루프 빌더
     ============================================================ */

  var CH = {
    Am: { bass: 45, arp: [57, 60, 64, 69], pad: [57, 60, 64, 67] },
    F:  { bass: 41, arp: [53, 57, 60, 65], pad: [53, 57, 60, 64] },
    C:  { bass: 48, arp: [52, 55, 60, 64], pad: [52, 55, 60, 64] },
    G:  { bass: 43, arp: [50, 55, 59, 62], pad: [50, 55, 59, 62] }
  };
  var PROG = ['Am', 'Am', 'F', 'F', 'C', 'C', 'G', 'G'];

  function delayWrap(buf, timeSec, fb, wet) {
    var n = buf.length, d = Math.round(timeSec * SR) % n;
    if (d <= 0) return;
    var line = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var j = i - d; if (j < 0) j += n;
      var dry = buf[i];
      var e = line[j];
      line[i] = dry + e * fb;
      buf[i] = dry + e * wet;
    }
  }

  function duck(buf, spb, depth) {
    var n = buf.length;
    for (var i = 0; i < n; i++) {
      var ph = ((i / SR) % spb) / spb;
      var e = 1 - depth + depth * Math.min(1, ph * 7);
      buf[i] *= e;
    }
  }

  function mixInto(dst, src, g) {
    for (var i = 0; i < dst.length; i++) dst[i] += src[i] * g;
  }

  /* --- 신스웨이브 (아케이드 모드 트랙) --- */
  function buildSynth(bpm) {
    var bars = 8, beats = bars * 4, spb = 60 / bpm, dur = beats * spb;
    var n = Math.round(dur * SR);
    var drums = new Float32Array(n), bs = new Float32Array(n),
        ld = new Float32Array(n), pd = new Float32Array(n);
    var rnd = rndSeed(9001);

    for (var bar = 0; bar < bars; bar++) {
      var t0 = bar * 4 * spb;
      var ch = CH[PROG[bar]];
      var i;
      for (i = 0; i < 4; i++) kick(drums, t0 + i * spb, 1.0);
      snare(drums, t0 + spb, 0.85);
      snare(drums, t0 + 3 * spb, 0.9);
      for (i = 0; i < 16; i++) {
        var st = i * spb / 4;
        if (i % 2 === 0) {
          hat(drums, t0 + st, (i % 4 === 2 ? 0.42 : 0.26));
        } else if (bar >= 4) {
          hat(drums, t0 + st, 0.14);
        }
      }
      if (bar === 7) hat(drums, t0 + 3.5 * spb, 0.30, true);
      if (bar === 0) crash(drums, t0, 0.22);

      /* 베이스: 8분 옥타브 펌핑 */
      for (i = 0; i < 16; i += 2) {
        var up = (i % 4 === 2) ? 12 : 0;
        bass(bs, t0 + i * spb / 4, spb * 0.46, ch.bass + up, 0.9);
      }

      /* 아르페지오 16분 */
      if (bar >= 1) {
        var seq = [0, 1, 2, 3, 1, 2, 3, 2];
        for (i = 0; i < 16; i++) {
          var note = ch.arp[seq[(i + bar * 3) % 8]] + 12;
          var vel = (i % 4 === 0) ? 0.42 : 0.30;
          lead(ld, t0 + i * spb / 4, spb * 0.42, note, vel, 2400);
        }
      }
      /* 패드 (2마디짜리 화음) */
      if (bar % 2 === 0) {
        pad(pd, t0, spb * 8 * 0.98, ch.pad, 0.5);
      }
      /* 마디 시작 스탭 */
      if (bar % 2 === 0) stab(pd, t0, spb * 1.2, ch.pad, 0.30);
    }

    delayWrap(ld, spb * 0.75, 0.34, 0.30);
    duck(pd, spb, 0.45);

    var out = new Float32Array(n);
    mixInto(out, drums, 0.95);
    mixInto(out, bs, 0.80);
    mixInto(out, ld, 0.44);
    mixInto(out, pd, 0.42);
    return { buf: out, beats: beats, spb: spb, bpm: bpm, dur: dur };
  }

  /* --- 하우스 --- */
  function buildHouse(bpm) {
    var bars = 8, beats = bars * 4, spb = 60 / bpm, dur = beats * spb;
    var n = Math.round(dur * SR);
    var drums = new Float32Array(n), bs = new Float32Array(n),
        ld = new Float32Array(n), pd = new Float32Array(n);
    var rnd = rndSeed(4242);

    for (var bar = 0; bar < bars; bar++) {
      var t0 = bar * 4 * spb;
      var ch = CH[PROG[bar]];
      var i;
      for (i = 0; i < 4; i++) kick(drums, t0 + i * spb, 1.0, 1.02);
      clap(drums, t0 + spb, 0.9);
      clap(drums, t0 + 3 * spb, 0.9);
      for (i = 0; i < 16; i++) {
        var st = i * spb / 4;
        if (i % 4 === 2) hat(drums, t0 + st, 0.34, true);
        else if (i % 2 === 1) hat(drums, t0 + st, 0.16);
        else hat(drums, t0 + st, 0.10);
      }
      if (bar === 0) crash(drums, t0, 0.18);

      /* 오프비트 베이스 */
      for (i = 0; i < 16; i += 4) {
        bass(bs, t0 + (i + 2) * spb / 4, spb * 0.4, ch.bass, 1.0, true);
      }
      /* 코드 스탭 (오프비트) */
      for (i = 0; i < 16; i += 4) {
        stab(ld, t0 + (i + 3) * spb / 4, spb * 0.35, ch.pad, 0.34);
      }
      if (bar % 2 === 0) {
        pad(pd, t0, spb * 8 * 0.98, ch.pad, 0.55);
        bell(pd, t0, spb * 2, ch.pad[3] + 12, 0.16);
      }
      if (bar === 4) riser(pd, t0, spb * 2, 0.05);
    }
    delayWrap(ld, spb * 0.75, 0.30, 0.26);
    duck(pd, spb, 0.55);
    duck(bs, spb, 0.2);

    var out = new Float32Array(n);
    mixInto(out, drums, 0.95);
    mixInto(out, bs, 0.82);
    mixInto(out, ld, 0.5);
    mixInto(out, pd, 0.4);
    return { buf: out, beats: beats, spb: spb, bpm: bpm, dur: dur };
  }

  /* --- 트랩 --- */
  function buildTrap(bpm) {
    var bars = 8, beats = bars * 4, spb = 60 / bpm, dur = beats * spb;
    var n = Math.round(dur * SR);
    var drums = new Float32Array(n), bs = new Float32Array(n),
        ld = new Float32Array(n), pd = new Float32Array(n);
    var rnd = rndSeed(777);

    for (var bar = 0; bar < bars; bar++) {
      var t0 = bar * 4 * spb;
      var ch = CH[PROG[bar]];
      var i;
      kick(drums, t0, 1.0, 0.86);
      kick(drums, t0 + 2.5 * spb, 0.85, 0.86);
      if (bar % 2 === 1) kick(drums, t0 + 1.75 * spb, 0.7, 0.86);
      clap(drums, t0 + 2 * spb, 1.0);
      /* 하이햇 16분 + 롤 */
      for (i = 0; i < 16; i++) {
        var v = (i % 4 === 0) ? 0.24 : 0.15;
        hat(drums, t0 + i * spb / 4, v);
        if (i === 14 && bar % 2 === 1) {
          hat(drums, t0 + 14.5 * spb / 4, 0.14);
          hat(drums, t0 + 15 * spb / 4, 0.17);
          hat(drums, t0 + 15.5 * spb / 4, 0.20);
        }
      }
      if (bar === 0) crash(drums, t0, 0.16);
      /* 808 */
      sub808(bs, t0, spb * 1.6, ch.bass - 12, 1.0, ch.bass - 17);
      if (bar % 2 === 1) sub808(bs, t0 + 2.5 * spb, spb * 1.2, ch.bass - 12, 0.8, ch.bass - 19);
      /* 벨 멜로디 */
      bell(ld, t0 + 1.5 * spb, spb * 1.4, ch.arp[2] + 12, 0.28);
      bell(ld, t0 + 2.75 * spb, spb * 1.2, ch.arp[0] + 24, 0.22);
      /* 다크 패드 */
      if (bar % 2 === 0) pad(pd, t0, spb * 8 * 0.96, ch.pad, 0.45);
    }
    delayWrap(ld, spb * 0.75, 0.4, 0.35);
    duck(pd, spb, 0.35);

    var out = new Float32Array(n);
    mixInto(out, drums, 0.9);
    mixInto(out, bs, 0.95);
    mixInto(out, ld, 0.42);
    mixInto(out, pd, 0.4);
    return { buf: out, beats: beats, spb: spb, bpm: bpm, dur: dur };
  }

  /* 파형 링(레코드 주변)용 엔벨로프 */
  function waveOf(buf, n) {
    var out = [], step = buf.length / n, i, j, peak, m = 0;
    for (i = 0; i < n; i++) {
      var s0 = Math.floor(i * step), s1 = Math.min(buf.length, Math.floor((i + 1) * step));
      peak = 0;
      for (j = s0; j < s1; j += 2) { var v = buf[j] < 0 ? -buf[j] : buf[j]; if (v > peak) peak = v; }
      out.push(peak);
      if (peak > m) m = peak;
    }
    if (m > 0) for (i = 0; i < n; i++) out[i] = out[i] / m;
    return out;
  }

  var LOOP_CACHE = {};
  function buildLoop(style, bpm) {
    var key = style + ':' + bpm;
    if (LOOP_CACHE[key]) return LOOP_CACHE[key];
    var r;
    if (style === 'house') r = buildHouse(bpm || 122);
    else if (style === 'trap') r = buildTrap(bpm || 140);
    else r = buildSynth(bpm || 124);
    r.wave = waveOf(r.buf, 84);
    r.url = toWavUrl(r.buf, 0.92, 0.15);
    r.buf = null;
    LOOP_CACHE[key] = r;
    return r;
  }

  /* ============================================================
     원샷 사운드 (패드 / FX / 스크래치 / SFX)
     ============================================================ */
  var SHOT_CACHE = {};

  function makeShot(name) {
    if (SHOT_CACHE[name]) return SHOT_CACHE[name];
    var n, url, buf;
    if (name === 'kick') { buf = new Float32Array(Math.round(0.5 * SR)); kick(buf, 0, 1.1, 1.0); }
    else if (name === 'snare') { buf = new Float32Array(Math.round(0.4 * SR)); snare(buf, 0, 1.1); }
    else if (name === 'clap') { buf = new Float32Array(Math.round(0.4 * SR)); clap(buf, 0, 1.2); }
    else if (name === 'hat') { buf = new Float32Array(Math.round(0.14 * SR)); hat(buf, 0, 0.9, true); }
    else if (name === 'ohat') { buf = new Float32Array(Math.round(0.34 * SR)); hat(buf, 0, 0.8, true); }
    else if (name === 'drop') { buf = new Float32Array(Math.round(1.1 * SR)); sub808(buf, 0, 1.05, 33, 0.95, 52); }
    else if (name === 'horn') { buf = new Float32Array(Math.round(1.0 * SR)); airhorn(buf, 0, 1.0); }
    else if (name === 'chord') {
      buf = new Float32Array(Math.round(1.3 * SR));
      stab(buf, 0, 0.7, CH.Am.pad, 0.9);
      lead(buf, 0.0, 0.6, 69, 0.5, 3000);
    }
    else if (name === 'laser') { buf = new Float32Array(Math.round(0.45 * SR)); laser(buf, 0, 1.0); }
    else if (name === 'riser') { buf = new Float32Array(Math.round(1.3 * SR)); riser(buf, 0, 1.25, 0.9); }
    else if (name === 'fxfilter') { buf = new Float32Array(Math.round(1.2 * SR)); sweepNoise(buf, 0, 1.15, 1.6, 400, 7000); }
    else if (name === 'fxecho') {
      buf = new Float32Array(Math.round(1.6 * SR));
      stab(buf, 0, 0.5, CH.Am.pad, 0.9);
      delayWrap(buf, 0.17, 0.45, 0.5);
    }
    else if (name === 'fxbass') {
      buf = new Float32Array(Math.round(0.95 * SR));
      sub808(buf, 0, 0.9, 31, 1.3, 60);
      bass(buf, 0, 0.5, 45, 0.5, true);
    }
    else if (name === 'tick') { buf = new Float32Array(Math.round(0.08 * SR)); bell(buf, 0, 0.08, 96, 0.8); }
    else if (name === 'beep') { buf = new Float32Array(Math.round(0.18 * SR)); bell(buf, 0, 0.16, 84, 0.9); }
    else if (name === 'go') { buf = new Float32Array(Math.round(0.5 * SR)); bell(buf, 0, 0.45, 88, 1.0); }
    else if (name === 'hitP') {
      buf = new Float32Array(Math.round(0.22 * SR));
      bell(buf, 0, 0.2, 93, 0.55); bell(buf, 0.012, 0.2, 100, 0.35);
    }
    else if (name === 'hitG') { buf = new Float32Array(Math.round(0.18 * SR)); bell(buf, 0, 0.16, 88, 0.5); }
    else if (name === 'hitD') { buf = new Float32Array(Math.round(0.16 * SR)); bell(buf, 0, 0.14, 79, 0.42); }
    else if (name === 'hitM') { buf = new Float32Array(Math.round(0.2 * SR)); sweepNoise(buf, 0, 0.16, 0.8, 900, 200); }
    else if (name === 'fail') {
      buf = new Float32Array(Math.round(0.9 * SR));
      bell(buf, 0, 0.8, 45, 0.7); bell(buf, 0.14, 0.7, 44, 0.7); bell(buf, 0.28, 0.6, 43, 0.7);
    }
    else if (name === 'clear') {
      buf = new Float32Array(Math.round(1.5 * SR));
      var seq = [69, 72, 76, 81];
      for (var i = 0; i < 4; i++) bell(buf, i * 0.13, 0.9, seq[i], 0.75);
      stab(buf, 0.52, 0.9, CH.Am.pad, 0.5);
    }
    else if (name === 'scratch') {
      buf = new Float32Array(Math.round(0.5 * SR));
      kick(buf, 0, 0.9, 1.1);
      hat(buf, 0.09, 0.5);
      stab(buf, 0.0, 0.26, [69, 72, 76], 0.8);
      bass(buf, 0.02, 0.3, 45, 0.5, true);
    }
    else if (name === 'scratchRev') {
      var src = new Float32Array(Math.round(0.5 * SR));
      kick(src, 0, 0.9, 1.1);
      hat(src, 0.09, 0.5);
      stab(src, 0.0, 0.26, [69, 72, 76], 0.8);
      bass(src, 0.02, 0.3, 45, 0.5, true);
      buf = new Float32Array(src.length);
      for (var j = 0; j < src.length; j++) buf[j] = src[src.length - 1 - j];
    }
    else if (name === 'silence') {
      buf = new Float32Array(Math.round(0.06 * SR));
    }
    else { buf = new Float32Array(Math.round(0.2 * SR)); }
    url = toWavUrl(buf, name === 'silence' ? 0 : 0.9);
    if (name === 'silence') {
      // 무음: 정규화하면 소리가 생기므로 0을 유지
      url = silentUrl();
    }
    SHOT_CACHE[name] = url;
    return url;
  }

  var _silent = null;
  function silentUrl() {
    if (_silent) return _silent;
    var n = Math.round(0.05 * SR);
    var bytes = new Uint8Array(44 + n * 2);
    var dv = new DataView(bytes.buffer);
    function wstr(off, str) { for (var k = 0; k < str.length; k++) dv.setUint8(off + k, str.charCodeAt(k)); }
    wstr(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    wstr(36, 'data'); dv.setUint32(40, n * 2, true);
    _silent = 'data:audio/wav;base64,' + b64(bytes);
    return _silent;
  }

  /* ============================================================
     플레이어 (audio 엘리먼트 관리)
     ============================================================ */
  var VOL_OK = (function () {
    try {
      var a = new Audio();
      a.volume = 0.42;
      var ok = Math.abs(a.volume - 0.42) < 0.02;
      a.volume = 1;
      return ok;
    } catch (e) { return false; }
  })();

  function makeEl(url, loop) {
    var el = document.createElement('audio');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.preload = 'auto';
    el.loop = !!loop;
    el.src = url;
    el.style.display = 'none';
    try { el.load(); } catch (e) {}
    return el;
  }

  function playEl(el, from) {
    if (!el) return null;
    try {
      if (from !== undefined && from !== null) el.currentTime = from;
      else if (el.currentTime > 0.001) el.currentTime = 0;
    } catch (e) {}
    var p;
    try { p = el.play(); } catch (e) { return null; }
    if (p && p.then) p.then(null, function () {});
    return p;
  }

  function stopEl(el, rewind) {
    if (!el) return;
    try { el.pause(); } catch (e) {}
    if (rewind) { try { el.currentTime = 0; } catch (e) {} }
  }

  function setGain(el, v) {
    if (!el) return;
    if (VOL_OK) { try { el.volume = clamp(v, 0, 1); } catch (e) {} }
    try { el.muted = v <= 0.004; } catch (e) {}
  }

  var unlocked = false;
  var unlockEl = null;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      if (!unlockEl) { unlockEl = makeEl(silentUrl(), false); document.body.appendChild(unlockEl); }
      playEl(unlockEl);
    } catch (e) {}
  }

  /* ============================================================
     공개 API
     ============================================================ */
  root.NPAudio = {
    SR: SR,
    volSupported: VOL_OK,
    buildLoop: buildLoop,
    shot: makeShot,
    makeEl: makeEl,
    playEl: playEl,
    stopEl: stopEl,
    setGain: setGain,
    unlock: unlock,
    isUnlocked: function () { return unlocked; }
  };
})(window);
