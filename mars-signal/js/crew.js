// v2 astronaut crew models — 16-joint articulated EVA armoured suit (Ref IMG_0030) &
// HAB undersuit (Ref IMG_0029) with portrait faces (IMG_0031–0034) inside the helmet bubble,
// natural low-gravity locomotion (idle / walk / sprint / crouch / jump / air / landing),
// footstep events for dust + sound sync, and a 3D crew viewer.
import * as THREE from '../vendor/three.module.min.js';
import { mergeJoint } from './merge.js';

// ---------------- geometry helpers ----------------
function bx(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function cy(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function cap(r, len, mat, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function sp(r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.65 | 0)), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}
function ring(R, t, mat, x = 0, y = 0, z = 0, rx = Math.PI / 2, seg = 16) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 6, seg), mat);
  m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = false; return m;
}
function tube(pts, r, mat, tub = 16, rad = 6) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(c, tub, r, rad, false), mat);
  m.castShadow = true; return m;
}

export function createCrewMaterials(M, accent, alphaMask) {
  return {
    white: M.armorWhite,
    shell: M.whiteTight,
    fabric: new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.82, metalness: 0.02 }),
    fabricDark: new THREE.MeshStandardMaterial({ color: 0x25272c, roughness: 0.86, metalness: 0.04 }),
    joint: new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.86, metalness: 0.10 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.92, metalness: 0.04 }),
    metal: M.gunMetal,
    lightMetal: M.lightGrey,
    dark: M.matteBlack,
    glass: M.visorGlass,
    visor: M.glassDark,
    gold: M.goldBlanket,
    accent: new THREE.MeshStandardMaterial({ color: 0x050505, emissive: new THREE.Color(accent), emissiveIntensity: 2.0, roughness: 0.4 }),
    accentPaint: new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.5, metalness: 0.2 }),
    hudBlue: new THREE.MeshBasicMaterial({ color: 0x74dcff, transparent: true, opacity: 0.9 }),
    hudAmber: new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0xfff2d8, emissiveIntensity: 2.6 }),
    faceMat: new THREE.MeshStandardMaterial({
      map: null, alphaMap: alphaMask, transparent: true, alphaTest: 0.03, roughness: 0.8, metalness: 0.0,
      side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.16
    }),
    alphaMask
  };
}

const HALF_PI = Math.PI / 2;

// ============================================================
// buildAstronaut — articulated rig (pelvis, spine, chest, neck/head,
// 2×(shoulder, elbow, wrist), 2×(hip, knee, ankle)) + procedural animation
// ============================================================
export function buildAstronaut(M, CM, faceTex, suit = 'eva') {
  const root = new THREE.Group();
  const isEva = suit === 'eva';
  const plate = isEva ? CM.white : CM.fabric;
  const limbMat = isEva ? CM.white : CM.fabric;

  // ---------------- pelvis (root of the body motion) ----------------
  const body = new THREE.Group(); body.position.y = 0.985; root.add(body);

  // pelvis block
  const pelvis = new THREE.Group(); body.add(pelvis);
  pelvis.add(sp(0.178, isEva ? CM.white : CM.fabric, 0, -0.02, 0, 1.06, 0.78, 0.86));
  pelvis.add(bx(0.34, 0.085, 0.24, CM.dark, 0, 0.06, 0));
  pelvis.add(bx(0.085, 0.075, 0.05, CM.metal, 0, 0.06, 0.128));
  if (isEva) {
    // utility pouches on the belt
    pelvis.add(bx(0.10, 0.12, 0.08, CM.white, -0.2, 0.02, 0.04));
    pelvis.add(bx(0.09, 0.10, 0.08, CM.white, 0.2, 0.03, 0.02));
    pelvis.add(bx(0.07, 0.05, 0.03, CM.accent, 0.2, 0.06, 0.065));
  } else {
    // harness straps
    pelvis.add(bx(0.05, 0.26, 0.025, CM.fabricDark, -0.11, -0.06, 0.125));
    pelvis.add(bx(0.05, 0.26, 0.025, CM.fabricDark, 0.11, -0.06, 0.125));
  }

  // ---------------- spine → chest ----------------
  const spine = new THREE.Group(); spine.position.y = 0.09; body.add(spine);
  // waist bellows
  for (let i = 0; i < 4; i++) spine.add(ring(0.158 - i * 0.004, 0.038, CM.joint, 0, 0.0 + i * 0.048, 0, Math.PI / 2, 18));
  const chest = new THREE.Group(); chest.position.y = 0.185; spine.add(chest);
  // rounded torso shell (capsule + scale for an organic barrel chest)
  const torso = cap(0.178, 0.20, plate, 0, 0.12, 0.005, 14); torso.scale.set(1.10, 1.0, 0.80); chest.add(torso);
  if (isEva) {
    // sternum armour plate + DCS control box (buttons + OLED)
    const ap = cap(0.155, 0.10, CM.white, 0, 0.15, 0.085, 12); ap.scale.set(1.12, 0.86, 0.55); chest.add(ap);
    chest.add(bx(0.18, 0.125, 0.07, CM.metal, 0.045, 0.19, 0.155));
    chest.add(bx(0.105, 0.05, 0.02, CM.hudBlue, 0.045, 0.21, 0.195));
    for (let i = 0; i < 3; i++) chest.add(bx(0.022, 0.022, 0.02, i === 0 ? CM.accent : CM.hudAmber, -0.02 + i * 0.035, 0.155, 0.195));
    chest.add(bx(0.075, 0.04, 0.02, CM.hudAmber, -0.065, 0.115, 0.17));
    // side rib bellows
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) chest.add(bx(0.045, 0.03, 0.2, CM.joint, sx * 0.212, 0.05 + i * 0.065, 0));
    // crew patch on the right chest
    chest.add(bx(0.05, 0.03, 0.012, CM.accentPaint, -0.09, 0.28, 0.14));
    // collar ring
    chest.add(ring(0.155, 0.05, CM.metal, 0, 0.34, 0.01, Math.PI / 2, 20));
    chest.add(ring(0.145, 0.028, CM.dark, 0, 0.375, 0.01, Math.PI / 2, 18));

    // ---- PLSS backpack (rounded, with tanks, vents, antenna, hose) ----
    const plss = new THREE.Group(); plss.position.set(0, 0.17, -0.2); chest.add(plss);
    const pack = cap(0.155, 0.24, CM.white, 0, 0.03, -0.05, 12); pack.scale.set(1.22, 1.0, 0.72); plss.add(pack);
    plss.add(bx(0.28, 0.12, 0.06, CM.metal, 0, 0.17, -0.105));
    plss.add(bx(0.3, 0.035, 0.03, CM.dark, 0, -0.06, -0.155));
    for (const sx of [-1, 1]) {
      const t = cy(0.058, 0.058, 0.26, CM.lightMetal, sx * 0.17, 0.05, -0.09, 10); t.rotation.x = 0.06; plss.add(t);
      plss.add(sp(0.058, CM.lightMetal, sx * 0.17, 0.19, -0.095, 1, 0.6, 1, 10));
      plss.add(sp(0.058, CM.lightMetal, sx * 0.17, -0.09, -0.085, 1, 0.6, 1, 10));
    }
    plss.add(bx(0.1, 0.05, 0.02, CM.accent, 0.1, 0.13, -0.14));
    plss.add(bx(0.05, 0.02, 0.02, CM.hudBlue, -0.1, 0.13, -0.14));
    plss.add(cy(0.014, 0.018, 0.52, CM.metal, 0.12, 0.44, -0.1, 6));
    plss.add(sp(0.025, CM.accent, 0.12, 0.71, -0.1, 1, 1, 1, 6));
    // O2 hoses from the pack around to the chest
    chest.add(tube([[0.18, 0.16, -0.16], [0.235, 0.2, -0.04], [0.21, 0.16, 0.1], [0.13, 0.12, 0.15]], 0.02, CM.joint, 14, 6));
    chest.add(tube([[-0.18, 0.16, -0.16], [-0.235, 0.2, -0.04], [-0.21, 0.16, 0.1], [-0.13, 0.12, 0.15]], 0.02, CM.joint, 14, 6));
  } else {
    // ---- Hab undersuit: white/black laced suit + chest control box + breathing tube (Ref IMG_0029) ----
    chest.add(bx(0.30, 0.34, 0.04, CM.fabricDark, 0, 0.15, 0.135));            // dark harness panel
    chest.add(bx(0.24, 0.17, 0.06, CM.lightMetal, 0, 0.19, 0.17));             // chest control box
    chest.add(bx(0.16, 0.075, 0.02, CM.hudBlue, 0.01, 0.2, 0.205));
    for (let i = 0; i < 4; i++) chest.add(bx(0.03, 0.018, 0.02, CM.hudAmber, -0.075 + i * 0.045, 0.15, 0.205));
    for (const sx of [-1, 1]) {
      chest.add(bx(0.075, 0.2, 0.32, CM.fabricDark, sx * 0.125, 0.30, 0));      // shoulder straps
      for (let i = 0; i < 8; i++) chest.add(bx(0.03, 0.016, 0.045, CM.fabricDark, sx * 0.19, 0.06 + i * 0.045, 0.075));
      for (let i = 0; i < 6; i++) chest.add(bx(0.04, 0.016, 0.03, CM.fabricDark, sx * 0.195, 0.08 + i * 0.05, -0.06));
    }
    chest.add(tube([[0.10, 0.25, 0.2], [0.21, 0.34, 0.14], [0.2, 0.46, 0.05], [0.11, 0.46, 0.06]], 0.028, CM.joint, 18, 8));
    // slim back unit
    const bu = cap(0.12, 0.2, CM.fabric, 0, 0.14, -0.155, 10); bu.scale.set(1.05, 1, 0.6); chest.add(bu);
    chest.add(bx(0.22, 0.045, 0.06, CM.fabricDark, 0, 0.24, -0.17));
    chest.add(ring(0.13, 0.04, CM.metal, 0, 0.345, 0.01, Math.PI / 2, 18));
  }

  // ---------------- neck & helmet ----------------
  const neck = new THREE.Group(); neck.position.y = 0.375; chest.add(neck);
  neck.add(cy(0.075, 0.085, 0.07, CM.joint, 0, 0.03, 0, 12));
  const head = new THREE.Group(); head.position.y = 0.07; neck.add(head);
  const HC = 0.125; // helmet centre y
  if (isEva) {
    // inner dark head so the bubble is never see-through
    head.add(sp(0.11, CM.joint, 0, HC, -0.04, 1.0, 1.1, 0.95, 12));
    // portrait face inside the bubble
    const faceMat = CM.faceMat.clone();
    faceMat.map = faceTex || null; faceMat.emissiveMap = faceTex || null; faceMat.emissiveIntensity = 0.16; faceMat.needsUpdate = true;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.175, 26), faceMat);
    face.position.set(0, HC - 0.005, 0.062); face.scale.set(0.95, 1.08, 1); head.add(face);
    // bubble visor
    head.add(sp(0.215, CM.glass, 0, HC, 0.012, 1, 1.02, 1.02, 24));
    // white back shell + top cap
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.228, 26, 16, Math.PI * 1.0, Math.PI * 1.0, 0.34, Math.PI * 0.72), CM.white);
    shell.position.y = HC; shell.castShadow = true; head.add(shell);
    const shellTop = new THREE.Mesh(new THREE.SphereGeometry(0.226, 24, 8, 0, Math.PI * 2, 0, 0.34), CM.white);
    shellTop.position.y = HC; shellTop.castShadow = true; head.add(shellTop);
    // side comm pods + accent rings
    for (const sx of [-1, 1]) {
      const pod = cy(0.05, 0.05, 0.07, CM.metal, sx * 0.215, HC, 0.0, 12); pod.rotation.z = Math.PI / 2; head.add(pod);
      const pr = ring(0.042, 0.013, CM.accent, sx * 0.252, HC, 0, Math.PI / 2, 14); pr.rotation.y = 0; head.add(pr);
    }
    // chin guard + brow lamp
    head.add(bx(0.16, 0.05, 0.1, CM.white, 0, HC - 0.185, 0.105));
    head.add(bx(0.07, 0.035, 0.06, CM.metal, -0.1, HC + 0.11, 0.185));
    head.add(bx(0.05, 0.025, 0.02, CM.lamp, -0.1, HC + 0.11, 0.218));
    // inner HUD projection arcs
    const hudRing = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.004, 5, 36), CM.hudBlue);
    hudRing.position.set(0, HC + 0.012, 0.155); hudRing.rotation.x = -0.08; head.add(hudRing);
    head.add(bx(0.06, 0.006, 0.004, CM.hudBlue, -0.07, HC + 0.06, 0.196));
    head.add(bx(0.045, 0.006, 0.004, CM.hudAmber, 0.078, HC + 0.05, 0.194));
    head.add(bx(0.085, 0.005, 0.004, CM.hudBlue, 0.05, HC - 0.045, 0.205));
    head.add(bx(0.04, 0.005, 0.004, CM.hudAmber, -0.078, HC - 0.035, 0.203));
  } else {
    // Hab helmet: white shell with opaque dark visor + chin vent
    head.add(sp(0.215, CM.white, 0, HC, 0, 1, 1.03, 1.03, 22));
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.222, 22, 14, Math.PI / 2 - 0.82, 1.64, 0.82, 0.74), CM.visor);
    visor.position.y = HC; head.add(visor);
    head.add(bx(0.14, 0.075, 0.09, CM.white, 0, HC - 0.185, 0.12));
    head.add(ring(0.19, 0.03, CM.metal, 0, HC - 0.15, 0, Math.PI / 2, 20));
    for (const sx of [-1, 1]) head.add(sp(0.042, CM.metal, sx * 0.205, HC, 0.02, 1, 1, 1, 10));
    head.add(bx(0.06, 0.03, 0.05, CM.metal, 0.09, HC + 0.1, 0.17));
    head.add(bx(0.045, 0.02, 0.02, CM.lamp, 0.09, HC + 0.1, 0.2));
  }

  // ---------------- arms ----------------
  const mkArm = (side) => {
    // side: -1 = left (+X is left when facing +Z; we use side sign for X offset, symmetric)
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.235, 0.275, 0); chest.add(shoulder);
    if (isEva) {
      // rounded pauldron
      const pd = sp(0.108, CM.white, side * 0.03, 0.02, 0, 1.12, 0.95, 0.98, 14); shoulder.add(pd);
      shoulder.add(bx(0.14, 0.03, 0.16, CM.accentPaint, side * 0.075, 0.085, 0.0));
      shoulder.add(ring(0.088, 0.026, CM.joint, side * 0.01, -0.05, 0, Math.PI / 2, 14));
    } else {
      shoulder.add(sp(0.095, CM.fabric, side * 0.01, 0.01, 0, 1.08, 0.95, 1.0, 12));
      shoulder.add(bx(0.09, 0.06, 0.2, CM.fabricDark, side * 0.02, 0.06, 0));
    }
    // upper arm (length 0.27 to elbow)
    const upperLen = 0.25;
    const ua = cap(0.068, upperLen - 0.055, limbMat, 0, -upperLen * 0.5 - 0.01, 0, 10); shoulder.add(ua);
    if (isEva) shoulder.add(bx(0.035, 0.16, 0.09, CM.white, side * 0.066, -0.13, 0));
    else for (let i = 0; i < 4; i++) shoulder.add(bx(0.022, 0.014, 0.035, CM.fabricDark, side * 0.068, -0.07 - i * 0.045, 0.015));
    // elbow joint (bellows)
    const elbow = new THREE.Group(); elbow.position.y = -upperLen - 0.02; shoulder.add(elbow);
    elbow.add(sp(0.062, CM.joint, 0, 0, 0, 1, 1, 1, 12));
    elbow.add(ring(0.062, 0.02, CM.rubber, 0, 0, 0, Math.PI / 2, 14));
    // forearm
    const foreLen = 0.24;
    const fa = cap(0.06, foreLen - 0.05, limbMat, 0, -foreLen * 0.5, 0, 10); elbow.add(fa);
    if (isEva) elbow.add(bx(0.12, 0.16, 0.085, CM.white, side * 0.012, -0.11, 0.005));
    else elbow.add(bx(0.1, 0.1, 0.06, CM.fabricDark, 0, -0.1, 0.04));
    // wrist + glove
    const wrist = new THREE.Group(); wrist.position.y = -foreLen; elbow.add(wrist);
    wrist.add(ring(0.052, 0.02, CM.joint, 0, 0, 0, Math.PI / 2, 12));
    wrist.add(sp(0.062, isEva ? CM.rubber : CM.fabricDark, 0, -0.06, 0.012, 0.9, 1.2, 1.0, 12));
    wrist.add(bx(0.095, 0.05, 0.1, isEva ? CM.rubber : CM.fabricDark, 0, -0.115, 0.025));
    wrist.add(sp(0.028, isEva ? CM.rubber : CM.fabricDark, side * -0.055, -0.07, 0.05, 1, 1.4, 1, 8)); // thumb
    if (isEva) wrist.add(bx(0.06, 0.025, 0.012, CM.accent, 0, -0.04, 0.068));
    return { shoulder, elbow, wrist };
  };
  const armL = mkArm(1), armR = mkArm(-1);

  // ---------------- legs ----------------
  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.105, -0.015, 0); body.add(hip);
    hip.add(sp(0.09, CM.joint, 0, 0, 0, 1, 1, 1, 12));
    const thighLen = 0.40;
    const th = cap(0.086, thighLen - 0.09, limbMat, 0, -thighLen * 0.5, 0, 10); hip.add(th);
    if (isEva) {
      hip.add(bx(0.145, 0.22, 0.07, CM.white, side * 0.008, -0.2, 0.062));
      hip.add(bx(0.11, 0.035, 0.03, CM.accent, side * 0.008, -0.11, 0.105));
      hip.add(bx(0.06, 0.16, 0.05, CM.white, side * 0.085, -0.2, 0));
    } else {
      for (let i = 0; i < 6; i++) hip.add(bx(0.022, 0.014, 0.035, CM.fabricDark, side * 0.088, -0.08 - i * 0.05, 0.02));
      hip.add(bx(0.035, 0.22, 0.02, CM.fabricDark, side * 0.04, -0.19, 0.088));
    }
    // knee
    const knee = new THREE.Group(); knee.position.y = -thighLen; hip.add(knee);
    knee.add(sp(0.075, CM.joint, 0, 0, 0, 1, 1, 1, 12));
    knee.add(ring(0.072, 0.02, CM.rubber, 0, 0, 0, HALF_PI, 14));
    if (isEva) {
      const kc = sp(0.088, CM.white, 0, 0.0, 0.03, 0.95, 1.05, 0.85, 12); knee.add(kc);
      knee.add(bx(0.09, 0.045, 0.03, CM.metal, 0, 0.0, 0.1));
    }
    // shin
    const shinLen = 0.38;
    const sh = cap(0.076, shinLen - 0.085, limbMat, 0, -shinLen * 0.5, 0, 10); knee.add(sh);
    if (isEva) knee.add(bx(0.132, 0.24, 0.065, CM.white, 0, -0.2, 0.058));
    else knee.add(bx(0.105, 0.22, 0.05, CM.fabric, 0, -0.2, 0.05));
    // ankle + chunky Mars boot
    const ankle = new THREE.Group(); ankle.position.y = -shinLen; knee.add(ankle);
    ankle.add(sp(0.062, CM.joint, 0, 0, 0, 1, 0.9, 1, 12));
    const bootMat = isEva ? CM.white : CM.rubber;
    ankle.add(bx(0.155, 0.105, 0.27, bootMat, 0, -0.085, 0.045));
    ankle.add(bx(0.168, 0.05, 0.30, CM.rubber, 0, -0.145, 0.05));
    ankle.add(sp(0.085, isEva ? CM.white : CM.rubber, 0, -0.07, 0.17, 0.9, 0.75, 0.9, 12));
    if (isEva) {
      ankle.add(bx(0.15, 0.04, 0.055, CM.joint, 0, -0.045, 0.135));
      ankle.add(bx(0.12, 0.02, 0.1, CM.accentPaint, 0, 0.0, 0.11));
    }
    return { hip, knee, ankle };
  };
  const legL = mkLeg(1), legR = mkLeg(-1);

  // ---- collapse each joint's parts into per-material meshes (keeps the rig hierarchy) ----
  mergeJoint(armL.elbow); mergeJoint(armR.elbow);
  mergeJoint(armL.shoulder, [armL.elbow]); mergeJoint(armR.shoulder, [armR.elbow]);
  mergeJoint(legL.ankle); mergeJoint(legR.ankle);
  mergeJoint(legL.knee, [legL.ankle]); mergeJoint(legR.knee, [legR.ankle]);
  mergeJoint(legL.hip, [legL.knee]); mergeJoint(legR.hip, [legR.knee]);
  mergeJoint(head); mergeJoint(neck, [head]);
  mergeJoint(chest, [neck, armL.shoulder, armR.shoulder]);
  mergeJoint(spine, [chest]);
  mergeJoint(body, [spine, legL.hip, legR.hip]);

  // ============================================================
  // Procedural animation system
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
  const events = [];  // {type:'step'|'land', side, impact}
  const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mixA = (a, b, t) => a + (b - a) * t;
  const now = { t: 0 };

  function update(dt, st = {}) {
    dt = Math.min(0.06, Math.max(0.001, dt));
    const speed = Math.max(0, st.speed || 0);
    const grounded = st.grounded !== false;
    const crouching = !!st.crouch && grounded;
    stateAnim.idleT += dt; now.t += dt;
    stateAnim.vy = st.vy || 0;

    // ---- blend weights (damped so transitions never snap) ----
    stateAnim.speedSm = damp(stateAnim.speedSm, speed, 10, dt);
    const moving = stateAnim.speedSm > 0.08;
    stateAnim.move = damp(stateAnim.move, moving ? 1 : 0, 9, dt);
    stateAnim.sprint = damp(stateAnim.sprint, (st.sprinting || speed > 4.3) && grounded ? 1 : 0, 7, dt);
    stateAnim.crouch = damp(stateAnim.crouch, crouching ? 1 : 0, 10, dt);
    stateAnim.air = damp(stateAnim.air, grounded ? 0 : 1, 12, dt);
    stateAnim.landT += dt;

    // ---- gait phase (cadence scales with stride length) ----
    const stepLen = mixA(0.70, 1.12, stateAnim.sprint);
    if (grounded && speed > 0.05) {
      stateAnim.prevPhase = stateAnim.phase;
      stateAnim.phase += dt * (stateAnim.speedSm / (2 * stepLen)) * Math.PI * 2;
      // footstep events each time a foot passes the ground-contact phase (π/2 + kπ)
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

    // ---- locomotion amplitudes ----
    const hipAmp = mv * mixA(0.46, 0.78, sp1) * (1 - cr * 0.35);
    const kneeAmp = mv * mixA(1.05, 1.45, sp1) * (1 - cr * 0.3);
    const armAmp = mv * mixA(0.42, 0.66, sp1);
    const armBend = mixA(0.28, 0.55, mv) + sp1 * 0.55 + cr * 0.35;

    // ---- targets (start from neutral) ----
    let bodyY = 0, bodyRX = 0, bodyRZ = 0, bodyX = 0, bodyYaw = 0;
    let chestRX = 0.03, chestYaw = 0, chestRZ = 0;
    let headRX = 0, headYaw = 0, headRZ = 0;
    let hipL = 0, hipR = 0, kneeL = 0.04, kneeR = 0.04, ankleL = 0, ankleR = 0;
    let hipLzT = 0, hipRzT = 0;
    let shL = 0.04, shR = 0.04, shLz = 0.10, shRz = -0.10, elL = 0.25, elR = 0.25;

    // ===== WALK / SPRINT =====
    {
      // left leg uses phase p, right uses p + π
      const hipLw = -sinP * hipAmp;                          // forward = negative
      const hipRw = sinP * hipAmp;
      const knLw = 0.06 + kneeAmp * Math.pow(Math.max(0, cosP), 1.35) + mv * 0.16 * Math.max(0, sinP) * (1 - sp1 * 0.5);
      const knRw = 0.06 + kneeAmp * Math.pow(Math.max(0, -cosP), 1.35) + mv * 0.16 * Math.max(0, -sinP) * (1 - sp1 * 0.5);
      const ankAmp = mv * mixA(0.24, 0.38, sp1);
      const anLw = Math.sin(p) * ankAmp - 0.06 * mv;
      const anRw = -Math.sin(p) * ankAmp - 0.06 * mv;

      hipL += hipLw * (1 - air); hipR += hipRw * (1 - air);
      kneeL += knLw * (1 - air); kneeR += knRw * (1 - air);
      ankleL += anLw * (1 - air); ankleR += anRw * (1 - air);

      // pelvis: double-frequency bounce, lateral sway, roll and yaw twist
      bodyY += mv * (0.047 * Math.abs(cosP) - 0.035) * (1 - air) + sp1 * 0.05 * Math.abs(sinP) * (1 - air);
      bodyX += mv * 0.026 * sinP * (1 - sp1 * 0.4);
      bodyRZ += mv * 0.055 * sinP * (1 - sp1 * 0.5);
      bodyYaw += mv * 0.10 * sinP;
      chestYaw += -mv * 0.22 * sinP;      // counter-rotation
      chestRZ += -mv * 0.035 * sinP;
      chestRX += mv * (0.04 + sp1 * 0.17); // forward lean (more when sprinting)
      headYaw += mv * 0.10 * sinP;         // gaze stabilisation
      headRX += -mv * (0.02 + sp1 * 0.10);

      // arms: opposite phase to same-side leg, elbows bent, slight abduction
      shL += armAmp * sinP - sp1 * 0.12 * mv;
      shR += -armAmp * sinP - sp1 * 0.12 * mv;
      elL += armBend + Math.max(0, sinP) * armAmp * 0.55;
      elR += armBend + Math.max(0, -sinP) * armAmp * 0.55;
      shLz += mv * 0.05; shRz -= mv * 0.05;
      // wrist stays relaxed, slightly trailing
      headRZ += 0;
    }

    // ===== CROUCH (blended pose) =====
    if (cr > 0.001) {
      bodyY += -0.345 * cr;
      hipL += -0.92 * cr; hipR += -0.92 * cr;
      kneeL += 1.52 * cr; kneeR += 1.52 * cr;
      ankleL += -0.60 * cr; ankleR += -0.60 * cr;
      chestRX += 0.34 * cr;
      headRX += -0.30 * cr;
      shL += -0.38 * cr; shR += -0.38 * cr;
      elL += 0.38 * cr; elR += 0.38 * cr;
      shLz += 0.06 * cr; shRz -= 0.06 * cr;
      // wide stance for stability
      hipLzT = 0.065 * cr; hipRzT = -0.065 * cr;
      // stepping in crouch: reset the leg swing scale a bit via counter of locomotion? handled by lower speeds
      // knees also flex when crouch-walking
      kneeL += Math.max(0, cosP) * mv * 0.35 * cr; kneeR += Math.max(0, -cosP) * mv * 0.35 * cr;
    }

    // ===== AIR / JUMP =====
    if (air > 0.001) {
      const vy = stateAnim.vy;
      const asc = sstep(-1.4, 1.6, vy);          // 1 = ascending, 0 = falling
      const tuck = 1 - asc;                      // falling tuck
      const aL = { hip: mixA(-0.20, -0.62, asc), knee: mixA(0.42, 1.12, asc), ank: mixA(-0.18, -0.30, asc) };
      const aR = { hip: mixA(0.16, 0.12, asc), knee: mixA(0.30, 0.38, asc), ank: mixA(-0.10, -0.30, asc) };
      hipL += aL.hip * air; kneeL += aL.knee * air; ankleL += aL.ank * air;
      hipR += aR.hip * air; kneeR += aR.knee * air; ankleR += aR.ank * air;
      // arms: thrown up on ascent, spread out for balance while falling
      shL += mixA(-0.05, -1.05, asc) * air; shR += mixA(-0.05, -0.85, asc) * air;
      shLz += mixA(0.75, 0.22, asc) * air; shRz += mixA(-0.75, -0.22, asc) * air;
      elL += mixA(0.25, 0.65, asc) * air; elR += mixA(0.25, 0.55, asc) * air;
      chestRX += mixA(0.10, -0.06, asc) * air;
      headRX += mixA(-0.12, 0.05, asc) * air;
      bodyRX += mixA(0.06, -0.04, asc) * air;
      bodyY += 0.03 * air;
      void tuck;
    }

    // ===== LANDING ABSORB (squat rebound) =====
    if (stateAnim.landT < 0.6) {
      const lt = stateAnim.landT;
      const imp = stateAnim.landImpact;
      const env = Math.exp(-lt * 8.0) * Math.sin(Math.min(1, lt / 0.10) * HALF_PI);
      const sq = imp * env;
      bodyY += -0.30 * sq;
      hipL += -0.80 * sq; hipR += -0.80 * sq;
      kneeL += 1.38 * sq; kneeR += 1.38 * sq;
      ankleL += -0.52 * sq; ankleR += -0.52 * sq;
      chestRX += 0.32 * sq;
      headRX += -0.22 * sq;
      shL += -0.30 * sq; shR += -0.30 * sq;
      elL += 0.3 * sq; elR += 0.3 * sq;
      shLz += 0.28 * sq; shRz -= 0.28 * sq;
    }

    // ===== IDLE: breathing, weight shift, helmet scan =====
    if (idleW > 0.001) {
      const br = Math.sin(t * 1.55);                 // breathing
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

    // ---- state label (for tests / debug) ----
    stateAnim.stateName = !grounded ? (stateAnim.vy > 0.2 ? 'jump' : 'air')
      : stateAnim.landT < 0.28 ? 'land'
      : cr > 0.5 ? (mv > 0.3 ? 'crouch-walk' : 'crouch')
      : mv > 0.25 ? (sp1 > 0.5 ? 'sprint' : 'walk')
      : 'idle';

    // ---- damp every channel toward its target (smooth blending) ----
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

    // ---- apply to joints ----
    body.position.set(pose.bodyX, 0.985 + pose.bodyY, 0);
    body.rotation.set(pose.bodyRX, pose.bodyYaw, pose.bodyRZ, 'YXZ');
    chest.rotation.set(pose.chestRX, pose.chestYaw, pose.chestRZ, 'YXZ');
    head.rotation.set(pose.headRX, pose.headYaw, pose.headRZ, 'YXZ');
    legL.hip.rotation.set(pose.hipL, 0, pose.hipLz); legL.knee.rotation.x = pose.kneeL; legL.ankle.rotation.x = pose.ankleL;
    legR.hip.rotation.set(pose.hipR, 0, pose.hipRz); legR.knee.rotation.x = pose.kneeR; legR.ankle.rotation.x = pose.ankleR;
    armL.shoulder.rotation.set(pose.shL, 0, pose.shLz); armL.elbow.rotation.x = -pose.elL;
    armR.shoulder.rotation.set(pose.shR, 0, pose.shRz); armR.elbow.rotation.x = -pose.elR;
    // subtle breathing scale on the torso
    chest.scale.y = 1 + Math.sin(t * 1.55) * 0.008 * (idleW + 0.35);
  }

  return {
    group: root, parts: { body, spine, chest, neck, head, armL, armR, legL, legR, pelvis },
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
  constructor(canvas, M, alphaMask) {
    this.canvas = canvas; this.M = M; this.alphaMask = alphaMask;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    this.zoom = 1; this.zoomTarget = 1;
    this.baseZ = 3.95;
    this.camera.position.set(0, 1.02, this.baseZ);
    this.camera.lookAt(0, 0.98, 0);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a2218, 1.15); this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(2.2, 3.4, 3.2); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x66c8ff, 2.0); rim.position.set(-2.6, 2.4, -2.2); this.scene.add(rim);
    const fill = new THREE.PointLight(0xffb060, 6, 8, 2); fill.position.set(-1.5, 1.2, 2); this.scene.add(fill);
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
    this.model = null; this.autoRot = 0; this.userRot = 0; this.dragging = false;
    this._t = 0;
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
  }
  setModel(crew, suit, faceTex) {
    if (this.model) { this.pivot.remove(this.model.group); }
    // clone shared materials so the main renderer's PMREM envMap texture is never bound in this second context
    const Mv = {};
    for (const k in this.M) {
      const m = this.M[k];
      if (m && m.isMaterial) { const c = m.clone(); if (c.envMap) { c.envMap = null; c.needsUpdate = true; } Mv[k] = c; } else Mv[k] = m;
    }
    const CM = createCrewMaterials(Mv, crew.accent, this.alphaMask);
    this.model = buildAstronaut(Mv, CM, faceTex, suit);
    this.model.group.rotation.y = 0;
    this.pivot.add(this.model.group);
    this.userRot = 0; this.autoRot = 0; this._t = 0;
    this.pivot.rotation.y = 0;
  }
  setZoom(z) { this.zoomTarget = z ? 2.05 : 1; }
  toggleZoom() { this.zoomTarget = this.zoomTarget > 1.4 ? 1 : 2.05; }
  render(dt) {
    this._t += dt;
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 7);
    const z = this.zoom;
    this.camera.position.set(0, 1.02 + (z - 1) * 0.86, this.baseZ / z);
    this.camera.lookAt(0, 0.98 + (z - 1) * 0.80, 0);
    if (this.model) {
      this.pivot.rotation.y = this.userRot + Math.sin(this._t * (this.zoomTarget > 1.4 ? 0.35 : 0.55)) * (this.zoomTarget > 1.4 ? 0.26 : 0.5) + 0.1;
      this.model.update(dt, { speed: 0, grounded: true });
    }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    try { this.renderer.dispose(); } catch (e) { /* noop */ }
    try { this.renderer.forceContextLoss(); } catch (e) { /* noop */ }
  }
}
