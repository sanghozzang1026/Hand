// Procedural PBR texture generation for the Martian regolith, hulls, foils, solar cells & sprites.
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

// ---------- 1. Regolith PBR set (albedo / normal / roughness) ----------
export function makeRegolithTextures(size = 1024, seed = 2089) {
  const N = size;
  const H = new Float32Array(N * N);
  const MASK = new Float32Array(N * N); // pebble darkening mask
  const rnd = mulberry32(seed);

  // base height: periodic fbm + wind ripples warped by low-freq noise
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const base = fbmP(u, v, 4, 4, seed);
      const warp = fbmP(u, v, 5, 2, seed + 91);
      const rip = Math.sin(Math.PI * 2 * (u * 6 + v * 22 + warp * 1.35)) * 0.5 + 0.5;
      const ripSharp = Math.pow(rip, 1.6);
      H[y * N + x] = base * 0.62 + ripSharp * 0.30 + fbmP(u, v, 48, 2, seed + 131) * 0.08;
    }
  }
  // pebbles: wrap-around gaussian bumps for normal + albedo
  const pebbleCount = Math.round(N * 0.16);
  for (let p = 0; p < pebbleCount; p++) {
    const px = rnd() * N, py = rnd() * N;
    const rad = (0.003 + rnd() * rnd() * 0.020) * N;
    const amp = 0.25 + rnd() * 0.85;
    const r = Math.ceil(rad * 2.6);
    const x0 = Math.floor(px) - r, y0 = Math.floor(py) - r;
    for (let dy = -r; dy <= r; dy++) {
      const yy = ((y0 + dy) % N + N) % N;
      for (let dx = -r; dx <= r; dx++) {
        const ddx = (x0 + dx) - px, ddy = (y0 + dy) - py;
        const d2 = (ddx * ddx + ddy * ddy) / (rad * rad);
        if (d2 > 7) continue;
        const g = Math.exp(-d2 * 1.6) * amp;
        const xx = ((x0 + dx) % N + N) % N;
        const i = yy * N + xx;
        H[i] += g * 0.11;
        if (g > MASK[i]) MASK[i] = Math.min(1, g);
      }
    }
  }

  // ---- albedo ----
  const ca = canvas(N, N), actx = ca.getContext('2d');
  const aimg = actx.createImageData(N, N);
  // ---- roughness ----
  const cr = canvas(N, N), rctx = cr.getContext('2d');
  const rimg = rctx.createImageData(N, N);
  // ---- normal ----
  const cn = canvas(N, N), nctx = cn.getContext('2d');
  const nimg = nctx.createImageData(N, N);

  const DARK = [84, 46, 32], BASE = [146, 78, 46], LIGHT = [201, 128, 78], DUST = [222, 162, 108], PEB = [70, 48, 40];
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const i = y * N + x;
      const h = H[i];
      const t1 = fbmP(u, v, 3, 3, seed + 301);
      const t2 = fbmP(u, v, 9, 3, seed + 417);
      const speck = (ihash(x, y, seed + 777) - 0.5);
      let r = mix(DARK[0], BASE[0], smooth(0.25, 0.72, t1));
      let g = mix(DARK[1], BASE[1], smooth(0.25, 0.72, t1));
      let b = mix(DARK[2], BASE[2], smooth(0.25, 0.72, t1));
      // lighter ochre dust on high spots / ripple crests
      const hi = clamp01((h - 0.45) * 1.6) * 0.55 + smooth(0.55, 0.9, t2) * 0.35;
      r = mix(r, LIGHT[0], hi); g = mix(g, LIGHT[1], hi); b = mix(b, LIGHT[2], hi);
      // very light dust patches
      const dust = smooth(0.72, 0.9, fbmP(u, v, 2, 2, seed + 991)) * 0.35;
      r = mix(r, DUST[0], dust); g = mix(g, DUST[1], dust); b = mix(b, DUST[2], dust);
      // pebbles darker & slightly bluish basalt
      const m = MASK[i];
      if (m > 0.02) {
        const k = Math.min(1, m * 1.3) * 0.85;
        r = mix(r, PEB[0], k); g = mix(g, PEB[1], k); b = mix(b, PEB[2], k);
      }
      // speckle grain
      const sp = 1 + speck * 0.10;
      const o = i * 4;
      aimg.data[o] = Math.max(0, Math.min(255, r * sp));
      aimg.data[o + 1] = Math.max(0, Math.min(255, g * sp));
      aimg.data[o + 2] = Math.max(0, Math.min(255, b * sp));
      aimg.data[o + 3] = 255;

      // roughness: dust is very rough, pebbles a bit smoother
      let rough = 0.93 - m * 0.16 - hi * 0.05 + speck * 0.06;
      rough = Math.max(0.68, Math.min(1, rough));
      const rv = Math.round(rough * 255);
      rimg.data[o] = rv; rimg.data[o + 1] = rv; rimg.data[o + 2] = rv; rimg.data[o + 3] = 255;

      // normal (sobel, wrap)
      const xm = (x - 1 + N) % N, xp = (x + 1) % N, ym = (y - 1 + N) % N, yp = (y + 1) % N;
      const dx = (H[y * N + xp] - H[y * N + xm]) * 9.0;
      const dy = (H[yp * N + x] - H[ym * N + x]) * 9.0;
      let nx = -dx, ny = dy, nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      nimg.data[o] = Math.round((nx * 0.5 + 0.5) * 255);
      nimg.data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nimg.data[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nimg.data[o + 3] = 255;
    }
  }
  actx.putImageData(aimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return {
    albedo: mk(ca, true),
    normal: mk(cn, false),
    roughness: mk(cr, false)
  };
}

// ---------- 2. White hull panel texture ----------
export function makeHullTexture(size = 512, tint = [226, 224, 218], seed = 42) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry32(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const n = fbmP(u, v, 4, 4, seed) * 0.6 + fbmP(u, v, 16, 2, seed + 5) * 0.4;
      const grime = smooth(0.55, 0.95, fbmP(u, v, 3, 3, seed + 77));
      const streak = smooth(0.6, 0.9, fbmP(u * 0.25, v, 2, 2, seed + 211)); // vertical-ish streaks
      const k = 0.86 + n * 0.18;
      let r = tint[0] * k, g = tint[1] * k, b = tint[2] * k;
      // rusty regolith dust settling in seams
      const dust = (grime * 0.35 + streak * 0.25);
      r = mix(r, 168, dust); g = mix(g, 104, dust); b = mix(b, 70, dust);
      const o = (y * size + x) * 4;
      img.data[o] = Math.min(255, r); img.data[o + 1] = Math.min(255, g); img.data[o + 2] = Math.min(255, b); img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // panel seams & rivets
  ctx.strokeStyle = 'rgba(70,72,78,0.55)'; ctx.lineWidth = 2;
  const lines = [0, size * 0.5];
  lines.forEach(p => {
    ctx.beginPath(); ctx.moveTo(p + 1, 0); ctx.lineTo(p + 1, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p + 1); ctx.lineTo(size, p + 1); ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  lines.forEach(p => {
    ctx.beginPath(); ctx.moveTo(p + 3, 0); ctx.lineTo(p + 3, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p + 3); ctx.lineTo(size, p + 3); ctx.stroke();
  });
  ctx.fillStyle = 'rgba(80,82,88,0.6)';
  for (let gx = 0; gx < 2; gx++) for (let gy = 0; gy < 2; gy++) {
    for (let i = 0; i < 6; i++) {
      const px = gx * size * 0.5 + 12 + rnd() * (size * 0.5 - 24);
      const py = (i === 0 || i === 1) ? gy * size * 0.5 + 12 : gy * size * 0.5 + size * 0.5 - 12;
      ctx.beginPath(); ctx.arc(px, py, 2.0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // stencil marks
  ctx.fillStyle = 'rgba(90,94,100,0.5)'; ctx.font = `bold ${size * 0.045}px monospace`;
  ctx.fillText('ARES-1 // HULL 04', size * 0.04, size * 0.46);
  ctx.fillText('▲ NO STEP', size * 0.56, size * 0.96);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- 3. Gold MLI foil (albedo + normal) ----------
export function makeGoldFoilTextures(size = 512, seed = 77) {
  const N = size;
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // crinkled foil: ridged noise
    let h = 0;
    h += Math.abs(fbmP(u, v, 6, 3, seed) - 0.5) * 1.8;
    h += Math.abs(fbmP(u, v, 14, 2, seed + 9) - 0.5) * 0.9;
    h += fbmP(u, v, 3, 2, seed + 33) * 0.5;
    H[y * N + x] = h;
  }
  const ca = canvas(N, N), ctx = ca.getContext('2d'), img = ctx.createImageData(N, N);
  const cn = canvas(N, N), nctx = cn.getContext('2d'), nimg = nctx.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, o = i * 4;
    const h = H[i];
    const k = clamp01(h * 0.75);
    img.data[o] = mix(150, 255, k); img.data[o + 1] = mix(96, 214, k); img.data[o + 2] = mix(24, 110, k); img.data[o + 3] = 255;
    const xm = (x - 1 + N) % N, xp = (x + 1) % N, ym = (y - 1 + N) % N, yp = (y + 1) % N;
    const dx = (H[y * N + xp] - H[y * N + xm]) * 14, dy = (H[yp * N + x] - H[ym * N + x]) * 14;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz);
    nimg.data[o] = (nx / l * 0.5 + 0.5) * 255; nimg.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; nimg.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; nimg.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); nctx.putImageData(nimg, 0, 0);
  const alb = new THREE.CanvasTexture(ca); alb.wrapS = alb.wrapT = THREE.RepeatWrapping; alb.colorSpace = THREE.SRGBColorSpace; alb.repeat.set(3, 2);
  const nor = new THREE.CanvasTexture(cn); nor.wrapS = nor.wrapT = THREE.RepeatWrapping; nor.repeat.set(3, 2);
  return { albedo: alb, normal: nor };
}

// ---------- 4. Solar cell texture ----------
export function makeSolarTexture(size = 256) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const rnd = mulberry32(909);
  ctx.fillStyle = '#0a1730'; ctx.fillRect(0, 0, size, size);
  const n = 6, cell = size / n;
  for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
    const b = 0.75 + rnd() * 0.5;
    const g = ctx.createLinearGradient(gx * cell, gy * cell, (gx + 1) * cell, (gy + 1) * cell);
    g.addColorStop(0, `rgb(${Math.round(16 * b)},${Math.round(38 * b)},${Math.round(84 * b)})`);
    g.addColorStop(1, `rgb(${Math.round(8 * b)},${Math.round(22 * b)},${Math.round(58 * b)})`);
    ctx.fillStyle = g; ctx.fillRect(gx * cell + 2, gy * cell + 2, cell - 4, cell - 4);
    ctx.strokeStyle = 'rgba(140,170,220,0.35)'; ctx.lineWidth = 1;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(gx * cell + 2, gy * cell + k * cell / 4); ctx.lineTo((gx + 1) * cell - 2, gy * cell + k * cell / 4); ctx.stroke();
    }
  }
  ctx.strokeStyle = '#9fb4d8'; ctx.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- 5. Interior panel texture (white with seams, for corridor) ----------
export function makePanelTexture(size = 256, seed = 31) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, o = (y * size + x) * 4;
    const n = fbmP(u, v, 4, 3, seed);
    const k = 0.9 + n * 0.12;
    img.data[o] = 226 * k; img.data[o + 1] = 231 * k; img.data[o + 2] = 236 * k; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(96,104,116,0.55)'; ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath(); ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2); ctx.stroke();
  ctx.fillStyle = 'rgba(84,92,104,0.6)';
  for (const [px, py] of [[14, 14], [size - 14, 14], [14, size - 14], [size - 14, size - 14], [size / 2, 10], [size / 2, size - 10]]) {
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(40,110,170,0.75)'; ctx.fillRect(size * 0.1, size * 0.56, size * 0.22, size * 0.05);
  ctx.fillStyle = 'rgba(60,66,76,0.7)'; ctx.font = `bold ${size * 0.06}px monospace`; ctx.fillText('ARES-1 · HAB-MOD-02', size * 0.1, size * 0.72);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- 6. Soft radial sprites ----------
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.55)')); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 7. Face alpha mask (soft radial vignette for in-helmet portrait) ----------
export function makeFaceAlphaMask(size = 256) {
  const c = canvas(size, size), ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size * 0.47, size * 0.20, size / 2, size * 0.5, size * 0.50);
  g.addColorStop(0, '#fff'); g.addColorStop(0.62, '#fff'); g.addColorStop(0.84, '#888'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// ---------- 8. Role label sprite ----------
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

// ---------- 9. Text plane texture (e.g. AETHELRED vertical) ----------
export function makeTextTexture(text, opts = {}) {
  const w = opts.w || 128, h = opts.h || 1024;
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (opts.vertical !== false) ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = opts.color || 'rgba(215,222,230,0.88)';
  ctx.font = `bold ${opts.size || 92}px "Arial Narrow", Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- 10. Equirect environment gradient (for PMREM reflections) ----------
export function makeEnvTexture() {
  const w = 512, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#3c2418');
  g.addColorStop(0.30, '#8a5636');
  g.addColorStop(0.47, '#e8b47a');
  g.addColorStop(0.52, '#c98a55');
  g.addColorStop(0.70, '#7a452a');
  g.addColorStop(1.0, '#33180d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // sun glow
  const sx = w * 0.32, sy = h * 0.36;
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 70);
  sg.addColorStop(0, 'rgba(255,246,225,1)'); sg.addColorStop(0.12, 'rgba(255,225,180,0.9)'); sg.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 11. Moon texture (Phobos / Deimos) ----------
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
