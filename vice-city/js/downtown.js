// VANTA v2.5 — DOWNTOWN DISTRICT 3D builder (PBR glass towers, central park, multi-level parking, LOD/frustum culling)
import * as THREE from '../vendor/three.module.min.js';
import { DOWNTOWN_BOUNDS } from './downtown_data.js';
import { makeCurtainWallMaps, makeAsphaltMaps, makeSidewalkMaps, makeGlowTexture, makeConeTexture, makeStreakTexture, applyVolumetricConeShader } from './textures.js?v=2.9.2';

// tower facade styles (fed to the shared curtain-wall PBR generator)
const TOWER_DEFS = {
  glass:       { kind: 'glass',  wall: '#0c2036', frame: '#1e3048', glassA: '#6fc3e6', glassB: '#0f3554', glassC: '#040d1c', lit: 0.22, tint: 'cool', accent: '#27f4ff' },
  curved:      { kind: 'glass',  wall: '#0b1c3c', frame: '#1a2c56', glassA: '#5fa6ea', glassB: '#123468', glassC: '#030a1c', lit: 0.20, tint: 'warm', accent: '#4fe6ff' },
  stepped:     { kind: 'glass',  wall: '#1a1638', frame: '#2a2548', glassA: '#a47fe8', glassB: '#2c2160', glassC: '#08051a', lit: 0.20, tint: 'warm', accent: '#ff4fa8' },
  residential: { kind: 'ribbon', wall: '#b7b2d0', frame: '#8d8aa8', glassA: '#ffc98a', glassB: '#26305e', glassC: '#0a1024', lit: 0.26, tint: 'warm', accent: '#ffd166' },
};

function scaleBoxUV(geo, w, h, d, tileW = 16, tileH = 20) {
  const uv = geo.attributes.uv, nor = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    if (ny > 0.5) uv.setXY(i, uv.getX(i) * Math.max(0.5, w / 9), uv.getY(i) * Math.max(0.5, d / 9));
    else { const fw = nx > 0.5 ? d : w; uv.setXY(i, uv.getX(i) * Math.max(0.35, fw / tileW), uv.getY(i) * Math.max(0.35, h / tileH)); }
  }
  uv.needsUpdate = true;
  return geo;
}

function makeSignPlane(text, color, w = 10, h = 2.5) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,10,18,0.86)'; g.fillRect(0, 0, 512, 128);
  const col = '#' + new THREE.Color(color).getHexString();
  g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(4, 4, 504, 120);
  g.shadowColor = col; g.shadowBlur = 18;
  g.fillStyle = '#f4fbff'; g.font = '900 48px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 480);
  g.shadowBlur = 0;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), mat };
}

function boxMesh(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); return m;
}

export function createDowntown(scene, layout, qualityId = 'high') {
  const D = layout.downtown;
  if (!D) return null;
  const B = DOWNTOWN_BOUNDS;
  const group = new THREE.Group(); group.name = 'downtownDistrict'; scene.add(group);

  const glowTex = makeGlowTexture();
  const coneTex = makeConeTexture();
  const streakTex = makeStreakTexture();

  // ---------------- shared materials
  const slabsMat = new THREE.MeshStandardMaterial({ color: 0x7d7a8e, roughness: 0.78, metalness: 0.12, envMapIntensity: 0.56 });
  const asphaltMaps = makeAsphaltMaps();
  const asphaltMap = asphaltMaps.map.clone(); asphaltMap.needsUpdate = true; asphaltMap.repeat.set(11, 1.4);
  const asphaltDet = asphaltMaps.detail.clone(); asphaltDet.needsUpdate = true; asphaltDet.repeat.set(11, 1.4);
  const asphaltWetDet = asphaltMaps.detailWet.clone(); asphaltWetDet.needsUpdate = true; asphaltWetDet.repeat.set(11, 1.4);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMap, color: 0xd9d4ee, roughness: 1.0, metalness: 1.0,
    bumpMap: asphaltDet, bumpScale: 1.05, roughnessMap: asphaltDet, metalnessMap: asphaltDet, envMapIntensity: 0.42,
  });
  const asphaltMat2 = asphaltMat.clone();
  asphaltMat2.map = asphaltMaps.map.clone(); asphaltMat2.map.needsUpdate = true; asphaltMat2.map.repeat.set(1.1, 22);
  asphaltMat2.roughnessMap = asphaltMaps.detail.clone(); asphaltMat2.roughnessMap.needsUpdate = true; asphaltMat2.roughnessMap.repeat.set(1.1, 22);
  asphaltMat2.metalnessMap = asphaltMat2.roughnessMap; asphaltMat2.bumpMap = asphaltMat2.roughnessMap;
  const asphaltDet2 = asphaltMat2.roughnessMap;
  const asphaltWetDet2 = asphaltMaps.detailWet.clone(); asphaltWetDet2.needsUpdate = true; asphaltWetDet2.repeat.set(1.1, 22);
  const sidewalkMaps = makeSidewalkMaps();
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: (() => { const t = sidewalkMaps.map.clone(); t.needsUpdate = true; t.repeat.set(5.5, 6.5); return t; })(),
    color: 0xece6f6, roughness: 1.0, metalness: 1.0,
    bumpMap: (() => { const t = sidewalkMaps.detail.clone(); t.needsUpdate = true; t.repeat.set(5.5, 6.5); return t; })(),
    roughnessMap: (() => { const t = sidewalkMaps.detail.clone(); t.needsUpdate = true; t.repeat.set(5.5, 6.5); return t; })(),
    metalnessMap: (() => { const t = sidewalkMaps.detail.clone(); t.needsUpdate = true; t.repeat.set(5.5, 6.5); return t; })(),
    envMapIntensity: 0.5,
  });
  const parkGrassMat = new THREE.MeshStandardMaterial({ color: 0x2d7a4a, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb7ad9d, roughness: 0.88, metalness: 0.03 });
  const pondMat = new THREE.MeshStandardMaterial({ color: 0x16527a, roughness: 0.06, metalness: 0.72, envMapIntensity: 1.9 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2a2c40, roughness: 0.34, metalness: 0.80, envMapIntensity: 1.22 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.78, metalness: 0.06, envMapIntensity: 0.52 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x1c2b42, roughness: 0.08, metalness: 0.86, envMapIntensity: 1.72 });
  const crownMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const towerMats = {};
  const TOWER_IDS = Object.keys(TOWER_DEFS);
  TOWER_IDS.forEach((sid, i) => {
    const maps = makeCurtainWallMaps(TOWER_DEFS[sid], 900 + i * 17);
    towerMats[sid] = new THREE.MeshStandardMaterial({
      map: maps.map, emissiveMap: maps.emissive, emissive: 0xffffff, emissiveIntensity: 1.0,
      bumpMap: maps.detail, bumpScale: 0.82, roughnessMap: maps.detail, roughness: 1.0, metalnessMap: maps.detail, metalness: 1.0,
      envMapIntensity: 1.5,
    });
  });
  const windowMats = towerMats;

  // ---------------- ground slab + roads + lane markings
  const gx0 = B.xMin, gx1 = B.xMax, gz0 = B.zMin, gz1 = B.zMax;
  const gw = gx1 - gx0, gd = gz1 - gz0;
  group.add(boxMesh(gw, 0.15, gd, slabsMat, (gx0 + gx1) / 2, B.slabY - 0.075, (gz0 + gz1) / 2));
  // road strips (PBR asphalt just above the slab)
  const blvd = boxMesh(gw, 0.02, 13, asphaltMat, (gx0 + gx1) / 2, B.slabY + 0.006, 0); group.add(blvd);
  const parkAve = boxMesh(11, 0.02, gd, asphaltMat2, 262, B.slabY + 0.008, 0); group.add(parkAve);
  // block sidewalk pads (UV-scaled road-level tile texture)
  for (const b of D.blocks) {
    const pw = b.x1 - b.x0, pd = b.z1 - b.z0;
    const g = scaleBoxUV(new THREE.BoxGeometry(pw, 0.025, pd), pw, 0.025, pd, 8, 8);
    const m = new THREE.Mesh(g, sidewalkMat);
    m.position.set((b.x0 + b.x1) / 2, B.slabY + 0.012, (b.z0 + b.z1) / 2);
    group.add(m);
  }
  // lane markings (instanced)
  const laneGeo = new THREE.BoxGeometry(1, 0.02, 1);
  const laneWhite = new THREE.MeshBasicMaterial({ color: 0xf4efe2, toneMapped: false, transparent: true, opacity: 0.85 });
  const laneYellow = new THREE.MeshBasicMaterial({ color: 0xffcc55, toneMapped: false, transparent: true, opacity: 0.9 });
  const whiteItems = [], yellowItems = [];
  for (let x = 196; x <= 330; x += 5.6) {
    if (Math.abs(x - 262) < 8) continue;
    yellowItems.push({ x, y: B.slabY + 0.034, z: 0, sx: 2.4, sy: 1, sz: 0.14 });
    whiteItems.push({ x: x + 2.8, y: B.slabY + 0.034, z: 3.2, sx: 2.2, sy: 1, sz: 0.12 });
    whiteItems.push({ x: x + 2.8, y: B.slabY + 0.034, z: -3.2, sx: 2.2, sy: 1, sz: 0.12 });
  }
  for (let z = -140; z <= 140; z += 5.6) {
    if (Math.abs(z) < 9) continue;
    yellowItems.push({ x: 262, y: B.slabY + 0.036, z, sx: 0.14, sy: 1, sz: 2.4 });
    whiteItems.push({ x: 259.3, y: B.slabY + 0.036, z: z + 2.5, sx: 0.12, sy: 1, sz: 2.2 });
    whiteItems.push({ x: 264.7, y: B.slabY + 0.036, z: z + 2.5, sx: 0.12, sy: 1, sz: 2.2 });
  }
  function instancedPlane(items, mat) {
    const mesh = new THREE.InstancedMesh(laneGeo, mat, items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    items.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy ?? 1, it.sz); m4.compose(p, q, s); mesh.setMatrixAt(i, m4); });
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; group.add(mesh); return mesh;
  }
  if (whiteItems.length) instancedPlane(whiteItems, laneWhite);
  if (yellowItems.length) instancedPlane(yellowItems, laneYellow);

  // crosswalk at the central intersection (262, 0)
  const cwItems = [];
  for (let k = -5; k <= 5; k += 1.2) {
    cwItems.push({ x: 262 + k, y: B.slabY + 0.038, z: 8.2, sx: 0.55, sy: 1, sz: 2.0 });
    cwItems.push({ x: 262 + k, y: B.slabY + 0.038, z: -8.2, sx: 0.55, sy: 1, sz: 2.0 });
    cwItems.push({ x: 269.2, y: B.slabY + 0.038, z: 0 + k, sx: 2.0, sy: 1, sz: 0.55 });
    cwItems.push({ x: 254.8, y: B.slabY + 0.038, z: 0 + k, sx: 2.0, sy: 1, sz: 0.55 });
  }
  instancedPlane(cwItems, laneWhite);

  // gateway arch sign "DOWNTOWN DISTRICT" near x=198 on the boulevard
  const gate = makeSignPlane('DOWNTOWN DISTRICT', 0x27f4ff, 12, 2.6);
  const gateSign = gate.mesh;
  gateSign.position.set(199, B.slabY + 5.4, 7.6); gateSign.rotation.y = Math.PI / 2; group.add(gateSign);
  // v2.9.1: the sign plane is DoubleSide, so from the city side (EAST SIDE gateway, looking east) the text used to read
  // mirrored — a second west-facing plane 0.15 m in front makes "DOWNTOWN DISTRICT" readable from both directions.
  const gateSignW = makeSignPlane('DOWNTOWN DISTRICT', 0x27f4ff, 12, 2.6).mesh;
  gateSignW.position.set(198.84, B.slabY + 5.4, 7.6); gateSignW.rotation.y = -Math.PI / 2; group.add(gateSignW);
  for (const z of [7.6, -7.6]) {
    group.add(boxMesh(0.5, 6.4, 0.5, metalMat, 198.7, B.slabY + 3.2, z));
  }
  const topBeam = boxMesh(0.45, 0.45, 15.6, metalMat, 198.7, B.slabY + 6.5, 0); group.add(topBeam);

  // ---------------- Towers with high/low LOD
  const highEligible = [];
  const lowMeshes = [];
  const crownItems = [], roofItems = [];
  const towersRuntime = [];
  const neonGlowPos = [], neonGlowCol = [], beaconPos = [], beaconCol = [];
  const tmpC = new THREE.Color();
  const towerGroup = new THREE.Group(); group.add(towerGroup);
  const lowMat = new THREE.MeshStandardMaterial({ color: 0x1d3450, roughness: 0.30, metalness: 0.62, envMapIntensity: 1.15 });
  let ti = 0;
  for (const T of D.towers) {
    const sid = TOWER_DEFS[T.style] ? T.style : 'glass';
    const facadeMat = towerMats[sid];
    const hi = new THREE.Group(); hi.position.set(T.x, 0, T.z);
    const low = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), lowMat);
    low.position.set(T.x, T.baseY + T.h / 2, T.z); low.visible = false; towerGroup.add(low); lowMeshes.push(low);
    const baseY = T.baseY;
    const crownColor = [0x27f4ff, 0xff4fa3, 0xffd166, 0x9b7bff, 0x5dffb0][ti % 5];
    if (T.style === 'stepped') {
      const tiers = [[1.0, 0.46, 0], [0.78, 0.30, 0.46], [0.55, 0.24, 0.76]];
      for (const [sc, hr, off] of tiers) {
        const bh = T.h * hr, y = baseY + T.h * off + bh / 2;
        const tg = scaleBoxUV(new THREE.BoxGeometry(T.hw * 2 * sc, bh, T.hd * 2 * sc), T.hw * 2 * sc, bh, T.hd * 2 * sc);
        const m = new THREE.Mesh(tg, facadeMat);
        m.position.y = y; hi.add(m);
        // horizontal spandrel band
        hi.add(boxMesh(T.hw * 2 * sc + 0.3, 0.45, T.hd * 2 * sc + 0.3, metalMat, 0, y + bh / 2 - 0.4, 0));
      }
      const cap = boxMesh(T.hw * 2 * 0.55 + 0.5, 0.16, T.hd * 2 * 0.55 + 0.5, crownMat.clone(), 0, baseY + T.h + 0.15, 0);
      cap.material.color.setHex(crownColor); hi.add(cap);
    } else if (T.style === 'curved') {
      const podiumH = T.h * 0.18, shaftH = T.h - podiumH;
      const pg = scaleBoxUV(new THREE.BoxGeometry(T.hw * 2, podiumH, T.hd * 2), T.hw * 2, podiumH, T.hd * 2);
      const podium = new THREE.Mesh(pg, facadeMat);
      podium.position.y = baseY + podiumH / 2; hi.add(podium);
      const shaftGeo = new THREE.CylinderGeometry(T.hw * 0.93, T.hw * 1.02, shaftH, 24, 1, false);
      { const uv = shaftGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.PI * 2 * T.hw / 16), uv.getY(i) * shaftH / 20); uv.needsUpdate = true; }
      const shaft = new THREE.Mesh(shaftGeo, facadeMat);
      shaft.position.y = baseY + podiumH + shaftH / 2; hi.add(shaft);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(T.hw * 0.96, T.hw * 0.96, 0.5, 24), metalMat);
      cap.position.y = baseY + T.h; hi.add(cap);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(T.hw * 0.95, 0.14, 6, 28), crownMat.clone());
      crown.material.color.setHex(crownColor); crown.rotation.x = Math.PI / 2; crown.position.y = baseY + T.h + 0.55; hi.add(crown);
    } else if (T.style === 'residential') {
      const bg = scaleBoxUV(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), T.hw * 2, T.h, T.hd * 2);
      const body = new THREE.Mesh(bg, facadeMat);
      body.position.y = baseY + T.h / 2; hi.add(body);
      // balconies every ~9 m
      for (let y = baseY + 10; y < baseY + T.h - 4; y += 9) {
        hi.add(boxMesh(T.hw * 2 + 0.8, 0.22, T.hd * 2 + 0.8, concreteMat, 0, y, 0));
      }
      hi.add(boxMesh(T.hw * 2 + 0.5, 0.35, T.hd * 2 + 0.5, concreteMat, 0, baseY + T.h + 0.18, 0));
      const roofDeck = boxMesh(T.hw * 1.2, 0.28, T.hd * 1.1, pondMat, 0, baseY + T.h + 0.55, 0); hi.add(roofDeck);
    } else {
      const bg = scaleBoxUV(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), T.hw * 2, T.h, T.hd * 2);
      const body = new THREE.Mesh(bg, facadeMat);
      body.position.y = baseY + T.h / 2; hi.add(body);
      // vertical glass fins on corners
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        hi.add(boxMesh(0.55, T.h, 0.55, metalMat, sx * T.hw, baseY + T.h / 2, sz * T.hd));
      }
      const cap = boxMesh(T.hw * 2 + 0.6, 0.16, T.hd * 2 + 0.6, crownMat.clone(), 0, baseY + T.h + 0.12, 0);
      cap.material.color.setHex(crownColor); hi.add(cap);
    }
    // rooftop unit + antenna + aviation beacon
    const roofUnit = boxMesh(Math.min(4.2, T.hw), 1.5, Math.min(4.2, T.hd), concreteMat, 0, baseY + T.h + (T.style === 'curved' ? 2.0 : 1.1), 0);
    hi.add(roofUnit);
    const antH = 4 + (ti % 4) * 2.2;
    hi.add(boxMesh(0.16, antH, 0.16, metalMat, T.hw * 0.35, baseY + T.h + 1.6 + antH / 2, -T.hd * 0.25));
    // v2.7: towers now cast into the player-following shadow map (crisp sunset/downtown skyline shadows)
    hi.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    low.castShadow = true; low.receiveShadow = false;
    hi.visible = false;
    towerGroup.add(hi);
    // beacons on antenna tip + crown corners glow
    beaconPos.push(T.x + T.hw * 0.35, baseY + T.h + 1.75 + antH, T.z - T.hd * 0.25);
    beaconCol.push(1.0, 0.16, 0.18);
    for (const [cx2, cz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      neonGlowPos.push(T.x + cx2 * T.hw, baseY + T.h + 0.35, T.z + cz2 * T.hd);
      tmpC.setHex(crownColor); neonGlowCol.push(tmpC.r, tmpC.g, tmpC.b);
    }
    // crown/roof instanced accents
    for (let s = 0; s < 2; s++) crownItems.push({ x: T.x, y: baseY + T.h + 0.12, z: T.z - T.hd * 0.5 + s * T.hd, sx: T.hw * 2 + 0.7, sy: 0.2, sz: 0.2, color: crownColor });
    roofItems.push({ x: T.x + T.hw * 0.4, y: baseY + T.h + 2.0, z: T.z + T.hd * 0.3, sx: 1.2, sy: 2.6, sz: 1.2, color: 0x8c889c });
    const sphere = new THREE.Sphere(new THREE.Vector3(T.x, baseY + T.h / 2, T.z), Math.hypot(T.hw, T.hd, T.h / 2) + 1.5);
    const rt = { def: T, high: hi, low, sphere, dist: 0, lod: 'culled' };
    towersRuntime.push(rt);
    highEligible.push(rt);
    ti++;
  }
  // instanced crown strips + rooftop units
  let crownMesh = null, roofMesh = null;
  const crownBase = [], roofBase = [];
  const composeBase = (it) => new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y, it.z), new THREE.Quaternion(), new THREE.Vector3(it.sx, it.sy, it.sz));
  if (crownItems.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), crownItems.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    crownItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m4.compose(p, q, s); mesh.setMatrixAt(i, m4); crownBase.push(m4.clone()); col.set(it.color); mesh.setColorAt(i, col); });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; group.add(mesh); crownMesh = mesh;
  }
  if (roofItems.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8c889c, roughness: 0.85, metalness: 0.25 }), roofItems.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    roofItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m4.compose(p, q, s); mesh.setMatrixAt(i, m4); roofBase.push(m4.clone()); });
    mesh.instanceMatrix.needsUpdate = true; group.add(mesh); roofMesh = mesh;
  }
  const HIDDEN_M = new THREE.Matrix4().makeScale(0, 0, 0);
  // crown neon halos + aviation beacons for the district
  const neonGlowGeo = new THREE.BufferGeometry();
  neonGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(neonGlowPos, 3));
  neonGlowGeo.setAttribute('color', new THREE.Float32BufferAttribute(neonGlowCol, 3));
  const neonGlowMat = new THREE.PointsMaterial({ map: glowTex, size: 15, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false, fog: false });
  const neonGlowPoints = new THREE.Points(neonGlowGeo, neonGlowMat); neonGlowPoints.frustumCulled = false; neonGlowPoints.renderOrder = 5; group.add(neonGlowPoints);
  const beaconGeo = new THREE.BufferGeometry();
  beaconGeo.setAttribute('position', new THREE.Float32BufferAttribute(beaconPos, 3));
  beaconGeo.setAttribute('color', new THREE.Float32BufferAttribute(beaconCol, 3));
  const beaconMat = new THREE.PointsMaterial({ map: glowTex, size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false, fog: false });
  const beaconPoints = new THREE.Points(beaconGeo, beaconMat); beaconPoints.frustumCulled = false; beaconPoints.renderOrder = 6; group.add(beaconPoints);
  // v2.9.1: crown halos + beacons are parented to the district, not to a single tower. When the LOD pass culls towers
  // (dist > 330 m) their light points used to stay in the sky as floating dots (e.g. seen from the landmark boulevard).
  // Per-tower vertex colours are zeroed while a tower is culled — additive blending makes black → invisible.
  const glowColArr = neonGlowGeo.attributes.color, beaconColArr = beaconGeo.attributes.color;
  const glowBase = new Float32Array(glowColArr.array), beaconBase = new Float32Array(beaconColArr.array);

  // ---------------- Central Park
  const P = D.park;
  const parkY = B.slabY + 0.03;
  const lawn = boxMesh(P.hw * 2, 0.04, P.hd * 2, parkGrassMat, P.x, parkY, P.z); group.add(lawn);
  // cross paths
  group.add(boxMesh(3.2, 0.05, P.hd * 2, pathMat, P.x, parkY + 0.01, P.z));
  group.add(boxMesh(P.hw * 2, 0.05, 3.2, pathMat, P.x, parkY + 0.01, P.z));
  // pond + rim
  const pond = new THREE.Mesh(new THREE.CircleGeometry(P.pond.r, 36), pondMat);
  pond.rotation.x = -Math.PI / 2; pond.position.set(P.pond.x, parkY + 0.04, P.pond.z); group.add(pond);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(P.pond.r, 0.38, 6, 36), concreteMat);
  rim.rotation.x = Math.PI / 2; rim.position.set(P.pond.x, parkY + 0.06, P.pond.z); group.add(rim);
  // gazebo
  const gz = P.gazebo;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    group.add(boxMesh(0.28, 3.0, 0.28, concreteMat, gz.x + Math.cos(a) * gz.r * 0.8, parkY + 1.5, gz.z + Math.sin(a) * gz.r * 0.8));
  }
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(gz.r + 0.9, 1.8, 6), new THREE.MeshStandardMaterial({ color: 0xff6a88, roughness: 0.55, metalness: 0.15 }));
  gzRoof.position.set(gz.x, parkY + 3.9, gz.z); group.add(gzRoof);
  const gzFloor = new THREE.Mesh(new THREE.CylinderGeometry(gz.r, gz.r, 0.18, 16), pathMat);
  gzFloor.position.set(gz.x, parkY + 0.09, gz.z); group.add(gzFloor);
  // park trees (instanced trunks + canopies)
  {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 3.0, 7);
    const canopyGeo = new THREE.SphereGeometry(1.7, 10, 8);
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5c3b25, roughness: 0.9 }), P.trees.length);
    const canopyMesh = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ color: 0x2f8f52, roughness: 0.85 }), P.trees.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    P.trees.forEach((t, i) => {
      p.set(t.x, parkY + 1.5, t.z); s.set(1, 1, 1); m4.compose(p, q, s); trunkMesh.setMatrixAt(i, m4);
      p.set(t.x, parkY + 3.7 + (i % 3) * 0.25, t.z); s.set(1.05, 1.0, 1.05); m4.compose(p, q, s); canopyMesh.setMatrixAt(i, m4);
    });
    trunkMesh.instanceMatrix.needsUpdate = true; canopyMesh.instanceMatrix.needsUpdate = true; group.add(trunkMesh, canopyMesh);
  }
  for (const [bx, bz] of P.benches) group.add(boxMesh(1.8, 0.42, 0.6, new THREE.MeshStandardMaterial({ color: 0xb86c4c, roughness: 0.78 }), bx, parkY + 0.24, bz));
  const parkSignP = makeSignPlane('VANTA CENTRAL PARK', 0x5dffb0, 11, 2.2);
  const parkSign = parkSignP.mesh;
  parkSign.position.set(P.x, parkY + 4.0, 66.5); group.add(parkSign);

  // ---------------- Multi-level parking
  const PK = D.parking;
  const pkGroup = new THREE.Group(); group.add(pkGroup);
  const deckMat = concreteMat;
  for (let lv = 0; lv < PK.levels; lv++) {
    const dy = B.slabY + lv * 4.0;
    const deck = boxMesh(PK.hw * 2, 0.32, PK.hd * 2, deckMat, PK.x, dy + 0.2, PK.z); pkGroup.add(deck);
    if (lv === 0) {
      pkGroup.add(boxMesh(PK.hw * 2 - 1, 0.06, PK.hd * 2 - 1, asphaltMat, PK.x, B.slabY + 0.38, PK.z));
    } else {
      pkGroup.add(boxMesh(3.2, 0.06, PK.hd * 1.2, asphaltMat, PK.x - PK.hw + 4, dy + 0.38, PK.z + 4));
    }
  }
  // columns (instanced)
  {
    const cols = [];
    for (let lx = -PK.hw + 1.4; lx <= PK.hw - 1.4; lx += 7) for (let lz = -PK.hd + 1.4; lz <= PK.hd - 1.4; lz += 7.5) cols.push([PK.x + lx, PK.z + lz]);
    const colMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, PK.h, 0.45), concreteMat, cols.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    cols.forEach(([cx, cz], i) => { p.set(cx, B.slabY + PK.h / 2, cz); m4.compose(p, q, s); colMesh.setMatrixAt(i, m4); });
    colMesh.instanceMatrix.needsUpdate = true; pkGroup.add(colMesh);
  }
  const pkSignP = makeSignPlane('NOVA PARKING', 0xffd166, 9, 2.0);
  const pkSign = pkSignP.mesh;
  pkSign.position.set(PK.x, B.slabY + PK.h + 1.0, PK.z - PK.hd - 0.2); pkSign.rotation.y = Math.PI; pkGroup.add(pkSign);
  // green/red level light strips
  for (let lv = 0; lv < PK.levels; lv++) {
    const strip = boxMesh(PK.hw * 2 + 0.3, 0.14, 0.18, new THREE.MeshBasicMaterial({ color: 0x5dffb0, toneMapped: false }), PK.x, B.slabY + lv * 4.0 + 0.55, PK.z + PK.hd + 0.14);
    pkGroup.add(strip);
  }

  // ---------------- Downtown street lamps (instanced) + cones + glow points + wet streaks
  let coneMat = null, cones = null, lampGlowMat = null, lampGlowPoints = null, bulbMat = null, streakMat = null, streaks = null;
  {
    const lampPos = [];
    for (let x = 204; x <= 326; x += 20) for (const z of [-12.5, 12.5]) lampPos.push([x, z, z > 0 ? -1 : 1]);
    for (let z = -130; z <= 130; z += 26) for (const x of [251.5, 272.5]) lampPos.push([x, z, 0]);
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 5.6, 7), metalMat, lampPos.length);
    bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false });
    const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), bulbMat, lampPos.length);
    const lampColor = new THREE.Color(0xffd9a0);
    const coneGeo = new THREE.CylinderGeometry(0.06, 1.0, 1.0, 12, 1, true); coneGeo.translate(0, -0.5, 0);
    // v2.6 volumetric pillar: additive alpha gradient (bright under the lamp → gone at the ground) + view-angle rim fade shader
    coneMat = new THREE.MeshBasicMaterial({ map: coneTex, color: 0xffe7c0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    applyVolumetricConeShader(coneMat);
    cones = new THREE.InstancedMesh(coneGeo, coneMat, lampPos.length);
    const streakGeo = new THREE.PlaneGeometry(1, 1); streakGeo.rotateX(-Math.PI / 2);
    streakMat = new THREE.MeshBasicMaterial({ map: streakTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    // streaks: every lamp reflected on the road surface (pushed from the sidewalk onto the asphalt) + sign reflections
    const streakDefs = lampPos.map(([x, z]) => {
      if (Math.abs(z) === 12.5) return { x, z: z > 0 ? 4.4 : -4.4, rot: 0, sx: 1.9, sz: 9.5, color: 0xffd9a0 };
      return { x: x < 262 ? 258.0 : 266.0, z, rot: Math.PI / 2, sx: 1.9, sz: 9.5, color: 0xffd9a0 };
    });
    streakDefs.push({ x: 203.5, z: 4.2, rot: Math.PI / 2, sx: 2.6, sz: 9.5, color: 0x27f4ff });
    streakDefs.push({ x: PK.x, z: PK.z - PK.hd - 4.5, rot: 0, sx: 2.6, sz: 9.0, color: 0xffd166 });
    streakDefs.push({ x: P.x, z: 70.5, rot: 0, sx: 2.4, sz: 8.0, color: 0x5dffb0 });
    streaks = new THREE.InstancedMesh(streakGeo, streakMat, streakDefs.length);
    const glowPos = [], glowCol = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), cS = new THREE.Color();
    lampPos.forEach(([x, z], i) => {
      // v2.6 FIX: reset the shared scale/quaternion every iteration — the streak block below re-uses `s`/`q`
      // with (1.9, 1, 9.5), which previously leaked into the next lamp's pole & bulb (giant dark column + cream disc).
      q.identity(); s.set(1, 1, 1);
      p.set(x, B.slabY + 2.8, z); m4.compose(p, q, s); pole.setMatrixAt(i, m4);
      p.set(x, B.slabY + 5.7, z); m4.compose(p, q, s); bulb.setMatrixAt(i, m4);
      p.set(x, B.slabY + 5.62, z); s.set(2.9, 5.5, 2.9); m4.compose(p, q, s); cones.setMatrixAt(i, m4); cones.setColorAt(i, lampColor);
      glowPos.push(x, B.slabY + 5.72, z); glowCol.push(lampColor.r, lampColor.g, lampColor.b);
      const sd2 = streakDefs[i];
      p.set(sd2.x, B.slabY + 0.036, sd2.z); q.setFromEuler(new THREE.Euler(0, sd2.rot, 0)); s.set(sd2.sx, 1, sd2.sz);
      m4.compose(p, q, s); streaks.setMatrixAt(i, m4); cS.setHex(sd2.color); streaks.setColorAt(i, cS);
    });
    for (let k = lampPos.length; k < streakDefs.length; k++) {
      const sd2 = streakDefs[k];
      p.set(sd2.x, B.slabY + 0.036, sd2.z); q.setFromEuler(new THREE.Euler(0, sd2.rot, 0)); s.set(sd2.sx, 1, sd2.sz);
      m4.compose(p, q, s); streaks.setMatrixAt(k, m4); cS.setHex(sd2.color); streaks.setColorAt(k, cS);
    }
    pole.instanceMatrix.needsUpdate = true; bulb.instanceMatrix.needsUpdate = true;
    cones.instanceMatrix.needsUpdate = true; if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
    streaks.instanceMatrix.needsUpdate = true; if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    cones.frustumCulled = false; streaks.frustumCulled = false; streaks.renderOrder = 3; streaks.visible = false; cones.renderOrder = 4;
    pole.castShadow = true; pole.receiveShadow = false; // v2.7: lamp posts drop crisp shadows into the sun shadow map
    group.add(pole, bulb, cones, streaks);
    // lamp glow halos
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute(glowCol, 3));
    lampGlowMat = new THREE.PointsMaterial({ map: glowTex, size: 6.0, sizeAttenuation: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false, fog: false });
    lampGlowPoints = new THREE.Points(gg, lampGlowMat); lampGlowPoints.frustumCulled = false; lampGlowPoints.renderOrder = 4; group.add(lampGlowPoints);
    // day: lamps are off — pillar cones, halos & streaks stay hidden until night / sunset / rain
    cones.visible = false; lampGlowPoints.visible = false; streaks.visible = false;
  }
  // plaza beacon at (262,0)
  {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 40), new THREE.MeshBasicMaterial({ color: 0x27f4ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(D.spots.plaza.x, B.slabY + 0.055, D.spots.plaza.z); group.add(ring);
  }

  // ---------------- LOD / frustum culling update
  const frustum = new THREE.Frustum(), projScreen = new THREE.Matrix4(), _m = new THREE.Matrix4();
  let currentQuality = qualityId;
  let maxHigh = 99, night = 0, overcast = 0, wet = 0, clock = 0;
  const stats = { high: 0, low: 0, culled: 0, maxHigh: 0, phase: 'idle' };
  function setQuality(q) {
    currentQuality = q;
    maxHigh = (q === 'low') ? 0 : (q === 'medium' ? 8 : 99);
    stats.maxHigh = maxHigh;
  }
  function setEnv(n, o, w) {
    night = n; overcast = o; if (w !== undefined) wet = w;
    const e = 0.28 + n * 1.75 + o * 0.10;
    for (const k in windowMats) windowMats[k].emissiveIntensity = e;
    for (const k in windowMats) { windowMats[k].envMapIntensity = 1.42 + wet * 0.50 + n * 0.16; windowMats[k].bumpScale = 0.82 + wet * 0.12; }
    if (neonGlowMat) neonGlowMat.opacity = 0.18 + n * 0.62 + o * 0.06;
    // v2.6: lamps are fully off during a clear day; volumetric pillars only glow at night / sunset / rain
    const lampOn = Math.max(Math.min(1, n * 1.15), Math.min(1, wet * 0.85));
    // v2.7: rain/fog atmosphere scatter — soft exponential pillar with a warm sodium-amber tint
    const fogScat = Math.max(0, Math.min(1, o * (0.35 + n * 0.65)));
    if (coneMat) {
      const base = 0.02 + n * 0.34 + wet * (0.06 + n * 0.10) + fogScat * (0.05 + n * 0.06);
      coneMat.opacity = Math.min(0.58, base) * (n > 0.02 || wet > 0.02 ? 1 : 0);
      coneMat.color.setRGB(1.0, 0.905 - fogScat * 0.075, 0.755 - fogScat * 0.17);
      if (cones) cones.visible = coneMat.opacity > 0.012;
    }
    if (lampGlowMat) { lampGlowMat.opacity = Math.min(1, n * 0.78 + wet * 0.20) * (lampOn > 0 ? 1 : 0); lampGlowMat.color.setRGB(1.0, 1.0 - fogScat * 0.05, 1.0 - fogScat * 0.13); }
    if (bulbMat) bulbMat.color.setRGB(1.0 - n * 0.10, 0.89 - n * 0.06 - fogScat * 0.07, 0.66 - n * 0.02 - fogScat * 0.15);
    if (lampGlowPoints) lampGlowPoints.visible = lampGlowMat ? lampGlowMat.opacity > 0.03 : false;
    if (streakMat) {
      streakMat.opacity = Math.min(0.85, wet * (0.20 + n * 0.62));
      streaks.visible = wet > 0.03 && streakMat.opacity > 0.015;
    }
    // wet asphalt in the district (dry grain ↔ wet mirror-puddle detail map swap)
    const w1 = wet > 0.08 ? asphaltWetDet : asphaltDet, w2 = wet > 0.08 ? asphaltWetDet2 : asphaltDet2;
    if (asphaltMat.roughnessMap !== w1) { asphaltMat.roughnessMap = w1; asphaltMat.metalnessMap = w1; asphaltMat.bumpMap = w1; }
    if (asphaltMat2.roughnessMap !== w2) { asphaltMat2.roughnessMap = w2; asphaltMat2.metalnessMap = w2; asphaltMat2.bumpMap = w2; }
    for (const m2 of [asphaltMat, asphaltMat2]) {
      m2.roughness = 1.0 - wet * 0.62;
      m2.metalness = 0.03 + wet * 0.68;
      m2.color.setRGB(0.85 - wet * 0.16, 0.83 - wet * 0.14, 0.93 - wet * 0.12);
      m2.bumpScale = 1.05 + wet * 0.22;
      m2.envMapIntensity = 0.42 + wet * 1.95 + n * 0.10;
    }
    sidewalkMat.roughness = 1.0 - wet * 0.38;
    sidewalkMat.metalness = 1.0 + wet * 2.2;
    sidewalkMat.bumpScale = 1.15 + wet * 0.16;
    sidewalkMat.envMapIntensity = 0.56 + wet * 0.9 + n * 0.10;
  }
  function update(dt, camera, focus) {
    clock += dt;
    // beacon blink
    const blink = 0.5 + 0.5 * Math.sin(clock * 2.7);
    beaconMat.opacity = 0.35 + 0.55 * (blink * blink);
    beaconMat.size = 3.6 + 1.4 * blink;
    if (!camera) return;
    camera.updateMatrixWorld();
    _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    projScreen.copy(_m); frustum.setFromProjectionMatrix(projScreen);
    const fx = focus ? focus.x : 0, fz = focus ? focus.z : 0;
    let high = 0, low = 0, culled = 0, hiCount = 0;
    let lightsDirty = false, instDirty = false;
    const bArr = beaconColArr.array, gArr = glowColArr.array;
    for (let ti = 0; ti < towersRuntime.length; ti++) {
      const t = towersRuntime[ti];
      const dx = t.def.x - fx, dz = t.def.z - fz;
      t.dist = Math.hypot(dx, dz);
      const inView = t.dist < 390 && frustum.intersectsSphere(t.sphere);
      let useHigh = false;
      if (inView && hiCount < maxHigh && t.dist < 235) { useHigh = true; hiCount++; }
      if (!inView) {
        t.high.visible = false; t.low.visible = false; t.lod = 'culled'; culled++;
      } else if (useHigh) {
        t.high.visible = true; t.low.visible = false; t.lod = 'high'; high++;
      } else if (t.dist < 330) {
        t.high.visible = false; t.low.visible = true; t.lod = 'low'; low++;
      } else {
        t.high.visible = false; t.low.visible = false; t.lod = 'culled'; culled++;
      }
      const lit = t.high.visible || t.low.visible;
      for (let k = 0; k < 3; k++) { const v = lit ? beaconBase[ti * 3 + k] : 0; if (bArr[ti * 3 + k] !== v) { bArr[ti * 3 + k] = v; lightsDirty = true; } }
      for (let k = 0; k < 12; k++) { const v = lit ? glowBase[ti * 12 + k] : 0; if (gArr[ti * 12 + k] !== v) { gArr[ti * 12 + k] = v; lightsDirty = true; } }
      // v2.9.1: crown neon strips & rooftop units are shared InstancedMeshes — collapse a culled tower's instances (zero scale)
      if (t.litState !== lit) {
        t.litState = lit;
        if (crownMesh) for (let s = 0; s < 2; s++) { const i = ti * 2 + s; if (crownBase[i]) crownMesh.setMatrixAt(i, lit ? crownBase[i] : HIDDEN_M); }
        if (roofMesh && roofBase[ti]) roofMesh.setMatrixAt(ti, lit ? roofBase[ti] : HIDDEN_M);
        instDirty = true;
      }
    }
    if (lightsDirty) { beaconColArr.needsUpdate = true; glowColArr.needsUpdate = true; }
    if (instDirty) { if (crownMesh) crownMesh.instanceMatrix.needsUpdate = true; if (roofMesh) roofMesh.instanceMatrix.needsUpdate = true; }
    stats.high = high; stats.low = low; stats.culled = culled; stats.maxHigh = maxHigh; stats.phase = 'active';
  }
  setQuality(qualityId); setEnv(0.35, 0);

  return {
    group, towers: towersRuntime, stats, spots: D.spots, park: D.park, parking: D.parking, bounds: B,
    materials: { windowMats, slabsMat, asphaltMat, asphaltMat2, parkGrassMat, pondMat, sidewalkMat },
    setQuality, setEnv, update, sign: gateSign, neonGlowPoints, beaconPoints, streaks, cones, lampGlowPoints, bulbMat,
  };
}
