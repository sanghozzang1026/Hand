/* ============================================================
   NEON PULSE :: game.js  —  리듬 아케이드 모드
   ============================================================ */
(function (root) {
  'use strict';

  var WIN = {
    perfect: 0.045,
    great: 0.090,
    good: 0.140
  };
  var SCORE = { perfect: 1000, great: 700, good: 400 };
  var ACCV = { perfect: 1, great: 0.7, good: 0.4 };
  var HP = { perfect: 1.5, great: 0.6, good: -0.6, miss: -5.4 };
  var LANE_COLOR = ['#26e8ff', '#b6ff3b', '#ff2ea6', '#9a5cff'];

  var G = {
    state: 'idle',
    diffKey: null,
    chart: null,
    notes: [],
    idx: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hp: 100,
    counts: { perfect: 0, great: 0, good: 0, miss: 0 },
    songT: 0,
    loopIdx: 0,
    lastCT: 0,
    loopDur: 0,
    fever: false,
    finished: false
  };

  var els = {};
  var cvs = null, ctx = null;
  var dpr = 1, cw = 0, ch = 0, hitY = 0, laneW = 0, pxPerSec = 0, noteW = 0, noteH = 0;
  var parts = [], rings = [];
  var sprites = [];
  var laneGrads = [], lineGrad = null, lineGradFever = null;
  var lastProg = -1, lastHp = -1, lastFever = -1;
  var music = null;
  var raf = 0, lastNow = 0, lastFrameT = 0;
  var cdTimer = 0, cdToken = 0;
  var scoreDirty = true;

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function fmt(n) {
    var s = String(Math.round(n)), out = '', c = 0;
    for (var i = s.length - 1; i >= 0; i--) { out = s.charAt(i) + out; if (++c % 3 === 0 && i > 0) out = ',' + out; }
    return out;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); }

  function loadBest(key) {
    try {
      var v = root.localStorage.getItem('np:best:' + key);
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }
  function saveBest(key, rec) {
    try { root.localStorage.setItem('np:best:' + key, JSON.stringify(rec)); } catch (e) {}
  }

  /* ---------- sprites ---------- */
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function makeSprite(color) {
    var w = 150, h = 50;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 18;
    roundRect(g, 24, 9, w - 48, h - 18, 16);
    g.fill();
    g.fill();
    g.shadowBlur = 6;
    g.fillStyle = 'rgba(255,255,255,0.96)';
    roundRect(g, 34, 16, w - 68, h - 32, 9);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(g, 34, 16, w - 68, 7, 3.5);
    g.fill();
    return c;
  }

  function buildGrads() {
    laneGrads = [];
    for (var i = 0; i < 4; i++) {
      var grd = ctx.createLinearGradient(0, 0, 0, ch);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.012)');
      grd.addColorStop(1, hexA(LANE_COLOR[i], 0.10));
      laneGrads.push(grd);
    }
    lineGrad = ctx.createLinearGradient(0, hitY - 16, 0, hitY + 16);
    lineGrad.addColorStop(0, 'rgba(38,232,255,0)');
    lineGrad.addColorStop(0.5, 'rgba(38,232,255,0.8)');
    lineGrad.addColorStop(1, 'rgba(38,232,255,0)');
    lineGradFever = ctx.createLinearGradient(0, hitY - 16, 0, hitY + 16);
    lineGradFever.addColorStop(0, 'rgba(255,46,166,0)');
    lineGradFever.addColorStop(0.5, 'rgba(255,46,166,0.85)');
    lineGradFever.addColorStop(1, 'rgba(255,46,166,0)');
  }

  function buildSprites() {
    sprites = [];
    for (var i = 0; i < 4; i++) sprites.push(makeSprite(LANE_COLOR[i]));
  }

  /* ---------- layout ---------- */
  function resize() {
    if (!cvs) return;
    var w = cvs.clientWidth, h = cvs.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2.5, root.devicePixelRatio || 1);
    if (w !== cw || h !== ch) {
      cw = w; ch = h;
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(h * dpr);
      laneW = w / 4;
      noteW = Math.min(laneW * 0.76, 88);
      noteH = noteW / 3;
      hitY = h - 54;
      var app = (G.chart ? G.chart.approach : 1.6);
      pxPerSec = (hitY + 30) / app;
      buildGrads();
    }
  }

  /* ---------- audio clock ---------- */
  function clock() {
    if (!music) return 0;
    var ct = 0;
    try { ct = music.currentTime || 0; } catch (e) { ct = 0; }
    if (ct < G.lastCT - 0.2) G.loopIdx++;
    G.lastCT = ct;
    return G.loopIdx * G.loopDur + ct;
  }

  /* ---------- start flow ---------- */
  function start(diffKey) {
    if (G.state === 'loading' || G.state === 'count') return;
    NPAudio.unlock();
    G.state = 'loading';
    G.diffKey = diffKey;
    G.finished = false;
    ensureLoop();
    els.loading.classList.add('on');
    els.loadingText.textContent = 'SYNTHESIZING…';
    root.NP.UI.show('play');
    var token = ++cdToken;
    root.setTimeout(function () {
      if (token !== cdToken) return;
      var chart = root.NPChart.build(diffKey);
      var loop = NPAudio.buildLoop('synth', chart.bpm);
      if (music) { NPAudio.stopEl(music, true); if (music.parentNode) music.parentNode.removeChild(music); music = null; }
      music = NPAudio.makeEl(loop.url, true);
      document.body.appendChild(music);
      G.chart = chart;
      G.notes = chart.notes;
      G.idx = 0;
      G.score = 0; G.combo = 0; G.maxCombo = 0; G.hp = 100;
      G.counts = { perfect: 0, great: 0, good: 0, miss: 0 };
      G.songT = 0; G.loopIdx = 0; G.lastCT = 0; G.fever = false;
      G.loopDur = 32 * chart.spb;
      parts.length = 0; rings.length = 0;
      els.loading.classList.remove('on');

      els.pScore.textContent = '0';
      els.pAcc.textContent = '100.0%';
      els.pCombo.textContent = '0';
      els.hpFill.style.width = '100%';
      els.progFill.style.width = '0%';
      if (els.feverFill) { els.feverFill.style.width = '0%'; els.feverFill.className = ''; }
      lastFever = -1; lastProg = -1; lastHp = -1;
      els.judge.textContent = '';
      els.comboBig.classList.remove('on');
      els.comboBigNum.textContent = '0';
      resize();
      showPads(true);
      countdown(token);
    }, 60);
  }

  function countdown(token) {
    G.state = 'count';
    var seq = ['3', '2', '1', 'GO'];
    var i = 0;
    els.count.classList.add('on');
    els.count.textContent = seq[0];
    els.count.className = 'countdown on pop';
    NPAudio.playEl(cdEl('beep'));
    function tick() {
      if (token !== cdToken) return;
      i++;
      if (i >= seq.length) {
        els.count.classList.remove('on');
        return;
      }
      var isGo = seq[i] === 'GO';
      els.count.textContent = seq[i];
      els.count.className = 'countdown on';
      void els.count.offsetWidth;
      els.count.className = 'countdown on pop';
      NPAudio.playEl(cdEl(isGo ? 'go' : 'beep'));
      if (isGo) {
        beginPlay();
        cdTimer = root.setTimeout(function () {
          if (token !== cdToken) return;
          els.count.classList.remove('on');
        }, 520);
        return;
      }
      cdTimer = root.setTimeout(tick, 660);
    }
    cdTimer = root.setTimeout(tick, 660);
  }

  var cdPool = {}, cdIdx = {};
  function cdEl(name) {
    if (!cdPool[name]) {
      var pool = [];
      for (var i = 0; i < 3; i++) {
        var el = NPAudio.makeEl(NPAudio.shot(name), false);
        document.body.appendChild(el);
        pool.push(el);
      }
      cdPool[name] = pool;
      cdIdx[name] = 0;
    }
    var arr = cdPool[name];
    cdIdx[name] = (cdIdx[name] + 1) % arr.length;
    return arr[cdIdx[name]];
  }

  function beginPlay() {
    G.state = 'play';
    G.songT = 0; G.loopIdx = 0; G.lastCT = 0;
    lastNow = now();
    var p = NPAudio.playEl(music, 0);
    if (p && p.then) {
      p.then(null, function () {
        els.tapStart.classList.add('on');
      });
    }
  }

  /* ---------- effects ---------- */
  function spark(x, y, color, n, power) {
    for (var i = 0; i < n; i++) {
      if (parts.length > 260) break;
      var a = Math.random() * Math.PI * 2;
      var sp = (0.5 + Math.random()) * (power || 260);
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 120,
        life: 0.42 + Math.random() * 0.32,
        max: 0.74,
        size: 1.6 + Math.random() * 2.6,
        color: color
      });
    }
  }

  function ring(lane, color, big) {
    rings.push({ lane: lane, p: 0, color: color, big: !!big });
    if (rings.length > 12) rings.shift();
  }

  /* ---------- judging ---------- */
  function judgeName(d) {
    var a = Math.abs(d);
    if (a <= WIN.perfect) return 'perfect';
    if (a <= WIN.great) return 'great';
    if (a <= WIN.good) return 'good';
    return null;
  }

  function multiplier() {
    var c = G.combo;
    if (c >= 50) return 5;
    if (c >= 35) return 4;
    if (c >= 20) return 3;
    if (c >= 10) return 2;
    return 1;
  }

  function updateFever() {
    var f = G.combo >= 20;
    if (f !== G.fever) {
      G.fever = f;
      els.stage.classList.toggle('fever', f);
      els.hpFill.classList.toggle('fever', f);
      if (f) NPAudio.playEl(cdEl('go'));
    }
  }

  function press(lane) {
    if (G.state !== 'play') return;
    var t = clock();
    G.songT = t;
    var found = -1, bestD = 9;
    for (var i = G.idx; i < G.notes.length; i++) {
      var n = G.notes[i];
      if (n.t > t + 0.25) break;
      if (n.judged || n.lane !== lane) continue;
      var d = t - n.t;
      if (Math.abs(d) <= WIN.good && Math.abs(d) < Math.abs(bestD)) { bestD = d; found = i; }
    }
    if (found >= 0) {
      var note = G.notes[found];
      note.judged = true;
      var kind = judgeName(bestD) || 'good';
      note.kind = kind;
      applyHit(kind, lane);
    } else {
      /* 헛탭: 살짝만 반응 */
      ring(lane, LANE_COLOR[lane] + '55', false);
    }
  }

  function applyHit(kind, lane) {
    var lx = laneW * (lane + 0.5);
    G.counts[kind]++;
    G.combo++;
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    G.score += Math.round(SCORE[kind] * multiplier());
    G.hp = clamp(G.hp + HP[kind], 0, 100);
    scoreDirty = true;
    showJudge(kind);
    updateFever();
    if (kind === 'perfect' || kind === 'great') {
      NPAudio.playEl(cdEl(kind === 'perfect' ? 'hitP' : 'hitG'));
      spark(lx, hitY, LANE_COLOR[lane], kind === 'perfect' ? 14 : 7, kind === 'perfect' ? 340 : 210);
      ring(lane, LANE_COLOR[lane], kind === 'perfect');
    } else {
      NPAudio.playEl(cdEl('hitD'));
      spark(lx, hitY, LANE_COLOR[lane], 4, 120);
      ring(lane, LANE_COLOR[lane] + '88', false);
    }
    if (G.hp <= 0) finish(true);
  }

  function missNote(n) {
    n.judged = true;
    n.kind = 'miss';
    G.counts.miss++;
    G.combo = 0;
    G.hp = clamp(G.hp + HP.miss, 0, 100);
    scoreDirty = true;
    showJudge('miss');
    updateFever();
    if (G.counts.miss % 2 === 1) NPAudio.playEl(cdEl('hitM'));
    if (G.hp <= 0) finish(true);
  }

  var judgeTimer = 0;
  function showJudge(kind) {
    var el = els.judge;
    var txt = kind === 'perfect' ? 'PERFECT' : kind === 'great' ? 'GREAT' : kind === 'good' ? 'GOOD' : 'MISS';
    el.textContent = txt;
    el.className = 'judge ' + kind;
    void el.offsetWidth;
    el.className = 'judge ' + kind + ' pop';
    if (judgeTimer) root.clearTimeout(judgeTimer);
    judgeTimer = root.setTimeout(function () {
      el.className = 'judge ' + kind + ' fade';
    }, 260);
  }

  /* ---------- frame ---------- */
  function frame(ts) {
    raf = 0;
    if (!ts) ts = now();
    var dt = Math.min(0.05, (ts - (lastFrameT || ts)) / 1000);
    lastFrameT = ts;

    resize();

    if (G.state === 'play') {
      var t = clock();
      if (t < G.songT - 0.5) t = G.songT;
      G.songT = t;
      var lim = t - WIN.good;
      while (G.idx < G.notes.length && G.notes[G.idx].t < lim) {
        var n = G.notes[G.idx];
        if (!n.judged) missNote(n);
        G.idx++;
        if (G.state !== 'play') break;
      }
      if (G.state === 'play' && t >= G.chart.duration + 0.35) finish(false);
      updateHud();
    }
    updateParts(dt);
    draw();
    if (G.state === 'play' || G.state === 'paused' || G.state === 'count' || G.state === 'loading') {
      raf = root.requestAnimationFrame(frame);
    }
  }

  function ensureLoop() {
    if (!raf) raf = root.requestAnimationFrame(frame);
  }

  function updateHud() {
    var pv = Math.round(clamp(G.songT / G.chart.duration * 100, 0, 100) * 2) / 2;
    if (pv !== lastProg) { lastProg = pv; els.progFill.style.width = pv + '%'; }
    var hv = Math.round(clamp(G.hp, 0, 100));
    if (hv !== lastHp) { lastHp = hv; els.hpFill.style.width = hv + '%'; }
    var fv = Math.round(clamp(G.combo / 20, 0, 1) * 100);
    if (fv !== lastFever) {
      lastFever = fv;
      if (els.feverFill) {
        els.feverFill.style.width = fv + '%';
        els.feverFill.className = fv >= 100 ? 'full' : '';
      }
    }
    els.hpFill.className = G.hp < 34 ? 'low' : (G.fever ? 'fever' : '');
    if (scoreDirty) {
      scoreDirty = false;
      els.pScore.textContent = fmt(G.score);
      els.pCombo.textContent = G.combo;
      var tot = G.counts.perfect + G.counts.great + G.counts.good + G.counts.miss;
      var accv = tot ? (G.counts.perfect * 1 + G.counts.great * 0.7 + G.counts.good * 0.4) / tot * 100 : 100;
      els.pAcc.textContent = accv.toFixed(1) + '%';
      var big = G.combo >= 5;
      els.comboBig.classList.toggle('on', big);
      if (big) els.comboBigNum.textContent = G.combo;
    }
  }

  function updateParts(dt) {
    var i;
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= (1 - 2.2 * dt);
    }
    for (i = rings.length - 1; i >= 0; i--) {
      rings[i].p += dt * 2.6;
      if (rings[i].p >= 1) rings.splice(i, 1);
    }
  }

  /* ---------- draw ---------- */
  function draw() {
    if (!ctx || !cw) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    var i, n, x, y;
    var t = G.songT;

    /* 레인 배경 */
    for (i = 0; i < 4; i++) {
      var gx = laneW * i;
      ctx.fillStyle = laneGrads[i];
      ctx.fillRect(gx, 0, laneW, ch);
      ctx.fillStyle = 'rgba(140,180,255,0.10)';
      ctx.fillRect(gx, 0, 1, ch);
    }
    ctx.fillStyle = 'rgba(140,180,255,0.10)';
    ctx.fillRect(cw - 1, 0, 1, ch);

    /* 비트 라인 */
    if (G.chart) {
      var spb = G.chart.spb;
      var b0 = Math.floor(t / spb) - 1;
      for (var b = b0; b < b0 + 12; b++) {
        var bt = b * spb;
        if (bt < 0) continue;
        y = hitY - (bt - t) * pxPerSec;
        if (y < -2 || y > ch) continue;
        var isBar = (b % 4 === 0);
        ctx.fillStyle = isBar ? 'rgba(150,200,255,0.16)' : 'rgba(150,200,255,0.06)';
        ctx.fillRect(0, y, cw, isBar ? 1.5 : 1);
      }
    }

    /* 판정선 */
    ctx.fillStyle = G.fever ? lineGradFever : lineGrad;
    ctx.fillRect(0, hitY - 16, cw, 32);
    ctx.fillStyle = G.fever ? '#ff8fe0' : '#c9f6ff';
    ctx.fillRect(0, hitY - 1.5, cw, 3);

    /* 히트 링 */
    for (i = 0; i < rings.length; i++) {
      var r = rings[i];
      var rr = 12 + r.p * (r.big ? 92 : 60);
      ctx.beginPath();
      ctx.arc(laneW * (r.lane + 0.5), hitY, rr, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - r.p) * 0.9;
      ctx.lineWidth = r.big ? 3 : 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* 노트 */
    if (G.chart && sprites.length) {
      var pw = noteW, ph = noteH;
      for (i = Math.max(0, G.idx - 6); i < G.notes.length; i++) {
        n = G.notes[i];
        if (n.t < t - 0.4) continue;
        if (n.t > t + G.chart.approach + 0.2) break;
        if (n.judged) continue;
        y = hitY - (n.t - t) * pxPerSec;
        if (y < -40 || y > ch + 40) continue;
        x = laneW * (n.lane + 0.5);
        ctx.drawImage(sprites[n.lane], x - pw / 2, y - ph / 2, pw, ph);
      }
    }

    /* 파티클 */
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function hexA(hex, a) {
    var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ---------- finish ---------- */
  function finish(failed) {
    if (G.finished) return;
    G.finished = true;
    G.state = 'result';
    if (music) NPAudio.stopEl(music, false);
    els.stage.classList.remove('fever');
    var c = G.counts;
    var tot = c.perfect + c.great + c.good + c.miss;
    var acc = tot ? (c.perfect * 1 + c.great * 0.7 + c.good * 0.4) / tot * 100 : 0;
    var rank;
    if (failed) rank = 'F';
    else if (acc >= 96) rank = 'S';
    else if (acc >= 88) rank = 'A';
    else if (acc >= 78) rank = 'B';
    else rank = 'C';
    var rec = {
      score: G.score, acc: Math.round(acc * 10) / 10, rank: rank,
      combo: G.maxCombo, date: Date.now()
    };
    var key = G.diffKey;
    var prev = loadBest(key);
    var isNew = !prev || rec.score > prev.score;
    var plays = prev ? (prev.plays || 0) + 1 : 1;
    rec.plays = plays;
    if (isNew || !prev) saveBest(key, rec);
    else saveBest(key, { score: prev.score, acc: prev.acc, rank: prev.rank, combo: prev.combo, plays: plays, date: prev.date });

    root.NP.UI.showResult({
      failed: failed, rank: rank, acc: acc, score: G.score, maxCombo: G.maxCombo,
      counts: c, total: tot, isNew: isNew, diffKey: key,
      best: isNew ? rec : prev
    });
    NPAudio.playEl(cdEl(failed ? 'fail' : 'clear'));
  }

  function quit() {
    cdToken++;
    G.state = 'idle';
    G.finished = true;
    if (cdTimer) { root.clearTimeout(cdTimer); cdTimer = 0; }
    if (music) { NPAudio.stopEl(music, true); }
    els.count.classList.remove('on');
    els.stage.classList.remove('fever');
    els.tapStart.classList.remove('on');
    els.pausePanel.classList.remove('on');
  }

  function pause() {
    if (G.state !== 'play') return;
    G.state = 'paused';
    if (music) NPAudio.stopEl(music, false);
    els.pausePanel.classList.add('on');
  }
  function resume() {
    if (G.state !== 'paused') return;
    els.pausePanel.classList.remove('on');
    G.state = 'play';
    G.lastCT = -1;
    lastNow = now();
    if (music) {
      var p = NPAudio.playEl(music, null);
      if (p && p.then) p.then(null, function () { els.pausePanel.classList.add('on'); G.state = 'paused'; });
    }
  }

  function showPads(on) {
    els.pads.classList.toggle('hidden', !on);
  }

  /* ---------- events ---------- */
  function flashOn(lane) {
    var el = els.padEls[lane];
    if (el) el.classList.add('on');
  }
  function flashOff(lane) {
    var el = els.padEls[lane];
    if (el) el.classList.remove('on');
  }

  function init() {
    els.pScore = $('g-score');
    els.pAcc = $('g-acc');
    els.pCombo = $('g-combo');
    els.hpFill = $('g-hp');
    els.progFill = $('g-prog');
    els.feverFill = $('g-fever');
    els.judge = $('g-judge');
    els.comboBig = $('g-comboBig');
    els.comboBigNum = $('g-comboBigNum');
    els.stage = $('g-stage');
    els.pads = $('g-pads');
    els.count = $('g-count');
    els.loading = $('g-loading');
    els.loadingText = $('g-loadingText');
    els.pausePanel = $('g-pausePanel');
    els.tapStart = $('g-tapStart');
    cvs = $('g-canvas');
    ctx = cvs ? cvs.getContext('2d') : null;
    buildSprites();

    els.padEls = [];
    var pads = document.querySelectorAll('#g-pads .pad');
    for (var i = 0; i < pads.length; i++) {
      (function (el, lane) {
        els.padEls[lane] = el;
        el.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          if (el.setPointerCapture) { try { el.setPointerCapture(e.pointerId); } catch (err) {} }
          flashOn(lane);
          press(lane);
        }, { passive: false });
        el.addEventListener('pointerup', function (e) {
          e.preventDefault();
          flashOff(lane);
        }, { passive: false });
        el.addEventListener('pointercancel', function () { flashOff(lane); });
        el.addEventListener('pointerleave', function () { flashOff(lane); });
        el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      })(pads[i], parseInt(pads[i].getAttribute('data-lane'), 10) || 0);
    }

    document.addEventListener('keydown', function (e) {
      var k = e.key ? e.key.toLowerCase() : '';
      if (e.repeat) return;
      var lane = k === 'd' ? 0 : k === 'f' ? 1 : k === 'j' ? 2 : k === 'k' ? 3 : -1;
      if (lane < 0) {
        if (k === 'escape' && G.state === 'play') pause();
        return;
      }
      e.preventDefault();
      flashOn(lane);
      press(lane);
    });
    document.addEventListener('keyup', function (e) {
      var k = e.key ? e.key.toLowerCase() : '';
      var lane = k === 'd' ? 0 : k === 'f' ? 1 : k === 'j' ? 2 : k === 'k' ? 3 : -1;
      if (lane >= 0) flashOff(lane);
    });

    var pb = $('g-pause');
    if (pb) pb.addEventListener('click', function () { pause(); });
    var rb = $('g-resume');
    if (rb) rb.addEventListener('click', function () { resume(); });
    var qb = $('g-quit');
    if (qb) qb.addEventListener('click', function () { quit(); root.NP.UI.show('title'); });
    var ts = $('g-tapStart');
    if (ts) ts.addEventListener('click', function () { ts.classList.remove('on'); beginPlay(); });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.state === 'play') pause();
    });

    raf = root.requestAnimationFrame(frame);
  }

  root.NPGame = {
    init: init,
    start: start,
    quit: quit,
    pause: pause,
    resume: resume,
    state: function () { return G.state; },
    best: loadBest,
    G: G
  };
})(window);
