// SUNSET VICE — procedural multi-part 3D vehicles (Neon GT, V8 Fury, VCPD Cruiser, City Cab)
import * as THREE from '../vendor/three.module.min.js';
import { VEHICLE_DEFS } from './config.js';
import {
  makePoliceDoorTexture, makeCheckerTexture, makeTaxiRoofTexture, makePlateTexture,
  makeConeTexture, makeLightPoolTexture,
} from './textures.js?v=2.9.1';

// ---------------------------------------------------------------- geometry batching
class GeoBatch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  add(geo, opts = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const p = opts.p || [0, 0, 0], r = opts.r || [0, 0, 0], s = opts.s || [1, 1, 1];
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p[0], p[1], p[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ')),
      new THREE.Vector3(s[0], s[1], s[2]),
    );
    g.applyMatrix4(m);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    const c = new THREE.Color(opts.color !== undefined ? opts.color : 0xffffff);
    for (let i = 0; i < pa.count; i++) {
      this.pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      this.nor.push(na.getX(i), na.getY(i), na.getZ(i));
      this.uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
      this.col.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  build() {
    if (!this.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.computeBoundingSphere();
    return geo;
  }
}

// convex 8-corner prism: bottom rectangle (bw×bl) at y=0, top rectangle (tw×tl) at y=h (shifted by topZ)
function makePrism(bw, bl, tw, tl, h, opts = {}) {
  const topZ = opts.topZ || 0, bottomZ = opts.bottomZ || 0;
  const bw2 = bw / 2, bl2 = bl / 2, tw2 = tw / 2, tl2 = tl / 2;
  const b = [
    [-bw2, 0, bottomZ - bl2], [bw2, 0, bottomZ - bl2], [bw2, 0, bottomZ + bl2], [-bw2, 0, bottomZ + bl2],
  ];
  const t = [
    [-tw2, h, topZ - tl2], [tw2, h, topZ - tl2], [tw2, h, topZ + tl2], [-tw2, h, topZ + tl2],
  ];
  const ctr = new THREE.Vector3(0, h / 2, (bottomZ + topZ) / 2);
  const pos = [], nor = [], uv = [];
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3();
  const n = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a, b1, c1) => {
    vA.set(a[0], a[1], a[2]); vB.set(b1[0], b1[1], b1[2]); vC.set(c1[0], c1[1], c1[2]);
    e1.subVectors(vB, vA); e2.subVectors(vC, vA); n.crossVectors(e1, e2).normalize();
    c.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3).sub(ctr);
    let A = vA, B = vB, C = vC;
    if (n.dot(c) < 0) { const tmp = B; B = C; C = tmp; n.negate(); }
    for (const v of [A, B, C]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(0, 0); }
  };
  tri(b[0], b[1], b[2]); tri(b[0], b[2], b[3]);
  tri(t[0], t[1], t[2]); tri(t[0], t[2], t[3]);
  tri(b[3], b[2], t[2]); tri(b[3], t[2], t[3]);
  tri(b[1], b[0], t[0]); tri(b[1], t[0], t[1]);
  tri(b[2], b[1], t[1]); tri(b[2], t[1], t[2]);
  tri(b[0], b[3], t[3]); tri(b[0], t[3], t[0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// v2.8 HIGH-POLY — smooth beveled body shell: a closed side-profile spline (Catmull-Rom, [z,y] pairs) extruded across
// the car width with a multi-segment bevel, so HDRI clearcoat highlights flow around nose, roof, hood & tail.
function makeBevelExtrude(profile, width, opts = {}) {
  const bevel = opts.bevel ?? 0.07, bevelSeg = opts.bevelSegments ?? 3;
  const pts = profile.map(([z, y]) => new THREE.Vector2(-z, y));
  const curve = new THREE.SplineCurve([...pts, pts[0]]);
  const sp = curve.getPoints(Math.max(30, profile.length * (opts.samples ?? 6)));
  const shape = new THREE.Shape();
  shape.moveTo(sp[0].x, sp[0].y);
  for (let i = 1; i < sp.length; i++) shape.lineTo(sp[i].x, sp[i].y);
  const depth = Math.max(0.02, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevelSeg, curveSegments: 6, steps: 1 });
  geo.rotateY(Math.PI / 2);
  geo.translate(-depth / 2, 0, 0);
  return geo;
}

// ---------------------------------------------------------------- shared assets
let SHARED = null;
const wheelCache = new Map();
const VEHICLE_ENV = { night: 0, wetness: 0, quality: 'high', day: 1 };

// v2.7 — headlight volumetric beam shading: view-angle rim fade + exponential distance attenuation along the cone
// + drifting rain-mist break-up (applied on top of the shared cone gradient texture)
function applyHeadlightBeamShader(mat, beamTime) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBeamTime = beamTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBeamN; varying vec3 vBeamV; varying float vBeamZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBeamN = normalize(normalMatrix * normal); vBeamZ = position.z;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBeamV = normalize(-mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBeamN; varying vec3 vBeamV; varying float vBeamZ;\nuniform float uBeamTime;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float beamFacing = clamp(abs(dot(normalize(vBeamN), normalize(vBeamV))), 0.0, 1.0);
        float beamT = clamp(vBeamZ / 8.2, 0.0, 1.0);
        float beamAtt = exp(-beamT * 1.15) * (1.0 - smoothstep(0.72, 1.0, beamT)) * (0.42 + 0.58 * smoothstep(0.0, 0.10, beamT));
        float mist = 0.82 + 0.18 * sin(vBeamZ * 2.4 - uBeamTime * 2.2 + vBeamV.x * 4.0 + vBeamV.y * 2.0);
        diffuseColor.a *= pow(beamFacing, 1.05) * beamAtt * mist;
      `);
  };
  mat.customProgramCacheKey = () => 'vantaHeadBeamV27';
  mat.needsUpdate = true;
  return mat;
}

export function setVehicleEnv(night = 0, wetness = 0, quality = 'high', day = 1) {
  VEHICLE_ENV.night = night; VEHICLE_ENV.wetness = wetness; VEHICLE_ENV.quality = quality; VEHICLE_ENV.day = day;
  if (!SHARED) return;
  // dusk/sunset band (day ≈ 0.18..0.48) and heavy rain also switch the headlights on
  const dusk = Math.max(0, 1 - Math.abs(day - 0.30) / 0.24);
  SHARED.beamTime.value = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
  SHARED.beamMat.opacity = Math.min(0.72, 0.045 + night * 0.36 + wetness * (0.16 + night * 0.12) + Math.min(1, dusk) * 0.22);
  SHARED.headPoolMat.opacity = Math.min(0.78, 0.03 + night * 0.34 + wetness * night * 0.10 + dusk * 0.10);
  SHARED.headSpriteMat.opacity = 0.55 + night * 0.35;
  SHARED.tailSpriteMat.opacity = 0.46 + night * 0.34;
}

export function initVehicleAssets(assets) {
  if (SHARED) return SHARED;
  const glowTex = assets.glowTex, underTex = assets.underTex;
  const coneTex = makeConeTexture();
  const headPoolTex = makeLightPoolTexture();
  const blobCanvas = document.createElement('canvas'); blobCanvas.width = 64; blobCanvas.height = 64;
  {
    const g = blobCanvas.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.62)'); grd.addColorStop(0.6, 'rgba(0,0,0,0.32)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }
  const blobTex = new THREE.CanvasTexture(blobCanvas);
  SHARED = {
    glowTex, underTex, blobTex, coneTex,
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitCyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    unitSph: new THREE.SphereGeometry(1, 12, 10),
    detailMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.56, envMapIntensity: 1.45 }),
    glassMat: new THREE.MeshPhysicalMaterial({ color: 0x060b14, roughness: 0.03, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.4 }),
    wheelMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.40, metalness: 0.52, envMapIntensity: 1.36 }),
    headMat: new THREE.MeshBasicMaterial({ color: 0xfff0c6, toneMapped: false }),
    headSpriteMat: new THREE.SpriteMaterial({ map: glowTex, color: 0xffe9b8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    tailSpriteMat: new THREE.SpriteMaterial({ map: glowTex, color: 0xff3048, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    beamTime: { value: 0 },
    beamMat: new THREE.MeshBasicMaterial({ map: coneTex, color: 0xffe4b0, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }),
    headPoolMat: new THREE.MeshBasicMaterial({ map: headPoolTex, color: 0xffdf9c, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    underMatBase: new THREE.MeshBasicMaterial({ map: underTex, color: 0x19e8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    nitroMatBase: new THREE.MeshBasicMaterial({ color: 0x55ecff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    policeDoorTex: makePoliceDoorTexture(),
    checkerTex: makeCheckerTexture(),
    taxiRoofTex: makeTaxiRoofTexture(),
    plateTex: makePlateTexture('VICE 86'),
    policeDoorMat: null, checkerMat: null, taxiMat: null, plateMat: null,
  };
  applyHeadlightBeamShader(SHARED.beamMat, SHARED.beamTime);
  SHARED.policeDoorMat = new THREE.MeshStandardMaterial({ map: SHARED.policeDoorTex, roughness: 0.45, metalness: 0.12 });
  SHARED.checkerMat = new THREE.MeshStandardMaterial({ map: SHARED.checkerTex, roughness: 0.5, metalness: 0.1 });
  SHARED.taxiMat = new THREE.MeshBasicMaterial({ map: SHARED.taxiRoofTex, toneMapped: false });
  SHARED.plateMat = new THREE.MeshBasicMaterial({ map: SHARED.plateTex, toneMapped: false });
  return SHARED;
}

function getWheelGeo(radius, width, rimColor, spokes = 5) {
  const lowQ = VEHICLE_ENV.quality === 'low';
  const key = `${radius.toFixed(3)}_${width.toFixed(2)}_${rimColor}_${spokes}_${lowQ ? 'lo' : 'hi'}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const S = SHARED, b = new GeoBatch();
  const seg = lowQ ? 18 : 32;
  const hw = width / 2, rimR = radius * 0.67;
  // ---- v2.8 tire: LatheGeometry (rounded shoulder profile, 32 radial segments) instead of a flat cylinder
  const tirePts = [
    new THREE.Vector2(rimR, -hw), new THREE.Vector2(radius * 0.87, -hw), new THREE.Vector2(radius * 0.975, -hw * 0.78),
    new THREE.Vector2(radius, -hw * 0.34), new THREE.Vector2(radius, hw * 0.34), new THREE.Vector2(radius * 0.975, hw * 0.78),
    new THREE.Vector2(radius * 0.87, hw), new THREE.Vector2(rimR, hw),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, seg); tireGeo.rotateZ(Math.PI / 2);
  b.add(tireGeo, { color: 0x0c0c11 });
  // ---- beveled rim dish (lathe) on both outer faces
  const dishPts = [
    new THREE.Vector2(radius * 0.13, hw + 0.045), new THREE.Vector2(radius * 0.30, hw + 0.040), new THREE.Vector2(radius * 0.46, hw + 0.022),
    new THREE.Vector2(radius * 0.60, hw + 0.004), new THREE.Vector2(rimR, hw + 0.01), new THREE.Vector2(rimR + 0.004, hw - 0.045),
    new THREE.Vector2(radius * 0.62, hw - 0.06), new THREE.Vector2(radius * 0.44, hw - 0.05), new THREE.Vector2(radius * 0.24, hw - 0.035), new THREE.Vector2(radius * 0.11, hw - 0.02),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPts, seg); dishGeo.rotateZ(Math.PI / 2);
  b.add(dishGeo, { color: rimColor });
  b.add(dishGeo, { r: [0, 0, Math.PI], color: rimColor });
  // rim lip ring
  b.add(new THREE.TorusGeometry(rimR, Math.max(0.012, radius * 0.036), 6, lowQ ? 18 : 28), { p: [hw * 0.82, 0, 0], r: [0, Math.PI / 2, 0], color: rimColor });
  b.add(new THREE.TorusGeometry(rimR, Math.max(0.012, radius * 0.036), 6, lowQ ? 18 : 28), { p: [-hw * 0.82, 0, 0], r: [0, Math.PI / 2, 0], color: rimColor });
  // ---- brake disc + caliper (visible through the spokes)
  b.add(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, Math.max(0.03, width * 0.16), lowQ ? 16 : 24), { r: [0, 0, Math.PI / 2], color: 0x8e96a2 });
  b.add(new THREE.CylinderGeometry(radius * 0.30, radius * 0.30, Math.max(0.036, width * 0.19), 16), { r: [0, 0, Math.PI / 2], color: 0x5b626e });
  const calA = 0.65;
  b.add(S.unitBox, { p: [0.01, Math.cos(calA) * radius * 0.45, Math.sin(calA) * radius * 0.45], r: [calA, 0, 0], s: [Math.max(0.06, width * 0.26), radius * 0.30, radius * 0.20], color: 0xc9302c });
  // ---- spokes (5~10, slimmed tapered bars) + hub + centre cap
  for (let k = 0; k < spokes; k++) {
    const a = k * Math.PI * 2 / spokes;
    for (const sgn of [1, -1]) {
      b.add(S.unitBox, { p: [sgn * hw * 0.52, Math.cos(a) * radius * 0.38, Math.sin(a) * radius * 0.38], r: [a, 0, 0], s: [hw * 0.62, radius * 0.56, radius * 0.105], color: rimColor });
    }
  }
  b.add(new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width * 0.84, lowQ ? 12 : 20), { r: [0, 0, Math.PI / 2], color: 0xd4d9e5 });
  b.add(new THREE.CylinderGeometry(radius * 0.09, radius * 0.09, width * 0.90, 14), { r: [0, 0, Math.PI / 2], color: 0x22252c });
  const geo = b.build();
  wheelCache.set(key, geo);
  return geo;
}

function addTexQuad(parent, tex, mat, w, h, x, y, z, ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat || new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ');
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- model factory
export function buildVehicleModel(type, opts = {}) {
  const S = SHARED || initVehicleAssets(opts.assets);
  const def = VEHICLE_DEFS[type];
  const group = new THREE.Group();
  group.name = `car-${type}`;
  group.rotation.order = 'YXZ';
  const paintColor = opts.color !== undefined ? opts.color : def.defaultColor;
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor, roughness: 0.20, metalness: 0.60, clearcoat: 1.0, clearcoatRoughness: 0.035, envMapIntensity: 2.05, // v2.7 PBR clearcoat tuned to the HDRI environment
  });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xd0142c, toneMapped: false });
  const neonMat = new THREE.MeshBasicMaterial({ color: type === 'police' ? 0x3b7bff : type === 'taxi' ? 0xffd35c : type === 'moto' ? 0xff2a38 : def.accent, toneMapped: false });
  const paint = new GeoBatch(), det = new GeoBatch(), glass = new GeoBatch(), head = new GeoBatch(), tail = new GeoBatch(), neon = new GeoBatch();
  const B = S.unitBox, CYL = S.unitCyl;

  let wheelRadius = def.wheelR, wheelWidth = 0.25, rimColor = 0xb9c1d0;
  let wheelX = def.track / 2, wheelZ = def.wheelbase / 2;
  let headPositions = [], tailPositions = [];
  let lightBarSpec = null;
  let extraDecal = null;
  let wheelSpokes = 5, isBike = false, bikeWheels = null;

  if (type === 'sedan') {
    // ---- metallic-blue sporty sedan: hood scoop, front lip, multi-spoke wheels
    rimColor = 0xd8dde8; wheelWidth = 0.25; wheelSpokes = 10;
    paint.add(makePrism(1.46, 4.55, 1.60, 4.50, 0.38), { p: [0, 0.20, 0] });
    paint.add(makePrism(1.88, 4.50, 1.76, 4.38, 0.24, { topZ: -0.03 }), { p: [0, 0.57, 0] });
    paint.add(makePrism(1.72, 1.42, 1.58, 1.10, 0.095, { topZ: -0.16 }), { p: [0, 0.78, 1.42] });
    paint.add(makePrism(1.68, 0.98, 1.56, 0.86, 0.075), { p: [0, 0.78, -1.76] });
    paint.add(B, { p: [0, 1.235, -0.42], s: [1.36, 0.045, 1.34] });
    glass.add(makePrism(1.64, 2.08, 1.38, 1.38, 0.42, { topZ: -0.12 }), { p: [0, 0.79, -0.36] });
    // hood scoop + cowl + front lip + skirts
    det.add(B, { p: [0, 0.905, 1.42], s: [0.54, 0.06, 0.72], color: 0x0f1722 });
    det.add(B, { p: [0, 0.895, 1.72], s: [0.46, 0.035, 0.08], color: 0x0d1420 });
    det.add(B, { p: [0, 0.70, 1.74], s: [0.40, 0.025, 0.42], color: 0x111821 });
    det.add(B, { p: [0, 0.15, 2.20], s: [1.82, 0.055, 0.22], color: 0x0c0f16 });
    det.add(B, { p: [0, 0.19, -2.18], s: [1.78, 0.10, 0.22], color: 0x0c0f16 });
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.94, 0.22, 0], s: [0.06, 0.085, 2.52], color: 0x0c0f16 });
      det.add(B, { p: [sx * 0.86, 0.42, 1.58], s: [0.05, 0.14, 0.44], color: 0x0b0e15 });
      det.add(B, { p: [sx * 1.00, 0.965, 0.56], s: [0.10, 0.055, 0.15], color: 0x141a24 });
      det.add(CYL, { p: [sx * 0.42, 0.225, -2.25], r: [Math.PI / 2, 0, 0], s: [0.05, 0.18, 0.05], color: 0xc8cedc });
      head.add(B, { p: [sx * 0.62, 0.665, 2.235], s: [0.44, 0.065, 0.055] });
      head.add(B, { p: [sx * 0.70, 0.60, 2.22], s: [0.22, 0.03, 0.035] });
      headPositions.push([sx * 0.62, 0.665, 2.29]);
      tail.add(B, { p: [sx * 0.62, 0.71, -2.21], s: [0.46, 0.08, 0.045] });
      tailPositions.push([sx * 0.62, 0.71, -2.26]);
    }
    tail.add(B, { p: [0, 0.71, -2.205], s: [1.62, 0.035, 0.04] });
    wheelX = 0.87; wheelZ = 1.41;
    extraDecal = { kind: 'plate' };
  } else if (type === 'suv') {
    // ---- gray off-road SUV: roof rack, LED light bar, big off-road tires, bull bar, spare wheel
    rimColor = 0x3b3e46; wheelWidth = 0.34;
    paint.add(makePrism(1.60, 4.82, 1.88, 4.78, 0.60), { p: [0, 0.34, 0] });
    paint.add(makePrism(1.88, 4.74, 1.82, 4.68, 0.28, { topZ: -0.02 }), { p: [0, 0.94, 0] });
    paint.add(makePrism(1.74, 1.24, 1.66, 1.02, 0.11, { topZ: -0.10 }), { p: [0, 1.04, 1.68] });
    glass.add(makePrism(1.74, 2.92, 1.56, 2.42, 0.60, { topZ: -0.16 }), { p: [0, 1.06, -0.52] });
    paint.add(B, { p: [0, 1.72, -0.68], s: [1.66, 0.075, 2.58] });
    // roof rack + LED bar
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.75, 1.815, -0.68], s: [0.06, 0.075, 2.32], color: 0x171920 });
      det.add(B, { p: [sx * 0.75, 1.78, 0.42], s: [0.06, 0.10, 0.06], color: 0x171920 });
      det.add(B, { p: [sx * 0.75, 1.78, -1.78], s: [0.06, 0.10, 0.06], color: 0x171920 });
    }
    for (const z of [-1.5, -0.9, -0.3, 0.3]) det.add(B, { p: [0, 1.815, z], s: [1.50, 0.045, 0.055], color: 0x1a1c22 });
    det.add(B, { p: [0, 1.865, 0.32], s: [1.26, 0.08, 0.14], color: 0x111318 });
    head.add(B, { p: [0, 1.865, 0.398], s: [1.12, 0.045, 0.035] });
    // fender flares, bull bar, skid plate, side steps, mirrors
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.99, 0.43, 1.48], s: [0.10, 0.14, 0.88], color: 0x14161b });
      det.add(B, { p: [sx * 0.99, 0.43, -1.48], s: [0.10, 0.14, 0.88], color: 0x14161b });
      det.add(B, { p: [sx * 0.62, 0.58, 2.43], s: [0.075, 0.62, 0.075], color: 0x15171c });
      det.add(B, { p: [sx * 0.62, 0.50, 2.36], s: [0.06, 0.06, 0.14], color: 0x15171c });
      det.add(B, { p: [sx * 1.04, 1.16, 0.62], s: [0.14, 0.10, 0.10], color: 0x15171c });
      det.add(B, { p: [sx * 1.03, 0.30, 0.0], s: [0.14, 0.06, 2.15], color: 0x1c1f26 });
      head.add(B, { p: [sx * 0.66, 0.94, 2.335], s: [0.38, 0.13, 0.055] });
      headPositions.push([sx * 0.66, 0.94, 2.39]);
      tail.add(B, { p: [sx * 0.70, 1.02, -2.375], s: [0.26, 0.30, 0.05] });
      tailPositions.push([sx * 0.70, 1.02, -2.42]);
      det.add(CYL, { p: [sx * 0.52, 0.25, -2.34], r: [Math.PI / 2, 0, 0], s: [0.055, 0.16, 0.055], color: 0xb9bfcc });
    }
    det.add(B, { p: [0, 0.62, 2.47], s: [1.36, 0.07, 0.07], color: 0x15171c });
    det.add(B, { p: [0, 0.88, 2.47], s: [1.36, 0.07, 0.07], color: 0x15171c });
    det.add(B, { p: [0, 0.42, 2.45], s: [1.24, 0.11, 0.09], color: 0x1b1e25 });
    det.add(B, { p: [0, 0.44, -2.40], s: [1.86, 0.14, 0.12], color: 0x1b1e25 });
    // rear spare tire
    det.add(CYL, { p: [0, 0.88, -2.46], r: [Math.PI / 2, 0, 0], s: [0.35, 0.13, 0.35], color: 0x0d0d12 });
    det.add(CYL, { p: [0, 0.88, -2.535], r: [Math.PI / 2, 0, 0], s: [0.19, 0.05, 0.19], color: rimColor });
    wheelX = 0.87; wheelZ = 1.475;
  } else if (type === 'pickup') {
    // ---- orange off-road pickup: black hood panel, roll bar + top lights, off-road tires, side steps
    rimColor = 0x9aa0ad; wheelWidth = 0.32;
    paint.add(makePrism(1.58, 5.16, 1.88, 5.10, 0.58), { p: [0, 0.34, 0] });
    paint.add(makePrism(1.88, 5.10, 1.84, 5.04, 0.20, { topZ: -0.02 }), { p: [0, 0.92, 0] });
    paint.add(makePrism(1.82, 1.10, 1.70, 0.94, 0.10, { topZ: -0.08 }), { p: [0, 1.10, 1.76] });
    glass.add(makePrism(1.76, 1.66, 1.58, 1.28, 0.58, { topZ: -0.10 }), { p: [0, 1.10, 0.52] });
    paint.add(B, { p: [0, 1.70, 0.42], s: [1.64, 0.06, 1.40] });
    paint.add(B, { p: [0, 1.66, -0.28], s: [1.76, 0.52, 0.10] });
    // bed: floor + walls + tailgate
    det.add(B, { p: [0, 1.00, -1.62], s: [1.74, 0.05, 2.28], color: 0x181a20 });
    for (const sx of [1, -1]) paint.add(B, { p: [sx * 0.87, 1.10, -1.62], s: [0.10, 0.26, 2.32] });
    paint.add(B, { p: [0, 1.10, -2.76], s: [1.84, 0.26, 0.09] });
    // black hood panel
    det.add(makePrism(1.58, 1.00, 1.44, 0.84, 0.03, { topZ: -0.06 }), { p: [0, 1.195, 1.74], color: 0x15171c });
    det.add(B, { p: [0, 1.24, 1.32], s: [0.46, 0.025, 0.5], color: 0x0e1014 });
    // roll bar + top lights
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.78, 1.50, -0.58], s: [0.08, 0.75, 0.08], color: 0x15171c });
      det.add(B, { p: [sx * 0.78, 1.50, -2.12], s: [0.08, 0.75, 0.08], color: 0x15171c });
      det.add(B, { p: [sx * 0.78, 1.40, -1.35], s: [0.07, 0.06, 1.62], color: 0x15171c });
      det.add(B, { p: [sx * 0.99, 0.45, 1.64], s: [0.10, 0.13, 0.94], color: 0x14161b });
      det.add(B, { p: [sx * 0.99, 0.45, -1.62], s: [0.10, 0.13, 0.94], color: 0x14161b });
      det.add(B, { p: [sx * 1.03, 0.34, 0.45], s: [0.14, 0.06, 1.25], color: 0x1b1e24 });
      det.add(B, { p: [sx * 1.01, 1.18, 0.78], s: [0.12, 0.10, 0.09], color: 0x15171c });
      head.add(B, { p: [sx * 0.64, 1.00, 2.315], s: [0.36, 0.13, 0.055] });
      headPositions.push([sx * 0.64, 1.00, 2.37]);
      tail.add(B, { p: [sx * 0.74, 1.10, -2.815], s: [0.20, 0.28, 0.045] });
      tailPositions.push([sx * 0.74, 1.10, -2.86]);
    }
    det.add(B, { p: [0, 1.885, -0.58], s: [1.62, 0.08, 0.08], color: 0x15171c });
    for (const x of [-0.45, 0, 0.45]) {
      det.add(B, { p: [x, 1.955, -0.58], s: [0.24, 0.11, 0.17], color: 0x111318 });
      head.add(B, { p: [x, 1.955, -0.49], s: [0.19, 0.08, 0.035] });
    }
    det.add(B, { p: [0, 0.27, 2.62], s: [1.84, 0.14, 0.16], color: 0x191c22 });
    det.add(B, { p: [0, 0.31, -2.82], s: [1.84, 0.14, 0.14], color: 0x191c22 });
    det.add(B, { p: [0, 1.60, -2.77], s: [0.36, 0.07, 0.03], color: 0x1b1e24 });
    wheelX = 0.86; wheelZ = 1.62;
  } else if (type === 'van') {
    // ---- dark-gray cargo van: tall box body, roof rack, side & rear ladder
    rimColor = 0xaeb4c0; wheelWidth = 0.27;
    paint.add(makePrism(1.84, 5.20, 1.96, 5.16, 1.52), { p: [0, 0.45, -0.06] });
    paint.add(makePrism(1.96, 5.16, 1.88, 5.04, 0.18, { topZ: -0.02 }), { p: [0, 1.97, -0.06] });
    paint.add(makePrism(1.84, 0.74, 1.72, 0.46, 0.66, { topZ: -0.12 }), { p: [0, 0.74, 2.52] });
    glass.add(B, { p: [0, 1.50, 2.44], s: [1.70, 0.64, 0.06], r: [-0.24, 0, 0] });
    for (const sx of [1, -1]) {
      glass.add(B, { p: [sx * 0.978, 1.52, 1.78], s: [0.035, 0.56, 0.76] });
      det.add(B, { p: [sx * 0.986, 1.18, -0.72], s: [0.035, 1.46, 2.62], color: 0x2c2f36 });
      det.add(B, { p: [sx * 0.994, 1.18, 0.62], s: [0.045, 1.56, 0.045], color: 0x1c1e24 });
      det.add(B, { p: [sx * 0.994, 1.06, 1.22], s: [0.05, 0.06, 0.18], color: 0x15171c });
      det.add(B, { p: [sx * 0.80, 2.205, -0.2], s: [0.06, 0.08, 3.55], color: 0x191c22 });
      det.add(B, { p: [sx * 0.80, 2.14, 1.35], s: [0.06, 0.09, 0.06], color: 0x191c22 });
      det.add(B, { p: [sx * 0.80, 2.14, -1.75], s: [0.06, 0.09, 0.06], color: 0x191c22 });
      det.add(B, { p: [sx * 1.04, 1.52, 2.02], s: [0.12, 0.12, 0.09], color: 0x15171c });
      head.add(B, { p: [sx * 0.64, 0.88, 2.84], s: [0.34, 0.14, 0.055] });
      headPositions.push([sx * 0.64, 0.88, 2.89]);
      tail.add(B, { p: [sx * 0.84, 1.06, -2.725], s: [0.12, 0.42, 0.045] });
      tailPositions.push([sx * 0.84, 1.06, -2.77]);
    }
    for (const z of [-1.6, -0.8, 0, 0.8]) det.add(B, { p: [0, 2.205, z], s: [1.64, 0.05, 0.06], color: 0x1b1e25 });
    // rear ladder (left side of rear doors)
    for (const x of [0.56, 0.90]) det.add(B, { p: [x, 1.18, -2.785], s: [0.045, 1.92, 0.045], color: 0x22252c });
    for (const y of [0.42, 0.72, 1.02, 1.32, 1.62, 1.92]) det.add(B, { p: [0.73, y, -2.81], s: [0.36, 0.035, 0.035], color: 0x22252c });
    det.add(B, { p: [0, 1.18, -2.735], s: [0.035, 1.75, 0.02], color: 0x181a20 });
    det.add(B, { p: [0, 0.42, 2.86], s: [1.86, 0.16, 0.14], color: 0x1a1d23 });
    det.add(B, { p: [0, 0.43, -2.75], s: [1.90, 0.14, 0.12], color: 0x1a1d23 });
    wheelX = 0.88; wheelZ = 1.68;
  } else if (type === 'police') {
    // ---- black & white POLICE sedan: push bar, red/blue flashing lightbar, POLICE side decals
    rimColor = 0x9da4b2; wheelWidth = 0.25;
    paint.add(makePrism(1.46, 4.58, 1.58, 4.52, 0.42), { p: [0, 0.22, 0] });
    paint.add(makePrism(1.90, 4.54, 1.82, 4.44, 0.22), { p: [0, 0.63, 0] });
    paint.add(makePrism(1.76, 1.42, 1.60, 1.14, 0.085, { topZ: -0.14 }), { p: [0, 0.84, 1.36] });
    paint.add(makePrism(1.76, 1.06, 1.66, 0.96, 0.075), { p: [0, 0.84, -1.72] });
    paint.add(B, { p: [0, 1.255, -0.40], s: [1.40, 0.045, 1.34] });
    glass.add(makePrism(1.68, 2.04, 1.44, 1.36, 0.41, { topZ: -0.10 }), { p: [0, 0.84, -0.33] });
    // black hood / black roof / black trunk (classic black & white livery)
    det.add(makePrism(1.56, 1.06, 1.46, 0.88, 0.035, { topZ: -0.08 }), { p: [0, 0.925, 1.38], color: 0x101116 });
    det.add(B, { p: [0, 1.287, -0.36], s: [1.42, 0.04, 1.38], color: 0x101116 });
    det.add(B, { p: [0, 0.93, -1.72], s: [1.58, 0.035, 0.86], color: 0x101116 });
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.956, 0.42, 0], s: [0.03, 0.20, 3.34], color: 0x101116 });
      det.add(B, { p: [sx * 0.985, 0.90, 0.46], s: [0.10, 0.055, 0.16], color: 0x0f1014 });
      det.add(B, { p: [sx * 0.47, 0.55, 2.36], s: [0.075, 0.56, 0.075], color: 0x13141a });
      det.add(B, { p: [sx * 0.47, 0.50, 2.30], s: [0.06, 0.06, 0.16], color: 0x13141a });
      head.add(B, { p: [sx * 0.62, 0.65, 2.29], s: [0.44, 0.09, 0.055] });
      headPositions.push([sx * 0.62, 0.65, 2.34]);
      tail.add(B, { p: [sx * 0.60, 0.72, -2.30], s: [0.50, 0.095, 0.05] });
      tailPositions.push([sx * 0.60, 0.72, -2.36]);
    }
    det.add(B, { p: [0, 0.46, 2.42], s: [1.36, 0.075, 0.075], color: 0x13141a });
    det.add(B, { p: [0, 0.72, 2.42], s: [1.36, 0.075, 0.075], color: 0x13141a });
    det.add(B, { p: [0, 0.55, 2.31], s: [0.92, 0.16, 0.06], color: 0x0c0d12 });
    det.add(B, { p: [0, 0.32, 2.33], s: [1.86, 0.10, 0.12], color: 0x1a1c28 });
    det.add(B, { p: [0, 0.33, -2.35], s: [1.88, 0.11, 0.12], color: 0x1a1c28 });
    det.add(B, { p: [0, 1.325, -0.22], s: [1.25, 0.065, 0.26], color: 0x121319 });
    det.add(CYL, { p: [0.92, 0.98, 0.56], r: [Math.PI / 2, 0, 0], s: [0.055, 0.16, 0.055], color: 0x1a1c24 });
    det.add(B, { p: [0.88, 1.02, 0.58], s: [0.04, 0.10, 0.04], color: 0x121319 });
    det.add(CYL, { p: [-0.5, 1.56, -0.98], s: [0.014, 0.56, 0.014], color: 0x1c1e26 });
    det.add(CYL, { p: [-0.46, 0.23, -2.35], r: [Math.PI / 2, 0, 0], s: [0.05, 0.16, 0.05], color: 0xb9bfcc });
    wheelX = 0.875; wheelZ = 1.43;
    lightBarSpec = true;
    extraDecal = { kind: 'police' };
  } else if (type === 'taxi') {
    // ---- yellow TAXI sedan: checker side stripe + roof TAXI sign
    rimColor = 0xa9afbc; wheelWidth = 0.25;
    paint.add(makePrism(1.44, 4.46, 1.56, 4.40, 0.42), { p: [0, 0.24, 0] });
    paint.add(makePrism(1.86, 4.42, 1.78, 4.32, 0.20), { p: [0, 0.64, 0] });
    paint.add(makePrism(1.68, 1.32, 1.58, 1.08, 0.085, { topZ: -0.12 }), { p: [0, 0.835, 1.38] });
    paint.add(makePrism(1.70, 1.00, 1.62, 0.90, 0.07), { p: [0, 0.835, -1.72] });
    paint.add(B, { p: [0, 1.275, -0.33], s: [1.40, 0.045, 1.36] });
    glass.add(makePrism(1.66, 2.02, 1.44, 1.38, 0.43, { topZ: -0.08 }), { p: [0, 0.84, -0.28] });
    det.add(B, { p: [0, 0.34, 2.29], s: [1.88, 0.11, 0.14], color: 0x13141a });
    det.add(B, { p: [0, 0.34, -2.29], s: [1.88, 0.11, 0.14], color: 0x13141a });
    det.add(B, { p: [0, 0.56, 2.26], s: [0.8, 0.13, 0.06], color: 0x0d0e13 });
    det.add(B, { p: [0, 1.315, -0.20], s: [0.70, 0.045, 0.28], color: 0x121319 });
    det.add(CYL, { p: [-0.45, 0.25, -2.28], r: [Math.PI / 2, 0, 0], s: [0.048, 0.16, 0.048], color: 0xb9bfcc });
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.96, 0.93, 0.48], s: [0.10, 0.055, 0.16], color: 0x0f1014 });
      det.add(B, { p: [sx * 0.915, 0.89, 0.48], s: [0.09, 0.025, 0.05], color: 0x0f1014 });
      head.add(B, { p: [sx * 0.60, 0.65, 2.255], s: [0.42, 0.09, 0.055] });
      headPositions.push([sx * 0.60, 0.65, 2.30]);
      tail.add(B, { p: [sx * 0.58, 0.72, -2.265], s: [0.46, 0.10, 0.05] });
      tailPositions.push([sx * 0.58, 0.72, -2.30]);
    }
    wheelX = 0.855; wheelZ = 1.40;
    extraDecal = { kind: 'taxi' };
  } else if (type === 'moto') {
    // ---- black & red sport bike: 2 wheels, cowl, side exhausts, windscreen
    rimColor = 0xd0d5df; wheelWidth = 0.14; wheelSpokes = 6; isBike = true;
    // engine + frame + swingarm
    det.add(B, { p: [0, 0.50, 0.02], s: [0.30, 0.36, 0.58], color: 0x1d1f25 });
    det.add(B, { p: [0, 0.62, 0.30], s: [0.36, 0.26, 0.34], color: 0x22252c });
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.17, 0.40, -0.22], s: [0.08, 0.42, 0.10], r: [0.32, 0, 0], color: 0x2a2d34 });
      det.add(B, { p: [sx * 0.145, 0.58, 0.48], s: [0.045, 0.95, 0.045], r: [0.40, 0, 0], color: 0xbfc5d0 });
      det.add(B, { p: [sx * 0.26, 1.00, 0.44], s: [0.10, 0.055, 0.07], color: 0x111318 });
      det.add(B, { p: [sx * 0.27, 0.36, -0.10], s: [0.14, 0.045, 0.06], color: 0x1d1f25 });
      det.add(CYL, { p: [sx * 0.22, 0.38, -0.52], r: [Math.PI / 2, 0, 0], s: [0.062, 0.72, 0.062], color: 0xaeb4c0 });
      det.add(CYL, { p: [sx * 0.22, 0.38, -0.90], r: [Math.PI / 2, 0, 0], s: [0.078, 0.12, 0.078], color: 0x30333a });
    }
    det.add(B, { p: [0, 0.985, 0.42], s: [0.60, 0.045, 0.055], color: 0x1a1c22 });
    det.add(B, { p: [0, 0.52, -0.20], s: [0.44, 0.12, 0.74], color: 0x1b1d23 });
    // fairing / tank / tail (red accent parts as paint)
    paint.add(makePrism(0.46, 1.10, 0.38, 0.72, 0.34, { topZ: -0.05 }), { p: [0, 0.62, 0.20] });
    paint.add(makePrism(0.42, 0.56, 0.32, 0.32, 0.22, { topZ: -0.10 }), { p: [0, 0.88, -0.36] });
    paint.add(makePrism(0.38, 0.54, 0.30, 0.36, 0.14, { topZ: -0.08 }), { p: [0, 0.60, 0.80] });
    paint.add(makePrism(0.42, 0.40, 0.46, 0.26, 0.30, { topZ: 0.02 }), { p: [0, 0.72, 0.62] });
    det.add(B, { p: [0, 0.86, -0.28], s: [0.28, 0.07, 0.64], color: 0x14151a }); // seat
    glass.add(B, { p: [0, 1.05, 0.60], s: [0.34, 0.38, 0.035], r: [-0.55, 0, 0] }); // windscreen
    head.add(B, { p: [0, 0.84, 0.87], s: [0.20, 0.13, 0.06] }); headPositions.push([0, 0.84, 0.93]);
    tail.add(B, { p: [0, 0.80, -0.80], s: [0.16, 0.06, 0.04] }); tailPositions.push([0, 0.80, -0.85]);
    neon.add(B, { p: [0, 0.24, 0.02], s: [0.02, 0.025, 1.10] });
    bikeWheels = [{ x: 0, z: 0.74, r: def.wheelR, w: 0.13, front: true }, { x: 0, z: -0.72, r: def.wheelR + 0.02, w: 0.19, front: false }];
    wheelRadius = def.wheelR;
  } else { // supercar — v2.8 HIGH-POLY: bevel-extruded smooth shell, spline canopy, torus wheel arches, rounded mirrors, dual mufflers
    // ---- orange Lamborghini-style supercar: low wedge, carbon hood, Y white DRL, big wing, bronze 10-spoke wheels
    rimColor = 0xb07a3a; wheelWidth = 0.30; wheelSpokes = 10;
    // 1) curved main body shell: closed side-profile Catmull-Rom spline extruded across 1.98 m with a 4-segment bevel
    const shellProfile = [
      [2.26, 0.22], [2.24, 0.36], [2.08, 0.50], [1.78, 0.64], [1.42, 0.735], [1.0, 0.72], [0.55, 0.695], [0.05, 0.685],
      [-0.45, 0.70], [-0.95, 0.78], [-1.42, 0.845], [-1.86, 0.82], [-2.12, 0.75], [-2.24, 0.62], [-2.27, 0.44], [-2.22, 0.26],
      [-2.02, 0.14], [-1.4, 0.115], [-0.5, 0.11], [0.5, 0.11], [1.4, 0.12], [2.0, 0.145],
    ];
    paint.add(makeBevelExtrude(shellProfile, 1.98, { bevel: 0.085, bevelSegments: 4, samples: 5 }), { p: [0, 0, 0] });
    // 2) teardrop glass canopy (spline profile extruded with a generous bevel → curved greenhouse)
    const canopyProfile = [[0.95, 0.69], [0.62, 0.84], [0.30, 0.95], [-0.05, 1.02], [-0.45, 1.05], [-0.85, 1.02], [-1.20, 0.94], [-1.42, 0.84]];
    glass.add(makeBevelExtrude(canopyProfile, 1.34, { bevel: 0.16, bevelSegments: 5, samples: 5 }), { p: [0, 0, 0] });
    // painted roof spine + carbon engine cover / hood
    const roofProfile = [[0.16, 0.975], [-0.1, 1.048], [-0.45, 1.062], [-0.8, 1.03], [-1.02, 0.975]];
    paint.add(makeBevelExtrude(roofProfile, 0.95, { bevel: 0.06, bevelSegments: 3, samples: 5 }), { p: [0, 0.014, 0] });
    const hoodProfile = [[1.84, 0.655], [1.58, 0.715], [1.30, 0.755], [1.02, 0.742], [0.78, 0.715]];
    det.add(makeBevelExtrude(hoodProfile, 1.06, { bevel: 0.03, bevelSegments: 3, samples: 5 }), { p: [0, 0.008, 0], color: 0x111216 });
    det.add(B, { p: [0, 0.878, -1.62], s: [1.34, 0.04, 0.56], color: 0x111216 });
    det.add(B, { p: [0, 0.90, -1.62], s: [0.42, 0.045, 0.34], color: 0x15171c });
    // 3) torus wheel arches + sculpted fender flares + dark wheel wells
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const wx = sx * 0.885, wz = sz * 1.40;
      paint.add(new THREE.TorusGeometry(def.wheelR + 0.03, 0.05, 8, 28, Math.PI), { p: [wx, def.wheelR, wz], r: [0, Math.PI / 2, 0] });
      paint.add(new THREE.TorusGeometry(def.wheelR + 0.03, 0.035, 6, 24, Math.PI), { p: [sx * 0.955, def.wheelR, wz], r: [0, Math.PI / 2, 0] });
      det.add(new THREE.CylinderGeometry(def.wheelR - 0.005, def.wheelR - 0.005, 0.30, 22, 1, true), { p: [wx, def.wheelR, wz], r: [0, 0, Math.PI / 2], color: 0x08090c });
    }
    // 4) aero + details: skirts, splitter, diffuser strakes, swan-neck wing, rounded mirrors, 4 round exhaust tips, Y DRL
    for (const sx of [1, -1]) {
      det.add(B, { p: [sx * 0.975, 0.175, 0.0], s: [0.09, 0.075, 2.44], color: 0x111216 });
      det.add(B, { p: [sx * 0.60, 1.20, -2.06], s: [0.05, 0.32, 0.14], color: 0x111216 });
      det.add(B, { p: [sx * 1.02, 1.25, -2.10], s: [0.04, 0.19, 0.48], color: 0x15161b });
      det.add(B, { p: [sx * 0.60, 0.70, 0.72], s: [0.07, 0.05, 0.13], color: 0x111216 });
      paint.add(new THREE.SphereGeometry(1, 16, 10), { p: [sx * 0.99, 0.75, 0.72], s: [0.10, 0.045, 0.065] });
      // Y-shaped white LED DRL
      head.add(B, { p: [sx * 0.66, 0.585, 2.29], s: [0.30, 0.048, 0.035], r: [0, 0, sx * -0.24] });
      head.add(B, { p: [sx * 0.72, 0.648, 2.28], s: [0.16, 0.033, 0.035], r: [0, 0, sx * 0.45] });
      head.add(B, { p: [sx * 0.55, 0.525, 2.295], s: [0.14, 0.033, 0.035], r: [0, 0, sx * 0.45] });
      headPositions.push([sx * 0.66, 0.58, 2.34]);
      tail.add(B, { p: [sx * 0.82, 0.78, -2.235], s: [0.07, 0.15, 0.045] });
      tailPositions.push([sx * 0.66, 0.86, -2.30]);
      neon.add(B, { p: [sx * 0.995, 0.20, 0], s: [0.02, 0.026, 2.30] });
      // dual round mufflers per side
      for (const off of [0.72, 0.58]) det.add(CYL, { p: [sx * off, 0.225, -2.275], r: [Math.PI / 2, 0, 0], s: [0.05, 0.13, 0.05], color: 0x34383f });
    }
    det.add(B, { p: [0, 1.235, -2.10], s: [2.08, 0.042, 0.44], color: 0x15161b });
    det.add(B, { p: [0, 0.15, 2.24], s: [1.70, 0.04, 0.20], color: 0x111216 });
    for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) det.add(B, { p: [k, 0.27, -2.275], s: [0.045, 0.19, 0.22], color: 0x111216 });
    tail.add(B, { p: [0, 0.885, -2.25], s: [1.72, 0.07, 0.045] });
    wheelX = 0.885; wheelZ = 1.40;
    extraDecal = { kind: 'plate' };
  }

  // -------- v2.8 high-poly add-ons for the other major vehicles: curved torus wheel-arch flares, rounded mirrors
  if (type !== 'moto' && type !== 'supercar') {
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      paint.add(new THREE.TorusGeometry(wheelRadius + 0.03, 0.045, 7, 24, Math.PI), { p: [sx * (wheelX + 0.03), wheelRadius, sz * wheelZ], r: [0, Math.PI / 2, 0] });
    }
    const mirrorY = type === 'van' ? 1.55 : (type === 'suv' ? 1.20 : (type === 'pickup' ? 1.24 : 0.98));
    const mirrorX = type === 'van' ? 1.06 : (type === 'suv' || type === 'pickup' ? 1.06 : 1.00);
    const mirrorZ = type === 'van' ? 2.10 : (type === 'suv' ? 0.66 : (type === 'pickup' ? 0.82 : 0.58));
    for (const sx of [1, -1]) {
      paint.add(new THREE.SphereGeometry(1, 14, 10), { p: [sx * mirrorX, mirrorY, mirrorZ], s: [0.105, 0.075, 0.065] });
      det.add(B, { p: [sx * (mirrorX - 0.09), mirrorY - 0.04, mirrorZ], s: [0.08, 0.045, 0.05], color: 0x15171c });
    }
  }

  // -------- build merged meshes
  const addBatch = (batch, material) => {
    const geo = batch.build();
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  addBatch(paint, paintMat);
  addBatch(det, S.detailMat);
  const glassMesh = addBatch(glass, S.glassMat);
  if (glassMesh) glassMesh.castShadow = false;
  addBatch(head, S.headMat);
  const tailMesh = addBatch(tail, tailMat); if (tailMesh) tailMesh.castShadow = false;
  const neonMesh = addBatch(neon, neonMat); if (neonMesh) neonMesh.castShadow = false;

  // -------- wheels
  const wheels = [];
  const wheelSpecs = bikeWheels || [1, -1].flatMap((sz) => [1, -1].map((sx) => ({ x: sx * wheelX, z: sz * wheelZ, r: wheelRadius, w: wheelWidth, front: sz > 0 })));
  for (const spec of wheelSpecs) {
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, spec.r, spec.z);
    const mesh = new THREE.Mesh(getWheelGeo(spec.r, spec.w, rimColor, wheelSpokes), S.wheelMat);
    mesh.castShadow = true;
    pivot.add(mesh);
    group.add(pivot);
    wheels.push({ pivot, mesh, front: spec.front, x: spec.x, z: spec.z });
  }

  // -------- soft shadow + underglow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(def.width * 1.42, def.length * 1.08), new THREE.MeshBasicMaterial({ map: S.blobTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.035; shadow.renderOrder = 1; group.add(shadow);
  const underglowMat = S.underMatBase.clone();
  underglowMat.color.setHex(def.glow);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(def.width * 1.5, def.length * 1.02), underglowMat);
  under.rotation.x = -Math.PI / 2; under.position.y = 0.048; under.renderOrder = 2; group.add(under);

  // -------- nitro flames (hidden unless boosting)
  const nitroMat = S.nitroMatBase.clone();
  nitroMat.color.setHex(def.glow);
  const nitroMeshes = [];
  for (const sx of isBike ? [] : [1, -1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.75, 6), nitroMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(sx * 0.38, 0.30, -2.48);
    cone.visible = false; group.add(cone); nitroMeshes.push(cone);
  }

  // -------- light glow sprites
  const sprites = [];
  for (const hp of headPositions) {
    const sp = new THREE.Sprite(S.headSpriteMat);
    sp.position.set(hp[0], hp[1], hp[2]); sp.scale.set(1.35, 0.95, 1); group.add(sp); sprites.push(sp);
  }
  for (const tp of tailPositions) {
    const sp = new THREE.Sprite(S.tailSpriteMat);
    sp.position.set(tp[0], tp[1], tp[2]); sp.scale.set(1.15, 0.72, 1); group.add(sp); sprites.push(sp);
  }

  // -------- headlight volumetric beams + ground light pool (night / rain)
  let beamMesh = null, headPool = null;
  if (headPositions.length) {
    const len = isBike ? 5.4 : 8.2, rEnd = isBike ? 0.92 : 1.68; // v2.7: longer, wider volumetric beam
    const srcCone = new THREE.ConeGeometry(rEnd, len, 10, 1, true);
    srcCone.rotateX(-Math.PI / 2); srcCone.translate(0, 0, len / 2);
    const sc = srcCone.index ? srcCone.toNonIndexed() : srcCone;
    const spa = sc.attributes.position, sna = sc.attributes.normal, sua = sc.attributes.uv;
    const bPos = [], bNor = [], bUv = [];
    for (const hp of headPositions) {
      for (let i = 0; i < spa.count; i++) {
        const lz = spa.getZ(i);
        bPos.push(spa.getX(i) + hp[0], spa.getY(i) + hp[1] - lz * 0.07, lz + hp[2]);
        bNor.push(sna.getX(i), sna.getY(i), sna.getZ(i));
        bUv.push(sua.getX(i), sua.getY(i));
      }
    }
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    beamGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bNor, 3));
    beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
    beamMesh = new THREE.Mesh(beamGeo, S.beamMat);
    beamMesh.renderOrder = 4; beamMesh.frustumCulled = false; beamMesh.userData.noReflect = true; group.add(beamMesh);
    headPool = new THREE.Mesh(new THREE.PlaneGeometry(isBike ? 1.5 : def.width * 2.2, isBike ? 3.4 : 5.6), S.headPoolMat);
    headPool.rotation.x = -Math.PI / 2;
    headPool.position.set(0, 0.058, isBike ? 1.9 : def.length / 2 + 2.5);
    headPool.renderOrder = 2; group.add(headPool);
  }

  // -------- type-specific extras
  let lightBar = null;
  if (lightBarSpec) {
    const redMat = new THREE.MeshBasicMaterial({ color: 0x4a070d, toneMapped: false });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x071340, toneMapped: false });
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.105, 0.22), redMat); red.position.set(-0.33, 1.40, -0.22); group.add(red);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.105, 0.22), blueMat); blue.position.set(0.33, 1.40, -0.22); group.add(blue);
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.22), new THREE.MeshBasicMaterial({ color: 0xdde6ff, toneMapped: false })); center.position.set(0, 1.40, -0.22); group.add(center);
    const redSprites = [], blueSprites = [];
    for (const zz of [-0.38, -0.06]) {
      const rs = new THREE.Sprite(new THREE.SpriteMaterial({ map: S.glowTex, color: 0xff2a44, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      rs.position.set(-0.33, 1.42, zz); rs.scale.set(2.4, 1.8, 1); group.add(rs); redSprites.push(rs);
      const bs = new THREE.Sprite(new THREE.SpriteMaterial({ map: S.glowTex, color: 0x3d7bff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      bs.position.set(0.33, 1.42, zz); bs.scale.set(2.4, 1.8, 1); group.add(bs); blueSprites.push(bs);
    }
    lightBar = { redMat, blueMat, red, blue, redSprites, blueSprites };
  }
  // decals
  if (extraDecal?.kind === 'plate') {
    addTexQuad(group, S.plateTex, S.plateMat, 0.42, 0.13, 0, 0.47, -2.26, Math.PI);
  } else if (extraDecal?.kind === 'police') {
    for (const sx of [1, -1]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), S.policeDoorMat);
      d.position.set(sx * 0.962, 0.55, -0.18); d.rotation.y = sx * Math.PI / 2;
      group.add(d);
    }
    addTexQuad(group, S.plateTex, S.plateMat, 0.42, 0.13, 0, 0.42, -2.37, Math.PI);
    // roof unit number
  } else if (extraDecal?.kind === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.22), S.taxiMat);
    sign.position.set(0, 1.43, -0.20); group.add(sign);
    for (const sx of [1, -1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 0.13), S.checkerMat);
      strip.position.set(sx * 0.937, 0.58, -0.08); strip.rotation.y = sx * Math.PI / 2;
      group.add(strip);
    }
    addTexQuad(group, S.plateTex, S.plateMat, 0.42, 0.13, 0, 0.45, -2.36, Math.PI);
  }

  // -------- API
  function setPaint(hex) { paintMat.color.setHex(hex); }
  function updateVisual(time, state = {}) {
    // brake light brightness
    if (state.brake) tailMat.color.setHex(0xff5c72); else tailMat.color.setHex(0xd0142c);
    if (underglowMat) underglowMat.opacity = (0.42 + 0.10 * Math.sin(time * 2.6)) * (state.glowScale ?? 1) * (0.62 + VEHICLE_ENV.night * 0.5);
    const lightsOn = VEHICLE_ENV.night > 0.04 || VEHICLE_ENV.wetness > 0.5 || (VEHICLE_ENV.day !== undefined && VEHICLE_ENV.day < 0.52); // v2.7: night / rain / sunset-dusk
    if (beamMesh) { beamMesh.visible = lightsOn; headPool.visible = lightsOn; }
    for (const nm of nitroMeshes) {
      nm.visible = !!state.boosting;
      if (nm.visible) nm.scale.set(1, 0.8 + 0.45 * Math.sin(time * 41), 1);
    }
    if (lightBar) {
      if (state.siren) {
        const ph = Math.floor(time * 7.5) % 2;
        const redOn = ph === 0, blueOn = !redOn;
        lightBar.redMat.color.setHex(redOn ? 0xff2238 : 0x3a060b);
        lightBar.blueMat.color.setHex(blueOn ? 0x2b66ff : 0x061035);
        for (const s of lightBar.redSprites) s.material.opacity = redOn ? 0.95 : 0.08;
        for (const s of lightBar.blueSprites) s.material.opacity = blueOn ? 0.95 : 0.08;
      } else {
        lightBar.redMat.color.setHex(0x3a060b); lightBar.blueMat.color.setHex(0x061035);
        for (const s of lightBar.redSprites) s.material.opacity = 0;
        for (const s of lightBar.blueSprites) s.material.opacity = 0;
      }
    }
  }
  updateVisual(0, {});
  return {
    group, type, def, paintMat, tailMat, headMat: S.headMat, neonMat, wheels, sprites, nitroMeshes,
    lightBar, underglow: under, shadow, wheelRadius, setPaint, updateVisual, beamMesh, headPool,
  };
}
