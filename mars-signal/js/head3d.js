// v3 procedural 3D crew heads — every face is sculpted in code (deformed sphere + modelled
// eyes / lids / brows / nose / lips / ears / hair), replacing the flat portrait-in-helmet stickers.
// Each crew member gets their own skull proportions, skin tone, eye colour, brows and 3D hairstyle,
// plus periodic eye-blinking animation.  Local origin = head centre; +Z = face forward.
import * as THREE from '../vendor/three.module.min.js';
import { clamp01, smooth, mix } from './textures.js?v=3.1';
import { ellipsoid, sweepTube } from './shape.js?v=3.1';
import { irisTexture, hairTexture } from './suit_tex.js?v=3.1';

const R = 0.074; // skull base radius

export const HEAD_PROFILES = [
  { // 1 · ELENA VOSS — fair, ash-blonde swept side-part
    skin: [238, 208, 191], blush: [230, 142, 134], lip: 0xb56c72, iris: '#6c93ac', browColor: 0x97795a,
    hairColor: 0x8a7150, hair: 'elena', scaleX: 0.925, jawTaper: 0.27, cheek: 0.042, chin: 0.05, brow: 0.012, tear: 0.4, jawLen: 0.3,
    browR: 0.0031, browArch: 0.0065, lipScale: 0.74
  },
  { // 2 · CLARA VANCE — porcelain, long dark-brown straight hair, hazel-grey eyes
    skin: [240, 218, 205], blush: [224, 142, 138], lip: 0xac6069, iris: '#6c8668', browColor: 0x43301f,
    hairColor: 0x3a2a21, hair: 'clara', scaleX: 0.915, jawTaper: 0.26, cheek: 0.044, chin: 0.046, brow: 0.008, tear: 0.3, jawLen: 0.28,
    browR: 0.0038, browArch: 0.0075, lipScale: 0.76
  },
  { // 3 · LEO BRIGHT — fair, ash / light-brown wavy short hair, sharp jaw, pale blue-grey eyes
    skin: [234, 210, 195], blush: [224, 146, 130], lip: 0xa6685f, iris: '#7fa4bc', browColor: 0x6d553e,
    hairColor: 0x5e4b3a, hair: 'leo', scaleX: 0.95, jawTaper: 0.185, cheek: 0.032, chin: 0.058, brow: 0.03, tear: 0.0, jawLen: 0.40,
    browR: 0.0038, browArch: 0.005, lipScale: 0.78
  },
  { // 4 · ADRIAN COLE — warm tanned skin, voluminous dark-brown curls, dark eyes, strong brows
    skin: [194, 146, 110], blush: [172, 102, 78], lip: 0x87564a, iris: '#3f2a1c', browColor: 0x241811,
    hairColor: 0x2c1e15, hair: 'adrian', scaleX: 0.97, jawTaper: 0.195, cheek: 0.04, chin: 0.062, brow: 0.05, tear: 0.0, jawLen: 0.44,
    browR: 0.0046, browArch: 0.0035, lipScale: 0.8
  }
];
const SKIN_TEX_CACHE = {};

// ---------------- head shape function (unit direction → metre position) ----------------
function headSurf(nx, ny, nz, P, s = 1) {
  let d = 0;
  if (nz > -0.05) {
    const front = smooth(-0.05, 0.5, nz);
    for (const sg of [-1, 1]) d -= 0.032 * Math.exp(-(((nx - sg * 0.42) / 0.24) ** 2 + ((ny - 0.10) / 0.21) ** 2)) * front; // eye sockets
    d += P.brow * Math.exp(-(((ny - 0.27) / 0.11) ** 2)) * Math.exp(-((nx / 0.52) ** 4)) * front;                                 // brow ridge
    for (const sg of [-1, 1]) d += P.cheek * Math.exp(-(((nx - sg * 0.56) / 0.26) ** 2 + ((ny + 0.17) / 0.26) ** 2)) * front;   // cheekbones
    d += 0.024 * Math.exp(-((nx / 0.36) ** 2 + ((ny + 0.60) / 0.27) ** 2)) * front;                                              // mouth mound
    d += P.chin * Math.exp(-((nx / 0.27) ** 2 + ((ny + 0.84) / 0.17) ** 2)) * front;                                            // chin
    if (P.tear > 0) d -= P.tear * 0.014 * Math.exp(-(((ny + 0.11) / 0.09) ** 2 + (nx / 0.38) ** 4)) * front;                   // under-eye
    for (const sg of [-1, 1]) d -= 0.022 * Math.exp(-(((Math.abs(nx) - 0.82) / 0.22) ** 2 + ((ny - 0.26) / 0.34) ** 2)) * front; // temples
    d += 0.012 * Math.exp(-(((ny - 0.62) / 0.24) ** 2 + (nx / 0.6) ** 2)) * front;                                               // forehead dome
    d -= 0.011 * Math.exp(-((nx / 0.085) ** 2 + ((ny + 0.49) / 0.055) ** 2)) * front;                                           // philtrum
  }
  const r = 1 + d;
  const lower = smooth(-0.05, -1.0, ny);
  const taper = 1 - P.jawTaper * Math.pow(lower, 1.2);
  const x = nx * P.scaleX * r * R * s * taper;
  const y = ny * 1.13 * r * R * s - P.jawLen * R * Math.pow(lower, 1.5) * s;
  const z = nz * 0.97 * r * R * s;
  return [x, y, z];
}
function solveDir(x, y, P) {
  let lo = -0.999, hi = 0.999;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2, lower = smooth(-0.05, -1.0, mid);
    const yy = mid * 1.13 * R - P.jawLen * R * Math.pow(lower, 1.5);
    if (yy < y) lo = mid; else hi = mid;
  }
  const ny = (lo + hi) / 2, lower = smooth(-0.05, -1.0, ny);
  const taper = 1 - P.jawTaper * Math.pow(lower, 1.2);
  const nx = Math.max(-0.985, Math.min(0.985, x / (P.scaleX * R * taper)));
  const nz = Math.sqrt(Math.max(0.015, 1 - nx * nx - ny * ny));
  return [nx, ny, nz];
}
function surfAt(x, y, P) { const d = solveDir(x, y, P); return headSurf(d[0], d[1], d[2], P, 1)[2]; }

// direction-space → metre point on (scaled) head surface
function dirPt(nx, ny, nz, P, s = 1) {
  const l = Math.hypot(nx, ny, nz); return headSurf(nx / l, ny / l, nz / l, P, s);
}

// ---------------- skin texture (painted in direction space) ----------------
function makeSkinTexture(crewId, P) {
  if (SKIN_TEX_CACHE[crewId]) return SKIN_TEX_CACHE[crewId];
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
  const [sr, sg, sb] = P.skin, [br, bg, bb] = P.blush;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const theta = (py / H) * Math.PI, phi = (px / W) * Math.PI * 2;
    const nx = -Math.cos(phi) * Math.sin(theta), ny = Math.cos(theta), nz = Math.sin(phi) * Math.sin(theta);
    let r = sr, g = sg, b = sb;
    // side/back shading (head sides a touch darker & cooler, back hidden by hair)
    const side = Math.abs(nx);
    const k1 = 1 - 0.10 * smooth(0.55, 1.0, side) - 0.16 * smooth(0.1, -0.8, nz);
    r *= k1; g *= k1; b *= k1 * 1.01;
    // under-jaw / neck shadow
    const und = smooth(-0.78, -1.0, ny);
    const k2 = 1 - 0.18 * und; r *= k2; g *= k2; b *= k2;
    // forehead / cheekbone highlight
    const hi = Math.exp(-(((ny - 0.58) / 0.2) ** 2 + (nx / 0.45) ** 2)) * 0.5 + Math.exp(-(((Math.abs(nx) - 0.52) / 0.2) ** 2 + ((ny + 0.05) / 0.14) ** 2)) * 0.4;
    r += 10 * hi * smooth(0.2, 0.8, nz); g += 9 * hi * smooth(0.2, 0.8, nz); b += 7 * hi * smooth(0.2, 0.8, nz);
    // blush
    let bl = 0;
    for (const sgn of [-1, 1]) bl = Math.max(bl, Math.exp(-(((nx - sgn * 0.52) / 0.24) ** 2 + ((ny + 0.21) / 0.19) ** 2)));
    bl *= 0.5 * smooth(0.1, 0.6, nz);
    r = mix(r, br, bl); g = mix(g, bg, bl); b = mix(b, bb, bl);
    // soft eye-socket warmth / lash-line shading
    for (const sgn of [-1, 1]) {
      const so = Math.exp(-(((nx - sgn * 0.42) / 0.18) ** 2 + ((ny - 0.115) / 0.075) ** 2));
      r = mix(r, r * 0.80, so * 0.5); g = mix(g, g * 0.74, so * 0.5); b = mix(b, b * 0.70, so * 0.5);
    }
    // lip-area soft tint
    const lm = Math.exp(-(((nx) / 0.30) ** 2 + ((ny + 0.63) / 0.10) ** 2)) * 0.22 * smooth(0.3, 0.8, nz);
    r = mix(r, br, lm); g = mix(g, bg, lm); b = mix(b, bb, lm);
    // fine pore noise
    const n = (Math.sin(px * 12.9898 + py * 78.233 + crewId * 7.7) * 43758.5453) % 1;
    const gr = (n - 0.5) * 5;
    const o = (py * W + px) * 4;
    img.data[o] = clamp01((r + gr) / 255) * 255; img.data[o + 1] = clamp01((g + gr) / 255) * 255; img.data[o + 2] = clamp01((b + gr) / 255) * 255; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  SKIN_TEX_CACHE[crewId] = t; return t;
}

// ---------------- hair cap (custom lat-long cap following the deformed skull) ----------------
function hairCapGeo(P, frontNy, sideNy, backNy, scale = 1.06, segU = 44, segV = 12) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const a = (i / segU) * Math.PI * 2; // 0 = front (+Z), + toward +X
    const c = Math.cos(a);
    const nyEdge = c >= 0 ? mix(sideNy, frontNy, Math.pow(c, 0.85)) : mix(sideNy, backNy, Math.pow(-c, 0.9));
    const thetaMax = Math.acos(Math.max(-0.99, Math.min(0.99, nyEdge)));
    for (let j = 0; j <= segV; j++) {
      const theta = (j / segV) * thetaMax;
      const ny = Math.cos(theta), st = Math.sin(theta);
      const p = dirPt(st * Math.sin(a), ny, st * Math.cos(a), P, scale);
      pos.push(p[0], p[1], p[2]); uv.push((i / segU) * 3, j / segV * 1.4);
    }
  }
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
    const a0 = i * (segV + 1) + j, b0 = a0 + segV + 1, c0 = b0 + 1, d0 = a0 + 1;
    idx.push(a0, b0, d0, b0, c0, d0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // make sure triangles face outward (compare first normal with its position)
  const n0 = g.attributes.normal, p0 = g.attributes.position;
  if (n0.getX(0) * p0.getX(0) + n0.getY(0) * p0.getY(0) + n0.getZ(0) * p0.getZ(0) < 0) {
    const arr = g.index.array;
    for (let k = 0; k < arr.length; k += 3) { const tmp = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = tmp; }
    g.index.needsUpdate = true; g.computeVertexNormals();
  }
  return g;
}

// hair lock following the skull surface through direction points
function lock(pts, radii, P, scale, mat, tubular = 22, radial = 8) {
  const P3 = pts.map(p => { const q = dirPt(p[0], p[1], p[2], P, scale); return [q[0], q[1], q[2]]; });
  return sweepTube(P3, radii, mat, tubular, radial);
}

// ============================================================
export function buildHead3D(crewId = 1, opts = {}) {
  const ci = Math.max(1, Math.min(4, crewId | 0));
  const P = HEAD_PROFILES[ci - 1];
  const group = new THREE.Group(); group.name = 'head3d-' + ci;

  // ---------- materials ----------
  const skinTex = makeSkinTexture(ci, P);
  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.62, metalness: 0.0, emissive: 0xffffff, emissiveMap: skinTex, emissiveIntensity: 0.055, envMapIntensity: 0.35 });
  const lidMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(P.skin[0] / 255 * 0.96, P.skin[1] / 255 * 0.92, P.skin[2] / 255 * 0.92), roughness: 0.62, metalness: 0.0, envMapIntensity: 0.3 });
  const lipMat = new THREE.MeshStandardMaterial({ color: P.lip, roughness: 0.42, metalness: 0.0, emissive: new THREE.Color(P.lip), emissiveIntensity: 0.10 });
  const mouthDarkMat = new THREE.MeshStandardMaterial({ color: 0x4a2420, roughness: 0.7, metalness: 0.0 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4efe9, roughness: 0.22, metalness: 0.0, emissive: 0xfff6ee, emissiveIntensity: 0.12 });
  const irisMat = new THREE.MeshStandardMaterial({ map: irisTexture(P.iris), roughness: 0.18, metalness: 0.0, emissive: 0xffffff, emissiveMap: irisTexture(P.iris), emissiveIntensity: 0.28 });
  const hairMat = new THREE.MeshStandardMaterial({ map: hairTexture(), color: P.hairColor, roughness: 0.56, metalness: 0.06 });
  const browMat = new THREE.MeshStandardMaterial({ color: P.browColor, roughness: 0.7, metalness: 0.0 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x1d1512, roughness: 0.7, metalness: 0.0 });
  const nostrilMat = new THREE.MeshStandardMaterial({ color: 0x3a221c, roughness: 0.85, metalness: 0.0 });

  // ---------- sculpted skull ----------
  {
    const g = new THREE.SphereGeometry(R, 72, 52);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      const p = headSurf(v.x, v.y, v.z, P, 1);
      pos.setXYZ(i, p[0], p[1], p[2]);
    }
    g.computeVertexNormals(); g.computeBoundingSphere();
    const skull = new THREE.Mesh(g, skinMat); skull.castShadow = true; group.add(skull);
  }
  // neck
  {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.036, 0.085, 18), skinMat);
    neck.position.set(0, -0.118, -0.008); neck.castShadow = true; group.add(neck);
  }
  // ears
  for (const sgn of [-1, 1]) {
    const ear = ellipsoid(0.016, skinMat, sgn * 0.0665 * (P.scaleX / 0.93), 0.004, -0.002, 0.42, 1.18, 0.68, 14, 12);
    ear.rotation.y = sgn * 0.35; group.add(ear);
    const inner = ellipsoid(0.010, mouthDarkMat, sgn * 0.0695 * (P.scaleX / 0.93), 0.004, 0.0, 0.3, 0.85, 0.5, 10, 8);
    inner.rotation.y = sgn * 0.35; group.add(inner);
  }

  // ---------- eyes (sclera + iris/pupil cap + upper/lower lids + lash line) ----------
  const EX = 0.0295, EY = 0.0045, ER = 0.0170;
  const lids = [];
  for (const sgn of [-1, 1]) {
    const ez = surfAt(sgn * EX, EY, P) - ER + 0.0035;
    const eye = new THREE.Group(); eye.position.set(sgn * EX, EY, ez); group.add(eye);
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(ER, 24, 18), scleraMat));
    // iris cap (faces +Z)
    const capG = new THREE.SphereGeometry(ER + 0.0006, 24, 7, 0, Math.PI * 2, 0, 0.66);
    capG.rotateX(Math.PI / 2);
    eye.add(new THREE.Mesh(capG, irisMat));
    // upper lid (top hemisphere shell); rotate +X to close
    const lidU = new THREE.Group(); eye.add(lidU);
    const lidUG = new THREE.SphereGeometry(ER + 0.0017, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidUM = new THREE.Mesh(lidUG, lidMat); lidUM.castShadow = false; lidU.add(lidUM);
    // lash line along the lid's rim (front arc)
    const lashG = new THREE.TorusGeometry(ER + 0.0021, 0.0010, 4, 18, Math.PI);
    const lash = new THREE.Mesh(lashG, lashMat); lash.rotation.x = Math.PI / 2; lidU.add(lash);
    const lidL = new THREE.Group(); eye.add(lidL);
    const lidLG = new THREE.SphereGeometry(ER + 0.0016, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const lidLM = new THREE.Mesh(lidLG, lidMat); lidLM.castShadow = false; lidL.add(lidLM);
    lids.push({ lidU, lidL, sgn });
  }
  const OPEN_U = -0.24, CLOSE_U = 1.34;

  // ---------- eyebrows ----------
  for (const sgn of [-1, 1]) {
    const arch = P.browArch, r = P.browR;
    const xs = [0.0115, 0.0205, 0.0305, 0.0400, 0.0475];
    const pts = xs.map((x, i) => {
      const yy = 0.0158 + arch * 0.8 * Math.sin((i / 4) * Math.PI * 0.92) - (i === 0 ? arch * 0.45 : 0) - (i === 4 ? arch * 0.55 : 0) + (P.brow > 0.03 ? -0.0008 : 0);
      const z = surfAt(sgn * x, yy, P) + 0.0022;
      return [sgn * x, yy, z];
    });
    const radii = [r * 0.82, r * 1.05, r * 1.0, r * 0.85, r * 0.48];
    group.add(sweepTube(pts, radii, browMat, 14, 6));
    // a second, thinner strand for visible hair texture on thick brows
    if (P.brow > 0.025) {
      const pts2 = pts.map((p) => [p[0] * 1.0, p[1] + 0.0016, p[2] + 0.0004]);
      group.add(sweepTube(pts2, radii.map(q => q * 0.5), browMat, 12, 5));
    }
  }

  // ---------- nose ----------
  {
    const zB = surfAt(0, -0.003, P) + 0.0012;
    group.add(ellipsoid(0.0112, skinMat, 0, -0.003, zB, 0.52, 1.42, 0.80, 16, 14));       // bridge
    const zT = surfAt(0, -0.0205, P) + 0.0078;
    group.add(ellipsoid(0.0118, skinMat, 0, -0.0205, zT, 1.0, 0.94, 1.06, 18, 14));          // tip
    for (const sgn of [-1, 1]) {
      const zW = surfAt(sgn * 0.0098, -0.0262, P) + 0.0042;
      group.add(ellipsoid(0.0078, skinMat, sgn * 0.0098, -0.0262, zW, 1.0, 0.95, 0.92, 14, 10)); // wings
      const zN = surfAt(sgn * 0.0055, -0.0322, P) + 0.0062;
      group.add(ellipsoid(0.0034, nostrilMat, sgn * 0.0055, -0.0324, zN, 1.25, 0.5, 0.9, 8, 6));
    }
  }

  // ---------- lips ----------
  {
    const ls = P.lipScale, r4 = (a) => a * ls;
    const up = [[-0.0180, -0.0528], [-0.0092, -0.0502], [0.0, -0.0516], [0.0092, -0.0502], [0.0180, -0.0528]];
    const lo = [[-0.0174, -0.0540], [-0.0088, -0.0574], [0.0, -0.0588], [0.0088, -0.0574], [0.0174, -0.0540]];
    const upPts = up.map(([x, y]) => [x, y, surfAt(x, y, P) + 0.0018]);
    const loPts = lo.map(([x, y]) => [x, y, surfAt(x, y, P) + 0.0022]);
    group.add(sweepTube(upPts, [r4(0.0013), r4(0.0033), r4(0.0027), r4(0.0033), r4(0.0013)], lipMat, 18, 8));
    group.add(sweepTube(loPts, [r4(0.0011), r4(0.0041), r4(0.0047), r4(0.0041), r4(0.0011)], lipMat, 18, 8));
    const ml = [[-0.0195, -0.0536], [-0.009, -0.0532], [0, -0.0538], [0.009, -0.0532], [0.0195, -0.0536]].map(([x, y]) => [x, y, surfAt(x, y, P) + 0.0030]);
    group.add(sweepTube(ml, [0.0005, 0.0010, 0.0011, 0.0010, 0.0005], mouthDarkMat, 14, 5));
  }

  // ---------- hair ----------
  const hair = new THREE.Group(); group.add(hair);
  if (P.hair === 'elena') {
    // ash-blonde side part, swept back across the crown + soft fringe
    hair.add(new THREE.Mesh(hairCapGeo(P, 0.50, 0.07, -0.52, 1.065), hairMat));
    // crown volume (part on her right, swept across to left)
    hair.add(ellipsoid(0.05, hairMat, -0.018, 0.062, -0.008, 1.05, 0.62, 1.12, 16, 12));
    hair.add(ellipsoid(0.045, hairMat, 0.024, 0.055, -0.02, 1.0, 0.6, 1.1, 16, 12));
    // sweeping fringe strands across the forehead
    const fr = [
      [[-0.32, 0.86, 0.40], [-0.05, 0.76, 0.66], [0.28, 0.63, 0.73], [0.60, 0.46, 0.67], [0.86, 0.27, 0.47]],
      [[-0.20, 0.88, 0.42], [0.08, 0.76, 0.65], [0.38, 0.60, 0.71], [0.68, 0.40, 0.62], [0.90, 0.20, 0.42]],
      [[-0.42, 0.80, 0.42], [-0.22, 0.66, 0.70], [0.02, 0.56, 0.82], [0.26, 0.50, 0.82], [0.44, 0.42, 0.79]]
    ];
    for (const s of fr) hair.add(lock(s, [0.014, 0.017, 0.016, 0.014, 0.007], P, 1.085, hairMat));
    // side wisps in front of the ears
    hair.add(lock([[0.88, 0.22, 0.38], [0.93, 0.02, 0.33], [0.92, -0.22, 0.28], [0.86, -0.40, 0.22]], [0.010, 0.011, 0.009, 0.005], P, 1.075, hairMat));
    hair.add(lock([[-0.88, 0.24, 0.38], [-0.93, 0.04, 0.33], [-0.92, -0.20, 0.28], [-0.87, -0.36, 0.22]], [0.010, 0.011, 0.009, 0.005], P, 1.075, hairMat));
    // swept-back bun at the nape (reads as pulled-back hair from behind)
    hair.add(ellipsoid(0.045, hairMat, 0, 0.005, -0.082, 1.25, 1.0, 0.8, 16, 12));
  } else if (P.hair === 'clara') {
    // long dark-brown straight hair, centre part, curtains framing the face
    hair.add(new THREE.Mesh(hairCapGeo(P, 0.64, 0.02, -0.60, 1.07), hairMat));
    // centre-part crown volume
    hair.add(ellipsoid(0.05, hairMat, -0.026, 0.060, -0.012, 0.95, 0.62, 1.12, 16, 12));
    hair.add(ellipsoid(0.05, hairMat, 0.026, 0.060, -0.012, 0.95, 0.62, 1.12, 16, 12));
    // long side curtains (from the part down past the jaw onto the shoulders)
    for (const sgn of [-1, 1]) {
      const top = [sgn * 0.10, 0.92, 0.30];
      const pts = (off) => [top, [sgn * 0.55, 0.72, 0.52], [sgn * 0.88, 0.38, 0.30], [sgn * 0.98, 0.02, 0.18], [sgn * 1.02, -0.36, 0.16], [sgn * 1.02, -0.76, 0.14], [sgn * 0.98, -1.12, 0.12]];
      hair.add(lock(pts(0), [0.020, 0.028, 0.030, 0.031, 0.030, 0.026, 0.014], P, 1.095, hairMat, 26, 9));
      hair.add(lock([[sgn * 0.30, 0.90, 0.20], [sgn * 0.80, 0.62, 0.25], [sgn * 1.00, 0.25, 0.05], [sgn * 1.06, -0.15, -0.02], [sgn * 1.08, -0.60, -0.04], [sgn * 1.06, -1.05, -0.06]], [0.018, 0.026, 0.028, 0.029, 0.028, 0.02], P, 1.06, hairMat, 24, 9));
    }
    // back mass
    hair.add(ellipsoid(0.072, hairMat, 0, -0.055, -0.056, 1.18, 1.95, 0.72, 18, 14));
    hair.add(lock([[0, 0.80, -0.60], [0, 0.3, -0.95], [0, -0.5, -1.0], [0, -1.15, -0.95]], [0.03, 0.036, 0.034, 0.02], P, 1.06, hairMat, 20, 9));
  } else if (P.hair === 'leo') {
    // ash / light-brown wavy short cut with layered fringe
    hair.add(new THREE.Mesh(hairCapGeo(P, 0.62, 0.10, -0.46, 1.075), hairMat));
    hair.add(ellipsoid(0.052, hairMat, -0.014, 0.066, -0.006, 1.0, 0.62, 1.12, 16, 12));
    hair.add(ellipsoid(0.046, hairMat, 0.022, 0.060, -0.02, 1.0, 0.58, 1.1, 14, 12));
    // layered wavy fringe falling across the forehead (varied lengths)
    const fr = [
      [[-0.34, 0.84, 0.42], [-0.10, 0.70, 0.70], [0.18, 0.58, 0.78], [0.46, 0.46, 0.76], [0.70, 0.28, 0.63]],
      [[-0.10, 0.86, 0.44], [0.14, 0.70, 0.70], [0.36, 0.56, 0.76], [0.58, 0.40, 0.70], [0.82, 0.20, 0.52]],
      [[-0.24, 0.80, 0.50], [-0.02, 0.64, 0.78], [0.18, 0.52, 0.84], [0.34, 0.44, 0.84], [0.46, 0.34, 0.82]],
      [[0.04, 0.88, 0.42], [0.30, 0.74, 0.62], [0.54, 0.58, 0.62], [0.74, 0.40, 0.52]],
      [[-0.44, 0.78, 0.44], [-0.24, 0.62, 0.72], [-0.04, 0.50, 0.86], [0.10, 0.40, 0.90]]
    ];
    for (const s of fr) hair.add(lock(s, [0.014, 0.018, 0.017, 0.014, 0.006], P, 1.085, hairMat));
    // sideburn tufts + nape wisps
    for (const sgn of [-1, 1]) {
      hair.add(lock([[sgn * 0.90, 0.22, 0.34], [sgn * 0.95, 0.04, 0.28], [sgn * 0.94, -0.14, 0.24]], [0.011, 0.010, 0.005], P, 1.07, hairMat));
      hair.add(lock([[sgn * 0.78, 0.2, -0.5], [sgn * 0.62, -0.2, -0.72], [sgn * 0.44, -0.55, -0.74]], [0.014, 0.012, 0.006], P, 1.06, hairMat));
    }
  } else {
    // ADRIAN — voluminous dark-brown curls (many curl blobs + swoop over the forehead)
    hair.add(new THREE.Mesh(hairCapGeo(P, 0.62, 0.05, -0.52, 1.075), hairMat));
    let seed = 9173;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const N = 44;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 * 1.0 + rnd() * 0.5;
      const band = i % 4; // 4 rings: crown → hairline → sides → nape
      const ny = [0.92, 0.66, 0.36, 0.08][band] + (rnd() - 0.5) * 0.12;
      const st = Math.sqrt(Math.max(0.01, 1 - ny * ny));
      const frontGuard = Math.cos(a); // 1 = front
      if (frontGuard > 0.35 && ny < 0.52) continue; // keep forehead clear except curly fringe locks below
      const p = dirPt(st * Math.sin(a), ny, st * Math.cos(a), P, 1.075 + rnd() * 0.05);
      const r = 0.022 + rnd() * 0.013;
      const b = ellipsoid(r, hairMat, p[0], p[1], p[2], 0.92 + rnd() * 0.3, 0.78 + rnd() * 0.25, 0.9 + rnd() * 0.25, 10, 8);
      b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); hair.add(b);
    }
    // curly fringe swoop across the forehead
    const fr = [
      [[-0.42, 0.64, 0.64], [-0.16, 0.52, 0.82], [0.10, 0.46, 0.86], [0.34, 0.42, 0.82], [0.52, 0.34, 0.76]],
      [[-0.18, 0.72, 0.66], [0.06, 0.58, 0.80], [0.30, 0.50, 0.80], [0.52, 0.40, 0.74], [0.70, 0.26, 0.62]],
      [[0.10, 0.78, 0.58], [0.34, 0.62, 0.70], [0.58, 0.46, 0.64], [0.78, 0.26, 0.50]]
    ];
    for (const s of fr) {
      hair.add(lock(s, [0.017, 0.022, 0.021, 0.018, 0.010], P, 1.09, hairMat));
      // curls riding the swoop
      for (let k = 1; k < s.length - 1; k++) {
        const q = dirPt(s[k][0], s[k][1], s[k][2], P, 1.10);
        const b = ellipsoid(0.019 + rnd() * 0.006, hairMat, q[0], q[1] + 0.006, q[2], 1, 0.9, 1, 8, 6); hair.add(b);
      }
    }
    // nape curls
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.65 + 0.7 * (i / 8)); // back arc
      const ny = -0.20 - rnd() * 0.22;
      const st = Math.sqrt(1 - ny * ny);
      const p = dirPt(st * Math.sin(a), ny, st * Math.cos(a), P, 1.07);
      hair.add(ellipsoid(0.022 + rnd() * 0.008, hairMat, p[0], p[1], p[2], 1, 0.85, 1, 8, 6));
    }
  }

  // ---------- blink animation state ----------
  let t = 0, nextBlink = 1.2 + ci * 0.41, blinkT = -1;
  const blinkEnv = (tm) => {
    const D = 0.19;
    if (tm < 0.06) return smooth(0, 0.06, tm);
    if (tm < 0.10) return 1;
    if (tm < D) return 1 - smooth(0.10, D, tm);
    return 0;
  };
  function update(dt) {
    t += dt;
    if (blinkT < 0 && t >= nextBlink) blinkT = 0;
    let b = 0;
    if (blinkT >= 0) {
      blinkT += dt; b = blinkEnv(blinkT);
      if (blinkT >= 0.19) { blinkT = -1; nextBlink = t + 2.1 + (0.7 + 0.6 * Math.sin(t * 1.7 + ci)) * 1.4 + ci * 0.23; }
    }
    const a = OPEN_U + (CLOSE_U - OPEN_U) * b;
    for (const l of lids) { l.lidU.rotation.x = a; l.lidL.rotation.x = 0.28 - 0.24 * b; }
  }
  update(0);
  return { group, update, profile: P, skinMat, keepGroups: lids.reduce((a, l) => { a.push(l.lidU, l.lidL); return a; }, []) };
}

export function disposeHeadTex() { /* textures are small; cached per crew on demand */ }
