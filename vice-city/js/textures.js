// SUNSET VICE — procedural canvas textures (no external image assets)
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
function canvasTex(c, { srgb = true, repeat = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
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

export function makeAsphaltTexture() {
  const { c, g } = mk(256, 256);
  g.fillStyle = '#2e2b40'; g.fillRect(0, 0, 256, 256);
  const rnd = rngFrom(101);
  // subtle large patches of lighter worn asphalt
  for (let i = 0; i < 26; i++) {
    const px = rnd() * 256, py = rnd() * 256, pr = 18 + rnd() * 42;
    const gr = g.createRadialGradient(px, py, 2, px, py, pr);
    const light = rnd() < 0.5;
    gr.addColorStop(0, light ? 'rgba(120,112,150,0.10)' : 'rgba(10,8,24,0.12)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * 256, y = rnd() * 256, s = rnd() * 1.8 + 0.4;
    const v = 58 + Math.floor(rnd() * 66);
    g.fillStyle = `rgba(${v},${v - 4},${v + 18},${0.20 + rnd() * 0.30})`;
    g.fillRect(x, y, s, s);
  }
  // subtle cracks / tar lines
  g.strokeStyle = 'rgba(8,8,14,0.35)'; g.lineWidth = 1;
  for (let k = 0; k < 6; k++) {
    g.beginPath(); let x = rnd() * 256, y = rnd() * 256; g.moveTo(x, y);
    for (let q = 0; q < 6; q++) { x += (rnd() - 0.5) * 34; y += (rnd() - 0.5) * 34; g.lineTo(x, y); }
    g.stroke();
  }
  const t = canvasTex(c); t.repeat.set(1, 1); return t;
}

export function makeSidewalkTexture() {
  const { c, g } = mk(256, 256);
  g.fillStyle = '#7d7893'; g.fillRect(0, 0, 256, 256);
  const rnd = rngFrom(202);
  // 4×4 tiles with slight tone variation
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 120 + Math.floor(rnd() * 22);
    g.fillStyle = `rgb(${v + 4},${v - 2},${v + 22})`;
    g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  g.strokeStyle = 'rgba(35, 30, 52, 0.55)'; g.lineWidth = 3;
  for (let k = 0; k <= 4; k++) {
    g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 256); g.stroke();
    g.beginPath(); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke();
  }
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  return canvasTex(c);
}

export function makePlankTexture() {
  const { c, g } = mk(256, 256);
  g.fillStyle = '#7a4b3c'; g.fillRect(0, 0, 256, 256);
  const rnd = rngFrom(303);
  for (let k = 0; k < 8; k++) {
    const y = k * 32;
    const shade = 0.88 + rnd() * 0.24;
    g.fillStyle = `rgba(${Math.round(132 * shade)},${Math.round(84 * shade)},${Math.round(66 * shade)},1)`;
    g.fillRect(0, y + 1, 256, 30);
    g.fillStyle = 'rgba(30,16,14,0.55)'; g.fillRect(0, y, 256, 2);
    // grain
    g.strokeStyle = 'rgba(50,26,22,0.22)'; g.lineWidth = 1;
    for (let q = 0; q < 4; q++) {
      g.beginPath(); g.moveTo(0, y + 5 + rnd() * 22);
      g.bezierCurveTo(80, y + rnd() * 30, 170, y + rnd() * 30, 256, y + 5 + rnd() * 22); g.stroke();
    }
    // joints
    g.fillStyle = 'rgba(25,14,12,0.5)';
    g.fillRect((k * 97) % 256, y, 2, 32);
  }
  return canvasTex(c);
}

export function makeSandTexture() {
  const { c, g } = mk(256, 256);
  const grd = g.createLinearGradient(0, 0, 256, 256);
  grd.addColorStop(0, '#e0a58c'); grd.addColorStop(0.5, '#d49584'); grd.addColorStop(1, '#e3aa8a');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const rnd = rngFrom(404);
  // ripples
  for (let k = 0; k < 14; k++) {
    g.strokeStyle = `rgba(120,66,74,${0.06 + rnd() * 0.08})`; g.lineWidth = 2 + rnd() * 3;
    g.beginPath();
    const y0 = (k / 14) * 256;
    g.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.05 + k) * 6);
    g.stroke();
  }
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,230,210,0.16)' : 'rgba(90,48,60,0.12)';
    g.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
  }
  return canvasTex(c);
}

export function makeRoofTexture() {
  const { c, g } = mk(128, 128);
  g.fillStyle = '#232033'; g.fillRect(0, 0, 128, 128);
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

export function makeGlowTexture() {
  const { c, g } = mk(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,0.88)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.32)');
  grd.addColorStop(0.8, 'rgba(255,255,255,0.06)');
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
  grd.addColorStop(0, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grd.addColorStop(0.7, 'rgba(255,255,255,0.10)');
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

// ============================================================
// Building facade styles — 8 bays × 8 floors per tile (512 px)
// Returns { map, emissive } canvas textures.
// ============================================================
const STYLE_DEFS = {
  glassTeal:   { kind: 'glass', wall: '#0d2a3f', frame: '#07151f', glassA: '#5fc9d6', glassB: '#0e3d55', lit: 0.19, tint: 'warm' },
  glassPurple: { kind: 'glass', wall: '#241540', frame: '#100a20', glassA: '#b463e6', glassB: '#2c1a60', lit: 0.20, tint: 'warm' },
  glassBlue:   { kind: 'glass', wall: '#0f2350', frame: '#07122c', glassA: '#7eaee8', glassB: '#183a7a', lit: 0.18, tint: 'cool' },
  glassRose:   { kind: 'glass', wall: '#431d3e', frame: '#1e0c1e', glassA: '#e07fb6', glassB: '#5e2454', lit: 0.21, tint: 'warm' },
  darkObsidian:{ kind: 'glass', wall: '#14131f', frame: '#07070d', glassA: '#c864a2', glassB: '#232044', lit: 0.16, tint: 'neon' },
  midnightBlue:{ kind: 'ribbon', wall: '#17203c', frame: '#0a1022', glassA: '#7db9e8', glassB: '#1f3b6e', lit: 0.18, tint: 'cool' },
  decoCoral:   { kind: 'deco', wall: '#f56e6c', frame: '#ffe3d6', glassA: '#f4bc8a', glassB: '#55294a', lit: 0.30, tint: 'warm' },
  decoMint:    { kind: 'deco', wall: '#5bd6bb', frame: '#ecfbf7', glassA: '#f2c58b', glassB: '#21505e', lit: 0.28, tint: 'warm' },
  decoCream:   { kind: 'deco', wall: '#f1cfa4', frame: '#fff6ea', glassA: '#ecb571', glassB: '#48305a', lit: 0.30, tint: 'warm' },
  pinkHotel:   { kind: 'deco', wall: '#f472b6', frame: '#ffeaf6', glassA: '#edc189', glassB: '#5a2860', lit: 0.31, tint: 'warm' },
  brickRed:    { kind: 'brick', wall: '#7a3442', frame: '#3a1d27', glassA: '#89badf', glassB: '#272848', lit: 0.27, tint: 'warm' },
  whiteModern: { kind: 'ribbon', wall: '#c9c4dd', frame: '#7e7c9c', glassA: '#eab77f', glassB: '#2a315c', lit: 0.22, tint: 'warm' },
};

export function makeFacadeTextures() {
  const out = {};
  let styleIdx = 0;
  for (const [id, def] of Object.entries(STYLE_DEFS)) {
    styleIdx++;
    const S = 512, CELL = 64;
    const { c, g } = mk(S, S);
    const { c: ec, g: eg } = mk(S, S);
    eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);
    const rnd = rngFrom(700 + styleIdx * 37);
    // wall base
    const wallGrad = g.createLinearGradient(0, 0, 0, S);
    wallGrad.addColorStop(0, hexStr(shade(parseInt(def.wall.slice(1), 16), 0.06)));
    wallGrad.addColorStop(1, hexStr(shade(parseInt(def.wall.slice(1), 16), -0.08)));
    g.fillStyle = wallGrad; g.fillRect(0, 0, S, S);
    eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const x = col * CELL, y = row * CELL;
        const lit = rnd() < def.lit;
        if (def.kind === 'glass') {
          // full glass curtain wall panel with mullions
          g.fillStyle = def.frame; g.fillRect(x, y, CELL, CELL);
          const gx = x + 3, gy = y + 3, gw = CELL - 6, gh = CELL - 6;
          const wg = g.createLinearGradient(gx, gy, gx + gw, gy + gh);
          if (lit && rnd() < 0.72) {
            const warm = def.tint === 'cool' ? ['#bfe9ff', '#5b8fd6'] : ['#ffe7b0', '#ff9c63'];
            wg.addColorStop(0, def.tint === 'neon' ? '#ff8ad0' : warm[0]); wg.addColorStop(1, def.tint === 'neon' ? '#5a2f9e' : warm[1]);
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
            // interior silhouettes
            if (rnd() < 0.5) { g.fillStyle = 'rgba(40,16,50,0.32)'; g.fillRect(gx + gw * 0.15, gy + gh * 0.55, gw * 0.22, gh * 0.45); }
            if (rnd() < 0.35) { g.fillStyle = 'rgba(20,10,30,0.35)'; g.fillRect(gx + gw * 0.6, gy + gh * 0.48, gw * 0.16, gh * 0.52); }
            eg.fillStyle = def.tint === 'cool' ? '#9fd8ff' : (def.tint === 'neon' ? '#ff6fc4' : '#ffc27a');
            eg.fillRect(gx, gy, gw, gh);
            eg.fillStyle = 'rgba(0,0,0,0.22)'; eg.fillRect(gx, gy + gh * 0.55, gw, gh * 0.45);
          } else {
            wg.addColorStop(0, def.glassA); wg.addColorStop(0.48, def.glassB); wg.addColorStop(1, '#0a1226');
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
            // sunset reflection streak
            g.save(); g.beginPath(); g.rect(gx, gy, gw, gh); g.clip();
            g.fillStyle = 'rgba(255,180,190,0.16)'; g.beginPath();
            g.moveTo(gx, gy + gh * 0.28); g.lineTo(gx + gw, gy + gh * 0.02); g.lineTo(gx + gw, gy + gh * 0.24); g.lineTo(gx, gy + gh * 0.54); g.closePath(); g.fill();
            g.restore();
          }
          // mullion center line
          g.fillStyle = 'rgba(4,8,16,0.6)'; g.fillRect(x + CELL / 2 - 1, y + 3, 2, CELL - 6);
          g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 3, y + CELL / 2 - 1, CELL - 6, 1.5);
        } else if (def.kind === 'deco') {
          // pastel masonry hotel with tall windows, white ledges
          g.fillStyle = def.frame; g.fillRect(x + 12, y + 8, CELL - 24, CELL - 16);
          const gx = x + 16, gy = y + 12, gw = CELL - 32, gh = CELL - 26;
          if (lit) {
            const wg = g.createLinearGradient(gx, gy, gx, gy + gh);
            wg.addColorStop(0, '#fff0bd'); wg.addColorStop(0.6, def.glassA); wg.addColorStop(1, '#ff8f62');
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
            eg.fillStyle = '#ffd18b'; eg.fillRect(gx, gy, gw, gh);
            eg.fillStyle = 'rgba(0,0,0,0.18)'; eg.fillRect(gx, gy + gh * 0.62, gw, gh * 0.38);
          } else {
            const wg = g.createLinearGradient(gx, gy, gx, gy + gh);
            wg.addColorStop(0, def.glassA); wg.addColorStop(0.5, def.glassB); wg.addColorStop(1, '#1a1c3a');
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
            g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(gx, gy, gw * 0.35, gh);
          }
          // mullions
          g.fillStyle = def.frame; g.fillRect(x + CELL / 2 - 2, gy, 4, gh); g.fillRect(gx, gy + gh * 0.48, gw, 3);
          // ledge
          g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x + 4, y + CELL - 10, CELL - 8, 5);
          g.fillStyle = 'rgba(60,20,60,0.25)'; g.fillRect(x + 4, y + CELL - 5, CELL - 8, 3);
        } else if (def.kind === 'brick') {
          g.fillStyle = 'rgba(40,14,22,0.35)'; g.fillRect(x + 12, y + 10, CELL - 24, CELL - 20);
          const gx = x + 15, gy = y + 13, gw = CELL - 30, gh = CELL - 26;
          if (lit) {
            const wg = g.createLinearGradient(gx, gy, gx, gy + gh);
            wg.addColorStop(0, '#ffedb5'); wg.addColorStop(1, '#ff9a58');
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
            eg.fillStyle = '#ffc47d'; eg.fillRect(gx, gy, gw, gh);
          } else {
            const wg = g.createLinearGradient(gx, gy, gx, gy + gh);
            wg.addColorStop(0, def.glassA); wg.addColorStop(0.6, def.glassB); wg.addColorStop(1, '#12142c');
            g.fillStyle = wg; g.fillRect(gx, gy, gw, gh);
          }
          g.fillStyle = def.frame; g.fillRect(x + CELL / 2 - 2, gy, 4, gh); g.fillRect(gx, gy + gh * 0.5, gw, 3);
          g.fillStyle = 'rgba(255,230,210,0.35)'; g.fillRect(x + 10, y + CELL - 8, CELL - 20, 4);
        } else { // ribbon windows
          const ribbonH = 34, yy = y + 14;
          g.fillStyle = def.frame; g.fillRect(x + 4, yy, CELL - 8, ribbonH);
          const litCell = rnd() < def.lit;
          const wg = g.createLinearGradient(x + 8, yy, x + CELL - 8, yy + ribbonH);
          if (litCell) { wg.addColorStop(0, '#ffdba4'); wg.addColorStop(1, '#ff995c'); }
          else { wg.addColorStop(0, def.glassA); wg.addColorStop(1, def.glassB); }
          g.fillStyle = wg; g.fillRect(x + 8, yy + 4, CELL - 16, ribbonH - 8);
          if (litCell) { eg.fillStyle = '#ffc78a'; eg.fillRect(x + 8, yy + 4, CELL - 16, ribbonH - 8); }
          g.fillStyle = def.frame; g.fillRect(x + CELL / 2 - 2, yy + 4, 4, ribbonH - 8);
          // balcony rail
          g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 2, y + 52, CELL - 4, 3);
          g.fillStyle = 'rgba(10,10,24,0.35)'; g.fillRect(x + 2, y + 55, CELL - 4, 3);
        }
      }
      if (def.kind === 'brick') {
        // horizontal mortar bands on top
        g.fillStyle = 'rgba(30,12,18,0.22)'; g.fillRect(0, row * CELL, S, 2);
      }
    }
    // a few emissive neon accents per tile (subtle vertical strip)
    const accentCols = ['#ff5fb0', '#27f4ff', '#ffe066'];
    const ac = accentCols[styleIdx % 3];
    eg.globalAlpha = 0.55; eg.fillStyle = ac;
    for (let row = 0; row < 8; row++) eg.fillRect((styleIdx * 7 % 8) * CELL + 61, row * CELL + 6, 2.5, CELL - 12);
    eg.globalAlpha = 1;
    out[id] = { map: canvasTex(c), emissive: canvasTex(ec) };
  }
  return out;
}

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
  for (const blur of [26, 14, 6]) {
    g.shadowBlur = blur; g.fillStyle = col; g.globalAlpha = blur === 6 ? 1 : 0.55;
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
