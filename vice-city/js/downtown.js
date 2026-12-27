// VANTA v2 — DOWNTOWN DISTRICT 3D builder (towers, central park, multi-level parking, LOD/frustum culling)
import * as THREE from '../vendor/three.module.min.js';
import { DOWNTOWN_BOUNDS } from './downtown_data.js';

function makeWindowTex(hex, litRatio = 0.55) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1018'; g.fillRect(0, 0, 128, 256);
  const base = new THREE.Color(hex);
  const warm = new THREE.Color(0xffd79a), cool = new THREE.Color(0xbfe8ff);
  let seed = 9173 + (hex & 0xff);
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const cols = 8, rows = 16, cw = 128 / cols, ch = 256 / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const lit = rnd() < litRatio;
    const col = lit ? (rnd() < 0.55 ? warm : cool) : base.clone().multiplyScalar(0.22 + rnd() * 0.15);
    g.fillStyle = '#' + col.getHexString();
    g.globalAlpha = lit ? (0.72 + rnd() * 0.28) : 1;
    g.fillRect(k * cw + 2, r * ch + 2, cw - 4, ch - 4);
  }
  g.globalAlpha = 1;
  // mullions
  g.strokeStyle = 'rgba(4,8,14,0.85)'; g.lineWidth = 2;
  for (let k = 0; k <= cols; k++) { g.beginPath(); g.moveTo(k * cw, 0); g.lineTo(k * cw, 256); g.stroke(); }
  for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, r * ch); g.lineTo(128, r * ch); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

function makeSignPlane(text, color, w = 10, h = 2.5) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,10,18,0.86)'; g.fillRect(0, 0, 512, 128);
  const col = '#' + new THREE.Color(color).getHexString();
  g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(4, 4, 504, 120);
  g.fillStyle = '#f4fbff'; g.font = '900 48px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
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

  // ---------------- shared materials
  const slabsMat = new THREE.MeshStandardMaterial({ color: 0x7d7a8e, roughness: 0.82, metalness: 0.12, envMapIntensity: 0.5 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x23233a, roughness: 0.86, metalness: 0.18, envMapIntensity: 0.6 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9a96ad, roughness: 0.88, metalness: 0.06 });
  const parkGrassMat = new THREE.MeshStandardMaterial({ color: 0x2d7a4a, roughness: 0.95, metalness: 0.0 });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xb7ad9d, roughness: 0.9, metalness: 0.03 });
  const pondMat = new THREE.MeshStandardMaterial({ color: 0x1a6f9e, roughness: 0.08, metalness: 0.65, envMapIntensity: 1.5 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2a2c40, roughness: 0.5, metalness: 0.72, envMapIntensity: 0.8 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.85, metalness: 0.06 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x1c2b42, roughness: 0.12, metalness: 0.82, envMapIntensity: 1.4 });
  const crownMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const windowMats = {};

  function glassMat(hex, litRatio = 0.55) {
    const key = hex + '_' + litRatio;
    if (!windowMats[key]) {
      const map = makeWindowTex(hex, litRatio);
      windowMats[key] = new THREE.MeshStandardMaterial({
        map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.9,
        color: 0xbfd8ff, roughness: 0.18, metalness: 0.72, envMapIntensity: 1.25,
      });
    }
    return windowMats[key];
  }
  const STYLE_TEX = {
    glass: [0x1c5f8a, 0.56], curved: [0x164a74, 0.52], stepped: [0x22345c, 0.48], residential: [0x3a4c6c, 0.42],
  };

  // ---------------- ground slab + roads + lane markings
  const gx0 = B.xMin, gx1 = B.xMax, gz0 = B.zMin, gz1 = B.zMax;
  const gw = gx1 - gx0, gd = gz1 - gz0;
  group.add(boxMesh(gw, 0.15, gd, slabsMat, (gx0 + gx1) / 2, B.slabY - 0.075, (gz0 + gz1) / 2));
  // road strips (visual asphalt just above the slab)
  const blvd = boxMesh(gw, 0.02, 13, asphaltMat, (gx0 + gx1) / 2, B.slabY + 0.006, 0); group.add(blvd);
  const parkAve = boxMesh(11, 0.02, gd, asphaltMat, 262, B.slabY + 0.008, 0); group.add(parkAve);
  // block sidewalk pads
  for (const b of D.blocks) {
    const m = boxMesh(b.x1 - b.x0, 0.025, b.z1 - b.z0, sidewalkMat, (b.x0 + b.x1) / 2, B.slabY + 0.012, (b.z0 + b.z1) / 2);
    group.add(m);
  }
  // lane markings (instanced)
  const laneGeo = new THREE.BoxGeometry(1, 0.02, 1);
  const laneWhite = new THREE.MeshBasicMaterial({ color: 0xf4efe2, toneMapped: false, transparent: true, opacity: 0.85 });
  const laneYellow = new THREE.MeshBasicMaterial({ color: 0xffcc55, toneMapped: false, transparent: true, opacity: 0.9 });
  const whiteItems = [], yellowItems = [];
  for (let x = 196; x <= 330; x += 5.6) {
    if (Math.abs(x - 262) < 8) continue;
    yellowItems.push({ x, y: B.slabY + 0.022, z: 0, sx: 2.4, sy: 1, sz: 0.14 });
    whiteItems.push({ x: x + 2.8, y: B.slabY + 0.022, z: 3.2, sx: 2.2, sy: 1, sz: 0.12 });
    whiteItems.push({ x: x + 2.8, y: B.slabY + 0.022, z: -3.2, sx: 2.2, sy: 1, sz: 0.12 });
  }
  for (let z = -140; z <= 140; z += 5.6) {
    if (Math.abs(z) < 9) continue;
    yellowItems.push({ x: 262, y: B.slabY + 0.024, z, sx: 0.14, sy: 1, sz: 2.4 });
    whiteItems.push({ x: 259.3, y: B.slabY + 0.024, z: z + 2.5, sx: 0.12, sy: 1, sz: 2.2 });
    whiteItems.push({ x: 264.7, y: B.slabY + 0.024, z: z + 2.5, sx: 0.12, sy: 1, sz: 2.2 });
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
    cwItems.push({ x: 262 + k, y: B.slabY + 0.026, z: 8.2, sx: 0.55, sy: 1, sz: 2.0 });
    cwItems.push({ x: 262 + k, y: B.slabY + 0.026, z: -8.2, sx: 0.55, sy: 1, sz: 2.0 });
    cwItems.push({ x: 269.2, y: B.slabY + 0.026, z: 0 + k, sx: 2.0, sy: 1, sz: 0.55 });
    cwItems.push({ x: 254.8, y: B.slabY + 0.026, z: 0 + k, sx: 2.0, sy: 1, sz: 0.55 });
  }
  instancedPlane(cwItems, laneWhite);

  // gateway arch sign "DOWNTOWN DISTRICT" near x=198 on the boulevard
  const gateSign = makeSignPlane('DOWNTOWN DISTRICT', 0x27f4ff, 12, 2.6);
  gateSign.position.set(199, B.slabY + 5.4, 7.6); gateSign.rotation.y = Math.PI / 2; group.add(gateSign);
  for (const z of [7.6, -7.6]) {
    group.add(boxMesh(0.5, 6.4, 0.5, metalMat, 198.7, B.slabY + 3.2, z));
  }
  const topBeam = boxMesh(0.45, 0.45, 15.6, metalMat, 198.7, B.slabY + 6.5, 0); group.add(topBeam);

  // ---------------- Towers with high/low LOD
  const highEligible = [];
  const lowMeshes = [];
  const crownItems = [], roofItems = [];
  const towersRuntime = [];
  const towerGroup = new THREE.Group(); group.add(towerGroup);
  const lowMat = new THREE.MeshStandardMaterial({ color: 0x263a55, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.6 });
  let ti = 0;
  for (const T of D.towers) {
    const [texHex, litRatio] = STYLE_TEX[T.style] || STYLE_TEX.glass;
    const facadeMat = glassMat(texHex, litRatio);
    const hi = new THREE.Group(); hi.position.set(T.x, 0, T.z);
    const low = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), lowMat);
    low.position.set(T.x, T.baseY + T.h / 2, T.z); low.visible = false; towerGroup.add(low); lowMeshes.push(low);
    const baseY = T.baseY;
    const crownColor = [0x27f4ff, 0xff4fa3, 0xffd166, 0x9b7bff, 0x5dffb0][ti % 5];
    if (T.style === 'stepped') {
      const tiers = [[1.0, 0.46, 0], [0.78, 0.30, 0.46], [0.55, 0.24, 0.76]];
      for (const [sc, hr, off] of tiers) {
        const bh = T.h * hr, y = baseY + T.h * off + bh / 2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2 * sc, bh, T.hd * 2 * sc), facadeMat);
        m.position.y = y - 0; hi.add(m);
        // horizontal spandrel band
        hi.add(boxMesh(T.hw * 2 * sc + 0.3, 0.45, T.hd * 2 * sc + 0.3, metalMat, 0, y + bh / 2 - 0.4, 0));
      }
      hi.add(boxMesh(T.hw * 2 * 0.55 + 0.5, 0.16, T.hd * 2 * 0.55 + 0.5, crownMat.clone(), 0, baseY + T.h + 0.15, 0).translateY(0));
      hi.children[hi.children.length - 1].material.color.setHex(crownColor);
    } else if (T.style === 'curved') {
      const podiumH = T.h * 0.18, shaftH = T.h - podiumH;
      const podium = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, podiumH, T.hd * 2), facadeMat);
      podium.position.y = baseY + podiumH / 2; hi.add(podium);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(T.hw * 0.93, T.hw * 1.02, shaftH, 24, 1, false), facadeMat);
      shaft.position.y = baseY + podiumH + shaftH / 2; hi.add(shaft);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(T.hw * 0.96, T.hw * 0.96, 0.5, 24), metalMat);
      cap.position.y = baseY + T.h; hi.add(cap);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(T.hw * 0.95, 0.14, 6, 28), crownMat.clone());
      crown.material.color.setHex(crownColor); crown.rotation.x = Math.PI / 2; crown.position.y = baseY + T.h + 0.55; hi.add(crown);
    } else if (T.style === 'residential') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), facadeMat);
      body.position.y = baseY + T.h / 2; hi.add(body);
      // balconies every ~9 m
      for (let y = baseY + 10; y < baseY + T.h - 4; y += 9) {
        hi.add(boxMesh(T.hw * 2 + 0.8, 0.22, T.hd * 2 + 0.8, concreteMat, 0, y, 0));
      }
      hi.add(boxMesh(T.hw * 2 + 0.5, 0.35, T.hd * 2 + 0.5, concreteMat, 0, baseY + T.h + 0.18, 0));
      const roofDeck = boxMesh(T.hw * 1.2, 0.28, T.hd * 1.1, pondMat, 0, baseY + T.h + 0.55, 0); hi.add(roofDeck);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, T.h, T.hd * 2), facadeMat);
      body.position.y = baseY + T.h / 2; hi.add(body);
      // vertical glass fins on corners
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        hi.add(boxMesh(0.55, T.h, 0.55, metalMat, sx * T.hw, baseY + T.h / 2, sz * T.hd));
      }
      hi.add(boxMesh(T.hw * 2 + 0.6, 0.16, T.hd * 2 + 0.6, crownMat.clone(), 0, baseY + T.h + 0.12, 0));
      hi.children[hi.children.length - 1].material.color.setHex(crownColor);
    }
    // rooftop unit + antenna
    const roofUnit = boxMesh(Math.min(4.2, T.hw), 1.5, Math.min(4.2, T.hd), concreteMat, 0, baseY + T.h + (T.style === 'curved' ? 2.0 : 1.1), 0);
    hi.add(roofUnit);
    const antH = 4 + (ti % 4) * 2.2;
    hi.add(boxMesh(0.16, antH, 0.16, metalMat, T.hw * 0.35, baseY + T.h + 1.6 + antH / 2, -T.hd * 0.25));
    hi.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    hi.visible = false;
    towerGroup.add(hi);
    // crown/roof instanced accents (kept in instanced meshes for draw-call economy)
    for (let s = 0; s < 2; s++) crownItems.push({ x: T.x, y: baseY + T.h + 0.12, z: T.z - T.hd * 0.5 + s * T.hd, sx: T.hw * 2 + 0.7, sy: 0.2, sz: 0.2, color: crownColor });
    roofItems.push({ x: T.x + T.hw * 0.4, y: baseY + T.h + 2.0, z: T.z + T.hd * 0.3, sx: 1.2, sy: 2.6, sz: 1.2, color: 0x8c889c });
    const sphere = new THREE.Sphere(new THREE.Vector3(T.x, baseY + T.h / 2, T.z), Math.hypot(T.hw, T.hd, T.h / 2) + 1.5);
    const rt = { def: T, high: hi, low, sphere, dist: 0, lod: 'culled' };
    towersRuntime.push(rt);
    highEligible.push(rt);
    ti++;
  }
  // instanced crown strips + rooftop units
  if (crownItems.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), crownItems.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    crownItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m4.compose(p, q, s); mesh.setMatrixAt(i, m4); col.set(it.color); mesh.setColorAt(i, col); });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; group.add(mesh);
  }
  if (roofItems.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8c889c, roughness: 0.85, metalness: 0.25 }), roofItems.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    roofItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m4.compose(p, q, s); mesh.setMatrixAt(i, m4); });
    mesh.instanceMatrix.needsUpdate = true; group.add(mesh);
  }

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
  const parkSign = makeSignPlane('VANTA CENTRAL PARK', 0x5dffb0, 11, 2.2);
  parkSign.position.set(P.x, parkY + 4.0, 66.5); group.add(parkSign);

  // ---------------- Multi-level parking
  const PK = D.parking;
  const pkGroup = new THREE.Group(); group.add(pkGroup);
  const deckMat = concreteMat;
  for (let lv = 0; lv < PK.levels; lv++) {
    const y = PK.baseY || B.slabY;
    const dy = B.slabY + lv * 4.0;
    const deck = boxMesh(PK.hw * 2, 0.32, PK.hd * 2, deckMat, PK.x, dy + 0.2, PK.z); pkGroup.add(deck);
    if (lv === 0) {
      pkGroup.add(boxMesh(PK.hw * 2 - 1, 0.06, PK.hd * 2 - 1, asphaltMat, PK.x, B.slabY + 0.38, PK.z));
    } else {
      // ramp opening hint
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
  const pkSign = makeSignPlane('NOVA PARKING', 0xffd166, 9, 2.0);
  pkSign.position.set(PK.x, B.slabY + PK.h + 1.0, PK.z - PK.hd - 0.2); pkSign.rotation.y = Math.PI; pkGroup.add(pkSign);
  // green/red level light strips
  for (let lv = 0; lv < PK.levels; lv++) {
    const strip = boxMesh(PK.hw * 2 + 0.3, 0.14, 0.18, new THREE.MeshBasicMaterial({ color: 0x5dffb0, toneMapped: false }), PK.x, B.slabY + lv * 4.0 + 0.55, PK.z + PK.hd + 0.14);
    pkGroup.add(strip);
  }

  // ---------------- Downtown street lamps (instanced)
  {
    const lampPos = [];
    for (let x = 204; x <= 326; x += 20) for (const z of [-12.5, 12.5]) lampPos.push([x, z]);
    for (let z = -130; z <= 130; z += 26) for (const x of [251.5, 272.5]) lampPos.push([x, z]);
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 5.6, 7), metalMat, lampPos.length);
    const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false }), lampPos.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    lampPos.forEach(([x, z], i) => {
      p.set(x, B.slabY + 2.8, z); m4.compose(p, q, s); pole.setMatrixAt(i, m4);
      p.set(x, B.slabY + 5.7, z); m4.compose(p, q, s); bulb.setMatrixAt(i, m4);
    });
    pole.instanceMatrix.needsUpdate = true; bulb.instanceMatrix.needsUpdate = true; group.add(pole, bulb);
  }
  // plaza beacon at (262,0)
  {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 40), new THREE.MeshBasicMaterial({ color: 0x27f4ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(D.spots.plaza.x, B.slabY + 0.05, D.spots.plaza.z); group.add(ring);
  }

  // ---------------- LOD / frustum culling update
  const frustum = new THREE.Frustum(), projScreen = new THREE.Matrix4(), _m = new THREE.Matrix4();
  let currentQuality = qualityId;
  let maxHigh = 99, night = 0, overcast = 0;
  const stats = { high: 0, low: 0, culled: 0, maxHigh: 0, phase: 'idle' };
  function setQuality(q) {
    currentQuality = q;
    maxHigh = (q === 'low') ? 0 : (q === 'medium' ? 8 : 99);
    stats.maxHigh = maxHigh;
  }
  function setEnv(n, o) {
    night = n; overcast = o;
    const e = 0.20 + n * 1.55 + o * 0.15;
    for (const k in windowMats) windowMats[k].emissiveIntensity = e;
  }
  function update(dt, camera, focus) {
    if (!camera) return;
    camera.updateMatrixWorld();
    _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    projScreen.copy(_m); frustum.setFromProjectionMatrix(projScreen);
    const fx = focus ? focus.x : 0, fz = focus ? focus.z : 0;
    let high = 0, low = 0, culled = 0, hiCount = 0;
    for (const t of towersRuntime) {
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
    }
    stats.high = high; stats.low = low; stats.culled = culled; stats.maxHigh = maxHigh; stats.phase = 'active';
  }
  setQuality(qualityId); setEnv(0.35, 0);

  return {
    group, towers: towersRuntime, stats, spots: D.spots, park: D.park, parking: D.parking, bounds: B,
    materials: { windowMats, slabsMat, asphaltMat, parkGrassMat, pondMat, sidewalkMat },
    setQuality, setEnv, update, sign: gateSign,
  };
}
