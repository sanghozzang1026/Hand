// VANTA v2.5 — procedural PBR canvas textures (no external image assets)
// Packed "detail" maps follow the ORM-ish convention used by world.js / downtown.js:
//   R = height (bumpMap) · G = roughness (roughnessMap) · B = metalness (metalnessMap)
import * as THREE from '../vendor/three.module.min.js';

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// VANTA v2.8 — global anisotropic-filtering sharpness. main.js calls setGlobalAnisotropy(renderer.capabilities.getMaxAnisotropy())
// right after the renderer is created (capped at 8 for mobile), so every procedural texture (asphalt, sidewalk, plank, sand,
// curtain wall, building kit maps) gets crisp oblique-angle filtering instead of blurring into the mip average.
let GLOBAL_ANISO = 4;
export function setGlobalAnisotropy(v) { GLOBAL_ANISO = Math.max(1, Math.min(16, Math.floor(v) || 4)); return GLOBAL_ANISO; }
export function getGlobalAnisotropy() { return GLOBAL_ANISO; }
function canvasTex(c, { srgb = true, repeat = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  const a = Math.min(16, Math.max(aniso, GLOBAL_ANISO));
  t.anisotropy = a;
  t.userData.aniso = a;
  t.needsUpdate = true;
  return t;
}
function hexStr(n) { return '#' + n.toString(16).padStart(6, '0'); }
export function shade(hex, amt) {
  // amt -1..1
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + amt * 255));
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + amt * 255));
  const b = Math.max(0, Math.min(255, (hex & 255) + amt * 255));
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
function hexRgb(hex) {
  const n = typeof hex === 'number' ? hex : parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function mixRgb(a, b, t) { t = clamp01(t); return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
function rgbCss(r, g, b, a) { return a === undefined || a >= 1 ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`; }
function detCss(h, rough, metal) { return `rgb(${Math.max(0, Math.min(255, h | 0))},${Math.max(0, Math.min(255, rough | 0))},${Math.max(0, Math.min(255, metal | 0))})`; }
function cssHex(rgb) { return '#' + ((1 << 24) | (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]).toString(16).slice(1); }

// helper: paint a packed-detail pixel block
function detRect(g, x, y, w, h, H, R, M) { g.fillStyle = detCss(H, R, M); g.fillRect(x, y, w, h); }

// ============================================================
// ASPHALT — grain, cracks, tar patches, manholes, skid marks, puddle roughness patches
// ============================================================
const ASPHALT_SPOTS = [
  [170, 190, 86, 44, 0.22], [356, 112, 66, 40, -0.35], [92, 420, 54, 34, 0.55], [414, 392, 74, 42, -0.12], [262, 302, 44, 26, 0.85],
];
const MANHOLES = [ [128, 128, 15], [384, 384, 15] ];

export function makeAsphaltMaps() {
  const S = 512, PX = 1024; // v2.8: colour map is rasterised at 1024px (authored in 512 logical coords ×2); ORM detail stays 512 to limit mobile memory
  const { c, g } = mk(PX, PX); g.scale(PX / S, PX / S);
  const { c: dc, g: dg } = mk(S, S);
  const rnd = rngFrom(101);
  // ---- base colour map
  g.fillStyle = '#22243a'; g.fillRect(0, 0, S, S);
  // large tonal patches (worn / newer asphalt)
  for (let i = 0; i < 34; i++) {
    const px = rnd() * S, py = rnd() * S, pr = 26 + rnd() * 80;
    const gr = g.createRadialGradient(px, py, 2, px, py, pr);
    const light = rnd() < 0.5;
    gr.addColorStop(0, light ? 'rgba(96,96,132,0.14)' : 'rgba(6,6,16,0.18)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // tar-sealed repair patches (crisp rects with dark seams)
  for (const [px, py, pw, ph] of [[300, 20, 110, 64], [40, 300, 86, 54], [380, 240, 70, 46]]) {
    g.fillStyle = 'rgba(10,10,20,0.34)'; g.fillRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(4,4,10,0.7)'; g.lineWidth = 2; g.strokeRect(px, py, pw, ph);
    g.strokeStyle = 'rgba(120,120,150,0.10)'; g.lineWidth = 1; g.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
  }
  // tire wear tracks (soft darker vertical lanes)
  for (const tx of [120, 190, 330, 400]) {
    const gr = g.createLinearGradient(tx - 26, 0, tx + 26, 0);
    gr.addColorStop(0, 'rgba(6,6,14,0)'); gr.addColorStop(0.5, 'rgba(6,6,14,0.22)'); gr.addColorStop(1, 'rgba(6,6,14,0)');
    g.fillStyle = gr; g.fillRect(tx - 26, 0, 52, S);
  }
  // aggregate grain: thousands of tiny stone chips
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S, y = rnd() * S, s = 0.6 + rnd() * 1.4;
    const v = 46 + Math.floor(rnd() * 66);
    g.fillStyle = `rgba(${v},${v - 4},${v + 18},${0.12 + rnd() * 0.22})`;
    g.fillRect(x, y, s, s);
  }
  // bright aggregate sparkles (catch sunlight / headlights)
  for (let i = 0; i < 380; i++) {
    const x = rnd() * S, y = rnd() * S;
    g.fillStyle = `rgba(205,200,230,${0.05 + rnd() * 0.13})`;
    g.fillRect(x, y, 1, 1);
  }
  // damp / oil-stained patches where the puddle roughness patch sits (reads as asphalt variation when dry)
  for (const [px, py, prx, pry, rot] of ASPHALT_SPOTS) {
    g.save(); g.translate(px, py); g.rotate(rot); g.scale(1, pry / prx);
    const gr = g.createRadialGradient(0, 0, prx * 0.1, 0, 0, prx);
    gr.addColorStop(0, 'rgba(6,6,16,0.26)'); gr.addColorStop(0.7, 'rgba(6,6,16,0.14)'); gr.addColorStop(1, 'rgba(6,6,16,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, prx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // cracks
  g.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    let x = rnd() * S, y = rnd() * S;
    g.strokeStyle = 'rgba(4,4,10,0.62)'; g.lineWidth = 0.8 + rnd() * 1.2;
    g.beginPath(); g.moveTo(x, y);
    for (let q = 0; q < 9; q++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; g.lineTo(x, y); }
    g.stroke();
    if (rnd() < 0.5) { // branch
      g.lineWidth = 0.6; g.beginPath(); g.moveTo(x, y);
      for (let q = 0; q < 4; q++) { x += (rnd() - 0.5) * 22; y += (rnd() - 0.5) * 22; g.lineTo(x, y); }
      g.stroke();
    }
  }
  // manhole covers
  for (const [mx, my, mr] of MANHOLES) {
    g.fillStyle = '#15161f'; g.beginPath(); g.arc(mx, my, mr + 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#33343f'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,170,195,0.35)'; g.lineWidth = 1.4; g.beginPath(); g.arc(mx, my, mr - 1, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(8,8,14,0.75)'; g.lineWidth = 1;
    for (let r = 4; r < mr; r += 4) { g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(mx + Math.cos(a) * 4, my + Math.sin(a) * 4); g.lineTo(mx + Math.cos(a) * (mr - 2), my + Math.sin(a) * (mr - 2)); g.stroke(); }
    g.fillStyle = 'rgba(200,200,220,0.18)'; g.beginPath(); g.arc(mx - mr * 0.35, my - mr * 0.35, mr * 0.28, 0, Math.PI * 2); g.fill();
  }

  // ---- v2.8 1024px micro-detail pass: extra aggregate grain, hairline cracks and sparkle drawn at native resolution
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 30000; i++) {
    const x = rnd() * PX, y = rnd() * PX, s = 0.7 + rnd() * 1.5;
    const v = 42 + Math.floor(rnd() * 78);
    g.fillStyle = `rgba(${v},${v - 4},${v + 18},${0.10 + rnd() * 0.20})`;
    g.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = `rgba(214,209,240,${0.05 + rnd() * 0.12})`;
    g.fillRect(rnd() * PX, rnd() * PX, 1.1, 1.1);
  }
  g.lineCap = 'round';
  for (let k = 0; k < 14; k++) {
    let x = rnd() * PX, y = rnd() * PX;
    g.strokeStyle = `rgba(4,4,10,${0.30 + rnd() * 0.30})`; g.lineWidth = 0.8 + rnd() * 0.9;
    g.beginPath(); g.moveTo(x, y);
    for (let q = 0; q < 7; q++) { x += (rnd() - 0.5) * 46; y += (rnd() - 0.5) * 46; g.lineTo(x, y); }
    g.stroke();
  }

  // ---- packed detail map (height / roughness / metalness)
  dg.fillStyle = detCss(122, 208, 16); dg.fillRect(0, 0, S, S); // asphalt: rough 0.82, metal 0.06
  // medium-height noise + grain
  for (let i = 0; i < 6500; i++) {
    const x = rnd() * S, y = rnd() * S, s = 1 + rnd() * 2.2;
    const up = rnd() < 0.5;
    dg.fillStyle = detCss(up ? 160 + rnd() * 34 : 84 + rnd() * 16, 196 + rnd() * 34, 10 + rnd() * 22);
    dg.fillRect(x, y, s, s);
  }
  // tire wear: smoother (lower roughness), slightly polished
  for (const tx of [120, 190, 330, 400]) {
    const gr = dg.createLinearGradient(tx - 26, 0, tx + 26, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.5, detCss(110, 150, 42).replace('rgb(', 'rgba(').replace(')', ',0.55)'));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    dg.fillStyle = gr; dg.fillRect(tx - 26, 0, 52, S);
  }
  // cracks: deep groove, rougher
  for (let k = 0; k < 8; k++) {
    let x = rnd() * S, y = rnd() * S;
    dg.strokeStyle = detCss(40, 236, 0); dg.lineWidth = 1 + rnd();
    dg.beginPath(); dg.moveTo(x, y);
    for (let q = 0; q < 9; q++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; dg.lineTo(x, y); }
    dg.stroke();
  }
  // manhole detail (raised metal, smoother)
  for (const [mx, my, mr] of MANHOLES) {
    dg.fillStyle = detCss(215, 120, 195); dg.beginPath(); dg.arc(mx, my, mr, 0, Math.PI * 2); dg.fill();
    dg.strokeStyle = detCss(80, 160, 170); dg.lineWidth = 1.2;
    for (let r = 4; r < mr; r += 4) { dg.beginPath(); dg.arc(mx, my, r, 0, Math.PI * 2); dg.stroke(); }
  }
  // puddle roughness patches are drawn on a separate WET variant so dry roads never show mirror circles
  function drawPuddlePatches(g2) {
    for (const [px, py, prx, pry, rot] of ASPHALT_SPOTS) {
      g2.save(); g2.translate(px, py); g2.rotate(rot); g2.scale(1, pry / prx);
      const gr = g2.createRadialGradient(0, 0, prx * 0.12, 0, 0, prx);
      gr.addColorStop(0, detCss(86, 14, 232));
      gr.addColorStop(0.42, detCss(88, 16, 230));
      gr.addColorStop(0.62, detCss(92, 24, 220));
      gr.addColorStop(0.78, detCss(98, 60, 180));
      gr.addColorStop(0.9, detCss(108, 130, 110));
      gr.addColorStop(1, 'rgba(122,208,16,0)');
      g2.fillStyle = gr; g2.beginPath(); g2.arc(0, 0, prx, 0, Math.PI * 2); g2.fill();
      // secondary lobe so the patch is irregular, not a perfect oval
      g2.translate(prx * 0.42, pry * 0.18); g2.scale(0.55, 0.75);
      const gr2 = g2.createRadialGradient(0, 0, 4, 0, 0, prx * 0.8);
      gr2.addColorStop(0, detCss(90, 18, 228)); gr2.addColorStop(0.5, detCss(95, 35, 210)); gr2.addColorStop(0.8, detCss(108, 120, 130)); gr2.addColorStop(1, 'rgba(122,208,16,0)');
      g2.fillStyle = gr2; g2.beginPath(); g2.arc(0, 0, prx * 0.8, 0, Math.PI * 2); g2.fill();
      g2.restore();
    }
  }
  const map = canvasTex(c); map.repeat.set(1, 1);
  const detail = canvasTex(dc, { srgb: false }); detail.repeat.set(1, 1);
  // wet variant: same grain/cracks + mirror puddles (roughness ~0.05, metal ~0.9)
  const { c: wc, g: wg } = mk(S, S); wg.drawImage(dc, 0, 0);
  drawPuddlePatches(wg);
  const detailWet = canvasTex(wc, { srgb: false }); detailWet.repeat.set(1, 1);
  return { map, detail, detailWet };
}
export function makeAsphaltTexture() { return makeAsphaltMaps().map; }

// ============================================================
// SIDEWALK — concrete tiles with joints, chips, stains
// ============================================================
export function makeSidewalkMaps() {
  const S = 512, T = 128, PX = 1024; // v2.8: 1024px colour map (512 logical ×2); ORM detail 512
  const { c, g } = mk(PX, PX); g.scale(PX / S, PX / S);
  const { c: dc, g: dg } = mk(S, S);
  const rnd = rngFrom(202);
  dg.fillStyle = detCss(150, 214, 8); dg.fillRect(0, 0, S, S);
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
    const x = tx * T, y = ty * T;
    const v = 128 + Math.floor(rnd() * 26);
    g.fillStyle = `rgb(${v + 6},${v - 2},${v + 20})`;
    g.fillRect(x + 2, y + 2, T - 4, T - 4);
    // subtle paving tint blocks
    if (rnd() < 0.3) { g.fillStyle = 'rgba(255,220,235,0.08)'; g.fillRect(x + 2, y + 2, T - 4, T - 4); }
    // speckles
    for (let i = 0; i < 160; i++) {
      const px = x + 3 + rnd() * (T - 6), py = y + 3 + rnd() * (T - 6);
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,24,44,0.10)';
      g.fillRect(px, py, 1.6, 1.6);
    }
    // stains & scuffs
    for (let i = 0; i < 3; i++) {
      const px = x + 10 + rnd() * (T - 20), py = y + 10 + rnd() * (T - 20), pr = 8 + rnd() * 20;
      const gr = g.createRadialGradient(px, py, 1, px, py, pr);
      gr.addColorStop(0, rnd() < 0.5 ? 'rgba(40,32,58,0.16)' : 'rgba(220,205,230,0.10)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    // per-tile height & roughness variety
    detRect(dg, x + 3, y + 3, T - 6, T - 6, 142 + rnd() * 26, 198 + rnd() * 26, 8);
    for (let i = 0; i < 70; i++) {
      dg.fillStyle = detCss(120 + rnd() * 70, 185 + rnd() * 45, 10);
      dg.fillRect(x + 4 + rnd() * (T - 8), y + 4 + rnd() * (T - 8), 1.5, 1.5);
    }
  }
  // joints: dark grooves (map) + deep & rough (detail)
  for (let k = 0; k <= 4; k++) {
    const p = k * T;
    g.strokeStyle = 'rgba(24,18,40,0.72)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
    g.strokeStyle = 'rgba(235,225,250,0.18)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(p + 3, 0); g.lineTo(p + 3, S); g.stroke();
    g.beginPath(); g.moveTo(0, p + 3); g.lineTo(S, p + 3); g.stroke();
    dg.strokeStyle = detCss(50, 240, 0); dg.lineWidth = 4;
    dg.beginPath(); dg.moveTo(p, 0); dg.lineTo(p, S); dg.stroke();
    dg.beginPath(); dg.moveTo(0, p); dg.lineTo(S, p); dg.stroke();
  }
  // ---- v2.8 1024px native tile micro-detail (porcelain speckle, hairline chips, edge wear)
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 16000; i++) {
    const x = rnd() * PX, y = rnd() * PX;
    g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.04 + rnd() * 0.07})` : `rgba(28,22,44,${0.05 + rnd() * 0.08})`;
    g.fillRect(x, y, 1.4, 1.4);
  }
  for (let i = 0; i < 200; i++) {
    const x = Math.round(rnd() * 4) * (T * 2) + (rnd() - 0.5) * 10, y = rnd() * PX;
    g.strokeStyle = `rgba(24,18,40,${0.20 + rnd() * 0.25})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 8, y + 4 + rnd() * 12); g.stroke();
  }
  const map = canvasTex(c); map.repeat.set(1, 1);
  const detail = canvasTex(dc, { srgb: false }); detail.repeat.set(1, 1);
  return { map, detail };
}
export function makeSidewalkTexture() { return makeSidewalkMaps().map; }

// ============================================================
// BOARDWALK PLANKS — richer wood + height/roughness
// ============================================================
export function makePlankMaps() {
  const S = 256, PL = 32, PX = 512; // v2.8: 512px (logical 256 ×2)
  const { c, g } = mk(PX, PX); g.scale(PX / S, PX / S);
  const { c: dc, g: dg } = mk(PX, PX); dg.scale(PX / S, PX / S);
  const rnd = rngFrom(303);
  dg.fillStyle = detCss(150, 178, 6); dg.fillRect(0, 0, S, S);
  for (let k = 0; k < 8; k++) {
    const y = k * PL;
    const sh = 0.84 + rnd() * 0.30;
    g.fillStyle = `rgb(${Math.round(128 * sh)},${Math.round(82 * sh)},${Math.round(64 * sh)})`;
    g.fillRect(0, y + 2, S, PL - 3);
    // board colour variety + darker grain / lighter wear band
    const gr = g.createLinearGradient(0, y, 0, y + PL);
    gr.addColorStop(0, 'rgba(255,205,160,0.10)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,8,8,0.22)');
    g.fillStyle = gr; g.fillRect(0, y + 2, S, PL - 3);
    // wood grain lines
    for (let q = 0; q < 5; q++) {
      g.strokeStyle = q % 2 ? 'rgba(46,24,20,0.28)' : 'rgba(190,130,100,0.14)';
      g.lineWidth = 0.8 + rnd() * 1.1;
      const yy = y + 5 + rnd() * (PL - 10);
      g.beginPath(); g.moveTo(0, yy);
      g.bezierCurveTo(80, yy + (rnd() - 0.5) * 6, 170, yy + (rnd() - 0.5) * 6, 256, yy + (rnd() - 0.5) * 4);
      g.stroke();
    }
    // nail heads
    for (const nx of [26, 230]) {
      g.fillStyle = 'rgba(20,14,14,0.55)'; g.beginPath(); g.arc(nx + (k % 2) * 6, y + 8, 1.8, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(nx + (k % 2) * 6, y + PL - 8, 1.8, 0, Math.PI * 2); g.fill();
    }
    // gap (map) + deep gap (detail)
    g.fillStyle = 'rgba(16,8,8,0.82)'; g.fillRect(0, y, S, 2.5);
    g.fillStyle = 'rgba(230,180,150,0.10)'; g.fillRect(0, y + 2.5, S, 1);
    // board butt joints
    const jx = ((k * 97) % 256);
    g.fillStyle = 'rgba(14,8,8,0.7)'; g.fillRect(jx, y, 2, PL);
    dg.fillStyle = detCss(40, 236, 0); dg.fillRect(0, y, S, 2.5);
    dg.fillRect(jx, y, 2, PL);
    // board surface height/roughness variation
    detRect(dg, 0, y + 3, S, PL - 4, 140 + rnd() * 40, 158 + rnd() * 46, 6);
    for (let q = 0; q < 12; q++) {
      dg.fillStyle = detCss(120 + rnd() * 60, 140 + rnd() * 60, 6);
      dg.fillRect(rnd() * S, y + 4 + rnd() * (PL - 6), 8 + rnd() * 22, 1.2);
    }
  }
  // v2.8: fine wood-grain fibres at native 512px
  g.setTransform(1, 0, 0, 1, 0, 0); dg.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * PX, y = rnd() * PX, w = 10 + rnd() * 46;
    g.fillStyle = rnd() < 0.5 ? `rgba(40,20,16,${0.06 + rnd() * 0.10})` : `rgba(226,170,132,${0.05 + rnd() * 0.08})`;
    g.fillRect(x, y, w, 1);
    dg.fillStyle = detCss(120 + rnd() * 50, 150 + rnd() * 40, 6);
    dg.fillRect(x, y, w, 1);
  }
  const map = canvasTex(c); map.repeat.set(1, 1);
  const detail = canvasTex(dc, { srgb: false }); detail.repeat.set(1, 1);
  return { map, detail };
}
export function makePlankTexture() { return makePlankMaps().map; }

export function makeSandTexture() {
  const { c, g } = mk(256, 256);
  const grd = g.createLinearGradient(0, 0, 256, 256);
  grd.addColorStop(0, '#e3a98c'); grd.addColorStop(0.5, '#d89884'); grd.addColorStop(1, '#e7ad8a');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const rnd = rngFrom(404);
  // wind ripples with light & shadow side
  for (let k = 0; k < 16; k++) {
    const y0 = (k / 16) * 256;
    g.strokeStyle = `rgba(120,66,74,${0.07 + rnd() * 0.09})`; g.lineWidth = 2 + rnd() * 3;
    g.beginPath(); g.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 14) g.lineTo(x, y0 + Math.sin(x * 0.05 + k * 1.3) * 6);
    g.stroke();
    g.strokeStyle = `rgba(255,232,210,${0.06 + rnd() * 0.07})`; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, y0 + 2.5);
    for (let x = 0; x <= 256; x += 14) g.lineTo(x, y0 + 2.5 + Math.sin(x * 0.05 + k * 1.3) * 6);
    g.stroke();
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,236,214,0.18)' : 'rgba(90,48,60,0.12)';
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
  }
  // scattered shells / darker pebbles
  for (let i = 0; i < 22; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    g.fillStyle = 'rgba(250,240,230,0.28)'; g.beginPath(); g.ellipse(x, y, 1.8 + rnd() * 1.8, 1.2 + rnd(), rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  return canvasTex(c);
}

export function makeRoofTexture() {
  const { c, g } = mk(128, 128);
  g.fillStyle = '#1f1d2e'; g.fillRect(0, 0, 128, 128);
  const rnd = rngFrom(505);
  for (let i = 0; i < 900; i++) {
    const v = 30 + Math.floor(rnd() * 34);
    g.fillStyle = `rgba(${v},${v - 2},${v + 12},0.5)`;
    g.fillRect(rnd() * 128, rnd() * 128, 2, 2);
  }
  g.strokeStyle = 'rgba(10,8,18,0.5)'; g.lineWidth = 2;
  g.strokeRect(1, 1, 126, 126); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke();
  return canvasTex(c);
}

// ============================================================
// GLOW / LIGHT FX TEXTURES
// ============================================================
export function makeGlowTexture() {
  const { c, g } = mk(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.14, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.32, 'rgba(255,255,255,0.42)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(0.84, 'rgba(255,255,255,0.03)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c, { repeat: false, srgb: false });
}

export function makeSmokeTexture() {
  const { c, g } = mk(64, 64);
  const rnd = rngFrom(606);
  for (let i = 0; i < 14; i++) {
    const x = 32 + (rnd() - 0.5) * 22, y = 32 + (rnd() - 0.5) * 22, r = 12 + rnd() * 14;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.10)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.05)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return canvasTex(c, { repeat: false, srgb: false });
}

export function makeLightPoolTexture() {
  const { c, g } = mk(128, 128);
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.28, 'rgba(255,255,255,0.46)');
  grd.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return canvasTex(c, { repeat: false, srgb: false });
}

export function makeUnderbodyTexture() {
  const { c, g } = mk(128, 128);
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.translate(64, 64); g.scale(0.62, 1); g.translate(-64, -64);
  g.fillStyle = grd; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill(); g.restore();
  return canvasTex(c, { repeat: false, srgb: false });
}

// volumetric light-cone texture (v2.6): bright right under the lamp, fading softly to the ground (v=0).
// v=1 is the lamp head (canvas top row) — a hot core + long exponential falloff, plus faint dusty streaks.
export function makeConeTexture() {
  const W = 128, H = 256;
  const { c, g } = mk(W, H);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0.00, 'rgba(255,255,255,0.00)');
  grd.addColorStop(0.03, 'rgba(255,255,255,0.96)');
  grd.addColorStop(0.10, 'rgba(255,255,255,0.74)');
  grd.addColorStop(0.24, 'rgba(255,255,255,0.48)');
  grd.addColorStop(0.48, 'rgba(255,255,255,0.26)');
  grd.addColorStop(0.74, 'rgba(255,255,255,0.11)');
  grd.addColorStop(1.00, 'rgba(255,255,255,0.00)');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // soft vertical light shafts (dusty rain volume)
  const rnd = rngFrom(717);
  for (let i = 0; i < 42; i++) {
    const x = rnd() * W, w = 1.2 + rnd() * 4.0;
    const g2 = g.createLinearGradient(0, 0, 0, H);
    g2.addColorStop(0, 'rgba(255,255,255,0)');
    g2.addColorStop(0.12, `rgba(255,255,255,${0.06 + rnd() * 0.10})`);
    g2.addColorStop(0.55, `rgba(255,255,255,${0.02 + rnd() * 0.04})`);
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = g2; g.fillRect(x, 0, w, H);
  }
  // hot halo just under the bulb
  const halo = g.createRadialGradient(W / 2, 10, 1, W / 2, 10, 60);
  halo.addColorStop(0, 'rgba(255,255,255,0.55)'); halo.addColorStop(0.45, 'rgba(255,255,255,0.16)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo; g.fillRect(0, 0, W, 80);
  return canvasTex(c, { repeat: false, srgb: false });
}

// v2.6 — volumetric cone shading for MeshBasicMaterial (+ onBeforeCompile):
// keeps the additive texture gradient but multiplies alpha by a view-angle rim fade so the
// silhouette of the cone melts into the air instead of showing a hard geometric edge.
export function applyVolumetricConeShader(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vConeN;\nvarying vec3 vConeV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvConeN = normalize(normalMatrix * normal);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvConeV = normalize(-mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vConeN;\nvarying vec3 vConeV;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n  float coneFacing = clamp(abs(dot(normalize(vConeN), normalize(vConeV))), 0.0, 1.0);\n  diffuseColor.a *= pow(coneFacing, 1.05);`);
  };
  mat.customProgramCacheKey = () => 'vantaVolCone';
  mat.needsUpdate = true;
  return mat;
}

// elongated wet-road reflection streak (rippled vertical dashes)
export function makeStreakTexture() {
  const { c, g } = mk(64, 256);
  const rnd = rngFrom(818);
  // soft center glow
  const grd = g.createLinearGradient(0, 0, 64, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.30)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  // ripple bands: bright dashes get wider & dimmer toward the bottom
  for (let y = 0; y < 256; y += 5) {
    const t = y / 256;
    const w = 10 + t * 42 + rnd() * 8;
    const a = (0.30 + rnd() * 0.45) * (1 - t * 0.65);
    const gr = g.createLinearGradient(32 - w / 2, 0, 32 + w / 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(32 - w / 2, y, w, 2.4 + rnd() * 2);
  }
  return canvasTex(c, { repeat: false, srgb: false });
}

// grayscale mask (white = opaque) for puddle alphaMap
export function makePuddleMask() {
  const S = 128;
  const { c, g } = mk(S, S);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  const rnd = rngFrom(919);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 22;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.8, r = 18 + rnd() * 22;
    const gr = g.createRadialGradient(x, y, 1, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvasTex(c, { repeat: false, srgb: false });
}

// billboard cumulus cloud texture (white with alpha, tinted per time-of-day by the sprite material)
export function makeCloudTexture(seed = 1) {
  const W = 256, H = 128;
  const { c, g } = mk(W, H);
  const rnd = rngFrom(1000 + seed * 31);
  const puffs = 16 + Math.floor(rnd() * 6);
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const x = 30 + t * 196 + (rnd() - 0.5) * 18;
    const env = Math.sin(t * Math.PI);
    const r = 18 + env * 26 + rnd() * 10;
    const y = 84 - env * 26 - rnd() * 16;
    const gr = g.createRadialGradient(x, y - r * 0.25, 1, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.72)');
    gr.addColorStop(0.55, 'rgba(248,248,255,0.42)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // flat-ish shaded belly
  const grd = g.createLinearGradient(0, 60, 0, 124);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(1, 'rgba(120,120,160,0.20)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  return canvasTex(c, { repeat: false, srgb: true });
}

// ============================================================
// GROUND FLOOR STOREFRONTS — continuous shop-bay strip (map + emissive)
// ============================================================
export function makeStorefrontTextures() {
  const W = 1024, H = 256;
  const { c: mc, g: mp } = mk(W, H);
  const { c: ec, g: em } = mk(W, H);
  mp.fillStyle = '#0d1220'; mp.fillRect(0, 0, W, H);
  em.fillStyle = '#000'; em.fillRect(0, 0, W, H);
  const rnd = rngFrom(2025);
  const bays = 6, bw = W / bays;
  const palettes = [
    { name: 'warm', top: [255, 222, 172], bot: [232, 138, 82], sign: '#ffcf7a' },
    { name: 'cool', top: [214, 236, 250], bot: [128, 172, 232], sign: '#7fe6ff' },
    { name: 'vice', top: [252, 190, 228], bot: [176, 78, 190], sign: '#ff5fb8' },
    { name: 'mint', top: [204, 246, 226], bot: [86, 176, 152], sign: '#5dffb0' },
    { name: 'amber', top: [255, 226, 184], bot: [226, 152, 72], sign: '#ffb347' },
  ];
  for (let b = 0; b < bays; b++) {
    const x0 = b * bw;
    const pal = palettes[b % palettes.length];
    // frame / fascia
    mp.fillStyle = '#161b2c'; mp.fillRect(x0, 0, bw, H);
    // sign fascia strip across the top
    const sg = mp.createLinearGradient(0, 0, 0, 44);
    sg.addColorStop(0, '#1c2440'); sg.addColorStop(1, '#0d1120');
    mp.fillStyle = sg; mp.fillRect(x0 + 4, 4, bw - 8, 40);
    mp.strokeStyle = pal.sign; mp.globalAlpha = 0.7; mp.lineWidth = 2; mp.strokeRect(x0 + 8, 8, bw - 16, 32); mp.globalAlpha = 1;
    // abstract neon lettering blocks on the sign
    em.save(); em.shadowColor = pal.sign; em.shadowBlur = 10; em.fillStyle = pal.sign;
    let lx = x0 + 26;
    const letters = 4 + Math.floor(rnd() * 4);
    for (let k = 0; k < letters; k++) {
      const lw = 10 + rnd() * 14;
      em.globalAlpha = 0.85; em.fillRect(lx, 16, lw, 16); lx += lw + 5;
      if (lx > x0 + bw - 26) break;
    }
    em.restore();
    // big shop window
    const wx = x0 + 14, wy = 54, ww = bw - 60, wh = H - 54 - 8;
    mp.fillStyle = '#05070c'; mp.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    const wg = mp.createLinearGradient(0, wy, 0, wy + wh);
    wg.addColorStop(0, rgbCss(pal.top[0], pal.top[1], pal.top[2]));
    wg.addColorStop(0.55, rgbCss((pal.top[0] + pal.bot[0]) / 2, (pal.top[1] + pal.bot[1]) / 2, (pal.top[2] + pal.bot[2]) / 2));
    wg.addColorStop(1, rgbCss(pal.bot[0], pal.bot[1], pal.bot[2]));
    mp.fillStyle = wg; mp.fillRect(wx, wy, ww, wh);
    const eg = em.createLinearGradient(0, wy, 0, wy + wh);
    eg.addColorStop(0, rgbCss(pal.top[0], pal.top[1], pal.top[2]));
    eg.addColorStop(0.55, rgbCss((pal.top[0] + pal.bot[0]) / 2, (pal.top[1] + pal.bot[1]) / 2, (pal.top[2] + pal.bot[2]) / 2));
    eg.addColorStop(1, rgbCss(pal.bot[0], pal.bot[1], pal.bot[2]));
    em.fillStyle = eg; em.fillRect(wx, wy, ww, wh);
    // ceiling light strip
    em.fillStyle = 'rgba(255,255,240,0.9)'; em.fillRect(wx + 10, wy + 6, ww - 20, 5);
    // interior silhouettes (shelves, counters, lamps, people hints)
    const sil = (rx, ry, rw2, rh2, a = 0.34) => {
      mp.fillStyle = `rgba(18,12,22,${a})`; mp.fillRect(rx, ry, rw2, rh2);
      em.fillStyle = `rgba(0,0,0,${a + 0.15})`; em.fillRect(rx, ry, rw2, rh2);
    };
    for (let s = 0; s < 3; s++) sil(wx + 14 + s * (ww / 3), wy + wh * 0.56, ww / 3 - 22, wh * 0.40, 0.26); // shelving
    for (let s = 0; s < 4; s++) sil(wx + 20 + rnd() * (ww - 50), wy + wh * (0.30 + rnd() * 0.25), 12 + rnd() * 10, 20 + rnd() * 18, 0.30); // lamps / heads
    // window frame & mullions
    mp.fillStyle = '#10162a';
    mp.fillRect(wx + ww / 2 - 3, wy, 6, wh);
    mp.fillRect(wx, wy + wh * 0.42, ww, 4);
    em.fillStyle = '#000';
    em.fillRect(wx + ww / 2 - 3, wy, 6, wh);
    em.fillRect(wx, wy + wh * 0.42, ww, 4);
    // glass diagonal reflection
    mp.save(); mp.beginPath(); mp.rect(wx, wy, ww, wh); mp.clip();
    mp.fillStyle = 'rgba(200,230,255,0.08)';
    mp.beginPath(); mp.moveTo(wx, wy + wh * 0.55); mp.lineTo(wx + ww * 0.45, wy); mp.lineTo(wx + ww * 0.62, wy); mp.lineTo(wx, wy + wh * 0.9); mp.closePath(); mp.fill();
    mp.restore();
    // door on the right
    const dx = x0 + bw - 42, dy = 66, dw = 34, dh = H - 74;
    mp.fillStyle = '#0a0f1c'; mp.fillRect(dx - 3, dy - 3, dw + 6, dh + 6);
    const dg2 = mp.createLinearGradient(0, dy, 0, dy + dh);
    dg2.addColorStop(0, rgbCss(pal.top[0] * 0.85, pal.top[1] * 0.85, pal.top[2] * 0.85));
    dg2.addColorStop(1, rgbCss(pal.bot[0] * 0.7, pal.bot[1] * 0.7, pal.bot[2] * 0.7));
    mp.fillStyle = dg2; mp.fillRect(dx, dy, dw, dh);
    em.fillStyle = 'rgba(0,0,0,0.55)'; em.fillRect(dx, dy, dw, dh);
    em.fillStyle = rgbCss(pal.bot[0] * 0.6, pal.bot[1] * 0.6, pal.bot[2] * 0.6); em.globalAlpha = 0.45; em.fillRect(dx + 2, dy + 2, dw - 4, dh - 4); em.globalAlpha = 1;
    // kick plate + handle
    mp.fillStyle = '#141826'; mp.fillRect(dx, dy + dh - 20, dw, 20);
    mp.fillStyle = '#c8ccd8'; mp.fillRect(dx + dw - 8, dy + dh * 0.5, 3, 18);
  }
  return { map: canvasTex(mc, { repeat: true, aniso: 4 }), emissive: canvasTex(ec, { repeat: true, aniso: 4 }) };
}

// ============================================================
// BUILDING FACADES — PBR curtain-wall / deco / brick generators
// Returns { map, emissive, detail } (detail = R height / G roughness / B metalness)
// ============================================================
const STYLE_DEFS = {
  glassTeal:   { kind: 'glass',  wall: '#0b2333', frame: '#1d2f3c', glassA: '#58bcd0', glassB: '#0f3a50', glassC: '#040e1a', lit: 0.17, tint: 'warm', accent: '#27f4ff' },
  glassPurple: { kind: 'glass',  wall: '#1b1235', frame: '#2c2244', glassA: '#9a6ae0', glassB: '#301e63', glassC: '#0a0618', lit: 0.18, tint: 'warm', accent: '#ff4fa8' },
  glassBlue:   { kind: 'glass',  wall: '#0d2148', frame: '#1c2d52', glassA: '#7fb6ee', glassB: '#1a3d80', glassC: '#050d24', lit: 0.16, tint: 'cool', accent: '#4fa8ff' },
  glassRose:   { kind: 'glass',  wall: '#3a1735', frame: '#4a2446', glassA: '#f08fc0', glassB: '#602a5c', glassC: '#140616', lit: 0.19, tint: 'warm', accent: '#ff6fc4' },
  darkObsidian:{ kind: 'glass',  wall: '#111019', frame: '#22202e', glassA: '#c26aa0', glassB: '#221f44', glassC: '#05050b', lit: 0.14, tint: 'neon', accent: '#ff6fc4' },
  midnightBlue:{ kind: 'ribbon', wall: '#182340', frame: '#28365a', glassA: '#7fb9e8', glassB: '#1f3b6e', glassC: '#071126', lit: 0.17, tint: 'cool', accent: '#4fe6ff' },
  decoCoral:   { kind: 'deco',   wall: '#f26b70', frame: '#ffe6da', glassA: '#ffd7a0', glassB: '#56294a', glassC: '#190b24', lit: 0.26, tint: 'warm', accent: '#ffd166' },
  decoMint:    { kind: 'deco',   wall: '#4fd0b6', frame: '#effcf8', glassA: '#ffd8a0', glassB: '#236070', glassC: '#0a1a24', lit: 0.25, tint: 'warm', accent: '#27f4ff' },
  decoCream:   { kind: 'deco',   wall: '#f0c898', frame: '#fff7ec', glassA: '#f5c07c', glassB: '#4c325e', glassC: '#1a1024', lit: 0.27, tint: 'warm', accent: '#ffb347' },
  pinkHotel:   { kind: 'deco',   wall: '#f06cb4', frame: '#ffeaf6', glassA: '#ffd09a', glassB: '#5c2a66', glassC: '#1a0a20', lit: 0.28, tint: 'warm', accent: '#ff5fb8' },
  brickRed:    { kind: 'brick',  wall: '#7a3442', frame: '#3a1d27', glassA: '#9cc8ea', glassB: '#2a2c54', glassC: '#0c0d20', lit: 0.24, tint: 'warm', accent: '#ffb347' },
  whiteModern: { kind: 'ribbon', wall: '#c8c3da', frame: '#8d8aa8', glassA: '#ffc98a', glassB: '#26305e', glassC: '#0a1024', lit: 0.20, tint: 'warm', accent: '#ffd166' },
};

// shared glass panel renderer (used by all facade kinds)
function drawGlassPanel(mp, em, dt, x, y, w, h, def, rnd, stateObj) {
  const o = stateObj || {};
  const ga = hexRgb(def.glassA), gb = hexRgb(def.glassB), gc = hexRgb(def.glassC || '#060b16');
  const r = rnd();
  const isLit = r < def.lit;
  const tint = def.tint || 'warm';
  if (isLit) {
    const top = tint === 'cool' ? [214, 240, 255] : tint === 'neon' ? [255, 170, 232] : [255, 234, 184];
    const bot = tint === 'cool' ? [110, 168, 242] : tint === 'neon' ? [120, 62, 200] : [255, 146, 88];
    const bright = 0.58 + rnd() * 0.42;
    const cT = top.map((v) => v * bright), cB = bot.map((v) => v * bright);
    const mg = mp.createLinearGradient(x, y, x, y + h);
    mg.addColorStop(0, rgbCss(cT[0] * 0.82, cT[1] * 0.82, cT[2] * 0.82));
    mg.addColorStop(0.55, rgbCss((cT[0] + cB[0]) / 2, (cT[1] + cB[1]) / 2, (cT[2] + cB[2]) / 2));
    mg.addColorStop(1, rgbCss(cB[0] * 0.85, cB[1] * 0.85, cB[2] * 0.85));
    mp.fillStyle = mg; mp.fillRect(x, y, w, h);
    const eg = em.createLinearGradient(x, y, x, y + h);
    eg.addColorStop(0, rgbCss(cT[0], cT[1], cT[2]));
    eg.addColorStop(0.55, rgbCss((cT[0] + cB[0]) / 2, (cT[1] + cB[1]) / 2, (cT[2] + cB[2]) / 2));
    eg.addColorStop(1, rgbCss(cB[0], cB[1], cB[2]));
    em.fillStyle = eg; em.fillRect(x, y, w, h);
    // ceiling light strip near the top (brightest point)
    em.fillStyle = 'rgba(255,252,238,0.92)'; em.fillRect(x + w * 0.12, y + 1.5, w * (0.45 + rnd() * 0.35), Math.max(2, h * 0.07));
    mp.fillStyle = 'rgba(255,250,235,0.65)'; mp.fillRect(x + w * 0.12, y + 1.5, w * 0.6, Math.max(2, h * 0.06));
    // blinds on some lit windows
    if (rnd() < 0.45) {
      const bh = h * (0.22 + rnd() * 0.4);
      mp.fillStyle = 'rgba(70,45,30,0.25)'; mp.fillRect(x, y, w, bh);
      em.fillStyle = 'rgba(20,8,0,0.42)'; em.fillRect(x, y, w, bh);
      for (let yy = y + 2; yy < y + bh; yy += 3) { mp.fillStyle = 'rgba(30,18,12,0.28)'; mp.fillRect(x, yy, w, 1); em.fillStyle = 'rgba(0,0,0,0.35)'; em.fillRect(x, yy, w, 1); }
    }
    // curtains on one side
    if (rnd() < 0.35) {
      const cw = w * (0.24 + rnd() * 0.2), left = rnd() < 0.5;
      const cx = left ? x : x + w - cw;
      mp.fillStyle = `rgba(225,205,185,${0.28 + rnd() * 0.2})`; mp.fillRect(cx, y, cw, h);
      em.fillStyle = 'rgba(0,0,0,0.50)'; em.fillRect(cx, y, cw, h);
      for (let k = 1; k < 4; k++) { em.fillStyle = 'rgba(0,0,0,0.28)'; em.fillRect(cx + cw * k / 4, y, 1.5, h); }
    }
    // furniture / people silhouettes
    const silN = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < silN; k++) {
      const sw = w * (0.12 + rnd() * 0.2), sh = h * (0.22 + rnd() * 0.35);
      const sx = x + w * (0.08 + rnd() * 0.65), sy = y + h - sh;
      mp.fillStyle = 'rgba(30,16,24,0.42)'; mp.fillRect(sx, sy, sw, sh);
      em.fillStyle = 'rgba(0,0,0,0.55)'; em.fillRect(sx, sy, sw, sh);
      if (rnd() < 0.4) { // lamp glow dot
        em.fillStyle = 'rgba(255,255,225,0.9)'; em.beginPath(); em.arc(sx + sw * 0.5, sy - 2, Math.max(1.3, w * 0.07), 0, Math.PI * 2); em.fill();
      }
    }
    // mullion frame shadow inside the glass
    em.fillStyle = 'rgba(0,0,0,0.32)'; em.fillRect(x, y, 1.6, h); em.fillRect(x, y, w, 1.4);
    dt.fillStyle = detCss(48, 52, 64); dt.fillRect(x, y, w, h); // lit glass slightly rough, less mirror
  } else {
    // reflective dark glass: sky gradient + diagonal sheen + interior hints
    const mg = mp.createLinearGradient(x, y, x + w * 0.55, y + h);
    const top = mixRgb(ga, [235, 245, 255], 0.22);
    const mid = gb;
    mg.addColorStop(0, rgbCss(top[0], top[1], top[2]));
    mg.addColorStop(0.42, rgbCss(mid[0], mid[1], mid[2]));
    mg.addColorStop(1, rgbCss(gc[0], gc[1], gc[2]));
    mp.fillStyle = mg; mp.fillRect(x, y, w, h);
    // diagonal reflection streak
    mp.save(); mp.beginPath(); mp.rect(x, y, w, h); mp.clip();
    const bandY = y + h * (0.15 + rnd() * 0.55), bandW = h * (0.16 + rnd() * 0.2);
    const sr = (190 + rnd() * 40) | 0, sg2 = (215 + rnd() * 30) | 0, sb = 255;
    mp.fillStyle = `rgba(${sr},${sg2},${sb},${0.08 + rnd() * 0.14})`;
    mp.beginPath(); mp.moveTo(x, bandY); mp.lineTo(x + w, bandY - bandW * 0.9); mp.lineTo(x + w, bandY - bandW * 0.9 + bandW); mp.lineTo(x, bandY + bandW); mp.closePath(); mp.fill();
    // interior depth hints: curtains / partial blinds
    if (rnd() < 0.3) {
      const cw = w * (0.2 + rnd() * 0.25), left = rnd() < 0.5, cx = left ? x : x + w - cw;
      mp.fillStyle = 'rgba(190,215,240,0.07)'; mp.fillRect(cx, y, cw, h);
      for (let k = 1; k < 4; k++) { mp.fillStyle = 'rgba(10,18,30,0.16)'; mp.fillRect(cx + cw * k / 4, y, 1.2, h); }
    } else if (rnd() < 0.25) {
      const bh = h * (0.2 + rnd() * 0.3);
      mp.fillStyle = 'rgba(170,195,225,0.08)'; mp.fillRect(x, y, w, bh);
      for (let yy = y + 2; yy < y + bh; yy += 3) { mp.fillStyle = 'rgba(8,14,26,0.18)'; mp.fillRect(x, yy, w, 1); }
    }
    if (rnd() < 0.10) { // faint interior glow deep inside
      mp.fillStyle = 'rgba(255,190,120,0.10)'; mp.fillRect(x + w * 0.2, y + h * 0.45, w * 0.6, h * 0.5);
    }
    mp.restore();
    dt.fillStyle = detCss(44, 16, 176); dt.fillRect(x, y, w, h); // mirror glass: roughness .06, metal .69
  }
  // glass inner edge bevel
  dt.fillStyle = detCss(120, 40, 150); dt.fillRect(x, y, 1.2, h); dt.fillRect(x, y, w, 1.2);
}

export function makeCurtainWallMaps(def, seed = 1) {
  const S = 512, N = 8, CELL = S / N;
  const rnd = rngFrom(700 + seed * 37);
  const { c, g } = mk(S, S);
  const { c: ec, g: eg } = mk(S, S);
  const { c: dc, g: dg } = mk(S, S);
  const kind = def.kind || 'glass';
  const wall = hexRgb(def.wall), frame = hexRgb(def.frame);

  // ---------- background (wall / frame base)
  if (kind === 'glass') {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, cssHex(frame.map((v) => Math.min(255, v * 1.12))));
    bg.addColorStop(0.5, cssHex(frame));
    bg.addColorStop(1, cssHex(frame.map((v) => v * 0.82)));
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    detRect(dg, 0, 0, S, S, 205, 96, 205); // aluminum frame: raised, semi-rough, metallic
  } else if (kind === 'ribbon') {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, cssHex(wall.map((v) => Math.min(255, v * 1.08))));
    bg.addColorStop(0.5, cssHex(wall));
    bg.addColorStop(1, cssHex(wall.map((v) => v * 0.86)));
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    detRect(dg, 0, 0, S, S, 150, 212, 14);
    // vertical weathering drips & panel seams
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S * 0.5, h = 40 + rnd() * 150;
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, 'rgba(20,16,34,0.18)'); gr.addColorStop(1, 'rgba(20,16,34,0)');
      g.fillStyle = gr; g.fillRect(x, y, 2 + rnd() * 6, h);
    }
    for (let k = 0; k <= 8; k++) { g.fillStyle = 'rgba(16,14,30,0.28)'; g.fillRect(0, k * CELL, S, 1.5); }
    for (let k = 0; k <= 4; k++) { g.fillStyle = 'rgba(16,14,30,0.22)'; g.fillRect(k * CELL * 2, 0, 1.5, S); }
  } else if (kind === 'deco') {
    const bg = g.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, cssHex(wall.map((v) => Math.min(255, v * 1.06))));
    bg.addColorStop(0.5, cssHex(wall));
    bg.addColorStop(1, cssHex(wall.map((v) => v * 0.88)));
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    detRect(dg, 0, 0, S, S, 155, 220, 8); // pastel stucco
    // stucco micro grain + subtle tonal washes
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * S, y = rnd() * S, l = rnd() < 0.5;
      g.fillStyle = l ? 'rgba(255,255,255,0.045)' : 'rgba(60,24,60,0.05)';
      g.fillRect(x, y, 1.6, 1.6);
    }
    for (let i = 0; i < 10; i++) {
      const px = rnd() * S, py = rnd() * S, pr = 30 + rnd() * 60;
      const gr = g.createRadialGradient(px, py, 1, px, py, pr);
      gr.addColorStop(0, rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(80,30,70,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  } else { // brick
    g.fillStyle = '#3a2630'; g.fillRect(0, 0, S, S);
    detRect(dg, 0, 0, S, S, 80, 236, 4); // mortar
    const bh = 8, bw = 16;
    for (let row = 0; row < S / bh; row++) {
      const off = (row % 2) * (bw / 2);
      for (let x = -bw; x < S + bw; x += bw) {
        const v = 0.82 + rnd() * 0.36;
        const col = [Math.min(255, wall[0] * v), Math.min(255, wall[1] * v), Math.min(255, wall[2] * v)];
        g.fillStyle = cssHex(col); g.fillRect(x + off + 1, row * bh + 1, bw - 1.6, bh - 1.6);
        g.fillStyle = 'rgba(255,220,210,0.06)'; g.fillRect(x + off + 1, row * bh + 1, bw - 2, 1);
        dg.fillStyle = detCss(128 + rnd() * 50, 226, 5); dg.fillRect(x + off + 1, row * bh + 1, bw - 1.6, bh - 1.6);
      }
    }
    // soot gradient at the top of the tile
    const soot = g.createLinearGradient(0, 0, 0, 60);
    soot.addColorStop(0, 'rgba(10,6,12,0.35)'); soot.addColorStop(1, 'rgba(10,6,12,0)');
    g.fillStyle = soot; g.fillRect(0, 0, S, 60);
  }
  eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);

  // ---------- cells
  for (let row = 0; row < N; row++) {
    for (let col = 0; col < N; col++) {
      const x = col * CELL, y = row * CELL;
      if (kind === 'glass') {
        // spandrel band
        const spH = 10;
        const sg = g.createLinearGradient(0, y, 0, y + spH);
        sg.addColorStop(0, cssHex(mixRgb(frame, [180, 200, 225], 0.22)));
        sg.addColorStop(0.45, cssHex(wall));
        sg.addColorStop(1, cssHex(wall.map((v) => v * 0.7)));
        g.fillStyle = sg; g.fillRect(x, y, CELL, spH);
        g.fillStyle = 'rgba(200,225,255,0.14)'; g.fillRect(x, y, CELL, 1);
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y + spH, CELL, 1.5);
        detRect(dg, x, y, CELL, spH, 172, 108, 210); // metal spandrel
        // glass bay
        const gx = x + 4, gy = y + spH + 1.5, gw = CELL - 8, gh = CELL - spH - 6;
        drawGlassPanel(g, eg, dg, gx, gy, gw, gh, def, rnd);
        // thin center sub-mullion
        g.fillStyle = cssHex(frame.map((v) => Math.min(255, v * 1.25))); g.fillRect(x + CELL / 2 - 1, gy, 2, gh);
        detRect(dg, x + CELL / 2 - 1, gy, 2, gh, 240, 92, 215);
        // vertical mullion light edge
        g.fillStyle = 'rgba(190,220,255,0.16)'; g.fillRect(x + 4, gy, 1.2, gh);
        if (rnd() < 0.14) { // random window blind lowered outside the glass
          const bh = gh * (0.25 + rnd() * 0.3);
          g.fillStyle = 'rgba(30,40,55,0.35)'; g.fillRect(gx, gy, gw, bh);
        }
      } else if (kind === 'ribbon') {
        // wall base is already painted; add sill highlight + shadow
        const wy0 = y + 15, wh = 27, wx0 = x + 4, ww = CELL - 8;
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x, wy0 - 3, CELL, 1.6);
        g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x, wy0 + wh + 2, CELL, 2);
        // frame
        g.fillStyle = cssHex(frame); g.fillRect(wx0 - 2, wy0 - 2, ww + 4, wh + 4);
        detRect(dg, wx0 - 2, wy0 - 2, ww + 4, wh + 4, 228, 96, 190);
        drawGlassPanel(g, eg, dg, wx0, wy0, ww, wh, def, rnd);
        // mullions
        g.fillStyle = cssHex(frame); g.fillRect(x + CELL / 2 - 1.5, wy0, 3, wh);
        detRect(dg, x + CELL / 2 - 1.5, wy0, 3, wh, 232, 96, 195);
        // window sill
        g.fillStyle = 'rgba(235,230,245,0.30)'; g.fillRect(x + 2, wy0 + wh + 2, CELL - 4, 2.2);
      } else if (kind === 'deco') {
        // horizontal ledge at the top of the cell
        const ledge = hexRgb(def.frame);
        g.fillStyle = cssHex(ledge); g.fillRect(x, y, CELL, 6);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, CELL, 1.5);
        g.fillStyle = 'rgba(40,14,50,0.30)'; g.fillRect(x, y + 6, CELL, 2.4);
        detRect(dg, x, y, CELL, 6, 232, 150, 6);
        // deco pilasters on cell borders (fake relief)
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x, y + 8, 4, CELL - 8);
        g.fillStyle = 'rgba(50,18,60,0.16)'; g.fillRect(x + CELL - 4, y + 8, 4, CELL - 8);
        detRect(dg, x, y + 8, 4, CELL - 8, 186, 210, 6);
        // window
        const fw = 4, ww = 24, wh = 38, wx0 = x + (CELL - ww) / 2, wy0 = y + 13;
        g.fillStyle = cssHex(ledge); g.fillRect(wx0 - fw, wy0 - fw, ww + fw * 2, wh + fw * 2);
        detRect(dg, wx0 - fw, wy0 - fw, ww + fw * 2, wh + fw * 2, 235, 150, 4);
        drawGlassPanel(g, eg, dg, wx0, wy0, ww, wh, def, rnd);
        g.fillStyle = cssHex(ledge); g.fillRect(x + CELL / 2 - 1.2, wy0, 2.4, wh);
        g.fillRect(wx0, wy0 + wh * 0.36, ww, 2);
        // sill
        g.fillStyle = cssHex(ledge); g.fillRect(x + 12, wy0 + wh + fw, CELL - 24, 3.4);
        g.fillStyle = 'rgba(40,16,50,0.28)'; g.fillRect(x + 12, wy0 + wh + fw + 3.4, CELL - 24, 2);
        detRect(dg, x + 12, wy0 + wh + fw, CELL - 24, 3.4, 238, 150, 4);
        // optional striped awning
        if (rnd() < 0.15) {
          const cols2 = [['#ff7a6b', '#fff1e6'], ['#34c9b8', '#f0fffb'], ['#ffd166', '#fff6da'], ['#ff5fb8', '#ffeaf6']][Math.floor(rnd() * 4)];
          for (let k = 0; k < 5; k++) {
            g.fillStyle = cols2[k % 2];
            g.fillRect(x + 13 + k * 7.6, wy0 - 10, 7.6, 8);
          }
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 13, wy0 - 2.5, 38, 2);
          detRect(dg, x + 13, wy0 - 10, 38, 8, 225, 190, 4);
        }
      } else { // brick
        // stone lintel & sill
        const stone = [214, 200, 186];
        g.fillStyle = cssHex(stone); g.fillRect(x + 12, y + 4, 40, 7);
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(x + 12, y + 11, 40, 2);
        g.fillStyle = cssHex(stone); g.fillRect(x + 10, y + 57, 44, 4.5);
        g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x + 10, y + 61.5, 44, 2);
        detRect(dg, x + 12, y + 4, 40, 7, 228, 195, 5);
        detRect(dg, x + 10, y + 57, 44, 4.5, 228, 195, 5);
        // window frame
        g.fillStyle = cssHex(mixRgb(frame, [230, 225, 220], 0.15)); g.fillRect(x + 15, y + 13, 34, 44);
        detRect(dg, x + 15, y + 13, 34, 44, 226, 110, 170);
        drawGlassPanel(g, eg, dg, x + 19, y + 17, 26, 36, def, rnd);
        g.fillStyle = cssHex(frame); g.fillRect(x + CELL / 2 - 1.6, y + 17, 3.2, 36); g.fillRect(x + 19, y + 35, 26, 2);
        detRect(dg, x + CELL / 2 - 1.6, y + 17, 3.2, 36, 230, 110, 170);
      }
    }
  }

  // ---------- emissive neon accents on glass / ribbon (vertical light column + floor lines)
  if (kind === 'glass' || kind === 'ribbon') {
    const ac = def.accent || '#27f4ff';
    const col = (seed * 3) % N;
    eg.save(); eg.shadowColor = ac; eg.shadowBlur = 12; eg.fillStyle = ac;
    eg.globalAlpha = 0.7; eg.fillRect(col * CELL + CELL - 6, 0, 2.6, S);
    eg.globalAlpha = 0.35; eg.fillRect(0, (seed % 4) * CELL * 2 + 8, S, 1.4);
    eg.restore();
  } else {
    // a few tiny neon/TV flickers inside windows
    const ac = def.accent || '#ffd166';
    eg.save(); eg.fillStyle = ac; eg.globalAlpha = 0.5;
    for (let i = 0; i < 5; i++) eg.fillRect(rnd() * S, rnd() * S, 4 + rnd() * 6, 3 + rnd() * 4);
    eg.restore();
  }

  const map = canvasTex(c);
  const emissive = canvasTex(ec);
  const detail = canvasTex(dc, { srgb: false });
  return { map, emissive, detail };
}

export function makeFacadeTextures() {
  const out = {};
  let idx = 0;
  for (const [id, def] of Object.entries(STYLE_DEFS)) {
    idx++;
    out[id] = makeCurtainWallMaps(def, idx);
  }
  return out;
}
export { STYLE_DEFS };

// Neon text sign on transparent background
export function makeSignTexture(text, colorHex, opts = {}) {
  const W = opts.width || 512, H = opts.height || 128;
  const { c, g } = mk(W, H);
  g.clearRect(0, 0, W, H);
  const col = typeof colorHex === 'number' ? hexStr(colorHex) : colorHex;
  const fontPx = opts.fontPx || Math.floor(H * 0.56);
  g.font = `italic 900 ${fontPx}px "Arial Black", "Impact", "DejaVu Sans", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // backing panel
  if (opts.panel !== false) {
    g.fillStyle = opts.panelColor || 'rgba(8,8,20,0.52)';
    const pad = 8;
    g.beginPath();
    if (g.roundRect) g.roundRect(pad, pad, W - pad * 2, H - pad * 2, 14); else g.rect(pad, pad, W - pad * 2, H - pad * 2);
    g.fill();
    g.lineWidth = 3; g.strokeStyle = col; g.globalAlpha = 0.75; g.stroke(); g.globalAlpha = 1;
  }
  // glow passes
  g.shadowColor = col;
  for (const blur of [30, 16, 7]) {
    g.shadowBlur = blur; g.fillStyle = col; g.globalAlpha = blur === 7 ? 1 : 0.6;
    g.fillText(text, W / 2, H / 2 + 2, W - 34);
  }
  g.shadowBlur = 0;
  g.fillStyle = opts.inner || '#fff6ff'; g.globalAlpha = 0.95;
  g.fillText(text, W / 2, H / 2 + 2, W - 34);
  g.globalAlpha = 1;
  return canvasTex(c, { repeat: false });
}

// Square flight/landscape sign or label used for UI accents (exported for completeness)
export function makeLabelTexture(text, colorHex, w = 256, h = 64) {
  return makeSignTexture(text, colorHex, { width: w, height: h, fontPx: Math.floor(h * 0.6), panel: true });
}

// Checker band for taxi
export function makeCheckerTexture() {
  const { c, g } = mk(256, 32);
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
    g.fillStyle = (x + y) % 2 === 0 ? '#101018' : '#fff8e8';
    g.fillRect(x * 16, y * 16, 16, 16);
  }
  return canvasTex(c);
}

export function makePoliceDoorTexture() {
  const { c, g } = mk(256, 128);
  g.fillStyle = '#121a3a'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#e9eeff'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 120);
  g.fillStyle = '#f4f6ff';
  g.font = '900 58px "Arial Black", "Impact", "DejaVu Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('VCPD', 128, 54);
  // star badge
  g.fillStyle = '#ffd35c';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 === 0 ? 13 : 6;
    g.lineTo(128 + Math.cos(a) * r, 100 + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  return canvasTex(c, { repeat: false });
}

export function makeTaxiRoofTexture() {
  const { c, g } = mk(256, 96);
  g.fillStyle = '#ffcf3d'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#1a1a22'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 90);
  g.fillStyle = '#17171f'; g.font = '900 62px "Arial Black", "Impact", "DejaVu Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAXI', 128, 52);
  return canvasTex(c, { repeat: false });
}

export function makePlateTexture(text = 'VICE 86') {
  const { c, g } = mk(128, 40);
  g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, 128, 40);
  g.strokeStyle = '#26315e'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 36);
  g.fillStyle = '#26315e'; g.font = '900 22px "Arial Black", "DejaVu Sans", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 22);
  return canvasTex(c, { repeat: false });
}

export function makeGarageDoorTexture() {
  const { c, g } = mk(256, 256);
  g.fillStyle = '#1a2334'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, 256, 4);
    g.fillStyle = 'rgba(90,210,255,0.08)'; g.fillRect(0, y + 5, 256, 26);
  }
  // neon trim
  g.strokeStyle = '#2ef2ff'; g.lineWidth = 8; g.shadowColor = '#2ef2ff'; g.shadowBlur = 16;
  g.strokeRect(8, 8, 240, 240);
  g.shadowBlur = 0; g.strokeStyle = '#ff4fa8'; g.lineWidth = 4; g.strokeRect(22, 22, 212, 212);
  return canvasTex(c, { repeat: false });
}

export function makeBuildingBanner(text, colorHex) {
  return makeSignTexture(text, colorHex, { width: 256, height: 48, fontPx: 26, panel: true });
}

// ============================================================
// VANTA v2.8 — VantaBuildings PROCEDURAL PBR TEXTURE SET
// Each entry: { map (sRGB albedo 512px), orm (packed R=height · G=roughness · B=metalness), tile:[tileU, tileV] metres }
// buildings_kit.js scales UVs by real building dimensions ÷ tile so panels never stretch.
// ============================================================
export function makeBuildingTextureMaps() {
  const S = 512;
  const out = {};
  // ---- concrete: board-formed grey concrete panels with tie holes, weathering streaks & aggregate
  {
    const rnd = rngFrom(7001);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#7c818a'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(140, 214, 10); og.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      const px = rnd() * S, py = rnd() * S, pr = 24 + rnd() * 96, light = rnd() < 0.5;
      const gr = g.createRadialGradient(px, py, 2, px, py, pr);
      gr.addColorStop(0, light ? 'rgba(198,200,206,0.16)' : 'rgba(30,34,44,0.20)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      const or = og.createRadialGradient(px, py, 2, px, py, pr);
      or.addColorStop(0, light ? 'rgba(180,196,30,0.25)' : 'rgba(90,232,20,0.25)'); or.addColorStop(1, 'rgba(0,0,0,0)');
      og.fillStyle = or; og.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    // formwork panel seams 4×4 (1.5 m panels at tile 6 m) + tie holes
    for (let k = 0; k <= 4; k++) {
      const p = k * 128;
      g.fillStyle = 'rgba(26,28,36,0.42)'; g.fillRect(p - 1.2, 0, 2.4, S); g.fillRect(0, p - 1.2, S, 2.4);
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(p + 1.2, 0, 1, S); g.fillRect(0, p + 1.2, S, 1);
      og.fillStyle = detCss(54, 244, 4); og.fillRect(p - 1.6, 0, 3.2, S); og.fillRect(0, p - 1.6, S, 3.2);
      og.fillStyle = detCss(176, 196, 12); og.fillRect(p + 1.8, 0, 1.2, S); og.fillRect(0, p + 1.8, S, 1.2);
    }
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) for (const [ox, oy] of [[34, 34], [94, 34], [34, 94], [94, 94]]) {
      const x = tx * 128 + ox, y = ty * 128 + oy;
      g.fillStyle = 'rgba(22,24,32,0.55)'; g.beginPath(); g.arc(x, y, 2.8, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(230,230,236,0.16)'; g.beginPath(); g.arc(x - 0.8, y - 0.8, 1.1, 0, Math.PI * 2); g.fill();
      og.fillStyle = detCss(30, 250, 0); og.beginPath(); og.arc(x, y, 3.2, 0, Math.PI * 2); og.fill();
    }
    // rain / rust weathering streaks
    for (let i = 0; i < 30; i++) {
      const x = rnd() * S, w = 2 + rnd() * 8, h = 60 + rnd() * 300, y = rnd() * S;
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, `rgba(34,38,48,${0.08 + rnd() * 0.12})`); gr.addColorStop(1, 'rgba(34,38,48,0)');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 8000; i++) {
      const v = 70 + Math.floor(rnd() * 96);
      g.fillStyle = `rgba(${v},${v - 2},${v + 8},${0.06 + rnd() * 0.14})`;
      g.fillRect(rnd() * S, rnd() * S, 1.2, 1.2);
    }
    out.concrete = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [6, 6] };
  }
  // ---- dark concrete (charcoal architectural precast)
  {
    const rnd = rngFrom(7002);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#2d323b'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(140, 206, 32); og.fillRect(0, 0, S, S);
    for (let i = 0; i < 36; i++) {
      const px = rnd() * S, py = rnd() * S, pr = 20 + rnd() * 84, light = rnd() < 0.5;
      const gr = g.createRadialGradient(px, py, 2, px, py, pr);
      gr.addColorStop(0, light ? 'rgba(110,120,136,0.14)' : 'rgba(8,10,16,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    for (let k = 0; k <= 2; k++) {
      const p = k * 256;
      g.fillStyle = 'rgba(8,10,16,0.5)'; g.fillRect(p - 1.3, 0, 2.6, S); g.fillRect(0, p - 1.3, S, 2.6);
      g.fillStyle = 'rgba(190,200,220,0.07)'; g.fillRect(p + 1.4, 0, 1, S); g.fillRect(0, p + 1.4, S, 1);
      og.fillStyle = detCss(48, 246, 8); og.fillRect(p - 1.8, 0, 3.6, S); og.fillRect(0, p - 1.8, S, 3.6);
    }
    for (let i = 0; i < 7000; i++) {
      const v = 26 + Math.floor(rnd() * 70);
      g.fillStyle = `rgba(${v},${v + 2},${v + 10},${0.08 + rnd() * 0.14})`;
      g.fillRect(rnd() * S, rnd() * S, 1.2, 1.2);
    }
    // faint sheen bands
    for (let i = 0; i < 12; i++) {
      const x = rnd() * S, w = 3 + rnd() * 14;
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, 'rgba(150,160,180,0)'); gr.addColorStop(0.5, 'rgba(150,160,180,0.06)'); gr.addColorStop(1, 'rgba(150,160,180,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, S);
    }
    out.darkConcrete = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [6, 6] };
  }
  // ---- white stucco: trowel arcs, expansion joints, soft mineral tint
  {
    const rnd = rngFrom(7003);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#e7e7ea'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(152, 176, 6); og.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      const px = rnd() * S, py = rnd() * S, pr = 30 + rnd() * 110;
      const gr = g.createRadialGradient(px, py, 2, px, py, pr);
      gr.addColorStop(0, rnd() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(178,178,190,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    // trowel sweeps
    for (let i = 0; i < 120; i++) {
      const cx = rnd() * S, cy = rnd() * S, r = 24 + rnd() * 70, a0 = rnd() * Math.PI * 2, a1 = a0 + 0.4 + rnd() * 0.9;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(205,205,214,0.30)' : 'rgba(255,255,255,0.42)';
      g.lineWidth = 1 + rnd() * 2.2; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
      og.strokeStyle = rnd() < 0.5 ? 'rgba(120,190,10,0.35)' : 'rgba(180,166,8,0.35)';
      og.lineWidth = 1.2 + rnd() * 2; og.beginPath(); og.arc(cx, cy, r, a0, a1); og.stroke();
    }
    // expansion joints
    for (const p of [0, 256]) {
      g.fillStyle = 'rgba(120,122,134,0.42)'; g.fillRect(p - 1, 0, 2, S); g.fillRect(0, p - 1, S, 2);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(p + 1.2, 0, 1, S); g.fillRect(0, p + 1.2, S, 1);
      og.fillStyle = detCss(70, 240, 4); og.fillRect(p - 1.4, 0, 2.8, S); og.fillRect(0, p - 1.4, S, 2.8);
    }
    for (let i = 0; i < 9000; i++) {
      const v = 196 + Math.floor(rnd() * 54);
      g.fillStyle = `rgba(${v},${v},${v + 4},${0.08 + rnd() * 0.12})`;
      g.fillRect(rnd() * S, rnd() * S, 1.3, 1.3);
    }
    out.white = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [5, 5] };
  }
  // ---- brushed metal (vertical grain, anodised aluminium fins / mullions)
  {
    const rnd = rngFrom(7004);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#5d636c'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(150, 74, 216); og.fillRect(0, 0, S, S);
    for (let i = 0; i < 1900; i++) {
      const x = rnd() * S, y = rnd() * S, h = 20 + rnd() * 200;
      const l = rnd() < 0.5;
      g.strokeStyle = l ? `rgba(220,226,236,${0.04 + rnd() * 0.10})` : `rgba(16,18,24,${0.04 + rnd() * 0.12})`;
      g.lineWidth = 0.5 + rnd() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 2, y + h); g.stroke();
      og.strokeStyle = l ? `rgba(190,${40 + rnd() * 40 | 0},240,0.4)` : `rgba(90,${110 + rnd() * 50 | 0},170,0.4)`;
      og.lineWidth = 0.7; og.beginPath(); og.moveTo(x, y); og.lineTo(x, y + h); og.stroke();
    }
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(10,12,16,0.30)'; g.fillRect(0, i * 128 - 1, S, 2); }
    out.metal = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [3, 1.5] };
  }
  // ---- glass curtain wall panels (dark reflective glass grid for office / hotel shafts)
  {
    const rnd = rngFrom(7005);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#1b3247'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(96, 24, 150); og.fillRect(0, 0, S, S);
    const N = 4, P = S / N;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const x = px * P + 5, y = py * P + 5, w = P - 10, h = P - 10;
      const gr = g.createLinearGradient(x, y, x + w, y + h);
      const t = 0.85 + rnd() * 0.3;
      gr.addColorStop(0, `rgba(${Math.round(104 * t)},${Math.round(156 * t)},${Math.round(196 * t)},0.95)`);
      gr.addColorStop(0.55, `rgba(${Math.round(58 * t)},${Math.round(104 * t)},${Math.round(148 * t)},0.95)`);
      gr.addColorStop(1, `rgba(${Math.round(26 * t)},${Math.round(54 * t)},${Math.round(88 * t)},0.95)`);
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      // diagonal sky sheen
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = 'rgba(190,225,245,0.10)'; g.beginPath(); g.moveTo(x, y + h * (0.5 + rnd() * 0.3)); g.lineTo(x + w, y - h * 0.1); g.lineTo(x + w, y + h * 0.14); g.lineTo(x, y + h * 0.84); g.closePath(); g.fill();
      g.restore();
      og.fillStyle = detCss(96 + rnd() * 16, 20 + rnd() * 18, 140 + rnd() * 34); og.fillRect(x, y, w, h);
    }
    for (let k = 0; k <= N; k++) {
      const p = k * P;
      g.fillStyle = '#4d5d70'; g.fillRect(p - 4, 0, 8, S); g.fillRect(0, p - 4, S, 8);
      g.fillStyle = 'rgba(205,228,244,0.34)'; g.fillRect(p - 4, 0, 1.5, S); g.fillRect(0, p - 4, S, 1.5);
      og.fillStyle = detCss(150, 110, 120); og.fillRect(p - 4.5, 0, 9, S); og.fillRect(0, p - 4.5, S, 9);
    }
    out.curtain = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [5, 3.6] };
  }
  // ---- single glass pane (subtle sky gradient + sheen) for window glass quads
  {
    const rnd = rngFrom(7006);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#c4e2f0'); gr.addColorStop(0.45, '#8fbfd6'); gr.addColorStop(1, '#5588a6');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.save(); g.globalAlpha = 0.35;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath(); g.moveTo(S * (0.1 + rnd() * 0.5), 0); g.lineTo(S * (0.3 + rnd() * 0.5), 0); g.lineTo(S * (0.05 + rnd() * 0.3), S); g.lineTo(-S * 0.1, S); g.closePath(); g.fill();
    }
    g.restore();
    og.fillStyle = detCss(110, 22, 150); og.fillRect(0, 0, S, S);
    out.glass = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [3.2, 3.2] };
  }
  // ---- roof bitumen / gravel
  {
    const rnd = rngFrom(7007);
    const { c, g } = mk(S, S); const { c: oc, g: og } = mk(S, S);
    g.fillStyle = '#252431'; g.fillRect(0, 0, S, S);
    og.fillStyle = detCss(120, 232, 8); og.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      const v = 26 + Math.floor(rnd() * 52);
      g.fillStyle = `rgba(${v},${v - 2},${v + 14},0.5)`;
      g.fillRect(rnd() * S, rnd() * S, 1.6, 1.6);
      og.fillStyle = detCss(80 + rnd() * 90, 210 + rnd() * 40, 8); og.fillRect(rnd() * S, rnd() * S, 1.8, 1.8);
    }
    for (let k = 0; k <= 2; k++) { g.fillStyle = 'rgba(8,8,14,0.55)'; g.fillRect(k * 256 - 2, 0, 4, S); g.fillRect(0, k * 256 - 2, S, 4); }
    out.roof = { map: canvasTex(c), orm: canvasTex(oc, { srgb: false }), tile: [8, 8] };
  }
  return out;
}

// ============================================================
// VANTA v2.8 — procedural EMISSIVE maps (lit interiors · signs · hospital cross · storefront)
// ============================================================
export function makeBuildingEmissiveMaps() {
  const S = 256;
  const out = {};
  // window light atlas 2×1: [warm residential | cool office]. u∈[0,0.5] warm, [0.5,1] cool.
  {
    const { c, g } = mk(S * 2, S);
    for (let v = 0; v < 2; v++) {
      g.save(); g.translate(v * S, 0);
      const warm = v === 0;
      const gr = g.createLinearGradient(0, 0, 0, S);
      if (warm) { gr.addColorStop(0, '#fff1c9'); gr.addColorStop(0.3, '#ffd58a'); gr.addColorStop(1, '#c98b3e'); }
      else { gr.addColorStop(0, '#eef6ff'); gr.addColorStop(0.35, '#c9e2f4'); gr.addColorStop(1, '#7d9cc0'); }
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      // ceiling glow hotspot
      const rg = g.createRadialGradient(S * 0.5, S * 0.12, 4, S * 0.5, S * 0.18, S * 0.7);
      rg.addColorStop(0, 'rgba(255,255,255,0.85)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.22)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, S, S);
      g.fillStyle = warm ? 'rgba(20,10,4,0.55)' : 'rgba(8,12,22,0.55)'; g.fillRect(0, 0, S, S * 0.06);
      if (warm) {
        // half-drawn blinds + furniture silhouette + plant
        g.fillStyle = 'rgba(40,22,8,0.30)';
        for (let y = 26; y < S * 0.38; y += 14) g.fillRect(0, y, S, 5);
        g.fillStyle = 'rgba(30,14,4,0.55)'; g.fillRect(0, S * 0.80, S, S * 0.20);
        g.fillRect(S * 0.12, S * 0.60, S * 0.22, S * 0.24);
        g.fillStyle = 'rgba(10,26,10,0.55)';
        g.beginPath(); g.ellipse(S * 0.82, S * 0.64, 20, 34, 0.2, 0, Math.PI * 2); g.fill();
        g.fillRect(S * 0.79, S * 0.66, 8, S * 0.2);
      } else {
        // venetian office blinds in the upper half + desk line
        g.fillStyle = 'rgba(20,34,56,0.35)';
        for (let y = 22; y < S * 0.46; y += 10) g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(16,28,48,0.5)'; g.fillRect(0, S * 0.84, S, S * 0.16);
        g.fillRect(0, S * 0.30, 8, S); g.fillRect(S - 8, S * 0.30, 8, S);
      }
      g.restore();
    }
    out.window = canvasTex(c, { repeat: false });
  }
  // storefront interior glow (shelves + ceiling strip lights)
  {
    const { c, g } = mk(S, S);
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#fff6dc'); gr.addColorStop(0.45, '#ffe2a8'); gr.addColorStop(1, '#b97b34');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,0.92)'; for (let i = 0; i < 3; i++) g.fillRect(24 + i * 80, 8, 60, 12);
    for (let row = 0; row < 3; row++) {
      const y = 70 + row * 56;
      g.fillStyle = 'rgba(90,52,20,0.55)'; g.fillRect(12, y + 30, S - 24, 7);
      const cols = ['#ff6b6b', '#ffd94a', '#4ad6ff', '#7dff9a', '#ff8ad8', '#f4f4f4', '#ff9a3c'];
      for (let i = 0; i < 14; i++) { g.fillStyle = cols[(i + row * 3) % cols.length]; g.globalAlpha = 0.85; g.fillRect(16 + i * 16, y, 11, 28); }
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(40,22,8,0.6)'; g.fillRect(0, S - 34, S, 34);
    out.store = canvasTex(c, { repeat: false });
  }
  // hospital cross emissive (coral red with hot core)
  {
    const { c, g } = mk(256, 256);
    g.fillStyle = '#000000'; g.fillRect(0, 0, 256, 256);
    const rg = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    rg.addColorStop(0, '#ffd9dc'); rg.addColorStop(0.35, '#ff5f70'); rg.addColorStop(0.8, '#d81f3a'); rg.addColorStop(1, '#8a0c20');
    g.fillStyle = rg;
    g.fillRect(98, 28, 60, 200); g.fillRect(28, 98, 200, 60);
    out.cross = canvasTex(c, { repeat: false });
  }
  // sign emissive mask helper: take a sign texture canvas drawn as bright text on black
  {
    const { c, g } = mk(512, 128);
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 118, 512, 10);
    out.panelStrip = canvasTex(c, { repeat: false });
  }
  return out;
}
