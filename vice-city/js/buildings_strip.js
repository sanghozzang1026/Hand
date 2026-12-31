// VANTA v2.8 — 3D builders for the two new eastern districts:
//   · VANTA ARCHITECTURE STRIP  — the 12 VantaBuildings types in one row (x 352..691, fronts +Z toward the boulevard)
//   · SKYSCRAPER DISTRICT       — 10 Brickell-style 32~45F supertalls on a plaza two rows deep (x 340..700, z -236..-40)
// Everything repeated is GPU-instanced (THREE.InstancedMesh): building parts inside buildings_kit.js, and the
// seeded street furniture here (lamps, trees, benches, bins, bollards, planters) with setColorAt tint variation.
import * as THREE from '../vendor/three.module.min.js';
import { VantaBuildings } from './buildings_kit.js?v=2.9.2';
import { makeAsphaltMaps, makeSidewalkMaps, makeGlowTexture } from './textures.js?v=2.9.2';
import { createLandmarkDistrict } from './landmarks.js?v=2.9.2';
import {
  STRIP_BOUNDS, STRIP_ROAD, STRIP_PROMENADE_Z, STRIP_BUILDINGS, STRIP_PROPS,
  SKY_BOUNDS, SKY_TOWERS, SKY_LANDMARKS, SKY_PROPS, SKY_PLAZA_Z,
} from './buildings_strip_data.js';

function scaleBoxUV(geo, w, h, d, tileW = 8, tileH = 8) {
  const uv = geo.attributes.uv, nor = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, uv.getX(i) * Math.max(0.5, w / tileW), uv.getY(i) * Math.max(0.5, d / tileW));
    else { const fw = nx > 0.5 ? d : w; uv.setXY(i, uv.getX(i) * Math.max(0.35, fw / tileW), uv.getY(i) * Math.max(0.35, h / tileH)); }
  }
  uv.needsUpdate = true;
  return geo;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _c = new THREE.Color();

function makeInstanced(geo, mat, list, fn, { castShadow = true, receiveShadow = true, name = '' } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  im.name = name; im.castShadow = castShadow; im.receiveShadow = receiveShadow;
  let hasColor = false;
  list.forEach((it, i) => {
    const r = fn(it, i); // { x,y,z, ry, sx,sy,sz, color }
    _p.set(r.x, r.y, r.z); _e.set(0, r.ry || 0, 0); _q.setFromEuler(_e);
    _s.set(r.sx ?? 1, r.sy ?? 1, r.sz ?? 1); _m.compose(_p, _q, _s);
    im.setMatrixAt(i, _m);
    if (r.color !== undefined && r.color !== null) { _c.set(r.color); im.setColorAt(i, _c); hasColor = true; }
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
  return im;
}

// ------------------------------------------------------------------------------------------------ street furniture (InstancedMesh)
function buildFurniture(group, stripProps, skyProps, glowTex) {
  const all = [...stripProps, ...skyProps];
  const lamps = all.filter((p) => p.kind.endsWith('_lamp'));
  const trees = all.filter((p) => p.kind.endsWith('_tree'));
  const benches = all.filter((p) => p.kind.endsWith('_bench'));
  const bins = all.filter((p) => p.kind.endsWith('_bin'));
  const bollards = all.filter((p) => p.kind.endsWith('_bollard'));
  const planters = all.filter((p) => p.kind.endsWith('_planter'));
  const mats = {};
  const out = {};

  // --- street lamps: pole + arm + bulb + additive glow plane (seeded scale & colour temperature)
  mats.lampPole = new THREE.MeshStandardMaterial({ color: 0x2c313c, roughness: 0.38, metalness: 0.78, envMapIntensity: 1.1 });
  mats.lampBulb = new THREE.MeshBasicMaterial({ color: 0x8a7a5a, toneMapped: false });
  mats.lampGlow = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  const poleGeo = new THREE.CylinderGeometry(0.075, 0.13, 1, 8);
  const armGeo = new THREE.BoxGeometry(1, 1, 1);
  const bulbGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  out.lampPole = makeInstanced(poleGeo, mats.lampPole, lamps, (p) => {
    const s = p.scale || 1; const h = 5.8 * s;
    const offZ = -Math.cos(p.rotY || 0) * 0; // pole at prop position
    return { x: p.x, y: p.baseY + h / 2, z: p.z, ry: p.rotY || 0, sx: s, sy: h, sz: s };
  }, { name: 'stripInst-lampPole' });
  out.lampArm = makeInstanced(armGeo, mats.lampPole, lamps, (p) => {
    const s = p.scale || 1; const ry = p.rotY || 0;
    // arm reaches toward the road: rotY=0 → arm points -Z (north kerb lamps reach +Z? handled by rotY π on south side)
    const dz = (ry === 0 ? 1 : -1) * 0.75 * s;
    return { x: p.x, y: p.baseY + 5.75 * s, z: p.z + dz, ry, sx: 0.12 * s, sy: 0.12 * s, sz: 1.7 * s };
  }, { name: 'stripInst-lampArm', castShadow: false });
  out.lampBulb = makeInstanced(bulbGeo, mats.lampBulb, lamps, (p) => {
    const s = p.scale || 1; const ry = p.rotY || 0;
    const dz = (ry === 0 ? 1 : -1) * 1.45 * s;
    // colour temperature variation (amber sodium ↔ warm white) via seeded hue
    const hue = p.hue ?? 0.04;
    _c.setHSL(0.09 + hue, 0.72, 0.62);
    return { x: p.x, y: p.baseY + 5.62 * s, z: p.z + dz, ry, sx: s, sy: s * 0.8, sz: s, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-lampBulb', castShadow: false, receiveShadow: false });
  out.lampGlow = makeInstanced(glowGeo, mats.lampGlow, lamps, (p) => {
    const s = p.scale || 1; const ry = p.rotY || 0;
    const dz = (ry === 0 ? 1 : -1) * 1.45 * s;
    _c.setHSL(0.08 + (p.hue ?? 0.04), 0.75, 0.64);
    return { x: p.x, y: p.baseY + 5.62 * s, z: p.z + dz, ry: 0, sx: 3.4 * s, sy: 3.4 * s, sz: 1, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-lampGlow', castShadow: false, receiveShadow: false });
  out.lampGlow.renderOrder = 4;

  // --- street trees: trunk + canopy (icosahedron blobs, seeded scale & green tint)
  mats.trunk = new THREE.MeshStandardMaterial({ color: 0x5a3d28, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25 });
  mats.canopy = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.3 });
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1, 7);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  out.treeTrunk = makeInstanced(trunkGeo, mats.trunk, trees, (p) => {
    const s = p.scale || 1; const h = 2.6 * s;
    return { x: p.x, y: p.baseY + h / 2, z: p.z, ry: p.rotY || 0, sx: s, sy: h, sz: s };
  }, { name: 'stripInst-treeTrunk' });
  out.treeCanopy = makeInstanced(canopyGeo, mats.canopy, trees, (p) => {
    const s = p.scale || 1; const t = p.tint ?? 1;
    _c.setHSL(0.29 + (t - 1) * 0.06, 0.42, 0.24 * t);
    return { x: p.x, y: p.baseY + 3.4 * s, z: p.z, ry: p.rotY || 0, sx: 1.85 * s, sy: 1.65 * s, sz: 1.85 * s, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-treeCanopy' });
  // second smaller canopy lobe for a fuller crown (same InstancedMesh geometry, extra instances → deterministic offset)
  {
    const extra = trees.map((p) => ({ ...p, _lobe: true }));
    const lobe = makeInstanced(canopyGeo, mats.canopy, extra, (p) => {
      const s = p.scale || 1; const t = p.tint ?? 1;
      _c.setHSL(0.27 + (t - 1) * 0.05, 0.45, 0.29 * t);
      const a = (p.rotY || 0) + 0.6;
      return { x: p.x + Math.cos(a) * 0.9 * s, y: p.baseY + 2.9 * s, z: p.z + Math.sin(a) * 0.9 * s, ry: a, sx: 1.25 * s, sy: 1.15 * s, sz: 1.25 * s, color: '#' + _c.getHexString() };
    }, { name: 'stripInst-treeCanopyLobe' });
    out.treeCanopyLobe = lobe;
  }

  // --- benches: wood seat + backrest (unit box instances ×2) + metal legs (×2)
  mats.benchWood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.45 });
  mats.benchMetal = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.4, metalness: 0.75, envMapIntensity: 1.0 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const benchParts = [];
  for (const p of benches) {
    const s = p.scale || 1, t = p.tint ?? 1, ry = p.rotY || 0;
    const cos = Math.cos(ry), sin = Math.sin(ry);
    const loc = (lx, ly, lz) => ({ x: p.x + cos * lx + sin * lz, y: p.baseY + ly, z: p.z - sin * lx + cos * lz });
    const wood = '#' + new THREE.Color().setHSL(0.07, 0.42, 0.30 * t).getHexString();
    const seat = loc(0, 0.46, 0), back = loc(0, 0.78, -0.36 * s);
    benchParts.push({ x: seat.x, y: seat.y, z: seat.z, ry, sx: 2.2 * s, sy: 0.09 * s, sz: 0.56 * s, color: wood });
    benchParts.push({ x: back.x, y: back.y, z: back.z, ry, sx: 2.2 * s, sy: 0.42 * s, sz: 0.08 * s, color: wood });
  }
  out.benchWood = makeInstanced(unitBox, mats.benchWood, benchParts, (b) => b, { name: 'stripInst-benchWood' });
  const legParts = [];
  for (const p of benches) {
    const s = p.scale || 1, ry = p.rotY || 0, cos = Math.cos(ry), sin = Math.sin(ry);
    for (const lx of [-0.86 * s, 0.86 * s]) {
      legParts.push({ x: p.x + cos * lx, y: p.baseY + 0.24 * s, z: p.z - sin * lx, ry, sx: 0.1 * s, sy: 0.46 * s, sz: 0.5 * s });
    }
  }
  out.benchLegs = makeInstanced(unitBox, mats.benchMetal, legParts, (b) => b, { name: 'stripInst-benchLegs' });

  // --- trash bins
  mats.bin = new THREE.MeshStandardMaterial({ color: 0x2f4a3f, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.7 });
  const binGeo = new THREE.CylinderGeometry(0.3, 0.25, 1, 10);
  out.bin = makeInstanced(binGeo, mats.bin, bins, (p) => {
    const s = p.scale || 1;
    return { x: p.x, y: p.baseY + 0.48 * s, z: p.z, ry: p.rotY || 0, sx: s, sy: 0.95 * s, sz: s };
  }, { name: 'stripInst-bin' });

  // --- bollards (metal with seeded tint)
  mats.bollard = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.85, envMapIntensity: 1.2 });
  const bolGeo = new THREE.CylinderGeometry(0.09, 0.12, 1, 8);
  out.bollard = makeInstanced(bolGeo, mats.bollard, bollards, (p) => {
    const s = p.scale || 1, t = p.tint ?? 1;
    _c.setHSL(0.6, 0.08, 0.34 * t);
    return { x: p.x, y: p.baseY + 0.42 * s, z: p.z, ry: p.rotY || 0, sx: s, sy: 0.85 * s, sz: s, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-bollard' });

  // --- planters: concrete trough + shrub
  mats.planter = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05, envMapIntensity: 0.4 });
  mats.shrub = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.25 });
  out.planter = makeInstanced(unitBox, mats.planter, planters, (p) => {
    const s = p.scale || 1, t = p.tint ?? 1;
    _c.setHSL(0.08, 0.12, 0.36 * t);
    return { x: p.x, y: p.baseY + 0.36 * s, z: p.z, ry: p.rotY || 0, sx: 1.6 * s, sy: 0.5 * s, sz: 0.9 * s, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-planter' });
  const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
  out.shrub = makeInstanced(shrubGeo, mats.shrub, planters, (p) => {
    const s = p.scale || 1, t = p.tint ?? 1;
    _c.setHSL(0.3, 0.4, 0.25 * t);
    return { x: p.x, y: p.baseY + 0.78 * s, z: p.z, ry: p.rotY || 0, sx: 0.72 * s, sy: 0.52 * s, sz: 0.42 * s, color: '#' + _c.getHexString() };
  }, { name: 'stripInst-shrub' });

  for (const k of Object.keys(out)) group.add(out[k]);
  out._mats = mats;
  out._counts = { lamps: lamps.length, trees: trees.length, benches: benches.length, bins: bins.length, bollards: bollards.length, planters: planters.length };
  return out;
}

// ------------------------------------------------------------------------------------------------ main builder
export function createBuildingsStrip(scene, layout, qualityId = 'high') {
  const glowTex = makeGlowTexture();
  const group = new THREE.Group(); group.name = 'vantaEasternDistricts'; scene.add(group);
  const S = layout.strip || { bounds: STRIP_BOUNDS, buildings: STRIP_BUILDINGS, props: STRIP_PROPS };
  const K = layout.sky || { bounds: SKY_BOUNDS, towers: SKY_TOWERS, landmarks: SKY_LANDMARKS, props: SKY_PROPS };
  const KL = K.landmarks || SKY_LANDMARKS;

  // ---------- shared PBR materials for the two slabs
  const asphaltMaps = makeAsphaltMaps();
  const aMap = asphaltMaps.map.clone(); aMap.needsUpdate = true; aMap.repeat.set(18, 1.3);
  const aDet = asphaltMaps.detail.clone(); aDet.needsUpdate = true; aDet.repeat.set(18, 1.3);
  const asphaltMat = new THREE.MeshStandardMaterial({ map: aMap, color: 0xd9d4ee, roughness: 1.0, metalness: 1.0, bumpMap: aDet, bumpScale: 1.05, roughnessMap: aDet, metalnessMap: aDet, envMapIntensity: 0.42 });
  const walkMaps = makeSidewalkMaps();
  const wMap = walkMaps.map.clone(); wMap.needsUpdate = true; wMap.repeat.set(1, 1);
  const wDet = walkMaps.detail.clone(); wDet.needsUpdate = true; wDet.repeat.set(1, 1);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: wMap, color: 0xece6f6, roughness: 1.0, metalness: 1.0, bumpMap: wDet, bumpScale: 0.62, roughnessMap: wDet, metalnessMap: wDet, envMapIntensity: 0.55 });
  const plazaMat = new THREE.MeshStandardMaterial({ map: wMap, color: 0xf6eeff, roughness: 1.0, metalness: 1.0, bumpMap: wDet, bumpScale: 0.58, roughnessMap: wDet, metalnessMap: wDet, envMapIntensity: 0.62 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8a849e, roughness: 0.82, metalness: 0.08, envMapIntensity: 0.5 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x7f8aa0, roughness: 0.32, metalness: 0.82, envMapIntensity: 1.25 });
  const railGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xa9d8ee, metalness: 0.5, roughness: 0.08, transparent: true, opacity: 0.45, envMapIntensity: 2.0, clearcoat: 1.0, clearcoatRoughness: 0.05 });

  // ================= STRIP ground (x 334..694, z -40..18)
  {
    const B = STRIP_BOUNDS, W = B.xMax - B.xMin, D = B.zMax - B.zMin, cx = (B.xMin + B.xMax) / 2, cz = (B.zMin + B.zMax) / 2;
    const slab = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(W, 0.15, D), W, 0.15, D, 8, 8), curbMat);
    slab.position.set(cx, B.slabY - 0.075, cz); slab.receiveShadow = true; group.add(slab);
    // sidewalk pads (north: front of the buildings z -15..-7, south: 7..15)
    const padN = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(W, 0.025, 8), W, 0.025, 8, 8, 8), sidewalkMat);
    padN.position.set(cx, B.slabY + 0.013, -11); padN.receiveShadow = true; group.add(padN);
    const padS = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(W, 0.025, 8), W, 0.025, 8, 8, 8), sidewalkMat);
    padS.position.set(cx, B.slabY + 0.013, 11); padS.receiveShadow = true; group.add(padS);
    // road
    const road = new THREE.Mesh(new THREE.BoxGeometry(W, 0.02, STRIP_ROAD.halfWidth * 2), asphaltMat);
    road.position.set(cx, B.slabY + 0.008, STRIP_ROAD.z); road.receiveShadow = true; group.add(road);
    // lane markings — instanced dashes
    const dashGeo = new THREE.PlaneGeometry(1, 1); dashGeo.rotateX(-Math.PI / 2);
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffcc66, toneMapped: false, transparent: true, opacity: 0.9 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf1ead8, toneMapped: false, transparent: true, opacity: 0.82 });
    const yItems = [], wItems = [];
    for (let x = B.xMin + 4; x <= B.xMax - 4; x += 6.2) { yItems.push({ x, z: 0 }); }
    for (let x = B.xMin + 7; x <= B.xMax - 7; x += 6.2) { wItems.push({ x, z: -3.5 }); wItems.push({ x, z: 3.5 }); }
    const yIM = makeInstanced(dashGeo, yellowMat, yItems, (it) => ({ x: it.x, y: B.slabY + 0.032, z: it.z, ry: 0, sx: 2.6, sy: 1, sz: 0.16 }), { castShadow: false, receiveShadow: false, name: 'stripInst-laneYellow' });
    const wIM = makeInstanced(dashGeo, whiteMat, wItems, (it) => ({ x: it.x, y: B.slabY + 0.032, z: it.z, ry: 0, sx: 2.2, sy: 1, sz: 0.12 }), { castShadow: false, receiveShadow: false, name: 'stripInst-laneWhite' });
    group.add(yIM, wIM);
    // promenade railing (z = 15.4): glass panels + posts + top rail
    const railZ = STRIP_PROMENADE_Z, railH = 1.08;
    const posts = []; for (let x = B.xMin + 3; x <= B.xMax - 3; x += 4) posts.push({ x });
    const postIM = makeInstanced(new THREE.BoxGeometry(1, 1, 1), metalMat, posts, (p) => ({ x: p.x, y: B.slabY + railH / 2, z: railZ, ry: 0, sx: 0.1, sy: railH, sz: 0.1 }), { name: 'stripInst-railPost' });
    const glassIM = makeInstanced(new THREE.BoxGeometry(1, 1, 1), railGlassMat, posts, (p) => ({ x: p.x + 2, y: B.slabY + railH * 0.52, z: railZ, ry: 0, sx: 3.9, sy: railH * 0.82, sz: 0.04 }), { name: 'stripInst-railGlass', castShadow: false });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(W - 4, 0.08, 0.12), metalMat);
    topRail.position.set(cx, B.slabY + railH + 0.02, railZ); group.add(topRail);
    group.add(postIM, glassIM);
    // curb lips along the road edges
    for (const z of [-7, 7]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, 0.28), curbMat);
      lip.position.set(cx, B.slabY + 0.02, z + Math.sign(z) * -0.14); lip.receiveShadow = true; group.add(lip);
    }
  }

  // ================= SKYSCRAPER DISTRICT ground (x 340..700, z -236..-40)
  {
    const B = SKY_BOUNDS, W = B.xMax - B.xMin, D = B.zMax - B.zMin, cx = (B.xMin + B.xMax) / 2, cz = (B.zMin + B.zMax) / 2;
    const slab = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(W, 0.15, D), W, 0.15, D, 8, 8), curbMat);
    slab.position.set(cx, B.slabY - 0.075, cz); slab.receiveShadow = true; group.add(slab);
    // central plaza paving (between the two tower rows, z -176..-104)
    const plaza = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(W - 24, 0.03, 72), W - 24, 0.03, 72, 7, 7), plazaMat);
    plaza.position.set(cx, B.slabY + 0.016, SKY_PLAZA_Z); plaza.receiveShadow = true; group.add(plaza);
    // plaza centre line inlay + circular feature
    const inlayMat = new THREE.MeshStandardMaterial({ color: 0xcfc6ea, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.8 });
    const inlay1 = new THREE.Mesh(new THREE.BoxGeometry(W - 40, 0.02, 3.2), inlayMat); inlay1.position.set(cx, B.slabY + 0.034, SKY_PLAZA_Z); inlay1.receiveShadow = true; group.add(inlay1);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 6.4, 40), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.28, metalness: 0.55, envMapIntensity: 1.4, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(cx, B.slabY + 0.04, SKY_PLAZA_Z); group.add(ring);
    // podium aprons under towers (slightly raised stone tiles)
    for (const t of K.towers) {
      const pad = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(t.podiumW + 4, 0.03, t.podiumD + 4), t.podiumW + 4, 0.03, t.podiumD + 4, 6, 6), plazaMat);
      pad.position.set(t.x, B.slabY + 0.015, t.z); pad.receiveShadow = true; group.add(pad);
    }
    // v2.9 — landmark tower plinths (stone pads) at the base of each world landmark
    for (const l of KL) {
      const pw = l.padW + 4, pd = l.padD + 4;
      const pad = new THREE.Mesh(scaleBoxUV(new THREE.BoxGeometry(pw, 0.03, pd), pw, 0.03, pd, 6, 6), plazaMat);
      pad.position.set(l.x, B.slabY + 0.015, l.z); pad.receiveShadow = true; group.add(pad);
    }
  }

  // ================= VantaBuildings 12 types — GPU instanced strip
  const stripInst = VantaBuildings.createInstanced(S.buildings);
  group.add(stripInst.group);
  // ================= Skyscraper District — 2 classic supertalls (GPU instanced) + 8 WORLD LANDMARK TOWERS (v2.9)
  const skyInst = VantaBuildings.createSkyscraperDistrict(K.towers);
  group.add(skyInst.group);
  const landmarkSys = createLandmarkDistrict(scene, KL);
  group.add(landmarkSys.group);

  // ================= seeded street furniture (InstancedMesh + setColorAt) for both districts
  const furn = buildFurniture(group, S.props, K.props, glowTex);

  // ================= v2.8 WET-ROAD PLANAR MIRROR for the architecture strip boulevard
  // Dedicated mirror RT mirrored about the strip road plane (y = slabY + 0.024) with an oblique near-plane clip.
  // Renders only when weather is wet (wetness > 0.08) and quality !== 'low' — reflects lit windows, the 24/7 sign,
  // neon strips, lamp glows & skyscraper lights across the wet asphalt with rain-ripple distortion.
  const MIRROR_Y = STRIP_BOUNDS.slabY + 0.024;
  const mirrorSizes = { low: 0, medium: 384, high: 512, ultra: 768 };
  const mirror = (() => {
    const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    rt.texture.generateMipmaps = false;
    const vcam = new THREE.PerspectiveCamera();
    const uniforms = {
      uReflTex: { value: rt.texture }, uReflMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 }, uWet: { value: 0 }, uNight: { value: 0 }, uStrength: { value: 1.0 }, uTint: { value: new THREE.Color(1, 1, 1) },
    };
    const vert = /* glsl */`
      varying vec3 vWorld;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
    const frag = /* glsl */`
      precision highp float;
      uniform sampler2D uReflTex; uniform mat4 uReflMatrix;
      uniform float uTime, uWet, uNight, uStrength; uniform vec3 uTint;
      varying vec3 vWorld;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        float pn = vnoise(vWorld.xz * 0.21) * 0.6 + vnoise(vWorld.xz * 0.57 + 7.3) * 0.4;
        float puddle = smoothstep(0.42, 0.64, pn);
        float film = 0.26 + 0.34 * smoothstep(0.22, 0.56, pn);
        vec4 proj = uReflMatrix * vec4(vWorld, 1.0);
        vec2 ruv = proj.xy / max(proj.w, 1e-4);
        float rip = (vnoise(vWorld.xz * 3.1 + vec2(uTime * 0.9, -uTime * 0.7)) - 0.5) * 0.010;
        float rip2 = (vnoise(vWorld.xz * 6.3 - vec2(uTime * 1.1, uTime * 0.6)) - 0.5) * 0.007;
        vec2 uv = clamp(ruv + vec2(rip + rip2, rip2 * 1.5 + rip * 0.5), 0.001, 0.999);
        vec3 refl = texture2D(uReflTex, uv).rgb;
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = 0.28 + 0.72 * pow(1.0 - clamp(V.y, 0.0, 1.0), 1.5);
        float a = clamp((film * 0.62 + puddle * 0.85) * fres * uStrength, 0.0, 0.92) * uWet;
        if (a < 0.004) discard;
        gl_FragColor = vec4(refl * uTint, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, fog: false, toneMapped: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const g = new THREE.PlaneGeometry(STRIP_BOUNDS.xMax - STRIP_BOUNDS.xMin - 2, STRIP_ROAD.halfWidth * 2 - 0.3); g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set((STRIP_BOUNDS.xMin + STRIP_BOUNDS.xMax) / 2, MIRROR_Y, STRIP_ROAD.z);
    mesh.renderOrder = 2; mesh.frustumCulled = false; mesh.visible = false; mesh.userData.stripMirror = true;
    group.add(mesh);
    return { rt, vcam, uniforms, mat, mesh, size: 512, active: false, updates: 0 };
  })();
  const _bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const _mP = new THREE.Vector3(), _mN = new THREE.Vector3(0, 1, 0), _mCam = new THREE.Vector3(), _mView = new THREE.Vector3(), _mLook = new THREE.Vector3(), _mTarget = new THREE.Vector3(), _mRot = new THREE.Matrix4(), _mPlane = new THREE.Plane(), _mClip = new THREE.Vector4(), _mQ = new THREE.Vector4(), _mTex = new THREE.Matrix4();
  function updateMirrorCamera(cam, planeY, clipBias) {
    _mP.set(0, planeY, 0);
    _mCam.setFromMatrixPosition(cam.matrixWorld);
    _mView.subVectors(_mP, _mCam);
    if (_mView.dot(_mN) > -1e-4) return false;
    _mView.reflect(_mN).negate().add(_mP);
    _mRot.extractRotation(cam.matrixWorld);
    _mLook.set(0, 0, -1).applyMatrix4(_mRot).add(_mCam);
    _mTarget.subVectors(_mP, _mLook).reflect(_mN).negate().add(_mP);
    const vc = mirror.vcam;
    vc.position.copy(_mView);
    vc.up.set(0, 1, 0).applyMatrix4(_mRot).reflect(_mN);
    vc.lookAt(_mTarget);
    vc.near = cam.near; vc.far = cam.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(cam.projectionMatrix);
    _mPlane.setFromNormalAndCoplanarPoint(_mN, _mP).applyMatrix4(vc.matrixWorldInverse);
    _mClip.set(_mPlane.normal.x, _mPlane.normal.y, _mPlane.normal.z, _mPlane.constant);
    const e = vc.projectionMatrix.elements;
    _mQ.x = (Math.sign(_mClip.x) + e[8]) / e[0];
    _mQ.y = (Math.sign(_mClip.y) + e[9]) / e[5];
    _mQ.z = -1.0; _mQ.w = (1.0 + e[10]) / e[14];
    _mClip.multiplyScalar(2.0 / _mClip.dot(_mQ));
    e[2] = _mClip.x; e[6] = _mClip.y; e[10] = _mClip.z + 1.0 - clipBias; e[14] = _mClip.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    _mTex.copy(_bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    return true;
  }
  let mirrorPendingHide = [];
  let lastTime = 0;
  function update(env, renderer, camera, quality, externalRoadGroup = null) {
    const wet = Math.max(0, Math.min(1, (env && env.wetness) || 0));
    const night = Math.max(0, Math.min(1, (env && env.night) || 0));
    lastTime += 0.016;
    landmarkSys.update(lastTime);
    const qSize = mirrorSizes[quality] ?? 512;
    const want = qSize > 0 && wet > 0.08;
    if (mirror.size !== qSize) { mirror.size = qSize; if (qSize > 0) mirror.rt.setSize(qSize, qSize); }
    mirror.mesh.visible = want;
    mirror.active = want;
    mirror.uniforms.uWet.value = wet;
    mirror.uniforms.uNight.value = night;
    mirror.uniforms.uTime.value = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    mirror.uniforms.uStrength.value = 1.0 + night * 0.18;
    // HDR gain at night so reflected windows/neon punch through the dark asphalt
    mirror.uniforms.uTint.value.setRGB(1.35 + night * 2.35, 1.35 + night * 2.15, 1.42 + night * 1.95);
    if (!want || !renderer || !camera) return;
    camera.updateMatrixWorld();
    if (!updateMirrorCamera(camera, MIRROR_Y, 0.004)) return;
    const prevRT = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate, prevShadowNeeds = renderer.shadowMap.needsUpdate;
    // hide mirror surfaces & the world's own wet-road overlays during the mirror pass (no recursion)
    const hidden = [];
    const hideIf = (o) => { if (o && o.visible) { o.visible = false; hidden.push(o); } };
    hideIf(mirror.mesh);
    if (externalRoadGroup) hideIf(externalRoadGroup);
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    try {
      renderer.setRenderTarget(mirror.rt);
      renderer.clear();
      renderer.render(scene, mirror.vcam);
    } finally {
      renderer.setRenderTarget(prevRT);
      renderer.shadowMap.autoUpdate = prevShadowAuto; renderer.shadowMap.needsUpdate = prevShadowNeeds;
      for (const o of hidden) o.visible = true;
    }
    mirror.uniforms.uReflMatrix.value.copy(_mTex);
    mirror.updates++;
  }

  const localMats = { ...furn._mats };
  const state = { night: 0 };

  function setNight(f) {
    const n = Math.max(0, Math.min(1, Number(f) || 0));
    state.night = n;
    VantaBuildings.setNight(n);
    landmarkSys.setNight(n);
    const k = n > 0.04 ? Math.min(1, (n - 0.04) / 0.36) : 0;
    localMats.lampBulb.color.setRGB(0.42 + 0.58 * k, 0.36 + 0.5 * k, 0.26 + 0.3 * k);
    localMats.lampGlow.opacity = 0.05 + 0.6 * k;
    // warm sodium pools also brighten wet surfaces through the planar road mirror automatically
  }
  setNight(0);

  function info() {
    let instanced = 0, instances = 0;
    group.traverse((o) => { if (o.isInstancedMesh) { instanced++; instances += o.count; } });
    let meshes = 0;
    group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) meshes++; });
    return {
      strip: stripInst.stats, sky: skyInst.stats,
      landmarks: landmarkSys.info(),
      districtInstancedMeshes: instanced, districtInstances: instances, districtPlainMeshes: meshes,
      furniture: furn._counts, night: state.night,
      mirror: { active: mirror.active, size: mirror.size, updates: mirror.updates, rtType: mirror.rt.texture.type === THREE.HalfFloatType ? 'HalfFloatType' : 'UnsignedByteType' },
      buildings: S.buildings.length, skyscrapers: K.towers.length, landmarkBuildings: KL.length,
    };
  }

  return { group, strip: stripInst, sky: skyInst, landmarks: landmarkSys, furniture: furn, setNight, info, stats: info(), update, mirror };
}
