// SUNSET VICE — stylized 3D player character
// Reference sheet: MA-1 bomber (washed black, open silver zip, left sleeve utility pocket, ribbed hem/cuffs),
// heather grey hoodie + white tee peeks, washed-black straight jeans, off-white low-top sneakers, left wristwatch,
// layered wavy chestnut hair, clean sculpted stylized face (no photo textures).
import * as THREE from '../vendor/three.module.min.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 16, 12);
const UNIT_SPHERE_LO = new THREE.SphereGeometry(1, 12, 10);
// v2.8 HIGH-POLY: hero & cast lofts/heads use finer cross-section segmentation (×1.5) — the 100 distant citizens keep the light ×1.0 mesh
let LOFT_DETAIL = 1;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function canvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } else { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function makeFabricTextures() {
  const rnd = (() => { let a = 987654321; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const heather = canvasTex(64, 64, (g) => {
    g.fillStyle = '#86878c'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1800; i++) {
      const v = 105 + Math.floor(rnd() * 64);
      g.fillStyle = `rgba(${v},${v},${v + 3},${0.22 + rnd() * 0.32})`;
      g.fillRect(rnd() * 64, rnd() * 64, 1.3, 1.9);
    }
  });
  const denim = canvasTex(128, 128, (g) => {
    g.fillStyle = '#272931'; g.fillRect(0, 0, 128, 128);
    // very subtle twill (kept low-contrast so legs read as washed black denim, not corduroy)
    for (let x = 0; x < 128; x += 3) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(x, 0, 1, 128); }
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(190,195,210,0.055)' : 'rgba(0,0,0,0.12)';
      g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 1.5, 1.2);
    }
    // thigh fade wash (soft light stripes)
    const grd = g.createLinearGradient(0, 0, 128, 0);
    grd.addColorStop(0, 'rgba(160,165,182,0)'); grd.addColorStop(0.42, 'rgba(160,165,182,0.12)');
    grd.addColorStop(0.58, 'rgba(160,165,182,0.12)'); grd.addColorStop(1, 'rgba(160,165,182,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
  const rib = canvasTex(32, 32, (g) => {
    g.fillStyle = '#1a1c22'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) {
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, 0, 1.3, 32);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 2, 0, 1.4, 32);
    }
  });
  const ribGray = canvasTex(32, 32, (g) => {
    g.fillStyle = '#797a80'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) {
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 0, 1.2, 32);
      g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(x + 2, 0, 1.2, 32);
    }
  });
  const jacket = canvasTex(64, 64, (g) => {
    g.fillStyle = '#24262d'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1200; i++) {
      const v = 22 + Math.floor(rnd() * 30);
      g.fillStyle = `rgba(${v},${v + 1},${v + 6},${0.22 + rnd() * 0.22})`;
      g.fillRect(rnd() * 64, rnd() * 64, 1.5, 1.1);
    }
  });
  const blob = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }, { repeat: false, srgb: false });
  return { heather, denim, rib, ribGray, jacket, blob };
}

function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz, 'YXZ');
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}
function addBeam(parent, p1, p2, width, depth, mat, geo = UNIT_BOX) {
  const a = new THREE.Vector3(p1[0], p1[1], p1[2]), b = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
  m.scale.set(width, len, depth);
  parent.add(m);
  return m;
}

// smooth lofted tube from elliptical rings [{y, rx, rz, cx, cz}] (bottom -> top)
function buildLoft(rings, segs, opts = {}) {
  const open = !!opts.open, gap = opts.gap || 0;
  const pos = [], uv = [], idx = [];
  // v2.8: hero / cast lofts are subdivided (LOFT_DETAIL ×1.5) and normals are smoothed with computeVertexNormals()
  segs = Math.max(3, Math.round(segs * (opts.detail !== undefined ? opts.detail : LOFT_DETAIL)));
  const nR = rings.length, row = segs + 1;
  for (let i = 0; i < nR; i++) {
    const r = rings[i];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const phi = open ? gap + (Math.PI * 2 - 2 * gap) * t : Math.PI + Math.PI * 2 * t;
      const x = (r.cx || 0) + r.rx * Math.sin(phi);
      const z = (r.cz || 0) + r.rz * Math.cos(phi);
      pos.push(x, r.y, z);
      uv.push(t * (opts.uvU || 1), (i / (nR - 1)) * (opts.uvV || 1));
    }
  }
  for (let i = 0; i < nR - 1; i++) for (let k = 0; k < segs; k++) {
    const a = i * row + k, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!open) {
    const n = g.attributes.normal;
    for (let i = 0; i < nR; i++) { const a = i * row, b = i * row + segs; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); }
  }
  return g;
}



// ============================================================ v2.6 — stylized faces (512² canvas) & clean heads
// Every character now wears a 512×512 procedural illustration face (no protruding 3D nose/eyes/lips/brows):
// soft skin gradients, crisp almond eyes with iris + catchlights, tapered brows, painted nose shadow,
// full lips, blush, optional beard / aviator sunglasses — unique per cast member.
const FACE_Y_MIN = -0.052, FACE_Y_MAX = 0.232, FACE_SIZE = 512;
function facePy(y) { return (1 - (y - FACE_Y_MIN) / (FACE_Y_MAX - FACE_Y_MIN)) * FACE_SIZE; }
function hexRgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgbHex(r, g, b) { const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return '#' + c(r) + c(g) + c(b); }
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
function rgba(hex, a) { const c = hexRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
function softEll(g, x, y, rx, ry, color, blur = 0, rot = 0) { g.save(); g.shadowColor = color; g.shadowBlur = blur; g.fillStyle = color; ell(g, x, y, rx, ry, rot); g.fill(); g.restore(); }
// smooth radial-gradient blob (no hard ellipse edge) — used for all skin/plane shading
function radialBlob(g, x, y, rx, ry, hex, a) { g.save(); g.translate(x, y); g.scale(1, ry / rx); const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx); rg.addColorStop(0, rgba(hex, a)); rg.addColorStop(0.5, rgba(hex, a * 0.42)); rg.addColorStop(1, rgba(hex, 0)); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore(); }

// ---- single eye (cx, cy on the 512 canvas; dir = +1 viewer-right eye, -1 viewer-left eye)
function paintEye(g, cx, cy, dir, spec) {
  const w = (spec.eyeW || 50) * 0.5, h = (spec.eyeH || 22) * 0.5;
  const tilt = spec.eyeTilt !== undefined ? spec.eyeTilt : 0.12;           // outer corner lift
  const cxO = cx + dir * w, cyO = cy - tilt * h;                          // outer corner
  const cxI = cx - dir * w * 0.90, cyI = cy + h * (spec.eyeInnerDrop !== undefined ? spec.eyeInnerDrop : 0.18); // inner corner
  const lashColor = spec.lashColor || spec.browColor || '#1a1210';
  // eye socket soft shadow behind the eye
  radialBlob(g, cx + dir * 2, cy - 5, w * 1.55, h * 2.0, spec.skinShadow, 0.20);
  // soft eyeshadow above the lid (stronger for the feminine presets)
  if (spec.shadowTone) radialBlob(g, cx + dir * w * 0.22, cy - h * 1.05, w * 1.25, h * 0.86, spec.shadowTone, spec.shadowAlpha || 0.28);
  g.save();
  // eye opening path
  g.beginPath();
  g.moveTo(cxI, cyI);
  g.bezierCurveTo(cx - dir * w * 0.40, cy - h * 1.10, cx + dir * w * 0.38, cy - h * 1.14, cxO, cyO);
  g.bezierCurveTo(cx + dir * w * 0.46, cy + h * 0.80, cx - dir * w * 0.34, cy + h * 0.95, cxI, cyI);
  g.closePath();
  g.save(); g.clip();
  // sclera with upper lid shadow
  const sg = g.createLinearGradient(0, cy - h, 0, cy + h);
  sg.addColorStop(0, '#b9aba4'); sg.addColorStop(0.30, '#f4eee8'); sg.addColorStop(0.70, '#fcf8f3'); sg.addColorStop(1, '#d8ccc3');
  g.fillStyle = sg; g.fillRect(cx - w - 6, cy - h - 6, w * 2 + 12, h * 2 + 12);
  // iris (slightly tucked under the upper lid → natural, not staring)
  const ir = h * (spec.irisScale || 1.10);
  const ix = cx + dir * w * 0.02, iy = cy - h * 0.02;
  const ig = g.createRadialGradient(ix, iy - ir * 0.22, ir * 0.10, ix, iy + ir * 0.05, ir);
  ig.addColorStop(0, spec.irisLight || '#a97b4a');
  ig.addColorStop(0.46, spec.iris || '#6d4726');
  ig.addColorStop(0.86, spec.irisDark || '#3a2412');
  ig.addColorStop(1, '#150d07');
  g.fillStyle = ig; ell(g, ix, iy, ir, ir); g.fill();
  g.strokeStyle = rgba(spec.irisDark || '#2a180c', 0.95); g.lineWidth = 2.0; ell(g, ix, iy, ir - 1.0, ir - 1.0); g.stroke();
  // radial iris fibres
  g.strokeStyle = rgba(spec.irisLight || '#d0a870', 0.35); g.lineWidth = 1.0;
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.beginPath(); g.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.45); g.lineTo(ix + Math.cos(a) * ir * 0.86, iy + Math.sin(a) * ir * 0.86); g.stroke(); }
  // pupil
  g.fillStyle = '#080605'; ell(g, ix, iy, ir * 0.44, ir * 0.44); g.fill();
  // lower bounce light inside the iris
  g.fillStyle = 'rgba(255,232,196,0.30)'; ell(g, ix, iy + ir * 0.50, ir * 0.58, ir * 0.28); g.fill();
  // catchlights (consistent key light from upper-left of the image)
  g.fillStyle = 'rgba(255,255,255,0.97)'; ell(g, ix - ir * 0.36, iy - ir * 0.40, ir * 0.32, ir * 0.28); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.78)'; ell(g, ix + ir * 0.36, iy + ir * 0.36, ir * 0.14, ir * 0.14); g.fill();
  // upper-lid cast shadow over the eyeball
  const us = g.createLinearGradient(0, cy - h * 1.05, 0, cy - h * 0.02);
  us.addColorStop(0, 'rgba(16,9,7,0.62)'); us.addColorStop(0.55, 'rgba(16,9,7,0.18)'); us.addColorStop(1, 'rgba(16,9,7,0)');
  g.fillStyle = us; g.fillRect(cx - w - 6, cy - h - 6, w * 2 + 12, h * 1.35);
  // warm tear-duct pink
  g.fillStyle = 'rgba(190,110,90,0.22)'; ell(g, cxI, cyI, w * 0.25, h * 0.42); g.fill();
  g.restore(); // clip
  // upper lash line (thick, tapered) + outer wing for feminine eyes
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = lashColor;
  g.lineWidth = (spec.lash || 1.0) * 4.4;
  g.beginPath(); g.moveTo(cxI, cyI);
  g.bezierCurveTo(cx - dir * w * 0.40, cy - h * 1.12, cx + dir * w * 0.38, cy - h * 1.18, cxO, cyO);
  g.stroke();
  if (spec.wing) { g.fillStyle = lashColor; g.beginPath(); g.moveTo(cxO - dir * 4, cyO - 2); g.quadraticCurveTo(cxO + dir * w * 0.20, cyO - h * 0.16, cxO + dir * w * 0.34, cyO - h * 0.52); g.quadraticCurveTo(cxO + dir * w * 0.12, cyO + h * 0.02, cxO - dir * 2, cyO + 2.4); g.closePath(); g.fill(); }
  // lower lash line (thin, outer half darker)
  g.strokeStyle = rgba(lashColor, 0.52); g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(cxO, cyO); g.bezierCurveTo(cx + dir * w * 0.46, cy + h * 0.84, cx - dir * w * 0.05, cy + h * 1.0, cxI + dir * 3, cyI + 1.5); g.stroke();
  // eyelid crease (double eyelid line)
  g.strokeStyle = rgba(spec.skinShadow, 0.72); g.lineWidth = 1.9;
  g.beginPath(); g.moveTo(cxI + dir * 5, cy - h * 1.36); g.quadraticCurveTo(cx + dir * w * 0.10, cy - h * 2.02, cxO + dir * 2, cyO - h * 0.70); g.stroke();
  // soft lower-lid puff highlight
  g.strokeStyle = rgba(spec.skinLight || '#ffffff', 0.34); g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(cx - dir * w * 0.52, cy + h * 1.32); g.quadraticCurveTo(cx, cy + h * 1.70, cx + dir * w * 0.50, cy + h * 1.22); g.stroke();
}

function paintBrow(g, cx, cy, dir, spec) {
  const w = (spec.eyeW || 44) * 0.5;
  const inner = cx - dir * w * 0.98, outer = cx + dir * w * 1.32;
  const arch = (spec.browArch !== undefined ? spec.browArch : 0.35) * 12;
  const lift = (spec.browLift !== undefined ? spec.browLift : 0) * 10;
  const thick = (spec.browThick || 1.0) * 8.2;
  const angle = (spec.browAngle !== undefined ? spec.browAngle : 0.10);          // inner low / outer high (+)
  const yIn = cy + angle * 14, yOut = cy - angle * 10 - lift;
  g.save();
  g.globalAlpha = 0.93;
  g.strokeStyle = spec.browColor; g.fillStyle = spec.browColor; g.lineCap = 'round';
  // tapered brow: polyline of round strokes with decreasing width
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = inner + (outer - inner) * t;
    const yb = yIn + (yOut - yIn) * t - arch * Math.sin(Math.PI * Math.min(1, t * 1.08)) * (1 - 0.25 * t);
    pts.push([x, yb]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const t = i / (pts.length - 1);
    const wd = thick * (0.50 + 0.68 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.12))) * (1 - 0.82 * Math.pow(t, 2.0));
    g.lineWidth = Math.max(1.6, wd);
    g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
  }
  // brush hair strokes for softness
  g.globalAlpha = 0.35;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - dir * 2, y + thick * 0.32); g.lineTo(x + dir * 3.2, y - thick * 0.22); g.stroke();
  }
  g.restore();
}

function paintNose(g, spec) {
  const cx = FACE_SIZE / 2;
  const top = facePy(0.128), tip = facePy(0.066), base = facePy(0.051);
  const feminine = spec.sex === 'f';
  const k = feminine ? 0.78 : 1.0;
  g.save();
  // bridge side shadow (light comes from viewer-left → shadow on the right flank of the bridge)
  let gr = g.createLinearGradient(cx + 1, 0, cx + 15 * k, 0);
  gr.addColorStop(0, rgba(spec.skinShadow, 0)); gr.addColorStop(0.5, rgba(spec.skinShadow, 0.26)); gr.addColorStop(1, rgba(spec.skinShadow, 0));
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(cx + 1, top + 8); g.quadraticCurveTo(cx + 13 * k, (top + tip) / 2, cx + 15 * k, tip + 2); g.lineTo(cx + 3, tip + 6); g.closePath(); g.fill();
  // left flank very soft shadow
  gr = g.createLinearGradient(cx - 11 * k, 0, cx - 1, 0);
  gr.addColorStop(0, rgba(spec.skinShadow, 0)); gr.addColorStop(0.85, rgba(spec.skinShadow, 0.16)); gr.addColorStop(1, rgba(spec.skinShadow, 0));
  g.fillStyle = gr; g.beginPath(); g.moveTo(cx - 1, top + 24); g.quadraticCurveTo(cx - 10 * k, (top + tip) / 2, cx - 11 * k, tip); g.lineTo(cx - 1, tip); g.closePath(); g.fill();
  g.restore();
  // bridge highlight (subtle, narrow)
  radialBlob(g, cx - 1, (top + tip) / 2 + 14, 11, (tip - top) * 0.52, spec.skinLight || '#ffffff', 0.12);
  // tip highlight + under-tip shadow
  radialBlob(g, cx - 2, tip - 3, 8 * k, 6 * k, spec.skinLight || '#ffffff', 0.16);
  radialBlob(g, cx + 1, tip + 11, 19 * k, 8 * k, spec.skinShadow, 0.42);
  // nostrils (soft strokes)
  g.save(); g.shadowColor = rgba(spec.skinShadow, 0.9); g.shadowBlur = 2.4; g.fillStyle = rgba(mixHex(spec.skinShadow, '#2a130c', 0.55), 0.86);
  ell(g, cx - 9.5 * k, base - 1.5, 3.3 * k, 1.7, 0.24); g.fill();
  ell(g, cx + 9.5 * k, base - 1.5, 3.3 * k, 1.7, -0.24); g.fill();
  g.restore();
  // alar wings (soft crescent shadows)
  g.strokeStyle = rgba(spec.skinShadow, 0.50); g.lineWidth = 1.8; g.lineCap = 'round';
  g.beginPath(); g.arc(cx - 13 * k, base - 4, 5 * k, Math.PI * 0.35, Math.PI * 1.25); g.stroke();
  g.beginPath(); g.arc(cx + 13 * k, base - 4, 5 * k, -Math.PI * 0.25, Math.PI * 0.65); g.stroke();
  // philtrum hint
  radialBlob(g, cx, base + 13, 6, 12, spec.skinShadow, 0.16);
}

function paintLips(g, spec) {
  const cx = FACE_SIZE / 2, my = facePy(0.023);
  const f = spec.sex === 'f';
  const mw = (spec.mouthW || (f ? 27 : 30));
  const up = (spec.lipUp || (f ? 9 : 6.2)), lo = (spec.lipLo || (f ? 12 : 8));
  const lipA = spec.lipUpper || mixHex(spec.skin, '#7d2f33', f ? 0.62 : 0.50);
  const lipB = spec.lipLower || mixHex(spec.skin, '#a04a48', f ? 0.74 : 0.58);
  const smile = spec.smile || 0;
  // soft shadow under the lower lip
  radialBlob(g, cx, my + lo + 5, mw * 0.72, 9, spec.skinShadow, 0.42);
  // upper lip (cupid's bow)
  g.fillStyle = lipA;
  g.beginPath();
  g.moveTo(cx - mw, my + smile * 1.0);
  g.bezierCurveTo(cx - mw * 0.62, my - up * 0.52, cx - 13, my - up * 1.02, cx - 5, my - up * 0.60);
  g.quadraticCurveTo(cx, my - up * 0.26, cx + 5, my - up * 0.60);
  g.bezierCurveTo(cx + 13, my - up * 1.02, cx + mw * 0.62, my - up * 0.52, cx + mw, my + smile * 1.0);
  g.quadraticCurveTo(cx, my + 2.4, cx - mw, my + smile * 1.0);
  g.closePath(); g.fill();
  // lower lip
  g.fillStyle = lipB;
  g.beginPath();
  g.moveTo(cx - mw * 0.95, my + 1.8);
  g.quadraticCurveTo(cx, my + 2.6, cx + mw * 0.95, my + 1.8);
  g.bezierCurveTo(cx + mw * 0.66, my + lo * 0.86, cx + mw * 0.28, my + lo * 1.10, cx, my + lo * 1.12);
  g.bezierCurveTo(cx - mw * 0.28, my + lo * 1.10, cx - mw * 0.66, my + lo * 0.86, cx - mw * 0.95, my + 1.8);
  g.closePath(); g.fill();
  // lower-lip gloss highlight
  radialBlob(g, cx - 2.5, my + lo * 0.56, mw * 0.46, lo * 0.44, '#fff0eb', 0.42);
  // upper lip subtle sheen
  radialBlob(g, cx - 9, my - up * 0.56, 10, up * 0.34, '#fff0eb', 0.20);
  // mouth line
  g.strokeStyle = spec.mouthLine || rgba(mixHex(spec.skinShadow, '#2a0e10', 0.7), 0.85);
  g.lineWidth = 2.3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - mw, my + smile); g.quadraticCurveTo(cx, my + 2.0 + smile * 0.6, cx + mw, my + smile); g.stroke();
  // corners (tiny dimple shadow)
  g.fillStyle = rgba(spec.skinShadow, 0.6);
  ell(g, cx - mw, my + smile, 2.4, 2.0); g.fill(); ell(g, cx + mw, my + smile, 2.4, 2.0); g.fill();
}

function paintBeard(g, spec) {
  const b = spec.beard; if (!b) return;
  const cx = FACE_SIZE / 2, col = b.color || '#241812';
  const eyeY = facePy(0.091), cheekY = facePy(0.056), chinY = facePy(-0.048), noseBase = facePy(0.052), mouthY = facePy(0.023);
  g.save();
  // mask that follows the jaw from sideburn to chin (clipped so the beard never leaks outside the face)
  g.beginPath();
  g.moveTo(cx - 102, eyeY + 14);
  g.quadraticCurveTo(cx - 98, cheekY + 18, cx - 64, chinY - 6);
  g.lineTo(cx + 64, chinY - 6);
  g.quadraticCurveTo(cx + 98, cheekY + 18, cx + 102, eyeY + 14);
  g.closePath();
  g.clip();
  // lower-face beard mass: softer on the cheeks, dense on jaw & chin
  let gr = g.createLinearGradient(0, eyeY + 14, 0, chinY);
  gr.addColorStop(0, rgba(col, 0.18)); gr.addColorStop(0.30, rgba(col, b.density || 0.55)); gr.addColorStop(0.68, rgba(col, (b.density || 0.55) + 0.24)); gr.addColorStop(1, rgba(col, 0.92));
  g.fillStyle = gr; g.fillRect(cx - 110, eyeY, 220, chinY - eyeY + 12);
  // fade the outer edges
  let hg = g.createLinearGradient(cx - 104, 0, cx - 56, 0);
  hg.addColorStop(0, rgba(col, 0.92)); hg.addColorStop(1, rgba(col, 0));
  g.fillStyle = hg; g.fillRect(cx - 110, eyeY, 56, chinY - eyeY + 14);
  hg = g.createLinearGradient(cx + 104, 0, cx + 56, 0);
  hg.addColorStop(0, rgba(col, 0.92)); hg.addColorStop(1, rgba(col, 0));
  g.fillStyle = hg; g.fillRect(cx + 54, eyeY, 56, chinY - eyeY + 14);
  // mustache (under the nose, above the upper lip)
  g.fillStyle = rgba(col, 0.95);
  g.beginPath();
  g.moveTo(cx, noseBase + 7);
  g.quadraticCurveTo(cx - 22, noseBase + 3, cx - 40, mouthY - 10);
  g.quadraticCurveTo(cx - 42, mouthY - 1.5, cx - 25, mouthY - 3.5);
  g.quadraticCurveTo(cx - 9, mouthY - 6, cx, mouthY - 6.4);
  g.quadraticCurveTo(cx + 9, mouthY - 6, cx + 25, mouthY - 3.5);
  g.quadraticCurveTo(cx + 42, mouthY - 1.5, cx + 40, mouthY - 10);
  g.quadraticCurveTo(cx + 22, noseBase + 3, cx, noseBase + 7);
  g.closePath(); g.fill();
  // hair-stroke texture (short beard bristles) + grey flecks; lips stay clean
  const rnd = (() => { let a = 1234567; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  for (let i = 0; i < 1300; i++) {
    const x = cx + (rnd() - 0.5) * 196, y = eyeY + 10 + rnd() * (chinY - eyeY - 6);
    if (y > mouthY - 10 && y < mouthY + 12 && Math.abs(x - cx) < 27) continue; // keep the lips clean
    const edge = Math.max(0, (Math.abs(x - cx) - 58) / 44);
    if (rnd() < edge * 0.85) continue;
    g.strokeStyle = rnd() < 0.13 ? rgba('#b7b1a8', 0.32) : rgba(rnd() < 0.5 ? '#0c0705' : (b.hi || '#6a4a34'), 0.28 + rnd() * 0.34);
    g.lineWidth = 1.0 + rnd() * 1.1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3.2, y + 3 + rnd() * 4.2); g.stroke();
  }
  g.restore();
}

// ---- aviator sunglasses painted on the face texture (no boxy 3D geometry)
function paintSunglasses(g, spec) {
  const s = spec.sunglasses; if (!s) return;
  const cx = FACE_SIZE / 2, eyeY = facePy(0.091) - 1;
  const frame = s.frame || '#1b1c20', lensTop = s.lensTop || '#2a3340', lensBot = s.lensBot || '#07090d';
  g.save();
  // soft shadow cast on the cheeks beneath the lenses
  radialBlob(g, cx - 45, eyeY + 26, 46, 16, '#140c0a', 0.30);
  radialBlob(g, cx + 45, eyeY + 26, 46, 16, '#140c0a', 0.30);
  const lensPath = (dir, grow = 0) => {
    const top = eyeY - 21 - grow, bot = eyeY + 27 + grow, inX = cx + dir * (13 - grow), outX = cx + dir * (85 + grow);
    g.beginPath();
    g.moveTo(inX + dir * 3, top + 3);
    g.quadraticCurveTo(cx + dir * 42, top - 4, outX - dir * 3, top + 1);
    g.quadraticCurveTo(outX + dir * 4, eyeY + 6, outX - dir * 10, bot - 9);
    g.quadraticCurveTo(cx + dir * 48, bot + 4, cx + dir * 23, bot - 7);
    g.quadraticCurveTo(inX + dir * 3, eyeY + 19, inX + dir * 3, top + 3);
    g.closePath();
  };
  for (const dir of [-1, 1]) {
    const lx = cx + dir * 45, top = eyeY - 21, bot = eyeY + 27;
    lensPath(dir);
    const lg = g.createLinearGradient(0, top, 0, bot);
    lg.addColorStop(0, lensTop); lg.addColorStop(0.45, s.lensMid || '#121822'); lg.addColorStop(1, lensBot);
    g.fillStyle = lg; g.fill();
    // reflection streaks
    g.save(); g.clip();
    g.fillStyle = 'rgba(150,200,255,0.22)';
    g.beginPath(); g.moveTo(lx - 26, top - 4); g.lineTo(lx - 8, top - 4); g.lineTo(lx - 30, bot + 4); g.lineTo(lx - 48, bot + 4); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.moveTo(lx + 4, top - 4); g.lineTo(lx + 14, top - 4); g.lineTo(lx - 8, bot + 4); g.lineTo(lx - 18, bot + 4); g.closePath(); g.fill();
    g.restore();
    // frame rim
    g.strokeStyle = frame; g.lineWidth = 4.4; g.lineJoin = 'round';
    lensPath(dir); g.stroke();
    // top bar highlight
    g.strokeStyle = 'rgba(190,195,205,0.5)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(cx + dir * 18, top + 1); g.quadraticCurveTo(cx + dir * 42, top - 4, cx + dir * 80, top + 1); g.stroke();
  }
  // bridge
  g.strokeStyle = frame; g.lineWidth = 4.6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - 13, eyeY - 16); g.quadraticCurveTo(cx, eyeY - 21, cx + 13, eyeY - 16); g.stroke();
  g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(cx - 13, eyeY - 9); g.quadraticCurveTo(cx, eyeY - 13, cx + 13, eyeY - 9); g.stroke();
  // short temple arms toward the sides of the head
  for (const dir of [-1, 1]) {
    g.strokeStyle = frame; g.lineWidth = 4.6;
    g.beginPath(); g.moveTo(cx + dir * 84, eyeY - 18); g.lineTo(cx + dir * 116, eyeY - 14); g.stroke();
  }
  g.restore();
}

// ---- the whole 512×512 face
function paintFaceCanvas(canvas, spec) {
  const S = FACE_SIZE, cx = S / 2, g = canvas.getContext('2d');
  const skin = spec.skin;
  const shadow = spec.skinShadow || mixHex(skin, '#5c3325', 0.5);
  const light = spec.skinLight || mixHex(skin, '#fff4e6', 0.55);
  const s2 = { ...spec, skinShadow: shadow, skinLight: light };
  const eyeY = facePy(0.091), browY = facePy(0.117), cheekY = facePy(0.056), noseBase = facePy(0.052), mouthY = facePy(0.023), jawY = facePy(-0.012), chinY = facePy(-0.05);
  // 1) base skin
  g.fillStyle = skin; g.fillRect(0, 0, S, S);
  // cylindrical side shading (u wraps 360°, the front face is the middle half)
  let gr = g.createLinearGradient(0, 0, S, 0);
  gr.addColorStop(0.00, rgba(shadow, 0.90)); gr.addColorStop(0.16, rgba(shadow, 0.32)); gr.addColorStop(0.30, rgba(shadow, 0.08));
  gr.addColorStop(0.42, rgba(light, 0.08)); gr.addColorStop(0.50, rgba(light, 0.13)); gr.addColorStop(0.58, rgba(light, 0.07));
  gr.addColorStop(0.70, rgba(shadow, 0.09)); gr.addColorStop(0.84, rgba(shadow, 0.34)); gr.addColorStop(1.00, rgba(shadow, 0.90));
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // vertical falloff: forehead → cheeks → jaw/under-chin shadow
  gr = g.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0.00, rgba(shadow, 0.36)); gr.addColorStop(0.16, rgba(shadow, 0.08)); gr.addColorStop(0.34, rgba(light, 0.05));
  gr.addColorStop(0.58, rgba(light, 0.0)); gr.addColorStop(0.80, rgba(shadow, 0.04)); gr.addColorStop(0.92, rgba(shadow, 0.28)); gr.addColorStop(1.00, rgba(shadow, 0.62));
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // 2) face planes — global smooth gradients only (localised blobs read as patches on a face map)
  radialBlob(g, cx, facePy(0.150), 118, 74, light, 0.08);
  radialBlob(g, cx - 96, browY + 16, 46, 86, shadow, 0.12);
  radialBlob(g, cx + 96, browY + 16, 46, 86, shadow, 0.13);
  // under-jaw / chin underside shadow
  gr = g.createLinearGradient(0, chinY - 14, 0, S);
  gr.addColorStop(0, rgba(shadow, 0.0)); gr.addColorStop(0.5, rgba(shadow, 0.34)); gr.addColorStop(1, rgba(shadow, 0.82));
  g.fillStyle = gr; g.fillRect(0, chinY - 14, S, S - chinY + 14);
  // 3) blush (soft, wide, low opacity)
  const bl = (spec.blush !== undefined ? spec.blush : (spec.sex === 'f' ? 0.24 : 0.12)) * 0.34;
  if (bl > 0.01) {
    radialBlob(g, cx - 60, cheekY + 4, 58, 38, '#e0665a', bl);
    radialBlob(g, cx + 60, cheekY + 4, 58, 38, '#e0665a', bl);
  }
  // 4) brows
  for (const dir of [-1, 1]) paintBrow(g, cx + dir * (spec.eyeDx || 46), browY, dir, s2);
  // 5) eyes (skipped when sunglasses cover them)
  if (!spec.sunglasses) { for (const dir of [-1, 1]) paintEye(g, cx + dir * (spec.eyeDx || 46), eyeY, dir, s2); }
  else { for (const dir of [-1, 1]) radialBlob(g, cx + dir * 46, eyeY, 60, 38, shadow, 0.42); }
  // 6) beard (under the nose & mouth paint)
  if (!spec.sunglasses) paintBeard(g, s2);
  // 7) nose
  paintNose(g, s2);
  // 8) lips
  paintLips(g, s2);
  // 9) chin cleft hint for men
  if (spec.chinCleft) radialBlob(g, cx, chinY - 12, 6, 14, shadow, 0.22);
  // 10) sunglasses on top
  paintSunglasses(g, s2);
  // 11) very subtle skin grain (keeps it from looking airbrushed-plastic)
  const rnd = (() => { let a = 998877; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * S, y = 80 + rnd() * 420;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.03)' : rgba(shadow, 0.045);
    g.fillRect(x, y, 1.4, 1.4);
  }
}

// face texture cache (keyed by spec.id) — the 100-citizen pool shares 16 outfit faces
const FACE_TEX_CACHE = new Map();
function getFaceTexture(spec) {
  const key = spec.id || JSON.stringify([spec.skin, spec.browColor, spec.beard && 1, spec.sunglasses && 1, spec.sex]);
  let entry = FACE_TEX_CACHE.get(key);
  if (!entry) {
    const c = document.createElement('canvas'); c.width = c.height = FACE_SIZE;
    paintFaceCanvas(c, spec);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true;
    entry = { tex: t, canvas: c }; FACE_TEX_CACHE.set(key, entry);
  }
  return entry;
}

// smooth Catmull-Rom interpolation of head profile keys [{y, rx, rz, cz}] (bottom → top)
function smoothHeadProfile(keys, steps = 1) {
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const out = [], n = keys.length;
  for (let i = 0; i < n - 1; i++) {
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
    const st = (i === 0 || i === n - 2) ? Math.max(1, Math.round(steps * 0.6)) : steps;
    for (let s = 0; s < st; s++) {
      const t = s / st;
      out.push({ y: k1.y + (k2.y - k1.y) * t, rx: Math.max(0.0025, cr(k0.rx, k1.rx, k2.rx, k3.rx, t)), rz: Math.max(0.0025, cr(k0.rz, k1.rz, k2.rz, k3.rz, t)), cz: cr(k0.cz || 0, k1.cz || 0, k2.cz || 0, k3.cz || 0, t) });
    }
  }
  const L = keys[n - 1]; out.push({ y: L.y, rx: Math.max(0.0025, L.rx), rz: Math.max(0.0025, L.rz), cz: L.cz || 0 });
  return out;
}
const MALE_HEAD_KEYS = [
  { y: -0.052, rx: 0.018, rz: 0.020, cz: 0.020 }, { y: -0.036, rx: 0.041, rz: 0.045, cz: 0.015 },
  { y: -0.012, rx: 0.056, rz: 0.064, cz: 0.009 }, { y: 0.018, rx: 0.067, rz: 0.077, cz: 0.005 },
  { y: 0.055, rx: 0.077, rz: 0.089, cz: 0.002 }, { y: 0.092, rx: 0.082, rz: 0.096, cz: 0.000 },
  { y: 0.130, rx: 0.081, rz: 0.095, cz: -0.002 }, { y: 0.168, rx: 0.071, rz: 0.085, cz: -0.004 },
  { y: 0.200, rx: 0.051, rz: 0.063, cz: -0.006 }, { y: 0.222, rx: 0.027, rz: 0.033, cz: -0.008 },
  { y: 0.232, rx: 0.004, rz: 0.005, cz: -0.008 },
];
const FEMALE_HEAD_KEYS = [
  { y: -0.050, rx: 0.015, rz: 0.018, cz: 0.022 }, { y: -0.034, rx: 0.035, rz: 0.040, cz: 0.016 },
  { y: -0.010, rx: 0.051, rz: 0.059, cz: 0.010 }, { y: 0.019, rx: 0.063, rz: 0.074, cz: 0.005 },
  { y: 0.055, rx: 0.071, rz: 0.085, cz: 0.002 }, { y: 0.092, rx: 0.075, rz: 0.091, cz: 0.000 },
  { y: 0.130, rx: 0.074, rz: 0.090, cz: -0.002 }, { y: 0.168, rx: 0.065, rz: 0.081, cz: -0.004 },
  { y: 0.200, rx: 0.047, rz: 0.059, cz: -0.006 }, { y: 0.221, rx: 0.024, rz: 0.030, cz: -0.008 },
  { y: 0.230, rx: 0.004, rz: 0.005, cz: -0.008 },
];

// lofted head geometry with v mapped linearly to the face texture rows (front centre at u = 0.5)
function buildHeadGeo(keys, segs = 36) {
  const rings = smoothHeadProfile(keys, 3);
  const nR = rings.length, row = segs + 1, pos = [], uv = [], idx = [];
  for (let i = 0; i < nR; i++) {
    const r = rings[i], v = (r.y - FACE_Y_MIN) / (FACE_Y_MAX - FACE_Y_MIN);
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, phi = Math.PI + Math.PI * 2 * t;
      pos.push((r.cx || 0) + r.rx * Math.sin(phi), r.y, (r.cz || 0) + r.rz * Math.cos(phi));
      uv.push(t, v);
    }
  }
  for (let i = 0; i < nR - 1; i++) for (let k = 0; k < segs; k++) {
    const a = i * row + k, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // weld seam normals at the back of the head
  const n = g.attributes.normal;
  for (let i = 0; i < nR; i++) {
    const a = i * row, b = i * row + segs;
    const nx = (n.getX(a) + n.getX(b)) * 0.5, ny = (n.getY(a) + n.getY(b)) * 0.5, nz = (n.getZ(a) + n.getZ(b)) * 0.5;
    const l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(a, nx / l, ny / l, nz / l); n.setXYZ(b, nx / l, ny / l, nz / l);
  }
  return g;
}

// build a clean head group: textured face mesh + small ears (head-local: eyes y≈0.091, chin y≈-0.05, crown y≈0.232)
function buildHead(spec, opts = {}) {
  const group = new THREE.Group();
  const { tex, canvas } = getFaceTexture(spec);
  const skinMat = new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness !== undefined ? opts.roughness : 0.60, metalness: 0.0, envMapIntensity: 0.38 });
  const headMesh = new THREE.Mesh(buildHeadGeo(spec.sex === 'f' ? FEMALE_HEAD_KEYS : MALE_HEAD_KEYS, opts.segs || 40), skinMat);
  group.add(headMesh);
  // ears: small, tucked against the skull (plain skin tone)
  const earMat = new THREE.MeshStandardMaterial({ color: spec.skinShadow ? mixHex(spec.skin, spec.skinShadow, 0.16) : mixHex(spec.skin, '#5c3325', 0.10), roughness: 0.66, metalness: 0.0, envMapIntensity: 0.3 });
  const earX = spec.sex === 'f' ? 0.076 : 0.083;
  for (const sx of [1, -1]) {
    add(group, UNIT_SPHERE_LO, earMat, sx * earX, 0.088, -0.012, 0.04, 0, sx * -0.12, 0.012, 0.026, 0.019);
  }
  return { group, mesh: headMesh, skinMat, earMat, tex, canvas, spec };
}

// ---- neck with optional tattooed texture (tattoo on the wearer's right side of the neck)
function makeNeckMaterial(spec, opts = {}) {
  if (!opts.tattoo) return new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.35 });
  const key = 'neck-' + spec.id + (opts.tattoo || '');
  let t = FACE_TEX_CACHE.get(key);
  if (!t || !t.neck) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = spec.skin; g.fillRect(0, 0, 128, 64);
    // subtle vertical shading
    const sh = g.createLinearGradient(0, 0, 128, 0);
    sh.addColorStop(0, rgba(spec.skinShadow || '#5c3325', 0.5)); sh.addColorStop(0.3, 'rgba(0,0,0,0)'); sh.addColorStop(0.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, rgba(spec.skinShadow || '#5c3325', 0.5));
    g.fillStyle = sh; g.fillRect(0, 0, 128, 64);
    // tattoo ink on the wearer's right side (texture u ≈ 0.72–0.95 → canvas x 92–122)
    const ink = opts.tattoo === 'rose' ? '#3a3d47' : '#2c3038';
    g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
    if (opts.tattoo === 'rose') {
      // small script / star motif climbing the side of the neck
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(100, 12); g.quadraticCurveTo(112, 18, 104, 28); g.quadraticCurveTo(96, 36, 110, 42); g.stroke();
      g.beginPath(); g.moveTo(106, 18); g.lineTo(116, 24); g.moveTo(98, 32); g.lineTo(108, 36); g.stroke();
      for (const [tx, ty, tr] of [[108, 46, 3.2], [116, 52, 2.2], [101, 50, 2.0]]) { g.beginPath(); g.arc(tx, ty, tr, 0, Math.PI * 2); g.fill(); }
    } else {
      // tribal band / script climbing from the collar up the side of the neck
      g.lineWidth = 2.6;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(98, 10 + k * 9); g.bezierCurveTo(106, 6 + k * 9, 112, 14 + k * 9, 120, 9 + k * 9); g.stroke(); }
      g.lineWidth = 3.4; g.beginPath(); g.moveTo(96, 8); g.quadraticCurveTo(110, 30, 118, 56); g.stroke();
      g.beginPath(); g.moveTo(104, 6); g.quadraticCurveTo(114, 26, 110, 50); g.stroke();
      g.beginPath(); g.arc(112, 44, 4, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
    t = { neck: tex }; FACE_TEX_CACHE.set(key, t);
  }
  return new THREE.MeshStandardMaterial({ map: t.neck, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.35 });
}

// ---- v2.6 cast face specs (matching the VANTA poster: unique brows / eyes / skin / beard / aviators)
export const HERO_MALE_FACE = {
  id: 'hero-m', sex: 'm', skin: '#deb08c', skinShadow: '#a36f52', skinLight: '#ffe0c2', blush: 0.10,
  browColor: '#3a2418', browThick: 1.12, browArch: 0.22, browAngle: 0.10, browLift: -0.1,
  eyeColor: '#5b4630', iris: '#7a6544', irisLight: '#b89a6a', irisDark: '#3a2c1a', eyeW: 52, eyeH: 23, eyeTilt: 0.08, lash: 0.85, wing: false,
  smile: 0.0, lipUp: 6.2, lipLo: 8.4, mouthW: 30, lipUpper: '#b0786c', lipLower: '#bd887c', chinCleft: true,
};
export const HERO_FEMALE_FACE = {
  id: 'hero-f', sex: 'f', skin: '#e6b596', skinShadow: '#a9745a', skinLight: '#ffe6cf', blush: 0.30,
  browColor: '#2a1a12', browThick: 0.66, browArch: 0.88, browAngle: 0.16, browLift: 0.18,
  iris: '#6a4a2a', irisLight: '#b78b54', irisDark: '#2f1f10', eyeW: 52, eyeH: 24.5, eyeTilt: 0.20, lash: 1.42, wing: true, shadowTone: '#7a4a3a', shadowAlpha: 0.24,
  smile: -0.2, lipUp: 9.0, lipLo: 12.4, mouthW: 27.5, lipUpper: '#a4565a', lipLower: '#bf6f6e',
};
export const CAST_FACES = {
  danny: {
    id: 'cast-danny', sex: 'm', skin: '#dba883', skinShadow: '#9c6a4b', skinLight: '#ffd9b4', blush: 0.14,
    browColor: '#3f2a1c', browThick: 1.18, browArch: 0.36, browAngle: 0.04, browLift: 0.2,
    iris: '#6f5a36', irisLight: '#b3985f', irisDark: '#33270f', eyeW: 51, eyeH: 22.5, eyeDx: 47, eyeTilt: 0.10, lash: 0.85,
    smile: 0.6, lipUp: 6.0, lipLo: 8.2, mouthW: 30, lipUpper: '#b27b6d', lipLower: '#c08c7c', chinCleft: true,
  },
  sophia: {
    id: 'cast-sophia', sex: 'f', skin: '#d6a17c', skinShadow: '#96603f', skinLight: '#f7cda6', blush: 0.28,
    browColor: '#2b1a12', browThick: 0.70, browArch: 0.92, browAngle: 0.22, browLift: 0.22,
    iris: '#5d3d1f', irisLight: '#a87b46', irisDark: '#2a1a0c', eyeW: 53, eyeH: 25, eyeDx: 47, eyeTilt: 0.24, lash: 1.50, wing: true, shadowTone: '#7a4a3a', shadowAlpha: 0.24,
    smile: -0.1, lipUp: 9.6, lipLo: 12.8, mouthW: 28, lipUpper: '#9d4a4a', lipLower: '#bd6a64',
  },
  bradley: {
    id: 'cast-bradley', sex: 'm', skin: '#d9a680', skinShadow: '#986547', skinLight: '#fbddb8', blush: 0.12,
    browColor: '#3b291b', browThick: 1.25, browArch: 0.14, browAngle: 0.18, browLift: -0.25,
    iris: '#5c4a32', irisLight: '#957c54', irisDark: '#2c2113', eyeW: 50, eyeH: 21.5, eyeDx: 47, eyeTilt: 0.06, lash: 0.88,
    smile: -0.4, lipUp: 5.8, lipLo: 7.6, mouthW: 30.5, lipUpper: '#a2716a', lipLower: '#af7e74', chinCleft: true,
  },
  victor: {
    id: 'cast-victor', sex: 'm', skin: '#d3a07a', skinShadow: '#8f5e40', skinLight: '#f4d3ad', blush: 0.08,
    browColor: '#231a15', browThick: 1.35, browArch: 0.10, browAngle: 0.20, browLift: -0.3,
    iris: '#4a3a28', irisLight: '#8a7050', irisDark: '#261c12', eyeW: 49, eyeH: 21, eyeDx: 47, eyeTilt: 0.05, lash: 0.95,
    smile: -0.5, lipUp: 5.8, lipLo: 7.6, mouthW: 29.5, lipUpper: '#9c6f66', lipLower: '#aa7c70',
    beard: { color: '#221813', hi: '#5a4334', density: 0.46 },
    sunglasses: { frame: '#16171c', lensTop: '#3a4656', lensMid: '#131922', lensBot: '#06080c' },
  },
  emma: {
    id: 'cast-emma', sex: 'f', skin: '#f2c9a8', skinShadow: '#bd8a68', skinLight: '#fff0dc', blush: 0.30,
    browColor: '#8a6a45', browThick: 0.64, browArch: 0.86, browAngle: 0.14, browLift: 0.24,
    iris: '#4c86b8', irisLight: '#9fd0f0', irisDark: '#214b70', eyeW: 53, eyeH: 25, eyeDx: 47, eyeTilt: 0.22, lash: 1.46, wing: true, shadowTone: '#7a4a3a', shadowAlpha: 0.24,
    smile: 0.3, lipUp: 9.2, lipLo: 12.6, mouthW: 27.5, lipUpper: '#bd7476', lipLower: '#d28884',
  },
  ryan: {
    id: 'cast-ryan', sex: 'm', skin: '#d2a07c', skinShadow: '#8e5f42', skinLight: '#f5d5b2', blush: 0.08,
    browColor: '#231b15', browThick: 1.28, browArch: 0.12, browAngle: 0.16, browLift: -0.22,
    iris: '#4a3a2a', irisLight: '#8d7552', irisDark: '#271d12', eyeW: 50, eyeH: 21.5, eyeDx: 47, eyeTilt: 0.06, lash: 0.92,
    smile: -0.3, lipUp: 6.0, lipLo: 7.8, mouthW: 30, lipUpper: '#a0716a', lipLower: '#ad7e74', chinCleft: true,
    sunglasses: { frame: '#17191f', lensTop: '#333f4e', lensMid: '#0f141c', lensBot: '#05070a' },
  },
  lucas: {
    id: 'cast-lucas', sex: 'm', skin: '#dfad8a', skinShadow: '#9e6c4f', skinLight: '#ffdcbb', blush: 0.16,
    browColor: '#4c3323', browThick: 1.05, browArch: 0.46, browAngle: 0.02, browLift: 0.15,
    iris: '#6a4d2e', irisLight: '#a8834f', irisDark: '#33220f', eyeW: 51, eyeH: 23, eyeDx: 47, eyeTilt: 0.12, lash: 0.82,
    smile: 0.8, lipUp: 6.2, lipLo: 8.2, mouthW: 29.5, lipUpper: '#b37c6e', lipLower: '#c08d7e',
  },
};

// ============================================================ Player character
export function createPlayerCharacter() {
  LOFT_DETAIL = 1.5;
  const T = makeFabricTextures();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    jacket: std({ color: 0xffffff, map: T.jacket, roughness: 0.52, metalness: 0.12, envMapIntensity: 0.85, side: THREE.DoubleSide }),
    jacketSolid: std({ color: 0x262830, roughness: 0.54, metalness: 0.12, envMapIntensity: 0.8 }),
    jacketTrim: std({ map: T.rib, color: 0xffffff, roughness: 0.82, metalness: 0.03, side: THREE.DoubleSide }),
    pocket: std({ color: 0x2c2e37, roughness: 0.55, metalness: 0.1 }),
    zipper: std({ color: 0xc9ced9, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.25 }),
    silver: std({ color: 0xd2d7e2, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.3 }),
    seamDark: std({ color: 0x111217, roughness: 0.7, metalness: 0.05 }),
    hoodie: std({ map: T.heather, color: 0xffffff, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.35, side: THREE.DoubleSide }),
    hoodieRib: std({ map: T.ribGray, color: 0xffffff, roughness: 0.92, metalness: 0.0 }),
    cord: std({ color: 0xd0cec9, roughness: 0.85 }),
    tee: std({ color: 0xece9e3, roughness: 0.92, metalness: 0.0 }),
    denim: std({ map: T.denim, color: 0xffffff, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.4 }),
    denimDark: std({ color: 0x1e2027, roughness: 0.92, metalness: 0.01 }),
    denimSeam: std({ color: 0x131418, roughness: 0.92 }),
    stitch: std({ color: 0x4d4f5b, roughness: 0.9 }),
    shoe: std({ color: 0xf0ece3, roughness: 0.66, metalness: 0.02 }),
    shoeAccent: std({ color: 0x797b84, roughness: 0.62, metalness: 0.04 }),
    sole: std({ color: 0xdcd7cd, roughness: 0.72 }),
    soleDark: std({ color: 0x85858d, roughness: 0.8 }),
    lace: std({ color: 0xfbf9f4, roughness: 0.88 }),
    skin: std({ color: 0xdeb08c, roughness: 0.64, metalness: 0.0, envMapIntensity: 0.4 }),
    skinShade: std({ color: 0xc79371, roughness: 0.7 }),
    watch: std({ color: 0x17181d, roughness: 0.35, metalness: 0.7, envMapIntensity: 1.0 }),
    watchFace: std({ color: 0x0c0e14, roughness: 0.15, metalness: 0.6 }),
    watchMark: new THREE.MeshBasicMaterial({ color: 0xe2e8f4, toneMapped: false }),
    hair: [
      std({ color: 0x432b1e, roughness: 0.52, metalness: 0.05, envMapIntensity: 0.5 }),
      std({ color: 0x553725, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.55 }),
      std({ color: 0x68452c, roughness: 0.48, metalness: 0.06, envMapIntensity: 0.6 }),
      std({ color: 0x7d5535, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.65 }),
    ],
  };

  const root = new THREE.Group(); root.name = 'playerCharacter';
  const model = new THREE.Group(); root.add(model);
  model.scale.setScalar(0.97); // final height ≈ 1.86 m (tall, slim)

  const blob = addContactShadow(model, 1.24, 1.02, 0.02, 0.72);

  // ---------------- Legs (pivot at hips y=1.005)
  const hipX = 0.090, hipY = 1.005, upperLen = 0.465, lowerLen = 0.425;
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    // upper leg: straight-cut washed black denim (smooth cylinder, no pinched capsule ends)
    add(hip, new THREE.CylinderGeometry(0.082, 0.071, upperLen, Math.round(20 * LOFT_DETAIL), 1, false), mats.denim, 0, -upperLen / 2, 0);
    const knee = new THREE.Group(); knee.position.set(0, -upperLen, 0); hip.add(knee);
    // knee joint ball (matches cylinder radii -> zero gap, smooth bend)
    add(knee, UNIT_SPHERE, mats.denim, 0, 0, 0, 0, 0, 0, 0.072, 0.074, 0.072);
    // lower leg
    add(knee, new THREE.CylinderGeometry(0.071, 0.062, lowerLen, Math.round(20 * LOFT_DETAIL), 1, false), mats.denim, 0, -lowerLen / 2, 0);
    // straight-leg hem resting on the sneaker
    add(knee, new THREE.CylinderGeometry(0.063, 0.072, 0.060, 20), mats.denimDark, 0, -0.409, 0);

    // ---- off-white low-top sneaker (sole bottom at y = 0)
    const foot = new THREE.Group(); foot.position.set(0, -lowerLen, 0); knee.add(foot); // world y ≈ 0.115
    add(foot, UNIT_BOX, mats.sole, 0, -0.099, 0.055, 0, 0, 0, 0.108, 0.030, 0.298);
    add(foot, UNIT_BOX, mats.soleDark, 0, -0.111, 0.055, 0, 0, 0, 0.111, 0.008, 0.302);
    add(foot, UNIT_BOX, mats.shoe, 0, -0.058, 0.036, 0, 0, 0, 0.104, 0.064, 0.236);
    add(foot, UNIT_SPHERE, mats.shoe, 0, -0.058, 0.154, 0, 0, 0, 0.050, 0.032, 0.060); // toe cap
    add(foot, UNIT_BOX, mats.shoe, 0, -0.056, -0.065, 0, 0, 0, 0.101, 0.068, 0.060); // heel counter
    add(foot, new THREE.CylinderGeometry(0.047, 0.052, 0.048, 12), mats.shoe, 0, -0.024, -0.032, 0.12, 0, 0); // padded collar
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.012, -0.094, 0.15, 0, 0, 0.038, 0.024, 0.010); // heel tab
    // side curve accents (dark grey swoosh-like curve)
    for (const sx of [1, -1]) {
      const sw = add(foot, new THREE.TorusGeometry(0.042, 0.0080, 6, 12, Math.PI * 1.02), mats.shoeAccent, sx * 0.0535, -0.055, 0.028, 0, Math.PI / 2, sx * -0.6);
      sw.scale.set(1, 0.72, 1);
    }
    // tongue + laces + toe stitching
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.014, -0.002, 0, 0, 0, 0.058, 0.014, 0.072);
    for (let k = 0; k < 4; k++) add(foot, UNIT_BOX, mats.lace, 0, -0.006, -0.012 + k * 0.025, 0.24, 0, 0, 0.066, 0.007, 0.012);
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.060, 0.196, 0, 0, 0, 0.044, 0.004, 0.010);
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.1135, 0.055, 0, 0, 0, 0.112, 0.003, 0.304);

    legs[key] = { hip, knee, foot };
  }

  // ---------------- Pelvis / washed black jeans
  const pelvisRings = [
    { y: 0.955, rx: 0.142, rz: 0.090 }, { y: 0.990, rx: 0.160, rz: 0.103 },
    { y: 1.030, rx: 0.166, rz: 0.106 }, { y: 1.070, rx: 0.157, rz: 0.101 }, { y: 1.105, rx: 0.148, rz: 0.096 },
  ];
  add(model, buildLoft(pelvisRings, 20, { uvU: 2, uvV: 1 }), mats.denim, 0, 0, 0);
  // waistband
  add(model, new THREE.CylinderGeometry(0.152, 0.161, 0.045, 20, 1, true), mats.denimDark, 0, 1.082, 0, 0, 0, 0, 1.0, 1, 0.655);
  // belt loops
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.denimDark, sx * 0.095, 1.076, 0.098, 0, sx * 0.25, 0, 0.014, 0.055, 0.010);
    add(model, UNIT_BOX, mats.denimDark, sx * 0.095, 1.076, -0.098, 0, sx * -0.25, 0, 0.014, 0.055, 0.010);
    add(model, UNIT_BOX, mats.denimDark, sx * 0.150, 1.074, 0, 0, 0, 0, 0.010, 0.055, 0.014);
  }
  // fly seam + button
  add(model, UNIT_BOX, mats.denimSeam, 0, 1.005, 0.108, 0.10, 0, 0, 0.010, 0.115, 0.010);
  add(model, new THREE.CylinderGeometry(0.0105, 0.0105, 0.007, 12), mats.silver, 0, 1.066, 0.106, Math.PI / 2 - 0.14, 0, 0);
  // jeans pockets (flat, flush with the denim)
  for (const sx of [1, -1]) {
    // subtle front pocket panel on the hip curve
    add(model, UNIT_BOX, mats.denimDark, sx * 0.118, 1.002, 0.082, 0.10, sx * 0.62, sx * 0.42, 0.070, 0.086, 0.005);
    // back pockets
    add(model, UNIT_BOX, mats.denimDark, sx * 0.080, 1.000, -0.100, 0.08, sx * -0.22, 0, 0.092, 0.092, 0.008);
    add(model, UNIT_BOX, mats.stitch, sx * 0.080, 1.042, -0.103, 0.08, sx * -0.22, 0, 0.092, 0.004, 0.004);
    add(model, UNIT_BOX, mats.stitch, sx * 0.080, 0.958, -0.103, 0.08, sx * -0.22, 0, 0.092, 0.004, 0.004);
  }
  // ---------------- Body group (pivot at waist y = 1.07)
  const BODY_Y = 1.07;
  const body = new THREE.Group(); body.position.set(0, BODY_Y, 0); model.add(body);
  const ly = (worldY) => worldY - BODY_Y;

  // White tee peeking below the hoodie
  const teeRings = [
    { y: ly(0.995), rx: 0.146, rz: 0.096 }, { y: ly(1.035), rx: 0.150, rz: 0.098 }, { y: ly(1.065), rx: 0.149, rz: 0.098 },
  ];
  add(body, buildLoft(teeRings, 20, { uvU: 1, uvV: 1 }), mats.tee, 0, 0, 0);

  // Heather grey hoodie torso (smooth tailored loft)
  const hoodieRings = [
    { y: ly(1.025), rx: 0.148, rz: 0.097 },
    { y: ly(1.095), rx: 0.155, rz: 0.101 },
    { y: ly(1.20), rx: 0.165, rz: 0.107 },
    { y: ly(1.33), rx: 0.177, rz: 0.113 },
    { y: ly(1.45), rx: 0.184, rz: 0.116 },
    { y: ly(1.535), rx: 0.176, rz: 0.110 },
    { y: ly(1.585), rx: 0.138, rz: 0.092 },
    { y: ly(1.615), rx: 0.092, rz: 0.074 },
  ];
  add(body, buildLoft(hoodieRings, 24, { uvU: 2, uvV: 2.6 }), mats.hoodie, 0, 0, 0);
  // hoodie ribbed waistband (visible at hem / front opening)
  const hrRings = [
    { y: ly(1.022), rx: 0.151, rz: 0.099 }, { y: ly(1.065), rx: 0.155, rz: 0.101 }, { y: ly(1.085), rx: 0.151, rz: 0.098 },
  ];
  add(body, buildLoft(hrRings, 24, { uvU: 4, uvV: 1 }), mats.hoodieRib, 0, 0, 0);

  // White tee crew collar
  add(body, new THREE.TorusGeometry(0.055, 0.010, 8, 20), mats.tee, 0, ly(1.604), 0.014, Math.PI / 2 - 0.08, 0, 0);
  // neck, slim & slightly overlapped into jaw/hoodie
  add(body, new THREE.CylinderGeometry(0.046, 0.052, 0.145, 16), mats.skin, 0, ly(1.622), 0.006);

  // ---- MA-1 bomber shell (open front, partial loft)
  const GAP = 0.345;
  const shellRings = [
    { y: ly(1.105), rx: 0.187, rz: 0.121 },
    { y: ly(1.165), rx: 0.193, rz: 0.125 },
    { y: ly(1.28), rx: 0.203, rz: 0.131 },
    { y: ly(1.40), rx: 0.214, rz: 0.136 },
    { y: ly(1.475), rx: 0.218, rz: 0.136 },
    { y: ly(1.525), rx: 0.211, rz: 0.128 },
    { y: ly(1.565), rx: 0.172, rz: 0.108 },
    { y: ly(1.598), rx: 0.096, rz: 0.082 },
  ];
  add(body, buildLoft(shellRings, 34, { open: true, gap: GAP, uvU: 3.2, uvV: 2.2 }), mats.jacket, 0, 0, 0);
  // ribbed bomber hem (partial, matching open zip)
  const hemRings = [
    { y: ly(1.055), rx: 0.181, rz: 0.118 }, { y: ly(1.085), rx: 0.186, rz: 0.121 }, { y: ly(1.112), rx: 0.185, rz: 0.120 },
  ];
  add(body, buildLoft(hemRings, 30, { open: true, gap: 0.375, uvU: 5, uvV: 1 }), mats.jacketTrim, 0, 0, 0);

  // helper: point on the jacket shell surface at world y and angle phi
  function shellPoint(worldY, phi) {
    const w = worldY - BODY_Y;
    let a = shellRings[0], b = shellRings[shellRings.length - 1];
    for (let i = 0; i < shellRings.length - 1; i++) {
      if (w >= shellRings[i].y && w <= shellRings[i + 1].y) { a = shellRings[i]; b = shellRings[i + 1]; break; }
    }
    const t = b.y === a.y ? 0 : Math.max(0, Math.min(1, (w - a.y) / (b.y - a.y)));
    const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
    return [rx * Math.sin(phi), w, rz * Math.cos(phi)];
  }
  // Silver zipper tracks following the open front edges + pulls
  for (const sideSign of [1, -1]) {
    const phi = sideSign === 1 ? GAP : Math.PI * 2 - GAP;
    const ys = [1.112, 1.20, 1.30, 1.40, 1.49, 1.56, 1.588];
    for (let i = 0; i < ys.length - 1; i++) {
      const p1 = shellPoint(ys[i], phi), p2 = shellPoint(ys[i + 1], phi);
      // dark seam behind + bright metallic zip track
      addBeam(body, [p1[0] * 0.995, p1[1], p1[2] - 0.004], [p2[0] * 0.995, p2[1], p2[2] - 0.004], 0.016, 0.009, mats.seamDark);
      addBeam(body, [p1[0], p1[1], p1[2] + 0.004], [p2[0], p2[1], p2[2] + 0.004], 0.0085, 0.012, mats.zipper);
    }
    const pe = shellPoint(1.115, phi);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.003, pe[1] - 0.012, pe[2] + 0.014, 0, 0, sideSign * 0.1, 0.016, 0.040, 0.012);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.003, pe[1] - 0.040, pe[2] + 0.016, 0.25, 0, 0, 0.012, 0.016, 0.010);
  }
  // Diagonal slash pockets on the front panels
  for (const sx of [1, -1]) {
    const pA = shellPoint(1.265, sx * 0.72), pB = shellPoint(1.155, sx * 0.98);
    addBeam(body, [pA[0], pA[1], pA[2] + 0.004], [pB[0], pB[1], pB[2] + 0.004], 0.014, 0.010, mats.seamDark);
    const sA = shellPoint(1.252, sx * 0.74);
    add(body, UNIT_BOX, mats.silver, sA[0], sA[1], sA[2] + 0.010, 0, sx * 0.5, sx * 0.5, 0.006, 0.016, 0.006);
  }
  // shoulder caps: none — the tailored shell + sleeve heads already form a smooth bomber shoulder line

  // ---- Hood resting behind the neck (heather grey) + inner hoodie collar
  add(body, UNIT_SPHERE, mats.hoodie, 0, ly(1.592), -0.104, -0.22, 0, 0, 0.132, 0.078, 0.070);
  add(body, UNIT_SPHERE, std({ color: 0x5c5d63, roughness: 0.95 }), 0, ly(1.608), -0.070, 0, 0, 0, 0.088, 0.030, 0.042);
  // open hood ring around the back & sides of the neck
  const hoodRings = [
    { y: ly(1.560), rx: 0.118, rz: 0.106 },
    { y: ly(1.605), rx: 0.108, rz: 0.098 },
    { y: ly(1.648), rx: 0.091, rz: 0.086 },
  ];
  add(body, buildLoft(hoodRings, 22, { open: true, gap: 0.92, uvU: 2, uvV: 1 }), mats.hoodie, 0, 0, 0);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.hoodie, sx * 0.085, ly(1.590), -0.025, 0.12, 0, sx * -0.35, 0.032, 0.048, 0.042);
  // hoodie drawstrings with silver aglets
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.037, ly(1.555), 0.114], [sx * 0.043, ly(1.325), 0.122], 0.008, 0.008, mats.cord, new THREE.CylinderGeometry(0.0042, 0.0042, 1, 8));
    add(body, new THREE.CylinderGeometry(0.006, 0.006, 0.022, 8), mats.silver, sx * 0.043, ly(1.318), 0.122);
    add(body, new THREE.TorusGeometry(0.011, 0.0036, 6, 10), mats.cord, sx * 0.036, ly(1.566), 0.108, 0.3, 0, 0);
  }

  // ---------------- Arms (smooth tailored sleeves with joint balls -> zero gaps)
  const arms = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.178, ly(1.489), 0); body.add(shoulder);
    // upper sleeve — smooth tapered sleeve head tucked under the jacket shoulder slope (no shoulder ball)
    add(shoulder, new THREE.CylinderGeometry(0.057, 0.052, 0.34, Math.round(20 * LOFT_DETAIL)), mats.jacketSolid, 0, -0.160, 0);
    add(shoulder, UNIT_SPHERE, mats.jacketSolid, -side * 0.004, 0.002, 0, 0, 0, 0, 0.057, 0.030, 0.061);
    // Left upper-arm utility zip pocket (outer side +X)
    if (side === 1) {
      add(shoulder, UNIT_BOX, mats.pocket, 0.056, -0.118, 0.006, 0, 0.10, 0, 0.018, 0.104, 0.074);
      add(shoulder, UNIT_BOX, mats.jacketSolid, 0.058, -0.170, 0.006, 0, 0.10, 0, 0.016, 0.012, 0.074);
      add(shoulder, UNIT_BOX, mats.zipper, 0.0665, -0.118, 0.013, 0, 0.10, 0, 0.006, 0.092, 0.009);
      add(shoulder, UNIT_BOX, mats.silver, 0.0675, -0.160, 0.014, 0, 0.10, 0, 0.010, 0.020, 0.009);
    }
    // elbow joint
    const elbow = new THREE.Group(); elbow.position.set(0, -0.34, 0); shoulder.add(elbow);
    add(elbow, UNIT_SPHERE, mats.jacketSolid, 0, 0, 0, 0, 0, 0, 0.0555, 0.058, 0.0555);
    // forearm sleeve
    add(elbow, new THREE.CylinderGeometry(0.055, 0.049, 0.30, Math.round(18 * LOFT_DETAIL)), mats.jacketSolid, 0, -0.15, 0);
    // ribbed cuff
    add(elbow, new THREE.CylinderGeometry(0.050, 0.055, 0.055, 16), mats.jacketTrim, 0, -0.305, 0);
    // wristwatch (left wrist, just below cuff)
    if (side === 1) {
      const wg = new THREE.Group(); wg.position.set(0.008, -0.347, 0.0); elbow.add(wg);
      add(wg, new THREE.CylinderGeometry(0.049, 0.050, 0.026, 18, 1, true), mats.watch, 0, 0, 0);
      add(wg, new THREE.CylinderGeometry(0.028, 0.028, 0.011, 20), mats.watch, 0.0445, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.032, 0.032, 0.007, 20), mats.silver, 0.050, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.0255, 0.0255, 0.008, 20), mats.watchFace, 0.0522, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, UNIT_BOX, mats.watchMark, 0.0568, 0.007, 0.004, 0, 0, 0.5, 0.0025, 0.018, 0.0032);
      add(wg, UNIT_BOX, mats.watchMark, 0.0568, 0.010, 0.010, 0.95, 0, 0, 0.0025, 0.012, 0.0032);
      for (let h = 0; h < 4; h++) {
        const a = h * Math.PI / 2;
        add(wg, UNIT_BOX, mats.watchMark, 0.0562, Math.sin(a) * 0.020, 0.004 + Math.cos(a) * 0.020, 0, 0, 0, 0.0025, 0.005, 0.005);
      }
      add(wg, UNIT_BOX, mats.watch, 0.0535, 0.032, 0.004, 0, 0, 0, 0.012, 0.014, 0.010);
      add(wg, UNIT_BOX, mats.watch, 0.0535, -0.033, 0.004, 0, 0, 0, 0.012, 0.014, 0.010);
    }
    // hand (palm + fingers + thumb)
    const hand = new THREE.Group(); hand.position.set(0, -0.318, 0); elbow.add(hand);
    add(hand, UNIT_SPHERE, mats.skin, 0, -0.042, 0.002, 0.04, 0, 0, 0.034, 0.047, 0.021);
    const fingerDefs = [
      [-0.0235, -0.096, 0.0092, 0.034, 0.36], [-0.008, -0.103, 0.0098, 0.041, 0.25],
      [0.0085, -0.101, 0.0098, 0.040, 0.25], [0.0235, -0.092, 0.0090, 0.034, 0.38],
    ];
    for (const [fx, fy, fr, fl, curl] of fingerDefs) {
      add(hand, new THREE.CapsuleGeometry(fr, fl, 4, 8), mats.skin, fx * side, fy, 0.007, -curl, 0, 0);
    }
    add(hand, new THREE.CapsuleGeometry(0.0105, 0.026, 4, 8), mats.skin, -side * 0.031, -0.052, 0.013, 0.15, 0, side * 0.72);
    // wrist skin fill overlapping the cuff (no gap)
    add(hand, UNIT_SPHERE, mats.skin, 0, 0.006, 0, 0, 0, 0, 0.032, 0.030, 0.032);
    arms[key] = { shoulder, elbow, hand };
  }

  // ---------------- Head (v2.6: smooth lofted head + 512² stylized face texture — no protruding 3D features)
  const head = new THREE.Group(); head.position.set(0, ly(1.665), 0.008); body.add(head);
  {
    const hd = buildHead(HERO_MALE_FACE, { segs: Math.round(44 * LOFT_DETAIL) });
    head.add(hd.group);
    // ear detail: inner ear shadow
    for (const sx of [1, -1]) add(head, UNIT_SPHERE, hd.earMat, sx * 0.090, 0.088, -0.006, 0, 0, 0, 0.0045, 0.013, 0.009);
    mats.faceSkin = hd.skinMat; mats.ear = hd.earMat;
  }

  // ---------------- Layered wavy chestnut-brown hair (smooth lobes + curved strand tubes)
  const hairRoot = new THREE.Group(); head.add(hairRoot);
  // base cap
  {
    const capGeo = new THREE.SphereGeometry(0.101, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.44);
    add(hairRoot, capGeo, mats.hair[0], 0, 0.112, -0.006, 0, 0, 0, 0.97, 1.03, 1.0);
  }
  // back and side masses (behind the face, cover the nape)
  add(hairRoot, UNIT_SPHERE, mats.hair[0], 0, 0.085, -0.052, 0.10, 0, 0, 0.088, 0.108, 0.058);
  for (const sx of [1, -1]) {
    add(hairRoot, UNIT_SPHERE, mats.hair[1], sx * 0.079, 0.095, -0.012, 0.08, sx * 0.25, sx * -0.15, 0.022, 0.070, 0.050);
    add(hairRoot, UNIT_SPHERE, mats.hair[0], sx * 0.084, 0.060, -0.020, 0.08, sx * 0.2, 0, 0.018, 0.048, 0.040);
  }
  // top volume lobes (sweeping waves, highlights catch the sunset)
  const topLobes = [
    { x: 0.008, y: 0.200, z: -0.010, s: [0.050, 0.030, 0.078], ry: 0.10, rz: 0.10, c: 2 },
    { x: -0.048, y: 0.192, z: -0.004, s: [0.042, 0.030, 0.070], ry: 0.35, rz: 0.25, c: 1 },
    { x: 0.052, y: 0.193, z: -0.006, s: [0.042, 0.030, 0.072], ry: -0.35, rz: -0.25, c: 2 },
    { x: -0.006, y: 0.190, z: 0.048, s: [0.050, 0.026, 0.040], ry: -0.15, rz: 0.18, c: 3 },
    { x: 0.040, y: 0.187, z: 0.048, s: [0.034, 0.023, 0.038], ry: 0.32, rz: -0.25, c: 3 },
    { x: -0.038, y: 0.188, z: 0.050, s: [0.032, 0.023, 0.038], ry: -0.30, rz: 0.22, c: 2 },
    { x: 0.000, y: 0.190, z: -0.058, s: [0.060, 0.034, 0.052], ry: 0.0, rz: 0.0, c: 1 },
  ];
  for (const h of topLobes) add(hairRoot, UNIT_SPHERE, mats.hair[h.c], h.x, h.y, h.z, 0.12, h.ry, h.rz, ...h.s);

  // wavy fringe strands sweeping across the forehead (ends stay above the eyebrows)
  const strands = [
    [[[0.012, 0.205, 0.040], [-0.012, 0.192, 0.070], [-0.038, 0.170, 0.090], [-0.062, 0.145, 0.090], [-0.078, 0.122, 0.070], [-0.088, 0.108, 0.046]], 0.021, 2],
    [[[0.014, 0.205, 0.040], [0.038, 0.193, 0.070], [0.060, 0.172, 0.086], [0.076, 0.148, 0.078], [0.086, 0.125, 0.054], [0.090, 0.106, 0.032]], 0.020, 1],
    [[[-0.002, 0.200, 0.056], [-0.016, 0.184, 0.086], [-0.030, 0.162, 0.100], [-0.042, 0.142, 0.096], [-0.050, 0.130, 0.086]], 0.015, 3],
    [[[0.006, 0.200, 0.056], [0.024, 0.184, 0.086], [0.040, 0.162, 0.096], [0.050, 0.144, 0.090], [0.056, 0.132, 0.080]], 0.014, 2],
    [[[-0.070, 0.178, 0.030], [-0.086, 0.152, 0.048], [-0.092, 0.122, 0.046], [-0.090, 0.095, 0.028], [-0.086, 0.078, 0.010]], 0.019, 1],
    [[[0.072, 0.178, 0.030], [0.087, 0.152, 0.046], [0.093, 0.122, 0.044], [0.090, 0.095, 0.026], [0.086, 0.078, 0.010]], 0.018, 0],
    // thin wispy curls over the forehead
    [[[0.010, 0.172, 0.078], [0.002, 0.156, 0.096], [-0.010, 0.142, 0.100], [-0.018, 0.134, 0.094]], 0.0105, 3],
    [[[0.032, 0.168, 0.080], [0.040, 0.154, 0.096], [0.046, 0.142, 0.094], [0.050, 0.134, 0.088]], 0.0095, 2],
    // back and nape flowing waves
    [[[-0.030, 0.195, -0.035], [-0.066, 0.165, -0.072], [-0.080, 0.125, -0.085], [-0.074, 0.080, -0.078], [-0.056, 0.040, -0.068]], 0.022, 1],
    [[[0.030, 0.195, -0.035], [0.066, 0.165, -0.072], [0.080, 0.125, -0.085], [0.074, 0.080, -0.078], [0.056, 0.040, -0.068]], 0.022, 2],
    [[[0.010, 0.200, -0.050], [-0.004, 0.160, -0.090], [0.008, 0.115, -0.100], [-0.006, 0.070, -0.096], [0.006, 0.030, -0.086]], 0.024, 1],
    [[[-0.045, 0.090, -0.075], [-0.050, 0.045, -0.082], [-0.036, 0.005, -0.070]], 0.017, 0],
    [[[0.045, 0.090, -0.075], [0.050, 0.045, -0.082], [0.036, 0.005, -0.070]], 0.017, 0],
    [[[-0.083, 0.150, -0.008], [-0.092, 0.110, -0.028], [-0.088, 0.070, -0.036]], 0.018, 0],
    [[[0.083, 0.150, -0.008], [0.092, 0.110, -0.028], [0.088, 0.070, -0.036]], 0.018, 1],
  ];
  for (const [pts, r, c] of strands) {
    const rr = r * 0.88;
    const curvePts = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, rr, 6, false), mats.hair[c]);
    hairRoot.add(tube);
    const tip = pts[pts.length - 1], rootP = pts[0];
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], tip[0], tip[1], tip[2], 0, 0, 0, rr * 0.92, rr * 0.92, rr * 0.92);
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], rootP[0], rootP[1], rootP[2], 0, 0, 0, rr * 1.02, rr * 1.02, rr * 1.02);
  }

  // ---------------- Animation
  // v2.7 shadow mapping: characters now cast into the player-following sun shadow map (contact blob kept as soft grounding)
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  let phase = 0, jumpBlend = 0, enterBlend = 0;

  function update(dt, time, opts = {}) {
    if (opts.riding) {
      // sport-bike riding pose: seated, knees tucked on pegs, arms forward to the bars
      model.position.y = 0;
      legs.L.hip.rotation.set(-1.02, 0, -0.15); legs.R.hip.rotation.set(-1.02, 0, 0.15);
      legs.L.knee.rotation.set(1.36, 0, 0); legs.R.knee.rotation.set(1.36, 0, 0);
      legs.L.foot.rotation.set(0.22, 0, 0); legs.R.foot.rotation.set(0.22, 0, 0);
      body.rotation.set(0.30, 0, 0); head.rotation.set(-0.18, 0, 0);
      arms.L.shoulder.rotation.set(-1.12, 0, 0.18); arms.R.shoulder.rotation.set(-1.12, 0, -0.18);
      arms.L.elbow.rotation.set(-0.62, 0, 0); arms.R.elbow.rotation.set(-0.62, 0, 0);
      arms.L.hand.rotation.set(0.08, 0, 0); arms.R.hand.rotation.set(0.08, 0, 0);
      return;
    }
    const speed = Math.max(0, opts.speed || 0);
    const moving = speed > 0.25 && (opts.grounded !== false);
    const run = speed > 5.6;
    if (moving) phase += dt * (4.6 + Math.min(speed, 10) * 1.02);
    const targetJump = opts.grounded === false ? 1 : 0;
    jumpBlend += (targetJump - jumpBlend) * Math.min(1, dt * 10);
    const targetEnter = opts.enter || 0;
    enterBlend += (targetEnter - enterBlend) * Math.min(1, dt * 12);
    const moveBlend = Math.min(1, speed / 2.2) * (1 - jumpBlend * 0.6);
    const amp = moving ? Math.min(run ? 0.78 : 0.52, 0.20 + speed * 0.095) : 0;
    const armAmp = moving ? Math.min(run ? 0.78 : 0.48, 0.16 + speed * 0.085) : 0;
    const sinL = Math.sin(phase), sinR = Math.sin(phase + Math.PI);
    legs.L.hip.rotation.x = -sinL * amp;
    legs.R.hip.rotation.x = -sinR * amp;
    legs.L.knee.rotation.x = Math.max(0, Math.sin(phase - 0.25)) * (run ? 0.95 : 0.60) * (moving ? 1 : 0) + 0.05;
    legs.R.knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI - 0.25)) * (run ? 0.95 : 0.60) * (moving ? 1 : 0) + 0.05;
    legs.L.foot.rotation.x = -legs.L.hip.rotation.x * 0.35 - legs.L.knee.rotation.x * 0.38;
    legs.R.foot.rotation.x = -legs.R.hip.rotation.x * 0.35 - legs.R.knee.rotation.x * 0.38;

    const idleBreath = (1 - moveBlend) * Math.sin(time * 1.6) * 0.010;
    if (jumpBlend > 0.001) {
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.30, jumpBlend);
      legs.R.hip.rotation.x = lerp(legs.R.hip.rotation.x, 0.16, jumpBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.95, jumpBlend);
      legs.R.knee.rotation.x = lerp(legs.R.knee.rotation.x, 0.68, jumpBlend);
      legs.L.foot.rotation.x = lerp(legs.L.foot.rotation.x, 0.25, jumpBlend);
      legs.R.foot.rotation.x = lerp(legs.R.foot.rotation.x, 0.10, jumpBlend);
    }
    const bob = moving ? Math.abs(Math.sin(phase)) * (run ? 0.032 : 0.020) : idleBreath;
    model.position.y = bob;
    body.rotation.x = (run ? 0.11 : 0.04) * moveBlend + idleBreath * 0.4 + 0.06 * enterBlend;
    body.rotation.y = -Math.sin(phase) * 0.05 * moveBlend;
    body.rotation.z = Math.sin(phase) * 0.018 * moveBlend;
    head.rotation.x = -(run ? 0.08 : 0.025) * moveBlend + Math.sin(time * 0.6) * 0.012 + jumpBlend * -0.10;
    head.rotation.y = Math.sin(phase) * 0.025 * moveBlend + Math.sin(time * 0.43) * 0.03 * (1 - moveBlend);
    head.rotation.z = -body.rotation.y * 0.5;

    arms.L.shoulder.rotation.x = sinL * armAmp + 0.02;
    arms.R.shoulder.rotation.x = sinR * armAmp + 0.02;
    arms.L.shoulder.rotation.z = 0.07 + idleBreath * 1.6;
    arms.R.shoulder.rotation.z = -0.07 - idleBreath * 1.6;
    arms.L.elbow.rotation.x = -(0.20 + Math.max(0, -sinL) * (run ? 0.82 : 0.46) * (moving ? 1 : 0));
    arms.R.elbow.rotation.x = -(0.20 + Math.max(0, -sinR) * (run ? 0.82 : 0.46) * (moving ? 1 : 0));
    arms.L.hand.rotation.x = 0.06; arms.R.hand.rotation.x = 0.06;
    if (jumpBlend > 0.001) {
      arms.L.shoulder.rotation.x = lerp(arms.L.shoulder.rotation.x, -0.70, jumpBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.70, jumpBlend);
      arms.L.shoulder.rotation.z = lerp(arms.L.shoulder.rotation.z, 0.40, jumpBlend);
      arms.R.shoulder.rotation.z = lerp(arms.R.shoulder.rotation.z, -0.40, jumpBlend);
      arms.L.elbow.rotation.x = lerp(arms.L.elbow.rotation.x, -0.45, jumpBlend);
      arms.R.elbow.rotation.x = lerp(arms.R.elbow.rotation.x, -0.45, jumpBlend);
    }
    if (enterBlend > 0.001) {
      body.rotation.x += 0.40 * enterBlend;
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.5, enterBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.85, enterBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.85, enterBlend);
    }
    hairRoot.rotation.x = -body.rotation.x * 0.22 + Math.sin(time * 1.2) * 0.006 + Math.sin(phase) * 0.01 * moveBlend;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function resetPose() {
    phase = 0; jumpBlend = 0; enterBlend = 0;
    model.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    for (const k of ['L', 'R']) {
      legs[k].hip.rotation.set(0, 0, 0); legs[k].knee.rotation.set(0, 0, 0); legs[k].foot.rotation.set(0, 0, 0);
      arms[k].shoulder.rotation.set(0, 0, k === 'L' ? 0.07 : -0.07); arms[k].elbow.rotation.set(-0.20, 0, 0); arms[k].hand.rotation.set(0.06, 0, 0);
    }
  }

  // gentle idle pose at start
  resetPose(); update(0, 0, { speed: 0, grounded: true });
  LOFT_DETAIL = 1;
  return { group: root, rig: { root, model, body, head, arms, legs, hairRoot }, mats, update, resetPose, setVisible(v) { root.visible = v; } };
}


// ============================================================ Female character (Reference 1: 1. 여자)
// Dark espresso layered wolf-cut, charcoal leather bomber (left chest badge + left sleeve utility pocket, silver zip, ribbed cuffs/hem)
// + dark grey hood, black crop tank, double silver chain necklaces, distressed cargo jeans (cargo pockets, knee rips, right thigh strap),
// double leather belts (waist + diagonal hip), black fingerless gloves, left wristwatch, chunky charcoal/olive combat boots, silver earrings.
export function createFemaleCharacter() {
  LOFT_DETAIL = 1.5;
  const rnd = (() => { let a = 135792468; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const leatherTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#30313a'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * 128, y = rnd() * 128, r = 8 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      const hi = rnd() < 0.5;
      gr.addColorStop(0, hi ? 'rgba(112,114,130,0.16)' : 'rgba(8,8,12,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 26; i++) { // scuffs / creases
      g.strokeStyle = rnd() < 0.5 ? 'rgba(170,172,190,0.12)' : 'rgba(6,6,10,0.28)';
      g.lineWidth = 0.8 + rnd() * 1.2;
      g.beginPath(); let x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y);
      for (let q = 0; q < 3; q++) { x += (rnd() - 0.5) * 34; y += (rnd() - 0.5) * 26; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 1600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)'; g.fillRect(rnd() * 128, rnd() * 128, 1.3, 1.3); }
  });
  const cargoTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#2b2c31'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2200; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(190,192,200,0.055)' : 'rgba(0,0,0,0.16)'; g.fillRect(rnd() * 128, rnd() * 128, 1.4, 1.2); }
    for (let i = 0; i < 16; i++) { // distressed faded patches
      const x = rnd() * 128, y = rnd() * 128, r = 10 + rnd() * 22;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(135,138,148,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let x = 0; x < 128; x += 3) { g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x, 0, 1, 128); }
  });
  const tankTex = canvasTex(32, 32, (g) => {
    g.fillStyle = '#25252a'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, 0, 1.1, 32); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 2, 0, 1.3, 32); }
  });
  const bootTex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#2a2b27'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,122,104,0.10)' : 'rgba(0,0,0,0.22)'; g.fillRect(rnd() * 64, rnd() * 64, 1.6, 1.4); }
    for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(160,160,140,0.12)'; g.beginPath(); const x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 20, y + (rnd() - 0.5) * 14); g.stroke(); }
  });
  const heather = canvasTex(64, 64, (g) => {
    g.fillStyle = '#4c4e55'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1600; i++) { const v = 62 + Math.floor(rnd() * 44); g.fillStyle = `rgba(${v},${v},${v + 4},0.28)`; g.fillRect(rnd() * 64, rnd() * 64, 1.3, 1.8); }
  });
  const ribTex = canvasTex(32, 32, (g) => {
    g.fillStyle = '#1c1d23'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x, 0, 1.2, 32); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 2, 0, 1.3, 32); }
  });
  const ribGray = canvasTex(32, 32, (g) => {
    g.fillStyle = '#5a5c63'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 0, 1.2, 32); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, 0, 1.2, 32); }
  });
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    leather: std({ map: leatherTex, color: 0xffffff, roughness: 0.44, metalness: 0.14, envMapIntensity: 1.05, side: THREE.DoubleSide }),
    leatherSolid: std({ map: leatherTex, color: 0xf2f2f6, roughness: 0.46, metalness: 0.14, envMapIntensity: 1.0 }),
    trim: std({ map: ribTex, color: 0xffffff, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide }),
    zipper: std({ color: 0xd4d8e2, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.35 }),
    silver: std({ color: 0xd6dbe6, roughness: 0.18, metalness: 0.96, envMapIntensity: 1.4 }),
    darkMetal: std({ color: 0x413f3c, roughness: 0.35, metalness: 0.8 }),
    seam: std({ color: 0x0c0d11, roughness: 0.75 }),
    hood: std({ map: heather, color: 0xffffff, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide }),
    hoodRib: std({ map: ribGray, color: 0xffffff, roughness: 0.93 }),
    cord: std({ color: 0x9c9da3, roughness: 0.85 }),
    tank: std({ map: tankTex, color: 0xffffff, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide }),
    cargo: std({ map: cargoTex, color: 0xffffff, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.4 }),
    cargoDark: std({ color: 0x202126, roughness: 0.92 }),
    cargoSeam: std({ color: 0x121318, roughness: 0.92 }),
    stitch: std({ color: 0x5a5c66, roughness: 0.9 }),
    belt: std({ color: 0x2b2724, roughness: 0.48, metalness: 0.1, envMapIntensity: 0.9 }),
    beltDark: std({ color: 0x201d1b, roughness: 0.5, metalness: 0.1 }),
    strap: std({ color: 0x1b1c20, roughness: 0.82 }),
    glove: std({ color: 0x17181d, roughness: 0.5, metalness: 0.08, envMapIntensity: 0.8 }),
    gloveTrim: std({ color: 0x2b2c33, roughness: 0.6 }),
    boot: std({ map: bootTex, color: 0xffffff, roughness: 0.7, metalness: 0.04, envMapIntensity: 0.5 }),
    bootDark: std({ color: 0x1c1d1c, roughness: 0.78 }),
    rubber: std({ color: 0x1a1a1b, roughness: 0.95 }),
    rubberBrown: std({ color: 0x3c3a2e, roughness: 0.93 }),
    lace: std({ color: 0x3f3e36, roughness: 0.9 }),
    patch: std({ color: 0x3a3d34, roughness: 0.8 }),
    patchEm: std({ color: 0xb8b29a, roughness: 0.5, metalness: 0.4 }),
    skin: std({ color: 0xe6b596, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.4 }),
    skinShade: std({ color: 0xc99679, roughness: 0.68 }),
    ink: std({ color: 0x3b3e47, roughness: 0.8, transparent: true, opacity: 0.78 }),
    watch: std({ color: 0x16171c, roughness: 0.35, metalness: 0.7, envMapIntensity: 1.0 }),
    watchFace: std({ color: 0x0b0d13, roughness: 0.15, metalness: 0.6 }),
    watchMark: new THREE.MeshBasicMaterial({ color: 0xe2e8f4, toneMapped: false }),
    hair: [
      std({ color: 0x261912, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.5 }),
      std({ color: 0x322117, roughness: 0.48, metalness: 0.05, envMapIntensity: 0.55 }),
      std({ color: 0x402b1d, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.6 }),
      std({ color: 0x503625, roughness: 0.44, metalness: 0.06, envMapIntensity: 0.65 }),
    ],
  };

  const root = new THREE.Group(); root.name = 'femaleCharacter';
  const model = new THREE.Group(); root.add(model);
  model.scale.setScalar(0.925); // final height ≈ 1.78 m (slim, toned)

  // blob shadow
  const blob = addContactShadow(model, 1.18, 0.98, 0.02, 0.72);

  // ---------------- Legs (hips y=1.005) — distressed cargo jeans + combat boots
  const hipX = 0.086, hipY = 1.005, upperLen = 0.465, lowerLen = 0.405;
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    add(hip, new THREE.CylinderGeometry(0.076, 0.062, upperLen, Math.round(20 * LOFT_DETAIL), 1, false), mats.cargo, 0, -upperLen / 2, 0);
    // thigh fade / distressed patch
    add(hip, UNIT_BOX, mats.stitch, side * 0.028, -0.27, 0.058, 0.03, 0, 0, 0.030, 0.085, 0.004).material = std({ color: 0x3c3d44, roughness: 0.92 });
    // cargo pocket (outer thigh) with flap + button + stitching
    add(hip, UNIT_BOX, mats.cargo, side * 0.066, -0.215, 0.008, 0, side * 0.04, side * -0.03, 0.028, 0.165, 0.118);
    add(hip, UNIT_BOX, mats.cargoDark, side * 0.068, -0.132, 0.008, 0, side * 0.04, side * -0.03, 0.032, 0.046, 0.122);
    add(hip, UNIT_BOX, mats.stitch, side * 0.081, -0.215, 0.008, 0, side * 0.04, 0, 0.004, 0.15, 0.006);
    add(hip, UNIT_BOX, mats.stitch, side * 0.066, -0.292, 0.010, 0, 0, 0, 0.026, 0.005, 0.11);
    add(hip, UNIT_BOX, mats.stitch, side * 0.069, -0.155, 0.010, 0, 0, 0, 0.030, 0.004, 0.112);
    add(hip, UNIT_SPHERE, mats.darkMetal, side * 0.083, -0.140, 0.020, 0, 0, 0, 0.007, 0.007, 0.007);
    // right thigh black strap (her right = side -1) with silver buckle & tail
    if (side === -1) {
      add(hip, new THREE.CylinderGeometry(0.078, 0.077, 0.044, 20, 1, true), mats.strap, 0, -0.30, 0);
      add(hip, new THREE.CylinderGeometry(0.080, 0.080, 0.010, 20, 1, true), mats.strap, 0, -0.282, 0);
      add(hip, UNIT_BOX, mats.silver, 0.006, -0.30, 0.079, 0.02, 0, 0, 0.030, 0.036, 0.010);
      add(hip, UNIT_BOX, mats.strap, 0.006, -0.30, 0.081, 0.02, 0, 0, 0.018, 0.024, 0.008);
      add(hip, UNIT_BOX, mats.strap, 0.028, -0.362, 0.070, 0.08, 0, -0.08, 0.026, 0.095, 0.008);
      add(hip, UNIT_SPHERE, mats.silver, 0.030, -0.398, 0.064, 0, 0, 0, 0.006, 0.006, 0.004);
    }
    const knee = new THREE.Group(); knee.position.set(0, -upperLen, 0); hip.add(knee);
    add(knee, UNIT_SPHERE, mats.cargo, 0, 0, 0, 0, 0, 0, 0.0625, 0.066, 0.0625);
    // lower leg down to mid-boot, leaving room for chunky combat boots
    add(knee, new THREE.CylinderGeometry(0.062, 0.056, lowerLen - 0.055, Math.round(20 * LOFT_DETAIL), 1, false), mats.cargo, 0, -(lowerLen - 0.055) / 2, 0);
    // bloused hem over the boot top (slight bunching)
    add(knee, new THREE.CylinderGeometry(0.058, 0.074, 0.072, 20), mats.cargo, 0, -0.372, 0);
    add(knee, new THREE.CylinderGeometry(0.076, 0.080, 0.028, 20), mats.cargoDark, 0, -0.401, 0);
    add(knee, new THREE.CylinderGeometry(0.066, 0.070, 0.022, 20), mats.cargoDark, 0, -0.330, 0);
    // knee distressing / rips (dark slit + skin peek + frayed threads)
    const kz = 0.060;
    if (side === 1) {
      add(knee, UNIT_BOX, mats.cargoSeam, -0.006, -0.042, kz, 0.08, 0, 0.06, 0.070, 0.034, 0.006);
      add(knee, UNIT_BOX, mats.skinShade, -0.004, -0.044, kz - 0.002, 0.08, 0, 0.06, 0.040, 0.020, 0.005);
      for (let k = 0; k < 3; k++) add(knee, UNIT_BOX, mats.stitch, -0.006, -0.030 - k * 0.012, kz + 0.004, 0.1, 0, 0.05 + k * 0.03, 0.074, 0.0035, 0.004);
      add(knee, UNIT_BOX, mats.cargoSeam, 0.010, -0.105, 0.059, -0.06, 0, -0.05, 0.046, 0.018, 0.006);
    } else {
      add(knee, UNIT_BOX, mats.cargoSeam, 0.004, -0.050, kz, 0.06, 0, -0.05, 0.080, 0.042, 0.006);
      add(knee, UNIT_BOX, mats.skinShade, 0.002, -0.050, kz - 0.002, 0.06, 0, -0.05, 0.048, 0.026, 0.005);
      for (let k = 0; k < 4; k++) add(knee, UNIT_BOX, mats.stitch, 0.004, -0.034 - k * 0.011, kz + 0.004, 0.08, 0, -0.05, 0.084, 0.0035, 0.004);
      add(knee, UNIT_BOX, mats.cargoSeam, -0.012, -0.105, 0.058, -0.05, 0, 0.06, 0.042, 0.016, 0.006);
    }

    // ---- chunky combat boots (sole bottom at y = 0; foot group at ankle world y .135)
    const foot = new THREE.Group(); foot.position.set(0, -lowerLen, 0); knee.add(foot);
    // thick lug outsole
    add(foot, UNIT_BOX, mats.rubber, 0, -0.104, 0.062, 0, 0, 0, 0.122, 0.052, 0.322);
    add(foot, UNIT_BOX, mats.rubberBrown, 0, -0.120, 0.062, 0, 0, 0, 0.126, 0.022, 0.328);
    // tread lugs (front, sides, heel)
    for (let k = 0; k < 6; k++) add(foot, UNIT_BOX, mats.rubber, 0, -0.132, -0.075 + k * 0.052, 0, 0, 0, 0.128, 0.018, 0.024);
    for (const sx of [1, -1]) for (let k = 0; k < 4; k++) add(foot, UNIT_BOX, mats.rubber, sx * 0.062, -0.118, -0.06 + k * 0.065, 0, 0, 0, 0.010, 0.034, 0.034);
    // leather upper: vamp, toe box, heel counter
    add(foot, UNIT_BOX, mats.boot, 0, -0.050, 0.040, 0, 0, 0, 0.108, 0.078, 0.250);
    add(foot, UNIT_SPHERE, mats.boot, 0, -0.045, 0.168, 0, 0, 0, 0.056, 0.042, 0.062);
    add(foot, UNIT_BOX, mats.bootDark, 0, -0.038, -0.068, 0, 0, 0, 0.110, 0.095, 0.072);
    // shaft covered mostly by bloused pants; padded collar peeks under hem
    add(foot, new THREE.CylinderGeometry(0.062, 0.068, 0.110, 14), mats.boot, 0, 0.030, -0.022, 0.06, 0, 0);
    add(foot, new THREE.CylinderGeometry(0.068, 0.066, 0.030, 14), mats.bootDark, 0, 0.078, -0.024, 0.06, 0, 0);
    add(foot, UNIT_BOX, mats.bootDark, 0, 0.090, -0.082, 0.1, 0, 0, 0.036, 0.050, 0.012); // heel pull tab
    // tongue + laces + eyelets
    add(foot, UNIT_BOX, mats.bootDark, 0, 0.020, 0.030, 0.32, 0, 0, 0.062, 0.095, 0.016);
    for (let k = 0; k < 6; k++) {
      const yy = -0.018 + k * 0.022, zz = 0.070 + k * 0.006;
      add(foot, UNIT_BOX, mats.lace, 0, yy, zz, 0.35, 0, (k % 2 ? 1 : -1) * 0.10, 0.074, 0.007, 0.010);
      for (const sx of [1, -1]) add(foot, UNIT_SPHERE, mats.darkMetal, sx * 0.044, yy + 0.005, zz + 0.002, 0, 0, 0, 0.005, 0.005, 0.0035);
    }
    add(foot, UNIT_BOX, mats.bootDark, 0, -0.085, 0.186, 0, 0, 0, 0.100, 0.024, 0.022); // toe cap seam
    add(foot, UNIT_BOX, mats.stitch, 0, -0.060, 0.212, 0, 0, 0, 0.056, 0.004, 0.008);

    legs[key] = { hip, knee, foot };
  }

  // ---------------- Pelvis / low-rise cargo jeans + double leather belts
  const pelvisRings = [
    { y: 0.925, rx: 0.122, rz: 0.080 }, { y: 0.960, rx: 0.136, rz: 0.088 },
    { y: 1.000, rx: 0.140, rz: 0.090 }, { y: 1.035, rx: 0.131, rz: 0.084 }, { y: 1.062, rx: 0.123, rz: 0.079 },
  ];
  add(model, buildLoft(pelvisRings, 22, { uvU: 2, uvV: 1 }), mats.cargo, 0, 0, 0);
  // front pockets / fly / back pockets
  add(model, UNIT_BOX, mats.cargoSeam, 0, 0.995, 0.090, 0.10, 0, 0, 0.009, 0.100, 0.008);
  add(model, new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), mats.silver, 0, 1.038, 0.088, Math.PI / 2 - 0.15, 0, 0);
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.098, 0.985, 0.070, 0.10, sx * 0.62, sx * 0.42, 0.062, 0.078, 0.005);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.068, 0.975, -0.086, 0.08, sx * -0.25, 0, 0.082, 0.082, 0.007);
    add(model, UNIT_BOX, mats.stitch, sx * 0.068, 1.012, -0.089, 0.08, sx * -0.25, 0, 0.082, 0.004, 0.004);
  }
  // waist belt
  add(model, new THREE.CylinderGeometry(0.136, 0.132, 0.044, 22, 1, true), mats.belt, 0, 1.022, 0, 0, 0, 0, 1.0, 1, 0.64);
  add(model, new THREE.CylinderGeometry(0.138, 0.138, 0.007, 22, 1, true), mats.beltDark, 0, 1.043, 0, 0, 0, 0, 1.0, 1, 0.64);
  add(model, new THREE.CylinderGeometry(0.137, 0.137, 0.007, 22, 1, true), mats.beltDark, 0, 1.001, 0, 0, 0, 0, 1.0, 1, 0.64);
  // waist belt silver buckle + tail + eyelets
  add(model, UNIT_BOX, mats.silver, 0, 1.022, 0.089, 0, 0, 0, 0.048, 0.040, 0.010);
  add(model, UNIT_BOX, mats.belt, 0, 1.022, 0.093, 0, 0, 0, 0.032, 0.026, 0.008);
  add(model, UNIT_BOX, mats.silver, 0, 1.022, 0.097, 0, 0, 0, 0.006, 0.026, 0.005);
  addBeam(model, [0.020, 1.012, 0.085], [0.070, 0.910, 0.076], 0.030, 0.010, mats.belt, UNIT_BOX);
  add(model, UNIT_BOX, mats.belt, 0.070, 0.896, 0.074, 0.06, 0.2, -0.28, 0.030, 0.045, 0.010);
  for (let k = 0; k < 3; k++) add(model, UNIT_SPHERE, mats.darkMetal, 0.034 + k * 0.010, 0.987 - k * 0.026, 0.086 - k * 0.003, 0, 0, 0, 0.0038, 0.0038, 0.003);
  // belt loops
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.086, 1.020, 0.083, 0, sx * 0.30, 0, 0.013, 0.052, 0.008);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.138, 1.018, 0.008, 0, 0, 0, 0.010, 0.052, 0.012);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.080, 1.020, -0.085, 0, sx * -0.30, 0, 0.013, 0.052, 0.008);
  }
  // diagonal hip belt (double leather belt look) + square silver buckle + eyelets
  const dBeltPts = [[-0.132, 0.962, 0.046], [-0.070, 0.936, 0.078], [0.000, 0.910, 0.089], [0.072, 0.884, 0.083], [0.134, 0.866, 0.046]];
  for (let i = 0; i < dBeltPts.length - 1; i++) addBeam(model, dBeltPts[i], dBeltPts[i + 1], 0.034, 0.012, mats.belt, UNIT_BOX);
  for (const sx of [1, -1]) { // continue around the back/side
    addBeam(model, [sx * 0.134, 0.866 + (sx === 1 ? 0 : 0.096), 0.046], [sx * 0.141, 0.910, -0.012], 0.032, 0.012, mats.belt);
    addBeam(model, [sx * 0.141, 0.910, -0.012], [sx * 0.110, 0.938 + (sx === 1 ? 0 : 0.06), -0.068], 0.032, 0.012, mats.belt);
  }
  addBeam(model, [0.110, 0.938, -0.068], [-0.110, 0.998, -0.068], 0.032, 0.012, mats.belt);
  add(model, UNIT_BOX, mats.silver, 0.028, 0.905, 0.092, 0.03, 0, -0.34, 0.038, 0.038, 0.011);
  add(model, UNIT_BOX, mats.belt, 0.028, 0.905, 0.096, 0.03, 0, -0.34, 0.024, 0.024, 0.008);
  for (let k = 0; k < 4; k++) add(model, UNIT_SPHERE, mats.darkMetal, -0.028 - k * 0.026, 0.925 + k * 0.009, 0.089 + k * 0.002, 0, 0, 0, 0.0036, 0.0036, 0.003);
  // strap tail hanging from hip buckle
  add(model, UNIT_BOX, mats.belt, 0.048, 0.862, 0.082, 0.08, 0, -0.42, 0.028, 0.085, 0.009);

  // ---------------- Body group (waist pivot y = 1.07)
  const BODY_Y = 1.07;
  const body = new THREE.Group(); body.position.set(0, BODY_Y, 0); model.add(body);
  const ly = (wy) => wy - BODY_Y;

  // bare midriff (crop tank + low-rise jeans)
  const midRings = [
    { y: ly(1.045), rx: 0.118, rz: 0.076 }, { y: ly(1.080), rx: 0.112, rz: 0.072 },
    { y: ly(1.115), rx: 0.115, rz: 0.075 }, { y: ly(1.150), rx: 0.121, rz: 0.079 },
  ];
  add(body, buildLoft(midRings, 24, { uvU: 1, uvV: 1 }), mats.skin, 0, 0, 0);
  add(body, UNIT_SPHERE, mats.skinShade, 0.002, ly(1.075), 0.075, 0, 0, 0, 0.006, 0.009, 0.004); // navel
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.skin, sx * 0.068, ly(1.066), 0.050, 0, 0, sx * 0.25, 0.032, 0.018, 0.020); // hip bone hint

  // black ribbed crop tank top (with bust shaping & scoop neck)
  const tankRings = [
    { y: ly(1.095), rx: 0.118, rz: 0.078 }, { y: ly(1.145), rx: 0.121, rz: 0.081 },
    { y: ly(1.225), rx: 0.130, rz: 0.088 }, { y: ly(1.310), rx: 0.145, rz: 0.100, cz: 0.008 },
    { y: ly(1.365), rx: 0.152, rz: 0.109, cz: 0.012 }, { y: ly(1.405), rx: 0.145, rz: 0.100, cz: 0.008 },
    { y: ly(1.430), rx: 0.118, rz: 0.082, cz: 0.002 },
  ];
  add(body, buildLoft(tankRings, 26, { uvU: 3.4, uvV: 1.7 }), mats.tank, 0, 0, 0);
  // scoop neckline trim band
  add(body, new THREE.TorusGeometry(0.064, 0.006, 6, 20), mats.tank, 0, ly(1.432), 0.028, Math.PI / 2 - 0.55, 0, 0);
  // tank shoulder straps
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.060, ly(1.428), 0.062], [sx * 0.082, ly(1.505), 0.008], 0.030, 0.010, mats.tank);
    addBeam(body, [sx * 0.082, ly(1.505), 0.008], [sx * 0.070, ly(1.488), -0.056], 0.028, 0.010, mats.tank);
  }
  // upper chest / collarbone / neck skin
  add(body, UNIT_SPHERE, mats.skin, 0, ly(1.458), 0.040, 0, 0, 0, 0.072, 0.060, 0.056);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.skin, sx * 0.052, ly(1.482), 0.052, 0.15, sx * 0.2, sx * -0.18, 0.054, 0.014, 0.018);
  add(body, new THREE.CylinderGeometry(0.034, 0.040, 0.165, 18), makeNeckMaterial(HERO_FEMALE_FACE, { tattoo: 'rose' }), 0, ly(1.535), 0.006);
  mats.neck = makeNeckMaterial(HERO_FEMALE_FACE, { tattoo: 'rose' });
  // necklace silver chains (2 layers) + pendants
  add(body, new THREE.TorusGeometry(0.061, 0.0038, 6, 26), mats.silver, 0, ly(1.462), 0.010, Math.PI / 2 + 0.60, 0, 0);
  add(body, new THREE.TorusGeometry(0.075, 0.0045, 6, 28), mats.silver, 0, ly(1.468), 0.006, Math.PI / 2 + 0.72, 0, 0);
  // chain front links/clasp hint and pendants
  add(body, UNIT_BOX, mats.silver, 0, ly(1.398), 0.090, 0.15, 0, 0, 0.007, 0.026, 0.005);
  add(body, UNIT_SPHERE, mats.silver, 0, ly(1.381), 0.093, 0, 0, 0, 0.011, 0.014, 0.007);
  add(body, UNIT_BOX, mats.darkMetal, 0.004, ly(1.366), 0.094, 0.1, 0, 0.12, 0.012, 0.020, 0.005);
  // small neck tattoo (her right side of neck)
  addBeam(body, [-0.032, ly(1.548), 0.028], [-0.036, ly(1.514), 0.031], 0.004, 0.004, mats.ink);
  addBeam(body, [-0.034, ly(1.535), 0.029], [-0.044, ly(1.523), 0.025], 0.0035, 0.004, mats.ink);
  addBeam(body, [-0.035, ly(1.526), 0.030], [-0.027, ly(1.515), 0.032], 0.0035, 0.004, mats.ink);
  add(body, UNIT_SPHERE, mats.ink, -0.031, ly(1.509), 0.032, 0, 0, 0, 0.0045, 0.0045, 0.004);

  // ---- weathered dark charcoal leather bomber jacket (open front)
  const GAP = 0.40;
  const shellRings = [
    { y: ly(1.025), rx: 0.182, rz: 0.118 },
    { y: ly(1.090), rx: 0.189, rz: 0.122 },
    { y: ly(1.200), rx: 0.196, rz: 0.127 },
    { y: ly(1.320), rx: 0.203, rz: 0.131 },
    { y: ly(1.420), rx: 0.211, rz: 0.133 },
    { y: ly(1.475), rx: 0.209, rz: 0.130 },
    { y: ly(1.520), rx: 0.184, rz: 0.116 },
    { y: ly(1.550), rx: 0.132, rz: 0.094 },
    { y: ly(1.566), rx: 0.090, rz: 0.077 },
  ];
  add(body, buildLoft(shellRings, 36, { open: true, gap: GAP, uvU: 4.0, uvV: 2.6 }), mats.leather, 0, 0, 0);
  // ribbed hem (cropped bomber, open front)
  const hemRings = [
    { y: ly(0.986), rx: 0.177, rz: 0.115 }, { y: ly(1.008), rx: 0.181, rz: 0.117 }, { y: ly(1.030), rx: 0.180, rz: 0.116 },
  ];
  add(body, buildLoft(hemRings, 32, { open: true, gap: 0.425, uvU: 5.5, uvV: 1 }), mats.trim, 0, 0, 0);

  function shellPoint(worldY, phi) {
    const w = worldY - BODY_Y;
    let a = shellRings[0], b = shellRings[shellRings.length - 1];
    for (let i = 0; i < shellRings.length - 1; i++) if (w >= shellRings[i].y && w <= shellRings[i + 1].y) { a = shellRings[i]; b = shellRings[i + 1]; break; }
    const t = b.y === a.y ? 0 : Math.max(0, Math.min(1, (w - a.y) / (b.y - a.y)));
    const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
    return [rx * Math.sin(phi), w, rz * Math.cos(phi)];
  }
  // silver zipper tracks along both front edges + bottom pulls
  for (const sideSign of [1, -1]) {
    const phi = sideSign === 1 ? GAP : Math.PI * 2 - GAP;
    const ys = [1.032, 1.11, 1.21, 1.32, 1.42, 1.49, 1.54, 1.566];
    for (let i = 0; i < ys.length - 1; i++) {
      const p1 = shellPoint(ys[i], phi), p2 = shellPoint(ys[i + 1], phi);
      addBeam(body, [p1[0] * 0.996, p1[1], p1[2] - 0.004], [p2[0] * 0.996, p2[1], p2[2] - 0.004], 0.017, 0.009, mats.seam);
      addBeam(body, [p1[0], p1[1], p1[2] + 0.004], [p2[0], p2[1], p2[2] + 0.004], 0.009, 0.012, mats.zipper);
    }
    const pe = shellPoint(1.035, phi);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.002, pe[1] - 0.014, pe[2] + 0.014, 0, 0, sideSign * 0.08, 0.015, 0.038, 0.011);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.002, pe[1] - 0.040, pe[2] + 0.015, 0.22, 0, 0, 0.011, 0.016, 0.009);
  }
  // slash pockets on the jacket front + chest pocket seams
  for (const sx of [1, -1]) {
    const pA = shellPoint(1.205, sx * 0.86), pB = shellPoint(1.115, sx * 1.10);
    addBeam(body, [pA[0], pA[1], pA[2] + 0.004], [pB[0], pB[1], pB[2] + 0.004], 0.014, 0.010, mats.seam);
    const cA = shellPoint(1.34, sx * 0.72), cB = shellPoint(1.34, sx * 1.12);
    addBeam(body, [cA[0], cA[1], cA[2] + 0.004], [cB[0], cB[1], cB[2] + 0.004], 0.010, 0.009, mats.seam);
  }
  // left-chest patch badge (her left = +X)
  {
    const pp = shellPoint(1.355, 0.72);
    const pg = new THREE.Group(); pg.position.set(pp[0], pp[1], pp[2] + 0.006); pg.rotation.y = 0.62; body.add(pg);
    add(pg, UNIT_BOX, mats.patch, 0, 0, 0, 0, 0, 0.04, 0.056, 0.046, 0.009);
    add(pg, UNIT_BOX, mats.patchEm, 0, 0.007, 0.006, 0, 0, 0, 0.036, 0.006, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, -0.008, -0.004, 0.006, 0, 0, 0.7, 0.022, 0.005, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, 0.008, -0.004, 0.006, 0, 0, -0.7, 0.022, 0.005, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, 0, -0.014, 0.006, 0, 0, 0, 0.028, 0.004, 0.004);
  }
  // small right-chest badge strip (subtle)
  { const pp = shellPoint(1.365, -0.78); add(body, UNIT_BOX, mats.darkMetal, pp[0], pp[1], pp[2] + 0.004, 0, -0.72, 0, 0.044, 0.012, 0.008); }

  // stand collar inside + ribbed neck trim
  add(body, buildLoft([{ y: ly(1.535), rx: 0.099, rz: 0.088 }, { y: ly(1.582), rx: 0.091, rz: 0.080 }, { y: ly(1.604), rx: 0.086, rz: 0.076 }], 22, { open: true, gap: 0.86, uvU: 2, uvV: 1 }), mats.trim, 0, 0, 0);
  // dark grey hood resting behind the neck
  add(body, UNIT_SPHERE, mats.hood, 0, ly(1.560), -0.104, -0.25, 0, 0, 0.142, 0.090, 0.074);
  add(body, UNIT_SPHERE, std({ color: 0x3a3c42, roughness: 0.95 }), 0, ly(1.578), -0.066, 0, 0, 0, 0.095, 0.032, 0.045);
  add(body, buildLoft([{ y: ly(1.520), rx: 0.130, rz: 0.106 }, { y: ly(1.568), rx: 0.122, rz: 0.100 }, { y: ly(1.612), rx: 0.100, rz: 0.090 }], 24, { open: true, gap: 0.95, uvU: 2.4, uvV: 1 }), mats.hood, 0, 0, 0);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.hood, sx * 0.092, ly(1.548), -0.024, 0.12, 0, sx * -0.35, 0.036, 0.052, 0.044);
  // hood drawstrings
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.036, ly(1.532), 0.104], [sx * 0.042, ly(1.290), 0.118], 0.008, 0.008, mats.cord, new THREE.CylinderGeometry(0.0038, 0.0038, 1, 8));
    add(body, new THREE.CylinderGeometry(0.0055, 0.0055, 0.020, 8), mats.silver, sx * 0.042, ly(1.283), 0.118);
  }
  // v2.6: no detached deltoid spheres — the tapered shell slope + flattened sleeve head form one continuous shoulder line

  // ---------------- Arms (slightly loose leather sleeves + ribbed cuffs, fingerless gloves, watch)
  const arms = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.178, ly(1.489), 0); body.add(shoulder);
    add(shoulder, new THREE.CylinderGeometry(0.064, 0.057, 0.34, Math.round(20 * LOFT_DETAIL)), mats.leatherSolid, 0, -0.162, 0);
    // smooth flattened sleeve head (blends into the shell shoulder slope — no protruding ball)
    add(shoulder, UNIT_SPHERE, mats.leatherSolid, -side * 0.006, 0.000, 0, 0, 0, 0, 0.064, 0.034, 0.070);
    // leather fold / wrinkle rings for the slouchy sleeve look
    add(shoulder, new THREE.TorusGeometry(0.061, 0.008, 6, 16), mats.leatherSolid, 0, -0.105, 0, Math.PI / 2 + 0.10, 0, 0);
    add(shoulder, new THREE.TorusGeometry(0.059, 0.008, 6, 16), mats.leatherSolid, 0, -0.245, 0, Math.PI / 2 - 0.08, 0, 0);
    // left upper-arm utility zip pocket
    if (side === 1) {
      add(shoulder, UNIT_BOX, mats.leatherSolid, 0.058, -0.112, 0.006, 0, 0.10, 0, 0.020, 0.108, 0.074);
      add(shoulder, UNIT_BOX, mats.seam, 0.066, -0.060, 0.008, 0, 0.10, 0, 0.010, 0.008, 0.070);
      add(shoulder, UNIT_BOX, mats.zipper, 0.0695, -0.112, 0.014, 0, 0.10, 0, 0.006, 0.096, 0.010);
      add(shoulder, UNIT_BOX, mats.silver, 0.0705, -0.156, 0.015, 0, 0.10, 0, 0.010, 0.020, 0.009);
    }
    const elbow = new THREE.Group(); elbow.position.set(0, -0.34, 0); shoulder.add(elbow);
    add(elbow, UNIT_SPHERE, mats.leatherSolid, 0, 0, 0, 0, 0, 0, 0.058, 0.060, 0.058);
    add(elbow, new THREE.CylinderGeometry(0.058, 0.049, 0.29, Math.round(18 * LOFT_DETAIL)), mats.leatherSolid, 0, -0.145, 0);
    add(elbow, new THREE.TorusGeometry(0.052, 0.008, 6, 16), mats.leatherSolid, 0, -0.215, 0, Math.PI / 2 + 0.09, 0, 0);
    // long ribbed cuff (partly covering the hand back)
    add(elbow, new THREE.CylinderGeometry(0.048, 0.054, 0.068, 18), mats.trim, 0, -0.302, 0);
    // right forearm tattoo motif near wrist (subtle dark ink)
    if (side === -1) {
      addBeam(elbow, [-0.046, -0.205, 0.016], [-0.052, -0.258, 0.010], 0.005, 0.004, mats.ink);
      addBeam(elbow, [-0.049, -0.226, 0.013], [-0.038, -0.242, 0.020], 0.004, 0.004, mats.ink);
      addBeam(elbow, [-0.050, -0.236, 0.012], [-0.060, -0.250, 0.004], 0.004, 0.004, mats.ink);
      addBeam(elbow, [-0.045, -0.196, 0.018], [-0.033, -0.208, 0.026], 0.0035, 0.004, mats.ink);
    }
    // left wrist watch (below cuff)
    if (side === 1) {
      const wg = new THREE.Group(); wg.position.set(0.006, -0.345, 0.0); elbow.add(wg);
      add(wg, new THREE.CylinderGeometry(0.047, 0.048, 0.028, 18, 1, true), mats.watch, 0, 0, 0);
      add(wg, new THREE.CylinderGeometry(0.027, 0.027, 0.011, 20), mats.watch, 0.0435, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.031, 0.031, 0.007, 20), mats.silver, 0.049, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.0245, 0.0245, 0.008, 20), mats.watchFace, 0.0512, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, UNIT_BOX, mats.watchMark, 0.0558, 0.006, 0.004, 0, 0, 0.5, 0.0025, 0.017, 0.0032);
      add(wg, UNIT_BOX, mats.watchMark, 0.0558, 0.009, 0.010, 0.95, 0, 0, 0.0025, 0.011, 0.0032);
      for (let h = 0; h < 4; h++) { const a = h * Math.PI / 2; add(wg, UNIT_BOX, mats.watchMark, 0.0552, Math.sin(a) * 0.019, 0.004 + Math.cos(a) * 0.019, 0, 0, 0, 0.0025, 0.005, 0.005); }
    }
    // hand + black fingerless glove
    const hand = new THREE.Group(); hand.position.set(0, -0.318, 0); elbow.add(hand);
    add(hand, UNIT_SPHERE, mats.skin, 0, 0.004, 0, 0, 0, 0, 0.030, 0.028, 0.030); // wrist fill
    add(hand, UNIT_SPHERE, mats.glove, 0, -0.044, 0.002, 0.04, 0, 0, 0.0335, 0.044, 0.021); // palm/back glove
    add(hand, UNIT_BOX, mats.gloveTrim, 0, -0.020, 0.003, 0, 0, 0, 0.066, 0.012, 0.042); // glove cuff strap
    add(hand, UNIT_SPHERE, mats.skin, 0, -0.059, 0.0205, 0, 0, 0, 0.024, 0.010, 0.006); // exposed knuckles
    add(hand, UNIT_BOX, mats.glove, 0, -0.076, 0.004, 0, 0, 0, 0.068, 0.014, 0.038); // finger-base band
    const fingersF = [
      [-0.0225, -0.097, 0.0082, 0.031, 0.34], [-0.0075, -0.104, 0.0086, 0.037, 0.24],
      [0.0078, -0.102, 0.0086, 0.036, 0.24], [0.0225, -0.093, 0.0080, 0.030, 0.36],
    ];
    for (const [fx, fy, fr, fl, curl] of fingersF) {
      add(hand, new THREE.CapsuleGeometry(fr, fl, 4, 8), mats.skin, fx * side, fy, 0.006, -curl, 0, 0);
      add(hand, new THREE.CylinderGeometry(fr + 0.0024, fr + 0.0024, 0.018, 8), mats.glove, fx * side, fy + 0.022, 0.006, -curl * 0.5, 0, 0);
    }
    add(hand, new THREE.CapsuleGeometry(0.0098, 0.024, 4, 8), mats.skin, -side * 0.029, -0.055, 0.012, 0.15, 0, side * 0.72);
    add(hand, new THREE.CylinderGeometry(0.0112, 0.0112, 0.017, 8), mats.glove, -side * 0.026, -0.042, 0.010, 0.15, 0, side * 0.72);
    arms[key] = { shoulder, elbow, hand };
  }

  // ---------------- Head (v2.6: slim lofted head + 512² stylized face texture, silver earrings)
  const head = new THREE.Group(); head.position.set(0, ly(1.665), 0.010); body.add(head);
  {
    const hd = buildHead(HERO_FEMALE_FACE, { segs: Math.round(44 * LOFT_DETAIL) });
    head.add(hd.group);
    for (const sx of [1, -1]) {
      add(head, new THREE.TorusGeometry(0.0125, 0.0022, 6, 14), mats.silver, sx * 0.079, 0.056, 0.004, 0.0, Math.PI / 2, 0.10);
      add(head, UNIT_SPHERE, mats.silver, sx * 0.082, 0.094, -0.004, 0, 0, 0, 0.0036, 0.0036, 0.0036);
      if (sx === 1) add(head, new THREE.TorusGeometry(0.008, 0.0018, 6, 12), mats.silver, 0.080, 0.088, 0.008, 0, Math.PI / 2, 0);
    }
    mats.faceSkin = hd.skinMat; mats.ear = hd.earMat;
  }

  // ---------------- Dark espresso layered wolf-cut
  const hairRoot = new THREE.Group(); head.add(hairRoot);
  {
    const capGeo = new THREE.SphereGeometry(0.097, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45);
    add(hairRoot, capGeo, mats.hair[0], 0, 0.110, -0.006, 0, 0, 0, 0.97, 1.03, 1.0);
  }
  // back & side masses
  add(hairRoot, UNIT_SPHERE, mats.hair[0], 0, 0.080, -0.052, 0.10, 0, 0, 0.084, 0.104, 0.056);
  for (const sx of [1, -1]) {
    add(hairRoot, UNIT_SPHERE, mats.hair[1], sx * 0.075, 0.092, -0.010, 0.08, sx * 0.25, sx * -0.15, 0.021, 0.064, 0.047);
    add(hairRoot, UNIT_SPHERE, mats.hair[0], sx * 0.079, 0.060, -0.020, 0.08, sx * 0.2, 0, 0.017, 0.042, 0.036);
  }
  // top volume lobes
  const fTop = [
    { x: -0.022, y: 0.198, z: -0.004, s: [0.046, 0.028, 0.072], ry: 0.22, rz: 0.20, c: 1 },
    { x: 0.036, y: 0.197, z: -0.008, s: [0.042, 0.027, 0.070], ry: -0.25, rz: -0.20, c: 2 },
    { x: -0.036, y: 0.190, z: 0.042, s: [0.032, 0.024, 0.040], ry: -0.30, rz: 0.20, c: 2 },
    { x: 0.040, y: 0.188, z: 0.042, s: [0.030, 0.023, 0.040], ry: 0.30, rz: -0.22, c: 3 },
    { x: 0.000, y: 0.190, z: -0.058, s: [0.054, 0.032, 0.050], ry: 0.0, rz: 0.0, c: 0 },
    { x: 0.004, y: 0.196, z: 0.030, s: [0.030, 0.022, 0.040], ry: 0.05, rz: 0.12, c: 2 },
  ];
  for (const h of fTop) add(hairRoot, UNIT_SPHERE, mats.hair[h.c], h.x, h.y, h.z, 0.12, h.ry, h.rz, ...h.s);
  // curtain bangs, face-framing locks and back wolf layers (wavy strand tubes)
  const fStrands = [
    // left curtain bang sweeping from the part past the cheek to the jaw
    [[[0.008, 0.200, 0.034], [-0.018, 0.188, 0.074], [-0.048, 0.162, 0.088], [-0.074, 0.128, 0.080], [-0.086, 0.090, 0.062], [-0.084, 0.048, 0.050], [-0.074, 0.012, 0.036]], 0.018, 2],
    // right curtain bang
    [[[0.016, 0.200, 0.034], [0.038, 0.189, 0.072], [0.060, 0.164, 0.086], [0.080, 0.130, 0.078], [0.088, 0.092, 0.060], [0.084, 0.050, 0.048], [0.074, 0.014, 0.034]], 0.017, 1],
    // side locks in front of the ears
    [[[-0.074, 0.160, 0.020], [-0.086, 0.118, 0.034], [-0.088, 0.076, 0.032], [-0.080, 0.036, 0.020], [-0.070, 0.004, 0.010]], 0.014, 1],
    [[[0.074, 0.160, 0.020], [0.085, 0.118, 0.033], [0.087, 0.076, 0.031], [0.080, 0.036, 0.019], [0.071, 0.004, 0.009]], 0.0135, 2],
    // back wolf-cut layers flicking out at the nape
    [[[0.004, 0.198, -0.048], [-0.006, 0.160, -0.086], [0.006, 0.115, -0.096], [-0.004, 0.070, -0.092], [0.006, 0.030, -0.084], [0.018, -0.004, -0.066]], 0.022, 1],
    [[[-0.030, 0.194, -0.034], [-0.062, 0.162, -0.068], [-0.078, 0.122, -0.080], [-0.076, 0.078, -0.075], [-0.070, 0.038, -0.064], [-0.082, 0.006, -0.048]], 0.019, 0],
    [[[0.032, 0.194, -0.034], [0.064, 0.162, -0.068], [0.079, 0.122, -0.080], [0.077, 0.078, -0.075], [0.071, 0.038, -0.064], [0.083, 0.006, -0.048]], 0.019, 2],
    [[[-0.048, 0.090, -0.070], [-0.054, 0.045, -0.078], [-0.068, 0.012, -0.064]], 0.014, 2],
    [[[0.048, 0.090, -0.070], [0.054, 0.045, -0.078], [0.068, 0.012, -0.064]], 0.014, 0],
    [[[-0.042, 0.178, -0.060], [-0.058, 0.140, -0.086], [-0.050, 0.100, -0.090]], 0.014, 3],
    [[[0.044, 0.178, -0.060], [0.059, 0.140, -0.086], [0.051, 0.100, -0.090]], 0.014, 1],
  ];
  for (const [pts, r, c] of fStrands) {
    const rr = r * 0.9;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    hairRoot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, rr, 6, false), mats.hair[c]));
    const tip = pts[pts.length - 1], rootP = pts[0];
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], tip[0], tip[1], tip[2], 0, 0, 0, rr * 0.9, rr * 0.8, rr * 0.9);
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], rootP[0], rootP[1], rootP[2], 0, 0, 0, rr * 1.02, rr * 1.02, rr * 1.02);
  }

  // ---------------- Animation
  let phase = 0.6, jumpBlend = 0, enterBlend = 0;
  function update(dt, time, opts = {}) {
    if (opts.riding) {
      model.position.y = 0;
      legs.L.hip.rotation.set(-1.00, 0, -0.14); legs.R.hip.rotation.set(-1.00, 0, 0.14);
      legs.L.knee.rotation.set(1.34, 0, 0); legs.R.knee.rotation.set(1.34, 0, 0);
      legs.L.foot.rotation.set(0.22, 0, 0); legs.R.foot.rotation.set(0.22, 0, 0);
      body.rotation.set(0.28, 0, 0); head.rotation.set(-0.17, 0, 0);
      arms.L.shoulder.rotation.set(-1.10, 0, 0.17); arms.R.shoulder.rotation.set(-1.10, 0, -0.17);
      arms.L.elbow.rotation.set(-0.58, 0, 0); arms.R.elbow.rotation.set(-0.58, 0, 0);
      arms.L.hand.rotation.set(0.08, 0, 0); arms.R.hand.rotation.set(0.08, 0, 0);
      if (typeof hairRoot !== 'undefined' && hairRoot) hairRoot.rotation.set(-0.08, 0, 0);
      return;
    }
    const speed = Math.max(0, opts.speed || 0);
    const moving = speed > 0.25 && (opts.grounded !== false);
    const run = speed > 5.4;
    if (moving) phase += dt * (4.9 + Math.min(speed, 10) * 1.04);
    jumpBlend += ((opts.grounded === false ? 1 : 0) - jumpBlend) * Math.min(1, dt * 10);
    enterBlend += ((opts.enter || 0) - enterBlend) * Math.min(1, dt * 12);
    const moveBlend = Math.min(1, speed / 2.2) * (1 - jumpBlend * 0.6);
    const amp = moving ? Math.min(run ? 0.72 : 0.46, 0.18 + speed * 0.088) : 0;
    const armAmp = moving ? Math.min(run ? 0.72 : 0.42, 0.14 + speed * 0.078) : 0;
    const sinL = Math.sin(phase), sinR = Math.sin(phase + Math.PI);
    legs.L.hip.rotation.x = -sinL * amp; legs.R.hip.rotation.x = -sinR * amp;
    legs.L.hip.rotation.z = -0.02 - Math.max(0, Math.sin(phase)) * 0.015 * moveBlend;
    legs.R.hip.rotation.z = 0.02 + Math.max(0, Math.sin(phase + Math.PI)) * 0.015 * moveBlend;
    legs.L.knee.rotation.x = Math.max(0, Math.sin(phase - 0.25)) * (run ? 0.92 : 0.55) * (moving ? 1 : 0) + 0.05;
    legs.R.knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI - 0.25)) * (run ? 0.92 : 0.55) * (moving ? 1 : 0) + 0.05;
    legs.L.foot.rotation.x = -legs.L.hip.rotation.x * 0.35 - legs.L.knee.rotation.x * 0.38;
    legs.R.foot.rotation.x = -legs.R.hip.rotation.x * 0.35 - legs.R.knee.rotation.x * 0.38;
    const idleBreath = (1 - moveBlend) * Math.sin(time * 1.7) * 0.010;
    if (jumpBlend > 0.001) {
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.28, jumpBlend); legs.R.hip.rotation.x = lerp(legs.R.hip.rotation.x, 0.14, jumpBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.92, jumpBlend); legs.R.knee.rotation.x = lerp(legs.R.knee.rotation.x, 0.64, jumpBlend);
    }
    const bob = moving ? Math.abs(Math.sin(phase)) * (run ? 0.028 : 0.018) : idleBreath;
    model.position.y = bob;
    body.rotation.x = (run ? 0.10 : 0.035) * moveBlend + idleBreath * 0.4 + 0.06 * enterBlend;
    body.rotation.y = -Math.sin(phase) * 0.065 * moveBlend;
    body.rotation.z = Math.sin(phase) * 0.034 * moveBlend;
    head.rotation.x = -(run ? 0.07 : 0.02) * moveBlend + Math.sin(time * 0.6) * 0.012 + jumpBlend * -0.10;
    head.rotation.y = Math.sin(phase) * 0.025 * moveBlend + Math.sin(time * 0.43) * 0.035 * (1 - moveBlend);
    head.rotation.z = -body.rotation.y * 0.5;
    arms.L.shoulder.rotation.x = sinL * armAmp + 0.03; arms.R.shoulder.rotation.x = sinR * armAmp + 0.03;
    arms.L.shoulder.rotation.z = 0.085 + idleBreath * 1.5; arms.R.shoulder.rotation.z = -0.085 - idleBreath * 1.5;
    arms.L.elbow.rotation.x = -(0.24 + Math.max(0, -sinL) * (run ? 0.8 : 0.45) * (moving ? 1 : 0));
    arms.R.elbow.rotation.x = -(0.24 + Math.max(0, -sinR) * (run ? 0.8 : 0.45) * (moving ? 1 : 0));
    arms.L.hand.rotation.x = 0.08; arms.R.hand.rotation.x = 0.08;
    if (jumpBlend > 0.001) {
      arms.L.shoulder.rotation.x = lerp(arms.L.shoulder.rotation.x, -0.68, jumpBlend); arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.68, jumpBlend);
      arms.L.shoulder.rotation.z = lerp(arms.L.shoulder.rotation.z, 0.42, jumpBlend); arms.R.shoulder.rotation.z = lerp(arms.R.shoulder.rotation.z, -0.42, jumpBlend);
      arms.L.elbow.rotation.x = lerp(arms.L.elbow.rotation.x, -0.45, jumpBlend); arms.R.elbow.rotation.x = lerp(arms.R.elbow.rotation.x, -0.45, jumpBlend);
    }
    if (enterBlend > 0.001) {
      body.rotation.x += 0.40 * enterBlend;
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.5, enterBlend); legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.85, enterBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.85, enterBlend);
    }
    hairRoot.rotation.x = -body.rotation.x * 0.22 + Math.sin(time * 1.2) * 0.006 + Math.sin(phase - 0.4) * 0.015 * moveBlend;
    hairRoot.rotation.z = -body.rotation.z * 0.6;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function resetPose() {
    phase = 0.6; jumpBlend = 0; enterBlend = 0;
    model.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); hairRoot.rotation.set(0, 0, 0);
    for (const k of ['L', 'R']) {
      legs[k].hip.rotation.set(0, 0, k === 'L' ? -0.02 : 0.02); legs[k].knee.rotation.set(0, 0, 0); legs[k].foot.rotation.set(0, 0, 0);
      arms[k].shoulder.rotation.set(0, 0, k === 'L' ? 0.085 : -0.085); arms[k].elbow.rotation.set(-0.24, 0, 0); arms[k].hand.rotation.set(0.08, 0, 0);
    }
  }
  // v2.7 shadow mapping: characters now cast into the player-following sun shadow map (contact blob kept as soft grounding)
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  resetPose(); update(0, 0, { speed: 0, grounded: true });
  LOFT_DETAIL = 1;
  return { group: root, rig: { root, model, body, head, arms, legs, hairRoot }, mats, update, resetPose, setVisible(v) { root.visible = v; } };
}

// ============================================================ v2.6 citizens & VANTA cast (textured faces · smooth shoulders · reference outfits)
// Outfits 0–6 = the 7 VANTA poster cast, 7–15 = street citizens (seeded pool shares these 16 faces).
const PED_OUTFITS = [
  { id: 'danny', sex: 'm', garment: 'tee', top: 0x24252b, bottom: 0x2c3244, shoe: 0xdedbd3, hair: 0x4a3020, skin: '#dba883', shortSleeve: true, print: 'M', chain: true, watch: true, build: 'm' },
  { id: 'sophia', sex: 'f', garment: 'crop', top: 0xa3243a, bottom: 0x2c3856, shoe: 0xf1ede6, hair: 0x33211a, skin: '#d6a17c', build: 'f', cropTop: true, hoops: true, bracelet: true },
  { id: 'bradley', sex: 'm', garment: 'varsity', top: 0x1b1c23, sleeve: 0xdcd7cb, shirt: 0x8f9199, bottom: 0x22252e, shoe: 0xe9e5dd, hair: 0x4a3121, skin: '#d9a680', build: 'm', print: 'A' },
  { id: 'victor', sex: 'm', garment: 'suit', top: 0x16171c, shirt: 0x7c7e84, bottom: 0x121317, shoe: 0x131313, hair: 0x1c1614, skin: '#d3a07a', build: 'm' },
  { id: 'emma', sex: 'f', garment: 'crop', top: 0xece8e1, bottom: 0x3c5b88, shoe: 0xf3f0ea, hair: 0xd8b67a, skin: '#f2c9a8', build: 'f', cropTop: true, necklace: true },
  { id: 'ryan', sex: 'm', garment: 'police', top: 0x1d2739, bottom: 0x151b28, shoe: 0x111318, hair: 0x201813, skin: '#d2a07c', build: 'm' },
  { id: 'lucas', sex: 'm', garment: 'apron', top: 0xc7cad0, bottom: 0x23262f, shoe: 0xe4e1da, hair: 0x5a3b24, skin: '#dfad8a', build: 'm', cap: true, capColor: 0x1c3358, apronColor: 0x203e66 },
  // ---- street-citizen variations (Miami / LA styles) ----
  { id: 'cit-teal', sex: 'm', garment: 'hoodie', top: 0x1f8f8a, bottom: 0x4a4d3a, shoe: 0xf0ece4, hair: 0x6b3f22, skin: '#c98c66', print: 'V', build: 'm', hood: true },
  { id: 'cit-white', sex: 'f', garment: 'crop', top: 0xf2efe8, bottom: 0x4566a0, shoe: 0xf3f0ea, hair: 0xe0c07a, skin: '#e7b592', build: 'f', cropTop: true, shorts: true, hairStyle: 'pony', print: 'V' },
  { id: 'cit-purple', sex: 'f', garment: 'crop', top: 0x7b4bd6, bottom: 0x3b3f4a, shoe: 0xece8e0, hair: 0x1c1410, skin: '#8a5a3c', build: 'f', cropTop: true, shorts: true, hairStyle: 'bun' },
  { id: 'cit-leather', sex: 'm', garment: 'leather', top: 0x1c1d22, bottom: 0x2d3242, shoe: 0x16171c, hair: 0x14100e, skin: '#e6b896', build: 'm', print: 'V' },
  { id: 'cit-varsity', sex: 'm', garment: 'varsity', top: 0x8e1f2a, sleeve: 0xe8e2d6, shirt: 0x2a2c34, bottom: 0x262a3a, shoe: 0xf0ece4, hair: 0x3c2416, skin: '#d49a76', build: 'm', print: 'A' },
  { id: 'cit-shirt', sex: 'm', garment: 'shirt', top: 0x7fb2d9, bottom: 0xb0a184, shoe: 0xdcd7cd, hair: 0x1d1612, skin: '#b87c58', build: 'm', cap: true, capColor: 0x2a4a72 },
  { id: 'cit-mustard', sex: 'f', garment: 'hoodie', top: 0xd9a02c, bottom: 0x1e2028, shoe: 0xf0ece4, hair: 0xa8542e, skin: '#f0c6a6', build: 'f', hood: true, hairStyle: 'short' },
  { id: 'cit-mint', sex: 'f', garment: 'crop', top: 0x62c9a8, bottom: 0xe9e4d8, shoe: 0xece8e0, hair: 0x171310, skin: '#9a6444', build: 'f', cropTop: true, shorts: true, hairStyle: 'bun' },
  { id: 'cit-coral', sex: 'f', garment: 'crop', top: 0xff6a5a, bottom: 0x6f8fbd, shoe: 0xf3f0ea, hair: 0x8a3f22, skin: '#dfa886', build: 'f', cropTop: true, shorts: true, hairStyle: 'curly' },
];
const CAST_HAIR = {
  danny: { style: 'messy', color: 0x4a3020 },
  sophia: { style: 'longWavy', color: 0x33211a },
  bradley: { style: 'slickVolume', color: 0x4c3322 },
  victor: { style: 'slickBack', color: 0x1d1715 },
  emma: { style: 'longSide', color: 0xd9b87c },
  ryan: { style: 'crop', color: 0x221a14 },
  lucas: { style: 'crop', color: 0x5a3b24 },
};
const CAST_INDEX = { danny: 0, sophia: 1, bradley: 2, victor: 3, emma: 4, ryan: 5, lucas: 6 };

// soft contact-shadow texture shared by all characters (radial gradient with a tight dark core)
let SHARED_CONTACT_TEX = null;
function getContactShadowTex() {
  if (SHARED_CONTACT_TEX) return SHARED_CONTACT_TEX;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 3, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.80)'); grd.addColorStop(0.30, 'rgba(0,0,0,0.56)');
  grd.addColorStop(0.62, 'rgba(0,0,0,0.24)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  SHARED_CONTACT_TEX = t; return t;
}
function addContactShadow(parent, w = 0.92, d = 0.64, y = 0.018, opacity = 0.62) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.set(w, d, 1); m.renderOrder = 1;
  parent.add(m); return m;
}
function toneHex(hex, l) { return new THREE.Color(hex).offsetHSL(0, 0, l).getHex(); }

// merge several rigid primitives (same material) into ONE BufferGeometry to cut draw calls
function mergePartsGeo(parts) {
  const pos = [], nor = [], uv = [];
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), vp = new THREE.Vector3(), vs = new THREE.Vector3();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    e.set((part.r && part.r[0]) || 0, (part.r && part.r[1]) || 0, (part.r && part.r[2]) || 0, 'YXZ');
    q.setFromEuler(e);
    vp.set(...(part.p || [0, 0, 0])); vs.set(...(part.s || [1, 1, 1]));
    m.compose(vp, q, vs);
    g.applyMatrix4(m);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    for (let i = 0; i < pa.count; i++) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      nor.push(na.getX(i), na.getY(i), na.getZ(i));
      uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

// ---- chest print / logo textures (graphic tee M logo, A varsity letter, 24/7 apron & cap badge)
const PRINT_TEX_CACHE = new Map();
function makePrintTexture(kind, bgHex, fgHex) {
  const key = kind + '|' + bgHex + '|' + fgHex;
  let t = PRINT_TEX_CACHE.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  if (kind === 'M') {
    // VanTA graphic-tee style block "MV" emblem (dark print with a faint violet edge)
    g.strokeStyle = fgHex; g.lineWidth = 26; g.lineJoin = 'round'; g.lineCap = 'square';
    g.beginPath(); g.moveTo(40, 210); g.lineTo(58, 70); g.lineTo(104, 160); g.lineTo(150, 70); g.lineTo(168, 210); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(38, 210); g.lineTo(56, 70); g.lineTo(102, 160); g.lineTo(148, 70); g.lineTo(166, 210); g.stroke();
    g.fillStyle = 'rgba(240,238,244,0.75)'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText('VANTA', 128, 60);
  } else if (kind === 'A') {
    g.fillStyle = fgHex; g.strokeStyle = 'rgba(20,20,24,0.9)'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(128, 34); g.lineTo(226, 226); g.lineTo(172, 226); g.lineTo(128, 128); g.lineTo(84, 226); g.lineTo(30, 226); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = 'rgba(160,40,48,0.9)'; g.beginPath(); g.moveTo(128, 92); g.lineTo(166, 174); g.lineTo(90, 174); g.closePath(); g.fill();
  } else if (kind === 'V') {
    g.strokeStyle = fgHex; g.lineWidth = 22; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(46, 74); g.lineTo(128, 196); g.lineTo(210, 74); g.stroke();
  } else if (kind === '247') {
    // 24/7 logo: green 2 · orange 4 · cyan 7 with a slash
    g.font = '900 128px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#57c785'; g.fillText('2', 62, 140);
    g.fillStyle = '#e8873a'; g.fillText('4', 126, 140);
    g.fillStyle = '#4aa8e0'; g.fillText('7', 190, 140);
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.moveTo(150, 60); g.lineTo(100, 200); g.stroke();
  } else if (kind === 'POLICE') {
    g.fillStyle = fgHex; g.font = '900 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('POLICE', 128, 134);
  } else if (kind === 'badge') {
    g.fillStyle = '#d9b768'; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); const b = a + Math.PI / 8; g.lineTo(128 + Math.cos(b) * 62, 128 + Math.sin(b) * 62); }
    g.closePath(); g.fill();
    g.strokeStyle = '#8a6d2a'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#f4dc96'; g.beginPath(); g.arc(128, 128, 40, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8a6d2a'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VPD', 128, 130);
  }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  PRINT_TEX_CACHE.set(key, t);
  return t;
}
function printDecal(parent, kind, bgHex, fgHex, w, h, y, z, x = 0, rx = 0, ry = 0) {
  const tex = makePrintTexture(kind, bgHex, fgHex);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.82, metalness: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
  parent.add(m); return m;
}

// ---- v2.6 hair builder (head-local: crown 0.232, eyes 0.091, chin -0.05)
function buildHair(head, style, color, opts = {}) {
  const root = new THREE.Group();
  const base = new THREE.Color(color);
  const mk = (l, s) => new THREE.MeshStandardMaterial({ color: base.clone().offsetHSL(0, 0, l).multiplyScalar(s), roughness: 0.52, metalness: 0.05, envMapIntensity: 0.62 });
  const h0 = mk(-0.035, 0.80), h1 = mk(-0.005, 0.94), h2 = mk(0.03, 1.06), h3 = mk(0.07, 1.20);
  const H = [h0, h1, h2, h3];
  const S = (x, y, z, sx, sy, sz, c = 1, rx = 0, ry = 0, rz = 0) => add(root, UNIT_SPHERE, H[c], x, y, z, rx, ry, rz, sx, sy, sz);
  const strand = (pts, r, c = 1) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, r, 6, false), H[c]));
    for (const k of [0, pts.length - 1]) add(root, UNIT_SPHERE_LO, H[c], pts[k][0], pts[k][1], pts[k][2], 0, 0, 0, r, r, r);
  };
  const cap = (sx = 1, sy = 1, sz = 1, y = 0.136, z = -0.016, c = 0) => S(0, y, z, 0.094 * sx, 0.086 * sy, 0.102 * sz, c);

  if (style === 'messy') {          // Danny — wavy tousled brown medium crop
    cap(1.02, 1.0, 1.03, 0.128, -0.018, 0);
    S(-0.030, 0.200, 0.030, 0.060, 0.045, 0.062, 2, 0.10, 0.2, 0.2);
    S(0.040, 0.198, 0.026, 0.056, 0.042, 0.060, 3, 0.12, -0.25, -0.22);
    S(0.002, 0.214, -0.010, 0.062, 0.040, 0.070, 2, 0, 0, 0);
    S(-0.062, 0.176, -0.006, 0.040, 0.046, 0.062, 1, 0.1, 0.3, 0.3);
    S(0.064, 0.176, -0.004, 0.040, 0.046, 0.062, 2, 0.1, -0.3, -0.3);
    S(0, 0.150, -0.070, 0.078, 0.070, 0.050, 1);
    // wavy fringe locks sweeping over the forehead + temple curls
    strand([[0.006, 0.212, 0.040], [-0.020, 0.196, 0.076], [-0.048, 0.172, 0.086], [-0.066, 0.142, 0.078], [-0.074, 0.116, 0.058]], 0.020, 2);
    strand([[0.016, 0.212, 0.042], [0.040, 0.196, 0.076], [0.062, 0.174, 0.082], [0.078, 0.146, 0.070], [0.084, 0.118, 0.050]], 0.019, 1);
    strand([[-0.004, 0.206, 0.058], [-0.016, 0.186, 0.090], [-0.030, 0.164, 0.098], [-0.046, 0.146, 0.090]], 0.015, 3);
    strand([[0.022, 0.204, 0.056], [0.036, 0.184, 0.088], [0.050, 0.164, 0.094], [0.058, 0.148, 0.084]], 0.014, 2);
    strand([[-0.074, 0.166, 0.026], [-0.086, 0.134, 0.036], [-0.088, 0.100, 0.034], [-0.080, 0.072, 0.022]], 0.018, 3);
    strand([[0.076, 0.166, 0.026], [0.088, 0.134, 0.036], [0.090, 0.100, 0.032], [0.082, 0.072, 0.020]], 0.017, 1);
    strand([[-0.040, 0.200, -0.050], [-0.070, 0.166, -0.078], [-0.080, 0.122, -0.084], [-0.068, 0.078, -0.076]], 0.022, 1);
    strand([[0.040, 0.200, -0.050], [0.070, 0.166, -0.078], [0.080, 0.122, -0.084], [0.068, 0.078, -0.076]], 0.022, 2);
    strand([[0.004, 0.204, -0.056], [0.000, 0.160, -0.094], [0.008, 0.112, -0.098], [-0.004, 0.068, -0.090]], 0.024, 1);
  } else if (style === 'slickVolume') {  // Bradley — brushed-back wavy brown with lift
    cap(1.0, 0.98, 1.0, 0.132, -0.016, 0);
    S(0.008, 0.206, 0.034, 0.070, 0.046, 0.066, 2, -0.18, 0.1, 0.1);
    S(-0.036, 0.204, 0.020, 0.050, 0.040, 0.060, 1, -0.15, 0.25, 0.3);
    S(0.044, 0.202, 0.016, 0.048, 0.040, 0.060, 2, -0.15, -0.25, -0.3);
    S(0.002, 0.214, -0.024, 0.066, 0.040, 0.070, 1);
    S(-0.080, 0.140, -0.014, 0.018, 0.044, 0.050, 0);
    S(0.080, 0.140, -0.014, 0.018, 0.044, 0.050, 1);
    strand([[-0.010, 0.212, 0.052], [-0.022, 0.210, 0.086], [-0.008, 0.206, 0.108]], 0.017, 3);
    strand([[0.024, 0.212, 0.050], [0.040, 0.210, 0.082], [0.052, 0.200, 0.100]], 0.016, 2);
    strand([[-0.046, 0.208, 0.030], [-0.066, 0.204, 0.052], [-0.074, 0.188, 0.070]], 0.018, 1);
    strand([[0.056, 0.208, 0.026], [0.072, 0.200, 0.046], [0.080, 0.184, 0.062]], 0.017, 2);
    strand([[-0.080, 0.110, 0.010], [-0.086, 0.076, 0.010], [-0.080, 0.050, 0.004]], 0.012, 0);
    strand([[0.080, 0.110, 0.010], [0.086, 0.076, 0.010], [0.080, 0.050, 0.004]], 0.012, 1);
  } else if (style === 'slickBack') {    // Victor — slicked-back dark hair, glossy
    for (const m of H) { m.roughness = 0.40; m.metalness = 0.10; m.envMapIntensity = 0.85; }
    cap(0.99, 0.94, 1.0, 0.132, -0.022, 0);
    S(0, 0.200, -0.014, 0.074, 0.040, 0.082, 1, -0.22, 0, 0);
    S(0, 0.186, -0.064, 0.070, 0.050, 0.052, 0, -0.35, 0, 0);
    S(-0.050, 0.190, 0.024, 0.036, 0.026, 0.052, 2, -0.25, 0.2, 0.2);
    S(0.050, 0.190, 0.024, 0.036, 0.026, 0.052, 1, -0.25, -0.2, -0.2);
    // sideburns
    S(-0.083, 0.096, 0.000, 0.010, 0.036, 0.018, 0);
    S(0.083, 0.096, 0.000, 0.010, 0.036, 0.018, 0);
    strand([[-0.024, 0.208, 0.044], [-0.030, 0.202, 0.070], [-0.042, 0.188, 0.082]], 0.014, 2);
    strand([[0.022, 0.208, 0.044], [0.030, 0.202, 0.070], [0.044, 0.188, 0.082]], 0.014, 1);
  } else if (style === 'crop') {         // Ryan / Lucas — short dark crop
    cap(0.97, 0.95, 0.99, 0.136, -0.014, 0);
    S(0.004, 0.200, 0.036, 0.066, 0.032, 0.050, 1, 0.18, 0, 0.1);
    S(-0.046, 0.188, 0.024, 0.040, 0.028, 0.046, 2, 0.12, 0.2, 0.2);
    S(0.050, 0.186, 0.022, 0.038, 0.028, 0.046, 1, 0.12, -0.2, -0.2);
    S(0, 0.146, -0.070, 0.076, 0.062, 0.046, 0);
    S(-0.082, 0.108, -0.010, 0.014, 0.040, 0.034, 0);
    S(0.082, 0.108, -0.010, 0.014, 0.040, 0.034, 0);
    strand([[-0.020, 0.204, 0.050], [-0.030, 0.194, 0.076], [-0.034, 0.180, 0.086]], 0.014, 2);
    strand([[0.022, 0.204, 0.050], [0.040, 0.194, 0.074], [0.050, 0.180, 0.082]], 0.014, 1);
    strand([[0.000, 0.204, 0.054], [0.006, 0.192, 0.080], [0.010, 0.178, 0.088]], 0.013, 3);
  } else if (style === 'longWavy' || style === 'longSide') {   // Sophia / Emma — long glossy waves
    const part = style === 'longSide' ? 1 : 0;                  // 0 = centre part, 1 = side-swept
    cap(1.0, 0.98, 1.02, 0.132, -0.016, 0);
    // smooth crown: one wide flat volume + two side swoops (no lumpy "ears")
    S(0, 0.204, 0.000, 0.082, 0.036, 0.090, 2, 0.06, 0, 0);
    S(-0.040, 0.196, 0.018, 0.048, 0.030, 0.070, 1, 0.10, 0.18, 0.20);
    S(0.042, 0.194, 0.016, 0.046, 0.030, 0.068, 2, 0.10, -0.18, -0.20);
    S(0, 0.176, -0.062, 0.090, 0.082, 0.058, 0);
    // long side curtains (temples down to the chest)
    for (const sx of [1, -1]) {
      S(sx * 0.084, 0.105, -0.024, 0.034, 0.098, 0.066, sx === 1 ? 2 : 1, 0.05, sx * 0.18, sx * 0.04);
      S(sx * 0.090, 0.014, -0.034, 0.040, 0.118, 0.062, sx === 1 ? 1 : 2, 0.05, sx * 0.12, 0);
      S(sx * 0.094, -0.094, -0.044, 0.042, 0.100, 0.052, sx === 1 ? 2 : 1, 0.10, sx * 0.10, sx * -0.04);
      S(sx * 0.086, -0.176, -0.050, 0.032, 0.072, 0.040, sx === 1 ? 3 : 2, 0.12, sx * 0.08, 0);
    }
    // back mass to the shoulder blades
    S(0, 0.058, -0.084, 0.098, 0.140, 0.044, 0);
    S(0, -0.072, -0.092, 0.104, 0.148, 0.044, 1);
    S(0, -0.196, -0.086, 0.088, 0.090, 0.038, 0);
    // face-framing wave strands emerging from under the hairline
    const lx = part ? 0.026 : 0.0;   // side part shifts the sweep
    strand([[0.004 + lx, 0.206, 0.024], [-0.020 + lx * 0.6, 0.196, 0.070], [-0.052 + lx * 0.3, 0.170, 0.086], [-0.080, 0.126, 0.070], [-0.090, 0.070, 0.046], [-0.088, 0.008, 0.036], [-0.082, -0.060, 0.028]], 0.020, 2);
    strand([[0.020 + lx * 0.4, 0.206, 0.024], [0.042, 0.196, 0.070], [0.068, 0.172, 0.084], [0.088, 0.128, 0.068], [0.094, 0.072, 0.046], [0.090, 0.010, 0.036], [0.084, -0.060, 0.028]], 0.019, 1);
    strand([[-0.004 + lx, 0.202, 0.030], [-0.014 + lx, 0.184, 0.076], [-0.028, 0.162, 0.090], [-0.040, 0.142, 0.086]], 0.012, 3);
    strand([[0.018 + lx * 0.5, 0.202, 0.030], [0.034, 0.184, 0.076], [0.048, 0.162, 0.090], [0.056, 0.144, 0.084]], 0.011, 2);
    // wavy ends flipping out
    for (const sx of [1, -1]) {
      strand([[sx * 0.090, -0.130, -0.036], [sx * 0.104, -0.174, -0.030], [sx * 0.090, -0.214, -0.020], [sx * 0.102, -0.244, -0.008]], 0.024, sx === 1 ? 2 : 1);
      strand([[sx * 0.050, -0.160, -0.090], [sx * 0.064, -0.208, -0.084], [sx * 0.050, -0.248, -0.070]], 0.026, sx === 1 ? 1 : 2);
    }
    strand([[0.0, -0.190, -0.088], [-0.006, -0.236, -0.082], [0.004, -0.266, -0.064]], 0.028, 1);
  } else if (style === 'curly') {        // citizens — curly volume
    cap(1.03, 1.0, 1.04, 0.132, -0.016, 0);
    for (const [cx2, cy2, cz2, cs, c] of [[-0.060, 0.186, 0.032, 0.042, 1], [-0.020, 0.208, 0.036, 0.046, 2], [0.026, 0.210, 0.034, 0.046, 1], [0.066, 0.188, 0.026, 0.042, 2], [-0.082, 0.146, -0.004, 0.038, 0], [0.084, 0.146, -0.004, 0.038, 1], [0.000, 0.196, -0.050, 0.056, 0], [-0.060, 0.200, -0.040, 0.044, 2], [0.062, 0.200, -0.040, 0.044, 0]]) S(cx2, cy2, cz2, cs, cs * 0.86, cs, c);
    strand([[-0.034, 0.190, 0.062], [-0.052, 0.168, 0.080], [-0.060, 0.140, 0.070]], 0.020, 2);
    strand([[0.036, 0.190, 0.062], [0.054, 0.168, 0.080], [0.062, 0.140, 0.070]], 0.020, 1);
    strand([[0.000, 0.196, 0.066], [0.008, 0.174, 0.088], [0.002, 0.152, 0.086]], 0.018, 3);
  } else if (style === 'bun') {           // citizens — hair pulled back into a bun
    cap(0.99, 0.95, 0.99, 0.134, -0.016, 0);
    S(0, 0.196, 0.020, 0.060, 0.034, 0.062, 1, 0.15, 0, 0);
    S(0, 0.168, -0.108, 0.046, 0.046, 0.046, 2);
    S(-0.082, 0.116, -0.012, 0.016, 0.046, 0.036, 0); S(0.082, 0.116, -0.012, 0.016, 0.046, 0.036, 0);
    strand([[-0.020, 0.202, 0.050], [-0.034, 0.184, 0.078], [-0.052, 0.162, 0.076]], 0.012, 2);
    strand([[0.026, 0.202, 0.048], [0.044, 0.184, 0.074], [0.062, 0.162, 0.070]], 0.012, 1);
  } else if (style === 'pony') {          // citizens — long ponytail
    cap(0.99, 0.96, 1.0, 0.134, -0.016, 0);
    S(0, 0.196, 0.022, 0.060, 0.034, 0.062, 1, 0.15, 0, 0);
    S(0, 0.110, -0.108, 0.036, 0.042, 0.032, 2);
    S(0, 0.020, -0.136, 0.042, 0.100, 0.036, 1, 0.16, 0, 0);
    S(0, -0.090, -0.150, 0.034, 0.090, 0.028, 2, 0.10, 0, 0);
    S(0, -0.176, -0.146, 0.024, 0.060, 0.020, 1, 0.06, 0, 0);
    for (const sx of [1, -1]) S(sx * 0.082, 0.118, -0.014, 0.016, 0.044, 0.036, 0);
    strand([[-0.020, 0.202, 0.052], [-0.036, 0.184, 0.078], [-0.054, 0.164, 0.074]], 0.013, 2);
    strand([[0.026, 0.202, 0.050], [0.046, 0.182, 0.074], [0.062, 0.158, 0.070]], 0.013, 1);
  } else {                                // short (default)
    cap(0.98, 0.95, 0.99, 0.136, -0.016, 0);
    S(0.004, 0.200, 0.030, 0.064, 0.032, 0.058, 1, 0.15, 0, 0.08);
    S(-0.044, 0.188, 0.024, 0.040, 0.028, 0.048, 2, 0.12, 0.2, 0.2);
    S(0.048, 0.186, 0.024, 0.040, 0.028, 0.048, 1, 0.12, -0.2, -0.2);
    S(0, 0.148, -0.068, 0.078, 0.064, 0.046, 0);
    S(-0.082, 0.108, -0.010, 0.014, 0.040, 0.034, 0); S(0.082, 0.108, -0.010, 0.014, 0.040, 0.034, 0);
    strand([[-0.020, 0.204, 0.050], [-0.030, 0.192, 0.076], [-0.036, 0.178, 0.084]], 0.013, 2);
    strand([[0.024, 0.204, 0.050], [0.040, 0.192, 0.074], [0.050, 0.178, 0.080]], 0.013, 1);
  }
  head.add(root);
  return root;
}

// ---- VANTA 24/7 cap (Lucas & citizen caps)
function buildCap(head, colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.78, metalness: 0.02 });
  const dark = new THREE.MeshStandardMaterial({ color: toneHex(colorHex, -0.05), roughness: 0.82 });
  // crown dome
  add(g, new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), mat, 0, 0.176, -0.006, 0, 0, 0, 0.094, 0.078, 0.102);
  // brim
  add(g, new THREE.CylinderGeometry(0.090, 0.094, 0.016, 20, 1, false, -1.15, 2.3), mat, 0, 0.186, 0.028, -0.16, 0, 0);
  add(g, UNIT_BOX, dark, 0, 0.176, 0.112, -0.12, 0, 0, 0.150, 0.012, 0.074);
  // button
  add(g, UNIT_SPHERE_LO, mat, 0, 0.254, -0.006, 0, 0, 0, 0.014, 0.010, 0.014);
  // 24/7 front logo
  const logo = printDecal(g, '247', '#000000', '#ffffff', 0.098, 0.044, 0.214, 0.092, 0, -0.30, 0);
  logo.material.emissive = new THREE.Color(0x111111);
  head.add(g);
  return g;
}

// ---- main humanoid builder: smooth tapered body + continuous shoulder line + textured head + hair
const matsHead = {};
export function createCitizen(outfitOrSeed = 0) {
  const o = typeof outfitOrSeed === 'object' ? outfitOrSeed : PED_OUTFITS[((outfitOrSeed % PED_OUTFITS.length) + PED_OUTFITS.length) % PED_OUTFITS.length];
  const isF = o.sex === 'f', isCast = !!o.id && CAST_FACES[o.id];
  const castId = isCast ? o.id : null;
  const faceSpec = isCast ? CAST_FACES[o.id] : {
    id: 'cit-' + o.id, sex: isF ? 'f' : 'm', skin: o.skin || '#dda784', blush: isF ? 0.24 : 0.12,
    browColor: o.hair !== undefined ? '#' + new THREE.Color(o.hair).multiplyScalar(0.55).getHexString() : '#33241a',
    browThick: isF ? 0.68 : 1.05, browArch: isF ? 0.86 : 0.34, browAngle: isF ? 0.16 : 0.08,
    iris: o.iris || '#5f4528', irisLight: o.irisLight || '#a5814f', irisDark: '#2c1d0e',
    eyeW: isF ? 52 : 50, eyeH: isF ? 24.5 : 22.5, eyeTilt: isF ? 0.2 : 0.1, lash: isF ? 1.38 : 0.86, wing: isF,
    shadowTone: isF ? '#7a4a3a' : undefined, shadowAlpha: 0.22,
    smile: isF ? 0.2 : 0.3, lipUp: isF ? 8.8 : 6.0, lipLo: isF ? 12 : 8, mouthW: isF ? 27.5 : 29.5,
    lipUpper: isF ? '#a85a5a' : '#a8756b', lipLower: isF ? '#c07472' : '#b58278',
  };
  const skinColor = faceSpec.skin;
  const skinStd = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.60, metalness: 0.0, envMapIntensity: 0.4 });
  const mat = (color, op = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.45, ...op });
  const topMat = mat(o.top, { roughness: o.garment === 'leather' ? 0.36 : o.garment === 'suit' ? 0.55 : 0.86, metalness: o.garment === 'leather' ? 0.08 : 0.02, envMapIntensity: o.garment === 'leather' ? 1.1 : 0.45 });
  const sleeveMat = mat(o.sleeve !== undefined ? o.sleeve : o.top, { roughness: o.garment === 'leather' ? 0.36 : 0.84 });
  const bottomMat = mat(o.bottom, { roughness: 0.90 });
  const bottomDark = mat(toneHex(o.bottom, -0.05), { roughness: 0.90 });
  const shoeMat = mat(o.shoe, { roughness: 0.62 });
  const shoeSole = mat(toneHex(o.shoe, 0.12), { roughness: 0.72 });
  const darkMat = mat(0x111318, { roughness: 0.62, metalness: 0.06 });
  const silverMat = mat(0xd2d7e2, { roughness: 0.22, metalness: 0.92, envMapIntensity: 1.35 });
  const goldMat = mat(0xd8bd6a, { roughness: 0.28, metalness: 0.86, envMapIntensity: 1.3 });
  const shirtMat = o.shirt !== undefined ? mat(o.shirt, { roughness: 0.84 }) : mat(0xe8e5df, { roughness: 0.86 });

  const root = new THREE.Group();
  const model = new THREE.Group(); root.add(model);
  const hipY = 0.9;
  const buildF = isF;
  const hipX = buildF ? 0.084 : 0.089;
  const thighR = buildF ? [0.078, 0.062] : [0.088, 0.072];
  const calfR = buildF ? [0.060, 0.050] : [0.070, 0.058];
  const legTopMat = o.shorts ? skinStd : bottomMat;
  const legLowMat = o.shorts ? skinStd : bottomMat;

  // ---------------- legs (hip y=0.9) + shoes
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    if (o.shorts) {
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(thighR[0] + 0.008, thighR[0] + 0.004, 0.30, 14), p: [0, -0.15, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.292, 0], s: [thighR[0] + 0.002, 0.055, thighR[0] + 0.002] },
      ]), bottomMat, 0, 0, 0);
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(thighR[1], calfR[0], 0.30, 14), p: [0, -0.40, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.395, 0], s: [thighR[1], calfR[0] + 0.004, thighR[1]] },
        { geo: new THREE.CylinderGeometry(calfR[0], calfR[1], 0.24, 14), p: [0, -0.62, 0] },
      ]), skinStd, 0, 0, 0);
    } else {
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(thighR[0], thighR[1], 0.39, 16), p: [0, -0.195, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.39, 0], s: [thighR[1] + 0.004, 0.068, thighR[1] + 0.004] },
        { geo: new THREE.CylinderGeometry(thighR[1] + 0.002, calfR[0], 0.30, 16), p: [0, -0.52, 0] },
        { geo: new THREE.CylinderGeometry(calfR[0], calfR[1] + 0.008, 0.16, 16), p: [0, -0.72, 0] },
        { geo: new THREE.CylinderGeometry(calfR[1] + 0.012, calfR[1] + 0.016, 0.034, 16), p: [0, -0.795, 0] },
      ]), bottomMat, 0, 0, 0);
      // knee crease / cargo pocket hint on jeans
      if (o.garment === 'crop' || o.garment === 'tee' || o.garment === 'varsity' || o.garment === 'apron') {
        add(hip, UNIT_BOX, bottomDark, side * 0.058, -0.20, 0.012, 0, 0.05, side * -0.04, 0.016, 0.12, 0.10);
        add(hip, UNIT_BOX, bottomDark, side * 0.060, -0.132, 0.012, 0, 0.05, side * -0.04, 0.018, 0.032, 0.105);
      }
    }
    // ankle + sneaker/boot (sole bottom at y = 0)
    const legY = -0.812;
    if (o.garment === 'police' || o.garment === 'suit' || o.garment === 'leather') {
      // boot / dress shoe
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(0.052, 0.058, 0.11, 14), p: [0, legY + 0.02, -0.01] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.856, 0.145], s: [0.050, 0.036, 0.066] },
      ]), mat(o.garment === 'suit' ? 0x131313 : 0x18191e, { roughness: 0.42, metalness: 0.12 }), 0, 0, 0);
      add(hip, mergePartsGeo([
        { geo: UNIT_BOX, p: [0, -0.862, 0.045], s: [0.104, 0.070, 0.232] },
        { geo: UNIT_BOX, p: [0, -0.858, -0.048], s: [0.098, 0.080, 0.070] },
      ]), mat(0x14151a, { roughness: 0.5 }), 0, 0, 0);
    } else {
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(0.038, 0.044, 0.06, 10), p: [0, legY, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.845, 0.162], s: [0.048, 0.032, 0.052] },
      ]), skinStd, 0, 0, 0);
      add(hip, mergePartsGeo([
        { geo: UNIT_BOX, p: [0, -0.850, 0.050], s: [0.098, 0.066, 0.232] },
        { geo: UNIT_BOX, p: [0, -0.850, -0.042], s: [0.094, 0.078, 0.068] },
      ]), shoeMat, 0, 0, 0);
      add(hip, mergePartsGeo([
        { geo: UNIT_BOX, p: [0, -0.884, 0.054], s: [0.104, 0.026, 0.248] },
        { geo: UNIT_BOX, p: [0, -0.806, 0.034], r: [0.2, 0, 0], s: [0.058, 0.007, 0.014] },
        { geo: UNIT_BOX, p: [0, -0.806, 0.062], r: [0.2, 0, 0], s: [0.058, 0.007, 0.014] },
        { geo: UNIT_BOX, p: [0, -0.806, 0.090], r: [0.2, 0, 0], s: [0.054, 0.007, 0.014] },
      ]), shoeSole, 0, 0, 0);
    }
    legs[key] = hip;
  }
  // pelvis / hip block (smooth loft, bridges thighs to torso)
  const pelvisMat = o.cropTop ? bottomMat : bottomMat;
  const pelvisRings = buildF
    ? [{ y: 0.735, rx: 0.132, rz: 0.084 }, { y: 0.800, rx: 0.146, rz: 0.092 }, { y: 0.870, rx: 0.148, rz: 0.094 }, { y: 0.930, rx: 0.140, rz: 0.090 }, { y: 0.965, rx: 0.132, rz: 0.086 }]
    : [{ y: 0.735, rx: 0.140, rz: 0.090 }, { y: 0.800, rx: 0.152, rz: 0.096 }, { y: 0.870, rx: 0.154, rz: 0.098 }, { y: 0.930, rx: 0.148, rz: 0.095 }, { y: 0.965, rx: 0.140, rz: 0.090 }];
  add(model, buildLoft(pelvisRings, 22), pelvisMat, 0, 0, 0);
  // belt / waistband (visible on low-rise jeans & tucked shirts)
  if (o.cropTop || o.garment === 'police' || o.garment === 'varsity') {
    add(model, new THREE.CylinderGeometry(buildF ? 0.140 : 0.146, buildF ? 0.144 : 0.150, 0.038, 22, 1, true), mat(0x16171c, { roughness: 0.55 }), 0, 0.936, 0, 0, 0, 0, 1, 1, 0.64);
    add(model, UNIT_BOX, silverMat, 0, 0.936, buildF ? 0.090 : 0.094, 0, 0, 0, 0.036, 0.028, 0.010);
    if (o.garment === 'police') { // duty belt pouches
      for (const sx of [1, -1]) add(model, UNIT_BOX, darkMat, sx * 0.105, 0.930, 0.062, 0, sx * 0.5, 0, 0.050, 0.062, 0.034);
    }
  }

  // ---------------- torso: one continuous tapered loft (waist → chest → shoulder → neck base)
  const body = new THREE.Group(); body.position.set(0, hipY, 0); model.add(body);
  const TR = (y, rx, rz, cz) => ({ y, rx, rz, cz: cz || 0 });
  const shW = buildF ? 0.176 : 0.196, chR = buildF ? 0.162 : 0.178, waR = buildF ? 0.116 : 0.130;
  const torsoRings = buildF ? [
    TR(-0.085, 0.130, 0.086), TR(-0.010, 0.118, 0.080), TR(0.060, 0.116, 0.078), TR(0.140, 0.128, 0.086),
    TR(0.230, 0.150, 0.098, 0.004), TR(0.320, chR, 0.108, 0.006), TR(0.395, shW, 0.102, 0.002),
    TR(0.440, shW + 0.008, 0.096), TR(0.475, shW - 0.022, 0.090), TR(0.505, 0.112, 0.078), TR(0.530, 0.078, 0.066), TR(0.552, 0.058, 0.056),
  ] : [
    TR(-0.085, 0.140, 0.092), TR(-0.010, 0.130, 0.088), TR(0.060, 0.128, 0.086), TR(0.140, 0.140, 0.094),
    TR(0.240, 0.160, 0.104), TR(0.330, chR, 0.112, 0.004), TR(0.400, shW, 0.110, 0.002),
    TR(0.445, shW + 0.006, 0.104), TR(0.480, shW - 0.024, 0.096), TR(0.510, 0.118, 0.082), TR(0.534, 0.082, 0.068), TR(0.556, 0.060, 0.058),
  ];
  const skinTorso = buildLoft(torsoRings, 26, { uvU: 2, uvV: 2 });
  const garment = o.garment;

  if (garment === 'crop') {
    // bare midriff & shoulders: whole torso in skin, then the crop top shell + straps
    add(body, skinTorso, skinStd, 0, 0, 0);
    const topRings = buildF ? [
      TR(0.235, 0.156, 0.104, 0.004), TR(0.275, 0.166, 0.112, 0.006), TR(0.330, 0.168, 0.113, 0.006), TR(0.385, 0.172, 0.110, 0.004), TR(0.425, 0.176, 0.104, 0.002),
    ] : [];
    add(body, buildLoft(topRings, 28, { uvU: 2, uvV: 1.2 }), topMat, 0, 0, 0);
    // scoop neckline & straps
    if (o.cropTop) {
      for (const sx of [1, -1]) {
        addBeam(body, [sx * 0.052, 0.420, 0.092], [sx * 0.088, 0.492, 0.020], 0.030, 0.010, topMat);
        addBeam(body, [sx * 0.088, 0.492, 0.020], [sx * 0.078, 0.482, -0.058], 0.028, 0.010, topMat);
      }
      if (o.id === 'emma') { // tank: broader straps & higher neckline panel
        add(body, buildLoft([TR(0.360, 0.164, 0.112, 0.004), TR(0.420, 0.170, 0.108, 0.003), TR(0.450, 0.150, 0.096, 0.002)], 26, { uvU: 2, uvV: 1 }), topMat, 0, 0, 0);
      }
      if (o.id === 'sophia') { // bra-style top: slim halter & underbust band
        add(body, new THREE.TorusGeometry(0.150, 0.006, 6, 26), topMat, 0, 0.250, 0.004, Math.PI / 2, 0, 0, 1, 1, 0.70);
      }
    }
  } else {
    add(body, skinTorso, skinStd, 0, 0, 0);  // skin under-layer (shows at open collars / hem)
  }

  if (garment === 'tee' || garment === 'hoodie' || garment === 'shirt' || garment === 'leather') {
    // main garment shell: slightly oversized over the torso loft
    const gR = torsoRings.map((r) => ({ ...r, rx: r.rx + (r.y < 0.48 ? 0.012 : 0.006), rz: r.rz + (r.y < 0.48 ? 0.010 : 0.005) }));
    // hem hangs below the waist for untucked tees/hoodies
    gR[0] = { ...gR[0], y: -0.115 - (garment === 'tee' ? 0.035 : 0.0) };
    add(body, buildLoft(gR, 26, { uvU: 2, uvV: 2 }), topMat, 0, 0, 0);
    if (garment === 'tee' && o.print) printDecal(body, o.print, '#' + new THREE.Color(o.top).getHexString(), '#8f7bd8', 0.17, 0.19, 0.300, 0.119, 0, -0.05, 0);
    if (garment === 'hoodie') {
      add(body, UNIT_SPHERE_LO, topMat, 0, 0.500, -0.090, 0.20, 0, 0, 0.106, 0.070, 0.070);
      add(body, buildLoft([TR(0.470, 0.108, 0.086), TR(0.520, 0.094, 0.076), TR(0.560, 0.082, 0.068)], 20, { open: true, gap: 0.9, uvU: 2 }), topMat, 0, 0, 0);
      add(body, UNIT_BOX, mat(toneHex(o.top, 0.05)), 0, 0.170, 0.113, 0, 0, 0, 0.150, 0.110, 0.020); // kangaroo pocket
      for (const sx of [1, -1]) addBeam(body, [sx * 0.030, 0.500, 0.092], [sx * 0.036, 0.360, 0.118], 0.008, 0.008, mat(0xe6e2dc), new THREE.CylinderGeometry(0.004, 0.004, 1, 6));
    }
    if (garment === 'shirt') {
      // collar + button placket
      for (const sx of [1, -1]) add(body, UNIT_BOX, mat(toneHex(o.top, 0.12)), sx * 0.040, 0.512, 0.050, 0.15, sx * 0.5, sx * -0.35, 0.050, 0.022, 0.052);
      add(body, UNIT_BOX, mat(toneHex(o.top, 0.10)), 0, 0.290, 0.113, 0, 0, 0, 0.016, 0.42, 0.008);
      for (const yy of [0.20, 0.28, 0.36, 0.44]) add(body, UNIT_SPHERE_LO, mat(0x22242a), 0, yy, 0.118, 0, 0, 0, 0.008, 0.008, 0.006);
    }
    if (garment === 'leather') {
      add(body, buildLoft([TR(0.440, 0.208, 0.112), TR(0.482, 0.194, 0.104), TR(0.515, 0.130, 0.088), TR(0.545, 0.088, 0.072)], 22, { open: true, gap: 0.32, uvU: 2 }), topMat, 0, 0, 0);
      add(body, UNIT_BOX, silverMat, 0, 0.27, 0.120, 0, 0, 0, 0.012, 0.46, 0.008);
      for (const sx of [1, -1]) add(body, UNIT_BOX, darkMat, sx * 0.062, 0.400, 0.114, 0, 0, sx * 0.35, 0.052, 0.15, 0.012);
    }
  } else if (garment === 'varsity') {
    // varsity jacket: dark body shell, cream sleeves, striped ribbed collar/hem, snaps, letter patch
    const gR = torsoRings.map((r) => ({ ...r, rx: r.rx + 0.014, rz: r.rz + 0.011 }));
    gR[0] = { ...gR[0], y: -0.095 };
    add(body, buildLoft(gR, 28, { uvU: 2, uvV: 2 }), topMat, 0, 0, 0);
    add(body, new THREE.CylinderGeometry(0.196, 0.200, 0.052, 24, 1, true), mat(0x1a1b21, { roughness: 0.88 }), 0, 0.012, 0, 0, 0, 0, 1, 1, 0.54); // ribbed hem
    add(body, UNIT_BOX, mat(0xdcd7cb), 0, 0.012, 0.108, 0, 0, 0, 0.10, 0.020, 0.012); // hem stripe
    add(body, buildLoft([TR(0.486, 0.150, 0.096), TR(0.520, 0.116, 0.084), TR(0.545, 0.090, 0.072)], 22, { open: true, gap: 0.34 }), mat(0xe4dfd4, { roughness: 0.86 }), 0, 0, 0); // striped collar
    for (const sx of [1, -1]) add(body, UNIT_BOX, mat(0x1c1d23), sx * 0.075, 0.520, 0.070, 0.1, sx * 0.4, sx * -0.2, 0.030, 0.022, 0.060);
    // grey tee under the open collar
    add(body, buildLoft([TR(0.430, 0.080, 0.060), TR(0.500, 0.072, 0.054)], 18), shirtMat, 0, 0, 0.020);
    // letter patch on the left chest
    printDecal(body, o.print || 'A', '#' + new THREE.Color(o.top).getHexString(), '#e9e4d8', 0.086, 0.105, 0.345, 0.115, 0.094, 0, 0.34);
    printDecal(body, o.print || 'A', '#' + new THREE.Color(o.top).getHexString(), '#e9e4d8', 0.19, 0.21, 0.330, -0.128, 0, 0, Math.PI); // big back letter
    add(body, UNIT_BOX, mat(0xdad5c9), 0, 0.300, 0.126, 0, 0, 0, 0.012, 0.42, 0.008); // snap placket
    for (const yy of [0.16, 0.25, 0.34, 0.43]) add(body, UNIT_SPHERE_LO, silverMat, 0, yy, 0.130, 0, 0, 0, 0.008, 0.008, 0.005);
  } else if (garment === 'suit') {
    // suit jacket + wide open grey shirt collar
    const gR = torsoRings.map((r) => ({ ...r, rx: r.rx + 0.012, rz: r.rz + 0.011 }));
    gR[0] = { ...gR[0], y: -0.10 };
    add(body, buildLoft(gR.slice(0, gR.length - 1), 28, { uvU: 2, uvV: 2 }), topMat, 0, 0, 0);
    // shirt front V (grey) + open collar wings
    add(body, buildLoft([TR(0.300, 0.060, 0.086), TR(0.400, 0.070, 0.094), TR(0.480, 0.078, 0.086), TR(0.520, 0.070, 0.072)], 18), shirtMat, 0, 0, 0);
    for (const sx of [1, -1]) {
      add(body, UNIT_BOX, shirtMat, sx * 0.050, 0.505, 0.052, 0.18, sx * 0.55, sx * -0.42, 0.060, 0.028, 0.060); // collar wing
      // lapel
      addBeam(body, [sx * 0.095, 0.500, 0.070], [sx * 0.028, 0.360, 0.118], 0.056, 0.018, mat(toneHex(o.top, -0.03)));
      addBeam(body, [sx * 0.028, 0.360, 0.118], [sx * 0.010, 0.120, 0.116], 0.030, 0.014, mat(toneHex(o.top, -0.03)));
    }
    for (const yy of [0.20, 0.32]) add(body, UNIT_SPHERE_LO, mat(0x2a2b30), -0.006, yy, 0.122, 0, 0, 0, 0.010, 0.010, 0.006);
    add(body, UNIT_SPHERE_LO, silverMat, -0.028, 0.470, 0.104, 0, 0, 0, 0.006, 0.006, 0.004); // lapel pin
  } else if (garment === 'police') {
    // navy uniform + black tactical vest, POLICE patch, gold badge, radio
    add(body, buildLoft(torsoRings.map((r) => ({ ...r, rx: r.rx + 0.006, rz: r.rz + 0.005 })), 26, { uvU: 2, uvV: 2 }), topMat, 0, 0, 0);
    add(body, buildLoft([TR(0.490, 0.130, 0.092), TR(0.528, 0.098, 0.080), TR(0.552, 0.078, 0.068)], 22), topMat, 0, 0, 0); // collar
    // vest shell (rounded box via loft)
    const vestRings = [TR(0.150, 0.166, 0.118), TR(0.260, 0.180, 0.126), TR(0.370, 0.186, 0.126), TR(0.445, 0.180, 0.118), TR(0.468, 0.150, 0.100)];
    add(body, buildLoft(vestRings, 26, { uvU: 2, uvV: 1.6 }), mat(0x101215, { roughness: 0.72, metalness: 0.05 }), 0, 0, 0);
    // pouches
    for (let k = 0; k < 3; k++) add(body, UNIT_BOX, mat(0x1a1c21, { roughness: 0.74 }), -0.085 + k * 0.085, 0.190, 0.126, 0, 0, 0, 0.072, 0.095, 0.028);
    add(body, UNIT_BOX, mat(0x17191d), 0, 0.345, 0.128, 0, 0, 0, 0.26, 0.016, 0.012);
    // POLICE patch (left chest) + gold badge (right chest)
    printDecal(body, 'POLICE', '#000000', '#f2f4f6', 0.120, 0.040, 0.352, 0.1245, -0.076, 0, -0.36);
    printDecal(body, 'badge', '#000000', '#ffffff', 0.062, 0.066, 0.392, 0.120, 0.080, 0, 0.36);
    // shoulder radio + antenna
    add(body, UNIT_BOX, darkMat, 0.165, 0.440, 0.070, 0, 0.25, 0.2, 0.042, 0.100, 0.036);
    addBeam(body, [0.192, 0.470, 0.060], [0.204, 0.560, 0.050], 0.010, 0.010, darkMat, new THREE.CylinderGeometry(0.005, 0.005, 1, 6));
    add(body, buildLoft([TR(0.468, 0.194, 0.112), TR(0.490, 0.170, 0.100)], 22, { open: true, gap: 0.55 }), mat(0x15171c), 0, 0, 0); // vest shoulder yoke
  } else if (garment === 'apron') {
    // grey shirt + navy 24/7 apron with straps & logo
    add(body, buildLoft(torsoRings.map((r) => ({ ...r, rx: r.rx + 0.008, rz: r.rz + 0.006 })), 26, { uvU: 2, uvV: 2 }), topMat, 0, 0, 0);
    for (const sx of [1, -1]) add(body, UNIT_BOX, mat(toneHex(o.top, 0.10)), sx * 0.044, 0.512, 0.048, 0.15, sx * 0.55, sx * -0.35, 0.052, 0.024, 0.052);
    add(body, UNIT_BOX, mat(toneHex(o.top, 0.10)), 0, 0.280, 0.114, 0, 0, 0, 0.014, 0.42, 0.008);
    const apronMat = mat(o.apronColor || 0x203e66, { roughness: 0.86 });
    add(body, buildLoft([TR(0.110, 0.160, 0.117), TR(0.260, 0.176, 0.124), TR(0.400, 0.172, 0.116), TR(0.430, 0.150, 0.104)], 24, { open: true, gap: 0.55, uvU: 2, uvV: 1.4 }), apronMat, 0, 0, 0);
    for (const sx of [1, -1]) addBeam(body, [sx * 0.085, 0.420, 0.104], [sx * 0.105, 0.505, 0.022], 0.026, 0.012, apronMat);
    addBeam(body, [0.105, 0.505, 0.022], [0.070, 0.470, -0.070], 0.024, 0.012, apronMat);
    addBeam(body, [-0.105, 0.505, 0.022], [-0.070, 0.470, -0.070], 0.024, 0.012, apronMat);
    printDecal(body, '247', '#000000', '#ffffff', 0.135, 0.070, 0.305, 0.128, 0, 0, 0);
    add(body, UNIT_BOX, mat(0xd9dbde), -0.090, 0.385, 0.111, 0, -0.45, 0.05, 0.072, 0.026, 0.008); // name tag
  }

  // ---------------- arms: smooth sleeve head blended into the shoulder (no ball joints) + elbow pivot
  const arms = {};
  const armR = buildF ? [0.046, 0.040, 0.034] : [0.056, 0.048, 0.040];
  const shoulderX = shW - (buildF ? 0.014 : 0.016);
  const shoulderY = buildF ? 0.462 : 0.458;
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const sh = new THREE.Group(); sh.position.set(side * shoulderX, shoulderY, 0); body.add(sh);
    // what covers upper arm / forearm
    let upperMat = sleeveMat, foreMat = sleeveMat, hand = skinStd;
    if (garment === 'crop') { upperMat = skinStd; foreMat = skinStd; }
    if (garment === 'tee' && o.shortSleeve) { foreMat = skinStd; }
    if (garment === 'apron') { foreMat = skinStd; }
    if (garment === 'leather') { upperMat = topMat; foreMat = topMat; }
    const upperLen = 0.255, foreLen = 0.245;
    // sleeve head: flattened ellipsoid the same radius as the sleeve → continues the torso shoulder slope
    add(sh, UNIT_SPHERE, upperMat, -side * 0.008, 0.004, 0, 0, 0, 0, armR[0] + 0.006, armR[0] * 0.72, armR[0] + 0.010);
    add(sh, new THREE.CylinderGeometry(armR[0] + 0.004, armR[1], upperLen, 16), upperMat, 0, -upperLen / 2, 0);
    if (garment === 'tee' && o.shortSleeve) add(sh, new THREE.CylinderGeometry(armR[1] + 0.008, armR[1] + 0.008, 0.030, 16), upperMat, 0, -upperLen + 0.012, 0); // sleeve hem
    if (garment === 'varsity') { add(sh, new THREE.CylinderGeometry(0.048, 0.050, 0.040, 16), mat(0x1c1d23), 0, -upperLen + 0.004, 0); add(sh, UNIT_BOX, mat(0xdcd7cb), 0, -upperLen + 0.004, 0.046, 0, 0, 0, 0.085, 0.014, 0.012); }
    const elbow = new THREE.Group(); elbow.position.set(0, -upperLen, 0); sh.add(elbow);
    add(elbow, UNIT_SPHERE_LO, upperMat, 0, 0, 0, 0, 0, 0, armR[1] + 0.002, armR[1] + 0.002, armR[1] + 0.002);
    add(elbow, new THREE.CylinderGeometry(armR[1], armR[2], foreLen, 16), foreMat, 0, -foreLen / 2, 0);
    if (o.watch && side === 1) { // left wrist watch (Danny & cops)
      add(elbow, new THREE.CylinderGeometry(armR[2] + 0.006, armR[2] + 0.007, 0.028, 16, 1, true), mat(0x15161b, { roughness: 0.35, metalness: 0.7 }), 0, -foreLen + 0.022, 0);
      add(elbow, UNIT_BOX, silverMat, 0.010, -foreLen + 0.022, armR[2] + 0.006, 0, 0, 0, 0.028, 0.028, 0.010);
      add(elbow, UNIT_BOX, mat(0x0c0e14, { roughness: 0.2 }), 0.010, -foreLen + 0.022, armR[2] + 0.011, 0, 0, 0, 0.022, 0.022, 0.004);
    }
    if (o.bracelet && side === -1) add(elbow, new THREE.TorusGeometry(armR[2] + 0.007, 0.006, 6, 14), goldMat, 0, -foreLen + 0.04, 0, Math.PI / 2, 0, 0);
    // hand: palm + fingers + thumb
    const handG = new THREE.Group(); handG.position.set(0, -foreLen - 0.012, 0); elbow.add(handG);
    add(handG, UNIT_SPHERE, hand, 0, -0.040, 0.002, 0.04, 0, 0, 0.030, 0.044, 0.019);
    for (const [fx, fy, fl, curl] of [[-0.0225, -0.090, 0.030, 0.34], [-0.0075, -0.097, 0.036, 0.24], [0.0078, -0.095, 0.035, 0.24], [0.0225, -0.087, 0.030, 0.36]]) {
      add(handG, new THREE.CapsuleGeometry(0.0082, fl, 4, 8), hand, fx * side, fy, 0.007, -curl, 0, 0);
    }
    add(handG, new THREE.CapsuleGeometry(0.0095, 0.024, 4, 8), hand, -side * 0.029, -0.050, 0.012, 0.15, 0, side * 0.72);
    sh.rotation.z = side * 0.06;
    arms[key] = { sh, elbow, hand: handG };
  }

  // ---------------- neck + head + hair
  add(body, new THREE.CylinderGeometry(0.048, 0.056, 0.115, 14), garment === 'suit' ? skinStd : skinStd, 0, 0.565, 0.004);
  if (castId === 'bradley') {
    // neck tattoo: dark script marks on the wearer's right side of the neck (+X = his right)
    const ink = mat(0x2c2f38, { roughness: 0.8 });
    add(body, UNIT_BOX, ink, 0.046, 0.585, 0.014, 0, 0.5, 0.2, 0.026, 0.056, 0.014);
    addBeam(body, [0.050, 0.612, 0.020], [0.036, 0.560, 0.030], 0.007, 0.006, ink);
    addBeam(body, [0.036, 0.560, 0.030], [0.052, 0.540, 0.018], 0.006, 0.006, ink);
    addBeam(body, [0.046, 0.590, 0.022], [0.058, 0.575, 0.010], 0.006, 0.006, ink);
    add(body, UNIT_SPHERE_LO, ink, 0.042, 0.548, 0.030, 0, 0, 0, 0.009, 0.009, 0.006);
  }
  const head = new THREE.Group(); head.position.set(0, 0.594, 0.006); body.add(head);
  {
    const hd = buildHead(faceSpec, { segs: Math.round(36 * LOFT_DETAIL) });
    head.add(hd.group);
    matsHead.skinMat = hd.skinMat;
  }
  const hairSpec = castId ? CAST_HAIR[castId] : { style: o.hairStyle || (isF ? 'longWavy' : (o.cap ? 'crop' : 'short')), color: o.hair };
  const hairRoot = buildHair(head, hairSpec.style, hairSpec.color, o);
  // accessories
  if (o.cap) buildCap(head, o.capColor || 0x1c3358);
  if (o.hoops) for (const sx of [1, -1]) add(head, new THREE.TorusGeometry(0.021, 0.0036, 6, 14), silverMat, sx * 0.086, 0.060, 0.002, 0, Math.PI / 2, 0.08);
  if (o.chain) add(body, new THREE.TorusGeometry(0.070, 0.0044, 6, 22), silverMat, 0, 0.510, 0.018, Math.PI / 2 + 0.62, 0, 0);
  if (o.necklace) add(body, new THREE.TorusGeometry(0.056, 0.0030, 6, 20), goldMat, 0, 0.512, 0.028, Math.PI / 2 + 0.58, 0, 0);

  // soft contact shadow (grounds the character)
  const shadow = addContactShadow(model, 0.98, 0.68, 0.016, 0.66);

  let phase = (typeof o.id === 'string' ? o.id.charCodeAt(o.id.length - 1) : 0) * 0.7;
  let armOverride = null;
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } }); // v2.7: citizens/cast NPCs cast real sun shadows
  return {
    group: root, model, body, head, arms, legs, hairRoot, cast: o, face: faceSpec, shadow,
    setPose(fn) { armOverride = fn; },
    update(dt, speed = 0, knocked = 0) {
      if (knocked > 0) { model.rotation.x = Math.min(Math.PI / 2, (1 - knocked / 2.2) * Math.PI * 0.55); model.position.y = 0; return; }
      model.rotation.x = 0;
      const moving = speed > 0.05;
      if (moving) phase += dt * (4.4 + speed * 1.05);
      const amp = moving ? Math.min(0.55, 0.26 + speed * 0.12) : 0;
      const s = Math.sin(phase);
      legs.L.rotation.x = -s * amp; legs.R.rotation.x = s * amp;
      model.position.y = moving ? Math.abs(Math.cos(phase)) * 0.014 : 0;
      body.rotation.y = moving ? -s * 0.04 : 0;
      body.rotation.x = 0.02 + (moving ? 0.03 : Math.sin(phase * 0.4) * 0.004);
      if (armOverride) { armOverride(arms, dt, moving, s, amp); return; }
      arms.L.sh.rotation.x = s * amp * 0.9; arms.L.sh.rotation.z = 0.06;
      arms.R.sh.rotation.x = -s * amp * 0.9; arms.R.sh.rotation.z = -0.06;
      arms.L.elbow.rotation.x = -0.16 - (moving ? Math.max(0, -s) * 0.35 : 0);
      arms.R.elbow.rotation.x = -0.16 - (moving ? Math.max(0, s) * 0.35 : 0);
      arms.L.hand.rotation.x = 0.05; arms.R.hand.rotation.x = 0.05;
    },
  };
}
export function createPedestrian(seed = 0) {
  const idx = ((seed % PED_OUTFITS.length) + PED_OUTFITS.length) % PED_OUTFITS.length;
  return createCitizen(PED_OUTFITS[idx]);
}

// ============================================================ VANTA cast — dedicated 3D city NPCs (reference-accurate outfits & poses)
export function createCastNpc(id) {
  const idx = CAST_INDEX[id] !== undefined ? CAST_INDEX[id] : 0;
  LOFT_DETAIL = 1.5; // v2.8: the 7 cast members use the high-detail loft/head segmentation
  const p = createCitizen(PED_OUTFITS[idx]);
  LOFT_DETAIL = 1;
  p.group.name = 'castNpc-' + id;
  p.model.scale.setScalar(1.045);
  if (id === 'danny') {
    // poster pose: arms crossed over the chest, relaxed stance
    p.setPose((arms, dt) => {
      arms.R.sh.rotation.set(-0.55, 0.0, 0.30); arms.R.elbow.rotation.set(0.0, -0.35, 1.95);
      arms.L.sh.rotation.set(-0.51, 0.0, -0.30); arms.L.elbow.rotation.set(0.0, 0.35, -1.95);
      arms.L.hand.rotation.set(0.10, 0, 0.10); arms.R.hand.rotation.set(0.10, 0, -0.10);
    });
    // tattoo sleeve hint on his right forearm + chain pendant
    const ink = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.8 });
    for (let k = 0; k < 3; k++) add(p.arms.R.elbow, UNIT_BOX, ink, -0.030, -0.10 - k * 0.035, 0.020 - k * 0.004, 0.2, 0.5, 0.2, 0.032, 0.010, 0.010);
  } else if (id === 'sophia') {
    // low-rise jeans chain + belly piercing hint
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8bd6a, roughness: 0.3, metalness: 0.85 });
    add(p.body, new THREE.TorusGeometry(0.140, 0.005, 6, 22, Math.PI * 0.6), gold, 0.020, 0.030, 0.086, Math.PI / 2 - 0.12, 0, 0.35);
  } else if (id === 'victor') {
    // pocket square + link cuff
    add(p.body, UNIT_BOX, new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.8 }), 0.086, 0.352, 0.120, 0, 0, 0.18, 0.040, 0.022, 0.008);
  } else if (id === 'ryan') {
    // duty cap? poster shows bare short hair; add collar mic + cuff stripes
    add(p.body, UNIT_BOX, new THREE.MeshStandardMaterial({ color: 0x12141a }), -0.062, 0.500, 0.070, 0.1, -0.2, 0.15, 0.026, 0.030, 0.020);
  } else if (id === 'lucas') {
    // rolled sleeves cuff on the light shirt
    for (const key of ['L', 'R']) add(p.arms[key].elbow, new THREE.CylinderGeometry(0.050, 0.052, 0.036, 16), new THREE.MeshStandardMaterial({ color: 0xb7bac1, roughness: 0.86 }), 0, -0.075, 0);
  }
  return p;
}
