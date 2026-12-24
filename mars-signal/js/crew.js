// Astronaut crew models: white armored EVA suit (Ref IMG_0030) & Hab undersuit (Ref IMG_0029),
// with the 4 crew face portraits (IMG_0031–0034) mapped inside the helmet + a 3D crew viewer.
import * as THREE from '../vendor/three.module.min.js';

function bx(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function cy(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function sp(r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}

export function createCrewMaterials(M, accent, alphaMask) {
  return {
    white: M.armorWhite,
    fabric: new THREE.MeshStandardMaterial({ color: 0xe9e7e1, roughness: 0.72, metalness: 0.04 }),
    joint: new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.85, metalness: 0.12 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.9, metalness: 0.05 }),
    metal: M.gunMetal,
    dark: M.matteBlack,
    glass: M.glass,
    visor: M.glassDark,
    accent: new THREE.MeshStandardMaterial({ color: 0x050505, emissive: new THREE.Color(accent), emissiveIntensity: 2.1, roughness: 0.4 }),
    hudBlue: new THREE.MeshBasicMaterial({ color: 0x74dcff, transparent: true, opacity: 0.85 }),
    hudAmber: new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.85 }),
    faceMat: new THREE.MeshStandardMaterial({ map: null, alphaMap: alphaMask, transparent: true, alphaTest: 0.04, roughness: 0.78, metalness: 0.0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.22 }),
    alphaMask
  };
}

// Build one astronaut. Returns { group, parts, update(dt, st) }
export function buildAstronaut(M, CM, faceTex, suit = 'eva') {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const parts = { body };

  const isEva = suit === 'eva';
  const plate = isEva ? CM.white : CM.fabric;
  const limbMat = isEva ? CM.white : CM.fabric;

  // ---------------- torso ----------------
  const torso = new THREE.Group(); torso.position.y = 1.12; body.add(torso); parts.torso = torso;
  // abdomen (ribbed dark joint)
  torso.add(cy(0.185, 0.2, 0.24, CM.joint, 0, 0.0, 0, 16));
  for (const yy of [-0.07, 0.0, 0.07]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 16), CM.rubber); ring.rotation.x = Math.PI / 2; ring.position.y = yy; torso.add(ring);
  }
  // chest
  torso.add(bx(0.5, 0.44, 0.3, plate, 0, 0.3, 0));
  torso.add(bx(0.42, 0.12, 0.32, plate, 0, 0.52, 0));
  // belt
  torso.add(bx(0.52, 0.09, 0.32, CM.dark, 0, 0.07, 0));
  torso.add(bx(0.16, 0.11, 0.06, CM.metal, 0, 0.07, 0.17));
  if (isEva) {
    // chest armor + sternum plate + collar
    torso.add(bx(0.38, 0.24, 0.07, CM.white, 0, 0.36, 0.17));
    torso.add(bx(0.2, 0.1, 0.09, CM.white, 0, 0.47, 0.18));
    torso.add(bx(0.09, 0.09, 0.05, CM.accent, 0.15, 0.42, 0.205));
    torso.add(bx(0.14, 0.03, 0.05, CM.hudBlue, -0.05, 0.31, 0.21));
    // side ribbed joints
    for (const sx of [-1, 1]) {
      for (const yy of [0.2, 0.28, 0.36]) torso.add(bx(0.05, 0.04, 0.22, CM.joint, sx * 0.262, yy, 0));
    }
    // collar ring
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), CM.metal); col.rotation.x = Math.PI / 2; col.position.y = 0.59; torso.add(col);
    // PLSS backpack
    torso.add(bx(0.44, 0.56, 0.22, CM.white, 0, 0.3, -0.27));
    torso.add(bx(0.36, 0.14, 0.2, CM.joint, 0, 0.61, -0.27));
    torso.add(bx(0.1, 0.34, 0.05, CM.accent, 0.13, 0.3, -0.39));
    torso.add(bx(0.05, 0.05, 0.05, CM.hudAmber, -0.13, 0.52, -0.39));
    torso.add(cy(0.025, 0.025, 0.55, CM.metal, -0.16, 0.78, -0.32, 6));
    torso.add(cy(0.1, 0.1, 0.28, CM.metal, 0.13, 0.42, -0.34, 12));
    torso.add(cy(0.1, 0.1, 0.28, CM.metal, -0.13, 0.42, -0.34, 12));
  } else {
    // --- Hab undersuit (IMG_0029): clean white/black laced suit + chest control box + breathing tube ---
    torso.add(bx(0.36, 0.3, 0.1, CM.dark, 0, 0.36, 0.15)); // dark harness
    torso.add(bx(0.3, 0.22, 0.1, CM.metal, 0, 0.34, 0.21)); // chest control box
    torso.add(bx(0.2, 0.1, 0.04, CM.hudBlue, 0.02, 0.36, 0.27));
    for (let i = 0; i < 3; i++) torso.add(bx(0.05, 0.025, 0.03, CM.hudAmber, -0.09 + i * 0.06, 0.28, 0.27));
    // shoulder straps + lacing ticks
    for (const sx of [-1, 1]) {
      torso.add(bx(0.07, 0.24, 0.32, CM.dark, sx * 0.16, 0.52, 0));
      for (let i = 0; i < 7; i++) torso.add(bx(0.035, 0.02, 0.05, CM.dark, sx * 0.258, 0.14 + i * 0.055, 0.05));
      for (let i = 0; i < 5; i++) torso.add(bx(0.05, 0.02, 0.035, CM.dark, sx * 0.268, 0.14 + i * 0.06, -0.07));
    }
    // breathing tube looping from chest box to helmet side
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.45, 0.26), new THREE.Vector3(0.24, 0.55, 0.2),
      new THREE.Vector3(0.22, 0.68, 0.04), new THREE.Vector3(0.12, 0.66, 0.06)
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.028, 8, false), CM.joint);
    tube.castShadow = true; torso.add(tube);
    // slim back unit
    torso.add(bx(0.34, 0.4, 0.14, CM.fabric, 0, 0.34, -0.21));
    torso.add(bx(0.26, 0.05, 0.15, CM.dark, 0, 0.4, -0.21));
  }

  // ---------------- shoulders & arms ----------------
  const mkArm = (side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.34, 0.47, 0); torso.add(arm);
    if (isEva) arm.add(sp(0.14, CM.white, side * 0.02, 0.03, 0, 1.1, 0.95, 1.1));
    else arm.add(sp(0.12, CM.fabric, side * 0.01, 0.01, 0, 1.05, 0.95, 1.0));
    // upper arm
    arm.add(cy(0.088, 0.08, 0.3, limbMat, 0, -0.17, 0, 14));
    if (!isEva) for (let i = 0; i < 5; i++) arm.add(bx(0.03, 0.02, 0.04, CM.dark, side * 0.095, -0.07 - i * 0.05, 0.02));
    // elbow ribbed joint
    arm.add(sp(0.085, CM.joint, 0, -0.34, 0));
    const fore = new THREE.Group(); fore.position.set(0, -0.34, 0); arm.add(fore);
    fore.add(cy(0.08, 0.072, 0.28, limbMat, 0, -0.15, 0, 14));
    if (isEva) fore.add(bx(0.17, 0.22, 0.12, CM.white, side * 0.015, -0.15, 0.01));
    fore.add(bx(0.12, 0.05, 0.12, CM.dark, 0, -0.3, 0));
    // glove
    fore.add(sp(0.075, CM.rubber, 0, -0.37, 0.01, 0.9, 1.15, 1.0));
    fore.add(bx(0.1, 0.06, 0.13, CM.rubber, 0, -0.4, 0.04));
    return { arm, fore };
  };
  const armL = mkArm(-1), armR = mkArm(1);
  parts.armL = armL.arm; parts.armR = armR.arm; parts.foreL = armL.fore; parts.foreR = armR.fore;

  // ---------------- head & helmet ----------------
  const head = new THREE.Group(); head.position.y = 0.59 + 0.13; torso.add(head); parts.head = head;
  head.add(cy(0.105, 0.115, 0.1, CM.joint, 0, 0.0, 0, 14));
  // inner dark head block (prevents see-through)
  head.add(sp(0.125, CM.joint, 0, 0.13, -0.06, 1.0, 1.05, 1.0));
  if (isEva) {
    // portrait plane inside the bubble helmet
    const faceMat = CM.faceMat.clone(); faceMat.map = faceTex; faceMat.emissiveMap = faceTex; faceMat.emissiveIntensity = 0.22; faceMat.needsUpdate = true;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.19, 28), faceMat);
    face.position.set(0, 0.135, 0.098); face.scale.set(0.95, 1.05, 1); head.add(face);
    // bubble glass helmet
    head.add(sp(0.255, CM.glass, 0, 0.135, 0.01));
    // white back shell + side comm pods + chin guard + neck ring
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.27, 26, 18, Math.PI * 1.18, Math.PI * 1.14, 0.25, Math.PI * 0.82), CM.white);
    shell.castShadow = true; shell.position.y = 0.135; head.add(shell);
    const shellTop = new THREE.Mesh(new THREE.SphereGeometry(0.268, 24, 10, 0, Math.PI * 2, 0, 0.32), CM.white);
    shellTop.position.y = 0.135; shellTop.castShadow = true; head.add(shellTop);
    for (const sx of [-1, 1]) {
      const pod = cy(0.058, 0.058, 0.075, CM.metal, sx * 0.255, 0.14, 0.0, 14); pod.rotation.z = Math.PI / 2; head.add(pod);
      const podRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 6, 14), CM.accent); podRing.rotation.y = Math.PI / 2; podRing.position.set(sx * 0.295, 0.14, 0); head.add(podRing);
    }
    head.add(bx(0.19, 0.055, 0.12, CM.white, 0, -0.052, 0.12));
    // HUD projection inside visor
    const hudRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.0045, 6, 44), CM.hudBlue); hudRing.position.set(0, 0.145, 0.185); hudRing.rotation.x = -0.1; head.add(hudRing);
    head.add(bx(0.075, 0.008, 0.004, CM.hudBlue, -0.085, 0.20, 0.21));
    head.add(bx(0.055, 0.008, 0.004, CM.hudAmber, 0.095, 0.19, 0.21));
    head.add(bx(0.11, 0.006, 0.004, CM.hudBlue, 0.06, 0.085, 0.225));
    head.add(bx(0.05, 0.006, 0.004, CM.hudAmber, -0.09, 0.10, 0.222));
  } else {
    // Hab helmet: white shell with opaque dark visor
    const hs = sp(0.25, CM.white, 0, 0.14, 0, 1, 1.02, 1.02); head.add(hs);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.258, 22, 14, Math.PI / 2 - 0.82, 1.64, 0.82, 0.72), CM.visor);
    visor.position.y = 0.14; head.add(visor);
    head.add(bx(0.17, 0.09, 0.1, CM.white, 0, 0.0, 0.14));
    head.add(cy(0.165, 0.18, 0.08, CM.dark, 0, 0.0, 0, 18));
    for (const sx of [-1, 1]) head.add(sp(0.045, CM.metal, sx * 0.24, 0.14, 0.02));
  }

  // ---------------- legs ----------------
  const mkLeg = (side) => {
    const leg = new THREE.Group(); leg.position.set(side * 0.145, 0.96, 0); body.add(leg);
    leg.add(sp(0.12, CM.joint, 0, 0, 0));
    leg.add(cy(0.118, 0.105, 0.42, limbMat, 0, -0.22, 0, 16));
    if (isEva) leg.add(bx(0.2, 0.3, 0.09, CM.white, side * 0.01, -0.21, 0.075));
    else for (let i = 0; i < 6; i++) leg.add(bx(0.035, 0.02, 0.05, CM.dark, side * 0.115, -0.08 - i * 0.055, 0.03));
    // knee
    leg.add(sp(0.1, CM.joint, 0, -0.44, 0));
    if (isEva) leg.add(bx(0.18, 0.17, 0.12, CM.white, 0, -0.44, 0.07));
    const shin = new THREE.Group(); shin.position.set(0, -0.44, 0); leg.add(shin);
    shin.add(cy(0.1, 0.09, 0.42, limbMat, 0, -0.21, 0, 16));
    if (isEva) shin.add(bx(0.18, 0.3, 0.09, CM.white, 0, -0.2, 0.07));
    else {
      for (let i = 0; i < 5; i++) shin.add(bx(0.035, 0.02, 0.05, CM.dark, side * 0.1, -0.06 - i * 0.06, 0.02));
      shin.add(cy(0.095, 0.09, 0.26, CM.rubber, 0, -0.37, 0, 16)); // black boot shaft
    }
    // boot
    shin.add(bx(0.2, 0.15, 0.32, isEva ? CM.white : CM.rubber, 0, -0.455, 0.05));
    shin.add(bx(0.21, 0.06, 0.33, CM.rubber, 0, -0.51, 0.05));
    if (isEva) shin.add(bx(0.16, 0.05, 0.06, CM.joint, 0, -0.42, 0.14));
    return { leg, shin };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  parts.legL = legL.leg; parts.legR = legR.leg; parts.shinL = legL.shin; parts.shinR = legR.shin;

  // static pose defaults
  parts.armL.rotation.z = 0.07; parts.armR.rotation.z = -0.07;
  parts.foreL.rotation.x = -0.12; parts.foreR.rotation.x = -0.12;

  let phase = Math.random() * 6.28, idleT = Math.random() * 10;
  let visorGlow = null;
  if (isEva) {
    visorGlow = sp(0.24, new THREE.MeshBasicMaterial({ color: 0x4fc8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.135, 0.03);
    head.add(visorGlow); parts.visorGlow = visorGlow;
  }

  function update(dt, st = {}) {
    const speed = st.speed || 0;
    const moving = speed > 0.12;
    idleT += dt;
    if (moving) phase += dt * (2.4 + speed * 1.55);
    const norm = Math.min(1, speed / 5.6);
    const amp = moving ? (0.32 + norm * 0.5) : 0;
    const sw = Math.sin(phase), cw = Math.cos(phase);
    if (st.grounded === false) {
      // floaty Mars jump pose
      parts.legL.rotation.x += (-0.32 - parts.legL.rotation.x) * Math.min(1, dt * 8);
      parts.legR.rotation.x += (0.24 - parts.legR.rotation.x) * Math.min(1, dt * 8);
      parts.shinL.rotation.x += (0.55 - parts.shinL.rotation.x) * Math.min(1, dt * 8);
      parts.shinR.rotation.x += (0.3 - parts.shinR.rotation.x) * Math.min(1, dt * 8);
      parts.armL.rotation.x += (-0.55 - parts.armL.rotation.x) * Math.min(1, dt * 6);
      parts.armR.rotation.x += (-0.55 - parts.armR.rotation.x) * Math.min(1, dt * 6);
      parts.body.position.y += (0.05 - parts.body.position.y) * Math.min(1, dt * 6);
    } else if (st.crouch) {
      parts.legL.rotation.x += (-0.85 - parts.legL.rotation.x) * Math.min(1, dt * 10);
      parts.legR.rotation.x += (-0.85 - parts.legR.rotation.x) * Math.min(1, dt * 10);
      parts.shinL.rotation.x += (1.25 - parts.shinL.rotation.x) * Math.min(1, dt * 10);
      parts.shinR.rotation.x += (1.25 - parts.shinR.rotation.x) * Math.min(1, dt * 10);
      parts.armL.rotation.x += (-0.4 - parts.armL.rotation.x) * Math.min(1, dt * 8);
      parts.armR.rotation.x += (-0.4 - parts.armR.rotation.x) * Math.min(1, dt * 8);
      parts.body.position.y += (-0.26 - parts.body.position.y) * Math.min(1, dt * 10);
    } else {
      parts.legL.rotation.x = sw * amp;
      parts.legR.rotation.x = -sw * amp;
      parts.shinL.rotation.x = Math.max(0, Math.sin(phase - 0.7)) * amp * 1.15;
      parts.shinR.rotation.x = Math.max(0, Math.sin(phase + Math.PI - 0.7)) * amp * 1.15;
      parts.armL.rotation.x = -sw * amp * 0.78 + (moving ? 0 : Math.sin(idleT * 1.3) * 0.03);
      parts.armR.rotation.x = sw * amp * 0.78 + (moving ? 0 : Math.sin(idleT * 1.3 + 1) * 0.03);
      parts.foreL.rotation.x = -0.12 - Math.max(0, -sw) * amp * 0.5;
      parts.foreR.rotation.x = -0.12 - Math.max(0, sw) * amp * 0.5;
      parts.body.position.y += ((moving ? Math.abs(cw) * 0.035 * amp : Math.sin(idleT * 1.4) * 0.006) - parts.body.position.y) * Math.min(1, dt * 10);
    }
    if (parts.torso) parts.torso.scale.y = 1 + Math.sin(idleT * 1.5) * 0.008;
  }

  return { group: root, parts, update, suit };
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
    this.camera.position.set(0, 1.15, 4.9);
    this.camera.lookAt(0, 1.12, 0);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a2218, 1.25); this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(2.2, 3.4, 3.2); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x66c8ff, 1.9); rim.position.set(-2.6, 2.4, -2.2); this.scene.add(rim);
    const fill = new THREE.PointLight(0xffb060, 6, 8, 2); fill.position.set(-1.5, 1.2, 2); this.scene.add(fill);
    // pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.7, roughness: 0.35 }));
    ped.position.y = 0.02; this.scene.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: 0x66dcff }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.085; this.scene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: 0x2a6f8f }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.02; this.scene.add(ring2);
    // glow disc under feet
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
    const CM = createCrewMaterials(this.M, crew.accent, this.alphaMask);
    this.model = buildAstronaut(this.M, CM, faceTex, suit);
    this.model.group.rotation.y = 0;
    this.pivot.add(this.model.group);
    // face the camera: model faces +Z, camera sits at +Z; gently oscillate around the front view
    this.userRot = 0; this.autoRot = 0; this._t = 0;
    this.pivot.rotation.y = 0;
  }
  setZoom(z) { this.zoomTarget = z ? 2.05 : 1; }
  toggleZoom() { this.zoomTarget = this.zoomTarget > 1.4 ? 1 : 2.05; }
  render(dt) {
    this._t += dt;
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 7);
    const z = this.zoom;
    this.camera.position.set(0, 1.15 + (z - 1) * 0.94, 4.9 / z);
    this.camera.lookAt(0, 1.12 + (z - 1) * 0.88, 0);
    if (this.model) {
      this.pivot.rotation.y = this.userRot + Math.sin(this._t * (this.zoomTarget > 1.4 ? 0.35 : 0.55)) * (this.zoomTarget > 1.4 ? 0.28 : 0.55) + 0.12;
      // idle breathing pose
      this.model.update(dt, { speed: 0, grounded: true });
      this.model.parts.head.rotation.y = Math.sin(this._t * 0.6) * 0.12;
    }
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    try { this.renderer.dispose(); } catch (e) { /* noop */ }
    try { this.renderer.forceContextLoss(); } catch (e) { /* noop */ }
  }
}
