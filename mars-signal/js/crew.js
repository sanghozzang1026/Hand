// v3.1 astronaut crew models — three fully rebuilt PBR suits:
//   · EVA ARMORED   (IMG_0030) — weathered white ceramic armour over ribbed charcoal pressure fabric
//   · HAB UNDERSUIT (IMG_0029) — glossy white stretch fabric, black yoke/harness, lacing cords, control box
//   · APOLLO CLASSIC(IMG_0027) — bulky Beta-cloth accordion folds, 6 valve ports, patches, gold mirror visor
// v3.1: the code-sculpted 3D face is gone — EVA now wears a dark-gold iridescent smoke visor with an inner
// cyan HUD arc + telemetry ring and a crew-coloured helmet LED. All joint seams carry inner overlap cores.
import * as THREE from '../vendor/three.module.min.js';
import { mergeJoint } from './merge.js?v=3.1';
import { armorTextures, ribbedTextures, stretchTextures, betaTextures, patchTexture, irisTexture } from './suit_tex.js?v=3.1';
import { ellipsoid, box, cyl, capsule, torus, lathe, accordionProfile, sweepTube, strut } from './shape.js?v=3.1';
import { makeEnvTexture } from './textures.js?v=3.1';

const HALF_PI = Math.PI / 2;
// v3.1 helmet side point-LED colours per crew: Elena cyan · Clara emerald · Leo amber · Adrian coral
const HELMET_LED = [0x45e4ff, 0x46e6a0, 0xffb347, 0xff7d6b];

// ---------------- cloth profile helper (wavy lathe profile → real cloth folds) ----------------
function clothProfile(keys, folds, amp, seed = 1, N = 30) {
  const out = [], n = keys.length;
  for (let i = 0; i <= N; i++) {
    const t = i / N, f = t * (n - 1), k = Math.min(n - 2, Math.floor(f)), fr = f - k;
    const r = keys[k][0] + (keys[k + 1][0] - keys[k][0]) * fr, y = keys[k][1] + (keys[k + 1][1] - keys[k][1]) * fr;
    const w = Math.sin(t * Math.PI * 2 * folds + seed) * 0.62 + Math.sin(t * Math.PI * 2 * folds * 2.1 + seed * 2.3) * 0.38;
    out.push([r * (1 + amp * w), y]);
  }
  return out;
}

export function createCrewMaterials(M, accent, _alphaMask, crewId = 1) {
  const armor = armorTextures(), rib = ribbedTextures(), str = stretchTextures(), beta = betaTextures();
  const env = (M.chrome && M.chrome.envMap) || null;
  const std = (o, useEnv = false) => { const m = new THREE.MeshStandardMaterial(o); if (useEnv && env) m.envMap = env; return m; };
  const phys = (o, useEnv = true) => { const m = new THREE.MeshPhysicalMaterial(o); if (useEnv && env) m.envMap = env; return m; };
  const ledHex = HELMET_LED[Math.max(0, Math.min(3, (crewId | 0) - 1))];
  const fresnel = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x9fd8ff) }, uPow: { value: 2.6 }, uStr: { value: 0.55 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uPow; uniform float uStr; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPow); gl_FragColor = vec4(uColor * (f * uStr), f * uStr); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide
  });
  return {
    // v2 shared base materials
    white: M.armorWhite, shell: M.whiteTight, metal: M.gunMetal, metalLight: M.lightGrey, dark: M.matteBlack,
    gunMetal: M.gunMetal, steelDark: M.steelDark,
    // v3 PBR suit materials
    armor: std({ map: armor.map, normalMap: armor.normalMap, roughnessMap: armor.roughnessMap, roughness: 1.0, metalness: 0.12, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.55, emissive: 0xffffff, emissiveMap: armor.map, emissiveIntensity: 0.10 }),
    rib: std({ map: rib.map, normalMap: rib.normalMap, roughnessMap: rib.roughnessMap, roughness: 1.0, metalness: 0.06, normalScale: new THREE.Vector2(1.15, 1.15), envMapIntensity: 0.35, emissive: 0xffffff, emissiveMap: rib.map, emissiveIntensity: 0.3 }),
    stretch: std({ map: str.map, normalMap: str.normalMap, roughnessMap: str.roughnessMap, roughness: 1.0, metalness: 0.03, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.85, emissive: 0xffffff, emissiveMap: str.map, emissiveIntensity: 0.08 }),
    beta: std({ map: beta.map, normalMap: beta.normalMap, roughnessMap: beta.roughnessMap, roughness: 1.0, metalness: 0.0, normalScale: new THREE.Vector2(1.25, 1.25), envMapIntensity: 0.25, emissive: 0xffffff, emissiveMap: beta.map, emissiveIntensity: 0.10 }),
    blackFabric: std({ map: rib.map, color: 0x44474f, roughness: 0.7, metalness: 0.05, normalMap: rib.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.45 }),
    blackStrap: new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.66, metalness: 0.08 }),
    blackGloss: std({ color: 0x07090d, roughness: 0.12, metalness: 0.12, envMapIntensity: 0.45 }, true),
    // v3.1 reflective visors — dark-gold iridescent smoke (EVA) · obsidian gloss (HAB) · real gold mirror (APOLLO)
    visorSmoke: phys({ color: 0x6a563c, metalness: 0.92, roughness: 0.10, clearcoat: 1.0, clearcoatRoughness: 0.035, envMapIntensity: 2.6, iridescence: 0.9, iridescenceIOR: 1.85, iridescenceThicknessRange: [180, 560] }),
    visorBlack: phys({ color: 0x232a36, metalness: 0.91, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.4, iridescence: 0.35, iridescenceIOR: 1.6, iridescenceThicknessRange: [140, 420] }),
    visorGold: phys({ color: 0xffc15a, metalness: 0.94, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.6, iridescence: 0.4, iridescenceIOR: 1.7, iridescenceThicknessRange: [160, 480] }),
    innerDark: std({ color: 0x05070a, roughness: 0.88, metalness: 0.12 }),
    jointCore: std({ color: 0x14161b, roughness: 0.74, metalness: 0.16 }),
    helmetLed: new THREE.MeshStandardMaterial({ color: 0x050505, emissive: new THREE.Color(ledHex), emissiveIntensity: 3.4, roughness: 0.3 }),
    helmetLedRing: new THREE.MeshBasicMaterial({ color: ledHex, transparent: true, opacity: 0.85 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: 0.74, metalness: 0.05 }),
    gloveGrey: new THREE.MeshStandardMaterial({ color: 0x7c8188, roughness: 0.8, metalness: 0.04 }),
    gloveBlue: new THREE.MeshStandardMaterial({ color: 0x8ccfe6, roughness: 0.55, metalness: 0.05 }),
    lace: new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.72, metalness: 0.05 }),
    whitePlas: std({ color: 0xf0f0ec, roughness: 0.36, metalness: 0.18, envMapIntensity: 0.7 }),
    soleGrey: new THREE.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.86, metalness: 0.05 }),
    redValve: std({ color: 0xb22a1e, roughness: 0.34, metalness: 0.8, envMapIntensity: 1.0 }, true),
    blueValve: std({ color: 0x1c4f9e, roughness: 0.34, metalness: 0.8, envMapIntensity: 1.0 }, true),
    gold: std({ color: 0xffc257, roughness: 0.08, metalness: 0.96, envMapIntensity: 2.0 }, true),
    glass: std({ color: 0xbfe2ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3 }, true),
    fresnel,
    // crew accent
    accent: new THREE.MeshStandardMaterial({ color: 0x050505, emissive: new THREE.Color(accent), emissiveIntensity: 2.0, roughness: 0.4 }),
    accentPaint: new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.5, metalness: 0.2 }),
    hudBlue: new THREE.MeshBasicMaterial({ color: 0x74dcff, transparent: true, opacity: 0.9 }),
    hudAmber: new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.9 }),
    // v3.1 in-visor HUD glow (additive, faint — reads as reflected light on the smoke visor)
    hudArcCyan: new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending }),
    hudArcAmber: new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0xfff2d8, emissiveIntensity: 2.6 }),
    patch: (tex) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.62, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -2 }),
    iris: irisTexture
  };
}

// ---------------- small helpers for lacing cords, fingers, patches ----------------
function lacePanel(grp, CM, side, xOut, yTop, yBot, n, zs = 0.026) {
  const dy = (yTop - yBot) / n;
  for (let i = 0; i < n; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const a = [side * xOut, yTop - i * dy, -s * zs], b = [side * xOut, yTop - (i + 1) * dy, s * zs];
    grp.add(strut(a, b, 0.0038, 0.0038, CM.lace, 6));
    grp.add(ellipsoid(0.0056, CM.lace, a[0], a[1], a[2] + s * 0.001, 1, 1, 1, 6, 5));
  }
  grp.add(strut([side * (xOut + 0.0012), yTop, 0], [side * (xOut + 0.0012), yBot, 0], 0.0026, 0.0026, CM.lace, 5));
}
function gloveHand(wrist, CM, mat, tipMat, scale = 1, splay = 0.014) {
  wrist.add(ellipsoid(0.046 * scale, mat, 0, -0.048 * scale, 0.006, 0.95, 1.15, 0.85, 12, 10));
  wrist.add(box(0.072 * scale, 0.052 * scale, 0.052 * scale, mat, 0, -0.086 * scale, 0.02 * scale));
  for (let i = 0; i < 4; i++) {
    const fx = (-1.5 + i) * splay * scale;
    const f = capsule(0.0115 * scale, 0.03 * scale, mat, fx, -0.128 * scale, 0.026 * scale, 8);
    f.rotation.x = -0.22; wrist.add(f);
    if (tipMat) wrist.add(capsule(0.0105 * scale, 0.014 * scale, tipMat, fx, -0.158 * scale, 0.034 * scale, 8));
  }
  const th = capsule(0.0125 * scale, 0.024 * scale, mat, -0.042 * scale, -0.086 * scale, 0.036 * scale, 8);
  th.rotation.z = 0.8; wrist.add(th);
  if (tipMat) wrist.add(capsule(0.011 * scale, 0.01 * scale, tipMat, -0.058 * scale, -0.104 * scale, 0.042 * scale, 8));
}
function patchPlane(CM, kind, text, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), CM.patch(patchTexture(kind, text)));
  m.castShadow = false; m.receiveShadow = false; return m;
}
function faceCircle(R, mat) { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 20), mat); m.castShadow = false; return m; }

// ============================================================
// SUIT DECORATORS — attach geometry to the shared 16-joint skeleton
// ============================================================
function decorateEva(CM, R) {
  const A = CM.armor, RB = CM.rib, D = CM.dark, GM = CM.metal, L = CM.metalLight;
  // ---- pelvis ----
  R.pelvis.add(lathe([[0.118, -0.09], [0.150, -0.03], [0.156, 0.03], [0.142, 0.075]], A, 26, 1.05, 0.82));
  R.pelvis.add(box(0.078, 0.105, 0.05, A, 0, -0.048, 0.098)).children.at(-1).rotation.x = -0.14;
  for (const s of [-1, 1]) {
    R.pelvis.add(box(0.055, 0.105, 0.125, A, s * 0.146, -0.02, 0)).children.at(-1).rotation.z = s * 0.12;
    R.pelvis.add(box(0.045, 0.07, 0.055, D, s * 0.105, 0.01, 0.10));
  }
  R.pelvis.add(cyl(0.16, 0.16, 0.05, D, 0, 0.045, 0, 26, true)).children.at(-1).scale.set(1.05, 1, 0.82);
  R.pelvis.add(box(0.05, 0.045, 0.02, L, 0, 0.045, 0.132));
  // ---- spine (ribbed waist + abdominal segments) — v3.1: bellows extended 0.065 into the chest ----
  R.spine.add(lathe(accordionProfile(0.148, -0.085, 0.215, 6, 0.015), RB, 26, 1.02, 0.80));
  R.spine.add(box(0.125, 0.036, 0.028, A, 0, 0.055, 0.118));
  R.spine.add(box(0.105, 0.032, 0.026, A, 0, 0.008, 0.113));
  // ---- chest ----
  R.chest.add(lathe([[0.150, -0.07], [0.158, -0.03], [0.172, 0.01], [0.194, 0.09], [0.202, 0.16], [0.190, 0.235], [0.155, 0.305], [0.118, 0.345]], A, 30, 1.08, 0.80));
  for (const s of [-1, 1]) {
    const pec = box(0.088, 0.092, 0.03, A, s * 0.058, 0.205, 0.146); pec.rotation.set(0.12, -s * 0.14, 0); R.chest.add(pec);
    const ribP = box(0.034, 0.15, 0.10, A, s * 0.186, 0.12, 0.0); ribP.rotation.y = s * 0.1; R.chest.add(ribP);
    const yoke = box(0.085, 0.034, 0.125, A, s * 0.128, 0.305, 0); yoke.rotation.z = -s * 0.2; R.chest.add(yoke);
    const strap = box(0.04, 0.17, 0.022, D, s * 0.132, 0.215, 0.122); strap.rotation.set(-0.1, 0, -s * 0.1); R.chest.add(strap);
  }
  R.chest.add(box(0.038, 0.15, 0.036, GM, 0, 0.17, 0.158));
  R.chest.add(box(0.016, 0.045, 0.012, CM.accent, 0, 0.185, 0.178));
  R.chest.add(box(0.10, 0.062, 0.042, GM, 0.068, 0.245, 0.158));
  R.chest.add(box(0.055, 0.03, 0.01, CM.hudBlue, 0.068, 0.25, 0.182));
  R.chest.add(box(0.016, 0.016, 0.01, CM.accent, 0.03, 0.228, 0.181));
  // collar + neck bearing ring
  R.chest.add(cyl(0.125, 0.134, 0.055, GM, 0, 0.352, 0, 26));
  R.chest.add(torus(0.128, 0.018, D, 0, 0.384, 0, HALF_PI, 26));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; R.chest.add(box(0.014, 0.016, 0.014, L, Math.sin(a) * 0.128, 0.36, Math.cos(a) * 0.128)); }
  // PLSS backpack
  R.chest.add(capsule(0.15, 0.19, A, 0, 0.17, -0.205, 16)).children.at(-1).scale.set(1.14, 1.0, 0.72);
  R.chest.add(box(0.26, 0.10, 0.085, GM, 0, 0.325, -0.195));
  for (const s of [-1, 1]) {
    const tk = capsule(0.05, 0.2, L, s * 0.165, 0.15, -0.15, 12); tk.rotation.z = 0; R.chest.add(tk);
    R.chest.add(torus(0.052, 0.012, GM, s * 0.165, 0.055, -0.15, HALF_PI, 14));
    R.chest.add(torus(0.052, 0.012, GM, s * 0.165, 0.245, -0.15, HALF_PI, 14));
    R.chest.add(sweepTube([[s * 0.17, 0.15, -0.16], [s * 0.228, 0.2, -0.02], [s * 0.205, 0.155, 0.105], [s * 0.128, 0.125, 0.152]], 0.019, D, 16, 7));
  }
  R.chest.add(cyl(0.01, 0.014, 0.22, GM, 0.165, 0.42, -0.24, 8));
  R.chest.add(ellipsoid(0.018, CM.accent, 0.165, 0.54, -0.24, 1, 1, 1, 8, 6));
  R.chest.add(box(0.12, 0.035, 0.03, D, -0.05, 0.25, -0.272));
  // ---- arms ----
  for (const [side, arm] of [[1, R.armL], [-1, R.armR]]) {
    const sh = arm.shoulder;
    const pd = lathe([[0.116, -0.035], [0.108, 0.02], [0.086, 0.075], [0.05, 0.115]], A, 22); pd.position.set(side * 0.028, 0.012, 0); pd.rotation.z = -side * 0.22; sh.add(pd);
    sh.add(torus(0.11, 0.011, CM.accentPaint, side * 0.03, 0.002, 0, HALF_PI, 20)).children.at(-1).rotation.z = -side * 0.22;
    sh.add(ellipsoid(0.068, RB, 0, 0, 0, 1, 1, 1, 12, 10));
    sh.add(capsule(0.058, 0.17, A, 0, -0.155, 0, 12));
    sh.add(box(0.03, 0.13, 0.082, A, side * 0.058, -0.13, 0));
    sh.add(box(0.034, 0.02, 0.086, CM.accentPaint, side * 0.058, -0.075, 0));
    // elbow
    const el = arm.elbow;
    el.add(lathe(accordionProfile(0.056, -0.065, 0.065, 4, 0.013), RB, 20));
    el.add(lathe([[0.05, -0.215], [0.062, -0.17], [0.07, -0.09], [0.062, -0.03], [0.060, 0.045]], A, 20));
    el.add(box(0.03, 0.15, 0.062, A, side * 0.045, -0.11, 0));
    el.add(box(0.02, 0.042, 0.052, CM.accent, side * 0.058, -0.12, 0));
    el.add(torus(0.05, 0.012, GM, 0, -0.225, 0, HALF_PI, 16));
    gloveHand(arm.wrist, CM, CM.glove, null, 1.0, 0.0135);
    arm.wrist.add(box(0.05, 0.02, 0.012, CM.accent, 0, -0.05, 0.062));
  }
  // ---- legs ----
  for (const [side, leg] of [[1, R.legL], [-1, R.legR]]) {
    const hip = leg.hip;
    hip.add(ellipsoid(0.082, RB, 0, 0, 0, 1, 1, 1, 12, 10));
    hip.add(lathe([[0.068, -0.425], [0.072, -0.375], [0.074, -0.33], [0.088, -0.22], [0.094, -0.10], [0.082, -0.02]], A, 22, 0.96, 0.98));
    const tp = box(0.104, 0.20, 0.028, A, 0, -0.19, 0.068); tp.rotation.x = 0.03; hip.add(tp);
    hip.add(box(0.03, 0.09, 0.07, D, side * 0.09, -0.14, 0)); hip.add(box(0.034, 0.018, 0.074, CM.accentPaint, side * 0.09, -0.095, 0));
    hip.add(cyl(0.089, 0.089, 0.022, D, 0, -0.265, 0, 20, true)).children.at(-1).scale.set(0.98, 1, 1);
    // knee
    const kn = leg.knee;
    kn.add(lathe(accordionProfile(0.066, -0.065, 0.065, 4, 0.013), RB, 20));
    kn.add(ellipsoid(0.068, A, 0, 0.0, 0.042, 0.95, 1.15, 0.72, 14, 12));
    kn.add(box(0.088, 0.05, 0.03, GM, 0, 0.0, 0.09));
    // shin + boot — v3.1: shin ends inside a cuff skirt that wraps the ankle bellows (no jagged seam)
    kn.add(lathe([[0.054, -0.405], [0.058, -0.36], [0.066, -0.22], [0.074, -0.10], [0.068, -0.02]], A, 22));
    kn.add(lathe([[0.064, -0.435], [0.072, -0.40], [0.071, -0.355], [0.059, -0.325]], A, 22));   // bottom→top (outward normals)
    kn.add(box(0.072, 0.24, 0.032, A, 0, -0.2, 0.05));
    const an = leg.ankle;
    an.add(lathe(accordionProfile(0.054, -0.055, 0.045, 3, 0.010), RB, 16));
    an.add(cyl(0.056, 0.064, 0.16, RB, 0, -0.01, 0, 16));
    an.add(box(0.115, 0.10, 0.19, A, 0, -0.085, 0.045));
    an.add(ellipsoid(0.062, A, 0, -0.095, 0.155, 0.95, 0.72, 1.05, 14, 10));
    an.add(box(0.10, 0.075, 0.07, A, 0, -0.095, -0.04));
    an.add(box(0.128, 0.042, 0.285, D, 0, -0.152, 0.05));
    an.add(box(0.118, 0.022, 0.06, CM.accentPaint, 0, -0.052, 0.10));
    an.add(box(0.02, 0.03, 0.012, L, side * 0.06, -0.055, 0.10));
  }
}

function decorateHab(CM, R) {
  const S = CM.stretch, BK = CM.blackFabric, BS = CM.blackStrap, WP = CM.whitePlas, GL = CM.blackGloss;
  // ---- pelvis ----
  R.pelvis.add(lathe([[0.105, -0.09], [0.140, -0.03], [0.146, 0.03], [0.134, 0.075]], S, 26, 1.05, 0.82));
  R.pelvis.add(cyl(0.150, 0.150, 0.058, BS, 0, 0.048, 0, 26, true)).children.at(-1).scale.set(1.05, 1, 0.82);
  for (const s of [-1, 1]) {
    R.pelvis.add(box(0.05, 0.07, 0.03, BK, s * 0.085, 0.048, 0.112));
    const hs = box(0.032, 0.13, 0.02, BS, s * 0.05, -0.03, 0.098); hs.rotation.z = s * 0.35; R.pelvis.add(hs);
    R.pelvis.add(box(0.048, 0.05, 0.022, CM.metal, s * 0.075, 0.048, 0.128));
  }
  R.pelvis.add(box(0.06, 0.04, 0.024, CM.metal, 0, 0.048, 0.132));
  // ---- spine — v3.1: extends 0.065 into the chest (was cut off 0.045 below it) ----
  R.spine.add(lathe([[0.126, -0.085], [0.140, 0.0], [0.148, 0.105], [0.150, 0.215]], S, 26, 1.02, 0.80));
  R.spine.add(box(0.012, 0.17, 0.012, CM.metal, 0, 0.015, 0.113));
  // ---- chest ----
  R.chest.add(lathe([[0.130, -0.065], [0.148, 0.01], [0.168, 0.09], [0.175, 0.17], [0.165, 0.245], [0.138, 0.305], [0.10, 0.345]], S, 30, 1.06, 0.80));
  R.chest.add(lathe([[0.176, 0.195], [0.172, 0.255], [0.146, 0.31], [0.112, 0.352], [0.105, 0.362]], BK, 28, 1.07, 0.81));
  // black chest rig + white digital control box
  R.chest.add(box(0.245, 0.20, 0.045, BK, 0, 0.20, 0.125));
  R.chest.add(box(0.05, 0.032, 0.27, BK, 0.108, 0.302, -0.01));
  R.chest.add(box(0.05, 0.032, 0.27, BK, -0.108, 0.302, -0.01));
  R.chest.add(box(0.034, 0.20, 0.032, BS, 0.142, 0.19, 0.10));
  R.chest.add(box(0.034, 0.20, 0.032, BS, -0.142, 0.19, 0.10));
  R.chest.add(box(0.158, 0.126, 0.036, WP, 0, 0.185, 0.157));
  R.chest.add(box(0.072, 0.05, 0.008, CM.hudBlue, -0.036, 0.198, 0.178));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) R.chest.add(box(0.015, 0.011, 0.008, CM.hudBlue, 0.012 + c * 0.017, 0.212 - r * 0.022, 0.178));
  R.chest.add(box(0.014, 0.011, 0.008, CM.accent, 0.075, 0.212, 0.178));
  R.chest.add(box(0.045, 0.014, 0.008, CM.hudAmber, 0.03, 0.14, 0.178));
  // air canister (horizontal capsule on top of chest)
  const can = capsule(0.028, 0.07, WP, 0.005, 0.282, 0.158, 14); can.rotation.z = HALF_PI; R.chest.add(can);
  R.chest.add(torus(0.029, 0.006, CM.metal, -0.02, 0.282, 0.158, 0, 14)).children.at(-1).rotation.set(0, HALF_PI, 0);
  R.chest.add(torus(0.029, 0.006, CM.metal, 0.03, 0.282, 0.158, 0, 14)).children.at(-1).rotation.set(0, HALF_PI, 0);
  // corrugated breathing hose: neck → chest canister
  R.chest.add(sweepTube([[0.082, 0.338, 0.088], [0.132, 0.33, 0.12], [0.126, 0.296, 0.158], [0.072, 0.286, 0.168], [0.02, 0.284, 0.166]], 0.019, CM.rib, 22, 8));
  // collar
  R.chest.add(torus(0.118, 0.022, BS, 0, 0.354, 0.004, HALF_PI, 24));
  // chest side lacing + back unit
  lacePanel(R.chest, CM, 1, 0.186, 0.25, 0.03, 6, 0.03);
  lacePanel(R.chest, CM, -1, 0.186, 0.25, 0.03, 6, 0.03);
  R.chest.add(capsule(0.105, 0.16, S, 0, 0.16, -0.165, 12)).children.at(-1).scale.set(1.05, 1, 0.62);
  R.chest.add(box(0.2, 0.03, 0.02, BS, 0, 0.27, -0.205));
  R.chest.add(box(0.2, 0.03, 0.02, BS, 0, 0.06, -0.175));
  // ---- arms ----
  for (const [side, arm] of [[1, R.armL], [-1, R.armR]]) {
    const sh = arm.shoulder;
    sh.add(ellipsoid(0.094, BK, side * 0.022, 0.016, 0, 1.08, 0.95, 0.98, 14, 12));
    sh.add(capsule(0.058, 0.17, S, 0, -0.155, 0, 12));
    lacePanel(sh, CM, side, 0.061, -0.055, -0.255, 5, 0.026);
    const el = arm.elbow;
    el.add(lathe(accordionProfile(0.055, -0.06, 0.06, 3, 0.007), S, 18));
    el.add(capsule(0.055, 0.125, S, 0, -0.115, 0, 12));
    lacePanel(el, CM, side, 0.058, -0.02, -0.215, 4, 0.024);
    el.add(torus(0.05, 0.017, BS, 0, -0.225, 0, HALF_PI, 16));
    gloveHand(arm.wrist, CM, CM.glove, null, 0.95, 0.013);
    arm.wrist.add(box(0.06, 0.024, 0.014, GL, 0, -0.028, 0.05));
  }
  // ---- legs ----
  for (const [side, leg] of [[1, R.legL], [-1, R.legR]]) {
    const hip = leg.hip;
    hip.add(ellipsoid(0.08, S, 0, 0, 0, 1, 1, 1, 12, 10));
    hip.add(capsule(0.08, 0.28, S, 0, -0.205, 0, 14));
    lacePanel(hip, CM, side, 0.086, -0.06, -0.385, 7, 0.03);
    hip.add(box(0.036, 0.16, 0.022, BS, side * 0.03, -0.055, 0.075)).children.at(-1).rotation.z = side * 0.25;
    const kn = leg.knee;
    kn.add(lathe(accordionProfile(0.072, -0.045, 0.045, 3, 0.007), S, 18));
    // v3.1: the shin capsule now runs 0.083 past the ankle joint (was ending 0.065 short → floating boot)
    kn.add(capsule(0.068, 0.30, S, 0, -0.245, 0, 14));
    lacePanel(kn, CM, side, 0.07, -0.03, -0.265, 5, 0.027);
    kn.add(torus(0.066, 0.015, BS, 0, -0.272, 0, HALF_PI, 18));
    const an = leg.ankle;
    // sleek black boot + stretch boot cuff (v3.1: seals ankle↔shin; old lathe sank 0.17 m below the sole)
    an.add(cyl(0.060, 0.070, 0.16, S, 0, 0.0, 0, 16));
    an.add(lathe([[0.058, -0.135], [0.064, -0.10], [0.060, -0.06], [0.054, -0.02], [0.050, 0.03]], GL, 20));
    an.add(box(0.10, 0.09, 0.20, GL, 0, -0.09, 0.05));
    an.add(ellipsoid(0.055, GL, 0, -0.1, 0.15, 0.95, 0.72, 1.1, 14, 10));
    an.add(box(0.108, 0.03, 0.25, CM.soleGrey, 0, -0.148, 0.05));
    an.add(box(0.03, 0.03, 0.012, CM.accent, 0, -0.04, 0.095));
  }
}

function decorateApollo(CM, R, crewText) {
  const B = CM.beta, WP = CM.whitePlas, GM = CM.metal;
  // ---- pelvis (bulky cloth) ----
  R.pelvis.add(lathe(clothProfile([[0.12, -0.09], [0.152, -0.03], [0.16, 0.035], [0.146, 0.08]], 4, 0.05, 1.2), B, 28, 1.05, 0.84));
  R.pelvis.add(cyl(0.152, 0.152, 0.045, B, 0, 0.05, 0, 24, true)).children.at(-1).scale.set(1.05, 1, 0.84);
  R.pelvis.add(box(0.07, 0.05, 0.03, WP, 0, 0.05, 0.128));
  // ---- spine — v3.1: cloth column extended 0.065 into the chest ----
  R.spine.add(lathe(clothProfile([[0.142, -0.085], [0.158, 0.0], [0.168, 0.105], [0.172, 0.215]], 4, 0.055, 2.1), B, 28, 1.03, 0.82));
  R.spine.add(box(0.014, 0.16, 0.012, WP, 0, 0.015, 0.132));
  // ---- chest ----
  R.chest.add(lathe(clothProfile([[0.160, -0.065], [0.172, -0.02], [0.196, 0.02], [0.218, 0.10], [0.224, 0.17], [0.208, 0.25], [0.168, 0.31], [0.126, 0.348]], 6, 0.035, 3.3), B, 32, 1.05, 0.86));
  // chest connector block + 6 quick-disconnect valve ports (4 blue / 2 red)
  R.chest.add(box(0.168, 0.215, 0.036, WP, 0, 0.17, 0.166));
  const portRows = [[0.243, 'blue'], [0.183, 'blue'], [0.123, 'red']];
  for (const [py, kind] of portRows) for (const sx of [-1, 1]) {
    const mat = kind === 'red' ? CM.redValve : CM.blueValve;
    const p = cyl(0.023, 0.023, 0.05, mat, sx * 0.043, py, 0.196, 16); p.rotation.x = HALF_PI; R.chest.add(p);
    R.chest.add(torus(0.024, 0.006, GM, sx * 0.043, py, 0.221, 0, 14));
    R.chest.add(faceCircle(0.013, CM.dark).translateX(sx * 0.043).translateY(py).translateZ(0.223));
  }
  R.chest.add(box(0.07, 0.028, 0.03, GM, 0, 0.078, 0.186));
  R.chest.add(box(0.05, 0.02, 0.02, CM.dark, 0, 0.04, 0.15));
  // patches: mission (right chest), name tag (upper centre), flag (left shoulder in arm loop)
  const mis = patchPlane(CM, 'mission', 'ARES-1', 0.058, 0.058); mis.position.set(-0.075, 0.262, 0.176); mis.rotation.y = -0.22; R.chest.add(mis);
  const tag = patchPlane(CM, 'name', crewText, 0.07, 0.023); tag.position.set(0.004, 0.292, 0.166); R.chest.add(tag);
  // collar ring
  R.chest.add(torus(0.126, 0.03, GM, 0, 0.352, 0, HALF_PI, 24));
  // PLSS (big soft backpack in beta cloth + hard frame)
  R.chest.add(capsule(0.16, 0.2, B, 0, 0.17, -0.21, 16)).children.at(-1).scale.set(1.14, 1.0, 0.74);
  R.chest.add(box(0.24, 0.09, 0.08, WP, 0, 0.33, -0.2));
  R.chest.add(box(0.26, 0.03, 0.02, GM, 0, 0.06, -0.27));
  R.chest.add(cyl(0.01, 0.014, 0.2, GM, 0.165, 0.4, -0.25, 8));
  R.chest.add(ellipsoid(0.017, CM.accentPaint, 0.165, 0.51, -0.25, 1, 1, 1, 8, 6));
  // ---- arms ----
  for (const [side, arm] of [[1, R.armL], [-1, R.armR]]) {
    const sh = arm.shoulder;
    sh.add(ellipsoid(0.098, B, side * 0.026, 0.016, 0, 1.1, 0.96, 1.0, 14, 12));
    sh.add(lathe(clothProfile([[0.056, -0.295], [0.062, -0.27], [0.072, -0.22], [0.076, -0.13], [0.068, -0.05]], 4, 0.06, 4.2 + side), B, 24));
    if (side === 1) { // US flag patch on the left shoulder
      const fl = patchPlane(CM, 'flag', '', 0.075, 0.055); fl.position.set(0.082, 0.07, 0.072); fl.rotation.set(-0.15, 0.82, 0.06); sh.add(fl);
    } else {
      const mp = patchPlane(CM, 'mission', 'ARES-1', 0.05, 0.05); mp.position.set(-0.082, 0.07, 0.072); mp.rotation.set(-0.15, -0.82, -0.06); sh.add(mp);
    }
    const el = arm.elbow;
    el.add(lathe(clothProfile([[0.056, -0.055], [0.064, 0.0], [0.056, 0.055]], 3, 0.075, 5.5), B, 22));
    el.add(lathe(clothProfile([[0.05, -0.228], [0.062, -0.19], [0.068, -0.10], [0.06, -0.02]], 5, 0.06, 6.3), B, 24));
    el.add(torus(0.053, 0.013, CM.blueValve, 0, -0.23, 0, HALF_PI, 16));
    el.add(torus(0.05, 0.009, GM, 0, -0.208, 0, HALF_PI, 16));
    gloveHand(arm.wrist, CM, CM.gloveGrey, CM.gloveBlue, 1.06, 0.0145);
  }
  // ---- legs ----
  for (const [side, leg] of [[1, R.legL], [-1, R.legR]]) {
    const hip = leg.hip;
    hip.add(ellipsoid(0.084, B, 0, 0, 0, 1, 1, 1, 12, 10));
    hip.add(lathe(clothProfile([[0.074, -0.44], [0.084, -0.39], [0.092, -0.33], [0.098, -0.20], [0.09, -0.05], [0.078, -0.02]], 7, 0.055, 7.1 + side), B, 26));
    if (side === 1) { // cargo pocket on the LEFT thigh
      const pk = box(0.08, 0.12, 0.034, B, 0.062, -0.185, 0.062); pk.rotation.y = 0.25; hip.add(pk);
      hip.add(box(0.082, 0.03, 0.038, WP, 0.062, -0.128, 0.062)).children.at(-1).rotation.y = 0.25;
    }
    const kn = leg.knee;
    kn.add(lathe(clothProfile([[0.068, -0.06], [0.08, 0.0], [0.07, 0.06]], 3, 0.075, 8.2), B, 22));
    // v3.1: shin extends 0.06 past the ankle joint + taller ankle collar
    kn.add(lathe(clothProfile([[0.060, -0.445], [0.066, -0.40], [0.076, -0.28], [0.08, -0.18], [0.07, -0.06], [0.062, -0.01]], 6, 0.06, 9.4), B, 24));
    const an = leg.ankle;
    an.add(cyl(0.072, 0.078, 0.17, WP, 0, 0.0, 0, 18));
    an.add(box(0.12, 0.095, 0.19, B, 0, -0.092, 0.045));
    an.add(ellipsoid(0.068, B, 0, -0.095, 0.155, 0.95, 0.78, 1.05, 14, 10));
    an.add(box(0.102, 0.075, 0.075, B, 0, -0.095, -0.04));
    an.add(box(0.134, 0.042, 0.30, CM.soleGrey, 0, -0.152, 0.05));
    an.add(box(0.124, 0.02, 0.06, WP, 0, -0.045, 0.105));
  }
}

// ============================================================
// buildAstronaut — shared 16-joint rig + suit decorator + helmet + head
// ============================================================
export function buildAstronaut(M, CM, crew, suit = 'eva') {
  const crewId = crew && crew.id ? crew.id : (typeof crew === 'number' ? crew : 1);
  const crewText = (crew && crew.name ? crew.name.split(' ').slice(-1)[0] : 'CREW');
  const isEva = suit === 'eva', isHab = suit === 'hab';
  const HC = 0.125; // helmet centre (head-local y)

  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.985; root.add(body);
  // joints
  const pelvis = new THREE.Group(); body.add(pelvis);
  const spine = new THREE.Group(); spine.position.y = 0.09; body.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.185; spine.add(chest);
  const neck = new THREE.Group(); neck.position.y = 0.375; chest.add(neck);
  const head = new THREE.Group(); head.position.y = 0.07; neck.add(head);
  const mkArm = (side) => {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.235, 0.275, 0); chest.add(shoulder);
    const elbow = new THREE.Group(); elbow.position.y = -0.27; shoulder.add(elbow);
    const wrist = new THREE.Group(); wrist.position.y = -0.24; elbow.add(wrist);
    return { shoulder, elbow, wrist };
  };
  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.105, -0.015, 0); body.add(hip);
    const knee = new THREE.Group(); knee.position.y = -0.40; hip.add(knee);
    const ankle = new THREE.Group(); ankle.position.y = -0.38; knee.add(ankle);
    return { hip, knee, ankle };
  };
  const armL = mkArm(1), armR = mkArm(-1), legL = mkLeg(1), legR = mkLeg(-1);
  const R = { pelvis, spine, chest, neck, head, armL, armR, legL, legR };

  // ---- suit geometry ----
  if (isEva) decorateEva(CM, R);
  else if (isHab) decorateHab(CM, R);
  else decorateApollo(CM, R, crewText);

  // ---- neck + helmet (v3.1: no procedural face — reflective visors, inner HUD, crew LED) ----
  neck.add(cyl(0.075, 0.085, 0.07, CM.dark, 0, 0.03, 0, 12));
  const headRig = null;
  // visor-HUD patch helper: thin spherical-arc panel hugging the visor surface (radius r)
  const hudPatch = (r, phiC, phiW, thetaC, thetaH, mat) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 26, 3, HALF_PI + phiC - phiW / 2, phiW, thetaC - thetaH / 2, thetaH), mat);
    m.position.y = HC; m.castShadow = false; m.receiveShadow = false; return m;
  };
  if (isEva) {
    // dark inner liner (blocks see-through), then dark-gold iridescent smoke visor dome
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.206, 24, 16), CM.innerDark)).children.at(-1).position.y = HC;
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.2275, 44, 30, 0.06, Math.PI - 0.16, 0.33, 1.69), CM.visorSmoke);
    visor.position.y = HC; visor.castShadow = true; head.add(visor);
    // thin fresnel rim shell over the visor (glass edge sheen)
    const fr = new THREE.Mesh(new THREE.SphereGeometry(0.2305, 36, 24), CM.fresnel); fr.position.set(0, HC, 0); fr.castShadow = false; fr.userData.keep = true; head.add(fr);
    // white back shell + top cap
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.228, 28, 16, Math.PI, Math.PI, 0.34, Math.PI * 0.72), CM.white);
    shell.position.y = HC; shell.castShadow = true; head.add(shell);
    const shellTop = new THREE.Mesh(new THREE.SphereGeometry(0.226, 26, 8, 0, Math.PI * 2, 0, 0.36), CM.white);
    shellTop.position.y = HC; shellTop.castShadow = true; head.add(shellTop);
    // side comm modules + crew-colour point LED (Elena cyan · Clara emerald · Leo amber · Adrian coral)
    for (const sx of [-1, 1]) {
      const pod = cyl(0.056, 0.06, 0.055, CM.metal, sx * 0.213, HC, 0.0, 16); pod.rotation.z = HALF_PI; head.add(pod);
      const cap = cyl(0.045, 0.045, 0.03, CM.dark, sx * 0.245, HC, 0.0, 16); cap.rotation.z = HALF_PI; head.add(cap);
      const pr = torus(0.036, 0.01, CM.helmetLedRing, sx * 0.259, HC, 0, 0, 16); pr.rotation.y = HALF_PI; head.add(pr);
      const lens = cyl(0.017, 0.017, 0.012, CM.helmetLed, sx * 0.262, HC, 0, 12); lens.rotation.z = HALF_PI; head.add(lens);
      head.add(box(0.012, 0.034, 0.012, CM.helmetLed, sx * 0.213, HC + 0.095, -0.058, false));
    }
    // chin guard + brow lamp + crown ridge
    head.add(box(0.15, 0.05, 0.095, CM.white, 0, HC - 0.186, 0.105));
    head.add(box(0.07, 0.035, 0.06, CM.metal, -0.1, HC + 0.112, 0.185));
    head.add(box(0.05, 0.025, 0.025, CM.lamp, -0.1, HC + 0.112, 0.218));
    head.add(box(0.05, 0.03, 0.2, CM.metal, 0, HC + 0.212, 0.0));
    // in-visor SF HUD: cyan telemetry arcs + amber lower arc + side telemetry ticks + center reticle
    const HR = 0.2302;
    head.add(hudPatch(HR, 0, 2.06, 0.88, 0.030, CM.hudArcCyan));
    head.add(hudPatch(HR, 0, 1.50, 0.77, 0.016, CM.hudArcCyan));
    head.add(hudPatch(HR, 0, 1.20, 1.70, 0.026, CM.hudArcAmber));
    head.add(hudPatch(HR, -0.62, 0.30, 1.24, 0.020, CM.hudArcCyan));
    head.add(hudPatch(HR, -0.62, 0.20, 1.31, 0.020, CM.hudArcCyan));
    head.add(hudPatch(HR, -0.62, 0.14, 1.38, 0.020, CM.hudArcCyan));
    head.add(hudPatch(HR, 0.64, 0.26, 1.26, 0.020, CM.hudArcAmber));
    head.add(hudPatch(HR, 0, 0.07, 1.50, 0.06, CM.hudArcCyan));
    head.add(hudPatch(HR, 0, 0.05, 0.70, 0.016, CM.hudArcCyan));
  } else if (isHab) {
    // white shell + obsidian reflective visor + white chin piece + ear pods
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.202, 22, 14), CM.innerDark)).children.at(-1).position.y = HC;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.224, 30, 22), CM.whitePlas);
    shell.position.y = HC; shell.scale.set(1, 1.02, 1.03); shell.castShadow = true; head.add(shell);
    const trim = new THREE.Mesh(new THREE.SphereGeometry(0.2295, 26, 18, HALF_PI - 1.13, 2.26, 0.54, 1.34), CM.blackStrap);
    trim.position.y = HC; head.add(trim);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.232, 30, 22, HALF_PI - 1.04, 2.08, 0.63, 1.16), CM.visorBlack);
    visor.position.y = HC; head.add(visor);
    head.add(box(0.105, 0.075, 0.06, CM.whitePlas, 0, HC - 0.176, 0.142));
    head.add(box(0.06, 0.028, 0.02, CM.dark, 0, HC - 0.172, 0.176));
    for (const sx of [-1, 1]) {
      const pod = cyl(0.05, 0.05, 0.05, CM.dark, sx * 0.214, HC, 0.01, 14); pod.rotation.z = HALF_PI; head.add(pod);
      const pr = torus(0.03, 0.009, CM.helmetLedRing, sx * 0.24, HC, 0.01, 0, 14); pr.rotation.y = HALF_PI; head.add(pr);
      const lens = cyl(0.014, 0.014, 0.01, CM.helmetLed, sx * 0.243, HC, 0.01, 10); lens.rotation.z = HALF_PI; head.add(lens);
    }
    head.add(box(0.04, 0.02, 0.012, CM.helmetLed, 0.02, HC + 0.2, 0.12));
  } else {
    // APOLLO CLASSIC — white helmet shell + gold mirror visor + white rim
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.212, 22, 14), CM.innerDark)).children.at(-1).position.y = HC;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.234, 30, 22), CM.whitePlas);
    shell.position.y = HC; shell.scale.set(1, 1.03, 1.0); shell.castShadow = true; head.add(shell);
    const rim = new THREE.Mesh(new THREE.SphereGeometry(0.2405, 26, 18, HALF_PI - 1.06, 2.12, 0.47, 1.2), CM.whitePlas);
    rim.position.y = HC; head.add(rim);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.2435, 30, 22, HALF_PI - 0.95, 1.9, 0.56, 1.04), CM.visorGold);
    visor.position.y = HC; head.add(visor);
    for (const sx of [-1, 1]) {
      head.add(box(0.03, 0.085, 0.07, CM.metal, sx * 0.228, HC - 0.005, 0.015));
      head.add(torus(0.035, 0.009, CM.metal, sx * 0.244, HC - 0.005, 0.015, 0, 14)).children.at(-1).rotation.y = HALF_PI;
      const lens = cyl(0.012, 0.012, 0.012, CM.helmetLed, sx * 0.247, HC + 0.022, 0.015, 10); lens.rotation.z = HALF_PI; head.add(lens);
    }
    head.add(torus(0.165, 0.03, CM.metal, 0, HC - 0.208, 0, HALF_PI, 26));
    head.add(box(0.07, 0.03, 0.08, CM.whitePlas, 0, HC + 0.228, 0.0));
  }

  // ---- v3.1 inner joint cores: every seam overlaps ≥0.06 m so no pose/angle can open a gap ----
  {
    const JC = CM.jointCore;
    // waist core (pelvis ↔ chest through the spine): clothing-coloured inner column
    const waistMat = isHab ? CM.stretch : (isEva ? CM.rib : CM.beta);
    const waistR = isEva ? 0.118 : isHab ? 0.112 : 0.132;
    const wc = cyl(waistR, waistR, 0.30, waistMat, 0, 0.07, 0, 18); wc.scale.set(1.02, 1, 0.80); spine.add(wc);
    // neck core: bridges collar (chest) ↔ helmet
    neck.add(cyl(0.062, 0.070, 0.20, JC, 0, 0.02, 0, 14));
    for (const [side, arm] of [[1, armL], [-1, armR]]) {
      chest.add(ellipsoid(0.072, JC, side * 0.235, 0.275, 0, 1, 1, 1, 12, 10));   // shoulder socket → torso
      arm.shoulder.add(ellipsoid(0.045, JC, 0, -0.27, 0, 1, 1, 1, 12, 10));        // elbow ball
      arm.elbow.add(ellipsoid(0.042, JC, 0, -0.24, 0, 1, 1, 1, 10, 8));           // wrist ball
    }
    for (const [side, leg] of [[1, legL], [-1, legR]]) {
      leg.hip.add(ellipsoid(0.052, JC, 0, -0.40, 0, 1, 1, 1, 12, 10));             // knee ball
      leg.knee.add(ellipsoid(0.050, JC, 0, -0.38, 0, 1, 1, 1, 12, 10));            // ankle ball
      leg.ankle.add(ellipsoid(0.040, JC, 0, 0.0, 0, 1, 1, 1, 12, 10));             // foot joint ball
    }
  }

  // ---- collapse each joint's parts into per-material meshes (keeps the rig hierarchy) ----
  mergeJoint(armL.elbow); mergeJoint(armR.elbow);
  mergeJoint(armL.shoulder, [armL.elbow]); mergeJoint(armR.shoulder, [armR.elbow]);
  mergeJoint(legL.ankle); mergeJoint(legR.ankle);
  mergeJoint(legL.knee, [legL.ankle]); mergeJoint(legR.knee, [legR.ankle]);
  mergeJoint(legL.hip, [legL.knee]); mergeJoint(legR.hip, [legR.knee]);
  mergeJoint(pelvis);
  mergeJoint(head);
  mergeJoint(neck, [head]);
  mergeJoint(chest, [neck, armL.shoulder, armR.shoulder]);
  mergeJoint(spine, [chest]);
  mergeJoint(body, [spine, legL.hip, legR.hip]);

  // ============================================================
  // Procedural animation system (same locomotion contract as v2)
  // ============================================================
  const P = {
    bodyY: 0, bodyRX: 0, bodyRZ: 0, bodyX: 0, bodyYaw: 0,
    spineRX: 0, spineRZ: 0, chestRX: 0, chestYaw: 0, chestRZ: 0,
    headRX: 0, headYaw: 0, headRZ: 0,
    hipL: 0, hipR: 0, hipLz: 0, hipRz: 0, kneeL: 0, kneeR: 0, ankleL: 0, ankleR: 0,
    shL: 0, shR: 0, shLz: 0, shRz: 0, elL: 0.3, elR: 0.3, wrL: 0, wrR: 0
  };
  const pose = Object.assign({}, P);
  const stateAnim = {
    phase: Math.random() * Math.PI * 2, prevPhase: 0, idleT: Math.random() * 20,
    move: 0, sprint: 0, crouch: 0, air: 0, landT: 9, landImpact: 0, speedSm: 0,
    stateName: 'idle', steps: 0, vy: 0
  };
  const events = [];
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixA = (a, b, t) => a + (b - a) * t;

  function update(dt, st = {}) {
    dt = Math.min(0.06, Math.max(0.001, dt));
    const speed = Math.max(0, st.speed || 0);
    const grounded = st.grounded !== false;
    const crouching = !!st.crouch && grounded;
    stateAnim.idleT += dt;
    stateAnim.vy = st.vy || 0;

    stateAnim.speedSm = damp(stateAnim.speedSm, speed, 10, dt);
    const moving = stateAnim.speedSm > 0.08;
    stateAnim.move = damp(stateAnim.move, moving ? 1 : 0, 9, dt);
    stateAnim.sprint = damp(stateAnim.sprint, (st.sprinting || speed > 4.3) && grounded ? 1 : 0, 7, dt);
    stateAnim.crouch = damp(stateAnim.crouch, crouching ? 1 : 0, 10, dt);
    stateAnim.air = damp(stateAnim.air, grounded ? 0 : 1, 12, dt);
    stateAnim.landT += dt;

    const stepLen = mixA(0.70, 1.12, stateAnim.sprint);
    if (grounded && speed > 0.05) {
      stateAnim.prevPhase = stateAnim.phase;
      stateAnim.phase += dt * (stateAnim.speedSm / (2 * stepLen)) * Math.PI * 2;
      const kPrev = Math.floor((stateAnim.prevPhase - Math.PI / 2) / Math.PI);
      const kNow = Math.floor((stateAnim.phase - Math.PI / 2) / Math.PI);
      if (kNow > kPrev && stateAnim.move > 0.4) {
        const idx = ((kNow % 2) + 2) % 2;
        stateAnim.steps++;
        events.push({ type: 'step', side: idx === 0 ? 1 : -1, sprint: stateAnim.sprint > 0.5, phase: stateAnim.phase });
      }
    } else if (!grounded) {
      stateAnim.prevPhase = stateAnim.phase;
    }

    const p = stateAnim.phase;
    const sinP = Math.sin(p), cosP = Math.cos(p);
    const mv = stateAnim.move, sp1 = stateAnim.sprint, cr = stateAnim.crouch, air = stateAnim.air;
    const idleW = (1 - mv) * (1 - air);
    const t = stateAnim.idleT;

    const hipAmp = mv * mixA(0.46, 0.78, sp1) * (1 - cr * 0.35);
    const kneeAmp = mv * mixA(1.05, 1.45, sp1) * (1 - cr * 0.3);
    const armAmp = mv * mixA(0.42, 0.66, sp1);
    const armBend = mixA(0.28, 0.55, mv) + sp1 * 0.55 + cr * 0.35;

    let bodyY = 0, bodyRX = 0, bodyRZ = 0, bodyX = 0, bodyYaw = 0;
    let chestRX = 0.03, chestYaw = 0, chestRZ = 0;
    let headRX = 0, headYaw = 0, headRZ = 0;
    let hipL = 0, hipR = 0, kneeL = 0.04, kneeR = 0.04, ankleL = 0, ankleR = 0;
    let hipLzT = 0, hipRzT = 0;
    let shL = 0.04, shR = 0.04, shLz = 0.10, shRz = -0.10, elL = 0.25, elR = 0.25;

    // ===== WALK / SPRINT =====
    {
      const hipLw = -sinP * hipAmp, hipRw = sinP * hipAmp;
      const knLw = 0.06 + kneeAmp * Math.pow(Math.max(0, cosP), 1.35) + mv * 0.16 * Math.max(0, sinP) * (1 - sp1 * 0.5);
      const knRw = 0.06 + kneeAmp * Math.pow(Math.max(0, -cosP), 1.35) + mv * 0.16 * Math.max(0, -sinP) * (1 - sp1 * 0.5);
      const ankAmp = mv * mixA(0.24, 0.38, sp1);
      const anLw = Math.sin(p) * ankAmp - 0.06 * mv, anRw = -Math.sin(p) * ankAmp - 0.06 * mv;
      hipL += hipLw * (1 - air); hipR += hipRw * (1 - air);
      kneeL += knLw * (1 - air); kneeR += knRw * (1 - air);
      ankleL += anLw * (1 - air); ankleR += anRw * (1 - air);
      bodyY += mv * (0.047 * Math.abs(cosP) - 0.035) * (1 - air) + sp1 * 0.05 * Math.abs(sinP) * (1 - air);
      bodyX += mv * 0.026 * sinP * (1 - sp1 * 0.4);
      bodyRZ += mv * 0.055 * sinP * (1 - sp1 * 0.5);
      bodyYaw += mv * 0.10 * sinP;
      chestYaw += -mv * 0.22 * sinP;
      chestRZ += -mv * 0.035 * sinP;
      chestRX += mv * (0.04 + sp1 * 0.17);
      headYaw += mv * 0.10 * sinP;
      headRX += -mv * (0.02 + sp1 * 0.10);
      shL += armAmp * sinP - sp1 * 0.12 * mv;
      shR += -armAmp * sinP - sp1 * 0.12 * mv;
      elL += armBend + Math.max(0, sinP) * armAmp * 0.55;
      elR += armBend + Math.max(0, -sinP) * armAmp * 0.55;
      shLz += mv * 0.05; shRz -= mv * 0.05;
    }
    // ===== CROUCH =====
    if (cr > 0.001) {
      bodyY += -0.345 * cr;
      hipL += -0.92 * cr; hipR += -0.92 * cr;
      kneeL += 1.52 * cr; kneeR += 1.52 * cr;
      ankleL += -0.60 * cr; ankleR += -0.60 * cr;
      chestRX += 0.34 * cr; headRX += -0.30 * cr;
      shL += -0.38 * cr; shR += -0.38 * cr;
      elL += 0.38 * cr; elR += 0.38 * cr;
      shLz += 0.06 * cr; shRz -= 0.06 * cr;
      hipLzT = 0.065 * cr; hipRzT = -0.065 * cr;
      kneeL += Math.max(0, cosP) * mv * 0.35 * cr; kneeR += Math.max(0, -cosP) * mv * 0.35 * cr;
    }
    // ===== AIR / JUMP =====
    if (air > 0.001) {
      const vy = stateAnim.vy;
      const asc = sstep(-1.4, 1.6, vy);
      const aL = { hip: mixA(-0.20, -0.62, asc), knee: mixA(0.42, 1.12, asc), ank: mixA(-0.18, -0.30, asc) };
      const aR = { hip: mixA(0.16, 0.12, asc), knee: mixA(0.30, 0.38, asc), ank: mixA(-0.10, -0.30, asc) };
      hipL += aL.hip * air; kneeL += aL.knee * air; ankleL += aL.ank * air;
      hipR += aR.hip * air; kneeR += aR.knee * air; ankleR += aR.ank * air;
      shL += mixA(-0.05, -1.05, asc) * air; shR += mixA(-0.05, -0.85, asc) * air;
      shLz += mixA(0.75, 0.22, asc) * air; shRz += mixA(-0.75, -0.22, asc) * air;
      elL += mixA(0.25, 0.65, asc) * air; elR += mixA(0.25, 0.55, asc) * air;
      chestRX += mixA(0.10, -0.06, asc) * air;
      headRX += mixA(-0.12, 0.05, asc) * air;
      bodyRX += mixA(0.06, -0.04, asc) * air;
      bodyY += 0.03 * air;
    }
    // ===== LANDING ABSORB =====
    if (stateAnim.landT < 0.6) {
      const lt = stateAnim.landT, imp = stateAnim.landImpact;
      const env = Math.exp(-lt * 8.0) * Math.sin(Math.min(1, lt / 0.10) * HALF_PI);
      const sq = imp * env;
      bodyY += -0.30 * sq;
      hipL += -0.80 * sq; hipR += -0.80 * sq;
      kneeL += 1.38 * sq; kneeR += 1.38 * sq;
      ankleL += -0.52 * sq; ankleR += -0.52 * sq;
      chestRX += 0.32 * sq; headRX += -0.22 * sq;
      shL += -0.30 * sq; shR += -0.30 * sq;
      elL += 0.3 * sq; elR += 0.3 * sq;
      shLz += 0.28 * sq; shRz -= 0.28 * sq;
    }
    // ===== IDLE =====
    if (idleW > 0.001) {
      const br = Math.sin(t * 1.55);
      const scan = Math.sin(t * 0.31) * 0.42 + Math.sin(t * 0.17 + 1.2) * 0.22;
      const sway = Math.sin(t * 0.42);
      bodyY += (br * 0.006 + 0.004) * idleW;
      bodyX += sway * 0.018 * idleW;
      bodyRZ += sway * 0.022 * idleW;
      chestRX += (br * 0.018 - 0.01) * idleW;
      chestRZ += -sway * 0.018 * idleW;
      chestYaw += Math.sin(t * 0.23 + 0.5) * 0.05 * idleW;
      headYaw += scan * idleW;
      headRX += (Math.sin(t * 0.27) * 0.06 + 0.02) * idleW;
      headRZ += Math.sin(t * 0.21 + 2) * 0.035 * idleW;
      shL += (Math.sin(t * 1.55 + 0.4) * 0.025 + 0.015) * idleW;
      shR += (Math.sin(t * 1.55 + 0.9) * 0.025 + 0.015) * idleW;
      elL += br * 0.02 * idleW; elR += br * 0.02 * idleW;
      kneeL += (0.03 + sway * 0.03) * idleW; kneeR += (0.03 - sway * 0.03) * idleW;
      ankleL += -sway * 0.02 * idleW; ankleR += sway * 0.02 * idleW;
    }

    stateAnim.stateName = !grounded ? (stateAnim.vy > 0.2 ? 'jump' : 'air')
      : stateAnim.landT < 0.28 ? 'land'
      : cr > 0.5 ? (mv > 0.3 ? 'crouch-walk' : 'crouch')
      : mv > 0.25 ? (sp1 > 0.5 ? 'sprint' : 'walk')
      : 'idle';

    const K = 15;
    pose.bodyY = damp(pose.bodyY, bodyY, K, dt);
    pose.bodyRX = damp(pose.bodyRX, bodyRX, 10, dt);
    pose.bodyRZ = damp(pose.bodyRZ, bodyRZ, K, dt);
    pose.bodyX = damp(pose.bodyX, bodyX, K, dt);
    pose.bodyYaw = damp(pose.bodyYaw, bodyYaw, 12, dt);
    pose.chestRX = damp(pose.chestRX, chestRX, 10, dt);
    pose.chestYaw = damp(pose.chestYaw, chestYaw, 12, dt);
    pose.chestRZ = damp(pose.chestRZ, chestRZ, 12, dt);
    pose.headRX = damp(pose.headRX, headRX, 8, dt);
    pose.headYaw = damp(pose.headYaw, headYaw, 7, dt);
    pose.headRZ = damp(pose.headRZ, headRZ, 8, dt);
    pose.hipL = damp(pose.hipL, hipL, K, dt); pose.hipR = damp(pose.hipR, hipR, K, dt);
    pose.kneeL = damp(pose.kneeL, kneeL, K, dt); pose.kneeR = damp(pose.kneeR, kneeR, K, dt);
    pose.ankleL = damp(pose.ankleL, ankleL, K, dt); pose.ankleR = damp(pose.ankleR, ankleR, K, dt);
    pose.hipLz = damp(pose.hipLz, hipLzT, K, dt); pose.hipRz = damp(pose.hipRz, hipRzT, K, dt);
    pose.shL = damp(pose.shL, shL, 12, dt); pose.shR = damp(pose.shR, shR, 12, dt);
    pose.shLz = damp(pose.shLz, shLz, 12, dt); pose.shRz = damp(pose.shRz, shRz, 12, dt);
    pose.elL = damp(pose.elL, elL, 12, dt); pose.elR = damp(pose.elR, elR, 12, dt);

    body.position.set(pose.bodyX, 0.985 + pose.bodyY, 0);
    body.rotation.set(pose.bodyRX, pose.bodyYaw, pose.bodyRZ, 'YXZ');
    chest.rotation.set(pose.chestRX, pose.chestYaw, pose.chestRZ, 'YXZ');
    head.rotation.set(pose.headRX, pose.headYaw, pose.headRZ, 'YXZ');
    legL.hip.rotation.set(pose.hipL, 0, pose.hipLz); legL.knee.rotation.x = pose.kneeL; legL.ankle.rotation.x = pose.ankleL;
    legR.hip.rotation.set(pose.hipR, 0, pose.hipRz); legR.knee.rotation.x = pose.kneeR; legR.ankle.rotation.x = pose.ankleR;
    armL.shoulder.rotation.set(pose.shL, 0, pose.shLz); armL.elbow.rotation.x = -pose.elL;
    armR.shoulder.rotation.set(pose.shR, 0, pose.shRz); armR.elbow.rotation.x = -pose.elR;
    chest.scale.y = 1 + Math.sin(t * 1.55) * 0.008 * (idleW + 0.35);
    // eye blink
    if (headRig) headRig.update(dt);
  }

  return {
    group: root, parts: { body, spine, chest, neck, head, armL, armR, legL, legR, pelvis, headRig },
    pose, anim: stateAnim,
    update,
    consumeEvents() { if (!events.length) return events; const out = events.slice(); events.length = 0; return out; },
    triggerLand(impact) {
      stateAnim.landT = 0;
      stateAnim.landImpact = clamp(impact / 3.8, 0.3, 1.15);
      events.push({ type: 'land', impact: stateAnim.landImpact });
    },
    resetPose() { stateAnim.landT = 9; stateAnim.landImpact = 0; stateAnim.move = 0; stateAnim.air = 0; stateAnim.crouch = 0; stateAnim.sprint = 0; stateAnim.speedSm = 0; for (const k in P) pose[k] = P[k]; },
    suit
  };
}

// ============================================================
// Crew viewer — separate WebGL canvas inside the CREW / SUITS panel
// ============================================================
export class CrewViewer {
  constructor(canvas, M, previewCanvas) {
    this.canvas = canvas; this.M = M; this.preview = previewCanvas || null;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    // own-context PMREM environment for the gold mirror visor / chrome / glossy fabric
    try {
      const pm = new THREE.PMREMGenerator(this.renderer);
      const envTex = makeEnvTexture();
      this.envRT = pm.fromEquirectangular(envTex);
      envTex.dispose(); pm.dispose();
      this.scene.environment = this.envRT.texture;
    } catch (e) { this.envRT = null; }
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    this.zoom = 0; this.zoomTarget = 0;          // 0 = full body, 1 = helmet / visor close-up
    this.sway = true; this.userRot = 0; this.dragging = false;
    this.FULL = { camY: 1.14, lookY: 1.10, d: 4.32 };
    this.FACE = { camY: 1.88, lookY: 1.845, d: 0.98 };
    this.camera.position.set(0, this.FULL.camY, this.FULL.d); this.camera.lookAt(0, this.FULL.lookY, 0);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a2218, 0.5); this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff0dc, 1.25); key.position.set(2.2, 3.4, 3.2); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x66c8ff, 1.1); rim.position.set(-2.6, 2.4, -2.2); this.scene.add(rim);
    const fill = new THREE.PointLight(0xffc890, 2.4, 8, 2); fill.position.set(-1.5, 1.6, 2.0); this.scene.add(fill);
    const faceLight = new THREE.PointLight(0xfff2e0, 0.8, 3.2, 2); faceLight.position.set(0, 1.95, 0.62); this.scene.add(faceLight);
    // pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.84, 0.12, 44), new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.7, roughness: 0.35 }));
    ped.position.y = 0.02; this.scene.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: 0x66dcff }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.085; this.scene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: 0x2a6f8f }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.02; this.scene.add(ring2);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 32), new THREE.MeshBasicMaterial({ color: 0x3fb8e8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.086; this.scene.add(glow);

    this.pivot = new THREE.Group(); this.pivot.position.y = 0.09; this.scene.add(this.pivot);
    this.model = null; this._t = 0; this._pendingFace = false; this._cm = null;
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
  }
  setModel(crew, suit) {
    // release the previous model's GPU buffers (otherwise repeated switches leak context memory)
    if (this.model) {
      this.pivot.remove(this.model.group);
      this.model.group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      if (this._cm) for (const k in this._cm) { const m = this._cm[k]; if (m && m.isMaterial) m.dispose(); }
      if (this._mv) for (const k in this._mv) { const m = this._mv[k]; if (m && m.isMaterial) m.dispose(); }
    }
    const Mv = {};
    for (const k in this.M) {
      const m = this.M[k];
      if (m && m.isMaterial) { const c = m.clone(); if (c.envMap) { c.envMap = null; c.needsUpdate = true; } Mv[k] = c; } else Mv[k] = m;
    }
    this._mv = Mv;
    const CM = createCrewMaterials(Mv, crew.accent, null, crew.id);
    this._cm = CM;
    this.model = buildAstronaut(Mv, CM, crew, suit);
    this.model.group.rotation.y = 0;
    this.pivot.add(this.model.group);
    this.userRot = 0; this._t = 0;
    this.pivot.rotation.y = 0;
    this._pendingFace = true;
  }
  setZoom(face) { this.zoomTarget = face ? 1 : 0; }
  toggleZoom() { this.zoomTarget = this.zoomTarget > 0.5 ? 0 : 1; }
  _frame(z) {
    const camY = this.FULL.camY + (this.FACE.camY - this.FULL.camY) * z;
    const lookY = this.FULL.lookY + (this.FACE.lookY - this.FULL.lookY) * z;
    const d = this.FULL.d + (this.FACE.d - this.FULL.d) * z;
    this.camera.position.set(0, camY, d); this.camera.lookAt(0, lookY, 0);
  }
  _drawPreview() {
    const pc = this.preview; if (!pc) return;
    const r = pc.getBoundingClientRect(); if (r.width < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (pc.width !== w || pc.height !== h) { pc.width = w; pc.height = h; }
    const ctx = pc.getContext('2d');
    const gl = this.renderer.domElement;
    const sw = gl.width, sh = gl.height;
    const sAsp = sw / sh, dAsp = w / h;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (sAsp > dAsp) { cw = sh * dAsp; sx = (sw - cw) / 2; } else { ch = sw / dAsp; sy = (sh - ch) / 2; }
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(gl, sx, sy, cw, ch, 0, 0, w, h);
  }
  render(dt) {
    this._t += dt;
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 7);
    const z = this.zoom;
    this._frame(z);
    const swayAmp = 0.5 * (1 - z) + 0.24 * z;
    const swaySpd = 0.55 * (1 - z) + 0.35 * z;
    this.pivot.rotation.y = this.userRot + (this.sway ? Math.sin(this._t * swaySpd) * swayAmp : 0) + 0.08 * (1 - z);
    if (this.model) this.model.update(dt, { speed: 0, grounded: true });
    this.renderer.render(this.scene, this.camera);
    if (this._pendingFace) {
      this._pendingFace = false;
      const savedRot = this.pivot.rotation.y;
      this.pivot.rotation.y = 0.06;
      this._frame(1);
      this.renderer.render(this.scene, this.camera);
      this._drawPreview();
      this.pivot.rotation.y = savedRot;
      this._frame(z);
      this.renderer.render(this.scene, this.camera);
    }
  }
  dispose() {
    try { this.renderer.dispose(); } catch (e) { /* noop */ }
  }
}
