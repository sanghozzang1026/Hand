// v3 procedural PBR suit textures — weathered ceramic EVA armour, ribbed charcoal pressure fabric,
// glossy white stretch fabric (HAB undersuit), heavy Beta-cloth (Apollo classic), hair strands,
// iris / patches / skin helpers.  All generated on <canvas> once (lazy singletons).
import * as THREE from '../vendor/three.module.min.js';
import { normalFromHeight, mulberry32, clamp01, smooth, mix } from './textures.js?v=3.1';

function cv2(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(c, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso; t.needsUpdate = true; return t;
}
function h2(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
// anisotropic periodic value noise (px / py = periods)
function vn2(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const wx = (a) => ((a % px) + px) % px, wy = (a) => ((a % py) + py) % py;
  const a = h2(wx(x0), wy(y0), seed), b = h2(wx(x0 + 1), wy(y0), seed), c = h2(wx(x0), wy(y0 + 1), seed), d = h2(wx(x0 + 1), wy(y0 + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function afbm(u, v, fu, fv, oct, seed) {
  let s = 0, amp = 0.5, nrm = 0, a = fu, b = fv;
  for (let o = 0; o < oct; o++) { s += amp * vn2(u * a, v * b, a, b, seed + o * 19); nrm += amp; amp *= 0.5; a *= 2; b *= 2; }
  return s / nrm;
}

const CACHE = {};
const cached = (key, fn) => (CACHE[key] || (CACHE[key] = fn()));
// build normal + roughness maps at half resolution (albedo keeps the full 1024) → halves GPU memory
function shrinkMaps(H, crCanvas, N, strength) {
  const M = N >> 1;
  const Hs = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) Hs[y * M + x] = H[(y * 2) * N + x * 2];
  const cn = normalFromHeight(Hs, M, strength * 0.5, true);
  const crS = cv2(M, M); crS.getContext('2d').drawImage(crCanvas, 0, 0, M, M);
  return { normalMap: mk(cn, false), roughnessMap: mk(crS, false) };
}

// ============================================================
// 1. EVA ARMOUR — weathered white ceramic: panel seams, rivets, scratches, Mars dust
// ============================================================
export function armorTextures() {
  return cached('armor', () => {
    const N = 1024, seed = 101;
    const H = new Float32Array(N * N);
    const ca = cv2(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
    const cr = cv2(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
    const seamX = [0.025, 0.275, 0.525, 0.775], seamY = [0.34, 0.67];
    const colW = [0.25, 0.25, 0.25, 0.25];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, o = i * 4;
      const s1 = afbm(u, v, 4, 4, 3, seed), s2 = afbm(u, v, 11, 11, 3, seed + 7), g = afbm(u, v, 34, 34, 2, seed + 13);
      // panel seams
      let seam = 0, ed = 1;
      for (const sx of seamX) { const d = Math.abs(((u - sx + 0.5) % 1 + 1) % 1 - 0.5) * N; ed = Math.min(ed, d); if (d < 1.8) seam = Math.max(seam, 1 - d / 1.8); }
      for (const sy of seamY) { const d = Math.abs(v - sy) * N; ed = Math.min(ed, d); if (d < 1.8) seam = Math.max(seam, 1 - d / 1.8); }
      // rivets along seams every 30 px
      let rivet = 0;
      for (const sx of seamX) { const dx = Math.abs(((u - sx + 0.5) % 1 + 1) % 1 - 0.5) * N - 6; const yy = (v * N) % 30 - 15; const r = Math.hypot(dx, yy); if (r < 3.4) rivet = Math.max(rivet, 1 - r / 3.4); }
      for (const sy of seamY) { const dy = Math.abs(v - sy) * N - 6; const xx = (u * N) % 30 - 15; const r = Math.hypot(dy, xx); if (r < 3.4) rivet = Math.max(rivet, 1 - r / 3.4); }
      // dust / grime patches (patchy, stronger low-frequency)
      const dust = clamp01(smooth(0.42, 0.74, s1 * 0.6 + s2 * 0.4) * 0.7 + smooth(0.62, 0.86, s2) * 0.3);
      const grime = clamp01(1 - smooth(2, 14, ed)) * 0.5; // darker grime hugging seams
      const pid = (Math.floor(u * 4) + Math.floor(v * 3) * 3) % 5;
      let r = 233 - pid * 2.2, gg = 231 - pid * 2.0, b = 226 - pid * 1.4;
      const gr = (g - 0.5) * 12; r += gr; gg += gr; b += gr;
      r = mix(r, 96, seam * 0.88); gg = mix(gg, 100, seam * 0.88); b = mix(b, 108, seam * 0.88);
      if (rivet > 0) { r = mix(r, 140, rivet * 0.5); gg = mix(gg, 144, rivet * 0.5); b = mix(b, 150, rivet * 0.5); }
      const gr2 = grime * (1 - seam); r = mix(r, 132, gr2); gg = mix(gg, 124, gr2); b = mix(b, 112, gr2);
      r = mix(r, 158, dust * 0.44); gg = mix(gg, 122, dust * 0.44); b = mix(b, 92, dust * 0.44);
      aimg.data[o] = r; aimg.data[o + 1] = gg; aimg.data[o + 2] = b; aimg.data[o + 3] = 255;
      H[i] = 0.5 + (g - 0.5) * 0.07 + (s2 - 0.5) * 0.06 - seam * 0.95 + rivet * 0.6 - dust * 0.03;
      const rr = clamp01(0.56 + seam * 0.2 + dust * 0.3 - rivet * 0.22 + (s2 - 0.5) * 0.14);
      rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = Math.round(rr * 255); rimg.data[o + 3] = 255;
    }
    actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
    // scratches: light gouges + dark chips (2D overlay on albedo)
    const rnd = mulberry32(seed * 7 + 3);
    for (let i = 0; i < 190; i++) {
      const x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI, l = 8 + rnd() * 62;
      actx.strokeStyle = rnd() < 0.55 ? `rgba(255,252,244,${0.25 + rnd() * 0.35})` : `rgba(52,48,44,${0.18 + rnd() * 0.3})`;
      actx.lineWidth = 0.6 + rnd() * 1.1; actx.beginPath(); actx.moveTo(x, y); actx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); actx.stroke();
    }
    for (let i = 0; i < 26; i++) { // small chips
      const x = rnd() * N, y = rnd() * N, r = 1.5 + rnd() * 3.5;
      actx.fillStyle = `rgba(70,64,58,${0.3 + rnd() * 0.3})`; actx.beginPath(); actx.ellipse(x, y, r, r * (0.5 + rnd() * 0.4), rnd() * 3, 0, Math.PI * 2); actx.fill();
    }
    const nm = shrinkMaps(H, cr, N, 5.5);
    return { map: mk(ca, true), normalMap: nm.normalMap, roughnessMap: nm.roughnessMap };
  });
}

// ============================================================
// 2. Ribbed charcoal pressure fabric (accordion bellows normal)
// ============================================================
export function ribbedTextures() {
  return cached('ribbed', () => {
    const N = 512, seed = 202; const H = new Float32Array(N * N);
    const ca = cv2(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
    const cr = cv2(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, o = i * 4;
      const wob = afbm(u, v, 3, 2, 2, seed) - 0.5;
      const rib = Math.sin((v * 14 + wob * 0.55) * Math.PI * 2) * 0.5 + 0.5;
      const weave = afbm(u, v, 46, 46, 2, seed + 9) - 0.5;
      const g = afbm(u, v, 7, 7, 2, seed + 4) - 0.5;
      H[i] = 0.25 + rib * 0.55 + weave * 0.16;
      const k = 0.5 + rib * 0.42 + g * 0.25;
      aimg.data[o] = mix(20, 62, clamp01(k)); aimg.data[o + 1] = mix(22, 64, clamp01(k)); aimg.data[o + 2] = mix(26, 70, clamp01(k)); aimg.data[o + 3] = 255;
      const rr = clamp01(0.86 - rib * 0.06 + g * 0.1);
      rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = rr * 255; rimg.data[o + 3] = 255;
    }
    actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
    const nm = shrinkMaps(H, cr, N, 9.0);
    return { map: mk(ca, true), normalMap: nm.normalMap, roughnessMap: nm.roughnessMap };
  });
}

// ============================================================
// 3. HAB undersuit — glossy white stretch fabric (vertical creases, seams, zipper)
// ============================================================
export function stretchTextures() {
  return cached('stretch', () => {
    const N = 1024, seed = 303; const H = new Float32Array(N * N);
    const ca = cv2(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
    const cr = cv2(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
    const seams = [0.06, 0.5, 0.94];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, o = i * 4;
      const warp = afbm(u, v, 3, 2, 2, seed + 2) - 0.5;
      const f1 = afbm(u + warp * 0.05, v, 12, 1, 3, seed) - 0.5;      // long vertical creases
      const f2 = afbm(u, v, 5, 5, 3, seed + 21) - 0.5;                 // broad soft folds
      const f3 = afbm(u, v, 40, 14, 2, seed + 31) - 0.5;               // micro stretch grain
      let seam = 0;
      for (const sx of seams) { const d = Math.abs(((u - sx + 0.5) % 1 + 1) % 1 - 0.5) * N; if (d < 1.6) seam = Math.max(seam, 1 - d / 1.6); }
      const crease = f1 * 1.5 + f2 * 0.9 + f3 * 0.35;
      H[i] = 0.5 + crease - seam * 0.9;
      const shade = clamp01(0.5 + crease * 0.42);
      let r = mix(196, 244, shade), gg = mix(197, 244, shade), b = mix(201, 246, shade);
      r = mix(r, 86, seam * 0.85); gg = mix(gg, 90, seam * 0.85); b = mix(b, 96, seam * 0.85);
      aimg.data[o] = r; aimg.data[o + 1] = gg; aimg.data[o + 2] = b; aimg.data[o + 3] = 255;
      const rr = clamp01(0.44 + (1 - shade) * 0.16 + seam * 0.25 + f3 * 0.1);
      rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = rr * 255; rimg.data[o + 3] = 255;
    }
    actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
    const nm = shrinkMaps(H, cr, N, 7.5);
    return { map: mk(ca, true), normalMap: nm.normalMap, roughnessMap: nm.roughnessMap };
  });
}

// ============================================================
// 4. APOLLO Beta-cloth — heavy, deeply wrinkled white woven cloth
// ============================================================
export function betaTextures() {
  return cached('beta', () => {
    const N = 1024, seed = 404; const H = new Float32Array(N * N);
    const ca = cv2(N, N), actx = ca.getContext('2d'), aimg = actx.createImageData(N, N);
    const cr = cv2(N, N), rctx = cr.getContext('2d'), rimg = rctx.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x, o = i * 4;
      const warp = afbm(u, v, 4, 4, 2, seed + 2) - 0.5;
      const big = afbm(u + warp * 0.08, v + warp * 0.05, 6, 6, 4, seed) - 0.5;      // big folds
      const ridge = Math.abs(afbm(u + warp * 0.1, v, 11, 5, 3, seed + 17) - 0.5) * 2; // sharp crease ridges
      const fine = afbm(u, v, 64, 64, 2, seed + 29) - 0.5;                             // weave grain
      const h = big * 1.7 - ridge * 0.75 + fine * 0.2;
      H[i] = 0.5 + h * 0.24;
      // albedo: bright crests, cool grey-blue valleys
      const valley = clamp01(0.5 - h * 0.42);
      let r = mix(248, 118, Math.pow(valley, 1.5)), gg = mix(247, 124, Math.pow(valley, 1.5)), b = mix(240, 136, Math.pow(valley, 1.5));
      const gr = fine * 16; r += gr; gg += gr; b += gr;
      aimg.data[o] = r; aimg.data[o + 1] = gg; aimg.data[o + 2] = b; aimg.data[o + 3] = 255;
      const rr = clamp01(0.88 - (1 - valley) * 0.08 + fine * 0.1);
      rimg.data[o] = rimg.data[o + 1] = rimg.data[o + 2] = rr * 255; rimg.data[o + 3] = 255;
    }
    actx.putImageData(aimg, 0, 0); rctx.putImageData(rimg, 0, 0);
    const nm = shrinkMaps(H, cr, N, 9.0);
    return { map: mk(ca, true), normalMap: nm.normalMap, roughnessMap: nm.roughnessMap };
  });
}

// ============================================================
// 5. Hair strand texture (tintable) / iris / patches
// ============================================================
export function hairTexture() {
  return cached('hair', () => {
    const N = 256, seed = 505;
    const c = cv2(N, N), ctx = c.getContext('2d'), img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, o = (y * N + x) * 4;
      const s = afbm(u, v, 42, 2, 3, seed) * 0.7 + afbm(u, v, 95, 3, 2, seed + 7) * 0.3;
      const k = 0.62 + s * 0.62;
      img.data[o] = clamp01(k) * 255; img.data[o + 1] = clamp01(k * 0.985) * 255; img.data[o + 2] = clamp01(k * 0.96) * 255; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return mk(c, true);
  });
}

export function irisTexture(hex) {
  return cached('iris-' + hex, () => {
    const W = 128, Hh = 64;
    const c = cv2(W, Hh), ctx = c.getContext('2d'), img = ctx.createImageData(W, Hh);
    const col = new THREE.Color(hex);
    const br = Math.round(col.r * 255), bg = Math.round(col.g * 255), bb = Math.round(col.b * 255);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      const dx = (x - W / 2) / Hh, dy = y / Hh;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      let cr = br, cg = bg, cb = bb;
      const fiber = 0.86 + 0.28 * (0.5 + 0.5 * Math.sin(ang * 28 + Math.sin(r * 22) * 1.6));
      cr *= fiber; cg *= fiber; cb *= fiber;
      // lighter collarette ring
      const col2 = smooth(0.30, 0.42, r) * (1 - smooth(0.46, 0.60, r));
      cr = mix(cr, 235, col2 * 0.28); cg = mix(cg, 230, col2 * 0.28); cb = mix(cb, 215, col2 * 0.28);
      // limbal dark ring
      const lim = smooth(0.80, 0.97, r);
      cr = mix(cr, 16, lim * 0.9); cg = mix(cg, 16, lim * 0.9); cb = mix(cb, 18, lim * 0.9);
      // sclera-ish falloff beyond iris rim (kept out of the visible iris cap)
      const out = smooth(1.08, 1.2, r);
      cr = mix(cr, 232, out); cg = mix(cg, 226, out); cb = mix(cb, 220, out);
      // pupil
      const pupil = 1 - smooth(0.30, 0.345, r);
      cr = mix(cr, 6, pupil); cg = mix(cg, 6, pupil); cb = mix(cb, 8, pupil);
      // catchlights
      const c1 = 1 - smooth(0.075, 0.12, Math.hypot(dx + 0.30, dy - 0.36));
      const c2 = 1 - smooth(0.03, 0.06, Math.hypot(dx - 0.26, dy - 0.5));
      const cl = clamp01(c1 + c2 * 0.7);
      cr = mix(cr, 255, cl); cg = mix(cg, 255, cl); cb = mix(cb, 255, cl);
      img.data[o] = clamp01(cr / 255) * 255; img.data[o + 1] = clamp01(cg / 255) * 255; img.data[o + 2] = clamp01(cb / 255) * 255; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = mk(c, true); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
}

// patches: 'mission' | 'flag' | 'name'
export function patchTexture(kind, text = '') {
  return cached('patch-' + kind + '-' + text, () => {
    const c = cv2(256, 256), ctx = c.getContext('2d');
    if (kind === 'mission') {
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = '#16305e'; ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.stroke();
      // orbit swoosh
      ctx.strokeStyle = '#e0563a'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(128, 132, 92, 44, -0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f2f5fa'; ctx.beginPath(); ctx.arc(184, 84, 13, 0, Math.PI * 2); ctx.fill();
      // stars
      ctx.fillStyle = '#f6f8fc';
      for (let i = 0; i < 9; i++) { const a = i * 2.1 + 0.4, rr = 78 + (i % 3) * 12; ctx.beginPath(); ctx.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 3.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f6f8fc'; ctx.font = '900 52px "Arial Narrow", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text || 'ARES-1', 128, 134);
    } else if (kind === 'flag') {
      ctx.fillStyle = '#f3f4f6'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#b22234';
      for (let i = 0; i < 13; i += 2) ctx.fillRect(0, i * 256 / 13, 256, 256 / 13);
      ctx.fillStyle = '#253d80'; ctx.fillRect(0, 0, 110, 138);
      ctx.fillStyle = '#f3f4f6';
      for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(12 + k * 18 + (r % 2) * 9, 14 + r * 26, 4.5, 0, Math.PI * 2); ctx.fill(); }
    } else { // name tag
      ctx.fillStyle = '#f2f2ee'; ctx.fillRect(0, 0, 256, 84);
      ctx.strokeStyle = '#3a4048'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 250, 78);
      ctx.fillStyle = '#22262c'; ctx.font = '900 50px "Arial Narrow", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 46);
    }
    const t = mk(c, true, 8); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}

export function disposeSuitTextureCache() {
  for (const k in CACHE) { try { CACHE[k].dispose && CACHE[k].dispose(); } catch (e) { /* noop */ } delete CACHE[k]; }
}
