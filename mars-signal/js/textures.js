// Procedural PBR texture generation (v2) — map-regolith, gravel, basalt strata, hulls, MLI gold foil,
// decals (scorch / footprint / tread / concrete / hazard), display screens, solar cells & sprites.
// Everything is generated on <canvas> at boot — no external image downloads except the 4 crew faces.
import * as THREE from '../vendor/three.module.min.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- periodic value noise (tileable) ----------
function ihash(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y, period, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (a) => ((a % period) + period) % period;
  const xa = w(x0), xb = w(x0 + 1), ya = w(y0), yb = w(y0 + 1);
  const a = ihash(xa, ya, seed), b = ihash(xb, ya, seed), c = ihash(xa, yb, seed), d = ihash(xb, yb, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbmP(u, v, f0, oct, seed) {
  let s = 0, amp = 0.5, norm = 0, f = f0;
  for (let o = 0; o < oct; o++) {
    s += amp * vnoise(u * f, v * f, f, seed + o * 17);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return s / norm;
}
function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
function smooth(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function mix(a, b, t) { return a + (b - a) * t; }

function normalFromHeight(H, N, strength, wrap = true) {
  const cn = canvas(N, N), nctx = cn.getContext('2d'), nimg = nctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    const xm = wrap ? (x - 1 + N) % N : Math.max(0, x - 1), xp = wrap ? (x + 1) % N : Math.min(N - 1, x + 1);
    const ym = wrap ? (y - 1 + N) % N : Math.max(0, y - 1), yp = wrap ? (y + 1) % N : Math.min(N - 1, y + 1);
    const dx = (H[y * N + xp] - H[y * N + xm]) * strength;
    const dy = (H[yp * N + x] - H[ym * N + x]) * strength;
    let nx = -dx, ny = dy, nz = 1;
    const l = Math.hypot(nx, ny, nz);
    nimg.data[o] = Math.round((nx / l * 0.5 + 0.5) * 255);
    nimg.data[o + 1] = Math.round((ny / l * 0.5 + 0.5) * 255);
    nimg.data[o + 2] = Math.round((nz / l * 0.5 + 0.5) * 255);
    nimg.data[o + 3] = 255;
  }
  nctx.putImageData(nimg, 0, 0);
  return cn;
}
function mkTex(cv, srgb, aniso = 8) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// ============================================================
// 1. Wind-blown dust sand (multi-scale blended in the terrain shader)
//    Subtle domain-warped asymmetric ripples — NOT uniform corduroy.
// ============================================================
export function makeRegolithTextures(size = 512, seed = 2089) {
  const N = size;
  const H = new Float32Array(N * N);
  const PEBMASK = new Float32Array(N * N);
  const rnd = mulberry32(seed);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const base = fbmP(u, v, 3, 4, seed);
      const warp = fbmP(u, v, 4, 3, seed + 91) - 0.5;
      const warp2 = fbmP(u, v, 9, 2, seed + 177) - 0.5;
      const patch = smooth(0.36, 0.78, fbmP(u, v, 3, 2, seed + 41));   // ripples appear in patches
      // wind ripple crest: warped phase, asymmetric profile (steep lee side)
      const ph = (v * 13 + warp * 2.4 + warp2 * 0.55 + Math.sin(u * Math.PI * 2) * 0.35);
      const s = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2);
      const rip = Math.pow(s, 2.2) * (0.55 + 0.45 * patch);
      const fine = fbmP(u, v, 36, 2, seed + 131);
      H[y * N + x] = base * 0.50 + rip * 0.26 + fine * 0.30 * 0.55;
    }
  }
  // sparse small pebbles half-buried in dust
  const pebbleCount = Math.round(N * 0.10);
  for (let p = 0; p < pebbleCount; p++) {
    const px = rnd() * N, py = rnd() * N;
    const rad = (0.0025 + rnd() * rnd() * 0.011) * N;
    const amp = 0.25 + rnd() * 0.7;
    const r = Math.ceil(rad * 2.4);
    const x0 = Math.floor(px) - r, y0 = Math.floor(py) - r;
    for (let dy = -r; dy <= r; dy++) {
      const yy = ((y0 + dy) % N + N) % N;
      for (let dx = -r; dx <= r; dx++) {
        const ddx = (x0 + dx) - px, ddy = (y0 + dy) - py;
        const d2 = (ddx * ddx + ddy * ddy) / (rad * rad);
        if (d2 > 6.5) continue;
        const g = Math.exp(-d2 * 1.7) * amp;
        const xx = ((x0 + dx) % N + N) % N;
        const i = yy * N + xx;
        H[i] += g * 0.07;
        if (g > PEBMASK[i]) PEBMASK[i] = Math.min(1, g);
      }
    }
  }

  const ca = canvas(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
  const cr = canvas(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
  // Mars regolith palette (calibrated to look right under warm low sun + ACES)
  const DARK = [92, 54, 38], BASE = [148, 86, 54], LIGHT = [188, 120, 76], DUST = [208, 150, 100], PEB = [66, 47, 40];
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const i = y * N + x, o = i * 4;
      const h = H[i];
      const t1 = fbmP(u, v, 3, 3, seed + 301);
      const t2 = fbmP(u, v, 8, 3, seed + 417);
      const speck = (ihash(x, y, seed + 777) - 0.5);
      let r = mix(DARK[0], BASE[0], smooth(0.22, 0.74, t1));
      let g = mix(DARK[1], BASE[1], smooth(0.22, 0.74, t1));
      let b = mix(DARK[2], BASE[2], smooth(0.22, 0.74, t1));
      const hi = clamp01((h - 0.40) * 1.5) * 0.45 + smooth(0.5, 0.9, t2) * 0.3;
      r = mix(r, LIGHT[0], hi); g = mix(g, LIGHT[1], hi); b = mix(b, LIGHT[2], hi);
      const dust = smooth(0.70, 0.92, fbmP(u, v, 2, 2, seed + 991)) * 0.35;
      r = mix(r, DUST[0], dust); g = mix(g, DUST[1], dust); b = mix(b, DUST[2], dust);
      const m = PEBMASK[i];
      if (m > 0.02) { const k = Math.min(1, m * 1.3) * 0.8; r = mix(r, PEB[0], k); g = mix(g, PEB[1], k); b = mix(b, PEB[2], k); }
      const sp = 1 + speck * 0.09;
      aimg.data[o] = Math.max(0, Math.min(255, r * sp));
      aimg.data[o + 1] = Math.max(0, Math.min(255, g * sp));
      aimg.data[o + 2] = Math.max(0, Math.min(255, b * sp));
      aimg.data[o + 3] = 255;
      let rough = 0.94 - m * 0.14 - hi * 0.04 + speck * 0.05;
      rough = Math.max(0.74, Math.min(1, rough));
      const rv = Math.round(rough * 255);
      rimg.data[o] = rv; rimg.data[o + 1] = rv; rimg.data[o + 2] = rv; rimg.data[o + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  const cn = normalFromHeight(H, N, 9.5, true);
  return { albedo: mkTex(ca, true, 1), normal: mkTex(cn, false, 1), roughness: mkTex(cr, false, 1) };
}

// ============================================================
// 2. Gravel / pebble field (near-camera micro detail, blended by mask)
// ============================================================
export function makeGravelTextures(size = 512, seed = 4411) {
  const N = size;
  const H = new Float32Array(N * N);
  const MASK = new Float32Array(N * N);
  const TONE = new Float32Array(N * N);
  const rnd = mulberry32(seed);
  const count = Math.round(N * N * 0.0011) * 12; // dense field of small stones
  for (let p = 0; p < count; p++) {
    const px = rnd() * N, py = rnd() * N;
    const rad = (0.003 + rnd() * rnd() * 0.016) * N;
    const amp = 0.35 + rnd() * 0.9;
    const tone = rnd();
    const r = Math.ceil(rad * 1.6);
    const x0 = Math.floor(px) - r, y0 = Math.floor(py) - r;
    for (let dy = -r; dy <= r; dy++) {
      const yy = ((y0 + dy) % N + N) % N;
      for (let dx = -r; dx <= r; dx++) {
        const ddx = (x0 + dx) - px, ddy = (y0 + dy) - py;
        const d2 = (ddx * ddx + ddy * ddy) / (rad * rad);
        if (d2 > 1.8) continue;
        const g = Math.max(0, 1 - d2 * 0.65) * amp;
        const xx = ((x0 + dx) % N + N) % N;
        const i = yy * N + xx;
        if (g > H[i]) { H[i] = g; MASK[i] = Math.min(1, g); TONE[i] = tone; }
      }
    }
  }
  for (let i = 0; i < N * N; i++) H[i] = H[i] * 0.6 + fbmP((i % N) / N, Math.floor(i / N) / N, 18, 2, seed + 7) * 0.4;

  const ca = canvas(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
  const cr = canvas(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x, o = i * 4;
    const m = MASK[i], tone = TONE[i];
    const sandR = mix(120, 170, fbmP(u, v, 8, 2, seed + 3));
    const stoneR = mix(64, 136, tone), stoneG = mix(44, 88, tone), stoneB = mix(36, 64, tone);
    const k = smooth(0.05, 0.5, m);
    aimg.data[o] = mix(sandR, stoneR * 1.05, k);
    aimg.data[o + 1] = mix(sandR * 0.58, stoneG * 1.02, k);
    aimg.data[o + 2] = mix(sandR * 0.37, stoneB, k);
    aimg.data[o + 3] = 255;
    const rough = Math.round((0.95 - k * 0.15) * 255);
    rimg.data[o] = rough; rimg.data[o + 1] = rough; rimg.data[o + 2] = rough; rimg.data[o + 3] = 255;
  }
  actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
  const cn = normalFromHeight(H, N, 11.0, true);
  return { albedo: mkTex(ca, true, 1), normal: mkTex(cn, false, 1), roughness: mkTex(cr, false, 1) };
}

// ============================================================
// 3. Stratified basalt rock (mesas / cliff faces — horizontal strata + fractures)
// ============================================================
export function makeRockTextures(size = 512, seed = 9021) {
  const N = size;
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      // horizontally layered strata with warped bedding planes
      const bedWarp = (fbmP(u, v, 3, 3, seed) - 0.5) * 0.20;
      const bed = Math.sin((v + bedWarp) * Math.PI * 2 * 9);
      const bed2 = Math.sin((v + bedWarp * 0.6) * Math.PI * 2 * 23 + 1.3);
      const layer = Math.floor(((v + bedWarp + 1) % 1) * 9);
      const hard = (ihash(layer, 3, seed + 55) - 0.5);       // harder ledges protrude
      const crack = Math.pow(Math.abs(fbmP(u, v, 6, 3, seed + 71) - 0.5) * 2.0, 0.5);
      H[y * N + x] = 0.45 + bed * 0.11 * (0.55 + hard) + bed2 * 0.035 + crack * 0.16 + fbmP(u, v, 28, 2, seed + 13) * 0.12;
    }
  }
  const ca = canvas(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
  const cr = canvas(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x, o = i * 4;
    const h = H[i];
    const n = fbmP(u, v, 4, 3, seed + 301);
    const layer = Math.floor(((v + (fbmP(u, v, 3, 3, seed) - 0.5) * 0.20 + 1) % 1) * 9);
    const lc = ihash(layer, 7, seed + 901);
    // alternating warm ochre / cool basalt strata
    const r = mix(78, 142, lc) * (0.72 + h * 0.55) + n * 14;
    const g = mix(48, 84, lc) * (0.72 + h * 0.55) + n * 8;
    const b = mix(40, 60, lc) * (0.72 + h * 0.55) + n * 6;
    aimg.data[o] = Math.max(0, Math.min(255, r));
    aimg.data[o + 1] = Math.max(0, Math.min(255, g));
    aimg.data[o + 2] = Math.max(0, Math.min(255, b));
    aimg.data[o + 3] = 255;
    const rough = Math.round((0.93 + (ihash(layer, 11, seed) - 0.5) * 0.07) * 255);
    rimg.data[o] = rough; rimg.data[o + 1] = rough; rimg.data[o + 2] = rough; rimg.data[o + 3] = 255;
  }
  actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
  const cn = normalFromHeight(H, N, 9.0, true);
  return { albedo: mkTex(ca, true, 1), normal: mkTex(cn, false, 1), roughness: mkTex(cr, false, 1) };
}

// ============================================================
// 4. White hull panel texture (panel lines, rivets, weathering, stencils)
// ============================================================
export function makeHullTexture(size = 512, tint = [226, 224, 218], seed = 42) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry32(seed);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const n = fbmP(u, v, 4, 4, seed) * 0.6 + fbmP(u, v, 16, 2, seed + 5) * 0.4;
    const grime = smooth(0.52, 0.95, fbmP(u, v, 3, 3, seed + 77));
    const streak = smooth(0.58, 0.9, fbmP(u * 0.25, v, 2, 2, seed + 211));
    const k = 0.84 + n * 0.2;
    let r = tint[0] * k, g = tint[1] * k, b = tint[2] * k;
    const dust = (grime * 0.34 + streak * 0.3);
    r = mix(r, 162, dust); g = mix(g, 100, dust); b = mix(b, 68, dust);
    const o = (y * size + x) * 4;
    img.data[o] = Math.min(255, r); img.data[o + 1] = Math.min(255, g); img.data[o + 2] = Math.min(255, b); img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // panel grid: 4x4 irregular panels with dark seams + bright bevel
  const nx = 4, ny = 4;
  for (let i = 0; i <= nx; i++) {
    const px = (i / nx) * size;
    ctx.strokeStyle = 'rgba(56,58,64,0.62)'; ctx.lineWidth = Math.max(2, size / 220);
    ctx.beginPath(); ctx.moveTo(px + 1, 0); ctx.lineTo(px + 1, size); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 4, 0); ctx.lineTo(px + 4, size); ctx.stroke();
  }
  for (let i = 0; i <= ny; i++) {
    const py = (i / ny) * size;
    ctx.strokeStyle = 'rgba(56,58,64,0.62)'; ctx.lineWidth = Math.max(2, size / 220);
    ctx.beginPath(); ctx.moveTo(0, py + 1); ctx.lineTo(size, py + 1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, py + 4); ctx.lineTo(size, py + 4); ctx.stroke();
  }
  // staggered sub-seams inside panels
  ctx.strokeStyle = 'rgba(80,84,90,0.34)'; ctx.lineWidth = 1.4;
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    if (rnd() > 0.45) {
      const x0 = gx * size / nx, y0 = gy * size / ny;
      const y = y0 + (size / ny) * (0.3 + rnd() * 0.4);
      ctx.beginPath(); ctx.moveTo(x0 + 5, y); ctx.lineTo(x0 + size / nx - 5, y); ctx.stroke();
    }
  }
  // rivets
  ctx.fillStyle = 'rgba(72,74,80,0.72)';
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x0 = gx * size / nx, y0 = gy * size / ny, pw = size / nx, ph = size / ny;
    for (let i = 0; i < 9; i++) {
      const t = (i + 1) / 10;
      for (const [rx, ry] of [[x0 + t * pw, y0 + 10], [x0 + t * pw, y0 + ph - 10], [x0 + 10, y0 + t * ph], [x0 + pw - 10, y0 + t * ph]]) {
        ctx.beginPath(); ctx.arc(rx, ry, Math.max(1.3, size / 380), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // stencils
  ctx.fillStyle = 'rgba(70,76,84,0.62)'; ctx.font = `bold ${size * 0.038}px monospace`;
  ctx.fillText('ARES-1 // HULL 04', size * 0.045, size * 0.235);
  ctx.fillText('NO STEP', size * 0.60, size * 0.985);
  ctx.fillStyle = 'rgba(170,52,36,0.78)'; ctx.fillRect(size * 0.045, size * 0.735, size * 0.09, size * 0.012);
  ctx.fillStyle = 'rgba(70,76,84,0.55)'; ctx.font = `bold ${size * 0.022}px monospace`;
  ctx.fillText('AETHELRED AEROSPACE', size * 0.045, size * 0.775);
  return mkTex(c, true, 8);
}

// ============================================================
// 5. Crinkled gold MLI foil (albedo + normal + roughness)
// ============================================================
export function makeGoldFoilTextures(size = 512, seed = 77) {
  const N = size;
  const H = new Float32Array(N * N);
  // Crinkle height: ridged multi-octave noise (foil fold creases) + quilted baffle cells
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const r1 = Math.abs(fbmP(u, v, 5, 3, seed) - 0.5) * 2;
    const r2 = Math.abs(fbmP(u, v, 13, 2, seed + 9) - 0.5) * 2;
    const r3 = fbmP(u, v, 3, 2, seed + 33);
    // quilted diamond cells (MLI blanket stitching)
    const qx = (u * 6 + v * 6) % 1, qy = (u * 6 - v * 6 + 6) % 1;
    const quilt = Math.min(qx, 1 - qx) * Math.min(qy, 1 - qy);
    const pill = Math.pow(Math.min(1, quilt * 5.5), 0.6);
    H[y * N + x] = (1 - r1) * 0.42 + (1 - r2) * 0.20 + r3 * 0.18 + pill * 0.30;
  }
  const ca = canvas(N, N), ctx = ca.getContext('2d'), img = ctx.createImageData(N, N);
  const cr = canvas(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, o = i * 4;
    const k = clamp01(H[i] * 0.72 + (fbmP(x / N, y / N, 22, 1, seed + 3) - 0.5) * 0.25);
    img.data[o] = mix(132, 255, k); img.data[o + 1] = mix(86, 208, k); img.data[o + 2] = mix(22, 104, k); img.data[o + 3] = 255;
    const rough = Math.round((0.26 + (1 - k) * 0.30 + (ihash(x, y, seed + 9) - 0.5) * 0.08) * 255);
    rimg.data[o] = rough; rimg.data[o + 1] = rough; rimg.data[o + 2] = rough; rimg.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); rctx.putImageData(rimg, 0, 0);
  const cn = normalFromHeight(H, N, 13.0, true);
  return { albedo: mkTex(ca, true), normal: mkTex(cn, false), roughness: mkTex(cr, false) };
}

// ============================================================
// 6. Solar cell texture
// ============================================================
export function makeSolarTexture(size = 256) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const rnd = mulberry32(909);
  ctx.fillStyle = '#091428'; ctx.fillRect(0, 0, size, size);
  const n = 6, cell = size / n;
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const b = 0.75 + rnd() * 0.5;
    const g = ctx.createLinearGradient(gx * cell, gy * cell, (gx + 1) * cell, (gy + 1) * cell);
    g.addColorStop(0, `rgb(${Math.round(18 * b)},${Math.round(42 * b)},${Math.round(92 * b)})`);
    g.addColorStop(1, `rgb(${Math.round(8 * b)},${Math.round(22 * b)},${Math.round(60 * b)})`);
    ctx.fillStyle = g; ctx.fillRect(gx * cell + 2, gy * cell + 2, cell - 4, cell - 4);
    ctx.strokeStyle = 'rgba(150,180,230,0.35)'; ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(gx * cell + 2, gy * cell + k * cell / 4); ctx.lineTo((gx + 1) * cell - 2, gy * cell + k * cell / 4); ctx.stroke();
    }
  }
  ctx.strokeStyle = '#a9bddf'; ctx.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell); ctx.stroke();
  }
  const t = mkTex(c, true, 8);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ============================================================
// 7. Interior panel texture (corridor walls / ceilings)
// ============================================================
export function makePanelTexture(size = 256, seed = 31) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, o = (y * size + x) * 4;
    const n = fbmP(u, v, 4, 3, seed);
    const k = 0.88 + n * 0.14;
    img.data[o] = 222 * k; img.data[o + 1] = 228 * k; img.data[o + 2] = 234 * k; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(86,96,110,0.62)'; ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath(); ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size); ctx.stroke();
  ctx.fillStyle = 'rgba(74,84,98,0.66)';
  for (const [px, py] of [[14, 14], [size - 14, 14], [14, size - 14], [size - 14, size - 14], [size / 2, 10], [size / 2, size - 10], [size / 2, size / 2]]) {
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
  }
  // recessed vent grille
  ctx.fillStyle = 'rgba(90,100,112,0.55)'; ctx.fillRect(size * 0.58, size * 0.58, size * 0.32, size * 0.18);
  ctx.fillStyle = 'rgba(36,42,50,0.75)';
  for (let i = 0; i < 5; i++) ctx.fillRect(size * 0.60, size * 0.605 + i * size * 0.03, size * 0.28, size * 0.012);
  ctx.fillStyle = 'rgba(44,116,176,0.8)'; ctx.fillRect(size * 0.1, size * 0.56, size * 0.22, size * 0.05);
  ctx.fillStyle = 'rgba(60,66,76,0.72)'; ctx.font = `bold ${size * 0.055}px monospace`; ctx.fillText('ARES-1 · HAB-MOD-02', size * 0.1, size * 0.72);
  return mkTex(c, true, 8);
}

// ============================================================
// 8. Concrete pad
// ============================================================
export function makeConcreteTexture(size = 512, seed = 610) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, o = (y * size + x) * 4;
    const n = fbmP(u, v, 5, 4, seed);
    const g = fbmP(u, v, 18, 2, seed + 9);
    const dust = smooth(0.5, 0.86, fbmP(u, v, 3, 3, seed + 77));
    const k = 0.62 + n * 0.26 + g * 0.08;
    let r = 118 * k, gg = 112 * k, b = 104 * k;
    r = mix(r, 158, dust * 0.42); gg = mix(gg, 98, dust * 0.42); b = mix(b, 68, dust * 0.42);
    img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(38,36,34,0.72)'; ctx.lineWidth = 4;
  for (let i = 0; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * size / 2, 0); ctx.lineTo(i * size / 2, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * size / 2); ctx.lineTo(size, i * size / 2); ctx.stroke();
  }
  // safety corners (yellow blocks) and bolt holes
  ctx.fillStyle = 'rgba(196,150,44,0.82)';
  for (const [x, y] of [[6, 6], [size - 26, 6], [6, size - 26], [size - 26, size - 26]]) ctx.fillRect(x, y, 20, 20);
  return mkTex(c, true, 8);
}

// ============================================================
// 9. Hazard stripes
// ============================================================
export function makeHazardTexture(w = 256, h = 64) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#c8922c'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#15161a';
  for (let i = -h; i < w + h; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 16, 0); ctx.lineTo(i + 16 + h, h); ctx.lineTo(i + h, h); ctx.closePath(); ctx.fill();
  }
  const t = mkTex(c, true, 4);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ============================================================
// 10. Scorch decal (rocket exhaust blast mark) — RGBA with alpha
// ============================================================
export function makeScorchTexture(size = 512, seed = 808) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const q = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const dx = (u - 0.5) * 2, dy = (v - 0.5) * 2;
    const ang = Math.atan2(dy, dx), rad = Math.hypot(dx, dy);
    const streak = fbmP(ang * 0.9 + 4, rad * 1.6 + 2, 3, 3, seed);
    const r = rad * (0.78 + streak * 0.5);
    let a = smooth(1.0, 0.12, r) * 0.94;
    a *= 0.72 + 0.28 * fbmP(u, v, 9, 2, seed + 3);
    // radial streaks lighter gaps
    a *= 0.55 + 0.45 * smooth(0.3, 0.8, fbmP(ang * 2.2, rad * 0.9, 4, 2, seed + 21));
    const o = (y * size + x) * 4;
    const soot = 26 + (streak * 30);
    img.data[o] = soot; img.data[o + 1] = soot * 0.82; img.data[o + 2] = soot * 0.74;
    img.data[o + 3] = Math.max(0, Math.min(255, a * 255));
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// ============================================================
// 11. Footprint & tire tread decals (alpha)
// ============================================================
export function makeFootprintTexture() {
  const w = 64, h = 96, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  // sole (rounded rect) + heel + tread bars
  const rr = (x, y, ww, hh, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + ww, y, x + ww, y + hh, r); ctx.arcTo(x + ww, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + ww, y, r); ctx.closePath(); ctx.fill(); };
  rr(13, 4, 38, 54, 14);
  rr(16, 66, 32, 26, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  for (let i = 0; i < 5; i++) ctx.fillRect(15, 14 + i * 9, 34, 3);
  ctx.fillRect(18, 74, 28, 3); ctx.fillRect(18, 82, 28, 3);
  // fade edges
  const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 50);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; t.anisotropy = 4;
  return t;
}
export function makeTireTrackTexture() {
  const w = 64, h = 64, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.0)';
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4; i++) { ctx.fillRect(0, i * 16 + 3, w, 5); ctx.fillRect(i * 16 + 3, 0, 5, h); }
  // chevron lugs
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(i * 16 + 8, 8); ctx.rotate(0.5); ctx.fillRect(-6, -2, 12, 4); ctx.restore(); }
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ============================================================
// 12. Emissive console display texture
// ============================================================
export function makeDisplayTexture(kind = 'cyan', seed = 3) {
  const w = 256, h = 128, c = canvas(w, h), ctx = c.getContext('2d');
  const rnd = mulberry32(seed + w);
  const bg = kind === 'amber' ? '#160d04' : '#04121a';
  const fg = kind === 'amber' ? '#ffb04a' : '#6fe6ff';
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.font = 'bold 15px monospace'; ctx.fillText(kind === 'amber' ? 'ARES-1 // POWER' : 'ARES-1 // LIFE SUPPORT', 12, 24);
  // line chart
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) { const x = 12 + i * 4.4; const y = 48 + Math.sin(i * 0.5 + rnd() * 0.3) * 10 + rnd() * 5; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke();
  for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.85; ctx.fillRect(12 + i * 38, 110 - rnd() * 34, 24, 40); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = bg; ctx.fillRect(160, 70, 86, 50); ctx.strokeStyle = fg; ctx.strokeRect(160, 70, 86, 50);
  ctx.fillStyle = fg; ctx.font = 'bold 20px monospace'; ctx.fillText(kind === 'amber' ? '4.8kW' : 'O2 88%', 166, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ============================================================
// 13. Soft radial sprites
// ============================================================
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Face alpha mask (soft radial vignette for in-helmet portrait) ----------
export function makeFaceAlphaMask(size = 256) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size * 0.47, size * 0.20, size / 2, size * 0.5, size * 0.50);
  g.addColorStop(0, '#fff'); g.addColorStop(0.62, '#fff'); g.addColorStop(0.84, '#888'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// ---------- Role label sprite ----------
export function makeLabelSprite(text, sub, color = '#7fe8ff') {
  const c = canvas(512, 128), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(6,10,16,0.55)';
  ctx.fillRect(64, 18, 384, 92);
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.strokeRect(64, 18, 384, 92);
  ctx.fillStyle = color; ctx.font = 'bold 46px "Arial Narrow", Arial, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(text, 256, 64);
  ctx.fillStyle = 'rgba(235,240,245,0.9)'; ctx.font = '26px monospace';
  ctx.fillText(sub, 256, 98);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.85, 0.46, 1);
  return sp;
}

// ---------- Text plane texture (AETHELRED vertical lettering, hull names) ----------
export function makeTextTexture(text, opts = {}) {
  const w = opts.w || 256, h = opts.h || 2048;
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (opts.vertical !== false) ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = opts.color || 'rgba(215,222,230,0.88)';
  ctx.font = `bold ${opts.size || 150}px "Arial Narrow", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (opts.spacing) { try { ctx.letterSpacing = opts.spacing; } catch (e) { /* noop */ } }
  ctx.fillText(text, 0, 0);
  ctx.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}

// ---------- Decaled hull name plate (crisp ARES-1 / AETHELRED / warning markings) ----------
export function makeHullDecalTexture(text = 'ARES-1', sub = 'AETHELRED AEROSPACE', opts = {}) {
  const w = opts.w || 1024, h = opts.h || 256;
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = opts.color || 'rgba(34,38,44,0.92)';
  ctx.font = `900 ${Math.round(h * 0.56)}px "Arial Narrow", Arial, sans-serif`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(text, h * 0.16, h * 0.46);
  ctx.fillStyle = opts.accent || 'rgba(176,48,32,0.95)';
  ctx.fillRect(h * 0.16, h * 0.77, w * 0.34, h * 0.045);
  ctx.fillStyle = 'rgba(52,58,66,0.9)';
  ctx.font = `bold ${Math.round(h * 0.115)}px monospace`;
  ctx.fillText(sub, h * 0.16, h * 0.90);
  // hazard triangle
  const tx = w - h * 0.55, ty = h * 0.5, s = h * 0.3;
  ctx.strokeStyle = 'rgba(180,40,28,0.95)'; ctx.lineWidth = h * 0.035;
  ctx.beginPath(); ctx.moveTo(tx, ty - s); ctx.lineTo(tx + s * 0.95, ty + s * 0.75); ctx.lineTo(tx - s * 0.95, ty + s * 0.75); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = 'rgba(180,40,28,0.95)'; ctx.font = `900 ${Math.round(h * 0.34)}px monospace`; ctx.textAlign = 'center';
  ctx.fillText('!', tx, ty + s * 0.25);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}

// ---------- Equirect environment gradient (for PMREM reflections) ----------
export function makeEnvTexture() {
  const w = 1024, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#2a1a14');
  g.addColorStop(0.26, '#5e3a26');
  g.addColorStop(0.44, '#c98a56');
  g.addColorStop(0.50, '#e6b078');
  g.addColorStop(0.56, '#a86a42');
  g.addColorStop(0.74, '#5c3220');
  g.addColorStop(1.0, '#28130c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // warm sun glow slightly above horizon
  const sx = w * 0.30, sy = h * 0.40;
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 130);
  sg.addColorStop(0, 'rgba(255,250,235,1)'); sg.addColorStop(0.10, 'rgba(255,232,196,0.95)'); sg.addColorStop(0.4, 'rgba(255,196,130,0.35)'); sg.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
  // cool scattering patch opposite the sun (thin CO2 sky)
  const cg = ctx.createRadialGradient(w * 0.78, h * 0.30, 0, w * 0.78, h * 0.30, 220);
  cg.addColorStop(0, 'rgba(150,178,220,0.30)'); cg.addColorStop(1, 'rgba(150,178,220,0)');
  ctx.fillStyle = cg; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- share low-level helpers with the v3 suit/head texture modules ----------
export { normalFromHeight, mulberry32, fbmP, clamp01, smooth, mix };

// ---------- Moon texture (Phobos / Deimos) ----------
export function makeMoonTexture(size = 256, seed = 5, base = [150, 130, 112]) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry32(seed);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, o = (y * size + x) * 4;
    const n = fbmP(u, v, 4, 4, seed) * 0.7 + fbmP(u, v, 12, 2, seed + 3) * 0.3;
    const k = 0.55 + n * 0.75;
    img.data[o] = base[0] * k; img.data[o + 1] = base[1] * k; img.data[o + 2] = base[2] * k; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 26; i++) {
    const r = 2 + rnd() * 10, px = rnd() * size, py = rnd() * size;
    ctx.fillStyle = 'rgba(40,30,24,0.35)'; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(230,210,190,0.18)'; ctx.beginPath(); ctx.arc(px - r * 0.2, py - r * 0.2, r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Suit fabric normal (subtle woven cloth) ----------
export function makeFabricNormalTexture(size = 256, seed = 515) {
  const N = size, H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    H[y * N + x] = Math.sin(u * Math.PI * 2 * 96) * 0.25 + Math.sin(v * Math.PI * 2 * 96) * 0.25 + fbmP(u, v, 8, 2, seed) * 0.5;
  }
  const cn = normalFromHeight(H, N, 2.2, true);
  const t = mkTex(cn, false, 4); t.repeat.set(4, 4);
  return t;
}
