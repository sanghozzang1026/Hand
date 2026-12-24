// Procedural high-craft 3D architecture & vehicles built from the 16 reference images.
import * as THREE from '../vendor/three.module.min.js';
import {
  makeHullTexture, makeGoldFoilTextures, makeSolarTexture, makePanelTexture,
  makeGlowTexture, makeTextTexture, makeMoonTexture
} from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function createMaterials() {
  const hullTex = makeHullTexture(512, [228, 226, 220], 42);
  const darkHullTex = makeHullTexture(512, [72, 75, 82], 55);
  const cleanTex = makeHullTexture(512, [238, 237, 232], 61);
  cleanTex.repeat.set(2, 2);
  const gold = makeGoldFoilTextures(512, 77);
  const solarTex = makeSolarTexture(256);
  const panelTex = makePanelTexture(256, 31);
  const corridorTex = panelTex.clone(); corridorTex.needsUpdate = true; corridorTex.repeat.set(-8, 2.2); corridorTex.wrapS = corridorTex.wrapT = THREE.RepeatWrapping;
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 128);
  const em = (c, i = 2.4) => new THREE.MeshStandardMaterial({ color: 0x050505, emissive: c, emissiveIntensity: i, roughness: 0.4, metalness: 0.0 });
  const basic = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op });

  return {
    whiteHull: new THREE.MeshStandardMaterial({ map: hullTex, color: 0xffffff, roughness: 0.52, metalness: 0.20 }),
    whiteClean: new THREE.MeshStandardMaterial({ map: cleanTex, color: 0xffffff, roughness: 0.48, metalness: 0.14 }),
    armorWhite: new THREE.MeshStandardMaterial({ map: cleanTex, color: 0xf4f2ec, roughness: 0.46, metalness: 0.16 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1d2025, roughness: 0.42, metalness: 0.78 }),
    gunMetal: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4, metalness: 0.72 }),
    matteBlack: new THREE.MeshStandardMaterial({ color: 0x131519, roughness: 0.62, metalness: 0.38 }),
    panelDark: new THREE.MeshStandardMaterial({ map: darkHullTex, color: 0xffffff, roughness: 0.46, metalness: 0.62 }),
    midGrey: new THREE.MeshStandardMaterial({ color: 0x6e747c, roughness: 0.46, metalness: 0.62 }),
    lightGrey: new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.55, metalness: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb32a1f, roughness: 0.42, metalness: 0.22 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1d64b0, roughness: 0.4, metalness: 0.35 }),
    corridorTex,
    panelWhite: new THREE.MeshStandardMaterial({ map: corridorTex, color: 0xffffff, roughness: 0.5, metalness: 0.12, side: THREE.BackSide }),
    panelInner: new THREE.MeshStandardMaterial({ map: panelTex, color: 0xffffff, roughness: 0.5, metalness: 0.12 }),
    goldFoil: new THREE.MeshStandardMaterial({ map: gold.albedo, normalMap: gold.normal, color: 0xffffff, roughness: 0.3, metalness: 1.0 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfe2ff, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }),
    glassDark: new THREE.MeshPhysicalMaterial({ color: 0x0b1018, roughness: 0.06, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.5 }),
    solar: new THREE.MeshStandardMaterial({ map: solarTex, color: 0xffffff, roughness: 0.26, metalness: 0.55 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.92, metalness: 0.05 }),
    cyan: em(0x39d5ff, 2.2), amber: em(0xffb347, 2.2), warm: em(0xffd9a0, 2.0), redGlow: em(0xff3322, 2.6), green: em(0x62ff9e, 2.2), whiteGlow: em(0xe8f4ff, 2.4),
    ledCyan: basic(0x8be8ff), ledAmber: basic(0xffc36b), ledRed: basic(0xff3b2a), ledWhite: basic(0xdff2ff), ledGreen: basic(0x7dffb0),
    glowTex, panelTex
  };
}

function M_box(w, h, d, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}
function M_cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 24, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_strut(a, b, radius, mat, seg = 10) {
  const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_sprite(tex, color, scale, opacity = 1, additive = true) {
  const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(mat); s.scale.set(scale, scale, 1);
  return s;
}

// ============================================================
// ARES-1: hab dome + walk-in octagonal corridor + plaza props
// ============================================================
export function buildAresBase(M) {
  const g = new THREE.Group(); g.name = 'ares1';

  // ---------- Hab dome (centre 0,-17) ----------
  const dome = new THREE.Group(); dome.position.set(0, 0, -17);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(8.2, 44, 22, 0, Math.PI * 2, 0, Math.PI / 2), M.whiteHull);
  shell.castShadow = true; shell.receiveShadow = true;
  dome.add(shell);
  dome.add(M_cyl(8.4, 8.5, 0.8, M.midGrey, 0, 0.4, 0, 44));
  // structural ribs
  for (const lat of [0.28, 0.58, 0.86, 1.12]) {
    const y = Math.sin(lat) * 8.2, rr = Math.cos(lat) * 8.22;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.07, 8, 56), M.gunMetal);
    rib.rotation.x = Math.PI / 2; rib.position.y = y; rib.castShadow = true;
    dome.add(rib);
  }
  // warm windows facing plaza (+Z)
  for (const a of [-0.82, -0.42, 0.42, 0.82]) {
    const wx = Math.sin(a) * 7.45, wz = Math.cos(a) * 7.45;
    const frame = M_box(1.5, 1.05, 0.16, M.gunMetal, wx * 0.965, 3.3, wz * 0.965); frame.rotation.y = a; dome.add(frame);
    const win = M_box(1.28, 0.82, 0.10, M.warm, wx * 0.985, 3.3, wz * 0.985); win.rotation.y = a; win.castShadow = false; dome.add(win);
    const mull = M_box(0.06, 0.84, 0.13, M.gunMetal, wx * 0.99, 3.3, wz * 0.99); mull.rotation.y = a; dome.add(mull);
  }
  // top mast + red beacon
  dome.add(M_cyl(0.09, 0.12, 3.4, M.gunMetal, 0, 9.6, 0, 10));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M.redGlow);
  beacon.position.set(0, 11.4, 0); dome.add(beacon);
  const beaconGlow = M_sprite(M.glowTex, 0xff4a30, 2.4, 0.85); beaconGlow.position.set(0, 11.4, 0); dome.add(beaconGlow);
  // side utility tanks & crates
  dome.add(M_cyl(1.0, 1.0, 2.4, M.whiteClean, -6.4, 1.2, 4.6, 20));
  dome.add(M_cyl(0.7, 0.7, 2.0, M.panelDark, 6.2, 1.0, 5.0, 18));
  g.add(dome);

  // ---------- Walk-in octagonal corridor (z from -9 to +8) ----------
  const corr = new THREE.Group(); corr.name = 'corridor';
  const CZ = -0.5, CLEN = 17;
  // interior shell (BackSide octagonal tube) — panelWhite has BackSide
  const tubeGeo = new THREE.CylinderGeometry(2.64, 2.64, CLEN, 8, 1, true, Math.PI / 8);
  tubeGeo.rotateX(Math.PI / 2);
  const tube = new THREE.Mesh(tubeGeo, M.panelWhite);
  tube.position.set(0, 0.05 + 2.64 * Math.cos(Math.PI / 8) - 0.0, CZ);
  // NOTE: octagon apothem = 2.64*cos(22.5°) = 2.44 → centre y = apothem - floor thickness offset
  const AP = 2.64 * Math.cos(Math.PI / 8);
  tube.position.y = 2.44; tube.receiveShadow = true;
  corr.add(tube);

  // exterior shell
  const extGeo = new THREE.CylinderGeometry(2.98, 2.98, CLEN, 8, 1, true, Math.PI / 8);
  extGeo.rotateX(Math.PI / 2);
  const ext = new THREE.Mesh(extGeo, M.whiteHull);
  ext.position.set(0, 2.44, CZ); ext.castShadow = true; ext.receiveShadow = true;
  corr.add(ext);

  // floor
  const floor = M_box(4.7, 0.12, CLEN, M.midGrey, 0, 0.0, CZ, false);
  floor.receiveShadow = true; corr.add(floor);
  // floor light strips
  for (const sx of [-1.9, 1.9]) {
    const strip = M_box(0.07, 0.03, CLEN - 1.2, M.ledCyan, sx, 0.075, CZ, false);
    corr.add(strip);
  }
  // ceiling LED light bars
  for (const sx of [-0.72, 0.72]) {
    const led = M_box(0.16, 0.05, CLEN - 2.2, M.ledWhite, sx, 4.62, CZ, false);
    corr.add(led);
  }
  // blue octagon frames
  for (let i = 0; i <= 6; i++) {
    const z = -8.9 + i * (CLEN / 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.60, 0.15, 5, 8), M.blue);
    ring.rotation.z = Math.PI / 8; ring.position.set(0, 2.44, z); ring.castShadow = true;
    corr.add(ring);
  }
  // rear glowing hatch (z = -8.85)
  const hatchFrame = M_box(3.4, 2.9, 0.16, M.gunMetal, 0, 1.5, -8.82);
  corr.add(hatchFrame);
  const hatchPanel = M_box(2.9, 2.4, 0.12, M.panelInner, 0, 1.45, -8.72); corr.add(hatchPanel);
  const portholeGlow = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 36), M.ledCyan); portholeGlow.position.set(0, 1.6, -8.64); corr.add(portholeGlow);
  const portholeDark = new THREE.Mesh(new THREE.CircleGeometry(0.72, 36), new THREE.MeshBasicMaterial({ color: 0x08131f })); portholeDark.position.set(0, 1.6, -8.65); corr.add(portholeDark);
  const portholeGlass = new THREE.Mesh(new THREE.CircleGeometry(0.7, 36), M.glassDark); portholeGlass.position.set(0, 1.6, -8.62); corr.add(portholeGlass);
  // console on the left wall
  const consoleG = new THREE.Group(); consoleG.position.set(-1.72, 1.15, -5.4); consoleG.rotation.y = Math.PI / 2 - 0.5;
  consoleG.add(M_box(0.32, 0.95, 1.35, M.panelDark, 0, 0, 0));
  const scr = M_box(0.06, 0.55, 0.95, M.cyan, 0.17, 0.1, 0, false); consoleG.add(scr);
  for (let i = 0; i < 3; i++) consoleG.add(M_box(0.07, 0.06, 0.06, M.amber, 0.18, -0.3, -0.32 + i * 0.14, false));
  corr.add(consoleG);
  // side wall equipment lockers
  corr.add(M_box(0.3, 1.9, 1.2, M.whiteClean, 2.1, 1.6, 3.0));
  corr.add(M_box(0.3, 1.4, 0.9, M.lightGrey, 2.12, 1.35, 5.2));
  corr.add(M_box(0.22, 0.8, 1.1, M.cyan, 2.12, 2.2, 3.2, false));
  // console glow + interior lights
  const corrLight = new THREE.PointLight(0xcfe9ff, 26, 16, 2.0); corrLight.position.set(0, 3.4, -1.5); corr.add(corrLight);
  const corrLight2 = new THREE.PointLight(0xbfe4ff, 12, 10, 2.0); corrLight2.position.set(0, 3.2, -7.2); corr.add(corrLight2);

  // entrance collar + sign
  const collar = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.28, 8, 8), M.gunMetal);
  collar.rotation.z = Math.PI / 8; collar.position.set(0, 2.44, 8.02); collar.castShadow = true; corr.add(collar);
  const step = M_box(5.0, 0.14, 1.4, M.lightGrey, 0, 0.07, 8.5); corr.add(step);
  const step2 = M_box(4.2, 0.10, 0.8, M.midGrey, 0, 0.19, 8.9); corr.add(step2);
  // "ARES-1" sign above the entrance
  const signTex = makeTextTexture('ARES-1', { w: 512, h: 128, size: 92, color: '#eaf6ff', vertical: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  sign.position.set(0, 5.55, 8.08); corr.add(sign);
  const signGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.0), new THREE.MeshBasicMaterial({ color: 0x0e2233, transparent: true, opacity: 0.72 }));
  signGlow.position.set(0, 5.55, 8.06); corr.add(signGlow);
  g.add(corr);

  // plaza props: crates, tanks, power boxes
  const props = new THREE.Group();
  const cratePos = [[5.6, 0.42, -3.2, 0.9], [6.5, 0.34, -4.1, 0.72], [5.9, 0.3, -5.2, 0.6], [-5.4, 0.45, -1.4, 0.95], [-6.2, 0.32, -0.6, 0.66]];
  for (const [x, y, z, s] of cratePos) {
    const c = M_box(s * 1.2, s, s, M.lightGrey, x, y, z); c.rotation.y = x * 0.7; props.add(c);
    props.add(M_box(s * 1.22, 0.06, s * 1.02, M.blue, x, y + s * 0.25, z));
  }
  // fuel tank on cradle
  props.add(M_cyl(0.75, 0.75, 2.6, M.whiteClean, -7.6, 1.45, -2.6, 20));
  props.add(M_box(0.2, 0.5, 1.8, M.gunMetal, -7.6, 0.25, -2.6));
  // generator unit
  props.add(M_box(1.8, 1.2, 1.2, M.panelDark, 8.2, 0.6, -2.4));
  props.add(M_box(0.5, 0.6, 0.05, M.cyan, 8.2, 0.75, -1.78, false));
  g.add(props);

  return { group: g, beacon, beaconGlow, corridor: { xLimit: 1.95, zMin: -8.1, zMax: 8.0, floorY: 0.06, light: corrLight } };
}

// ============================================================
// Conical Mars Lander (IMG_0042) at (20, 0, 10)
// ============================================================
export function buildLander(M) {
  const g = new THREE.Group(); g.name = 'lander';
  // legs
  const L = 4.7;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const dx = Math.cos(a), dz = Math.sin(a);
    const hip = V(dx * 2.35, 5.6, dz * 2.35), foot = V(dx * L, 0.16, dz * L);
    g.add(M_strut(hip, foot, 0.17, M.whiteClean, 12));
    g.add(M_strut(V(dx * 2.5, 3.7, dz * 2.5), V(dx * (L - 0.5), 0.3, dz * (L - 0.5)), 0.08, M.gunMetal, 8));
    g.add(M_strut(V(dx * 2.3, 5.3, dz * 2.3), V(dx * (L - 0.2), 0.3, dz * (L - 0.2)), 0.07, M.gunMetal, 8));
    const pad = M_cyl(0.62, 0.72, 0.14, M.midGrey, dx * L, 0.08, dz * L, 20); g.add(pad);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M.gunMetal).translateX(dx * 2.35).translateY(5.6).translateZ(dz * 2.35));
    // beacon light on footpad
    const l = M_box(0.12, 0.08, 0.12, M.ledAmber, dx * (L - 0.1), 0.2, dz * (L - 0.1), false); g.add(l);
  }
  // engine section + gold MLI skirt
  const goldSkirt = M_cyl(2.42, 2.86, 2.7, M.goldFoil, 0, 4.85, 0, 36); g.add(goldSkirt);
  g.add(M_cyl(2.5, 2.6, 0.5, M.matteBlack, 0, 3.25, 0, 36));
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const bell = M_cyl(0.2, 0.44, 0.95, M.darkMetal, Math.cos(a) * 1.35, 2.6, Math.sin(a) * 1.35, 16); g.add(bell);
  }
  // main hull cone
  g.add(M_cyl(1.28, 2.56, 5.0, M.whiteHull, 0, 8.7, 0, 40));
  // red stripe ring
  g.add(M_cyl(1.705, 1.75, 0.16, M.red, 0, 9.45, 0, 40, true));
  // black collar
  g.add(M_cyl(1.26, 1.44, 1.55, M.panelDark, 0, 11.95, 0, 36));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = M_box(0.07, 1.5, 0.05, M.matteBlack, Math.cos(a) * 1.36, 11.95, Math.sin(a) * 1.36); rib.rotation.y = -a + Math.PI / 2; g.add(rib);
  }
  // top capsule
  g.add(M_cyl(0.3, 0.96, 1.6, M.whiteClean, 0, 13.5, 0, 28));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 10), M.gunMetal).translateY(14.32));
  // cockpit window (front-right)
  const cw = M_box(0.68, 0.95, 0.14, M.glassDark, 0.82, 10.15, 1.22); cw.rotation.y = 0.55; g.add(cw);
  const cwf = M_box(0.84, 1.1, 0.1, M.matteBlack, 0.80, 10.15, 1.17); cwf.rotation.y = 0.55; g.add(cwf);
  // hull windows
  for (const [ang, y, w, h] of [[-0.55, 8.5, 0.55, 0.42], [0.5, 8.65, 0.6, 0.42], [-0.15, 7.7, 0.5, 0.36]]) {
    const rad = 2.56 + (1.28 - 2.56) * ((y - 6.2) / 5.0) + 0.02;
    const win = M_box(w, h, 0.08, M.warm, Math.sin(ang) * rad, y, Math.cos(ang) * rad, false); win.rotation.y = ang; g.add(win);
    const fr = M_box(w + 0.14, h + 0.14, 0.06, M.gunMetal, Math.sin(ang) * (rad - 0.02), y, Math.cos(ang) * (rad - 0.02), false); fr.rotation.y = ang; g.add(fr);
  }
  // RCS blocks
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.3;
    g.add(M_box(0.3, 0.26, 0.3, M.gunMetal, Math.cos(a) * 1.52, 11.25, Math.sin(a) * 1.52));
  }
  // access hatch
  { const m = M_box(0.8, 1.1, 0.12, M.gunMetal, 0.35, 6.4, 2.42); m.rotation.y = 0.12; g.add(m); }
  // ladder (right-front side) — from ground to hatch level
  {
    const A = V(2.75, 0.12, 1.35), B = V(1.42, 6.3, 0.75);
    const dir = new THREE.Vector3().subVectors(B, A); const len = dir.length(); const nd = dir.clone().normalize();
    const side = new THREE.Vector3().crossVectors(nd, V(0.3, 0, 1)).normalize().multiplyScalar(0.26);
    g.add(M_strut(A.clone().add(side), B.clone().add(side), 0.035, M.amber, 6));
    g.add(M_strut(A.clone().sub(side), B.clone().sub(side), 0.035, M.amber, 6));
    const n = 15;
    for (let i = 0; i <= n; i++) {
      const p = A.clone().addScaledVector(dir, i / n);
      const rung = M_strut(p.clone().sub(side), p.clone().add(side), 0.028, M.amber, 6);
      g.add(rung);
    }
  }
  // small comms dish on a leg (left side)
  g.add(M_strut(V(-2.75, 4.6, 0.4), V(-3.6, 5.2, 0.6), 0.05, M.gunMetal, 6));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 8, 0, Math.PI * 2, 0, 1.0), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  dish.position.set(-3.7, 5.45, 0.65); dish.rotation.x = -0.6; dish.rotation.z = 0.4; g.add(dish);
  // ground ring marker
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.0, 6.28, 64), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; g.add(ring);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const dash = M_box(0.12, 0.04, 0.9, M.ledAmber, Math.cos(a) * 6.7, 0.06, Math.sin(a) * 6.7, false); dash.rotation.y = -a; g.add(dash);
  }
  // floodlight at base
  const pl = new THREE.PointLight(0xffd9a8, 18, 18, 2.0); pl.position.set(0, 3.0, 2.5); g.add(pl);
  g.position.set(20, 0, 10);
  return { group: g };
}

// ============================================================
// AETHELRED launch vehicle + gantry pad (IMG_0041) at (-24, 0, 12)
// ============================================================
export function buildRocket(M) {
  const g = new THREE.Group(); g.name = 'aethelred';
  // launch pad
  g.add(M_cyl(7.4, 7.8, 0.55, M.darkMetal, 0, 0.27, 0, 48));
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(7.3, 0.12, 8, 48), M.gunMetal); padRing.rotation.x = Math.PI / 2; padRing.position.y = 0.56; g.add(padRing);
  // flame trench glow under engines
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.9 }));
  glowDisc.rotation.x = -Math.PI / 2; glowDisc.position.set(0, 0.57, 0); g.add(glowDisc);
  const glowSprite = M_sprite(M.glowTex, 0x9fdcff, 9.0, 0.75); glowSprite.position.set(0, 1.2, 0); g.add(glowSprite);
  const padLight = new THREE.PointLight(0x9fd8ff, 60, 30, 2.0); padLight.position.set(0, 2.2, 2.2); g.add(padLight);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    { const m = M_box(0.45, 0.9, 0.8, M.gunMetal, Math.cos(a) * 1.95, 1.0, Math.sin(a) * 1.95); m.rotation.y = -a; g.add(m); }
  }
  // rocket
  const rk = new THREE.Group(); rk.position.y = 0.55;
  const matBody = new THREE.MeshStandardMaterial({ color: 0x272b31, roughness: 0.4, metalness: 0.72 });
  const matBody2 = new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.38, metalness: 0.74 });
  rk.add(M_cyl(1.5, 1.62, 14.5, matBody, 0, 7.25, 0, 40));
  rk.add(M_cyl(1.46, 1.5, 5.5, matBody2, 0, 17.25, 0, 40));
  rk.add(M_cyl(0.6, 1.46, 3.5, matBody, 0, 21.75, 0, 40));
  rk.add(M_cyl(0.03, 0.6, 1.6, matBody2, 0, 24.3, 0, 24));
  // rings & details
  for (const y of [3.2, 7.4, 11.2, 14.5, 14.95, 20.0]) {
    const r = y < 14.5 ? 1.57 : (y === 14.5 || y === 14.95 ? 1.5 : 1.47);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 8, 40), M.matteBlack); ring.rotation.x = Math.PI / 2; ring.position.y = y; rk.add(ring);
  }
  // fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 1.0); finShape.lineTo(1.55, -2.6); finShape.lineTo(1.3, -3.0); finShape.lineTo(0.05, -1.5); finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: false });
  finGeo.translate(0, 0, -0.07);
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Mesh(finGeo, matBody); fin.castShadow = true;
    const a = k * Math.PI / 2 + Math.PI / 4;
    fin.position.set(Math.cos(a) * 1.35, 2.55, Math.sin(a) * 1.35);
    fin.rotation.y = -a + Math.PI / 2; rk.add(fin);
  }
  // fairing window band + lights
  rk.add(M_box(0.62, 0.4, 0.12, M.cyan, 0, 22.55, 1.18, false));
  rk.add(M_box(0.9, 0.05, 0.1, M.ledWhite, 0, 21.1, 1.36, false));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4;
    { const m1 = M_box(0.16, 0.1, 0.08, M.ledCyan, Math.cos(a) * 1.53, 15.5, Math.sin(a) * 1.53, false); m1.rotation.y = -a + Math.PI / 2; rk.add(m1); }
    { const m2 = M_box(0.16, 0.1, 0.08, M.ledCyan, Math.cos(a) * 1.6, 9.6, Math.sin(a) * 1.6, false); m2.rotation.y = -a + Math.PI / 2; rk.add(m2); }
  }
  // AETHELRED vertical lettering facing the plaza (+X)
  const txt = makeTextTexture('AETHELRED', { w: 128, h: 1024, size: 104, color: 'rgba(222,228,236,0.92)' });
  const txtMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 8.4), new THREE.MeshBasicMaterial({ map: txt, transparent: true, depthWrite: false }));
  txtMesh.position.set(1.60, 9.2, -0.2); txtMesh.rotation.y = Math.PI / 2; rk.add(txtMesh);
  const logoA = makeTextTexture('A', { w: 128, h: 128, size: 104, color: 'rgba(222,228,236,0.92)' });
  const logoMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: logoA, transparent: true, depthWrite: false }));
  logoMesh.position.set(1.43, 16.4, -0.1); logoMesh.rotation.y = Math.PI / 2; rk.add(logoMesh);
  // beacon on nose tip
  const tipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), M.redGlow); tipBeacon.position.y = 25.2; rk.add(tipBeacon);
  const tipGlow = M_sprite(M.glowTex, 0xff4a30, 1.8, 0.8); tipGlow.position.y = 25.2; rk.add(tipGlow);
  g.add(rk);

  // gantry tower
  const gt = new THREE.Group(); gt.position.set(-4.4, 0.55, 0.4);
  const H = 25.5, HW = 0.78;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    gt.add(M_box(0.17, H, 0.17, M.gunMetal, sx * HW, H / 2, sz * HW));
  }
  const levels = 10;
  for (let i = 0; i <= levels; i++) {
    const y = 0.4 + i * (H - 0.8) / levels;
    gt.add(M_box(HW * 2 + 0.17, 0.12, 0.12, M.midGrey, 0, y, -HW));
    gt.add(M_box(HW * 2 + 0.17, 0.12, 0.12, M.midGrey, 0, y, HW));
    gt.add(M_box(0.12, 0.12, HW * 2 + 0.17, M.midGrey, -HW, y, 0));
    gt.add(M_box(0.12, 0.12, HW * 2 + 0.17, M.midGrey, HW, y, 0));
    if (i < levels) {
      const y2 = 0.4 + (i + 1) * (H - 0.8) / levels;
      const dirSide = i % 2 === 0 ? 1 : -1;
      gt.add(M_strut(V(-HW, y, -HW * dirSide), V(HW, y2, -HW * dirSide), 0.045, M.midGrey, 6));
      gt.add(M_strut(V(HW * dirSide, y, -HW), V(HW * dirSide, y2, HW), 0.045, M.midGrey, 6));
      gt.add(M_strut(V(HW, y, HW * dirSide), V(-HW, y2, HW * dirSide), 0.045, M.midGrey, 6));
      gt.add(M_strut(V(-HW * dirSide, y, HW), V(-HW * dirSide, y2, -HW), 0.045, M.midGrey, 6));
    }
  }
  // service arms reaching to the rocket
  for (const y of [12.0, 17.0, 21.5]) {
    gt.add(M_box(3.1, 0.22, 0.42, M.midGrey, 2.2, y, 0.2));
    gt.add(M_box(0.34, 0.28, 0.5, M.amber, 3.7, y + 0.1, 0.2, false));
  }
  // pipes, cable tray
  gt.add(M_cyl(0.09, 0.09, H - 1.0, M.lightGrey, -HW - 0.22, H / 2, 0.3, 8));
  gt.add(M_cyl(0.06, 0.06, H - 2.0, M.midGrey, -HW - 0.22, H / 2, -0.2, 8));
  // top mast + beacon
  gt.add(M_cyl(0.05, 0.07, 3.2, M.gunMetal, 0, H + 1.6, 0, 8));
  const gBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), M.redGlow); gBeacon.position.set(0, H + 3.3, 0); gt.add(gBeacon);
  const gGlow = M_sprite(M.glowTex, 0xff4a30, 2.6, 0.85); gGlow.position.set(0, H + 3.3, 0); gt.add(gGlow);
  // hazard stripe at base
  gt.add(M_box(HW * 2 + 0.3, 0.35, HW * 2 + 0.3, M.amber, 0, 0.25, 0, false));
  g.add(gt);

  // floodlight masts around pad
  const lights = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const px = Math.cos(a) * 8.6, pz = Math.sin(a) * 8.6;
    g.add(M_cyl(0.08, 0.11, 6.4, M.gunMetal, px, 3.2, pz, 8));
    const head = M_box(0.5, 0.32, 0.5, M.gunMetal, px, 6.5, pz); g.add(head);
    const lamp = M_box(0.42, 0.24, 0.1, M.ledWhite, px * 0.985, 6.45, pz * 0.985, false); lamp.lookAt(0, 10, 0); g.add(lamp);
    const halo = M_sprite(M.glowTex, 0xcfe8ff, 2.6, 0.6); halo.position.set(px, 6.45, pz); g.add(halo);
    lights.push(halo);
  }
  for (const s of [-1, 1]) {
    const sp = new THREE.SpotLight(0xcfe6ff, 90, 34, 0.62, 0.6, 1.6);
    sp.position.set(s * 8.0, 6.4, 6.2); sp.target.position.set(0, 12, 0); g.add(sp); g.add(sp.target);
  }
  // steam vents
  for (let i = 0; i < 4; i++) {
    const st = M_sprite(M.glowTex, 0xd8e8ff, 3.2, 0.28, false); st.position.set(-3.4 + i * 1.8, 1.5 + i * 0.3, 3.2 + (i % 2) * 1.2); g.add(st);
    lights.push(st);
  }
  g.position.set(-24, 0, 12);
  return { group: g, tipBeacon, tipGlow, gBeacon, gGlow, glowSprite, padLight, lights };
}

// ============================================================
// 6-wheel pressurized rover (IMG_0021) — drivable
// ============================================================
export function buildRover(M) {
  const g = new THREE.Group(); g.name = 'rover';
  g.add(M_box(2.0, 0.44, 4.0, M.darkMetal, 0, 0.95, 0));
  g.add(M_box(2.1, 0.1, 4.1, M.gunMetal, 0, 1.2, 0));
  // cabin
  g.add(M_box(1.95, 1.0, 2.45, M.whiteHull, 0, 1.72, -0.15));
  g.add(M_box(2.05, 0.16, 2.55, M.whiteHull, 0, 2.22, -0.15));
  // windshield + side windows
  const ws = M_box(1.72, 0.6, 0.1, M.glassDark, 0, 1.86, -1.4); g.add(ws);
  g.add(M_box(1.9, 0.1, 0.14, M.whiteHull, 0, 2.2, -1.4));
  for (const sx of [-1, 1]) {
    g.add(M_box(0.08, 0.5, 0.72, M.glassDark, sx * 0.99, 1.9, -0.72));
    g.add(M_box(0.08, 0.5, 0.72, M.glassDark, sx * 0.99, 1.9, 0.25));
    g.add(M_box(0.1, 0.06, 2.2, M.blue, sx * 0.985, 1.5, -0.15));
  }
  // roof solar + rack + antenna
  g.add(M_box(1.75, 0.06, 1.9, M.solar, 0, 2.34, -0.1));
  g.add(M_box(1.85, 0.05, 0.08, M.gunMetal, 0, 2.31, -1.05));
  g.add(M_box(1.85, 0.05, 0.08, M.gunMetal, 0, 2.31, 0.85));
  g.add(M_cyl(0.03, 0.035, 1.5, M.gunMetal, -0.75, 3.05, 0.9, 6));
  const rdish = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 8, 0, Math.PI * 2, 0, 1.0), new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }));
  rdish.position.set(-0.75, 3.85, 0.9); rdish.rotation.x = 0.5; g.add(rdish);
  // headlights + tail lights
  for (const sx of [-0.68, 0.68]) {
    g.add(M_box(0.34, 0.2, 0.08, M.ledWhite, sx, 1.28, -2.03, false));
    g.add(M_box(0.3, 0.1, 0.08, M.ledRed, sx, 1.15, 2.02, false));
  }
  g.add(M_box(0.55, 0.12, 0.06, M.ledCyan, 0, 1.62, -2.06, false));
  // front bar / bumper
  g.add(M_box(2.0, 0.1, 0.12, M.gunMetal, 0, 0.82, -2.08));
  g.add(M_box(2.0, 0.1, 0.12, M.gunMetal, 0, 0.82, 2.08));
  // cargo bed
  g.add(M_box(1.8, 0.42, 1.1, M.panelDark, 0, 1.42, 1.42));
  g.add(M_box(0.7, 0.34, 0.6, M.lightGrey, 0.3, 1.78, 1.45));
  // wheels (6)
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.44, 22);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.46, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const treadGeo = new THREE.BoxGeometry(0.46, 0.1, 0.16);
  for (const z of [-1.5, 0, 1.5]) for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, M.tire); tire.castShadow = true; w.add(tire);
    const hub = new THREE.Mesh(hubGeo, M.midGrey); w.add(hub);
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2;
      const tr = new THREE.Mesh(treadGeo, M.tire);
      tr.position.set(0, Math.cos(a) * 0.58, Math.sin(a) * 0.58); tr.rotation.x = -a; w.add(tr);
    }
    w.position.set(sx * 1.32, 0.6, z);
    g.add(w); wheels.push(w);
    // suspension arm
    g.add(M_box(0.42, 0.1, 0.16, M.gunMetal, sx * 1.05, 0.7, z));
    g.add(M_strut(V(sx * 0.9, 1.05, z), V(sx * 1.22, 0.68, z), 0.05, M.gunMetal, 6));
  }
  // headlight spot
  const spot = new THREE.SpotLight(0xfff1d6, 55, 30, 0.55, 0.7, 1.5);
  spot.position.set(0, 1.35, -2.1); spot.target.position.set(0, 0.2, -14);
  g.add(spot); g.add(spot.target);
  // dust plume emitter anchor
  const dustAnchor = new THREE.Object3D(); dustAnchor.position.set(0, 0.25, 2.2); g.add(dustAnchor);
  return { group: g, wheels, spot, dustAnchor };
}

// ============================================================
// Solar array, comms relay, orbital satellite, drone, beacon, samples
// ============================================================
export function buildSolarArray(M) {
  const g = new THREE.Group(); g.name = 'solar';
  const offs = [[0, 0, 0], [5.4, 0.2, 0.5], [-5.4, 0.15, 0.4]];
  for (const [ox, oz, rot] of offs) {
    const a = new THREE.Group(); a.position.set(ox, 0, oz); a.rotation.y = rot;
    a.add(M_box(0.9, 0.3, 0.9, M.midGrey, 0, 0.15, 0));
    a.add(M_cyl(0.12, 0.14, 2.3, M.gunMetal, 0, 1.35, 0, 12));
    const p = new THREE.Group(); p.position.set(0, 2.6, 0); p.rotation.x = 0.62;
    p.add(M_box(4.4, 0.1, 2.5, M.gunMetal, 0, 0, 0));
    p.add(M_box(4.2, 0.05, 2.3, M.solar, 0, 0.07, 0));
    p.add(M_box(0.06, 0.12, 2.5, M.lightGrey, 0, 0.05, 0));
    a.add(p);
    a.add(M_box(0.1, 0.08, 0.1, M.ledCyan, 0.25, 2.5, 0.28, false));
    g.add(a);
  }
  g.position.set(-8.5, 0, 7.5);
  return { group: g };
}

export function buildCommsRelay(M) {
  const g = new THREE.Group(); g.name = 'comms';
  g.add(M_box(1.9, 0.5, 1.9, M.midGrey, 0, 0.25, 0));
  g.add(M_box(1.2, 1.5, 0.9, M.panelDark, 0, 1.25, 0));
  g.add(M_box(0.5, 0.34, 0.05, M.cyan, 0, 1.5, 0.47, false));
  g.add(M_box(0.3, 0.1, 0.05, M.amber, -0.3, 1.05, 0.47, false));
  g.add(M_cyl(0.14, 0.2, 6.8, M.whiteClean, 0, 3.4, 0, 14));
  // dish
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.42, metalness: 0.3, side: THREE.DoubleSide });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.85, 28, 14, 0, Math.PI * 2, 0, 0.92), dishMat);
  dish.position.set(0.25, 6.7, 0.4); dish.rotation.x = 1.0; dish.rotation.z = -0.28; dish.castShadow = true; g.add(dish);
  // feed horn + struts
  const focus = V(0.25 + Math.sin(0.28) * 1.3, 6.7 + Math.cos(1.0) * 1.3, 0.4 + Math.sin(1.0) * 1.3);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3;
    g.add(M_strut(V(0.25 + Math.cos(a) * 0.95, 6.7 + 0.4, 0.4 + Math.sin(a) * 0.95), focus, 0.03, M.gunMetal, 5));
  }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), M.gunMetal).translateX(focus.x).translateY(focus.y).translateZ(focus.z));
  // mast top beacon + atenna rods
  g.add(M_cyl(0.03, 0.04, 1.4, M.gunMetal, 0, 7.5, 0, 6));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.redGlow); beacon.position.set(0, 8.25, 0); g.add(beacon);
  const bGlow = M_sprite(M.glowTex, 0xff4a30, 1.6, 0.8); bGlow.position.set(0, 8.25, 0); g.add(bGlow);
  g.add(M_cyl(0.025, 0.025, 1.6, M.gunMetal, 0.5, 5.9, -0.3, 6));
  g.position.set(12.5, 0, -4.0);
  return { group: g, beacon, bGlow };
}

export function buildOrbitalRelay(M) {
  const g = new THREE.Group(); g.name = 'orbitalRelay';
  { const a = M_cyl(0.95, 0.95, 3.8, M.whiteClean, 0, 0, 0, 20); a.rotation.z = Math.PI / 2; g.add(a); }
  { const a = M_cyl(0.75, 0.9, 1.6, M.goldFoil, -2.5, 0, 0, 20); a.rotation.z = Math.PI / 2; g.add(a); }
  { const a = M_cyl(0.35, 0.35, 1.2, M.gunMetal, 2.4, 0, 0, 14); a.rotation.z = Math.PI / 2; g.add(a); }
  for (const x of [-1.2, 0, 1.2]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.07, 6, 22), M.gunMetal); ring.rotation.y = Math.PI / 2; ring.position.x = x; g.add(ring);
  }
  // solar wings
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.add(M_box(0.18, 0.1, 3.6, M.gunMetal, 0, 0, 0));
    wing.add(M_box(3.2, 0.05, 1.5, M.solar, 1.8, 0, 0));
    wing.add(M_box(3.2, 0.05, 1.5, M.solar, 1.8, 0, -1.75));
    wing.rotation.x = s * Math.PI / 2; wing.position.set(0.1, s * 1.05, 0);
    g.add(wing);
  }
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 10, 0, Math.PI * 2, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }));
  d.position.set(0.3, 1.4, 0.3); d.rotation.x = 0.5; g.add(d);
  g.position.set(135, 98, -205); g.scale.setScalar(2.4);
  return g;
}

export function buildDrone(M) {
  const g = new THREE.Group(); g.name = 'drone';
  // delta wing extruded from a top-view shape, +Y of shape = forward (-Z)
  const s = new THREE.Shape();
  s.moveTo(0, 2.3); s.lineTo(0.55, 0.9); s.lineTo(2.9, -1.0); s.lineTo(2.55, -1.35); s.lineTo(0.95, -1.05);
  s.lineTo(0.55, -1.55); s.lineTo(0, -1.35); s.lineTo(-0.55, -1.55); s.lineTo(-0.95, -1.05); s.lineTo(-2.55, -1.35);
  s.lineTo(-2.9, -1.0); s.lineTo(-0.55, 0.9); s.closePath();
  const wg = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  wg.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x4b525c, roughness: 0.36, metalness: 0.78 });
  const wing = new THREE.Mesh(wg, wingMat); wing.castShadow = true; g.add(wing);
  // dorsal ridge + fuselage
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 12), wingMat);
  body.scale.set(0.95, 0.55, 2.6); body.position.set(0, 0.25, 0.1); body.castShadow = true; g.add(body);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 12), M.glassDark);
  canopy.scale.set(0.8, 0.62, 1.75); canopy.position.set(0, 0.46, -0.72); g.add(canopy);
  // twin thrusters
  const nozzles = [];
  for (const sx of [-0.4, 0.4]) {
    const nz = M_cyl(0.23, 0.32, 0.7, M.gunMetal, sx, 0.22, 1.42, 16); nz.rotation.x = Math.PI / 2; g.add(nz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 16), M.matteBlack); ring.position.set(sx, 0.22, 1.78); g.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0x9fe4ff })); core.position.set(sx, 0.22, 1.79); g.add(core);
    const halo = M_sprite(M.glowTex, 0x6fd0ff, 1.9, 0.9); halo.position.set(sx, 0.22, 1.95); g.add(halo);
    nozzles.push(halo);
  }
  // wingtip running lights
  for (const sx of [-2.75, 2.75]) g.add(M_box(0.12, 0.06, 0.5, sx < 0 ? M.ledRed : M.ledCyan, sx, 0.1, -0.95, false));
  // tail fins
  for (const sx of [-0.5, 0.5]) {
    const fin = M_box(0.06, 0.55, 0.8, wingMat, sx, 0.36, 1.05); fin.rotation.x = -0.3; g.add(fin);
  }
  g.scale.setScalar(0.95);
  return { group: g, nozzles };
}

export function buildSample(M, index) {
  const g = new THREE.Group(); g.name = 'sample-' + index;
  g.add(M_cyl(0.3, 0.36, 0.1, M.gunMetal, 0, 0.05, 0, 16));
  g.add(M_cyl(0.2, 0.2, 0.56, M.whiteClean, 0, 0.42, 0, 16));
  g.add(M_cyl(0.215, 0.215, 0.07, M.ledCyan, 0, 0.6, 0, 16, true));
  g.add(M_cyl(0.215, 0.215, 0.07, M.ledCyan, 0, 0.28, 0, 16, true));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M.cyan).translateY(0.78));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 6, 28), M.ledCyan); ring.rotation.x = Math.PI / 2; ring.position.y = 1.35; g.add(ring);
  const beam = M_sprite(M.glowTex, 0x66dcff, 1.5, 0.55); beam.position.y = 1.1; g.add(beam);
  return { group: g, ring, beam };
}

export function buildCommsBeacon(M) {
  const g = new THREE.Group(); g.name = 'commsBeacon';
  g.add(M_box(1.05, 0.25, 0.8, M.gunMetal, 0, 0.12, 0));
  const ped = M_box(0.85, 0.95, 0.55, M.panelDark, 0, 0.7, 0); g.add(ped);
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xff8a2a, emissiveIntensity: 1.8, roughness: 0.4 });
  const screen = M_box(0.62, 0.36, 0.05, screenMat, 0, 1.02, 0.3, false); screen.rotation.x = -0.55; g.add(screen);
  { const m = M_box(0.66, 0.4, 0.06, M.gunMetal, 0, 1.01, 0.27); m.rotation.x = -0.55; g.add(m); }
  g.add(M_cyl(0.035, 0.045, 2.1, M.lightGrey, 0.42, 2.0, -0.2, 8));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }));
  dish.position.set(0.42, 2.95, -0.2); dish.rotation.x = 0.8; g.add(dish);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xff8a2a, emissiveIntensity: 2.4 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lampMat); lamp.position.set(-0.32, 1.3, 0.1); g.add(lamp);
  const halo = M_sprite(M.glowTex, 0xff9a3a, 1.6, 0.8); halo.position.set(-0.32, 1.3, 0.15); g.add(halo);
  g.position.set(11.6, 0, 2.6);
  return { group: g, screenMat, lampMat, halo, active: false };
}

export function buildLandingBeacon(M) {
  // small waypoint beacon near the lander
  const g = new THREE.Group();
  g.add(M_cyl(0.06, 0.1, 1.4, M.gunMetal, 0, 0.7, 0, 8));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xffb347, emissiveIntensity: 2.4 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), lampMat).translateY(1.5));
  const halo = M_sprite(M.glowTex, 0xffb347, 2.0, 0.8); halo.position.y = 1.5; g.add(halo);
  g.position.set(14.4, 0, 6.4);
  return g;
}

export { M_sprite };
