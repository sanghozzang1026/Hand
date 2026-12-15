/* ESCAPE OPS — 🎯 관제실 CAM 사람 추적 (Person Tracking)
 *
 * 관제실 CAM 1~5 타일의 <video>/스냅샷 <img> 를 직접 분석해
 *  · 움직임이 몰린 영역을 타깃 바운딩 박스로 잡고
 *  · 최근 이동 궤적(Trail)을 페이딩 라인으로 남기고
 *  · 좌·중·우 / 상·중·하 구역과 이동 방향을 표시한다.
 *  · 🔍 추적 줌을 켜면 타깃이 화면 가운데에 오도록 영상을 부드럽게 확대·이동한다.
 *
 * 원칙
 *  · 관제실 전용 — ?mode=cam1~5, ?mode=tv 등 참가자 화면에는 아무 것도 만들지 않는다.
 *  · DOM 은 캔버스 1장만 추가하고 pointer-events: none (조작을 가로막지 않는다).
 *  · 모든 분석은 작은 오프스크린 캔버스(96×72)에서 하고, 그리기만 타일 해상도로 한다.
 */
(function (global) {
  'use strict';

  const CAM_MAX = 5;

  /* ---------- 분석 파라미터 ---------- */
  const SW = 96;                 // 분석 가로 해상도
  const SH = 72;                 // 분석 세로 해상도
  const CW = 4;                  // 셀 크기(px) → 24 × 18 그리드
  const CH = 4;
  const GW = SW / CW;
  const GH = SH / CH;
  const PIX = 11;                // 픽셀당 의미 있는 밝기차
  const SAMPLE_MS = 90;          // 캠별 분석 주기 (~11fps)
  const LOST_MS = 850;           // 타깃을 놓친 뒤 위치를 붙잡고 있는 시간
  const FADE_MS = 600;           // 그 뒤 페이드아웃 시간
  const TRAIL_MAX = 26;
  const TRAIL_MS = 3200;
  const ZOOM_MAX = 2.05;

  const st = {
    on: false,
    zoom: false,
    cams: {},          // n → 상태
    started: 0,
    mode: ''
  };

  let root = null;
  let raf = 0;
  let lastDraw = 0;
  let dpr = 1;

  function camOf(n) {
    let c = st.cams[n];
    if (!c) {
      c = st.cams[n] = {
        own: null,          // null = 전체 설정을 따름
        status: 'idle',     // idle | scanning | tracking | locked | nosrc
        box: null,          // 정규화(0~1) 바운딩 박스 {x,y,w,h}
        raw: null,
        px: null,           // 화면(타일) 좌표 박스
        cx: 0, cy: 0,       // 정규화 중심
        trail: [],
        lastSeen: 0,
        lockAt: 0,
        motion: 0,
        frames: 0,
        lost: 0,
        multi: 0,
        z: 1, tx: 0, ty: 0,
        zTarget: 1, txTarget: 0, tyTarget: 0,
        lastSample: 0,
        lastPush: 0,
        color: 'off'
      };
    }
    return c;
  }

  function enabled(n) {
    const c = camOf(n);
    if (c.own === false) return false;
    if (c.own === true) return true;
    return !!st.on;
  }

  /* ---------- DOM ---------- */

  function stageOf(n) {
    const tile = document.getElementById('cam' + n);
    return tile ? tile.querySelector('.cam-stage') : null;
  }

  function canvasOf(n) {
    return document.getElementById('trk' + n);
  }

  function videoOf(n) {
    return document.getElementById('v' + n);
  }

  function snapOf(n) {
    return document.getElementById('snap' + n);
  }

  // 지금 그릴 수 있는 영상 소스 — WebRTC 영상 우선, 없으면 스냅샷 이미지
  function sourceOf(n) {
    const v = videoOf(n);
    if (v && v.readyState >= 2 && v.videoWidth > 0 && !v.paused) {
      return { el: v, w: v.videoWidth, h: v.videoHeight, kind: 'video' };
    }
    const img = snapOf(n);
    if (img && !img.hidden && img.complete && img.naturalWidth > 0) {
      return { el: img, w: img.naturalWidth, h: img.naturalHeight, kind: 'snap' };
    }
    const v2 = videoOf(n);
    if (v2 && v2.readyState >= 2 && v2.videoWidth > 0) {
      return { el: v2, w: v2.videoWidth, h: v2.videoHeight, kind: 'video' };
    }
    return null;
  }

  /* ---------- 분석 ---------- */

  function analyze(n, now) {
    const c = camOf(n);
    const src = sourceOf(n);
    if (!src) {
      c.status = 'nosrc';
      c.box = null;
      c.motion = 0;
      return;
    }
    const g = c.g || (c.g = {});
    if (!g.cv) {
      g.cv = document.createElement('canvas');
      g.cv.width = SW;
      g.cv.height = SH;
      g.ctx = g.cv.getContext('2d', { willReadFrequently: true });
    }
    if (!g.ctx) return;
    let data;
    try {
      g.ctx.drawImage(src.el, 0, 0, SW, SH);
      data = g.ctx.getImageData(0, 0, SW, SH).data;
    } catch (e) {
      c.status = 'nosrc';
      return;
    }
    const N = SW * SH;
    const lum = g.lum || (g.lum = new Float32Array(N));
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      lum[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    }
    const prev = g.prev;
    if (!prev) { g.prev = new Float32Array(lum); c.frames++; return; }   // 첫 프레임은 기준으로만

    // 셀별 움직임 에너지 + 움직인 픽셀 수
    const E = g.E || (g.E = new Float32Array(GW * GH));
    const HIT = g.HIT || (g.HIT = new Uint16Array(GW * GH));
    E.fill(0);
    HIT.fill(0);
    for (let y = 0; y < SH; y++) {
      const row = (y / CH) | 0;
      for (let x = 0; x < SW; x++) {
        const i = y * SW + x;
        const d = lum[i] - prev[i];
        if (d > PIX || d < -PIX) {
          const k = row * GW + ((x / CW) | 0);
          E[k] += d < 0 ? -d : d;
          HIT[k]++;
        }
      }
    }
    g.prev.set(lum);        // 다음 프레임의 기준 (prev 는 여기서만 갱신한다)
    const cellArea = CW * CH;
    // 배경 잡음에 맞춰 문턱값을 스스로 조절한다 (밝은 야간투시 화면에서도 오검출이 적게)
    const sorted = g.sorted || (g.sorted = new Float32Array(GW * GH));
    for (let i = 0; i < E.length; i++) sorted[i] = E[i] / cellArea;
    const srt = Array.prototype.slice.call(sorted).sort((a, b) => a - b);
    const median = srt[(srt.length / 2) | 0] || 0;
    const thr = Math.max(2.6, median * 2.3 + 1.5);

    const cells = [];
    for (let k = 0; k < E.length; k++) {
      const e = E[k] / cellArea;
      if (e > thr && HIT[k] >= 2) cells.push({ k, e: e - thr });
    }

    const clusters = groupClusters(cells, thr);
    c.frames++;
    c.multi = clusters.length > 1 && clusters[1].cells >= 3 ? clusters.length : (clusters.length ? 1 : 0);

    if (!clusters.length) {
      c.motion = Math.max(0, Math.round(c.motion * 0.6));
      const since = now - (c.lastSeen || 0);
      if (!c.lastSeen) { c.status = 'scanning'; }
      else if (since <= LOST_MS) { c.status = 'tracking'; }
      else if (since <= LOST_MS + FADE_MS) { c.status = 'fading'; }
      else { c.status = 'scanning'; c.box = null; c.raw = null; c.trail.length = 0; c.lost++; }
      return;
    }

    const top = clusters[0];
    const raw = {
      x: Math.max(0, (top.c0 * CW) / SW - CW / SW * 0.6),
      y: Math.max(0, (top.r0 * CH) / SH - CH / SH * 0.6),
      w: Math.min(1, ((top.c1 - top.c0 + 1) * CW) / SW + CW / SW * 1.2),
      h: Math.min(1, ((top.r1 - top.r0 + 1) * CH) / SH + CH / SH * 1.2)
    };
    raw.w = Math.min(raw.w, 1 - raw.x);
    raw.h = Math.min(raw.h, 1 - raw.y);

    const fresh = !c.box || (now - (c.lastSeen || 0) > LOST_MS + FADE_MS) ||
      (c.cx && (Math.abs(c.cx - (raw.x + raw.w / 2)) + Math.abs(c.cy - (raw.y + raw.h / 2)) > 0.25));
    if (fresh) {
      c.box = raw;
      c.lockAt = now;
      c.trail.length = 0;      // 다른 사람으로 다시 잠금 — 예전 궤적은 지운다
    } else {
      const a = 0.42;
      c.box = {
        x: c.box.x + (raw.x - c.box.x) * a,
        y: c.box.y + (raw.y - c.box.y) * a,
        w: c.box.w + (raw.w - c.box.w) * a,
        h: c.box.h + (raw.h - c.box.h) * a
      };
    }
    c.raw = raw;
    c.cx = c.box.x + c.box.w / 2;
    c.cy = c.box.y + c.box.h / 2;
    c.lastSeen = now;
    c.status = (now - c.lockAt < 900) ? 'locked' : 'tracking';
    c.motion = Math.max(0, Math.min(99, Math.round(top.score * 4 + 20)));

    // 궤적 — 너무 촘촘하지 않게, 최근 것만 남긴다
    const last = c.trail[c.trail.length - 1];
    if (last && Math.abs(last.x - c.cx) + Math.abs(last.y - c.cy) > 0.3) {
      c.trail.length = 0;        // 다른 사람으로 타깃이 뛴 경우 — 엉뚱한 선을 긋지 않는다
    }
    const moved = !last || Math.abs(last.x - c.cx) + Math.abs(last.y - c.cy) > 0.012;
    if (moved && now - c.lastPush > 70) {
      c.lastPush = now;
      c.trail.push({ x: c.cx, y: c.cy, t: now });
      if (c.trail.length > TRAIL_MAX) c.trail.shift();
    }
    while (c.trail.length && now - c.trail[0].t > TRAIL_MS) c.trail.shift();
  }

  // 8-이웃 셀 묶기 — 움직임이 붙어 있는 영역을 하나의 타깃으로 본다
  function groupClusters(cells, thr) {
    if (!cells.length) return [];
    const map = new Map();
    cells.forEach((c) => map.set(c.k, c));
    const seen = new Set();
    const out = [];
    cells.forEach((start) => {
      if (seen.has(start.k)) return;
      const stack = [start.k];
      seen.add(start.k);
      let score = 0, n = 0;
      let r0 = GH, r1 = -1, c0 = GW, c1 = -1;
      while (stack.length) {
        const k = stack.pop();
        const cell = map.get(k);
        if (!cell) continue;
        score += cell.e;
        n++;
        const r = (k / GW) | 0;
        const col = k % GW;
        if (r < r0) r0 = r; if (r > r1) r1 = r;
        if (col < c0) c0 = col; if (col > c1) c1 = col;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const rr = r + dr, cc = col + dc;
            if (rr < 0 || rr >= GH || cc < 0 || cc >= GW) continue;
            const kk = rr * GW + cc;
            if (!seen.has(kk) && map.has(kk)) { seen.add(kk); stack.push(kk); }
          }
        }
      }
      out.push({ cells: n, score: score, r0: r0, r1: r1, c0: c0, c1: c1 });
    });
    return out
      .filter((cl) => cl.cells >= 2 && cl.score > thr)
      .sort((a, b) => b.score - a.score);
  }

  /* ---------- 표시 좌표 ---------- */

  // 타일 기준 좌표계를 한 번만 계산해 둔다 (object-fit: cover + 줌 transform 반영)
  function mapBasis(n) {
    const stage = stageOf(n);
    const src = sourceOf(n);
    if (!stage || !src) return null;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return null;
    const scale = Math.max(W / src.w, H / src.h);
    const dw = src.w * scale, dh = src.h * scale;
    const c = camOf(n);
    return {
      ox: (W - dw) / 2, oy: (H - dh) / 2, dw: dw, dh: dh,
      cx: W / 2, cy: H / 2, z: c.z, tx: c.tx, ty: c.ty, W: W, H: H
    };
  }

  function mapWith(b, nx, ny) {
    if (!b) return null;
    const ux = b.ox + nx * b.dw;
    const uy = b.oy + ny * b.dh;
    return {
      x: b.cx + b.z * (ux - b.cx) + b.tx,
      y: b.cy + b.z * (uy - b.cy) + b.ty,
      ux: ux, uy: uy, W: b.W, H: b.H
    };
  }

  // 정규화 좌표 → 타일 픽셀 (단발 호출용)
  function mapPoint(n, nx, ny) {
    return mapWith(mapBasis(n), nx, ny);
  }

  function palette(n) {
    const tile = document.getElementById('cam' + n);
    const mode = tile ? (tile.dataset.nv || 'off') : 'off';
    if (mode === 'nvg') return { main: '#8dffb4', soft: 'rgba(120,255,170,.42)', glow: 'rgba(80,255,140,.55)', tag: '#0b2a17' };
    if (mode === 'ir') return { main: '#d6e6ff', soft: 'rgba(200,220,255,.42)', glow: 'rgba(180,205,255,.5)', tag: '#131a26' };
    return { main: '#45e6ff', soft: 'rgba(70,225,255,.40)', glow: 'rgba(60,210,255,.55)', tag: '#08222b' };
  }

  /* ---------- 그리기 ---------- */

  function draw(n, now) {
    const cv = canvasOf(n);
    const stage = stageOf(n);
    if (!cv || !stage) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const pxW = Math.max(1, Math.round(W * dpr));
    const pxH = Math.max(1, Math.round(H * dpr));
    if (cv.width !== pxW || cv.height !== pxH) { cv.width = pxW; cv.height = pxH; }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (!enabled(n)) return;
    const src = sourceOf(n);
    if (!src) return;
    const c = camOf(n);
    const pal = palette(n);
    const B = mapBasis(n);
    if (!B) return;
    const fs = Math.max(8, Math.min(11.5, W * 0.036));
    const F = '700 ' + fs + 'px "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace';

    // 스캔 프레임 — 켜져 있다는 것만 조용히 알린다
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 1;
    const g = Math.max(6, Math.min(14, W * 0.05));
    corner(ctx, 2, 2, W - 4, H - 4, g, 0.55);

    const age = now - (c.lastSeen || 0);
    const fading = c.box && age > LOST_MS;
    const fade = fading ? Math.max(0, 1 - (age - LOST_MS) / FADE_MS) : 1;

    // 이동 궤적
    if (c.trail.length > 1 && fade > 0) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < c.trail.length; i++) {
        const p0 = mapWith(B, c.trail[i - 1].x, c.trail[i - 1].y);
        const p1 = mapWith(B, c.trail[i].x, c.trail[i].y);
        if (!p0 || !p1) continue;
        const k = i / c.trail.length;
        ctx.globalAlpha = k * k * 0.75 * fade;
        ctx.strokeStyle = pal.main;
        ctx.lineWidth = 0.9 + 2.2 * k;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      const tip = mapWith(B, c.trail[c.trail.length - 1].x, c.trail[c.trail.length - 1].y);
      if (tip) {
        ctx.globalAlpha = 0.9 * fade;
        ctx.fillStyle = pal.main;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (c.box && fade > 0) {
      const a = mapWith(B, c.box.x, c.box.y);
      const b = mapWith(B, c.box.x + c.box.w, c.box.y + c.box.h);
      const mx = mapWith(B, c.cx, c.cy);
      if (a && b && mx) {
        // 확대 등으로 박스 일부가 화면 밖으로 나가면 화면 안으로 잘라 그린다
        const bx0 = Math.min(a.x, b.x), by0 = Math.min(a.y, b.y);
        const bx1 = Math.max(a.x, b.x), by1 = Math.max(a.y, b.y);
        const x0 = Math.max(1, Math.min(B.W - 2, bx0));
        const y0 = Math.max(1, Math.min(B.H - 2, by0));
        const x1 = Math.max(x0 + 4, Math.min(B.W - 1, bx1));
        const y1 = Math.max(y0 + 4, Math.min(B.H - 1, by1));
        const bw = Math.max(6, x1 - x0), bh = Math.max(6, y1 - y0);
        const lock = c.status === 'locked';
        ctx.globalAlpha = fade;
        ctx.strokeStyle = lock ? '#ff3b57' : pal.main;
        ctx.shadowColor = lock ? 'rgba(255,60,90,.55)' : pal.glow;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 1.6;
        bracket(ctx, x0, y0, bw, bh, Math.max(7, Math.min(20, Math.min(bw, bh) * 0.32)));

        // 중앙 십자선
        const cx = mx.x, cy = mx.y;
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.95 * fade;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy); ctx.lineTo(cx - 3, cy);
        ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 9, cy);
        ctx.moveTo(cx, cy - 9); ctx.lineTo(cx, cy - 3);
        ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + 9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
        ctx.stroke();

        // 상태 라벨 — 박스 안쪽 위에 붙여 화면 밖으로 잘리지 않게 한다
        const label = lock ? 'TARGET LOCKED' : (c.status === 'fading' ? 'SIGNAL LOST' : 'TRACKING');
        ctx.font = F;
        const tw = ctx.measureText(label).width;
        const lh = fs + 5;
        const inside = bh > lh + 10;
        const lx = Math.max(2, Math.min(x0, B.W - tw - 12));
        const ly = inside ? y0 + 2 : Math.max(2, y0 - lh - 2);
        ctx.globalAlpha = fade;
        ctx.fillStyle = lock ? 'rgba(255,45,75,.92)' : 'rgba(4,12,18,.78)';
        ctx.fillRect(lx, ly, tw + 10, lh);
        ctx.fillStyle = lock ? '#fff' : pal.main;
        ctx.fillText(label, lx + 5, ly + fs + 2);

        // 구역 · 이동 방향 · 움직임 세기 — 박스 아래 한 줄
        const dir = directionOf(c);
        const zone = zoneOf(c.cx, c.cy);
        const read = zone + (dir ? ' ' + dir : '') + ' · ' + (c.motion || 0) + '%' +
          (c.multi > 1 ? ' · ' + c.multi + '명' : '');
        ctx.font = F;
        const rw = ctx.measureText(read).width;
        const ry = 5;                            // 좌상단 고정 HUD — 타깃을 가리지 않는다
        const rx = 6;
        ctx.globalAlpha = 0.9 * fade;
        ctx.fillStyle = 'rgba(4,12,18,.72)';
        ctx.fillRect(rx, ry, rw + 10, lh);
        ctx.fillStyle = pal.main;
        ctx.fillText(read, rx + 5, ry + fs + 2);
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }
    } else if (!c.box || fade <= 0) {
      // SCANNING... — 움직임을 기다리는 상태
      const dots = 1 + (Math.floor(now / 400) % 3);
      const txt = 'SCANNING' + '.'.repeat(dots);
      ctx.font = F;
      ctx.fillStyle = pal.main;
      ctx.globalAlpha = 0.72 + 0.18 * Math.sin(now / 300);
      ctx.fillText(txt, 8, fs + 6);
      ctx.globalAlpha = 1;
      // 아주 옅은 스캔라인
      const sy = ((now / 26) % (H + 40)) - 20;
      const grad = ctx.createLinearGradient(0, sy - 14, 0, sy + 14);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, pal.soft);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(0, sy - 14, W, 28);
      ctx.globalAlpha = 1;
    }

    // 우측 상단 — 추적 중이 아닐 때만 움직임 세기를 보여준다 (박스 라벨과 겹치지 않게)
    if (!c.box && c.motion > 0) {
      ctx.font = F;
      const t = 'MOTION ' + (c.motion || 0);
      const tw = ctx.measureText(t).width;
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = 'rgba(4,12,18,.68)';
      ctx.fillRect(W - tw - 12, 5, tw + 9, fs + 5);
      ctx.fillStyle = pal.main;
      ctx.fillText(t, W - tw - 8, fs + 7);
      ctx.globalAlpha = 1;
    }
  }

  function corner(ctx, x, y, w, h, g, alpha) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    // 좌상
    ctx.moveTo(x, y + g); ctx.lineTo(x, y); ctx.lineTo(x + g, y);
    // 우상
    ctx.moveTo(x + w - g, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + g);
    // 우하
    ctx.moveTo(x + w, y + h - g); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - g, y + h);
    // 좌하
    ctx.moveTo(x + g, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - g);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function bracket(ctx, x, y, w, h, g) {
    ctx.beginPath();
    ctx.moveTo(x, y + g); ctx.lineTo(x, y); ctx.lineTo(x + g, y);
    ctx.moveTo(x + w - g, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + g);
    ctx.moveTo(x + w, y + h - g); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - g, y + h);
    ctx.moveTo(x + g, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - g);
    ctx.stroke();
  }

  const DIRS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  function directionOf(c) {
    const n = c.trail.length;
    if (n < 3) return '';
    const a = c.trail[Math.max(0, n - 8)];
    const b = c.trail[n - 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) < 0.02) return '';
    let ang = Math.atan2(dy, dx) * 180 / Math.PI;
    if (ang < 0) ang += 360;
    return DIRS[Math.round(ang / 45) % 8];
  }

  function zoneOf(x, y) {
    const hz = x < 0.34 ? '좌' : (x < 0.67 ? '중' : '우');
    const vt = y < 0.34 ? '상' : (y < 0.67 ? '중' : '하');
    return hz + '·' + vt;
  }

  /* ---------- 🔍 추적 줌 ---------- */

  function applyZoom(n, dt) {
    const c = camOf(n);
    const video = videoOf(n);
    const snap = snapOf(n);
    const on = enabled(n) && st.zoom && !!c.box && c.status !== 'scanning';
    let zT = 1, txT = 0, tyT = 0;
    if (on) {
      // 화면에서 차지하는 '짧은 쪽' 길이로 확대 배율을 정한다
      // (멀리 있는 작은 사람일수록 크게 당겨 보고, 코앞까지 온 사람은 그대로 둔다)
      const size = Math.min(c.box.w, c.box.h);
      zT = size < 0.15 ? ZOOM_MAX : (size < 0.25 ? 1.8 : (size < 0.4 ? 1.5 : (size < 0.55 ? 1.25 : 1)));
      // 대상이 화면을 넘지 않을 만큼만 당긴다 (키가 큰 사람이 화면 밖으로 나가지 않게)
      zT = Math.min(zT, Math.max(1, 0.85 / Math.max(c.box.w, c.box.h)));
      const stage = stageOf(n);
      const B = mapBasis(n);
      const m = B ? mapWith(B, c.cx, c.cy) : null;
      if (m && zT > 1) {
        const W = m.W, H = m.H;
        txT = -zT * (m.ux - W / 2);
        tyT = -zT * (m.uy - H / 2);
        // 확대해도 화면 밖이 비지 않게 이동 범위를 제한한다
        txT = clampPan(txT, zT, W);
        tyT = clampPan(tyT, zT, H);
      } else if (zT <= 1.001) { zT = 1; }
    }
    const k = Math.min(1, (dt || 16) / 150);
    c.z += (zT - c.z) * Math.min(1, k * 2.2);
    // 이동은 줌이 어느 정도 붙은 뒤부터 따라가게 (급격한 흔들림 방지)
    c.tx += (txT * Math.min(1, c.z) - c.tx) * Math.min(1, k * 2.6);
    c.ty += (tyT * Math.min(1, c.z) - c.ty) * Math.min(1, k * 2.6);
    if (Math.abs(c.z - 1) < 0.003 && Math.abs(c.tx) < 0.4 && Math.abs(c.ty) < 0.4) {
      c.z = 1; c.tx = 0; c.ty = 0;
    }
    const tf = (c.z === 1 && !c.tx && !c.ty) ? '' : 'translate(' + c.tx.toFixed(1) + 'px,' + c.ty.toFixed(1) + 'px) scale(' + c.z.toFixed(3) + ')';
    [video, snap].forEach((el) => {
      if (!el) return;
      if (el.__eoTrk === tf) return;
      el.__eoTrk = tf;
      el.style.transformOrigin = '50% 50%';
      el.style.transform = tf;
      if (tf) el.style.willChange = 'transform';
    });
  }

  // 확대 상태에서 타일 가장자리가 비지 않도록 이동량 제한
  function clampPan(t, z, size) {
    const half = size / 2;
    const max = (z - 1) * half;
    return Math.max(-max, Math.min(max, t));
  }

  /* ---------- 루프 ---------- */

  function anyEnabled() {
    for (let n = 1; n <= CAM_MAX; n++) if (enabled(n)) return true;
    return false;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!anyEnabled()) {
      // 전부 OFF — 캔버스를 한 번만 비우고 분석은 하지 않는다
      if (loop.wasOn) {
        loop.wasOn = false;
        for (let n = 1; n <= CAM_MAX; n++) clearCanvas(n);
        publish(true);
      }
      return;
    }
    loop.wasOn = true;
    if (global.document.hidden) return;
    const dt = lastDraw ? Math.min(80, now - lastDraw) : 16;
    lastDraw = now;
    const drawDue = now - (loop.lastPaint || 0) > 33;
    for (let n = 1; n <= CAM_MAX; n++) {
      const c = camOf(n);
      if (enabled(n)) {
        if (now - c.lastSample >= SAMPLE_MS) {
          c.lastSample = now;
          try { analyze(n, now); } catch (e) { c.status = 'nosrc'; }
        }
        applyZoom(n, dt);
        if (drawDue) draw(n, now);
      } else {
        if (c.z !== 1 || c.tx || c.ty) { c.z = 1; c.tx = 0; c.ty = 0; applyZoom(n, dt); }
        clearCanvas(n);
      }
    }
    if (drawDue) loop.lastPaint = now;
    publish(true);
  }

  function clearCanvas(n) {
    const cv = canvasOf(n);
    if (!cv) return;
    const stage = stageOf(n);
    if (stage) {
      const pxW = Math.max(1, Math.round(stage.clientWidth * dpr));
      const pxH = Math.max(1, Math.round(stage.clientHeight * dpr));
      if (cv.width !== pxW || cv.height !== pxH) { cv.width = pxW; cv.height = pxH; }
    }
    const ctx = cv.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
  }

  function pxBox(n) {
    const c = camOf(n);
    if (!c.box) return null;
    const a = mapPoint(n, c.box.x, c.box.y);
    const b = mapPoint(n, c.box.x + c.box.w, c.box.y + c.box.h);
    if (!a || !b) return null;
    return {
      x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)),
      w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y))
    };
  }

  let pubAt = 0;
  function publish(force) {
    const now = Date.now();
    if (!force && now - pubAt < 120) return;
    pubAt = now;
    const cams = {};
    for (let n = 1; n <= CAM_MAX; n++) {
      const c = camOf(n);
      cams[n] = {
        on: enabled(n),
        status: c.status,
        box: c.box ? { x: r4(c.box.x), y: r4(c.box.y), w: r4(c.box.w), h: r4(c.box.h) } : null,
        px: pxBox(n),
        trail: c.trail.length,
        frames: c.frames,
        motion: c.motion,
        zoom: r4(c.z),
        multi: c.multi
      };
    }
    global.__EO_TRACK = { on: st.on, zoom: st.zoom, cams: cams, at: now };
  }

  function r4(v) { return Math.round(v * 10000) / 10000; }

  /* ---------- UI ---------- */

  function toast(msg) {
    if (global.EO && EO.toast) EO.toast(msg, { ms: 2400 });
  }

  function render() {
    const all = document.getElementById('btnTrackAll');
    if (all) {
      all.textContent = '🎯 사람 추적 ' + (st.on ? 'ON' : 'OFF');
      all.classList.toggle('on', !!st.on);
      all.dataset.on = st.on ? '1' : '0';
      all.setAttribute('aria-pressed', st.on ? 'true' : 'false');
      all.title = st.on ? '모든 CAM 사람 추적 끄기' : '모든 CAM 에서 움직이는 사람을 자동으로 따라갑니다';
    }
    const zb = document.getElementById('btnTrackZoom');
    if (zb) {
      zb.textContent = '🔍 추적 줌 ' + (st.zoom ? 'ON' : 'OFF');
      zb.classList.toggle('on', !!st.zoom);
      zb.dataset.on = st.zoom ? '1' : '0';
      zb.setAttribute('aria-pressed', st.zoom ? 'true' : 'false');
      zb.classList.toggle('is-off', !st.on);
    }
    for (let n = 1; n <= CAM_MAX; n++) {
      const b = document.querySelector('[data-trkbtn="' + n + '"]');
      if (!b) continue;
      const on = enabled(n);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = 'CAM ' + n + ' 사람 추적 ' + (on ? 'ON' : 'OFF');
    }
    global.__EO_TRACK_UI = { on: st.on, zoom: st.zoom, cams: [1, 2, 3, 4, 5].map(enabled) };
  }

  function setAll(on) {
    st.on = !!on;
    Object.keys(st.cams).forEach((k) => { st.cams[k].own = null; });
    if (!st.on) {
      Object.keys(st.cams).forEach((k) => {
        const c = st.cams[k];
        c.box = null; c.trail.length = 0; c.status = 'idle'; c.z = 1; c.tx = 0; c.ty = 0;
      });
      resetZoomStyles();
    }
    render();
    publish(true);
    toast(st.on ? '🎯 사람 추적 ON · CAM 1~5 가 움직이는 사람을 따라갑니다' : '🎯 사람 추적 OFF');
    return st.on;
  }

  function setZoom(on) {
    st.zoom = !!on;
    if (!st.zoom) resetZoomStyles();
    render();
    toast(st.zoom ? '🔍 추적 줌 ON · 타깃이 화면 가운데로 확대됩니다' : '🔍 추적 줌 OFF');
    return st.zoom;
  }

  function setCam(n, on) {
    const c = camOf(n);
    c.own = (on === undefined) ? !enabled(n) : !!on;
    if (!enabled(n)) {
      c.box = null; c.trail.length = 0; c.status = 'idle'; c.z = 1; c.tx = 0; c.ty = 0;
      const v = videoOf(n), s = snapOf(n);
      [v, s].forEach((el) => { if (el) { el.style.transform = ''; el.__eoTrk = ''; } });
      clearCanvas(n);
    }
    render();
    publish(true);
    return enabled(n);
  }

  function resetZoomStyles() {
    for (let n = 1; n <= CAM_MAX; n++) {
      const v = videoOf(n), s = snapOf(n);
      [v, s].forEach((el) => { if (el) { el.style.transform = ''; el.style.willChange = ''; el.__eoTrk = ''; } });
    }
  }

  /* ---------- 시작 / 정리 ---------- */

  function start(el) {
    // 🔒 관제실 전용 — 참가자 화면(?mode=cam1~5, tv 등)에는 절대 만들지 않는다
    let mode = (global.__EO_READY && global.__EO_READY.mode) || '';
    if (!mode) {
      try { mode = (new URLSearchParams(global.location.search).get('mode') || '').toLowerCase(); } catch (e) { mode = ''; }
    }
    if (mode !== 'control') return null;
    root = el || document;
    if (st.started) { render(); return global.EO.Track; }
    st.started = Date.now();
    st.mode = mode;
    dpr = Math.min(2, global.devicePixelRatio || 1);
    if (!st.on && !st.zoom) { /* 기본 OFF — 필요할 때 관제실에서 켠다 */ }

    const all = document.getElementById('btnTrackAll');
    if (all) all.addEventListener('click', () => setAll(!st.on));
    const zb = document.getElementById('btnTrackZoom');
    if (zb) zb.addEventListener('click', () => setZoom(!st.zoom));
    for (let n = 1; n <= CAM_MAX; n++) {
      const b = document.querySelector('[data-trkbtn="' + n + '"]');
      if (b) b.addEventListener('click', () => setCam(n));
      clearCanvas(n);
    }
    render();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    publish(true);
    return global.EO.Track;
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    st.started = 0;
    resetZoomStyles();
    for (let n = 1; n <= CAM_MAX; n++) {
      clearCanvas(n);
      st.cams[n] = null;
    }
    st.cams = {};
    st.on = false;
    st.zoom = false;
  }

  global.EO = global.EO || {};
  global.EO.Track = {
    start: start,
    stop: stop,
    setAll: setAll,
    setZoom: setZoom,
    setCam: setCam,
    enabled: enabled,
    state: st,
    // 검증용 — 지금 화면에 그려진 상태 그대로
    snapshot: function () { return global.__EO_TRACK || null; }
  };
})(window);
