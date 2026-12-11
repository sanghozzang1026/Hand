/* ============================================================
   NEON PULSE :: chart.js  —  4레인 노트 패턴 생성기
   BPM 그리드(16분음표) 위에서 마스크 패턴 + 레인 워크로 만든다.
   ============================================================ */
(function (root) {
  'use strict';

  var DIFF = {
    easy: {
      key: 'easy', name: 'EASY', bpm: 105, seed: 1205,
      approach: 1.80, dbl: 0.00, minGap: 0.155,
      masks: ['x...x...x...x...', 'x...x...x...x..x', 'x...x.x.x...x...', 'x...x...x..x....', 'x..x....x...x...'],
      walk: { step: 0.62, stay: 0.26, jump: 0.12 }
    },
    normal: {
      key: 'normal', name: 'NORMAL', bpm: 124, seed: 2077,
      approach: 1.62, dbl: 0.34, minGap: 0.130,
      masks: ['x...x.x.x...x.x.', 'x..xx...x.x.x...', 'x...x.x.x.x.x.x.', 'x.x.x...x..xx.x.', 'x..x.x.x.x..x.x.', 'x...x.x.x...x...'],
      walk: { step: 0.55, stay: 0.25, jump: 0.20 }
    },
    hard: {
      key: 'hard', name: 'HARD', bpm: 144, seed: 9911,
      approach: 1.46, dbl: 0.62, minGap: 0.108,
      masks: ['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.', 'x.xxx.xxx.x.xxx.', 'xx.xx.xx.xx.xx.x', 'x.x.xxx.x.xx.xx.', 'x.xx.xx.x.xxx.x.'],
      walk: { step: 0.52, stay: 0.22, jump: 0.26 }
    }
  };

  var TOTAL_BEATS = 128;   // 32마디 × 4박 = 루프(32박)의 정확히 4바퀴
  var NOTE_START = 8;      // 2마디 인트로 후 시작
  var NOTE_END = 124;      // 마지막 1마디는 피니시

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseMask(s) {
    var a = new Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charAt(i) === 'x' ? 1 : 0;
    return a;
  }

  var MASK_CACHE = {};
  function masksFor(key) {
    if (MASK_CACHE[key]) return MASK_CACHE[key];
    var src = DIFF[key].masks, out = [];
    for (var i = 0; i < src.length; i++) out.push(parseMask(src[i]));
    MASK_CACHE[key] = out;
    return out;
  }

  function build(diffKey) {
    var cfg = DIFF[diffKey] || DIFF.normal;
    var spb = 60 / cfg.bpm;
    var rnd = rng(cfg.seed);
    var masks = masksFor(cfg.key);
    var notes = [];
    var lane = 1 + (rnd() < 0.5 ? 1 : 0);
    var lastT = [-99, -99, -99, -99];
    var use = [0, 0, 0, 0];
    var gap = cfg.minGap;
    var lastMask = -1;
    var id = 0;

    function tryPlace(beat, ln) {
      var t = beat * spb;
      if (lastT[ln] > -90 && t - lastT[ln] < gap - 0.001) return false;
      lastT[ln] = t;
      notes.push({ t: t, lane: ln, id: id++ });
      return true;
    }

    function walk() {
      var r = rnd();
      if (r < cfg.walk.step) lane += (rnd() < 0.5 ? -1 : 1);
      else if (r < cfg.walk.step + cfg.walk.stay) { /* 그대로 */ }
      else lane += (rnd() < 0.5 ? -2 : 2);
      lane = ((lane % 4) + 4) % 4;
      /* 특정 레인에 너무 몰리지 않게 균형 잡기 */
      var mn = Math.min(use[0], use[1], use[2], use[3]);
      if (use[lane] >= mn + 5) {
        var l1 = (lane + 1) % 4, l2 = (lane + 3) % 4;
        lane = use[l1] <= use[l2] ? l1 : l2;
      }
      use[lane]++;
      return lane;
    }

    var barStart = Math.floor(NOTE_START / 4);
    var barEnd = Math.floor(NOTE_END / 4);

    for (var bar = barStart; bar < barEnd; bar++) {
      var mi = Math.floor(rnd() * masks.length);
      if (mi === lastMask && masks.length > 1) mi = (mi + 1 + Math.floor(rnd() * (masks.length - 1))) % masks.length;
      lastMask = mi;
      var mask = masks[mi];
      var barBeat = bar * 4;

      /* 마지막 마디: 확실한 피니시 (4분음표 + 마지막 더블) */
      if (bar === barEnd - 1) {
        for (var q = 0; q < 4; q++) {
          var bt = barBeat + q;
          if (bt >= NOTE_END) break;
          walk();
          tryPlace(bt, lane);
          if (q === 3) {
            tryPlace(bt, (lane + 2) % 4);
            if (cfg.dbl > 0.4) tryPlace(bt, (lane + 1) % 4);
          } else if (q === 0 && cfg.dbl > 0.4) {
            tryPlace(bt, (lane + 2) % 4);
          }
        }
        continue;
      }

      for (var s = 0; s < 16; s++) {
        if (!mask[s]) continue;
        var beat = barBeat + s / 4;
        if (beat >= NOTE_END) continue;
        walk();
        var placed = tryPlace(beat, lane);
        if (!placed) {
          /* 같은 레인 간격이 좁으면 이웃 레인으로 */
          var alt = lane < 3 ? lane + 1 : lane - 1;
          placed = tryPlace(beat, alt);
          if (placed) lane = alt;
        }
        /* 강박 더블 노트 */
        if (placed && (s === 0 || s === 8) && rnd() < cfg.dbl) {
          var dl = (lane + 2) % 4;
          tryPlace(beat, dl);
          if (cfg.key === 'hard' && s === 0 && rnd() < 0.22) tryPlace(beat, (lane + 1) % 4);
        }
      }
    }

    notes.sort(function (a, b) { return a.t - b.t || a.lane - b.lane; });

    return {
      diff: cfg,
      bpm: cfg.bpm,
      spb: spb,
      totalBeats: TOTAL_BEATS,
      duration: TOTAL_BEATS * spb,
      approach: cfg.approach,
      notes: notes,
      count: notes.length,
      startBeat: NOTE_START,
      endBeat: NOTE_END
    };
  }

  root.NPChart = { build: build, DIFF: DIFF, TOTAL_BEATS: TOTAL_BEATS };
})(window);
