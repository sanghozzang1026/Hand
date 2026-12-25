// v2 hard-surface 3D architecture & vehicles — rebuilt from the 16 reference images with
// multi-part detail: lathe hulls, riveted panel decals, crinkled gold MLI, truss gantries,
// articulated legs, rocker-bogie rover, detailed satellite & delta-wing drone.
import * as THREE from '../vendor/three.module.min.js';
import {
  makeHullTexture, makeGoldFoilTextures, makeSolarTexture, makePanelTexture,
  makeGlowTexture, makeTextTexture, makeHullDecalTexture, makeConcreteTexture,
  makeHazardTexture, makeDisplayTexture
} from './textures.js';
import { mergeStatic } from './merge.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function createMaterials() {
  const hullTex = makeHullTexture(1024, [226, 223, 216], 42);
  hullTex.repeat.set(3, 2);
  const hullTight = makeHullTexture(512, [228, 225, 218], 43);
  const darkHullTex = makeHullTexture(512, [70, 74, 82], 55);
  const cleanTex = makeHullTexture(512, [238, 236, 230], 61);
  cleanTex.repeat.set(2, 2);
  const gold = makeGoldFoilTextures(512, 77);
  const solarTex = makeSolarTexture(256);
  const panelTex = makePanelTexture(512, 31);
  const corridorTex = panelTex.clone(); corridorTex.needsUpdate = true; corridorTex.repeat.set(-6, 2.2); corridorTex.wrapS = corridorTex.wrapT = THREE.RepeatWrapping;
  const concreteTex = makeConcreteTexture(512);
  concreteTex.repeat.set(3, 3);
  const hazardTex = makeHazardTexture(256, 64);
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 128);
  const dispCyan = makeDisplayTexture('cyan', 3);
  const dispAmber = makeDisplayTexture('amber', 7);
  const em = (c, i = 2.4) => new THREE.MeshStandardMaterial({ color: 0x050505, emissive: c, emissiveIntensity: i, roughness: 0.4, metalness: 0.0 });
  const basic = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op });

  return {
    whiteHull: new THREE.MeshStandardMaterial({ map: hullTex, color: 0xffffff, roughness: 0.56, metalness: 0.16, envMapIntensity: 0.85 }),
    whiteTight: new THREE.MeshStandardMaterial({ map: hullTight, color: 0xffffff, roughness: 0.55, metalness: 0.16, envMapIntensity: 0.85 }),
    whiteClean: new THREE.MeshStandardMaterial({ map: cleanTex, color: 0xffffff, roughness: 0.5, metalness: 0.14, envMapIntensity: 0.85 }),
    armorWhite: new THREE.MeshStandardMaterial({ map: cleanTex, color: 0xf2f0ea, roughness: 0.5, metalness: 0.14 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.46, metalness: 0.78 }),
    gunMetal: new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.42, metalness: 0.72 }),
    matteBlack: new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.66, metalness: 0.34 }),
    panelDark: new THREE.MeshStandardMaterial({ map: darkHullTex, color: 0xffffff, roughness: 0.5, metalness: 0.58 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.5, metalness: 0.72 }),
    midGrey: new THREE.MeshStandardMaterial({ color: 0x6e747c, roughness: 0.5, metalness: 0.58 }),
    lightGrey: new THREE.MeshStandardMaterial({ color: 0xb4bac2, roughness: 0.56, metalness: 0.32 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd6dbe2, roughness: 0.16, metalness: 1.0 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb02a1e, roughness: 0.46, metalness: 0.2 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1a4d8a, roughness: 0.46, metalness: 0.34 }),
    amberPaint: new THREE.MeshStandardMaterial({ color: 0xd69a32, roughness: 0.5, metalness: 0.3 }),
    concrete: new THREE.MeshStandardMaterial({ map: concreteTex, color: 0xcbb49f, roughness: 0.95, metalness: 0.0 }),
    hazard: new THREE.MeshStandardMaterial({ map: hazardTex, color: 0xffffff, roughness: 0.6, metalness: 0.2 }),
    corridorTex,
    panelWhite: new THREE.MeshStandardMaterial({ map: corridorTex, color: 0xffffff, roughness: 0.52, metalness: 0.1, side: THREE.BackSide }),
    panelInner: new THREE.MeshStandardMaterial({ map: panelTex, color: 0xffffff, roughness: 0.52, metalness: 0.1 }),
    goldFoil: new THREE.MeshStandardMaterial({ map: gold.albedo, normalMap: gold.normal, roughnessMap: gold.roughness, color: 0xffffff, roughness: 0.46, metalness: 0.92, envMapIntensity: 1.6, normalScale: new THREE.Vector2(1.6, 1.6) }),
    goldBlanket: new THREE.MeshStandardMaterial({ map: gold.albedo, normalMap: gold.normal, color: 0xd9b26a, roughness: 0.55, metalness: 0.75, envMapIntensity: 1.2 }),
    screenCyan: new THREE.MeshStandardMaterial({ map: dispCyan, emissiveMap: dispCyan, emissive: 0xffffff, emissiveIntensity: 1.5, color: 0x0a0f14, roughness: 0.3 }),
    screenAmber: new THREE.MeshStandardMaterial({ map: dispAmber, emissiveMap: dispAmber, emissive: 0xffffff, emissiveIntensity: 1.5, color: 0x140c05, roughness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xbfe2ff, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.0 }),
    glassDark: new THREE.MeshStandardMaterial({ color: 0x0a1018, roughness: 0.06, metalness: 0.5, envMapIntensity: 1.7 }),
    visorGlass: new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.4 }),
    solar: new THREE.MeshStandardMaterial({ map: solarTex, color: 0xffffff, roughness: 0.28, metalness: 0.55 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.94, metalness: 0.04 }),
    tireTread: new THREE.MeshStandardMaterial({ color: 0x1c1c1f, roughness: 0.9, metalness: 0.06 }),
    cyan: em(0x39d5ff, 2.2), amber: em(0xffb347, 2.2), warm: em(0xffd9a0, 2.0), redGlow: em(0xff3322, 2.6), green: em(0x62ff9e, 2.2), whiteGlow: em(0xe8f4ff, 2.4),
    ledCyan: basic(0x8be8ff), ledAmber: basic(0xffc36b), ledRed: basic(0xff3b2a), ledWhite: basic(0xdff2ff), ledGreen: basic(0x7dffb0),
    glowTex, panelTex, concreteTex
  };
}

// ---------------- primitive helpers ----------------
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
function M_lathe(pts, mat, seg = 32, shadow = true) {
  const v = pts.map(p => new THREE.Vector2(p[0], p[1]));
  const m = new THREE.Mesh(new THREE.LatheGeometry(v, seg), mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}
function M_sphere(r, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.6 | 0)), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_torus(R, t, mat, x = 0, y = 0, z = 0, seg = 24) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 8, seg), mat);
  m.position.set(x, y, z); m.rotation.x = Math.PI / 2; m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_strut(a, b, radius, mat, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_tube(points, radius, mat, tubular = 28, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, radius, radial, false), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function M_sprite(tex, color, scale, opacity = 1, additive = true) {
  const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(mat); s.scale.set(scale, scale, 1);
  return s;
}
function M_plane(w, h, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.castShadow = false; m.receiveShadow = false;
  return m;
}
// curved armor plate hugging a cone/cylinder radius r between angles a0..a1 at height y, h tall
function M_arcPanel(r, h, a0, a1, mat, y, openRatio = 0.04) {
  const g = new THREE.CylinderGeometry(r, r, h, Math.max(4, Math.ceil((a1 - a0) * 12)), 1, true, a0, a1 - a0);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  m.castShadow = false; m.receiveShadow = true;
  return m;
}
function textPlane(tex, w, h, opacity = 1) {
  return M_plane(w, h, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: true }));
}

// ============================================================
// ARES-1: hab dome + octagonal pressurised corridor + plaza pad
// ============================================================
export function buildAresBase(M) {
  const g = new THREE.Group(); g.name = 'ares1';

  // ---------- Hab dome (centre 0,-17) ----------
  const dome = new THREE.Group(); dome.position.set(0, 0, -17);
  // concrete foundation ring
  dome.add(M_cyl(8.85, 9.1, 0.7, M.concrete, 0, 0.35, 0, 48));
  dome.add(M_torus(8.72, 0.14, M.gunMetal, 0, 0.72, 0, 48));
  // hull shell (two-layer: inner opaque + outer panelled)
  const shellGeo = new THREE.SphereGeometry(8.3, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const shell = new THREE.Mesh(shellGeo, M.whiteHull); shell.castShadow = true; shell.receiveShadow = true;
  shell.rotation.y = 0.4; dome.add(shell);
  // horizontal structural ribs
  for (const lat of [0.24, 0.52, 0.80, 1.06]) {
    const y = Math.sin(lat) * 8.32, rr = Math.cos(lat) * 8.32;
    dome.add(M_torus(rr, 0.085, M.gunMetal, 0, y, 0, 56));
  }
  // meridian ribs (8 vertical arcs from equator to pole)
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + 0.2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(8.34, 0.07, 6, 26, Math.PI / 2), M.gunMetal);
    rib.rotation.y = -a;
    rib.castShadow = false;
    dome.add(rib);
  }
  // dome windows (warm interior glow) facing the plaza (+Z)
  for (const a of [-0.86, -0.45, 0.45, 0.86]) {
    const wx = Math.sin(a) * 8.28, wz = Math.cos(a) * 8.28;
    const frame = M_box(1.5, 1.08, 0.2, M.gunMetal, wx * 0.955, 3.6, wz * 0.955); frame.rotation.y = a; dome.add(frame);
    const win = M_box(1.3, 0.86, 0.12, M.warm, wx * 0.975, 3.6, wz * 0.975, false); win.rotation.y = a; dome.add(win);
    const mull = M_box(0.07, 0.88, 0.16, M.gunMetal, wx * 0.985, 3.6, wz * 0.985); mull.rotation.y = a; dome.add(mull);
  }
  // top cupola + mast + beacon
  dome.add(M_cyl(1.25, 1.45, 0.6, M.midGrey, 0, 8.35, 0, 24));
  dome.add(M_cyl(0.85, 0.95, 0.5, M.panelDark, 0, 8.8, 0, 20));
  dome.add(M_cyl(0.09, 0.13, 3.6, M.gunMetal, 0, 10.6, 0, 10));
  dome.add(M_torus(0.55, 0.04, M.lightGrey, 0, 11.2, 0, 20));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), M.redGlow);
  beacon.position.set(0, 12.45, 0); dome.add(beacon);
  const beaconGlow = M_sprite(M.glowTex, 0xff4a30, 2.8, 0.85); beaconGlow.position.set(0, 12.45, 0); dome.add(beaconGlow);
  // side utility tanks, radiator fins, crates
  dome.add(M_cyl(1.0, 1.0, 2.7, M.whiteTight, -6.5, 1.55, 4.6, 20));
  dome.add(M_torus(1.02, 0.06, M.gunMetal, -6.5, 0.9, 4.6, 20));
  dome.add(M_torus(1.02, 0.06, M.gunMetal, -6.5, 2.6, 4.6, 20));
  dome.add(M_cyl(0.7, 0.7, 2.2, M.panelDark, 6.3, 1.25, 5.0, 18));
  for (const sx of [-1, 1]) {
    const rad = M_box(0.12, 2.4, 2.0, M.lightGrey, sx * 8.15, 3.4, -3.5); rad.rotation.y = sx * 0.4; dome.add(rad);
    for (let i = 0; i < 5; i++) dome.add(M_box(0.14, 0.06, 1.8, M.gunMetal, sx * 8.2, 2.5 + i * 0.45, -3.5));
  }
  g.add(dome);

  // ---------- Walk-in octagonal corridor (z from -9 to +8) ----------
  const corr = new THREE.Group(); corr.name = 'corridor';
  const CZ = -0.5, CLEN = 17;
  const tubeGeo = new THREE.CylinderGeometry(2.64, 2.64, CLEN, 8, 1, true, Math.PI / 8);
  tubeGeo.rotateX(Math.PI / 2);
  const tube = new THREE.Mesh(tubeGeo, M.panelWhite);
  tube.position.set(0, 2.44, CZ); tube.receiveShadow = true; corr.add(tube);

  const extGeo = new THREE.CylinderGeometry(2.98, 2.98, CLEN, 8, 1, true, Math.PI / 8);
  extGeo.rotateX(Math.PI / 2);
  const ext = new THREE.Mesh(extGeo, M.whiteTight);
  ext.position.set(0, 2.44, CZ); ext.castShadow = true; ext.receiveShadow = true; corr.add(ext);

  // outer octagon ribs
  for (let i = 0; i <= 6; i++) {
    const z = -8.6 + i * (CLEN / 6);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.99, 0.1, 6, 8), M.gunMetal);
    rib.rotation.z = Math.PI / 8; rib.position.set(0, 2.44, z); rib.castShadow = true; corr.add(rib);
  }
  // floor (dark anti-slip deck + edge light strips + grating seams)
  const floor = M_box(4.75, 0.14, CLEN, M.steelDark, 0, -0.02, CZ, false);
  floor.receiveShadow = true; corr.add(floor);
  for (const sx of [-1.85, 1.85]) corr.add(M_box(0.07, 0.03, CLEN - 1.2, M.ledCyan, sx, 0.07, CZ, false));
  for (let i = 0; i < 9; i++) corr.add(M_box(4.3, 0.02, 0.05, M.matteBlack, 0, 0.06, -7.8 + i * 1.85, false));
  // warm/cool LED ceiling bars
  for (const sx of [-0.78, 0.78]) {
    corr.add(M_box(0.16, 0.05, CLEN - 2.2, M.ledWhite, sx, 4.62, CZ, false));
    corr.add(M_box(0.24, 0.04, CLEN - 2.2, M.midGrey, sx, 4.65, CZ, false));
  }
  // white wall ribs + blue octagon portal frames
  for (let i = 0; i <= 6; i++) {
    const z = -8.9 + i * (CLEN / 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.60, 0.15, 5, 8), M.blue);
    ring.rotation.z = Math.PI / 8; ring.position.set(0, 2.44, z); ring.castShadow = true; corr.add(ring);
    // corner stanchions (light strips down the diagonal corners)
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + Math.PI / 8;
      if (k % 2 === 0) corr.add(M_box(0.05, 3.3, 0.06, M.lightGrey, Math.cos(a) * 2.42, 2.3, z + 0.72, false));
    }
  }
  // O2 feed pipes along the upper corners
  for (const sx of [-1, 1]) {
    corr.add(M_cyl(0.06, 0.06, CLEN - 1.0, M.lightGrey, sx * 1.55, 4.06, CZ, 8).rotateX(Math.PI / 2));
    corr.add(M_cyl(0.035, 0.035, CLEN - 1.0, M.amberPaint, sx * 1.36, 4.2, CZ, 8).rotateX(Math.PI / 2));
  }
  // rear glowing hatch (z = -8.85)
  corr.add(M_box(3.5, 3.05, 0.18, M.gunMetal, 0, 1.55, -8.82));
  corr.add(M_box(2.95, 2.5, 0.12, M.panelInner, 0, 1.5, -8.72));
  const portholeGlow = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 36), M.ledCyan); portholeGlow.position.set(0, 1.65, -8.64); corr.add(portholeGlow);
  const portholeDark = new THREE.Mesh(new THREE.CircleGeometry(0.72, 36), new THREE.MeshBasicMaterial({ color: 0x08131f })); portholeDark.position.set(0, 1.65, -8.65); corr.add(portholeDark);
  const portholeGlass = new THREE.Mesh(new THREE.CircleGeometry(0.7, 36), M.glassDark); portholeGlass.position.set(0, 1.65, -8.62); corr.add(portholeGlass);
  // floor hatch trim
  corr.add(M_box(3.6, 0.06, 0.6, M.hazard, 0, 0.075, -8.3, false));
  // console with glowing display on the left wall (walk-up interactable at x≈-1.7,z≈-5.4)
  const consoleG = new THREE.Group(); consoleG.position.set(-1.78, 1.15, -5.4); consoleG.rotation.y = Math.PI / 2 - 0.45;
  consoleG.add(M_box(0.34, 1.0, 1.5, M.panelDark, 0, 0, 0));
  consoleG.add(M_box(0.4, 0.08, 1.56, M.gunMetal, 0.04, 0.5, 0));
  const scr = M_plane(1.1, 0.58, M.screenCyan); scr.position.set(0.19, 0.14, 0); scr.rotation.y = Math.PI / 2; consoleG.add(scr);
  for (let i = 0; i < 4; i++) consoleG.add(M_box(0.07, 0.05, 0.06, i % 2 ? M.amber : M.cyan, 0.19, -0.3, -0.42 + i * 0.16, false));
  corr.add(consoleG);
  // side wall equipment lockers + sample rack + gauge
  corr.add(M_box(0.34, 2.0, 1.3, M.whiteClean, 2.12, 1.62, 3.0));
  corr.add(M_box(0.34, 1.5, 0.95, M.lightGrey, 2.13, 1.38, 5.3));
  corr.add(M_box(0.24, 0.82, 1.1, M.cyan, 2.13, 2.32, 3.2, false));
  corr.add(M_box(0.1, 0.1, 0.1, M.ledRed, 2.28, 2.5, 5.4, false));
  const gauge = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 24), M.ledAmber); gauge.position.set(1.72, 2.5, -3.2); gauge.rotation.y = -Math.PI / 2; corr.add(gauge);
  const gauge2 = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 24), M.ledCyan); gauge2.position.set(1.72, 2.5, -3.5); gauge2.rotation.y = -Math.PI / 2; corr.add(gauge2);
  // interior lights
  const corrLight = new THREE.PointLight(0xd8ecff, 19, 17, 1.9); corrLight.position.set(0, 3.5, -1.2); corr.add(corrLight);
  const corrLight2 = new THREE.PointLight(0xcfe4ff, 9, 10, 1.9); corrLight2.position.set(0, 3.3, -7.0); corr.add(corrLight2);
  // entrance collar + hazard ring + steps + sign
  const collar = new THREE.Mesh(new THREE.TorusGeometry(2.84, 0.3, 8, 8), M.gunMetal);
  collar.rotation.z = Math.PI / 8; collar.position.set(0, 2.44, 8.02); collar.castShadow = true; corr.add(collar);
  const collarBand = new THREE.Mesh(new THREE.TorusGeometry(2.86, 0.1, 6, 8), M.hazard);
  collarBand.rotation.z = Math.PI / 8; collarBand.position.set(0, 2.44, 8.2); corr.add(collarBand);
  corr.add(M_box(5.1, 0.16, 1.5, M.concrete, 0, 0.07, 8.65));
  corr.add(M_box(4.3, 0.1, 0.9, M.midGrey, 0, 0.2, 9.05));
  const signTex = makeTextTexture('ARES-1', { w: 512, h: 128, size: 92, color: '#eaf6ff', vertical: false });
  const sign = textPlane(signTex, 3.5, 0.88); sign.position.set(0, 5.62, 8.1); corr.add(sign);
  corr.add(M_box(3.9, 1.15, 0.12, M.panelDark, 0, 5.62, 8.02));
  const signLight = M_sprite(M.glowTex, 0x9fd8ff, 4.2, 0.22); signLight.position.set(0, 5.6, 8.25); corr.add(signLight);
  // roof equipment: antenna, vent stack
  corr.add(M_cyl(0.05, 0.07, 2.2, M.gunMetal, 1.6, 5.9, 2.4, 6));
  corr.add(M_sphere(0.1, M.redGlow, 1.6, 7.05, 2.4, 8));
  corr.add(M_cyl(0.34, 0.4, 0.7, M.midGrey, -1.3, 5.5, 0.6, 12));
  corr.add(M_cyl(0.42, 0.46, 0.1, M.gunMetal, -1.3, 5.9, 0.6, 12));
  g.add(corr);

  // ---------- plaza: concrete pad + cable trays + crates/tanks ----------
  const pad = M_box(11.6, 0.07, 8.6, M.concrete, 0, 0.025, 12.4);
  pad.receiveShadow = true; g.add(pad);
  for (const sx of [-4.9, 4.9]) g.add(M_box(0.24, 0.085, 8.2, M.hazard, sx, 0.035, 12.4, false));
  // cable tray from pad to corridor and out to the base
  g.add(M_box(0.5, 0.12, 5.2, M.gunMetal, 2.6, 0.13, 9.2));
  g.add(M_tube([[2.6, 0.2, 11.5], [3.4, 0.25, 12.4], [5.5, 0.3, 12.2], [7.8, 0.3, 10.6]], 0.07, M.matteBlack, 20, 6));
  g.add(M_tube([[2.6, 0.2, 11.2], [3.6, 0.25, 12.0], [5.4, 0.3, 11.8], [7.6, 0.3, 10.2]], 0.05, M.amberPaint, 20, 6));

  const props = new THREE.Group();
  const cratePos = [[5.6, 0.5, -3.2, 0.9], [6.5, 0.38, -4.1, 0.72], [5.9, 0.34, -5.2, 0.6], [-5.4, 0.5, -1.4, 0.95], [-6.2, 0.36, -0.6, 0.66]];
  for (const [x, y, z, s] of cratePos) {
    const c = M_box(s * 1.2, s, s, M.lightGrey, x, y, z); c.rotation.y = x * 0.7; props.add(c);
    const b = M_box(s * 1.22, 0.07, s * 1.02, M.blue, x, y + s * 0.28, z); b.rotation.y = x * 0.7; props.add(b);
    const b2 = M_box(s * 1.22, 0.07, s * 1.02, M.hazard, x, y - s * 0.28, z); b2.rotation.y = x * 0.7; props.add(b2);
  }
  // fuel tank on cradle
  props.add(M_cyl(0.75, 0.75, 2.8, M.whiteTight, -7.8, 1.5, -2.6, 22));
  props.add(M_torus(0.77, 0.05, M.gunMetal, -7.8, 0.7, -2.6, 22));
  props.add(M_torus(0.77, 0.05, M.gunMetal, -7.8, 2.3, -2.6, 22));
  props.add(M_box(0.22, 0.5, 2.0, M.gunMetal, -7.8, 0.25, -2.6));
  // generator unit + glowing display
  props.add(M_box(1.9, 1.25, 1.3, M.panelDark, 8.3, 0.62, -2.4));
  const gsc = M_plane(0.62, 0.4, M.screenAmber); gsc.position.set(8.3, 0.78, -1.74); props.add(gsc);
  props.add(M_box(1.95, 0.1, 1.35, M.hazard, 8.3, 1.27, -2.4));
  props.add(M_cyl(0.12, 0.14, 1.1, M.gunMetal, 9.55, 0.55, -2.9, 10));
  g.add(props);

  mergeStatic(g, { keep: [beacon] });
  return { group: g, beacon, beaconGlow, corridor: { xLimit: 1.95, zMin: -8.1, zMax: 8.0, floorY: 0.06, light: corrLight } };
}

// ============================================================
// Conical Mars Lander (IMG_0042) at (20, 0, 10) — lathe hull, gold MLI skirt,
// hydraulic legs, riveted decals, hatch, RCS quads, tanks, ladder, dish
// ============================================================
export function buildLander(M) {
  const g = new THREE.Group(); g.name = 'lander';

  // ---------- 4 articulated landing legs ----------
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const dx = Math.cos(a), dz = Math.sin(a);
    const hip = V(dx * 2.48, 6.1, dz * 2.48), foot = V(dx * 4.75, 0.28, dz * 4.75);
    // hip bracket + joint sphere
    const bracket = M_box(0.5, 0.55, 0.5, M.gunMetal, dx * 2.42, 6.1, dz * 2.42); bracket.rotation.y = -a; g.add(bracket);
    g.add(M_sphere(0.25, M.gunMetal, hip.x, hip.y, hip.z, 12));
    // primary strut (white sleeve + dark inner piston)
    g.add(M_strut(hip, foot, 0.155, M.whiteTight, 12));
    g.add(M_strut(hip.clone().lerp(foot, 0.0), hip.clone().lerp(foot, 0.34), 0.195, M.gunMetal, 12));
    g.add(M_strut(hip.clone().lerp(foot, 0.62), foot.clone().setY(0.55), 0.085, M.chrome, 10));
    // secondary hydraulic damper
    const dA = V(dx * 2.3, 4.55, dz * 2.3), dB = V(dx * 4.05, 0.75, dz * 4.05);
    g.add(M_strut(dA, dA.clone().lerp(dB, 0.55), 0.105, M.matteBlack, 10));
    g.add(M_strut(dA.clone().lerp(dB, 0.55), dB, 0.055, M.chrome, 8));
    g.add(M_sphere(0.14, M.gunMetal, dA.x, dA.y, dA.z, 10));
    // A-frame brace
    g.add(M_strut(V(dx * 2.48, 3.5, dz * 2.48), V(dx * 4.0, 0.62, dz * 4.0), 0.06, M.gunMetal, 8));
    g.add(M_strut(V(dx * 2.48, 3.5, dz * 2.48), V(dx * 3.35, 1.7, dz * 3.35), 0.05, M.steelDark, 8));
    // wide circular footpad + hub + amber guide light
    g.add(M_cyl(0.86, 0.98, 0.12, M.midGrey, dx * 4.75, 0.06, dz * 4.75, 24));
    g.add(M_cyl(0.46, 0.62, 0.1, M.gunMetal, dx * 4.75, 0.15, dz * 4.75, 20));
    g.add(M_sphere(0.2, M.gunMetal, dx * 4.75, 0.34, dz * 4.75, 12));
    g.add(M_box(0.12, 0.09, 0.12, M.ledAmber, dx * 4.3, 0.2, dz * 4.3, false));
    const fl = M_sprite(M.glowTex, 0xffb347, 0.85, 0.55); fl.position.set(dx * 4.3, 0.25, dz * 4.3); g.add(fl);
  }

  // ---------- engine bay: heat shield, gold MLI skirt, bells, tanks ----------
  g.add(M_cyl(2.62, 2.5, 0.55, M.matteBlack, 0, 5.62, 0, 40));
  g.add(M_torus(2.6, 0.08, M.gunMetal, 0, 5.36, 0, 40));
  // gold MLI skirt (lathe, bulged blanket) + bites of darker blanket
  const skirt = M_lathe([[2.9, 3.78], [2.98, 4.15], [2.95, 4.6], [2.82, 5.05], [2.62, 5.5], [2.5, 5.92], [2.57, 6.12]], M.goldFoil, 48);
  g.add(skirt);
  g.add(M_torus(2.93, 0.075, M.matteBlack, 0, 4.02, 0, 44));
  g.add(M_torus(2.6, 0.075, M.matteBlack, 0, 5.88, 0, 44));
  // insulating blanket straps (vertical belts over the gold)
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + 0.2;
    const belt = M_box(0.12, 2.1, 0.05, M.lightGrey, Math.cos(a) * 2.93, 4.75, Math.sin(a) * 2.93);
    belt.rotation.y = -a + Math.PI / 2; belt.rotation.x = 0; g.add(belt);
  }
  // fuel tanks (4) hung around the skirt
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2 + 0.42;
    const tx = Math.cos(a) * 2.86, tz = Math.sin(a) * 2.86;
    const tank = M_sphere(0.34, M.whiteTight, tx, 4.85, tz, 14); tank.scale.set(1, 1.9, 1); g.add(tank);
    g.add(M_torus(0.35, 0.045, M.gunMetal, tx, 4.45, tz, 14));
    g.add(M_torus(0.35, 0.045, M.gunMetal, tx, 5.25, tz, 14));
    g.add(M_strut(V(tx, 5.55, tz), V(tx * 0.88, 6.05, tz * 0.88), 0.06, M.gunMetal, 8));
  }
  // engine bells ×4 with rims + turbopumps + plumbing
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const ex = Math.cos(a) * 1.32, ez = Math.sin(a) * 1.32;
    const bell = M_lathe([[0.18, 3.85], [0.24, 3.55], [0.36, 3.2], [0.5, 2.86], [0.54, 2.72]], M.darkMetal, 20); bell.position.set(ex, 0, ez); g.add(bell);
    const inner = M_lathe([[0.5, 2.74], [0.4, 2.9], [0.3, 3.2], [0.16, 3.5]], new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.6, metalness: 0.6, side: THREE.BackSide }), 16); inner.position.set(ex, 0, ez); g.add(inner);
    g.add(M_torus(0.54, 0.035, M.gunMetal, ex, 2.74, ez, 20));
    // turbopump + pipe to bell
    g.add(M_cyl(0.13, 0.13, 0.42, M.lightGrey, ex * 0.72, 3.7, ez * 0.72, 10));
    g.add(M_tube([[ex * 0.72, 3.9, ez * 0.72], [ex * 0.82, 4.4, ez * 0.82], [ex * 1.05, 4.7, ez * 1.05], [ex, 5.3, ez]], 0.045, M.chrome, 14, 6));
  }
  // central mu (crash) engine
  const muEngine = M_lathe([[0.3, 5.4], [0.42, 4.6], [0.5, 3.6], [0.52, 3.3]], M.matteBlack, 20); g.add(muEngine);

  // ---------- main cone hull (lathe) ----------
  const hull = M_lathe([[2.56, 6.08], [2.52, 6.6], [2.36, 7.45], [2.12, 8.35], [1.84, 9.2], [1.56, 10.0], [1.44, 10.4]], M.whiteHull, 56);
  hull.rotation.y = 0.25; g.add(hull);
  // red stripe ring (lathe band hugging cone at y≈9.62)
  const stripe = M_lathe([[1.655, 9.56], [1.69, 9.60], [1.62, 9.74], [1.585, 9.70]], M.red, 56); g.add(stripe);
  // dark service band at base of the cone
  g.add(M_cyl(2.575, 2.6, 0.22, M.panelDark, 0, 6.18, 0, 48));

  // armoured access panels (arc plates) + rivet lines
  const panels = [[-0.9, -0.15, 8.5, 1.1], [0.15, 0.95, 8.2, 1.2], [1.7, 2.5, 7.2, 0.9], [3.3, 4.1, 8.8, 0.9], [4.5, 5.4, 7.7, 1.0]];
  for (const [a0, a1, y, h] of panels) {
    const rr = 2.56 + (1.44 - 2.56) * ((y - 6.08) / (10.4 - 6.08)) + 0.035;
    const p = M_arcPanel(rr, h, a0, a1, M.whiteClean, y);
    const glowEdge = M_arcPanel(rr + 0.008, 0.025, a0, a1, M.midGrey, y + h / 2);
    g.add(p); g.add(glowEdge);
  }
  // hull stencil decals facing the sunlit plaza-side (+X,+Z, toward camera & ladder)
  const decTex = makeHullDecalTexture('ARES-1', 'AETHELRED AEROSPACE · LZ-01', { w: 1024, h: 256 });
  const dec = textPlane(decTex, 1.8, 0.45);
  { const da = 0.82, dr = 2.10; dec.position.set(Math.sin(da) * (dr + 0.07), 8.62, Math.cos(da) * (dr + 0.07)); dec.rotation.y = da; dec.rotation.x = 0; dec.rotation.z = -0.30; g.add(dec); }
  // crisp secondary stencil plate (crew access) near the hatch
  const warnTex = makeHullDecalTexture('CREW', 'ACCESS · LZ-01', { w: 512, h: 256, accent: 'rgba(176,48,32,0.95)' });
  for (const [a, y, w, h, rz] of [[-0.32, 7.25, 0.62, 0.31, 0.30], [1.62, 7.55, 0.56, 0.28, 0.24]]) {
    const rr = 2.5 + (1.52 - 2.56) * ((y - 6.08) / 4.32) * 0.5 + 0.05;
    const d = textPlane(warnTex, w, h); d.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr); d.rotation.y = a; d.rotation.z = rz; g.add(d);
  }
  // porthole windows with frames + warm interior glow
  for (const [ang, y, w, h] of [[0.05, 8.58, 0.44, 0.34], [-0.5, 7.85, 0.5, 0.38], [1.8, 8.3, 0.46, 0.36]]) {
    const rad = 2.56 + (1.44 - 2.56) * ((y - 6.08) / (10.4 - 6.08)) + 0.05;
    const fr = M_box(w + 0.16, h + 0.16, 0.1, M.matteBlack, Math.sin(ang) * rad, y, Math.cos(ang) * rad); fr.rotation.y = ang; fr.rotation.x = 0.33; g.add(fr);
    const win = M_box(w, h, 0.06, M.warm, Math.sin(ang) * (rad + 0.045), y, Math.cos(ang) * (rad + 0.045), false); win.rotation.y = ang; win.rotation.x = 0.33; g.add(win);
    // mullion cross
    const mv = M_box(0.05, h + 0.02, 0.08, M.matteBlack, Math.sin(ang) * (rad + 0.075), y, Math.cos(ang) * (rad + 0.075)); mv.rotation.y = ang; g.add(mv);
  }

  // ---------- crew hatch (next to the ladder on the sunlit side) ----------
  {
    const ha = 0.94;                  // faces +X/+Z (ladder side)
    const hy = 6.42, hr = 2.5 + (1.44 - 2.56) * ((hy - 6.08) / 4.32) + 0.02;
    const hgroup = new THREE.Group(); hgroup.position.set(Math.sin(ha) * hr, hy, Math.cos(ha) * hr); hgroup.rotation.y = ha; hgroup.rotation.x = 0.36;
    hgroup.add(M_box(1.2, 1.5, 0.14, M.gunMetal, 0, 0, 0));
    hgroup.add(M_box(0.98, 1.28, 0.1, M.whiteClean, 0, 0, 0.06));
    hgroup.add(M_torus(0.3, 0.05, M.matteBlack, 0.0, 0.36, 0.14, 24));      // porthole frame
    const hw = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshStandardMaterial({ color: 0x1c1208, emissive: 0xffb45a, emissiveIntensity: 0.65, roughness: 0.25 }));
    hw.position.set(0, 0.36, 0.145); hgroup.add(hw);
    hgroup.add(M_box(0.028, 0.56, 0.028, M.matteBlack, 0, 0.36, 0.156));
    hgroup.add(M_box(0.56, 0.028, 0.028, M.matteBlack, 0, 0.36, 0.156));
    hgroup.add(M_box(0.5, 0.08, 0.08, M.chrome, 0, -0.32, 0.14));            // grab handle
    hgroup.add(M_box(0.08, 0.3, 0.06, M.chrome, -0.23, -0.2, 0.14));
    hgroup.add(M_box(0.08, 0.3, 0.06, M.chrome, 0.23, -0.2, 0.14));
    hgroup.add(M_box(0.86, 0.12, 0.05, M.hazard, 0, -0.58, 0.1));
    g.add(hgroup);
  }

  // ---------- ribbed black upper collar + RCS + capsule ----------
  g.add(M_cyl(1.42, 1.5, 1.65, M.panelDark, 0, 11.22, 0, 48));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rib = M_box(0.075, 1.6, 0.06, M.matteBlack, Math.sin(a) * 1.47, 11.22, Math.cos(a) * 1.47);
    rib.rotation.y = a; g.add(rib);
  }
  g.add(M_torus(1.5, 0.085, M.gunMetal, 0, 12.04, 0, 44));
  g.add(M_torus(1.46, 0.085, M.gunMetal, 0, 10.42, 0, 44));
  // RCS quad clusters (4 around the collar)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.55;
    const cx = Math.sin(a) * 1.52, cz = Math.cos(a) * 1.52;
    const blk = M_box(0.34, 0.34, 0.34, M.gunMetal, cx, 11.6, cz); blk.rotation.y = a; g.add(blk);
    for (const [ox, oy, dir] of [[0, 0.2, 1], [0, -0.2, -1], [0.2, 0, 0]]) {
      const nz = M_cyl(0.035, 0.09, 0.22, M.darkMetal, 0, 0, 0, 8);
      const holder = new THREE.Group(); holder.position.set(cx, 11.6, cz); holder.rotation.y = a; holder.rotation.x = oy ? (oy > 0 ? -Math.PI / 2 : Math.PI / 2) : 0; holder.rotation.z = (!oy && ox) ? Math.PI / 2 : 0;
      nz.position.set(0, 0.27, 0); holder.add(nz); g.add(holder);
    }
  }
  // upper capsule (lathe ogive) + dome windows
  g.add(M_lathe([[1.18, 12.02], [1.13, 12.35], [0.96, 12.85], [0.7, 13.45], [0.42, 13.95], [0.3, 14.15]], M.whiteClean, 36));
  g.add(M_sphere(0.31, M.gunMetal, 0, 14.16, 0, 14));
  g.add(M_cyl(0.02, 0.03, 1.3, M.chrome, 0.28, 14.7, 0.1, 6));
  for (const ang of [0.5, 2.6, 4.7]) {
    const fr = M_box(0.44, 0.42, 0.09, M.matteBlack, Math.sin(ang) * 1.06, 12.72, Math.cos(ang) * 1.06); fr.rotation.y = ang; fr.rotation.x = -0.4; g.add(fr);
    const gw = M_box(0.34, 0.32, 0.06, M.glassDark, Math.sin(ang) * 1.09, 12.73, Math.cos(ang) * 1.09, false); gw.rotation.y = ang; gw.rotation.x = -0.4; g.add(gw);
  }

  // ---------- ladder (front-right, from the ground to the hatch) ----------
  {
    const A = V(3.9, 0.12, 1.7), B = V(1.86, 6.45, 0.78);
    const dir = new THREE.Vector3().subVectors(B, A); const nd = dir.clone().normalize();
    const side = new THREE.Vector3().crossVectors(nd, V(0.2, 0, 1)).normalize().multiplyScalar(0.30);
    g.add(M_strut(A.clone().add(side), B.clone().add(side), 0.045, M.whiteClean, 8));
    g.add(M_strut(A.clone().sub(side), B.clone().sub(side), 0.045, M.whiteClean, 8));
    g.add(M_strut(A.clone().add(side).setY(0.3), A.clone().add(side), 0.05, M.amberPaint, 6));
    g.add(M_strut(A.clone().sub(side).setY(0.3), A.clone().sub(side), 0.05, M.amberPaint, 6));
    const n = 17;
    for (let i = 0; i <= n; i++) {
      const p = A.clone().addScaledVector(dir, i / n);
      g.add(M_strut(p.clone().sub(side), p.clone().add(side), 0.032, M.amberPaint, 6));
    }
    // standoff brackets to hull
    for (const t of [0.35, 0.7, 0.98]) {
      const p = A.clone().addScaledVector(dir, t);
      g.add(M_strut(p.clone().add(side), V(p.x * 0.6, p.y, p.z * 0.6), 0.035, M.gunMetal, 6));
      g.add(M_strut(p.clone().sub(side), V(p.x * 0.6, p.y, p.z * 0.6), 0.035, M.gunMetal, 6));
    }
    // small top landing platform
    const plat = M_box(1.0, 0.08, 0.7, M.midGrey, 1.8, 6.42, 0.6); plat.rotation.y = -0.4; g.add(plat);
  }

  // ---------- comms dish on a leg + floodlight + porch light ----------
  g.add(M_strut(V(-2.7, 4.7, 0.3), V(-3.65, 5.25, 0.5), 0.055, M.gunMetal, 8));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 10, 0, Math.PI * 2, 0, 1.02), new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  dish.position.set(-3.8, 5.55, 0.56); dish.rotation.x = -0.7; dish.rotation.z = 0.5; dish.castShadow = true; g.add(dish);
  g.add(M_strut(V(-3.8, 5.55, 0.56), V(-4.15, 5.9, 0.95), 0.025, M.gunMetal, 5));
  g.add(M_sphere(0.07, M.gunMetal, -4.17, 5.93, 0.98, 8));
  // floodlight cluster under the hull
  const flood = M_box(0.36, 0.22, 0.3, M.gunMetal, 1.1, 5.72, 2.15); g.add(flood);
  g.add(M_box(0.28, 0.16, 0.06, M.ledWhite, 1.1, 5.7, 2.32, false));
  const floodHalo = M_sprite(M.glowTex, 0xfff0d0, 2.0, 0.5); floodHalo.position.set(1.1, 5.7, 2.42); g.add(floodHalo);
  // amber porch light by the hatch
  g.add(M_sphere(0.09, M.ledAmber, 0.42, 7.32, 2.08, 8));
  const porchGlow = M_sprite(M.glowTex, 0xffb347, 1.3, 0.6); porchGlow.position.set(0.42, 7.32, 2.14); g.add(porchGlow);

  // ground ring marker (amber dashes)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.15, 6.32, 72), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    const dash = M_box(0.14, 0.03, 0.72, M.amber, Math.cos(a) * 6.95, 0.14, Math.sin(a) * 6.95, false); dash.rotation.y = -a; g.add(dash);
  }
  // warm work light at the base
  const pl = new THREE.PointLight(0xffd9a8, 22, 20, 1.9); pl.position.set(0, 3.2, 2.7); g.add(pl);

  mergeStatic(g);
  g.position.set(20, 0, 10);
  return { group: g, porchGlow, floodHalo };
}

// ============================================================
// AETHELRED launch vehicle + truss gantry + pad (IMG_0041) at (-24, 0, 12)
// ============================================================
export function buildRocket(M) {
  const g = new THREE.Group(); g.name = 'aethelred';
  // ---- concrete launch pad with flame trench ----
  const pad = M_cyl(8.6, 9.2, 0.55, M.concrete, 0, 0.27, 0, 12); g.add(pad);
  g.add(M_torus(8.55, 0.14, M.gunMetal, 0, 0.56, 0, 48));
  // flame trench ring + glowing throat
  g.add(M_cyl(2.6, 2.9, 0.2, M.matteBlack, 0, 0.62, 0, 32));
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.92 }));
  glowDisc.rotation.x = -Math.PI / 2; glowDisc.position.set(0, 0.73, 0); g.add(glowDisc);
  const glowSprite = M_sprite(M.glowTex, 0x9fdcff, 11.0, 0.7); glowSprite.position.set(0, 1.5, 0); g.add(glowSprite);
  const padLight = new THREE.PointLight(0x9fd8ff, 70, 36, 1.9); padLight.position.set(0, 2.4, 2.4); g.add(padLight);
  // hold-down clamps + hazard border + deluge pipes
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    const hx = Math.cos(a) * 2.35, hz = Math.sin(a) * 2.35;
    const clamp = M_box(0.5, 1.0, 0.9, M.gunMetal, hx, 1.1, hz); clamp.rotation.y = -a; g.add(clamp);
    g.add(M_cyl(0.12, 0.12, 0.4, M.amberPaint, hx * 0.86, 1.55, hz * 0.86, 10));
    // deluge pipes radiating outward
    g.add(M_tube([[hx * 0.4, 0.66, hz * 0.4], [hx * 0.7, 0.8, hz * 0.7], [hx * 1.02, 0.7, hz * 1.02], [hx * 1.06, 0.45, hz * 1.06]], 0.11, M.lightGrey, 14, 8));
  }
  g.add(M_torus(6.9, 0.35, M.hazard, 0, 0.6, 0, 56));

  // ---- rocket ----
  const rk = new THREE.Group(); rk.position.y = 0.62;
  const matBody = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.42, metalness: 0.72, envMapIntensity: 0.9 });
  const matBody2 = new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.4, metalness: 0.74 });
  const matStage2 = new THREE.MeshStandardMaterial({ color: 0x363b43, roughness: 0.36, metalness: 0.78 });
  // stage 1 + stage 2 + interstage flange + fairing ogive
  rk.add(M_cyl(1.56, 1.66, 14.6, matBody, 0, 8.2, 0, 48));
  rk.add(M_cyl(1.5, 1.56, 0.35, M.matteBlack, 0, 15.4, 0, 48));                 // interstage
  rk.add(M_cyl(1.46, 1.5, 5.6, matStage2, 0, 18.35, 0, 48));
  rk.add(M_lathe([[1.46, 21.1], [1.42, 21.9], [1.2, 22.9], [0.86, 23.95], [0.46, 24.8], [0.16, 25.35], [0.02, 25.55]], matBody2, 40));
  // body panel bands
  for (const y of [1.4, 4.6, 8.0, 11.4, 14.0, 15.75, 17.6, 20.9]) {
    const r = y < 15.4 ? 1.66 - (y / 14.6) * 0.10 : (y < 21.1 ? 1.50 - (y - 15.75) * 0.008 : 1.46);
    rk.add(M_torus(r + 0.015, 0.07, M.matteBlack, 0, y, 0, 48));
  }
  // vertical stringers (12) on stage 1
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const st = M_box(0.075, 14.2, 0.06, matBody2, Math.sin(a) * 1.62, 8.1, Math.cos(a) * 1.62); st.rotation.y = a; rk.add(st);
  }
  // raceway conduit (cable tunnel)
  { const rw = M_box(0.24, 19.2, 0.18, M.matteBlack, 0, 0, 0); const h = new THREE.Group(); h.rotation.y = -0.4; rw.position.set(0, 10.9, 1.62); h.add(rw); rk.add(h); }
  // grid fins ×4 (stage top) + ×4 (mid)
  const gridFin = (size) => {
    const fg = new THREE.Group();
    fg.add(M_box(size, 0.06, size, matBody2));
    for (let i = -1; i <= 1; i++) {
      fg.add(M_box(0.035, 0.08, size, M.lightGrey, 0, 0.01, i * size * 0.32));
      fg.add(M_box(size, 0.08, 0.035, M.lightGrey, i * size * 0.32, 0.01, 0));
    }
    fg.add(M_torus(size * 0.5, 0.04, M.gunMetal, 0, 0, 0, 4));
    return fg;
  };
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    const gf = gridFin(1.15); gf.position.set(Math.sin(a) * 1.95, 20.3, Math.cos(a) * 1.95); gf.rotation.y = a; gf.rotation.x = 0; rk.add(gf);
    const gf2 = gridFin(0.95); gf2.position.set(Math.sin(a) * 1.95, 15.9, Math.cos(a) * 1.95); gf2.rotation.y = a; rk.add(gf2);
  }
  // engine cluster: 5 bells with inner rims + turbopumps
  const bellPts = [[0.22, 1.2], [0.28, 1.0], [0.42, 0.72], [0.56, 0.42], [0.6, 0.28]];
  for (const [ex, ez] of [[0, 0], [1.0, 0], [-1.0, 0], [0, 1.0], [0, -1.0]]) {
    const bell = M_lathe(bellPts, M.darkMetal, 22); bell.position.set(ex, 0.05, ez); rk.add(bell);
    const bellIn = M_lathe([[0.56, 0.3], [0.44, 0.56], [0.3, 0.9], [0.2, 1.1]], new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.55, metalness: 0.65, side: THREE.BackSide }), 18); bellIn.position.set(ex, 0.05, ez); rk.add(bellIn);
    rk.add(M_torus(0.6, 0.04, M.gunMetal, ex, 0.33, ez, 22));
  }
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.6;
    rk.add(M_cyl(0.17, 0.17, 0.66, M.lightGrey, Math.cos(a) * 1.2, 1.2, Math.sin(a) * 1.2, 12));
  }
  // cold LOX frost band + vent plumes
  const frostBand = M_cyl(1.665, 1.68, 1.8, new THREE.MeshStandardMaterial({ color: 0xdbe8f5, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.55, depthWrite: false }), 0, 2.9, 0, 40, true); rk.add(frostBand);
  const vapor = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.2;
    const st = M_sprite(M.glowTex, 0xd6e8ff, 2.6 + (i % 3) * 0.8, 0.34, false);
    st.position.set(Math.cos(a) * (2.2 + (i % 2) * 1.3), 0.9 + (i % 3) * 0.7, Math.sin(a) * (2.2 + (i % 2) * 1.3));
    rk.add(st); vapor.push({ sp: st, base: st.scale.x, ph: i * 1.3, x: st.position.x, z: st.position.z });
  }
  // AETHELRED vertical lettering facing the plaza (toward ARES-1 centre)
  const txt = makeTextTexture('AETHELRED', { w: 256, h: 2048, size: 168, color: 'rgba(234,238,244,0.96)', spacing: '10px' });
  const txtMesh = textPlane(txt, 1.15, 9.6);
  { const la = 1.49, lr = 1.675; txtMesh.position.set(Math.sin(la) * lr, 8.4, Math.cos(la) * lr); txtMesh.rotation.y = la; rk.add(txtMesh); }
  const logoA = makeTextTexture('A', { w: 256, h: 256, size: 210, color: 'rgba(234,238,244,0.96)', vertical: false });
  const logoMesh = textPlane(logoA, 1.15, 1.15);
  { const la = 1.49, lr = 1.52; logoMesh.position.set(Math.sin(la) * lr, 17.8, Math.cos(la) * lr); logoMesh.rotation.y = la; rk.add(logoMesh); }
  // fairing windows / light strips (plaza-facing side)
  for (const y of [22.7, 23.6]) {
    const strip = M_box(0.08, 0.14, 0.5, M.ledCyan, Math.sin(1.49) * 1.28, y, Math.cos(1.49) * 1.28, false); strip.rotation.y = 1.49; rk.add(strip);
  }
  // nosetip beacon
  const tipBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M.redGlow); tipBeacon.position.y = 25.62; rk.add(tipBeacon);
  const tipGlow = M_sprite(M.glowTex, 0xff4a30, 2.0, 0.8); tipGlow.position.y = 25.62; rk.add(tipGlow);
  // small running lights down the body
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4;
    const m1 = M_box(0.18, 0.1, 0.08, M.ledCyan, Math.cos(a) * 1.56, 10.2, Math.sin(a) * 1.56, false); m1.rotation.y = -a + Math.PI / 2; rk.add(m1);
  }
  g.add(rk);

  // ---- truss gantry tower ----
  const gt = new THREE.Group(); gt.position.set(-4.7, 0.55, 0.3);
  const H = 26.0, HW = 0.86;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    gt.add(M_box(0.18, H, 0.18, M.gunMetal, sx * HW, H / 2, sz * HW));
  }
  const levels = 12;
  for (let i = 0; i <= levels; i++) {
    const y = 0.4 + i * (H - 0.8) / levels;
    gt.add(M_box(HW * 2 + 0.2, 0.13, 0.13, M.midGrey, 0, y, -HW));
    gt.add(M_box(HW * 2 + 0.2, 0.13, 0.13, M.midGrey, 0, y, HW));
    gt.add(M_box(0.13, 0.13, HW * 2 + 0.2, M.midGrey, -HW, y, 0));
    gt.add(M_box(0.13, 0.13, HW * 2 + 0.2, M.midGrey, HW, y, 0));
    if (i < levels) {
      const y2 = 0.4 + (i + 1) * (H - 0.8) / levels;
      // X-braces on all four faces
      gt.add(M_strut(V(-HW, y, -HW), V(HW, y2, -HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(HW, y, -HW), V(-HW, y2, -HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(-HW, y, HW), V(HW, y2, HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(HW, y, HW), V(-HW, y2, HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(-HW, y, -HW), V(-HW, y2, HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(-HW, y, HW), V(-HW, y2, -HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(HW, y, -HW), V(HW, y2, HW), 0.048, M.midGrey, 6));
      gt.add(M_strut(V(HW, y, HW), V(HW, y2, -HW), 0.048, M.midGrey, 6));
    }
  }
  // elevator core inside tower
  gt.add(M_box(1.0, H - 2.2, 1.0, M.panelDark, 0, H / 2, 0));
  for (let i = 0; i < 6; i++) {
    gt.add(M_box(1.04, 0.08, 1.04, M.gunMetal, 0, 3.4 + i * 3.9, 0));
    gt.add(M_box(0.5, 0.3, 0.06, i % 2 ? M.cyan : M.amber, 0.52, 4.6 + i * 3.9, 0, false).rotateY(Math.PI / 2));
  }
  // swing service arms (3) reaching to the rocket
  for (const y of [12.3, 17.6, 21.7]) {
    const arm = new THREE.Group(); arm.position.set(0.2, y, 0.1);
    arm.add(M_box(3.5, 0.26, 0.5, M.midGrey, 1.9, 0, 0));
    arm.add(M_strut(V(0.3, -0.55, 0), V(3.4, -0.1, 0), 0.05, M.gunMetal, 6));
    arm.add(M_strut(V(0.3, 0.55, 0), V(3.4, 0.15, 0), 0.05, M.gunMetal, 6));
    arm.add(M_box(0.5, 0.42, 0.62, M.amberPaint, 3.8, 0.06, 0));
    arm.add(M_box(0.16, 0.1, 0.2, M.ledAmber, 3.9, 0.3, 0.2, false));
    gt.add(arm);
  }
  // pipes + cable tray
  gt.add(M_cyl(0.09, 0.09, H - 1.0, M.lightGrey, -HW - 0.24, H / 2, 0.3, 8));
  gt.add(M_cyl(0.06, 0.06, H - 2.0, M.midGrey, -HW - 0.24, H / 2, -0.2, 8));
  gt.add(M_box(0.3, H - 3, 0.12, M.steelDark, HW + 0.18, H / 2 - 0.5, 0.4));
  // top mast + crane + beacon
  gt.add(M_cyl(0.06, 0.08, 3.4, M.gunMetal, 0, H + 1.7, 0, 8));
  gt.add(M_box(2.2, 0.16, 0.2, M.gunMetal, 0.9, H + 0.5, 0));
  const gBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), M.redGlow); gBeacon.position.set(0, H + 3.5, 0); gt.add(gBeacon);
  const gGlow = M_sprite(M.glowTex, 0xff4a30, 2.8, 0.85); gGlow.position.set(0, H + 3.5, 0); gt.add(gGlow);
  // hazard stripe base + floodlight banks
  gt.add(M_box(HW * 2 + 0.42, 0.4, HW * 2 + 0.42, M.hazard, 0, 0.26, 0, false));
  for (const y of [7.5, 16.0, 23.6]) {
    const lamp = M_box(0.16, 0.34, 0.8, M.ledWhite, 0.64, y, 0, false); gt.add(lamp);
    const halo = M_sprite(M.glowTex, 0xcfe8ff, 2.6, 0.55); halo.position.set(0.72, y, 0); gt.add(halo);
  }
  g.add(gt);

  // floodlight masts around the pad
  const lights = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const px = Math.cos(a) * 9.4, pz = Math.sin(a) * 9.4;
    g.add(M_cyl(0.09, 0.13, 6.8, M.gunMetal, px, 3.4, pz, 8));
    g.add(M_box(0.6, 0.4, 0.5, M.gunMetal, px, 6.9, pz));
    const lamp = M_box(0.46, 0.28, 0.1, M.ledWhite, px * 0.975, 6.86, pz * 0.975, false); lamp.lookAt(0, 10, 0); g.add(lamp);
    const halo = M_sprite(M.glowTex, 0xcfe8ff, 3.0, 0.6); halo.position.set(px, 6.86, pz); g.add(halo);
    lights.push(halo);
  }
  for (const s of [-1, 1]) {
    const sp = new THREE.SpotLight(0xcfe6ff, 110, 38, 0.66, 0.6, 1.6);
    sp.position.set(s * 8.4, 6.8, 6.6); sp.target.position.set(0, 12, 0); g.add(sp); g.add(sp.target);
  }
  // steam vents
  for (let i = 0; i < 4; i++) {
    const st = M_sprite(M.glowTex, 0xd8e8ff, 3.4, 0.26, false); st.position.set(-3.4 + i * 1.8, 1.6 + i * 0.3, 3.4 + (i % 2) * 1.2); g.add(st);
    lights.push(st);
  }
  mergeStatic(g);
  g.position.set(-24, 0, 12);
  return { group: g, tipBeacon, tipGlow, gBeacon, gGlow, glowSprite, padLight, lights, vapor };
}

// ============================================================
// 6-wheel pressurized rover (ROVER 07) — rocker-bogie arms, treaded wheels, glass cockpit
// ============================================================
export function buildRover(M) {
  const g = new THREE.Group(); g.name = 'rover';

  // ---- chassis frame + belly pan ----
  g.add(M_box(1.9, 0.4, 3.9, M.darkMetal, 0, 0.98, 0));
  g.add(M_box(2.02, 0.1, 4.0, M.gunMetal, 0, 1.22, 0));
  g.add(M_box(0.16, 0.2, 3.6, M.hazard, 0, 0.82, 0));
  // skid plates / bumpers
  g.add(M_box(2.1, 0.14, 0.16, M.gunMetal, 0, 0.86, -2.1));
  g.add(M_box(2.1, 0.14, 0.16, M.gunMetal, 0, 0.86, 2.1));
  for (const sx of [-0.8, 0.8]) g.add(M_cyl(0.08, 0.08, 0.25, M.amberPaint, sx, 0.86, -2.24, 8).rotateX(Math.PI / 2));

  // ---- cabin with glass cockpit ----
  // lower body
  g.add(M_box(1.98, 0.86, 2.5, M.whiteTight, 0, 1.74, -0.15));
  // bevelled roof cap (stacked slabs to fake rounded edges)
  g.add(M_box(1.9, 0.16, 2.42, M.whiteHull, 0, 2.22, -0.15));
  g.add(M_box(1.74, 0.12, 2.26, M.whiteHull, 0, 2.33, -0.15));
  // blue accent stripe + rivet rails
  for (const sx of [-1, 1]) {
    g.add(M_box(0.05, 0.1, 2.3, M.blue, sx * 0.995, 1.5, -0.15));
    g.add(M_box(0.07, 0.62, 0.96, M.glassDark, sx * 1.0, 1.98, -0.78));
    g.add(M_box(0.07, 0.62, 0.82, M.glassDark, sx * 1.0, 1.98, 0.34));
    g.add(M_box(0.09, 0.04, 2.1, M.gunMetal, sx * 1.0, 2.13, -0.15));
    // door outline + handle
    g.add(M_box(0.03, 0.7, 0.05, M.midGrey, sx * 1.02, 1.68, 0.86));
    g.add(M_box(0.05, 0.06, 0.22, M.chrome, sx * 1.03, 1.8, 0.72));
  }
  // windshield frame + glass + interior dashboard glow
  g.add(M_box(1.86, 0.78, 0.1, M.gunMetal, 0, 1.92, -1.44));
  g.add(M_box(1.7, 0.62, 0.08, M.glassDark, 0, 1.93, -1.47));
  g.add(M_box(0.62, 0.3, 0.05, M.cyan, -0.42, 1.8, -1.3, false));
  g.add(M_box(0.5, 0.2, 0.05, M.amber, 0.44, 1.8, -1.3, false));
  g.add(M_box(1.7, 0.1, 0.14, M.whiteHull, 0, 2.27, -1.42));
  // roll cage tubes over the roof
  g.add(M_tube([[-0.92, 2.36, -1.25], [-0.9, 2.52, -0.3], [-0.86, 2.5, 0.8], [-0.8, 2.3, 1.25]], 0.035, M.gunMetal, 20, 6));
  g.add(M_tube([[0.92, 2.36, -1.25], [0.9, 2.52, -0.3], [0.86, 2.5, 0.8], [0.8, 2.3, 1.25]], 0.035, M.gunMetal, 20, 6));
  g.add(M_strut(V(-0.9, 2.52, -0.3), V(0.9, 2.52, -0.3), 0.035, M.gunMetal, 6));
  g.add(M_strut(V(-0.87, 2.5, 0.6), V(0.87, 2.5, 0.6), 0.035, M.gunMetal, 6));
  // roof solar panel + rack + antenna + comms dish
  g.add(M_box(1.72, 0.06, 1.8, M.gunMetal, 0, 2.41, -0.15));
  g.add(M_box(1.6, 0.045, 1.66, M.solar, 0, 2.45, -0.15));
  g.add(M_box(1.8, 0.05, 0.08, M.gunMetal, 0, 2.36, -1.05));
  g.add(M_box(1.8, 0.05, 0.08, M.gunMetal, 0, 2.36, 0.78));
  g.add(M_cyl(0.025, 0.032, 1.6, M.gunMetal, -0.72, 3.2, 1.0, 6));
  g.add(M_sphere(0.05, M.redGlow, -0.72, 4.02, 1.0, 8));
  const rdish = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, 0, 1.05), new THREE.MeshStandardMaterial({ color: 0xe0e0dc, metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide }));
  rdish.position.set(0.62, 3.05, 0.95); rdish.rotation.x = 0.6; rdish.rotation.z = -0.3; g.add(rdish);
  g.add(M_strut(V(0.62, 2.42, 0.95), V(0.62, 3.05, 0.95), 0.03, M.gunMetal, 6));
  // headlights (lens + housing + volumetric halo) & tail lights
  for (const sx of [-0.66, 0.66]) {
    g.add(M_box(0.42, 0.28, 0.14, M.gunMetal, sx, 1.24, -2.04));
    g.add(M_box(0.32, 0.18, 0.06, M.whiteGlow, sx, 1.24, -2.12, false));
    const hl = M_sprite(M.glowTex, 0xfff1d0, 1.5, 0.65); hl.position.set(sx, 1.24, -2.2); g.add(hl);
    g.add(M_box(0.32, 0.12, 0.07, M.ledRed, sx, 1.18, 2.04, false));
  }
  g.add(M_box(0.6, 0.1, 0.06, M.ledCyan, 0, 1.6, -2.06, false));
  // cargo rack at the rear + crates + robot arm
  g.add(M_box(1.8, 0.12, 1.15, M.gunMetal, 0, 1.28, 1.45));
  for (const sx of [-0.86, 0.86]) g.add(M_box(0.07, 0.36, 1.15, M.gunMetal, sx, 1.46, 1.45));
  g.add(M_box(0.62, 0.34, 0.5, M.lightGrey, 0.36, 1.52, 1.45));
  g.add(M_box(0.46, 0.28, 0.44, M.panelDark, -0.34, 1.48, 1.5));
  g.add(M_box(0.64, 0.05, 0.52, M.blue, 0.36, 1.71, 1.45));
  // folding robot arm (front-right)
  g.add(M_strut(V(0.82, 1.45, -1.55), V(1.12, 1.9, -1.8), 0.05, M.lightGrey, 8));
  g.add(M_sphere(0.08, M.gunMetal, 1.12, 1.9, -1.8, 8));
  g.add(M_strut(V(1.12, 1.9, -1.8), V(1.05, 1.5, -2.35), 0.042, M.lightGrey, 8));
  g.add(M_box(0.14, 0.08, 0.16, M.amberPaint, 1.05, 1.47, -2.4));

  // ---- 6 wheels with rocker-bogie suspension ----
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.46, 28); wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.49, 16); hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.5, 0.07, 0.5);
  const treadGeo = new THREE.BoxGeometry(0.5, 0.11, 0.2);
  for (const z of [-1.55, 0, 1.55]) for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, M.tire); tire.castShadow = true; w.add(tire);
    // raised tread lugs around the circumference
    for (let t = 0; t < 14; t++) {
      const a = (t / 14) * Math.PI * 2;
      const lug = new THREE.Mesh(treadGeo, M.tireTread);
      lug.position.set(0, Math.cos(a) * 0.61, Math.sin(a) * 0.61); lug.rotation.x = -a; w.add(lug);
    }
    const hub = new THREE.Mesh(hubGeo, M.midGrey); hub.castShadow = true; w.add(hub);
    for (let sp = 0; sp < 6; sp++) { const s = new THREE.Mesh(spokeGeo, M.gunMetal); s.rotation.x = (sp / 6) * Math.PI; s.position.x = sx * 0.25; w.add(s); }
    const cap = M_cyl(0.1, 0.1, 0.52, M.amberPaint, 0, 0, 0, 10); cap.rotation.z = Math.PI / 2; w.add(cap);
    w.position.set(sx * 1.36, 0.62, z);
    w.userData.keep = true;
    g.add(w); wheels.push(w);
    // rocker arm + bogie + shock absorber
    g.add(M_strut(V(sx * 0.98, 1.12, z * 0.72), V(sx * 1.26, 0.7, z), 0.07, M.gunMetal, 8));
    g.add(M_box(0.3, 0.16, 0.2, M.steelDark, sx * 0.98, 1.1, z * 0.72));
    g.add(M_strut(V(sx * 0.98, 1.38, z * 0.72), V(sx * 1.2, 0.82, z), 0.05, M.chrome, 8));
    g.add(M_strut(V(sx * 0.98, 1.38, z * 0.72), V(sx * 0.98, 1.5, z * 0.72), 0.07, M.matteBlack, 8));
    g.add(M_sphere(0.11, M.gunMetal, sx * 1.26, 0.7, z, 10));
    // mudguard / fender above the wheel (upper half-arch)
    const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 20, 1, true, 0, Math.PI), M.whiteTight);
    fender.rotation.z = Math.PI / 2;
    fender.position.set(sx * 1.36, 0.64, z); fender.castShadow = false; g.add(fender);
  }
  // connecting longitudinal bogie beams
  for (const sx of [-1, 1]) {
    g.add(M_strut(V(sx * 1.02, 0.78, -1.55), V(sx * 1.02, 0.78, 1.55), 0.055, M.gunMetal, 8));
    g.add(M_box(0.14, 0.26, 0.3, M.steelDark, sx * 1.0, 1.0, -1.2));
    g.add(M_box(0.14, 0.26, 0.3, M.steelDark, sx * 1.0, 1.0, 1.2));
  }
  // headlight spot
  const spot = new THREE.SpotLight(0xfff1d6, 60, 32, 0.56, 0.7, 1.5);
  spot.position.set(0, 1.35, -2.1); spot.target.position.set(0, 0.2, -14);
  g.add(spot); g.add(spot.target);
  const dustAnchor = new THREE.Object3D(); dustAnchor.position.set(0, 0.25, 2.2); g.add(dustAnchor);
  mergeStatic(g);
  return { group: g, wheels, spot, dustAnchor };
}

// ============================================================
// Solar array tracker, comms relay, orbital satellite, drone, samples & beacons
// ============================================================
export function buildSolarArray(M) {
  const g = new THREE.Group(); g.name = 'solar';
  const offs = [[0, 0, 0], [5.4, 0.2, 0.5], [-5.4, 0.15, 0.4]];
  for (const [ox, oz, rot] of offs) {
    const a = new THREE.Group(); a.position.set(ox, 0, oz); a.rotation.y = rot;
    a.add(M_box(1.0, 0.22, 1.0, M.concrete, 0, 0.11, 0));
    for (const [fx, fz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) {
      a.add(M_cyl(0.035, 0.035, 0.14, M.gunMetal, fx, 0.28, fz, 6));
      a.add(M_box(0.16, 0.04, 0.16, M.gunMetal, fx, 0.22, fz));
    }
    a.add(M_cyl(0.12, 0.15, 2.4, M.gunMetal, 0, 1.42, 0, 12));
    a.add(M_torus(0.16, 0.04, M.steelDark, 0, 2.55, 0, 14));
    const p = new THREE.Group(); p.position.set(0, 2.72, 0); p.rotation.x = 0.62;
    p.add(M_box(4.4, 0.09, 2.5, M.gunMetal, 0, 0, 0));
    p.add(M_box(4.26, 0.04, 2.36, M.solar, 0, 0.065, 0));
    p.add(M_box(0.07, 0.12, 2.5, M.lightGrey, 0, 0.06, 0));
    p.add(M_box(4.4, 0.1, 0.08, M.lightGrey, 0, 0.04, 1.25));
    p.add(M_box(4.4, 0.1, 0.08, M.lightGrey, 0, 0.04, -1.25));
    p.add(M_box(1.4, 0.12, 0.6, M.panelDark, 0, -0.1, 0));
    p.add(M_box(0.14, 0.07, 0.14, M.ledCyan, 0.4, 0.1, -0.9, false));
    a.add(p);
    g.add(a);
  }
  mergeStatic(g);
  g.position.set(-8.5, 0, 7.5);
  return { group: g };
}

export function buildCommsRelay(M) {
  const g = new THREE.Group(); g.name = 'comms';
  g.add(M_box(2.0, 0.2, 2.0, M.concrete, 0, 0.1, 0));
  g.add(M_box(1.5, 1.1, 1.4, M.panelDark, 0, 0.75, 0));
  g.add(M_box(1.56, 0.12, 1.46, M.gunMetal, 0, 1.32, 0));
  g.add(M_box(1.2, 0.8, 0.6, M.whiteClean, 0, 1.75, 0));
  const scr = M_plane(0.62, 0.36, M.screenCyan); scr.position.set(0, 1.78, 0.305); g.add(scr);
  g.add(M_box(0.3, 0.1, 0.05, M.amber, -0.36, 1.5, 0.72, false));
  g.add(M_box(0.3, 0.1, 0.05, M.cyan, 0.0, 1.5, 0.72, false));
  // stabiliser legs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(M_strut(V(sx * 0.7, 0.9, sz * 0.65), V(sx * 1.05, 0.08, sz * 1.0), 0.05, M.gunMetal, 6));
  g.add(M_cyl(0.14, 0.22, 6.6, M.whiteTight, 0, 5.2, 0, 14));
  g.add(M_torus(0.2, 0.05, M.gunMetal, 0, 3.4, 0, 14));
  g.add(M_torus(0.16, 0.05, M.gunMetal, 0, 6.4, 0, 14));
  // dish (lathe parabola) + feed horn struts
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
  const dish = M_lathe([[0.05, 0.0], [0.6, 0.07], [1.1, 0.26], [1.5, 0.55], [1.75, 0.86]], dishMat, 28); dish.rotation.x = 1.0; dish.rotation.z = -0.25; dish.position.set(0.25, 8.55, 0.35); g.add(dish);
  const focus = V(0.72, 9.55, 1.65);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3;
    g.add(M_strut(V(0.25 + Math.cos(a) * 0.9, 8.7 + 0.35, 0.35 + Math.sin(a) * 0.9), focus, 0.028, M.gunMetal, 5));
  }
  g.add(M_sphere(0.15, M.gunMetal, focus.x, focus.y, focus.z, 10));
  g.add(M_cyl(0.025, 0.035, 1.4, M.gunMetal, 0, 9.7, 0, 6));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.redGlow); beacon.position.set(0, 10.46, 0); g.add(beacon);
  const bGlow = M_sprite(M.glowTex, 0xff4a30, 1.7, 0.8); bGlow.position.set(0, 10.46, 0); g.add(bGlow);
  g.add(M_cyl(0.022, 0.022, 1.8, M.gunMetal, 0.5, 8.8, -0.35, 6));
  g.add(M_cyl(0.02, 0.02, 1.4, M.gunMetal, -0.45, 8.4, -0.3, 6));
  // small solar panel on the relay
  const sp = new THREE.Group(); sp.position.set(-1.1, 2.6, 0); sp.rotation.z = 0.5;
  sp.add(M_box(1.3, 0.05, 1.0, M.solar, 0, 0, 0)); sp.add(M_box(1.36, 0.07, 0.06, M.gunMetal, 0, 0, 0.5));
  g.add(sp);
  mergeStatic(g, { keep: [beacon] });
  g.position.set(12.5, 0, -4.0);
  return { group: g, beacon, bGlow };
}

export function buildOrbitalRelay(M) {
  const g = new THREE.Group(); g.name = 'orbitalRelay';
  // pressurised module + gold foil service bus
  { const a = M_cyl(0.95, 0.95, 3.8, M.whiteTight, 0, 0, 0, 22); a.rotation.z = Math.PI / 2; g.add(a); }
  { const a = M_cyl(0.78, 0.9, 1.4, M.goldFoil, -2.6, 0, 0, 22); a.rotation.z = Math.PI / 2; g.add(a); }
  { const a = M_cyl(0.5, 0.95, 0.9, M.whiteTight, 2.6, 0, 0, 22); a.rotation.z = -Math.PI / 2; g.add(a); }
  for (const x of [-1.3, -0.45, 0.45, 1.3]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.06, 8, 22), M.gunMetal); ring.rotation.y = Math.PI / 2; ring.position.x = x; g.add(ring); }
  // solar wings ×2 (folded multi-panel)
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.add(M_strut(V(0, 0, 0), V(0, 0, 6.8), 0.07, M.gunMetal, 6));
    for (const zz of [1.9, 5.0]) {
      wing.add(M_box(3.3, 0.05, 2.9, M.solar, 0, 0, zz));
      wing.add(M_box(3.5, 0.09, 0.08, M.lightGrey, 0, 0, zz + 1.5));
      wing.add(M_box(3.5, 0.09, 0.08, M.lightGrey, 0, 0, zz - 1.5));
    }
    wing.rotation.x = s * Math.PI / 2; wing.position.set(0.1, s * 1.05, 0.3);
    g.add(wing);
  }
  // dish + antennas + thrusters
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 10, 0, Math.PI * 2, 0, 0.95), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }));
  d.position.set(0.3, 1.4, 0.3); d.rotation.x = 0.5; g.add(d);
  g.add(M_cyl(0.03, 0.03, 1.4, M.gunMetal, -1.0, 1.35, -0.4, 5));
  g.add(M_cyl(0.03, 0.03, 1.2, M.gunMetal, 0.9, 1.6, -0.6, 5));
  for (const [x, y] of [[-2.5, 0.6], [2.5, 0.6], [0, -0.9]]) g.add(M_cyl(0.12, 0.2, 0.35, M.gunMetal, x, y, 0, 10));
  mergeStatic(g);
  g.position.set(135, 98, -205); g.scale.setScalar(2.4);
  return g;
}

export function buildDrone(M) {
  const g = new THREE.Group(); g.name = 'drone';
  // smooth delta wing (shape → extrude, bevel)
  const s = new THREE.Shape();
  s.moveTo(0, 2.5); s.quadraticCurveTo(0.35, 1.5, 0.7, 0.75); s.lineTo(3.0, -1.05); s.lineTo(2.7, -1.45);
  s.lineTo(0.95, -1.1); s.lineTo(0.5, -1.7); s.lineTo(0, -1.45); s.lineTo(-0.5, -1.7); s.lineTo(-0.95, -1.1);
  s.lineTo(-2.7, -1.45); s.lineTo(-3.0, -1.05); s.lineTo(-0.7, 0.75); s.quadraticCurveTo(-0.35, 1.5, 0, 2.5);
  const wg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8 });
  wg.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x454c56, roughness: 0.36, metalness: 0.78 });
  const wing = new THREE.Mesh(wg, wingMat); wing.castShadow = true; g.add(wing);
  // fuselage + dorsal ridge
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 2.4, 6, 14), wingMat);
  body.rotation.x = Math.PI / 2; body.scale.set(1.0, 1.0, 0.62); body.position.set(0, 0.24, 0.15); body.castShadow = true; g.add(body);
  // canopy bubble
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), M.glassDark);
  canopy.scale.set(0.82, 0.62, 1.85); canopy.position.set(0, 0.48, -0.78); g.add(canopy);
  // air intake scoops + dorsal fin
  for (const sx of [-0.42, 0.42]) g.add(M_box(0.24, 0.18, 0.6, M.matteBlack, sx, 0.34, 0.75));
  const vfin = new THREE.Shape(); vfin.moveTo(0, 0); vfin.lineTo(0.9, 0); vfin.lineTo(0.15, 0.8); vfin.closePath();
  const vfGeo = new THREE.ExtrudeGeometry(vfin, { depth: 0.05, bevelEnabled: false }); vfGeo.translate(0, 0, -0.025);
  for (const sx of [-0.02, 0.02]) { const fin = new THREE.Mesh(vfGeo, wingMat); fin.position.set(sx, 0.36, 1.05); fin.rotation.y = Math.PI / 2; fin.castShadow = true; g.add(fin); }
  // twin thrusters with glow cores
  const nozzles = [];
  for (const sx of [-0.46, 0.46]) {
    const nz = M_cyl(0.24, 0.34, 0.78, M.gunMetal, sx, 0.22, 1.55, 18); nz.rotation.x = Math.PI / 2; g.add(nz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 18), M.matteBlack); ring.position.set(sx, 0.22, 1.95); g.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.23, 18), new THREE.MeshBasicMaterial({ color: 0x9fe4ff })); core.position.set(sx, 0.22, 1.96); g.add(core);
    const halo = M_sprite(M.glowTex, 0x6fd0ff, 2.1, 0.9); halo.position.set(sx, 0.22, 2.15); g.add(halo);
    nozzles.push(halo);
  }
  // wingtip running lights + sensor pod
  for (const sx of [-2.92, 2.92]) g.add(M_box(0.14, 0.07, 0.56, sx < 0 ? M.ledRed : M.ledCyan, sx, 0.09, -1.0, false));
  const pod = M_sphere(0.24, M.panelDark, 0, -0.08, -1.5, 12); pod.scale.set(1, 0.8, 1.3); g.add(pod);
  const eye = M_sphere(0.11, M.cyan, 0, -0.16, -1.78, 10); g.add(eye);
  mergeStatic(g);
  g.scale.setScalar(0.95);
  return { group: g, nozzles };
}

export function buildSample(M, index) {
  const g = new THREE.Group(); g.name = 'sample-' + index;
  g.add(M_cyl(0.32, 0.4, 0.1, M.gunMetal, 0, 0.05, 0, 18));
  g.add(M_cyl(0.22, 0.22, 0.58, M.whiteClean, 0, 0.42, 0, 18));
  g.add(M_cyl(0.235, 0.235, 0.08, M.ledCyan, 0, 0.6, 0, 18, true));
  g.add(M_cyl(0.235, 0.235, 0.08, M.ledCyan, 0, 0.28, 0, 18, true));
  g.add(M_cyl(0.1, 0.16, 0.08, M.gunMetal, 0, 0.73, 0, 14));
  g.add(M_sphere(0.13, M.cyan, 0, 0.82, 0, 12));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.028, 6, 32), M.ledCyan); ring.rotation.x = Math.PI / 2; ring.position.y = 1.4; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 28), M.ledCyan); ring2.rotation.x = Math.PI / 2; ring2.position.y = 1.4; g.add(ring2);
  const beam = M_sprite(M.glowTex, 0x66dcff, 1.6, 0.5); beam.position.y = 1.15; g.add(beam);
  mergeStatic(g, { keep: [ring, ring2] });
  return { group: g, ring, ring2, beam };
}

export function buildCommsBeacon(M) {
  const g = new THREE.Group(); g.name = 'commsBeacon';
  g.add(M_box(1.1, 0.26, 0.86, M.gunMetal, 0, 0.13, 0));
  g.add(M_box(0.9, 1.0, 0.6, M.panelDark, 0, 0.75, 0));
  g.add(M_box(0.96, 0.08, 0.66, M.hazard, 0, 1.27, 0));
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xff8a2a, emissiveIntensity: 1.8, roughness: 0.4 });
  const screen = M_box(0.66, 0.38, 0.05, screenMat, 0, 1.02, 0.32, false); screen.rotation.x = -0.55; g.add(screen);
  const frame = M_box(0.72, 0.44, 0.06, M.gunMetal, 0, 1.0, 0.29); frame.rotation.x = -0.55; g.add(frame);
  for (let i = 0; i < 3; i++) g.add(M_box(0.07, 0.03, 0.04, M.ledCyan, -0.2 + i * 0.14, 0.78, 0.36, false));
  g.add(M_cyl(0.035, 0.05, 2.2, M.lightGrey, 0.42, 2.05, -0.2, 8));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 8, 0, Math.PI * 2, 0, 1.1), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide }));
  dish.position.set(0.42, 3.05, -0.2); dish.rotation.x = 0.8; g.add(dish);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xff8a2a, emissiveIntensity: 2.4 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lampMat); lamp.position.set(-0.32, 1.45, 0.1); g.add(lamp);
  const halo = M_sprite(M.glowTex, 0xff9a3a, 1.7, 0.8); halo.position.set(-0.32, 1.45, 0.15); g.add(halo);
  mergeStatic(g);
  g.position.set(11.6, 0, 2.6);
  return { group: g, screenMat, lampMat, halo, active: false };
}

export function buildLandingBeacon(M) {
  const g = new THREE.Group();
  g.add(M_cyl(0.16, 0.2, 0.12, M.concrete, 0, 0.06, 0, 12));
  g.add(M_cyl(0.06, 0.1, 1.5, M.gunMetal, 0, 0.85, 0, 8));
  g.add(M_torus(0.16, 0.03, M.amberPaint, 0, 1.6, 0, 12));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xffb347, emissiveIntensity: 2.4 });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lampMat).translateY(1.66));
  const halo = M_sprite(M.glowTex, 0xffb347, 2.2, 0.8); halo.position.y = 1.66; g.add(halo);
  mergeStatic(g);
  g.position.set(14.4, 0, 6.4);
  return g;
}

export { M_sprite };
