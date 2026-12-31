// VANTA v2.9 — WORLD LANDMARK TOWERS (8 bespoke sculpted supertalls for the Skyscraper District)
//   taipei101 · lotte · pearl · mbs · wtc · burj · gherkin · torso
// Every tower is a unique procedural geometry (lofts, lathes, extrusions, antiprism frame, twisted pentagon masses …),
// NOT a stack of boxes. Shared PBR glass materials + procedural facade canvases (map + emissiveMap) keep the mobile
// (iOS Safari) cost low: no transmission pass, modest segment counts, merged/instanced detail parts.
// Night: setNight(nightFactor) drives every facade emissiveMap, signature LED strip, observation band, pearl sphere,
// SkyPark infinity pool, spire and aircraft beacon (smooth-stepped with the engine's GameClock night factor).
import * as THREE from '../vendor/three.module.min.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------------------------------- canvas / texture helpers
function canvas2(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}
function canvasTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function cssShade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// --- generic glass curtain-wall facade (map + emissiveMap) -------------------------------------------------------
// grid of panes; optional `extra(g, e, ctx)` hook draws diagrids, fins or whatever the landmark needs.
function gridFacade(o) {
  const W = 256, H = 512;
  const mc = canvas2(W, H), ec = canvas2(W, H);
  const g = mc.g, e = ec.g;
  const { seed = 1, cols = 6, rows = 10, bg = '#16283a', mullion = '#3a4a5c', mw = 3,
    glass = ['#a8cde6', '#4a7fae', '#1c3a5a'], litFrac = 0.34,
    lit = ['#ffe6b0', '#ffd27a', '#cfe8ff', '#fff3d0'], litGain = 1.0, extra = null } = o;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const rnd = mulberry32(seed);
  const cw = W / cols, ch = H / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw + mw, y = r * ch + mw, w = cw - mw * 2, h = ch - mw * 2;
    const t = 0.8 + rnd() * 0.42;
    const gr = g.createLinearGradient(x, y, x + w * 0.45, y + h);
    gr.addColorStop(0, cssShade(glass[0], t)); gr.addColorStop(0.55, cssShade(glass[1], t)); gr.addColorStop(1, cssShade(glass[2], t));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    // sky sheen band
    g.fillStyle = `rgba(225,242,255,${(0.05 + rnd() * 0.1).toFixed(3)})`;
    g.fillRect(x, y + h * (0.12 + rnd() * 0.5), w, h * 0.13);
    if (rnd() < litFrac) {
      const col = lit[Math.floor(rnd() * lit.length) % lit.length];
      const a = Math.min(1, (0.5 + rnd() * 0.5) * litGain);
      e.globalAlpha = a;
      const eg = e.createLinearGradient(0, y, 0, y + h);
      eg.addColorStop(0, col); eg.addColorStop(1, cssShade(col, 0.5));
      e.fillStyle = eg; e.fillRect(x, y, w, h);
      e.globalAlpha = 1;
    }
  }
  g.fillStyle = mullion;
  for (let c = 0; c <= cols; c++) g.fillRect(c * cw - mw * 0.5, 0, mw, H);
  for (let r = 0; r <= rows; r++) g.fillRect(0, r * ch - mw * 0.5, W, mw);
  if (extra) extra(g, e, { W, H, cols, rows, cw, ch, rnd });
  return { map: canvasTex(mc.c), emi: canvasTex(ec.c) };
}

// --- the 8 facade texture sets ------------------------------------------------------------------------------------
function buildFacadeTextures() {
  const T = {};

  // 1. LOTTE — silver-blue reflective curtain wall + diagonal diagrid ribs + vertical fins
  T.lotte = gridFacade({
    seed: 9101, cols: 4, rows: 6, bg: '#1a3242', mullion: '#9fb6c8', mw: 3,
    glass: ['#cfe6f4', '#6ea3c8', '#234a68'], litFrac: 0.36,
    lit: ['#f2fbff', '#cfeaff', '#ffe9c2', '#e8f6ff'], litGain: 0.9,
    extra: (g, e, { W, H }) => {
      const rnd = mulberry32(9111);
      // diagonal diagrid ribs (two crossing families) — bright silver with soft teal shadow
      g.save(); g.globalAlpha = 0.85;
      for (const s of [-1, 1]) {
        g.strokeStyle = '#c8dcea'; g.lineWidth = 5;
        for (let k = -H; k < W + H; k += 128) {
          g.beginPath(); g.moveTo(k, 0); g.lineTo(k + s * H, H); g.stroke();
        }
      }
      g.restore();
      g.save(); g.strokeStyle = 'rgba(20,48,66,0.55)'; g.lineWidth = 2;
      for (const s of [-1, 1]) for (let k = -H; k < W + H; k += 128) {
        g.beginPath(); g.moveTo(k + 4, 0); g.lineTo(k + 4 + s * H, H); g.stroke();
      }
      g.restore();
      // faint night reflection of the diagrid on the emissive map
      e.save(); e.globalAlpha = 0.16; e.strokeStyle = '#6fe0ff'; e.lineWidth = 2.5;
      for (const s of [-1, 1]) for (let k = -H; k < W + H; k += 128) {
        e.beginPath(); e.moveTo(k, 0); e.lineTo(k + s * H, H); e.stroke();
      }
      e.restore();
      // vertical accent fins
      g.fillStyle = 'rgba(228,242,252,0.75)';
      for (let x = 0; x < W; x += 42) g.fillRect(x + rnd() * 3, 0, 3, H);
    },
  });
  T.lotte.tile = [3.4 * 4, 5.0 * 6]; // 13.6 m × 30.0 m — large curtain-wall panels + diagrid

  // 2. TAIPEI 101 — jade-green glass with warm gold mullions
  T.taipei = gridFacade({
    seed: 9102, cols: 6, rows: 10, bg: '#0f332d', mullion: '#c9a24a', mw: 4,
    glass: ['#9fe0c2', '#3a8a72', '#10403a'], litFrac: 0.36,
    lit: ['#ffe7a8', '#ffd070', '#fff2c8', '#ffdf8e'], litGain: 1.0,
    extra: (g, e, { W, H, cw, ch }) => {
      // fine jade vertical glass strips
      g.fillStyle = 'rgba(150,240,205,0.10)';
      for (let x = 0; x < W; x += cw / 2) g.fillRect(x, 0, 2, H);
      e.fillStyle = 'rgba(120,255,190,0.08)';
      for (let r = 0; r < 10; r++) e.fillRect(0, r * ch, W, 3);
    },
  });
  T.taipei.tile = [3.0 * 6, 3.6 * 10];

  // 3. BURJ KHALIFA — silver / aluminum fins over silver-blue glass
  T.burj = gridFacade({
    seed: 9103, cols: 8, rows: 8, bg: '#223a4e', mullion: '#e3ecf4', mw: 5,
    glass: ['#dcecf7', '#88b0cc', '#3a6384'], litFrac: 0.27,
    lit: ['#e8f4ff', '#cfe6ff', '#fff0d0', '#f4fbff'], litGain: 0.85,
    extra: (g, e, { W, H, cols, cw }) => {
      g.fillStyle = 'rgba(255,255,255,0.72)';
      for (let c = 0; c < cols; c++) g.fillRect(c * cw + cw * 0.5 - 2, 0, 4, H);
      e.fillStyle = 'rgba(150,220,255,0.14)';
      for (let c = 0; c < cols; c++) e.fillRect(c * cw + cw * 0.5 - 1, 0, 2, H);
    },
  });
  T.burj.tile = [1.9 * 8, 4.2 * 8];

  // 4. ONE WTC — blue-silver reflective glass, fine grid, cool lit offices
  T.wtc = gridFacade({
    seed: 9104, cols: 6, rows: 12, bg: '#18344e', mullion: '#a9c2d8', mw: 3,
    glass: ['#c4e2f5', '#5f9cc9', '#1e466a'], litFrac: 0.33,
    lit: ['#e6f4ff', '#bfe0ff', '#fff1cf', '#d8ecff'], litGain: 0.95,
    extra: (g, e, { W, H }) => {
      // long diagonal reflection streaks
      g.save(); g.globalAlpha = 0.13; g.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) { const x = i * 70 + 10; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 46, 0); g.lineTo(x - 30, H); g.lineTo(x - 76, H); g.closePath(); g.fill(); }
      g.restore();
    },
  });
  T.wtc.tile = [2.2 * 6, 3.6 * 12];

  // 5. MARINA BAY SANDS — warm sandstone slab bands + deep balcony glass
  T.mbs = gridFacade({
    seed: 9105, cols: 5, rows: 8, bg: '#cfc2a8', mullion: '#e6dcc4', mw: 3,
    glass: ['#8fb6c8', '#3f6d86', '#1f3f52'], litFrac: 0.46,
    lit: ['#ffe0a8', '#ffd080', '#fff0cc', '#ffdf9e'], litGain: 1.05,
    extra: (g, e, { W, H, rows, ch }) => {
      // solid balcony slab at the bottom of every floor + warm beige wall
      for (let r = 0; r < rows; r++) {
        const y = r * ch + ch - 12;
        g.fillStyle = '#d8ccb2'; g.fillRect(0, y, W, 12);
        g.fillStyle = 'rgba(255,250,236,0.5)'; g.fillRect(0, y, W, 3);
      }
    },
  });
  T.mbs.tile = [2.6 * 5, 3.4 * 8];

  // 6. GHERKIN — dark teal glass with silver diamond diagrid (spiral checker of diamond panes)
  {
    const W = 256, H = 512;
    const mc = canvas2(W, H), ec = canvas2(W, H);
    const g = mc.g, e = ec.g;
    const bgGrad = g.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#1d4a52'); bgGrad.addColorStop(1, '#0d2a31');
    g.fillStyle = bgGrad; g.fillRect(0, 0, W, H);
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    const rnd = mulberry32(9106);
    const S = 64; // diamond diagonal in px (256 px = 12 m → 3 m diamonds)
    const cols = ['#2c6a72', '#1a4a55', '#3f8790', '#245c66'];
    for (let i = -10; i < 14; i++) for (let j = -10; j < 20; j++) {
      const x0 = (i - j) * S * 0.5, y0 = (i + j) * S * 0.5;
      const pts = [[x0, y0 - S * 0.5], [x0 + S * 0.5, y0], [x0, y0 + S * 0.5], [x0 - S * 0.5, y0]];
      if (x0 < -S || x0 > W + S || y0 < -S || y0 > H + S) continue;
      const alt = ((i + j) & 1) === 0;
      const t = (alt ? 0.85 : 1.1) * (0.85 + rnd() * 0.3);
      g.fillStyle = cssShade(cols[Math.abs(i * 3 + j * 7) % cols.length], t);
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < 4; k++) g.lineTo(pts[k][0], pts[k][1]); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(200,222,228,0.22)'; g.lineWidth = 1.5; g.stroke();
      if (rnd() < 0.16) {
        const col = rnd() < 0.5 ? '#7ff0e2' : '#c8f6ff';
        e.fillStyle = col; e.globalAlpha = 0.35 + rnd() * 0.5;
        e.beginPath(); e.moveTo(pts[0][0] * 0.82 + x0 * 0.18, pts[0][1] * 0.82 + y0 * 0.18);
        for (let k = 1; k < 4; k++) e.lineTo(pts[k][0] * 0.82 + x0 * 0.18, pts[k][1] * 0.82 + y0 * 0.18);
        e.closePath(); e.fill(); e.globalAlpha = 1;
      }
    }
    // silver diagrid frame lines
    g.strokeStyle = '#a9c0c9'; g.lineWidth = 4.2;
    for (let k = -H * 2; k < W + H * 2; k += S) {
      g.beginPath(); g.moveTo(k, 0); g.lineTo(k + H, H); g.stroke();
      g.beginPath(); g.moveTo(k, 0); g.lineTo(k - H, H); g.stroke();
    }
    g.strokeStyle = 'rgba(18,44,50,0.8)'; g.lineWidth = 1.4;
    for (let k = -H * 2; k < W + H * 2; k += S) {
      g.beginPath(); g.moveTo(k + 3, 0); g.lineTo(k + 3 + H, H); g.stroke();
      g.beginPath(); g.moveTo(k + 3, 0); g.lineTo(k + 3 - H, H); g.stroke();
    }
    T.gherkin = { map: canvasTex(mc.c), emi: canvasTex(ec.c), tile: [12, 24] };
  }

  // 7. TURNING TORSO — white concrete panels + horizontal window bands
  T.torso = gridFacade({
    seed: 9107, cols: 4, rows: 8, bg: '#e6e8ea', mullion: '#f2f3f4', mw: 6,
    glass: ['#9cc0da', '#4f7fa2', '#22425c'], litFrac: 0.44,
    lit: ['#ffe2aa', '#ffd58c', '#fff1d0', '#ffe9bc'], litGain: 1.0,
    extra: (g, e, { W, H, rows, ch }) => {
      // white spandrel panels top + bottom of each floor, thin dark reveal line
      for (let r = 0; r < rows; r++) {
        g.fillStyle = '#e9ebed'; g.fillRect(0, r * ch, W, 7); g.fillRect(0, r * ch + ch - 7, W, 7);
        g.fillStyle = 'rgba(90,100,110,0.55)'; g.fillRect(0, r * ch + ch - 2, W, 2);
      }
      g.fillStyle = 'rgba(210,214,218,0.9)';
      for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 3, H);
    },
  });
  T.torso.tile = [2.6 * 4, 3.2 * 8];

  return T;
}

// ------------------------------------------------------------------------------------------- geometry builders
// Loft: rings = [{ y, pts: [[x,z],…] }] (all same length N, no duplicated seam point). Outward-facing.
function makeLoft(rings, { tileU = 8, tileV = 8, capTop = false, capBottom = false, flat = false } = {}) {
  const S = rings.length, N = rings[0].pts.length, cols = N + 1;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s < S; s++) {
    const ring = rings[s];
    // cumulative perimeter for u
    const cum = [0];
    for (let i = 1; i <= N; i++) {
      const a = ring.pts[i - 1], b = ring.pts[i % N];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    for (let i = 0; i <= N; i++) {
      const p = ring.pts[i % N];
      pos.push(p[0], ring.y, p[1]);
      uv.push(cum[i] / tileU, ring.y / tileV);
    }
  }
  for (let s = 0; s < S - 1; s++) for (let i = 0; i < N; i++) {
    const a = s * cols + i, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  if (flat) {
    let g2 = geo.toNonIndexed();
    // drop degenerate triangles (zero area) left by collapsed loft seams
    const p = g2.attributes.position.array, u = g2.attributes.uv.array;
    const P = [], U = [];
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * nx + ny * ny + nz * nz < 1e-10) continue;
      P.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      U.push(u[(i / 9) * 6], u[(i / 9) * 6 + 1], u[(i / 9) * 6 + 2], u[(i / 9) * 6 + 3], u[(i / 9) * 6 + 4], u[(i / 9) * 6 + 5]);
    }
    g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g2.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g2.computeVertexNormals();
    geo.dispose();
    return g2;
  }
  geo.computeVertexNormals();
  if (capTop || capBottom) {
    const cg = [];
    const top = rings[S - 1], bot = rings[0];
    // v2.9.1: fan centre = ring centroid (MBS towers are offset ±25 m from the group origin — a (0,0) hub made caps
    // radiate across the gaps between towers and show through the SkyPark underside)
    const centroid = (pts) => { let sx = 0, sz = 0; for (const p of pts) { sx += p[0]; sz += p[1]; } return [sx / pts.length, sz / pts.length]; };
    if (capTop) {
      const cy = top.y; const [cx, cz] = centroid(top.pts);
      const vp = [], vn = [], vu = [];
      for (let i = 0; i < N; i++) {
        const a = top.pts[i], b = top.pts[(i + 1) % N];
        vp.push(cx, cy, cz, b[0], cy, b[1], a[0], cy, a[1]);
        vn.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        vu.push(0.5, 0.5, (b[0] + 50) / tileU, (b[1] + 50) / tileV, (a[0] + 50) / tileU, (a[1] + 50) / tileV);
      }
      const g3 = new THREE.BufferGeometry();
      g3.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      g3.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3));
      g3.setAttribute('uv', new THREE.Float32BufferAttribute(vu, 2));
      cg.push(g3);
    }
    if (capBottom) {
      const cy = bot.y; const [cx, cz] = centroid(bot.pts);
      const vp = [], vn = [], vu = [];
      for (let i = 0; i < N; i++) {
        const a = bot.pts[i], b = bot.pts[(i + 1) % N];
        vp.push(cx, cy, cz, a[0], cy, a[1], b[0], cy, b[1]);
        vn.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
        vu.push(0.5, 0.5, (a[0] + 50) / tileU, (a[1] + 50) / tileV, (b[0] + 50) / tileU, (b[1] + 50) / tileV);
      }
      const g3 = new THREE.BufferGeometry();
      g3.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      g3.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3));
      g3.setAttribute('uv', new THREE.Float32BufferAttribute(vu, 2));
      cg.push(g3);
    }
    if (cg.length === 1) { const merged = mergeGeos([geo, cg[0]]); geo.dispose(); return merged; }
    const merged = mergeGeos([geo, ...cg]);
    geo.dispose(); cg.forEach((x) => x.dispose());
    return merged;
  }
  return geo;
}

// superellipse ring: half extents a (x), b (z), exponent n (2 = ellipse, 8 = rounded square)
function superPts(a, b, n, seg) {
  const out = [];
  for (let i = 0; i < seg; i++) {
    const th = (i / seg) * TAU;
    const c = Math.cos(th), s = Math.sin(th);
    out.push([a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]);
  }
  return out;
}
function circlePts(r, seg) { const out = []; for (let i = 0; i < seg; i++) { const th = (i / seg) * TAU; out.push([Math.cos(th) * r, Math.sin(th) * r]); } return out; }
// chamfered regular polygon ring (2 points per side → rounded-off corners with smooth normals)
function polyPts(sides, R, rot = 0, chamfer = 0.24) {
  const v = [];
  for (let k = 0; k < sides; k++) { const a = rot + (k / sides) * TAU; v.push([Math.cos(a) * R, Math.sin(a) * R]); }
  const out = [];
  for (let k = 0; k < sides; k++) {
    const a = v[k], b = v[(k + 1) % sides];
    out.push([a[0] + (b[0] - a[0]) * chamfer, a[1] + (b[1] - a[1]) * chamfer]);
    out.push([a[0] + (b[0] - a[0]) * (1 - chamfer), a[1] + (b[1] - a[1]) * (1 - chamfer)]);
  }
  return out;
}
function shiftPts(pts, dx, dz) { return pts.map((p) => [p[0] + dx, p[1] + dz]); }
function scalePts(pts, s) { return pts.map((p) => [p[0] * s, p[1] * s]); }
function rotPts(pts, ang) { const c = Math.cos(ang), s = Math.sin(ang); return pts.map((p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]); }

// carefully merge transformed BufferGeometries (positions / normals / uvs) into one
function mergeGeos(list) {
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let vc = 0;
  for (const g of gs) vc += g.attributes.position.count;
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  let o = 0;
  for (const g of gs) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// a box geometry placed in local space, ready for merging
function boxAt(w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); g.applyMatrix4(m); }
  g.translate(x, y, z);
  return g;
}
// cylinder between two 3D points (tapered): returns a transformed geometry
function tubeGeo(p0, p1, r0, r1, seg = 10, open = false) {
  const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, open);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

// remap LatheGeometry UVs: u = around × circumference/tileU, v = arc length / tileV
function latheUV(geo, profile, tileU, tileV, aroundMetres) {
  const uv = geo.attributes.uv; const n = profile.length;
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(profile[i].x - profile[i - 1].x, profile[i].y - profile[i - 1].y));
  for (let k = 0; k < uv.count; k++) {
    const i = Math.max(0, Math.min(n - 1, Math.round(uv.getY(k) * (n - 1))));
    uv.setXY(k, uv.getX(k) * (aroundMetres / tileU), cum[i] / tileV);
  }
  uv.needsUpdate = true;
}

// ------------------------------------------------------------------------------------------- shared palette
let PAL = null;
function getPalette() {
  if (PAL) return PAL;
  const T = buildFacadeTextures();
  const emitters = [], neons = [], disposables = [];
  const P = { emitters, neons, T };

  const glass = (key, o = {}) => {
    const m = new THREE.MeshPhysicalMaterial({
      map: T[key].map, emissiveMap: T[key].emi, emissive: 0xffffff, emissiveIntensity: 0,
      color: o.color || 0xffffff, metalness: o.metalness ?? 0.7, roughness: o.roughness ?? 0.22,
      clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: o.env ?? 1.9,
      side: o.side || THREE.FrontSide,
    });
    m.name = 'landmarkGlass-' + key;
    emitters.push({ mat: m, base: o.base ?? 0.0, boost: o.boost ?? 1.15 });
    return m;
  };
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const neon = (dayHex, nightHex) => {
    const m = new THREE.MeshBasicMaterial({ color: dayHex, toneMapped: false, side: THREE.DoubleSide });
    neons.push({ mat: m, day: new THREE.Color(dayHex), night: new THREE.Color(nightHex) });
    return m;
  };
  const emissiveStd = (o) => { const { _base = 0, _boost = 1.0, ...rest } = o; const m = std(rest); emitters.push({ mat: m, base: _base, boost: _boost }); return m; };

  P.M = {
    // --- glass facades (one per landmark, each with its own map + emissiveMap)
    lotteGlass: glass('lotte', { boost: 2.7 }),
    taipeiGlass: glass('taipei', { boost: 2.6 }),
    burjGlass: glass('burj', { boost: 2.3, metalness: 0.8 }),
    wtcGlass: glass('wtc', { boost: 2.7 }),
    mbsGlass: glass('mbs', { boost: 2.5, metalness: 0.55, roughness: 0.3 }),
    gherkinGlass: glass('gherkin', { boost: 2.4, metalness: 0.65, roughness: 0.2 }),
    torsoGlass: glass('torso', { boost: 2.4, metalness: 0.35, roughness: 0.4, env: 1.4 }),

    // --- structural metals / stone
    steelWhite: std({ color: 0xe4e8ee, roughness: 0.34, metalness: 0.62, envMapIntensity: 1.35 }),
    silver: std({ color: 0xcbd5e2, roughness: 0.2, metalness: 0.92, envMapIntensity: 1.7 }),
    aluminum: std({ color: 0xdde5ee, roughness: 0.26, metalness: 0.88, envMapIntensity: 1.6 }),
    darkMetal: std({ color: 0x232830, roughness: 0.36, metalness: 0.72, envMapIntensity: 1.0 }),
    concrete: std({ color: 0xd9d6d0, roughness: 0.78, metalness: 0.06, envMapIntensity: 0.6 }),
    roseConcrete: std({ color: 0xd6c3c8, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.65 }),
    gold: std({ color: 0xc9a24a, roughness: 0.26, metalness: 0.92, envMapIntensity: 1.6 }),
    hullWhite: std({ color: 0xece7dd, roughness: 0.46, metalness: 0.18, envMapIntensity: 0.9 }),
    parkGreen: std({ color: 0x2f7c48, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3 }),
    palmTrunk: std({ color: 0x6a4c30, roughness: 0.9, metalness: 0.0 }),
    palmLeaf: std({ color: 0x2f8a4c, roughness: 0.8, metalness: 0.0, envMapIntensity: 0.3 }),

    // --- emissive standard materials (gold medallions, pearl spheres, pool, spires)
    goldMedallion: emissiveStd({ color: 0xd8b25a, emissive: 0xffc65c, emissiveIntensity: 0.12, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.5, _base: 0.12, _boost: 2.3 }),
    wtcSpire: emissiveStd({ color: 0xdfe8f2, emissive: 0xcfeaff, emissiveIntensity: 0.1, roughness: 0.25, metalness: 0.85, envMapIntensity: 1.6, _base: 0.1, _boost: 2.4 }),
    burjSpire: emissiveStd({ color: 0xe6edf5, emissive: 0xd8ecff, emissiveIntensity: 0.08, roughness: 0.24, metalness: 0.9, envMapIntensity: 1.7, _base: 0.08, _boost: 1.9 }),
    pearlSpire: emissiveStd({ color: 0xe8dde2, emissive: 0xff9ad4, emissiveIntensity: 0.06, roughness: 0.3, metalness: 0.7, envMapIntensity: 1.4, _base: 0.06, _boost: 1.7 }),
    poolWater: emissiveStd({ color: 0x2a9fd0, emissive: 0x3fdcff, emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.45, envMapIntensity: 2.0, _base: 0.35, _boost: 1.9 }),

    // --- neon signature strips (day dim → night bright)
    neonDeckCyan: neon(0x3b6172, 0xb8f0ff),      // Lotte observation deck band
    neonLotteCore: neon(0x7fa4b4, 0xe8fcff),     // Lotte crown lantern core + seam slit
    neonSpirePink: neon(0x6d3b58, 0xff7ad0),     // Pearl spire rings
    neonJade: neon(0x2c5a45, 0x62ffb0),          // Taipei 101 cornice LED
    neonPearlBand: neon(0x7a4a66, 0xff5fb4),     // Pearl sphere latitude collars
    neonSkyDeck: neon(0x6a5a3f, 0xffe0a0),       // MBS SkyPark edge strip
    neonGherkin: neon(0x1c4f55, 0x52f0e0),       // Gherkin top lantern
    neonTorsoSpine: neon(0x8f98a3, 0xf0f6ff),    // Turning Torso spine edge light
    neonWtcRing: neon(0x4d6f8c, 0xbfe6ff),       // One WTC parapet ring
    neonPearlBase: neon(0x5f4858, 0xff7fbe),     // Pearl podium band
  };

  // aircraft obstruction beacon (shared, blinks in update)
  P.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2230, toneMapped: false });
  P.beaconGeo = new THREE.SphereGeometry(0.62, 10, 8);
  P.beacons = [];

  // pearl sphere emissive gradient (deep magenta → hot pink → pale rose) + glass map
  {
    const W = 128, H = 256;
    const ec = canvas2(W, H);
    const gr = ec.g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#fff2fb'); gr.addColorStop(0.22, '#ff9bd8'); gr.addColorStop(0.52, '#ff3f9e'); gr.addColorStop(0.8, '#e0106e'); gr.addColorStop(1, '#9a0a55');
    ec.g.fillStyle = gr; ec.g.fillRect(0, 0, W, H);
    // sparkling glass facets
    const rnd = mulberry32(9120);
    ec.g.globalAlpha = 0.25;
    for (let i = 0; i < 160; i++) { ec.g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#7a064a'; ec.g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 4); }
    ec.g.globalAlpha = 1;
    const mc = canvas2(W, H);
    const mg = mc.g.createLinearGradient(0, 0, 0, H);
    mg.addColorStop(0, '#f0a6d2'); mg.addColorStop(0.45, '#c2468f'); mg.addColorStop(1, '#7e1e5c');
    mc.g.fillStyle = mg; mc.g.fillRect(0, 0, W, H);
    for (let i = 0; i < 500; i++) { mc.g.fillStyle = rnd() < 0.5 ? 'rgba(255,205,238,0.30)' : 'rgba(80,14,54,0.30)'; mc.g.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 3, 3 + rnd() * 3); }
    // triangular facet lines (the pearl spheres are a glass lattice)
    mc.g.strokeStyle = 'rgba(255,225,245,0.30)'; mc.g.lineWidth = 1.2;
    for (let y = -20; y < H + 20; y += 22) { mc.g.beginPath(); mc.g.moveTo(0, y); mc.g.lineTo(W, y + 18); mc.g.stroke(); mc.g.beginPath(); mc.g.moveTo(0, y); mc.g.lineTo(W, y - 18); mc.g.stroke(); }
    const emiTex = canvasTex(ec.c); const mapTex = canvasTex(mc.c);
    P.pearlSphereMat = new THREE.MeshPhysicalMaterial({
      map: mapTex, emissiveMap: emiTex, emissive: 0xffffff, emissiveIntensity: 0.3,
      color: 0xffffff, metalness: 0.3, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 1.05,
    });
    P.pearlSphereMat.name = 'landmarkPearlSphere';
    P.M.pearlSphereMat = P.pearlSphereMat;
    emitters.push({ mat: P.pearlSphereMat, base: 0.3, boost: 2.1 });
  }
  PAL = P;
  return P;
}

// helper: mesh factory
function mesh(geo, mat, { name = '', cast = true, receive = true, x = 0, y = 0, z = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name; m.castShadow = cast; m.receiveShadow = receive; m.position.set(x, y, z);
  return m;
}
function addBeacon(P, group, x, y, z) {
  const b = new THREE.Mesh(P.beaconGeo, P.beaconMat);
  b.position.set(x, y, z); b.name = 'landmarkBeacon'; b.castShadow = false; b.receiveShadow = false;
  group.add(b); P.beacons.push(b);
  return b;
}

// =========================================================================================== 1. TAIPEI 101
function buildTaipei101(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-taipei101';
  const t = T.taipei.tile;
  // podium: tapered glass block + stone cornices
  g.add(mesh(makeLoft([
    { y: 0, pts: superPts(15.4, 15.4, 7, 24) },
    { y: 10.0, pts: superPts(14.0, 14.0, 7, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-podium' }));
  g.add(mesh(boxAt(32.6, 1.2, 32.6, 0, 10.6, 0), M.gold, { name: 't101-podium-cornice' }));
  g.add(mesh(makeLoft([
    { y: 11.2, pts: superPts(12.6, 12.6, 7, 24) },
    { y: 27.2, pts: superPts(11.8, 11.8, 7, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-block2' }));
  g.add(mesh(boxAt(28.0, 1.1, 28.0, 0, 27.7, 0), M.gold, { name: 't101-cornice2' }));

  // 8 flaring "bamboo node" tiers: bottom narrow → top wide, then a protruding cornice + jade LED band
  const tierPitch = 17.4, tierH = 16.0, baseY = 28.2;
  const tierCornice = [], tierLeds = [];
  const ledRing = (half, y0, y1) => makeLoft([
    { y: y0, pts: superPts(half, half, 9, 24) }, { y: y1, pts: superPts(half, half, 9, 24) },
  ], { tileU: 4, tileV: 4 });
  for (let k = 0; k < 8; k++) {
    const y0 = baseY + k * tierPitch;
    const bw = 11.5 - k * 0.07, tw = 15.4 - k * 0.13;
    const halfAt = (f) => bw + (tw - bw) * f;
    const rings = [
      { y: y0, pts: superPts(bw, bw, 8, 24) },
      { y: y0 + tierH * 0.42, pts: superPts(halfAt(0.42), halfAt(0.42), 8, 24) },
      { y: y0 + tierH * 0.78, pts: superPts(halfAt(0.78), halfAt(0.78), 8, 24) },
      { y: y0 + tierH, pts: superPts(tw, tw, 8, 24) },
    ];
    g.add(mesh(makeLoft(rings, { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-tier' + k }));
    // cornice slab (gold) + jade LED ring right beneath it
    tierCornice.push(boxAt((tw + 1.28) * 2, 1.25, (tw + 1.28) * 2, 0, y0 + tierH + 0.62, 0));
    tierLeds.push(ledRing(tw + 0.42, y0 + tierH - 0.46, y0 + tierH - 0.02));
  }
  g.add(mesh(mergeGeos(tierCornice), M.gold, { name: 't101-cornices' }));
  g.add(mesh(mergeGeos(tierLeds), M.neonJade, { name: 't101-jade-led', cast: false, receive: false }));

  // circular coin medallions on all 4 faces of each tier (instanced, glow gold at night)
  {
    const geo = new THREE.CylinderGeometry(2.45, 2.45, 0.7, 20);
    const im = new THREE.InstancedMesh(geo, M.goldMedallion, 32);
    im.name = 't101-medallions'; im.castShadow = false; im.receiveShadow = false;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let idx = 0;
    for (let k = 0; k < 8; k++) {
      const y0 = baseY + k * tierPitch;
      const bw = 11.5 - k * 0.07, tw = 15.4 - k * 0.13;
      const f = 0.72; const hHalf = bw + (tw - bw) * f;
      const y = y0 + tierH * f;
      // face normals: +z, -z, +x, -x  (medallion lies on the superellipse face, slightly outside)
      const off = hHalf + 0.05;
      const defs = [
        [0, y, off, 0, 0, Math.PI / 2],
        [0, y, -off, 0, Math.PI, Math.PI / 2],
        [off, y, 0, 0, 0, Math.PI / 2, true],
        [-off, y, 0, 0, 0, Math.PI / 2, true],
      ];
      for (const d of defs) {
        p.set(d[0], d[1], d[2]);
        if (d[6]) e.set(d[4], 0, Math.PI / 2); else e.set(Math.PI / 2, d[4], 0);
        q.setFromEuler(e); m4.compose(p, q, one); im.setMatrixAt(idx++, m4);
      }
    }
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    g.add(im);
  }

  // crown: 2 smaller flared tiers + tapering cap + spire
  const c1 = baseY + 8 * tierPitch; // 167.4
  g.add(mesh(makeLoft([
    { y: c1, pts: superPts(9.6, 9.6, 6, 24) },
    { y: c1 + 9.4, pts: superPts(11.2, 11.2, 6, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-crown1' }));
  g.add(mesh(boxAt(24.6, 1.2, 24.6, 0, c1 + 9.9, 0), M.gold, { name: 't101-crown-cornice1' }));
  g.add(mesh(ledRing(11.65, c1 + 9.0, c1 + 9.44), M.neonJade, { name: 't101-crown-led1', cast: false, receive: false }));
  g.add(mesh(makeLoft([
    { y: c1 + 10.6, pts: superPts(8.0, 8.0, 5, 24) },
    { y: c1 + 18.4, pts: superPts(8.9, 8.9, 5, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-crown2' }));
  g.add(mesh(boxAt(20.4, 1.2, 20.4, 0, c1 + 19.0, 0), M.gold, { name: 't101-crown-cornice2' }));
  g.add(mesh(makeLoft([
    { y: c1 + 19.6, pts: superPts(6.4, 6.4, 4, 24) },
    { y: c1 + 27.6, pts: superPts(2.8, 2.8, 3, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.taipeiGlass, { name: 't101-crown3' }));
  g.add(mesh(mergeGeos([
    tubeGeo([0, c1 + 27.2, 0], [0, c1 + 34, 0], 1.5, 1.1, 14),
    tubeGeo([0, c1 + 34, 0], [0, 218, 0], 1.0, 0.16, 12),
    // slim gold collars on the needle
    tubeGeo([0, c1 + 30.5, 0], [0, c1 + 31.6, 0], 1.65, 1.65, 14),
    tubeGeo([0, c1 + 37.5, 0], [0, c1 + 38.4, 0], 1.35, 1.35, 12),
  ]), M.silver, { name: 't101-spire' }));
  // jade rings on the needle
  g.add(mesh(mergeGeos([
    tubeGeo([0, c1 + 24.8, 0], [0, c1 + 25.5, 0], 3.4, 3.4, 20),
    tubeGeo([0, c1 + 28.6, 0], [0, c1 + 29.2, 0], 2.5, 2.5, 18),
  ]), M.neonJade, { name: 't101-needle-led', cast: false, receive: false }));
  addBeacon(P, g, 0, 218.4, 0);
  return g;
}

// =========================================================================================== 2. LOTTE WORLD TOWER
function buildLotte(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-lotte';
  const t = T.lotte.tile;
  const top = 208, baseY = 9.4;
  const shaft = (y) => {
    const f = clamp01((y - baseY) / (top - baseY));
    const a = 17.4 * (1 - 0.80 * Math.pow(f, 1.45)) + 0.5 * f; // 17.4 → 3.98
    const n = 7.2 - 4.7 * sstep(0, 1, f);                          // rounded square → near circle
    return { a, n, pts: superPts(a, a * 0.88, n, 28) };
  };
  // podium (wide curved glass base + entrance cornice)
  g.add(mesh(makeLoft([
    { y: 0, pts: superPts(19.2, 17.4, 7, 28) },
    { y: 8.4, pts: superPts(18.2, 16.4, 7, 28) },
  ], { tileU: t[0], tileV: t[1] }), M.lotteGlass, { name: 'lotte-podium' }));
  g.add(mesh(makeLoft([
    { y: 8.4, pts: superPts(19.0, 17.2, 7, 28) },
    { y: 9.4, pts: superPts(18.4, 16.6, 7, 28) },
  ], { tileU: t[0], tileV: t[1] }), M.silver, { name: 'lotte-podium-cap' }));

  // main shaft — 20 stations of the morphing rounded-square → circle taper
  const rings = [];
  const ST = 20;
  for (let i = 0; i <= ST; i++) {
    const y = baseY + (top - baseY) * Math.pow(i / ST, 1.02);
    const s = shaft(y);
    rings.push({ y, pts: s.pts });
  }
  g.add(mesh(makeLoft(rings, { tileU: t[0], tileV: t[1] }), M.lotteGlass, { name: 'lotte-shaft' }));

  // observation deck — glowing band around the facade at y ≈ 150
  {
    const y0 = 147.5, y1 = 151.2;
    const s0 = shaft(y0), s1 = shaft(y1);
    const k = 1.028;
    g.add(mesh(makeLoft([
      { y: y0, pts: superPts(s0.a * k + 0.22, s0.a * 0.88 * k + 0.22, s0.n, 28) },
      { y: y1, pts: superPts(s1.a * k + 0.22, s1.a * 0.88 * k + 0.22, s1.n, 28) },
    ], { capTop: true, capBottom: true, tileU: 8, tileV: 8 }), M.neonDeckCyan, { name: 'lotte-deck-band', cast: false, receive: false }));
  }

  // vertical seam slit (lantern crown slit) on the plaza-facing (-z) facade
  {
    const ys = [126, 150, 178, 208];
    const pos = [], idx = [];
    ys.forEach((y, i) => {
      const s = shaft(y);
      const z = -(s.a * 0.88) - 0.18;
      pos.push(-0.95, y, z, 0.95, y, z);
      if (i > 0) { const a = (i - 1) * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, d, b, b, d, c); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    g.add(mesh(geo, M.neonLotteCore, { name: 'lotte-seam-slit', cast: false, receive: false }));
  }

  // crown lantern: tapered glass cap + glowing core + needle
  const sTop = shaft(top);
  g.add(mesh(makeLoft([
    { y: top, pts: superPts(sTop.a * 1.02, sTop.a * 0.88 * 1.02, 2.6, 24) },
    { y: top + 6, pts: superPts(sTop.a * 0.8, sTop.a * 0.7, 2.4, 24) },
    { y: top + 12, pts: superPts(1.6, 1.4, 2.2, 24) },
  ], { tileU: t[0], tileV: t[1] }), M.lotteGlass, { name: 'lotte-lantern' }));
  // glowing lantern core (slim emissive fins around a bright core)
  g.add(mesh(mergeGeos([
    tubeGeo([0, top + 4, 0], [0, top + 15.5, 0], 1.55, 0.8, 14),
    tubeGeo([0, top - 2, 0], [0, top + 12.5, 0], 0.9, 0.6, 10),
  ]), M.neonLotteCore, { name: 'lotte-lantern-core', cast: false, receive: false }));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    g.add(mesh(boxAt(0.34, 15, 2.4, Math.cos(a) * 1.55, top + 3.5, Math.sin(a) * 1.55, -a + Math.PI / 2), M.darkMetal, { name: 'lotte-lantern-fin' }));
  }
  g.add(mesh(mergeGeos([
    tubeGeo([0, top + 15.5, 0], [0, 240, 0], 0.95, 0.1, 12),
    tubeGeo([0, top + 17.2, 0], [0, top + 18.2, 0], 0.8, 0.8, 10),
  ]), M.silver, { name: 'lotte-needle' }));
  addBeacon(P, g, 0, 240.4, 0);
  // upper-corner obstruction lights
  { const s = shaft(196); addBeacon(P, g, s.a + 0.3, 196, 0); addBeacon(P, g, -s.a - 0.3, 196, 0); }
  return g;
}

// =========================================================================================== 3. ORIENTAL PEARL TOWER
function buildPearl(P) {
  const M = P.M; const g = new THREE.Group(); g.name = 'landmark-pearl';
  // circular podium + glass collar + glowing base ring
  g.add(mesh(new THREE.CylinderGeometry(13.6, 15.0, 6.2, 40, 1), M.roseConcrete, { name: 'pearl-podium', y: 3.1 }));
  g.add(mesh(new THREE.CylinderGeometry(14.15, 14.15, 0.7, 40, 1, true), M.neonPearlBase, { name: 'pearl-base-band', y: 4.6, cast: false, receive: false }));
  g.add(mesh(new THREE.CylinderGeometry(11.4, 13.4, 1.0, 40, 1), M.silver, { name: 'pearl-podium-cap', y: 6.5 }));

  // central core + 3 slanted tripod legs from the podium up to the waist below the big sphere
  const legs = [], cols = [];
  const legAngles = [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 + 2 * TAU / 3];
  for (const a of legAngles) {
    const bx = Math.cos(a), bz = Math.sin(a);
    legs.push(tubeGeo([bx * 11.8, 6.4, bz * 11.8], [bx * 2.6, 31, bz * 2.6], 2.5, 1.8, 12));
    // vertical connecting tubes lower sphere → middle sphere
    cols.push(tubeGeo([bx * 5.4, 52, bz * 5.4], [bx * 5.4, 108, bz * 5.4], 1.55, 1.55, 12));
    // thin tubes middle sphere → upper sphere
    cols.push(tubeGeo([bx * 3.0, 118, bz * 3.0], [bx * 3.0, 147, bz * 3.0], 0.85, 0.85, 10));
  }
  g.add(mesh(mergeGeos(legs), M.roseConcrete, { name: 'pearl-legs' }));
  g.add(mesh(mergeGeos([
    ...cols,
    tubeGeo([0, 6.2, 0], [0, 40, 0], 4.3, 3.6, 16),
    tubeGeo([0, 52, 0], [0, 108, 0], 2.2, 2.2, 14),
    tubeGeo([0, 118, 0], [0, 148, 0], 1.2, 1.2, 12),
  ]), M.roseConcrete, { name: 'pearl-columns' }));

  // the pearls — big lower sphere, medium middle sphere, small upper sphere (pink emissive gradient)
  const spheres = [];
  const big = new THREE.SphereGeometry(12.2, 34, 22);
  const mid = new THREE.SphereGeometry(7.8, 28, 18);
  const up = new THREE.SphereGeometry(4.3, 22, 14);
  g.add(mesh(big, M.pearlSphereMat, { name: 'pearl-sphere-lower', y: 44.5 }));
  g.add(mesh(mid, M.pearlSphereMat, { name: 'pearl-sphere-middle', y: 113 }));
  g.add(mesh(up, M.pearlSphereMat, { name: 'pearl-sphere-upper', y: 150.5 }));

  // latitude collars + bands (silver torus + glowing pink bands)
  const torus = (R, tube, y, seg = 40) => { const t = new THREE.TorusGeometry(R, tube, 8, seg); t.rotateX(Math.PI / 2); t.translate(0, y, 0); return t; };
  g.add(mesh(mergeGeos([
    torus(12.3, 0.4, 44.5), torus(12.2 * Math.cos(0.5), 0.34, 44.5 + 12.2 * Math.sin(0.5)), torus(12.2 * Math.cos(0.5), 0.34, 44.5 - 12.2 * Math.sin(0.5)),
    torus(7.9, 0.32, 113),
    torus(4.4, 0.26, 150.5),
  ]), M.silver, { name: 'pearl-collars' }));
  g.add(mesh(mergeGeos([
    torus(12.28 * Math.cos(0.28), 0.2, 44.5 + 12.2 * Math.sin(0.28)),
    torus(12.28 * Math.cos(0.28), 0.2, 44.5 - 12.2 * Math.sin(0.28)),
    torus(7.86 * Math.cos(0.42), 0.18, 113 + 7.8 * Math.sin(0.42)),
    torus(7.86 * Math.cos(0.42), 0.18, 113 - 7.8 * Math.sin(0.42)),
  ]), M.neonPearlBand, { name: 'pearl-bands', cast: false, receive: false }));

  // spire: telescoping mast with glowing pink rings + beacon
  g.add(mesh(mergeGeos([
    tubeGeo([0, 153.5, 0], [0, 178, 0], 1.5, 1.05, 14),
    tubeGeo([0, 178, 0], [0, 205, 0], 1.0, 0.14, 12),
  ]), M.pearlSpire, { name: 'pearl-spire' }));
  g.add(mesh(mergeGeos([
    torus(1.85, 0.22, 157, 30), torus(1.55, 0.2, 168, 30), torus(1.25, 0.18, 180, 28), torus(0.95, 0.16, 190, 24),
  ]), M.neonSpirePink, { name: 'pearl-spire-rings', cast: false, receive: false }));
  addBeacon(P, g, 0, 205.4, 0);
  return g;
}

// =========================================================================================== 4. BURJ KHALIFA
function buildBurj(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-burj';
  const t = T.burj.tile;
  // Y-shaped plan: 3 rounded arms at 120°, valleys at 0.40·R, rotated progressively to spiral upwards
  const yPts = (R, rot, seg = 36) => {
    const out = [];
    for (let i = 0; i < seg; i++) {
      const th = (i / seg) * TAU;
      const r = R * (0.40 + 0.60 * Math.pow(Math.abs(Math.cos(1.5 * (th - rot))), 0.72));
      out.push([Math.sin(th) * r, Math.cos(th) * r]);
    }
    return out;
  };
  // [y, R, spiralRotation] — paired stations create the stepped terraces (setbacks) of the real tower
  const ST = [
    [0, 21.0, 0.00], [44, 20.4, 0.07], [45.0, 18.8, 0.08],
    [88, 18.0, 0.20], [89.0, 16.4, 0.21],
    [130, 15.4, 0.35], [131.0, 13.9, 0.36],
    [168, 12.9, 0.50], [169.0, 11.4, 0.51],
    [202, 10.3, 0.64], [203.0, 8.9, 0.65],
    [228, 7.4, 0.78], [229.0, 6.1, 0.79],
    [244, 4.6, 0.88], [245.0, 3.4, 0.89],
    [256, 2.3, 0.96], [262, 1.9, 1.02],
  ];
  const rings = ST.map(([y, R, rot]) => ({ y, pts: yPts(R, rot) }));
  g.add(mesh(makeLoft(rings, { tileU: t[0], tileV: t[1], capTop: true }), M.burjGlass, { name: 'burj-shaft' }));

  // glowing crown ring just under the top setbacks + spire mast
  {
    const r = yPts(2.6, 0.99);
    g.add(mesh(makeLoft([
      { y: 257.6, pts: scalePts(r, 1.22) }, { y: 259.2, pts: scalePts(r, 1.22) },
    ], { capTop: true, tileU: 6, tileV: 6 }), M.neonWtcRing, { name: 'burj-crown-ring', cast: false, receive: false }));
  }
  g.add(mesh(mergeGeos([
    tubeGeo([0, 262, 0], [0, 266, 0], 1.9, 1.5, 14),
    tubeGeo([0, 266, 0], [0, 272, 0], 1.4, 1.1, 12),
    tubeGeo([0, 272, 0], [0, 300, 0], 1.05, 0.1, 12),
    tubeGeo([0, 263.4, 0], [0, 264.4, 0], 2.1, 2.1, 14),
    tubeGeo([0, 271.4, 0], [0, 272.2, 0], 1.5, 1.5, 12),
  ]), M.burjSpire, { name: 'burj-spire' }));
  addBeacon(P, g, 0, 300.3, 0);
  // terrace-edge lights (cool white pips at the widest setbacks)
  const pips = [];
  for (const [y, R, rot] of [[44.6, 20.9, 0.07], [88.6, 18.4, 0.2], [130.6, 15.8, 0.35], [168.6, 13.3, 0.5], [202.6, 10.7, 0.64]]) {
    for (let k = 0; k < 3; k++) { const a = rot + k * TAU / 3; pips.push(tubeGeo([Math.sin(a) * R, y - 0.5, Math.cos(a) * R], [Math.sin(a) * R, y + 0.5, Math.cos(a) * R], 0.55, 0.55, 8)); }
  }
  g.add(mesh(mergeGeos(pips), M.neonWtcRing, { name: 'burj-terrace-lights', cast: false, receive: false }));
  return g;
}

// =========================================================================================== 5. MARINA BAY SANDS
function buildMBS(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-mbs';
  const t = T.mbs.tile;
  // 3 curved hotel towers leaning toward the centre (outer towers shift inward with height)
  const dxs = [-25, 0, 25];
  for (let ti = 0; ti < 3; ti++) {
    const dx = dxs[ti]; const sign = Math.sign(dx);
    const rings = [];
    const STN = 9;
    for (let i = 0; i <= STN; i++) {
      const f = i / STN, y = f * 112.4; // v2.9.1: top runs 0.7 m up into the SkyPark hull (bottom 111.7) — no coplanar faces
      const xc = dx + sign * 3.4 * Math.pow(1 - f, 1.7);
      const zc = (ti === 1 ? 0 : (ti === 0 ? 0.6 : -0.6)) * Math.sin(f * Math.PI);
      const a = 5.7 - 0.95 * f, b = 8.1 - 1.15 * f;
      rings.push({ y, pts: shiftPts(superPts(a, b, 5.2, 24), xc, zc) });
    }
    // v2.9.1: no top cap — the towers end inside the SkyPark hull; the old mis-centred cap was the white triangle on the underside
    g.add(mesh(makeLoft(rings, { tileU: t[0], tileV: t[1] }), M.mbsGlass, { name: 'mbs-tower' + ti }));
  }

  // --- SkyPark: boat-shaped cantilever deck spanning the three towers (bow overhangs east)
  {
    const s = new THREE.Shape();
    s.moveTo(-36, 0);
    s.quadraticCurveTo(-36, 8.0, -27, 8.5);
    s.lineTo(20, 8.6);
    s.quadraticCurveTo(37, 8.4, 44, 0);
    s.quadraticCurveTo(37, -8.4, 20, -8.6);
    s.lineTo(-27, -8.5);
    s.quadraticCurveTo(-36, -8.0, -36, 0);
    const hull = new THREE.ExtrudeGeometry(s, { depth: 4.6, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.9, bevelSegments: 2, curveSegments: 10 });
    hull.rotateX(-Math.PI / 2);           // shape XY → XZ plane, extrude along +Y
    hull.translate(2, 112.6, 0);          // hull spans y 111.7 … 119.1, x -34…46 (bow cantilevers past the last tower)
    g.add(mesh(hull, M.hullWhite, { name: 'mbs-skypark-hull' }));
    // lush roof garden (green deck)
    const garden = new THREE.BoxGeometry(66, 0.55, 12.6); garden.translate(2.5, 119.3, 0.4);
    g.add(mesh(garden, M.parkGreen, { name: 'mbs-skypark-garden' }));
    // infinity pool — glowing cyan strip along the plaza-facing (-z) edge
    const pool = new THREE.BoxGeometry(60, 0.5, 3.0); pool.translate(1.5, 119.45, -5.4);
    g.add(mesh(pool, M.poolWater, { name: 'mbs-infinity-pool', cast: false }));
    // SkyPark edge light strips (warm, both long sides)
    const strip = mergeGeos([
      boxAt(76, 0.28, 0.3, 1, 119.25, -8.82), boxAt(74, 0.28, 0.3, 0, 119.25, 8.82),
      boxAt(0.3, 0.28, 14, -34.2, 119.25, 0), boxAt(0.3, 0.28, 10, 44.6, 119.25, 0),
    ]);
    g.add(mesh(strip, M.neonSkyDeck, { name: 'mbs-skypark-lights', cast: false, receive: false }));
  }
  // palm trees on the SkyPark deck (instanced trunks + fronds)
  {
    const palms = [[-24, 2.6], [-14, 3.4], [-4, 2.4], [8, 3.2], [18, 2.5], [28, 3.3], [36, 1.6]];
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 4.4, 6);
    const trunkIM = new THREE.InstancedMesh(trunkGeo, M.palmTrunk, palms.length);
    trunkIM.name = 'mbs-palm-trunks'; trunkIM.castShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    palms.forEach(([x, z], i) => { p.set(x, 121.5, z); q.identity(); m4.compose(p, q, sc); trunkIM.setMatrixAt(i, m4); });
    trunkIM.instanceMatrix.needsUpdate = true; trunkIM.computeBoundingSphere(); g.add(trunkIM);
    const frondGeo = new THREE.ConeGeometry(0.62, 2.9, 5);
    frondGeo.translate(0, 1.45, 0);
    const frondIM = new THREE.InstancedMesh(frondGeo, M.palmLeaf, palms.length * 6);
    frondIM.name = 'mbs-palm-fronds'; frondIM.castShadow = true;
    let fi = 0;
    palms.forEach(([x, z]) => {
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6 + 0.4;
        p.set(x, 123.5, z);
        e.set(0.95, -a + Math.PI / 2, 0); q.setFromEuler(e);
        m4.compose(p, q, new THREE.Vector3(1, 1, 0.32)); frondIM.setMatrixAt(fi++, m4);
      }
    });
    frondIM.instanceMatrix.needsUpdate = true; frondIM.computeBoundingSphere(); g.add(frondIM);
  }
  return g;
}

// =========================================================================================== 6. THE GHERKIN
function buildGherkin(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-gherkin';
  const t = T.gherkin.tile;
  const prof = [[8.4, 0], [9.3, 5], [10.2, 12], [11.2, 20], [12.0, 30], [12.5, 42], [12.7, 52], [12.5, 62], [12.0, 74], [11.2, 86], [10.2, 97], [8.9, 107], [7.5, 116], [5.9, 124], [4.2, 131], [2.7, 136], [1.3, 139], [0.06, 140]];
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.LatheGeometry(pts, 30);
  latheUV(body, pts, t[0], t[1], TAU * 12.7);
  g.add(mesh(body, M.gherkinGlass, { name: 'gherkin-body' }));
  // base pedestal ring + entrance canopy
  g.add(mesh(new THREE.CylinderGeometry(9.0, 9.6, 2.6, 30, 1), M.darkMetal, { name: 'gherkin-pedestal', y: 1.3 }));
  // top lantern ring (glows teal at night) + beacon
  const ring = new THREE.TorusGeometry(1.55, 0.24, 8, 30); ring.rotateX(Math.PI / 2); ring.translate(0, 137.6, 0);
  g.add(mesh(ring, M.neonGherkin, { name: 'gherkin-lantern-ring', cast: false, receive: false }));
  addBeacon(P, g, 0, 140.6, 0);
  // vertical silver fin ribs around the crown + a dozen slim accent louvres near the base (merged)
  const fins = [];
  for (let k = 0; k < 12; k++) {
    const a = k * TAU / 12;
    fins.push(tubeGeo([Math.cos(a) * 9.2, 1.6, Math.sin(a) * 9.2], [Math.cos(a) * 9.55, 8.2, Math.sin(a) * 9.55], 0.16, 0.16, 6));
  }
  g.add(mesh(mergeGeos(fins), M.silver, { name: 'gherkin-base-fins', cast: false }));
  return g;
}

// =========================================================================================== 7. TURNING TORSO
function buildTorso(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-torso';
  const t = T.torso.tile;
  const segs = 9, pitch = 16.0, bodyH = 12.7, slabH = 1.7;
  const twist = (Math.PI / 2) / segs; // 10° per segment → 90° total twist bottom → top
  const bodyGeos = [], slabGeos = [];
  for (let i = 0; i < segs; i++) {
    const y0 = i * pitch;
    const rot = i * twist;
    const R = 9.15 - i * 0.045;
    // glass body: 2 stations, slightly tapering; chamfered pentagon
    const bodyRings = [
      { y: y0 + slabH, pts: polyPts(5, R * 0.985, rot, 0.22) },
      { y: y0 + slabH + bodyH * 0.5, pts: polyPts(5, R, rot, 0.22) },
      { y: y0 + slabH + bodyH, pts: polyPts(5, R * 0.99, rot, 0.22) },
    ];
    bodyGeos.push(makeLoft(bodyRings, { tileU: t[0], tileV: t[1] }));
    // white floor plate (wider, chamfered pentagon prism)
    slabGeos.push(makeLoft([
      { y: y0, pts: polyPts(5, R + 0.42, rot, 0.22) },
      { y: y0 + slabH, pts: polyPts(5, R + 0.42, rot, 0.22) },
    ], { capTop: true, capBottom: true, tileU: 6, tileV: 6 }));
  }
  g.add(mesh(mergeGeos(bodyGeos), M.torsoGlass, { name: 'torso-masses' }));
  g.add(mesh(mergeGeos(slabGeos), M.steelWhite, { name: 'torso-floor-plates' }));

  // roof cap + antenna
  const topY = segs * pitch;
  const roofRot = (segs - 1) * twist;
  g.add(mesh(makeLoft([
    { y: topY, pts: polyPts(5, 8.9 + 0.42, roofRot, 0.22) },
    { y: topY + 1.6, pts: polyPts(5, 7.8, roofRot, 0.22) },
  ], { capTop: true, tileU: 6, tileV: 6 }), M.steelWhite, { name: 'torso-roof' }));
  g.add(mesh(tubeGeo([0, topY + 1.4, 0], [0, 152, 0], 0.6, 0.1, 10), M.silver, { name: 'torso-mast' }));
  addBeacon(P, g, 0, 152.3, 0);

  // outer white steel spine (fixed on the +z / plaza-facing side) — twin columns + fin + struts
  const spineZ = 10.55;
  const spineGeos = [
    tubeGeo([-1.5, 0, spineZ], [-1.5, 150, spineZ], 0.46, 0.4, 10),
    tubeGeo([1.5, 0, spineZ], [1.5, 150, spineZ], 0.46, 0.4, 10),
    boxAt(3.4, 146, 0.32, 0, 74, spineZ + 0.35),
  ];
  for (let i = 0; i <= 9; i++) spineGeos.push(boxAt(3.6, 0.32, 0.5, 0, i * pitch + 8.2, spineZ - 0.15));
  g.add(mesh(mergeGeos(spineGeos), M.steelWhite, { name: 'torso-spine' }));
  // night flood light along the spine edge
  g.add(mesh(boxAt(0.16, 145, 0.14, 0, 74, spineZ + 0.58), M.neonTorsoSpine, { name: 'torso-spine-light', cast: false, receive: false }));
  return g;
}

// =========================================================================================== 8. ONE WORLD TRADE CENTER
function buildWTC(P) {
  const M = P.M, T = P.T; const g = new THREE.Group(); g.name = 'landmark-wtc';
  const t = T.wtc.tile;
  // podium: chamfered square glass lobby + stone cornice
  g.add(mesh(makeLoft([
    { y: 0, pts: superPts(13.5, 13.5, 9, 32) },
    { y: 12.0, pts: superPts(12.9, 12.9, 9, 32) },
  ], { tileU: t[0], tileV: t[1] }), M.wtcGlass, { name: 'wtc-podium' }));
  g.add(mesh(makeLoft([
    { y: 12.0, pts: superPts(14.1, 14.1, 9, 32) },
    { y: 13.4, pts: superPts(13.6, 13.6, 9, 32) },
  ], { capTop: true, tileU: 6, tileV: 6 }), M.aluminum, { name: 'wtc-podium-cornice' }));

  // main body — square antiprism: 4 base corners (45°+90k) connect to 4 top corners rotated 45° (90k).
  // 8 tall isosceles glass triangles; ring(t) = [lerp(A_k,B_k,t), lerp(A_{k+1},B_k,t)] for k = 0..3
  const R0 = 16.3, R1 = 14.0;             // circumradius at 13.2 m and at 204 m
  const yB = 13.4, yT = 204.0;
  const stations = 10;
  const rings = [];
  for (let s = 0; s <= stations; s++) {
    const f = s / stations;
    const y = yB + (yT - yB) * f;
    const R = lerp(R0, R1, f);
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const aA = Math.PI / 4 + k * Math.PI / 2, aB = k * Math.PI / 2;
      const Ak = [Math.cos(aA) * R, Math.sin(aA) * R];
      const A1 = [Math.cos(aA + Math.PI / 2) * R, Math.sin(aA + Math.PI / 2) * R];
      const Bk = [Math.cos(aB) * R, Math.sin(aB) * R];
      pts.push([lerp(Ak[0], Bk[0], f), lerp(Ak[1], Bk[1], f)]);
      pts.push([lerp(A1[0], Bk[0], f), lerp(A1[1], Bk[1], f)]);
    }
    rings.push({ y, pts });
  }
  g.add(mesh(makeLoft(rings, { tileU: t[0], tileV: t[1], flat: true }), M.wtcGlass, { name: 'wtc-glass-prism' }));
  // 8 silver edge ribs along the triangle seams (corners of the antiprism)
  {
    const ribs = [];
    for (let k = 0; k < 4; k++) {
      const aA = Math.PI / 4 + k * Math.PI / 2, aB = k * Math.PI / 2, aA1 = aA + Math.PI / 2;
      const A = [Math.cos(aA) * R0, Math.sin(aA) * R0], A1 = [Math.cos(aA1) * R0, Math.sin(aA1) * R0], B = [Math.cos(aB) * R1, Math.sin(aB) * R1];
      ribs.push(tubeGeo([A[0], yB, A[1]], [B[0], yT + 1.5, B[1]], 0.34, 0.34, 6));
      ribs.push(tubeGeo([A1[0], yB, A1[1]], [B[0], yT + 1.5, B[1]], 0.34, 0.34, 6));
    }
    g.add(mesh(mergeGeos(ribs), M.aluminum, { name: 'wtc-edge-ribs' }));
  }

  // circular parapet + roof deck + glowing parapet ring
  g.add(mesh(new THREE.CylinderGeometry(8.2, 8.2, 4.2, 30, 1, true), M.aluminum, { name: 'wtc-parapet', y: 206.2 }));
  const deck = new THREE.CircleGeometry(8.2, 30); deck.rotateX(-Math.PI / 2); deck.translate(0, 204.2, 0);
  g.add(mesh(deck, M.darkMetal, { name: 'wtc-roof-deck', cast: false }));
  const pr = new THREE.TorusGeometry(8.3, 0.28, 8, 36); pr.rotateX(Math.PI / 2); pr.translate(0, 208.4, 0);
  g.add(mesh(pr, M.neonWtcRing, { name: 'wtc-parapet-ring', cast: false, receive: false }));

  // spire: collar + tapering mast with rings, glowing cool-white at night
  g.add(mesh(mergeGeos([
    tubeGeo([0, 206, 0], [0, 210.5, 0], 2.6, 2.2, 14),
    tubeGeo([0, 210.5, 0], [0, 234, 0], 1.65, 1.35, 14),
    tubeGeo([0, 234, 0], [0, 258, 0], 1.3, 0.12, 12),
    tubeGeo([0, 212.2, 0], [0, 213.3, 0], 2.35, 2.35, 14),
    tubeGeo([0, 233.6, 0], [0, 234.6, 0], 1.6, 1.6, 12),
  ]), M.wtcSpire, { name: 'wtc-spire' }));
  addBeacon(P, g, 0, 258.4, 0);
  return g;
}

const BUILDERS = { taipei101: buildTaipei101, lotte: buildLotte, pearl: buildPearl, mbs: buildMBS, wtc: buildWTC, burj: buildBurj, gherkin: buildGherkin, torso: buildTorso };

// ------------------------------------------------------------------------------------------- district factory
export function createLandmarkDistrict(scene, landmarks) {
  const P = getPalette();
  const group = new THREE.Group(); group.name = 'vantaWorldLandmarks';
  const stats = { count: 0, meshes: 0, triangles: 0, byKind: {} };
  const byKind = {};
  for (const L of landmarks || []) {
    const fn = BUILDERS[L.kind];
    if (!fn) continue;
    const g = fn(P);
    g.position.set(L.x, L.y ?? 0.15, L.z);
    if (L.yaw) g.rotation.y = L.yaw;
    g.userData.landmark = { id: L.id, kind: L.kind, name: L.name, kr: L.kr, height: L.height };
    group.add(g);
    byKind[L.kind] = g;
    stats.byKind[L.kind] = { height: L.height, x: L.x, z: L.z };
    g.traverse((o) => {
      if (o.isMesh) {
        stats.meshes++;
        const geo = o.geometry; const n = geo.index ? geo.index.count : geo.attributes.position.count;
        stats.triangles += Math.round(n / 3 * (o.isInstancedMesh ? o.count : 1));
      }
    });
    stats.count++;
  }
  // landmarks are drawn inside the buildingsStrip group (which is already in the scene) — attach only if scene given
  if (scene && !group.parent) { /* parented by caller via buildingsStrip group */ }

  const state = { night: 0 };
  function setNight(f) {
    const n = clamp01(Number(f) || 0);
    state.night = n;
    const k = sstep(0.04, 0.42, n);
    for (const e of P.emitters) e.mat.emissiveIntensity = e.base + e.boost * k;
    for (const ne of P.neons) ne.mat.color.copy(ne.day).lerp(ne.night, k);
    state.k = k;
  }
  setNight(0);

  function update(time) {
    // aircraft obstruction beacon: slow red pulse (shared material → one colour write)
    const t = time || 0;
    const pulse = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4), 2.2);
    const k = Math.max(0.32, pulse * (0.55 + 0.45 * state.night));
    P.beaconMat.color.setRGB(1.0 * k, 0.13 * k, 0.17 * k);
    // pearl spheres breathe very slightly at night (subtle pink shimmer)
    const n = state.night;
    if (n > 0.05) {
      const sh = 0.94 + 0.06 * Math.sin(t * 0.9);
      P.pearlSphereMat.emissiveIntensity = (0.3 + 2.1 * state.k) * sh;
    }
  }

  function info() {
    return { ...stats, night: +state.night.toFixed(3), emissiveBoost: +(state.k || 0).toFixed(3), emitters: P.emitters.length, neons: P.neons.length, beacons: P.beacons.length };
  }
  return { group, setNight, update, info, stats: info(), byKind, palette: P };
}
