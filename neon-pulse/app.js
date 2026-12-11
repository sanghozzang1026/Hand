/* ============================================================
   NEON PULSE :: app.js  —  화면 전환 / 모드 스위치 / 최고 기록
   ============================================================ */
(function (root) {
  'use strict';

  var NP = root.NP = root.NP || {};
  var cur = 'title';
  var lastDiff = 'normal';
  var djReady = false;

  function $(id) { return document.getElementById(id); }
  function fmt(n) {
    var s = String(Math.round(n || 0)), out = '', c = 0;
    for (var i = s.length - 1; i >= 0; i--) { out = s.charAt(i) + out; if (++c % 3 === 0 && i > 0) out = ',' + out; }
    return out;
  }

  var SCREENS = { title: 's-title', play: 's-play', result: 's-result', dj: 's-dj' };

  function show(name) {
    for (var k in SCREENS) {
      var el = $(SCREENS[k]);
      if (el) el.classList.toggle('on', k === name);
    }
    cur = name;
    var isDj = name === 'dj';
    var modes = document.querySelectorAll('.modes button');
    for (var i = 0; i < modes.length; i++) {
      var m = modes[i].getAttribute('data-mode');
      modes[i].classList.toggle('on', (m === 'dj') === isDj);
    }
  }

  function refreshBest() {
    var keys = ['easy', 'normal', 'hard'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var rec = root.NPGame.best(k);
      var sc = $('best-' + k), rk = $('rank-' + k);
      if (!sc || !rk) continue;
      if (rec) {
        sc.textContent = fmt(rec.score);
        rk.textContent = rec.rank || '-';
        rk.className = rec.rank || '';
        rk.style.visibility = 'visible';
      } else {
        sc.textContent = '미플레이';
        rk.textContent = '';
        rk.className = '';
        rk.style.visibility = 'hidden';
      }
    }
  }

  function showResult(r) {
    var d = root.NPChart.DIFF[r.diffKey] || root.NPChart.DIFF.normal;
    var rk = $('r-rank');
    rk.textContent = r.rank;
    rk.setAttribute('data-rank', r.rank);
    $('r-diff').textContent = d.name + ' · ' + d.bpm + ' BPM';
    $('r-score').textContent = fmt(r.score);
    $('r-acc').textContent = r.acc.toFixed(1) + '%';
    $('r-combo').textContent = r.maxCombo;
    $('r-perfect').textContent = r.counts.perfect;
    $('r-great').textContent = r.counts.great;
    $('r-good').textContent = r.counts.good;
    $('r-miss').textContent = r.counts.miss;
    $('r-new').classList.toggle('on', !!r.isNew && !r.failed);
    var bst = r.best || r;
    $('r-best').textContent = 'BEST ' + fmt(bst.score || 0) + (bst.rank ? ' · ' + bst.rank : '');
    lastDiff = r.diffKey;
    refreshBest();
    show('result');
  }

  var djTries = 0;
  function ensureDJ() {
    if (djReady) return;
    try { root.NPDJ.init(); djReady = true; }
    catch (e) {
      djTries++;
      if (djTries < 4) root.setTimeout(ensureDJ, 300);
    }
  }

  function gotoMode(mode) {
    root.NPAudio.unlock();
    if (mode === 'dj') {
      root.NPGame.quit();
      ensureDJ();
      show('dj');
      if (djReady) root.NPDJ.enter();
    } else {
      root.NPDJ.leave();
      refreshBest();
      show('title');
    }
  }

  function bind() {
    var modes = document.querySelectorAll('.modes button');
    for (var i = 0; i < modes.length; i++) {
      (function (b) {
        b.addEventListener('click', function () {
          gotoMode(b.getAttribute('data-mode'));
        });
      })(modes[i]);
    }

    var diffs = document.querySelectorAll('.diff');
    for (var j = 0; j < diffs.length; j++) {
      (function (b) {
        b.addEventListener('click', function () {
          var key = b.getAttribute('data-diff');
          lastDiff = key;
          root.NPAudio.unlock();
          root.NPGame.start(key);
        });
      })(diffs[j]);
    }

    var retry = $('r-retry'), home = $('r-home');
    if (retry) retry.addEventListener('click', function () {
      root.NPAudio.unlock();
      root.NPGame.start(lastDiff);
    });
    if (home) home.addEventListener('click', function () {
      root.NPGame.quit();
      refreshBest();
      show('title');
    });

    root.addEventListener('resize', function () {
      if (cur === 'dj' && root.NPDJ) root.NPDJ.layout();
    });

    document.addEventListener('visibilitychange', function () {
      if (cur !== 'dj' || !djReady) return;
      if (document.hidden) root.NPDJ.leave();
      else root.NPDJ.enter();
    });
  }

  function boot() {
    root.NPGame.init();
    bind();
    refreshBest();
    show('title');
    // 첫 터치에서 오디오 잠금 해제
    var once = function () {
      root.NPAudio.unlock();
      document.removeEventListener('pointerdown', once, true);
    };
    document.addEventListener('pointerdown', once, true);
  }

  NP.UI = { show: show, showResult: showResult, refreshBest: refreshBest };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
