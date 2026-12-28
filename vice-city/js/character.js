// SUNSET VICE — stylized 3D player character
// Reference sheet: MA-1 bomber (washed black, open silver zip, left sleeve utility pocket, ribbed hem/cuffs),
// heather grey hoodie + white tee peeks, washed-black straight jeans, off-white low-top sneakers, left wristwatch,
// layered wavy chestnut hair, clean sculpted stylized face (no photo textures).
import * as THREE from '../vendor/three.module.min.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 16, 12);
const UNIT_SPHERE_LO = new THREE.SphereGeometry(1, 12, 10);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function canvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } else { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function makeFabricTextures() {
  const rnd = (() => { let a = 987654321; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const heather = canvasTex(64, 64, (g) => {
    g.fillStyle = '#86878c'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1800; i++) {
      const v = 105 + Math.floor(rnd() * 64);
      g.fillStyle = `rgba(${v},${v},${v + 3},${0.22 + rnd() * 0.32})`;
      g.fillRect(rnd() * 64, rnd() * 64, 1.3, 1.9);
    }
  });
  const denim = canvasTex(128, 128, (g) => {
    g.fillStyle = '#272931'; g.fillRect(0, 0, 128, 128);
    // very subtle twill (kept low-contrast so legs read as washed black denim, not corduroy)
    for (let x = 0; x < 128; x += 3) { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(x, 0, 1, 128); }
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(190,195,210,0.055)' : 'rgba(0,0,0,0.12)';
      g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 1.5, 1.2);
    }
    // thigh fade wash (soft light stripes)
    const grd = g.createLinearGradient(0, 0, 128, 0);
    grd.addColorStop(0, 'rgba(160,165,182,0)'); grd.addColorStop(0.42, 'rgba(160,165,182,0.12)');
    grd.addColorStop(0.58, 'rgba(160,165,182,0.12)'); grd.addColorStop(1, 'rgba(160,165,182,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
  const rib = canvasTex(32, 32, (g) => {
    g.fillStyle = '#1a1c22'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) {
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x, 0, 1.3, 32);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 2, 0, 1.4, 32);
    }
  });
  const ribGray = canvasTex(32, 32, (g) => {
    g.fillStyle = '#797a80'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) {
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 0, 1.2, 32);
      g.fillStyle = 'rgba(0,0,0,0.26)'; g.fillRect(x + 2, 0, 1.2, 32);
    }
  });
  const jacket = canvasTex(64, 64, (g) => {
    g.fillStyle = '#24262d'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1200; i++) {
      const v = 22 + Math.floor(rnd() * 30);
      g.fillStyle = `rgba(${v},${v + 1},${v + 6},${0.22 + rnd() * 0.22})`;
      g.fillRect(rnd() * 64, rnd() * 64, 1.5, 1.1);
    }
  });
  const blob = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }, { repeat: false, srgb: false });
  return { heather, denim, rib, ribGray, jacket, blob };
}

function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz, 'YXZ');
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}
function addBeam(parent, p1, p2, width, depth, mat, geo = UNIT_BOX) {
  const a = new THREE.Vector3(p1[0], p1[1], p1[2]), b = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
  m.scale.set(width, len, depth);
  parent.add(m);
  return m;
}

// smooth lofted tube from elliptical rings [{y, rx, rz, cx, cz}] (bottom -> top)
function buildLoft(rings, segs, opts = {}) {
  const open = !!opts.open, gap = opts.gap || 0;
  const pos = [], uv = [], idx = [];
  const nR = rings.length, row = segs + 1;
  for (let i = 0; i < nR; i++) {
    const r = rings[i];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const phi = open ? gap + (Math.PI * 2 - 2 * gap) * t : Math.PI + Math.PI * 2 * t;
      const x = (r.cx || 0) + r.rx * Math.sin(phi);
      const z = (r.cz || 0) + r.rz * Math.cos(phi);
      pos.push(x, r.y, z);
      uv.push(t * (opts.uvU || 1), (i / (nR - 1)) * (opts.uvV || 1));
    }
  }
  for (let i = 0; i < nR - 1; i++) for (let k = 0; k < segs; k++) {
    const a = i * row + k, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!open) {
    const n = g.attributes.normal;
    for (let i = 0; i < nR; i++) { const a = i * row, b = i * row + segs; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); }
  }
  return g;
}

// ============================================================ Player character
export function createPlayerCharacter() {
  const T = makeFabricTextures();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    jacket: std({ color: 0xffffff, map: T.jacket, roughness: 0.52, metalness: 0.12, envMapIntensity: 0.85, side: THREE.DoubleSide }),
    jacketSolid: std({ color: 0x262830, roughness: 0.54, metalness: 0.12, envMapIntensity: 0.8 }),
    jacketTrim: std({ map: T.rib, color: 0xffffff, roughness: 0.82, metalness: 0.03, side: THREE.DoubleSide }),
    pocket: std({ color: 0x2c2e37, roughness: 0.55, metalness: 0.1 }),
    zipper: std({ color: 0xc9ced9, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.25 }),
    silver: std({ color: 0xd2d7e2, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.3 }),
    seamDark: std({ color: 0x111217, roughness: 0.7, metalness: 0.05 }),
    hoodie: std({ map: T.heather, color: 0xffffff, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.35, side: THREE.DoubleSide }),
    hoodieRib: std({ map: T.ribGray, color: 0xffffff, roughness: 0.92, metalness: 0.0 }),
    cord: std({ color: 0xd0cec9, roughness: 0.85 }),
    tee: std({ color: 0xece9e3, roughness: 0.92, metalness: 0.0 }),
    denim: std({ map: T.denim, color: 0xffffff, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.4 }),
    denimDark: std({ color: 0x1e2027, roughness: 0.92, metalness: 0.01 }),
    denimSeam: std({ color: 0x131418, roughness: 0.92 }),
    stitch: std({ color: 0x4d4f5b, roughness: 0.9 }),
    shoe: std({ color: 0xf0ece3, roughness: 0.66, metalness: 0.02 }),
    shoeAccent: std({ color: 0x797b84, roughness: 0.62, metalness: 0.04 }),
    sole: std({ color: 0xdcd7cd, roughness: 0.72 }),
    soleDark: std({ color: 0x85858d, roughness: 0.8 }),
    lace: std({ color: 0xfbf9f4, roughness: 0.88 }),
    skin: std({ color: 0xdfa987, roughness: 0.64, metalness: 0.0, envMapIntensity: 0.4 }),
    skinShade: std({ color: 0xcc9474, roughness: 0.7 }),
    lip: std({ color: 0xb28a7f, roughness: 0.6 }),
    lipLower: std({ color: 0xba9489, roughness: 0.6 }),
    mouthLine: std({ color: 0x7c4a43, roughness: 0.75 }),
    brow: std({ color: 0x3b261a, roughness: 0.75 }),
    eyeWhite: std({ color: 0xf1ece5, roughness: 0.32 }),
    iris: std({ color: 0x4a2e1d, roughness: 0.28 }),
    pupil: std({ color: 0x0c0806, roughness: 0.2 }),
    catch: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    watch: std({ color: 0x17181d, roughness: 0.35, metalness: 0.7, envMapIntensity: 1.0 }),
    watchFace: std({ color: 0x0c0e14, roughness: 0.15, metalness: 0.6 }),
    watchMark: new THREE.MeshBasicMaterial({ color: 0xe2e8f4, toneMapped: false }),
    hair: [
      std({ color: 0x432b1e, roughness: 0.52, metalness: 0.05, envMapIntensity: 0.5 }),
      std({ color: 0x553725, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.55 }),
      std({ color: 0x68452c, roughness: 0.48, metalness: 0.06, envMapIntensity: 0.6 }),
      std({ color: 0x7d5535, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.65 }),
    ],
  };

  const root = new THREE.Group(); root.name = 'playerCharacter';
  const model = new THREE.Group(); root.add(model);
  model.scale.setScalar(0.97); // final height ≈ 1.86 m (tall, slim)

  const blob = addContactShadow(model, 1.24, 1.02, 0.02, 0.72);

  // ---------------- Legs (pivot at hips y=1.005)
  const hipX = 0.090, hipY = 1.005, upperLen = 0.465, lowerLen = 0.425;
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    // upper leg: straight-cut washed black denim (smooth cylinder, no pinched capsule ends)
    add(hip, new THREE.CylinderGeometry(0.082, 0.071, upperLen, 20, 1, false), mats.denim, 0, -upperLen / 2, 0);
    const knee = new THREE.Group(); knee.position.set(0, -upperLen, 0); hip.add(knee);
    // knee joint ball (matches cylinder radii -> zero gap, smooth bend)
    add(knee, UNIT_SPHERE, mats.denim, 0, 0, 0, 0, 0, 0, 0.072, 0.074, 0.072);
    // lower leg
    add(knee, new THREE.CylinderGeometry(0.071, 0.062, lowerLen, 20, 1, false), mats.denim, 0, -lowerLen / 2, 0);
    // straight-leg hem resting on the sneaker
    add(knee, new THREE.CylinderGeometry(0.063, 0.072, 0.060, 20), mats.denimDark, 0, -0.409, 0);

    // ---- off-white low-top sneaker (sole bottom at y = 0)
    const foot = new THREE.Group(); foot.position.set(0, -lowerLen, 0); knee.add(foot); // world y ≈ 0.115
    add(foot, UNIT_BOX, mats.sole, 0, -0.099, 0.055, 0, 0, 0, 0.108, 0.030, 0.298);
    add(foot, UNIT_BOX, mats.soleDark, 0, -0.111, 0.055, 0, 0, 0, 0.111, 0.008, 0.302);
    add(foot, UNIT_BOX, mats.shoe, 0, -0.058, 0.036, 0, 0, 0, 0.104, 0.064, 0.236);
    add(foot, UNIT_SPHERE, mats.shoe, 0, -0.058, 0.154, 0, 0, 0, 0.050, 0.032, 0.060); // toe cap
    add(foot, UNIT_BOX, mats.shoe, 0, -0.056, -0.065, 0, 0, 0, 0.101, 0.068, 0.060); // heel counter
    add(foot, new THREE.CylinderGeometry(0.047, 0.052, 0.048, 12), mats.shoe, 0, -0.024, -0.032, 0.12, 0, 0); // padded collar
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.012, -0.094, 0.15, 0, 0, 0.038, 0.024, 0.010); // heel tab
    // side curve accents (dark grey swoosh-like curve)
    for (const sx of [1, -1]) {
      const sw = add(foot, new THREE.TorusGeometry(0.042, 0.0080, 6, 12, Math.PI * 1.02), mats.shoeAccent, sx * 0.0535, -0.055, 0.028, 0, Math.PI / 2, sx * -0.6);
      sw.scale.set(1, 0.72, 1);
    }
    // tongue + laces + toe stitching
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.014, -0.002, 0, 0, 0, 0.058, 0.014, 0.072);
    for (let k = 0; k < 4; k++) add(foot, UNIT_BOX, mats.lace, 0, -0.006, -0.012 + k * 0.025, 0.24, 0, 0, 0.066, 0.007, 0.012);
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.060, 0.196, 0, 0, 0, 0.044, 0.004, 0.010);
    add(foot, UNIT_BOX, mats.shoeAccent, 0, -0.1135, 0.055, 0, 0, 0, 0.112, 0.003, 0.304);

    legs[key] = { hip, knee, foot };
  }

  // ---------------- Pelvis / washed black jeans
  const pelvisRings = [
    { y: 0.955, rx: 0.142, rz: 0.090 }, { y: 0.990, rx: 0.160, rz: 0.103 },
    { y: 1.030, rx: 0.166, rz: 0.106 }, { y: 1.070, rx: 0.157, rz: 0.101 }, { y: 1.105, rx: 0.148, rz: 0.096 },
  ];
  add(model, buildLoft(pelvisRings, 20, { uvU: 2, uvV: 1 }), mats.denim, 0, 0, 0);
  // waistband
  add(model, new THREE.CylinderGeometry(0.152, 0.161, 0.045, 20, 1, true), mats.denimDark, 0, 1.082, 0, 0, 0, 0, 1.0, 1, 0.655);
  // belt loops
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.denimDark, sx * 0.095, 1.076, 0.098, 0, sx * 0.25, 0, 0.014, 0.055, 0.010);
    add(model, UNIT_BOX, mats.denimDark, sx * 0.095, 1.076, -0.098, 0, sx * -0.25, 0, 0.014, 0.055, 0.010);
    add(model, UNIT_BOX, mats.denimDark, sx * 0.150, 1.074, 0, 0, 0, 0, 0.010, 0.055, 0.014);
  }
  // fly seam + button
  add(model, UNIT_BOX, mats.denimSeam, 0, 1.005, 0.108, 0.10, 0, 0, 0.010, 0.115, 0.010);
  add(model, new THREE.CylinderGeometry(0.0105, 0.0105, 0.007, 12), mats.silver, 0, 1.066, 0.106, Math.PI / 2 - 0.14, 0, 0);
  // jeans pockets (flat, flush with the denim)
  for (const sx of [1, -1]) {
    // subtle front pocket panel on the hip curve
    add(model, UNIT_BOX, mats.denimDark, sx * 0.118, 1.002, 0.082, 0.10, sx * 0.62, sx * 0.42, 0.070, 0.086, 0.005);
    // back pockets
    add(model, UNIT_BOX, mats.denimDark, sx * 0.080, 1.000, -0.100, 0.08, sx * -0.22, 0, 0.092, 0.092, 0.008);
    add(model, UNIT_BOX, mats.stitch, sx * 0.080, 1.042, -0.103, 0.08, sx * -0.22, 0, 0.092, 0.004, 0.004);
    add(model, UNIT_BOX, mats.stitch, sx * 0.080, 0.958, -0.103, 0.08, sx * -0.22, 0, 0.092, 0.004, 0.004);
  }
  // ---------------- Body group (pivot at waist y = 1.07)
  const BODY_Y = 1.07;
  const body = new THREE.Group(); body.position.set(0, BODY_Y, 0); model.add(body);
  const ly = (worldY) => worldY - BODY_Y;

  // White tee peeking below the hoodie
  const teeRings = [
    { y: ly(0.995), rx: 0.146, rz: 0.096 }, { y: ly(1.035), rx: 0.150, rz: 0.098 }, { y: ly(1.065), rx: 0.149, rz: 0.098 },
  ];
  add(body, buildLoft(teeRings, 20, { uvU: 1, uvV: 1 }), mats.tee, 0, 0, 0);

  // Heather grey hoodie torso (smooth tailored loft)
  const hoodieRings = [
    { y: ly(1.025), rx: 0.148, rz: 0.097 },
    { y: ly(1.095), rx: 0.155, rz: 0.101 },
    { y: ly(1.20), rx: 0.165, rz: 0.107 },
    { y: ly(1.33), rx: 0.177, rz: 0.113 },
    { y: ly(1.45), rx: 0.184, rz: 0.116 },
    { y: ly(1.535), rx: 0.176, rz: 0.110 },
    { y: ly(1.585), rx: 0.138, rz: 0.092 },
    { y: ly(1.615), rx: 0.092, rz: 0.074 },
  ];
  add(body, buildLoft(hoodieRings, 24, { uvU: 2, uvV: 2.6 }), mats.hoodie, 0, 0, 0);
  // hoodie ribbed waistband (visible at hem / front opening)
  const hrRings = [
    { y: ly(1.022), rx: 0.151, rz: 0.099 }, { y: ly(1.065), rx: 0.155, rz: 0.101 }, { y: ly(1.085), rx: 0.151, rz: 0.098 },
  ];
  add(body, buildLoft(hrRings, 24, { uvU: 4, uvV: 1 }), mats.hoodieRib, 0, 0, 0);

  // White tee crew collar
  add(body, new THREE.TorusGeometry(0.055, 0.010, 8, 20), mats.tee, 0, ly(1.604), 0.014, Math.PI / 2 - 0.08, 0, 0);
  // neck, slim & slightly overlapped into jaw/hoodie
  add(body, new THREE.CylinderGeometry(0.046, 0.052, 0.145, 16), mats.skin, 0, ly(1.622), 0.006);

  // ---- MA-1 bomber shell (open front, partial loft)
  const GAP = 0.345;
  const shellRings = [
    { y: ly(1.105), rx: 0.187, rz: 0.121 },
    { y: ly(1.165), rx: 0.193, rz: 0.125 },
    { y: ly(1.28), rx: 0.203, rz: 0.131 },
    { y: ly(1.40), rx: 0.214, rz: 0.136 },
    { y: ly(1.475), rx: 0.218, rz: 0.136 },
    { y: ly(1.525), rx: 0.211, rz: 0.128 },
    { y: ly(1.565), rx: 0.172, rz: 0.108 },
    { y: ly(1.598), rx: 0.096, rz: 0.082 },
  ];
  add(body, buildLoft(shellRings, 34, { open: true, gap: GAP, uvU: 3.2, uvV: 2.2 }), mats.jacket, 0, 0, 0);
  // ribbed bomber hem (partial, matching open zip)
  const hemRings = [
    { y: ly(1.055), rx: 0.181, rz: 0.118 }, { y: ly(1.085), rx: 0.186, rz: 0.121 }, { y: ly(1.112), rx: 0.185, rz: 0.120 },
  ];
  add(body, buildLoft(hemRings, 30, { open: true, gap: 0.375, uvU: 5, uvV: 1 }), mats.jacketTrim, 0, 0, 0);

  // helper: point on the jacket shell surface at world y and angle phi
  function shellPoint(worldY, phi) {
    const w = worldY - BODY_Y;
    let a = shellRings[0], b = shellRings[shellRings.length - 1];
    for (let i = 0; i < shellRings.length - 1; i++) {
      if (w >= shellRings[i].y && w <= shellRings[i + 1].y) { a = shellRings[i]; b = shellRings[i + 1]; break; }
    }
    const t = b.y === a.y ? 0 : Math.max(0, Math.min(1, (w - a.y) / (b.y - a.y)));
    const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
    return [rx * Math.sin(phi), w, rz * Math.cos(phi)];
  }
  // Silver zipper tracks following the open front edges + pulls
  for (const sideSign of [1, -1]) {
    const phi = sideSign === 1 ? GAP : Math.PI * 2 - GAP;
    const ys = [1.112, 1.20, 1.30, 1.40, 1.49, 1.56, 1.588];
    for (let i = 0; i < ys.length - 1; i++) {
      const p1 = shellPoint(ys[i], phi), p2 = shellPoint(ys[i + 1], phi);
      // dark seam behind + bright metallic zip track
      addBeam(body, [p1[0] * 0.995, p1[1], p1[2] - 0.004], [p2[0] * 0.995, p2[1], p2[2] - 0.004], 0.016, 0.009, mats.seamDark);
      addBeam(body, [p1[0], p1[1], p1[2] + 0.004], [p2[0], p2[1], p2[2] + 0.004], 0.0085, 0.012, mats.zipper);
    }
    const pe = shellPoint(1.115, phi);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.003, pe[1] - 0.012, pe[2] + 0.014, 0, 0, sideSign * 0.1, 0.016, 0.040, 0.012);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.003, pe[1] - 0.040, pe[2] + 0.016, 0.25, 0, 0, 0.012, 0.016, 0.010);
  }
  // Diagonal slash pockets on the front panels
  for (const sx of [1, -1]) {
    const pA = shellPoint(1.265, sx * 0.72), pB = shellPoint(1.155, sx * 0.98);
    addBeam(body, [pA[0], pA[1], pA[2] + 0.004], [pB[0], pB[1], pB[2] + 0.004], 0.014, 0.010, mats.seamDark);
    const sA = shellPoint(1.252, sx * 0.74);
    add(body, UNIT_BOX, mats.silver, sA[0], sA[1], sA[2] + 0.010, 0, sx * 0.5, sx * 0.5, 0.006, 0.016, 0.006);
  }
  // shoulder caps: none — the tailored shell + sleeve heads already form a smooth bomber shoulder line

  // ---- Hood resting behind the neck (heather grey) + inner hoodie collar
  add(body, UNIT_SPHERE, mats.hoodie, 0, ly(1.592), -0.104, -0.22, 0, 0, 0.132, 0.078, 0.070);
  add(body, UNIT_SPHERE, std({ color: 0x5c5d63, roughness: 0.95 }), 0, ly(1.608), -0.070, 0, 0, 0, 0.088, 0.030, 0.042);
  // open hood ring around the back & sides of the neck
  const hoodRings = [
    { y: ly(1.560), rx: 0.118, rz: 0.106 },
    { y: ly(1.605), rx: 0.108, rz: 0.098 },
    { y: ly(1.648), rx: 0.091, rz: 0.086 },
  ];
  add(body, buildLoft(hoodRings, 22, { open: true, gap: 0.92, uvU: 2, uvV: 1 }), mats.hoodie, 0, 0, 0);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.hoodie, sx * 0.085, ly(1.590), -0.025, 0.12, 0, sx * -0.35, 0.032, 0.048, 0.042);
  // hoodie drawstrings with silver aglets
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.037, ly(1.555), 0.114], [sx * 0.043, ly(1.325), 0.122], 0.008, 0.008, mats.cord, new THREE.CylinderGeometry(0.0042, 0.0042, 1, 8));
    add(body, new THREE.CylinderGeometry(0.006, 0.006, 0.022, 8), mats.silver, sx * 0.043, ly(1.318), 0.122);
    add(body, new THREE.TorusGeometry(0.011, 0.0036, 6, 10), mats.cord, sx * 0.036, ly(1.566), 0.108, 0.3, 0, 0);
  }

  // ---------------- Arms (smooth tailored sleeves with joint balls -> zero gaps)
  const arms = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.174, ly(1.492), 0); body.add(shoulder);
    // upper sleeve — nearly flat top tucked under the jacket shoulder line (no shoulder ball)
    add(shoulder, new THREE.CylinderGeometry(0.056, 0.052, 0.34, 18), mats.jacketSolid, 0, -0.158, 0);
    add(shoulder, new THREE.SphereGeometry(0.056, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.jacketSolid, 0, 0.004, 0, 0, 0, 0, 1, 0.22, 1.02);
    // Left upper-arm utility zip pocket (outer side +X)
    if (side === 1) {
      add(shoulder, UNIT_BOX, mats.pocket, 0.056, -0.118, 0.006, 0, 0.10, 0, 0.018, 0.104, 0.074);
      add(shoulder, UNIT_BOX, mats.jacketSolid, 0.058, -0.170, 0.006, 0, 0.10, 0, 0.016, 0.012, 0.074);
      add(shoulder, UNIT_BOX, mats.zipper, 0.0665, -0.118, 0.013, 0, 0.10, 0, 0.006, 0.092, 0.009);
      add(shoulder, UNIT_BOX, mats.silver, 0.0675, -0.160, 0.014, 0, 0.10, 0, 0.010, 0.020, 0.009);
    }
    // elbow joint
    const elbow = new THREE.Group(); elbow.position.set(0, -0.34, 0); shoulder.add(elbow);
    add(elbow, UNIT_SPHERE, mats.jacketSolid, 0, 0, 0, 0, 0, 0, 0.0555, 0.058, 0.0555);
    // forearm sleeve
    add(elbow, new THREE.CylinderGeometry(0.055, 0.049, 0.30, 18), mats.jacketSolid, 0, -0.15, 0);
    // ribbed cuff
    add(elbow, new THREE.CylinderGeometry(0.050, 0.055, 0.055, 16), mats.jacketTrim, 0, -0.305, 0);
    // wristwatch (left wrist, just below cuff)
    if (side === 1) {
      const wg = new THREE.Group(); wg.position.set(0.008, -0.347, 0.0); elbow.add(wg);
      add(wg, new THREE.CylinderGeometry(0.049, 0.050, 0.026, 18, 1, true), mats.watch, 0, 0, 0);
      add(wg, new THREE.CylinderGeometry(0.028, 0.028, 0.011, 20), mats.watch, 0.0445, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.032, 0.032, 0.007, 20), mats.silver, 0.050, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.0255, 0.0255, 0.008, 20), mats.watchFace, 0.0522, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, UNIT_BOX, mats.watchMark, 0.0568, 0.007, 0.004, 0, 0, 0.5, 0.0025, 0.018, 0.0032);
      add(wg, UNIT_BOX, mats.watchMark, 0.0568, 0.010, 0.010, 0.95, 0, 0, 0.0025, 0.012, 0.0032);
      for (let h = 0; h < 4; h++) {
        const a = h * Math.PI / 2;
        add(wg, UNIT_BOX, mats.watchMark, 0.0562, Math.sin(a) * 0.020, 0.004 + Math.cos(a) * 0.020, 0, 0, 0, 0.0025, 0.005, 0.005);
      }
      add(wg, UNIT_BOX, mats.watch, 0.0535, 0.032, 0.004, 0, 0, 0, 0.012, 0.014, 0.010);
      add(wg, UNIT_BOX, mats.watch, 0.0535, -0.033, 0.004, 0, 0, 0, 0.012, 0.014, 0.010);
    }
    // hand (palm + fingers + thumb)
    const hand = new THREE.Group(); hand.position.set(0, -0.318, 0); elbow.add(hand);
    add(hand, UNIT_SPHERE, mats.skin, 0, -0.042, 0.002, 0.04, 0, 0, 0.034, 0.047, 0.021);
    const fingerDefs = [
      [-0.0235, -0.096, 0.0092, 0.034, 0.36], [-0.008, -0.103, 0.0098, 0.041, 0.25],
      [0.0085, -0.101, 0.0098, 0.040, 0.25], [0.0235, -0.092, 0.0090, 0.034, 0.38],
    ];
    for (const [fx, fy, fr, fl, curl] of fingerDefs) {
      add(hand, new THREE.CapsuleGeometry(fr, fl, 4, 8), mats.skin, fx * side, fy, 0.007, -curl, 0, 0);
    }
    add(hand, new THREE.CapsuleGeometry(0.0105, 0.026, 4, 8), mats.skin, -side * 0.031, -0.052, 0.013, 0.15, 0, side * 0.72);
    // wrist skin fill overlapping the cuff (no gap)
    add(hand, UNIT_SPHERE, mats.skin, 0, 0.006, 0, 0, 0, 0, 0.032, 0.030, 0.032);
    arms[key] = { shoulder, elbow, hand };
  }

  // ---------------- Head (single smooth sculpted head loft + natural features)
  const head = new THREE.Group(); head.position.set(0, ly(1.665), 0.008); body.add(head);
  const headRings = [
    { y: -0.045, rx: 0.032, rz: 0.032, cz: 0.024 },
    { y: -0.032, rx: 0.050, rz: 0.052, cz: 0.016 },
    { y: -0.008, rx: 0.064, rz: 0.069, cz: 0.009 },
    { y: 0.018, rx: 0.073, rz: 0.080, cz: 0.005 },
    { y: 0.055, rx: 0.080, rz: 0.091, cz: 0.002 },
    { y: 0.092, rx: 0.086, rz: 0.100, cz: 0.000 },
    { y: 0.130, rx: 0.084, rz: 0.098, cz: -0.002 },
    { y: 0.165, rx: 0.074, rz: 0.088, cz: -0.004 },
    { y: 0.195, rx: 0.056, rz: 0.068, cz: -0.006 },
    { y: 0.218, rx: 0.028, rz: 0.034, cz: -0.008 },
    { y: 0.227, rx: 0.004, rz: 0.006, cz: -0.008 },
  ];
  add(head, buildLoft(headRings, 30, { uvU: 1, uvV: 1 }), mats.skin, 0, 0, 0);
  for (const sx of [1, -1]) {
    // ears
    add(head, UNIT_SPHERE, mats.skin, sx * 0.085, 0.088, -0.010, 0.05, 0, sx * -0.12, 0.013, 0.025, 0.019);
    add(head, UNIT_SPHERE, mats.skinShade, sx * 0.090, 0.088, -0.006, 0, 0, 0, 0.005, 0.014, 0.010);
  }
  // brow ridge (subtle)
  add(head, UNIT_SPHERE, mats.skinShade, 0, 0.122, 0.076, 0, 0, 0, 0.070, 0.008, 0.020);
  // nose: slim bridge, refined tip, nostril wings
  add(head, new THREE.CapsuleGeometry(0.0078, 0.030, 4, 10), mats.skin, 0, 0.096, 0.092, -0.18, 0, 0, 1.0, 1.0, 0.95);
  add(head, UNIT_SPHERE, mats.skin, 0, 0.061, 0.1025, 0, 0, 0, 0.0115, 0.0098, 0.0125);
  for (const sx of [1, -1]) {
    add(head, UNIT_SPHERE, mats.skin, sx * 0.0110, 0.0550, 0.0955, 0, 0, 0, 0.0080, 0.0072, 0.0088);
    add(head, UNIT_SPHERE, mats.mouthLine, sx * 0.0064, 0.0490, 0.1055, 0, 0, 0, 0.0030, 0.0025, 0.0024);
  }
  // eyebrows (defined, straight, natural angle)
  for (const sx of [1, -1]) {
    add(head, UNIT_BOX, mats.brow, sx * 0.040, 0.1095, 0.0922, 0.12, sx * -0.30, sx * 0.06, 0.047, 0.0062, 0.0085);
    add(head, UNIT_SPHERE, mats.brow, sx * 0.0170, 0.1068, 0.0962, 0, 0, 0, 0.0080, 0.0052, 0.0065);
  }
  // eyes
  for (const sx of [1, -1]) {
    add(head, UNIT_SPHERE, mats.eyeWhite, sx * 0.036, 0.0905, 0.0892, 0, 0, 0, 0.0180, 0.0105, 0.0085);
    add(head, UNIT_SPHERE, mats.iris, sx * 0.036, 0.0905, 0.0952, 0, 0, 0, 0.0080, 0.0080, 0.0038);
    add(head, UNIT_SPHERE, mats.pupil, sx * 0.036, 0.0905, 0.0982, 0, 0, 0, 0.0037, 0.0037, 0.0018);
    add(head, UNIT_SPHERE, mats.catch, sx * 0.036 + 0.003, 0.0935, 0.0999, 0, 0, 0, 0.0018, 0.0018, 0.0011);
    // upper lash line (slightly hooded) + soft lower lid
    add(head, UNIT_BOX, mats.brow, sx * 0.036, 0.1002, 0.0940, 0.20, 0, sx * 0.06, 0.040, 0.0026, 0.009);
    add(head, UNIT_BOX, mats.skin, sx * 0.036, 0.1042, 0.0928, 0.22, 0, sx * 0.05, 0.044, 0.0060, 0.011);
    add(head, UNIT_BOX, mats.skinShade, sx * 0.036, 0.0808, 0.0930, -0.18, 0, 0, 0.034, 0.0026, 0.006);
  }
  // lips / mouth (natural, muted)
  add(head, UNIT_SPHERE, mats.lip, 0, 0.0225, 0.0862, 0, 0, 0, 0.0215, 0.0028, 0.0070);
  add(head, UNIT_SPHERE, mats.lipLower, 0, 0.0138, 0.0858, 0, 0, 0, 0.0195, 0.0038, 0.0072);
  add(head, UNIT_BOX, mats.mouthLine, 0, 0.0182, 0.0912, 0, 0, 0, 0.040, 0.0015, 0.0030);
  for (const sx of [1, -1]) add(head, UNIT_SPHERE, mats.mouthLine, sx * 0.0200, 0.0184, 0.0876, 0, 0, 0, 0.0022, 0.0016, 0.0026);
  add(head, UNIT_SPHERE, mats.skinShade, 0, 0.000, 0.078, 0, 0, 0, 0.012, 0.0040, 0.006);

  // ---------------- Layered wavy chestnut-brown hair (smooth lobes + curved strand tubes)
  const hairRoot = new THREE.Group(); head.add(hairRoot);
  // base cap
  {
    const capGeo = new THREE.SphereGeometry(0.101, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.44);
    add(hairRoot, capGeo, mats.hair[0], 0, 0.112, -0.006, 0, 0, 0, 0.97, 1.03, 1.0);
  }
  // back and side masses (behind the face, cover the nape)
  add(hairRoot, UNIT_SPHERE, mats.hair[0], 0, 0.085, -0.052, 0.10, 0, 0, 0.088, 0.108, 0.058);
  for (const sx of [1, -1]) {
    add(hairRoot, UNIT_SPHERE, mats.hair[1], sx * 0.079, 0.095, -0.012, 0.08, sx * 0.25, sx * -0.15, 0.022, 0.070, 0.050);
    add(hairRoot, UNIT_SPHERE, mats.hair[0], sx * 0.084, 0.060, -0.020, 0.08, sx * 0.2, 0, 0.018, 0.048, 0.040);
  }
  // top volume lobes (sweeping waves, highlights catch the sunset)
  const topLobes = [
    { x: 0.008, y: 0.200, z: -0.010, s: [0.050, 0.030, 0.078], ry: 0.10, rz: 0.10, c: 2 },
    { x: -0.048, y: 0.192, z: -0.004, s: [0.042, 0.030, 0.070], ry: 0.35, rz: 0.25, c: 1 },
    { x: 0.052, y: 0.193, z: -0.006, s: [0.042, 0.030, 0.072], ry: -0.35, rz: -0.25, c: 2 },
    { x: -0.006, y: 0.190, z: 0.048, s: [0.050, 0.026, 0.040], ry: -0.15, rz: 0.18, c: 3 },
    { x: 0.040, y: 0.187, z: 0.048, s: [0.034, 0.023, 0.038], ry: 0.32, rz: -0.25, c: 3 },
    { x: -0.038, y: 0.188, z: 0.050, s: [0.032, 0.023, 0.038], ry: -0.30, rz: 0.22, c: 2 },
    { x: 0.000, y: 0.190, z: -0.058, s: [0.060, 0.034, 0.052], ry: 0.0, rz: 0.0, c: 1 },
  ];
  for (const h of topLobes) add(hairRoot, UNIT_SPHERE, mats.hair[h.c], h.x, h.y, h.z, 0.12, h.ry, h.rz, ...h.s);

  // wavy fringe strands sweeping across the forehead (ends stay above the eyebrows)
  const strands = [
    [[[0.012, 0.205, 0.040], [-0.012, 0.192, 0.070], [-0.038, 0.170, 0.090], [-0.062, 0.145, 0.090], [-0.078, 0.122, 0.070], [-0.088, 0.108, 0.046]], 0.021, 2],
    [[[0.014, 0.205, 0.040], [0.038, 0.193, 0.070], [0.060, 0.172, 0.086], [0.076, 0.148, 0.078], [0.086, 0.125, 0.054], [0.090, 0.106, 0.032]], 0.020, 1],
    [[[-0.002, 0.200, 0.056], [-0.016, 0.184, 0.086], [-0.030, 0.162, 0.100], [-0.042, 0.142, 0.096], [-0.050, 0.130, 0.086]], 0.015, 3],
    [[[0.006, 0.200, 0.056], [0.024, 0.184, 0.086], [0.040, 0.162, 0.096], [0.050, 0.144, 0.090], [0.056, 0.132, 0.080]], 0.014, 2],
    [[[-0.070, 0.178, 0.030], [-0.086, 0.152, 0.048], [-0.092, 0.122, 0.046], [-0.090, 0.095, 0.028], [-0.086, 0.078, 0.010]], 0.019, 1],
    [[[0.072, 0.178, 0.030], [0.087, 0.152, 0.046], [0.093, 0.122, 0.044], [0.090, 0.095, 0.026], [0.086, 0.078, 0.010]], 0.018, 0],
    // thin wispy curls over the forehead
    [[[0.010, 0.172, 0.078], [0.002, 0.156, 0.096], [-0.010, 0.142, 0.100], [-0.018, 0.134, 0.094]], 0.0105, 3],
    [[[0.032, 0.168, 0.080], [0.040, 0.154, 0.096], [0.046, 0.142, 0.094], [0.050, 0.134, 0.088]], 0.0095, 2],
    // back and nape flowing waves
    [[[-0.030, 0.195, -0.035], [-0.066, 0.165, -0.072], [-0.080, 0.125, -0.085], [-0.074, 0.080, -0.078], [-0.056, 0.040, -0.068]], 0.022, 1],
    [[[0.030, 0.195, -0.035], [0.066, 0.165, -0.072], [0.080, 0.125, -0.085], [0.074, 0.080, -0.078], [0.056, 0.040, -0.068]], 0.022, 2],
    [[[0.010, 0.200, -0.050], [-0.004, 0.160, -0.090], [0.008, 0.115, -0.100], [-0.006, 0.070, -0.096], [0.006, 0.030, -0.086]], 0.024, 1],
    [[[-0.045, 0.090, -0.075], [-0.050, 0.045, -0.082], [-0.036, 0.005, -0.070]], 0.017, 0],
    [[[0.045, 0.090, -0.075], [0.050, 0.045, -0.082], [0.036, 0.005, -0.070]], 0.017, 0],
    [[[-0.083, 0.150, -0.008], [-0.092, 0.110, -0.028], [-0.088, 0.070, -0.036]], 0.018, 0],
    [[[0.083, 0.150, -0.008], [0.092, 0.110, -0.028], [0.088, 0.070, -0.036]], 0.018, 1],
  ];
  for (const [pts, r, c] of strands) {
    const rr = r * 0.88;
    const curvePts = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, rr, 6, false), mats.hair[c]);
    hairRoot.add(tube);
    const tip = pts[pts.length - 1], rootP = pts[0];
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], tip[0], tip[1], tip[2], 0, 0, 0, rr * 0.92, rr * 0.92, rr * 0.92);
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], rootP[0], rootP[1], rootP[2], 0, 0, 0, rr * 1.02, rr * 1.02, rr * 1.02);
  }

  // ---------------- Animation
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  let phase = 0, jumpBlend = 0, enterBlend = 0;

  function update(dt, time, opts = {}) {
    if (opts.riding) {
      // sport-bike riding pose: seated, knees tucked on pegs, arms forward to the bars
      model.position.y = 0;
      legs.L.hip.rotation.set(-1.02, 0, -0.15); legs.R.hip.rotation.set(-1.02, 0, 0.15);
      legs.L.knee.rotation.set(1.36, 0, 0); legs.R.knee.rotation.set(1.36, 0, 0);
      legs.L.foot.rotation.set(0.22, 0, 0); legs.R.foot.rotation.set(0.22, 0, 0);
      body.rotation.set(0.30, 0, 0); head.rotation.set(-0.18, 0, 0);
      arms.L.shoulder.rotation.set(-1.12, 0, 0.18); arms.R.shoulder.rotation.set(-1.12, 0, -0.18);
      arms.L.elbow.rotation.set(-0.62, 0, 0); arms.R.elbow.rotation.set(-0.62, 0, 0);
      arms.L.hand.rotation.set(0.08, 0, 0); arms.R.hand.rotation.set(0.08, 0, 0);
      return;
    }
    const speed = Math.max(0, opts.speed || 0);
    const moving = speed > 0.25 && (opts.grounded !== false);
    const run = speed > 5.6;
    if (moving) phase += dt * (4.6 + Math.min(speed, 10) * 1.02);
    const targetJump = opts.grounded === false ? 1 : 0;
    jumpBlend += (targetJump - jumpBlend) * Math.min(1, dt * 10);
    const targetEnter = opts.enter || 0;
    enterBlend += (targetEnter - enterBlend) * Math.min(1, dt * 12);
    const moveBlend = Math.min(1, speed / 2.2) * (1 - jumpBlend * 0.6);
    const amp = moving ? Math.min(run ? 0.78 : 0.52, 0.20 + speed * 0.095) : 0;
    const armAmp = moving ? Math.min(run ? 0.78 : 0.48, 0.16 + speed * 0.085) : 0;
    const sinL = Math.sin(phase), sinR = Math.sin(phase + Math.PI);
    legs.L.hip.rotation.x = -sinL * amp;
    legs.R.hip.rotation.x = -sinR * amp;
    legs.L.knee.rotation.x = Math.max(0, Math.sin(phase - 0.25)) * (run ? 0.95 : 0.60) * (moving ? 1 : 0) + 0.05;
    legs.R.knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI - 0.25)) * (run ? 0.95 : 0.60) * (moving ? 1 : 0) + 0.05;
    legs.L.foot.rotation.x = -legs.L.hip.rotation.x * 0.35 - legs.L.knee.rotation.x * 0.38;
    legs.R.foot.rotation.x = -legs.R.hip.rotation.x * 0.35 - legs.R.knee.rotation.x * 0.38;

    const idleBreath = (1 - moveBlend) * Math.sin(time * 1.6) * 0.010;
    if (jumpBlend > 0.001) {
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.30, jumpBlend);
      legs.R.hip.rotation.x = lerp(legs.R.hip.rotation.x, 0.16, jumpBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.95, jumpBlend);
      legs.R.knee.rotation.x = lerp(legs.R.knee.rotation.x, 0.68, jumpBlend);
      legs.L.foot.rotation.x = lerp(legs.L.foot.rotation.x, 0.25, jumpBlend);
      legs.R.foot.rotation.x = lerp(legs.R.foot.rotation.x, 0.10, jumpBlend);
    }
    const bob = moving ? Math.abs(Math.sin(phase)) * (run ? 0.032 : 0.020) : idleBreath;
    model.position.y = bob;
    body.rotation.x = (run ? 0.11 : 0.04) * moveBlend + idleBreath * 0.4 + 0.06 * enterBlend;
    body.rotation.y = -Math.sin(phase) * 0.05 * moveBlend;
    body.rotation.z = Math.sin(phase) * 0.018 * moveBlend;
    head.rotation.x = -(run ? 0.08 : 0.025) * moveBlend + Math.sin(time * 0.6) * 0.012 + jumpBlend * -0.10;
    head.rotation.y = Math.sin(phase) * 0.025 * moveBlend + Math.sin(time * 0.43) * 0.03 * (1 - moveBlend);
    head.rotation.z = -body.rotation.y * 0.5;

    arms.L.shoulder.rotation.x = sinL * armAmp + 0.02;
    arms.R.shoulder.rotation.x = sinR * armAmp + 0.02;
    arms.L.shoulder.rotation.z = 0.07 + idleBreath * 1.6;
    arms.R.shoulder.rotation.z = -0.07 - idleBreath * 1.6;
    arms.L.elbow.rotation.x = -(0.20 + Math.max(0, -sinL) * (run ? 0.82 : 0.46) * (moving ? 1 : 0));
    arms.R.elbow.rotation.x = -(0.20 + Math.max(0, -sinR) * (run ? 0.82 : 0.46) * (moving ? 1 : 0));
    arms.L.hand.rotation.x = 0.06; arms.R.hand.rotation.x = 0.06;
    if (jumpBlend > 0.001) {
      arms.L.shoulder.rotation.x = lerp(arms.L.shoulder.rotation.x, -0.70, jumpBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.70, jumpBlend);
      arms.L.shoulder.rotation.z = lerp(arms.L.shoulder.rotation.z, 0.40, jumpBlend);
      arms.R.shoulder.rotation.z = lerp(arms.R.shoulder.rotation.z, -0.40, jumpBlend);
      arms.L.elbow.rotation.x = lerp(arms.L.elbow.rotation.x, -0.45, jumpBlend);
      arms.R.elbow.rotation.x = lerp(arms.R.elbow.rotation.x, -0.45, jumpBlend);
    }
    if (enterBlend > 0.001) {
      body.rotation.x += 0.40 * enterBlend;
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.5, enterBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.85, enterBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.85, enterBlend);
    }
    hairRoot.rotation.x = -body.rotation.x * 0.22 + Math.sin(time * 1.2) * 0.006 + Math.sin(phase) * 0.01 * moveBlend;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function resetPose() {
    phase = 0; jumpBlend = 0; enterBlend = 0;
    model.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    for (const k of ['L', 'R']) {
      legs[k].hip.rotation.set(0, 0, 0); legs[k].knee.rotation.set(0, 0, 0); legs[k].foot.rotation.set(0, 0, 0);
      arms[k].shoulder.rotation.set(0, 0, k === 'L' ? 0.07 : -0.07); arms[k].elbow.rotation.set(-0.20, 0, 0); arms[k].hand.rotation.set(0.06, 0, 0);
    }
  }

  // gentle idle pose at start
  resetPose(); update(0, 0, { speed: 0, grounded: true });
  return { group: root, rig: { root, model, body, head, arms, legs, hairRoot }, mats, update, resetPose, setVisible(v) { root.visible = v; } };
}


// ============================================================ Female character (Reference 1: 1. 여자)
// Dark espresso layered wolf-cut, charcoal leather bomber (left chest badge + left sleeve utility pocket, silver zip, ribbed cuffs/hem)
// + dark grey hood, black crop tank, double silver chain necklaces, distressed cargo jeans (cargo pockets, knee rips, right thigh strap),
// double leather belts (waist + diagonal hip), black fingerless gloves, left wristwatch, chunky charcoal/olive combat boots, silver earrings.
export function createFemaleCharacter() {
  const rnd = (() => { let a = 135792468; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })();
  const leatherTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#30313a'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * 128, y = rnd() * 128, r = 8 + rnd() * 26;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      const hi = rnd() < 0.5;
      gr.addColorStop(0, hi ? 'rgba(112,114,130,0.16)' : 'rgba(8,8,12,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 26; i++) { // scuffs / creases
      g.strokeStyle = rnd() < 0.5 ? 'rgba(170,172,190,0.12)' : 'rgba(6,6,10,0.28)';
      g.lineWidth = 0.8 + rnd() * 1.2;
      g.beginPath(); let x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y);
      for (let q = 0; q < 3; q++) { x += (rnd() - 0.5) * 34; y += (rnd() - 0.5) * 26; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 1600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)'; g.fillRect(rnd() * 128, rnd() * 128, 1.3, 1.3); }
  });
  const cargoTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#2b2c31'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2200; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(190,192,200,0.055)' : 'rgba(0,0,0,0.16)'; g.fillRect(rnd() * 128, rnd() * 128, 1.4, 1.2); }
    for (let i = 0; i < 16; i++) { // distressed faded patches
      const x = rnd() * 128, y = rnd() * 128, r = 10 + rnd() * 22;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(135,138,148,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let x = 0; x < 128; x += 3) { g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x, 0, 1, 128); }
  });
  const tankTex = canvasTex(32, 32, (g) => {
    g.fillStyle = '#25252a'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, 0, 1.1, 32); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 2, 0, 1.3, 32); }
  });
  const bootTex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#2a2b27'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,122,104,0.10)' : 'rgba(0,0,0,0.22)'; g.fillRect(rnd() * 64, rnd() * 64, 1.6, 1.4); }
    for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(160,160,140,0.12)'; g.beginPath(); const x = rnd() * 64, y = rnd() * 64; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 20, y + (rnd() - 0.5) * 14); g.stroke(); }
  });
  const heather = canvasTex(64, 64, (g) => {
    g.fillStyle = '#4c4e55'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 1600; i++) { const v = 62 + Math.floor(rnd() * 44); g.fillStyle = `rgba(${v},${v},${v + 4},0.28)`; g.fillRect(rnd() * 64, rnd() * 64, 1.3, 1.8); }
  });
  const ribTex = canvasTex(32, 32, (g) => {
    g.fillStyle = '#1c1d23'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x, 0, 1.2, 32); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x + 2, 0, 1.3, 32); }
  });
  const ribGray = canvasTex(32, 32, (g) => {
    g.fillStyle = '#5a5c63'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 4) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 0, 1.2, 32); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, 0, 1.2, 32); }
  });
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    leather: std({ map: leatherTex, color: 0xffffff, roughness: 0.44, metalness: 0.14, envMapIntensity: 1.05, side: THREE.DoubleSide }),
    leatherSolid: std({ map: leatherTex, color: 0xf2f2f6, roughness: 0.46, metalness: 0.14, envMapIntensity: 1.0 }),
    trim: std({ map: ribTex, color: 0xffffff, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide }),
    zipper: std({ color: 0xd4d8e2, roughness: 0.2, metalness: 0.95, envMapIntensity: 1.35 }),
    silver: std({ color: 0xd6dbe6, roughness: 0.18, metalness: 0.96, envMapIntensity: 1.4 }),
    darkMetal: std({ color: 0x413f3c, roughness: 0.35, metalness: 0.8 }),
    seam: std({ color: 0x0c0d11, roughness: 0.75 }),
    hood: std({ map: heather, color: 0xffffff, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide }),
    hoodRib: std({ map: ribGray, color: 0xffffff, roughness: 0.93 }),
    cord: std({ color: 0x9c9da3, roughness: 0.85 }),
    tank: std({ map: tankTex, color: 0xffffff, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide }),
    cargo: std({ map: cargoTex, color: 0xffffff, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.4 }),
    cargoDark: std({ color: 0x202126, roughness: 0.92 }),
    cargoSeam: std({ color: 0x121318, roughness: 0.92 }),
    stitch: std({ color: 0x5a5c66, roughness: 0.9 }),
    belt: std({ color: 0x2b2724, roughness: 0.48, metalness: 0.1, envMapIntensity: 0.9 }),
    beltDark: std({ color: 0x201d1b, roughness: 0.5, metalness: 0.1 }),
    strap: std({ color: 0x1b1c20, roughness: 0.82 }),
    glove: std({ color: 0x17181d, roughness: 0.5, metalness: 0.08, envMapIntensity: 0.8 }),
    gloveTrim: std({ color: 0x2b2c33, roughness: 0.6 }),
    boot: std({ map: bootTex, color: 0xffffff, roughness: 0.7, metalness: 0.04, envMapIntensity: 0.5 }),
    bootDark: std({ color: 0x1c1d1c, roughness: 0.78 }),
    rubber: std({ color: 0x1a1a1b, roughness: 0.95 }),
    rubberBrown: std({ color: 0x3c3a2e, roughness: 0.93 }),
    lace: std({ color: 0x3f3e36, roughness: 0.9 }),
    patch: std({ color: 0x3a3d34, roughness: 0.8 }),
    patchEm: std({ color: 0xb8b29a, roughness: 0.5, metalness: 0.4 }),
    skin: std({ color: 0xe3ad91, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.4 }),
    skinShade: std({ color: 0xcf9a7f, roughness: 0.68 }),
    lip: std({ color: 0xb2706b, roughness: 0.52 }),
    lipLower: std({ color: 0xc0807a, roughness: 0.52 }),
    mouthLine: std({ color: 0x703e3b, roughness: 0.75 }),
    brow: std({ color: 0x281a13, roughness: 0.75 }),
    lash: std({ color: 0x150f0d, roughness: 0.8 }),
    eyeWhite: std({ color: 0xf3eee8, roughness: 0.3 }),
    iris: std({ color: 0x3b2619, roughness: 0.28 }),
    pupil: std({ color: 0x0b0705, roughness: 0.2 }),
    catch: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    ink: std({ color: 0x3b3e47, roughness: 0.8, transparent: true, opacity: 0.78 }),
    watch: std({ color: 0x16171c, roughness: 0.35, metalness: 0.7, envMapIntensity: 1.0 }),
    watchFace: std({ color: 0x0b0d13, roughness: 0.15, metalness: 0.6 }),
    watchMark: new THREE.MeshBasicMaterial({ color: 0xe2e8f4, toneMapped: false }),
    hair: [
      std({ color: 0x261912, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.5 }),
      std({ color: 0x322117, roughness: 0.48, metalness: 0.05, envMapIntensity: 0.55 }),
      std({ color: 0x402b1d, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.6 }),
      std({ color: 0x503625, roughness: 0.44, metalness: 0.06, envMapIntensity: 0.65 }),
    ],
  };

  const root = new THREE.Group(); root.name = 'femaleCharacter';
  const model = new THREE.Group(); root.add(model);
  model.scale.setScalar(0.925); // final height ≈ 1.78 m (slim, toned)

  // blob shadow
  const blob = addContactShadow(model, 1.18, 0.98, 0.02, 0.72);

  // ---------------- Legs (hips y=1.005) — distressed cargo jeans + combat boots
  const hipX = 0.086, hipY = 1.005, upperLen = 0.465, lowerLen = 0.405;
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    add(hip, new THREE.CylinderGeometry(0.076, 0.062, upperLen, 20, 1, false), mats.cargo, 0, -upperLen / 2, 0);
    // thigh fade / distressed patch
    add(hip, UNIT_BOX, mats.stitch, side * 0.028, -0.27, 0.058, 0.03, 0, 0, 0.030, 0.085, 0.004).material = std({ color: 0x3c3d44, roughness: 0.92 });
    // cargo pocket (outer thigh) with flap + button + stitching
    add(hip, UNIT_BOX, mats.cargo, side * 0.066, -0.215, 0.008, 0, side * 0.04, side * -0.03, 0.028, 0.165, 0.118);
    add(hip, UNIT_BOX, mats.cargoDark, side * 0.068, -0.132, 0.008, 0, side * 0.04, side * -0.03, 0.032, 0.046, 0.122);
    add(hip, UNIT_BOX, mats.stitch, side * 0.081, -0.215, 0.008, 0, side * 0.04, 0, 0.004, 0.15, 0.006);
    add(hip, UNIT_BOX, mats.stitch, side * 0.066, -0.292, 0.010, 0, 0, 0, 0.026, 0.005, 0.11);
    add(hip, UNIT_BOX, mats.stitch, side * 0.069, -0.155, 0.010, 0, 0, 0, 0.030, 0.004, 0.112);
    add(hip, UNIT_SPHERE, mats.darkMetal, side * 0.083, -0.140, 0.020, 0, 0, 0, 0.007, 0.007, 0.007);
    // right thigh black strap (her right = side -1) with silver buckle & tail
    if (side === -1) {
      add(hip, new THREE.CylinderGeometry(0.078, 0.077, 0.044, 20, 1, true), mats.strap, 0, -0.30, 0);
      add(hip, new THREE.CylinderGeometry(0.080, 0.080, 0.010, 20, 1, true), mats.strap, 0, -0.282, 0);
      add(hip, UNIT_BOX, mats.silver, 0.006, -0.30, 0.079, 0.02, 0, 0, 0.030, 0.036, 0.010);
      add(hip, UNIT_BOX, mats.strap, 0.006, -0.30, 0.081, 0.02, 0, 0, 0.018, 0.024, 0.008);
      add(hip, UNIT_BOX, mats.strap, 0.028, -0.362, 0.070, 0.08, 0, -0.08, 0.026, 0.095, 0.008);
      add(hip, UNIT_SPHERE, mats.silver, 0.030, -0.398, 0.064, 0, 0, 0, 0.006, 0.006, 0.004);
    }
    const knee = new THREE.Group(); knee.position.set(0, -upperLen, 0); hip.add(knee);
    add(knee, UNIT_SPHERE, mats.cargo, 0, 0, 0, 0, 0, 0, 0.0625, 0.066, 0.0625);
    // lower leg down to mid-boot, leaving room for chunky combat boots
    add(knee, new THREE.CylinderGeometry(0.062, 0.056, lowerLen - 0.055, 20, 1, false), mats.cargo, 0, -(lowerLen - 0.055) / 2, 0);
    // bloused hem over the boot top (slight bunching)
    add(knee, new THREE.CylinderGeometry(0.058, 0.074, 0.072, 20), mats.cargo, 0, -0.372, 0);
    add(knee, new THREE.CylinderGeometry(0.076, 0.080, 0.028, 20), mats.cargoDark, 0, -0.401, 0);
    add(knee, new THREE.CylinderGeometry(0.066, 0.070, 0.022, 20), mats.cargoDark, 0, -0.330, 0);
    // knee distressing / rips (dark slit + skin peek + frayed threads)
    const kz = 0.060;
    if (side === 1) {
      add(knee, UNIT_BOX, mats.cargoSeam, -0.006, -0.042, kz, 0.08, 0, 0.06, 0.070, 0.034, 0.006);
      add(knee, UNIT_BOX, mats.skinShade, -0.004, -0.044, kz - 0.002, 0.08, 0, 0.06, 0.040, 0.020, 0.005);
      for (let k = 0; k < 3; k++) add(knee, UNIT_BOX, mats.stitch, -0.006, -0.030 - k * 0.012, kz + 0.004, 0.1, 0, 0.05 + k * 0.03, 0.074, 0.0035, 0.004);
      add(knee, UNIT_BOX, mats.cargoSeam, 0.010, -0.105, 0.059, -0.06, 0, -0.05, 0.046, 0.018, 0.006);
    } else {
      add(knee, UNIT_BOX, mats.cargoSeam, 0.004, -0.050, kz, 0.06, 0, -0.05, 0.080, 0.042, 0.006);
      add(knee, UNIT_BOX, mats.skinShade, 0.002, -0.050, kz - 0.002, 0.06, 0, -0.05, 0.048, 0.026, 0.005);
      for (let k = 0; k < 4; k++) add(knee, UNIT_BOX, mats.stitch, 0.004, -0.034 - k * 0.011, kz + 0.004, 0.08, 0, -0.05, 0.084, 0.0035, 0.004);
      add(knee, UNIT_BOX, mats.cargoSeam, -0.012, -0.105, 0.058, -0.05, 0, 0.06, 0.042, 0.016, 0.006);
    }

    // ---- chunky combat boots (sole bottom at y = 0; foot group at ankle world y .135)
    const foot = new THREE.Group(); foot.position.set(0, -lowerLen, 0); knee.add(foot);
    // thick lug outsole
    add(foot, UNIT_BOX, mats.rubber, 0, -0.104, 0.062, 0, 0, 0, 0.122, 0.052, 0.322);
    add(foot, UNIT_BOX, mats.rubberBrown, 0, -0.120, 0.062, 0, 0, 0, 0.126, 0.022, 0.328);
    // tread lugs (front, sides, heel)
    for (let k = 0; k < 6; k++) add(foot, UNIT_BOX, mats.rubber, 0, -0.132, -0.075 + k * 0.052, 0, 0, 0, 0.128, 0.018, 0.024);
    for (const sx of [1, -1]) for (let k = 0; k < 4; k++) add(foot, UNIT_BOX, mats.rubber, sx * 0.062, -0.118, -0.06 + k * 0.065, 0, 0, 0, 0.010, 0.034, 0.034);
    // leather upper: vamp, toe box, heel counter
    add(foot, UNIT_BOX, mats.boot, 0, -0.050, 0.040, 0, 0, 0, 0.108, 0.078, 0.250);
    add(foot, UNIT_SPHERE, mats.boot, 0, -0.045, 0.168, 0, 0, 0, 0.056, 0.042, 0.062);
    add(foot, UNIT_BOX, mats.bootDark, 0, -0.038, -0.068, 0, 0, 0, 0.110, 0.095, 0.072);
    // shaft covered mostly by bloused pants; padded collar peeks under hem
    add(foot, new THREE.CylinderGeometry(0.062, 0.068, 0.110, 14), mats.boot, 0, 0.030, -0.022, 0.06, 0, 0);
    add(foot, new THREE.CylinderGeometry(0.068, 0.066, 0.030, 14), mats.bootDark, 0, 0.078, -0.024, 0.06, 0, 0);
    add(foot, UNIT_BOX, mats.bootDark, 0, 0.090, -0.082, 0.1, 0, 0, 0.036, 0.050, 0.012); // heel pull tab
    // tongue + laces + eyelets
    add(foot, UNIT_BOX, mats.bootDark, 0, 0.020, 0.030, 0.32, 0, 0, 0.062, 0.095, 0.016);
    for (let k = 0; k < 6; k++) {
      const yy = -0.018 + k * 0.022, zz = 0.070 + k * 0.006;
      add(foot, UNIT_BOX, mats.lace, 0, yy, zz, 0.35, 0, (k % 2 ? 1 : -1) * 0.10, 0.074, 0.007, 0.010);
      for (const sx of [1, -1]) add(foot, UNIT_SPHERE, mats.darkMetal, sx * 0.044, yy + 0.005, zz + 0.002, 0, 0, 0, 0.005, 0.005, 0.0035);
    }
    add(foot, UNIT_BOX, mats.bootDark, 0, -0.085, 0.186, 0, 0, 0, 0.100, 0.024, 0.022); // toe cap seam
    add(foot, UNIT_BOX, mats.stitch, 0, -0.060, 0.212, 0, 0, 0, 0.056, 0.004, 0.008);

    legs[key] = { hip, knee, foot };
  }

  // ---------------- Pelvis / low-rise cargo jeans + double leather belts
  const pelvisRings = [
    { y: 0.925, rx: 0.122, rz: 0.080 }, { y: 0.960, rx: 0.136, rz: 0.088 },
    { y: 1.000, rx: 0.140, rz: 0.090 }, { y: 1.035, rx: 0.131, rz: 0.084 }, { y: 1.062, rx: 0.123, rz: 0.079 },
  ];
  add(model, buildLoft(pelvisRings, 22, { uvU: 2, uvV: 1 }), mats.cargo, 0, 0, 0);
  // front pockets / fly / back pockets
  add(model, UNIT_BOX, mats.cargoSeam, 0, 0.995, 0.090, 0.10, 0, 0, 0.009, 0.100, 0.008);
  add(model, new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), mats.silver, 0, 1.038, 0.088, Math.PI / 2 - 0.15, 0, 0);
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.098, 0.985, 0.070, 0.10, sx * 0.62, sx * 0.42, 0.062, 0.078, 0.005);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.068, 0.975, -0.086, 0.08, sx * -0.25, 0, 0.082, 0.082, 0.007);
    add(model, UNIT_BOX, mats.stitch, sx * 0.068, 1.012, -0.089, 0.08, sx * -0.25, 0, 0.082, 0.004, 0.004);
  }
  // waist belt
  add(model, new THREE.CylinderGeometry(0.136, 0.132, 0.044, 22, 1, true), mats.belt, 0, 1.022, 0, 0, 0, 0, 1.0, 1, 0.64);
  add(model, new THREE.CylinderGeometry(0.138, 0.138, 0.007, 22, 1, true), mats.beltDark, 0, 1.043, 0, 0, 0, 0, 1.0, 1, 0.64);
  add(model, new THREE.CylinderGeometry(0.137, 0.137, 0.007, 22, 1, true), mats.beltDark, 0, 1.001, 0, 0, 0, 0, 1.0, 1, 0.64);
  // waist belt silver buckle + tail + eyelets
  add(model, UNIT_BOX, mats.silver, 0, 1.022, 0.089, 0, 0, 0, 0.048, 0.040, 0.010);
  add(model, UNIT_BOX, mats.belt, 0, 1.022, 0.093, 0, 0, 0, 0.032, 0.026, 0.008);
  add(model, UNIT_BOX, mats.silver, 0, 1.022, 0.097, 0, 0, 0, 0.006, 0.026, 0.005);
  addBeam(model, [0.020, 1.012, 0.085], [0.070, 0.910, 0.076], 0.030, 0.010, mats.belt, UNIT_BOX);
  add(model, UNIT_BOX, mats.belt, 0.070, 0.896, 0.074, 0.06, 0.2, -0.28, 0.030, 0.045, 0.010);
  for (let k = 0; k < 3; k++) add(model, UNIT_SPHERE, mats.darkMetal, 0.034 + k * 0.010, 0.987 - k * 0.026, 0.086 - k * 0.003, 0, 0, 0, 0.0038, 0.0038, 0.003);
  // belt loops
  for (const sx of [1, -1]) {
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.086, 1.020, 0.083, 0, sx * 0.30, 0, 0.013, 0.052, 0.008);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.138, 1.018, 0.008, 0, 0, 0, 0.010, 0.052, 0.012);
    add(model, UNIT_BOX, mats.cargoDark, sx * 0.080, 1.020, -0.085, 0, sx * -0.30, 0, 0.013, 0.052, 0.008);
  }
  // diagonal hip belt (double leather belt look) + square silver buckle + eyelets
  const dBeltPts = [[-0.132, 0.962, 0.046], [-0.070, 0.936, 0.078], [0.000, 0.910, 0.089], [0.072, 0.884, 0.083], [0.134, 0.866, 0.046]];
  for (let i = 0; i < dBeltPts.length - 1; i++) addBeam(model, dBeltPts[i], dBeltPts[i + 1], 0.034, 0.012, mats.belt, UNIT_BOX);
  for (const sx of [1, -1]) { // continue around the back/side
    addBeam(model, [sx * 0.134, 0.866 + (sx === 1 ? 0 : 0.096), 0.046], [sx * 0.141, 0.910, -0.012], 0.032, 0.012, mats.belt);
    addBeam(model, [sx * 0.141, 0.910, -0.012], [sx * 0.110, 0.938 + (sx === 1 ? 0 : 0.06), -0.068], 0.032, 0.012, mats.belt);
  }
  addBeam(model, [0.110, 0.938, -0.068], [-0.110, 0.998, -0.068], 0.032, 0.012, mats.belt);
  add(model, UNIT_BOX, mats.silver, 0.028, 0.905, 0.092, 0.03, 0, -0.34, 0.038, 0.038, 0.011);
  add(model, UNIT_BOX, mats.belt, 0.028, 0.905, 0.096, 0.03, 0, -0.34, 0.024, 0.024, 0.008);
  for (let k = 0; k < 4; k++) add(model, UNIT_SPHERE, mats.darkMetal, -0.028 - k * 0.026, 0.925 + k * 0.009, 0.089 + k * 0.002, 0, 0, 0, 0.0036, 0.0036, 0.003);
  // strap tail hanging from hip buckle
  add(model, UNIT_BOX, mats.belt, 0.048, 0.862, 0.082, 0.08, 0, -0.42, 0.028, 0.085, 0.009);

  // ---------------- Body group (waist pivot y = 1.07)
  const BODY_Y = 1.07;
  const body = new THREE.Group(); body.position.set(0, BODY_Y, 0); model.add(body);
  const ly = (wy) => wy - BODY_Y;

  // bare midriff (crop tank + low-rise jeans)
  const midRings = [
    { y: ly(1.045), rx: 0.118, rz: 0.076 }, { y: ly(1.080), rx: 0.112, rz: 0.072 },
    { y: ly(1.115), rx: 0.115, rz: 0.075 }, { y: ly(1.150), rx: 0.121, rz: 0.079 },
  ];
  add(body, buildLoft(midRings, 24, { uvU: 1, uvV: 1 }), mats.skin, 0, 0, 0);
  add(body, UNIT_SPHERE, mats.skinShade, 0.002, ly(1.075), 0.075, 0, 0, 0, 0.006, 0.009, 0.004); // navel
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.skin, sx * 0.068, ly(1.066), 0.050, 0, 0, sx * 0.25, 0.032, 0.018, 0.020); // hip bone hint

  // black ribbed crop tank top (with bust shaping & scoop neck)
  const tankRings = [
    { y: ly(1.095), rx: 0.118, rz: 0.078 }, { y: ly(1.145), rx: 0.121, rz: 0.081 },
    { y: ly(1.225), rx: 0.130, rz: 0.088 }, { y: ly(1.310), rx: 0.145, rz: 0.100, cz: 0.008 },
    { y: ly(1.365), rx: 0.152, rz: 0.109, cz: 0.012 }, { y: ly(1.405), rx: 0.145, rz: 0.100, cz: 0.008 },
    { y: ly(1.430), rx: 0.118, rz: 0.082, cz: 0.002 },
  ];
  add(body, buildLoft(tankRings, 26, { uvU: 3.4, uvV: 1.7 }), mats.tank, 0, 0, 0);
  // scoop neckline trim band
  add(body, new THREE.TorusGeometry(0.064, 0.006, 6, 20), mats.tank, 0, ly(1.432), 0.028, Math.PI / 2 - 0.55, 0, 0);
  // tank shoulder straps
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.060, ly(1.428), 0.062], [sx * 0.082, ly(1.505), 0.008], 0.030, 0.010, mats.tank);
    addBeam(body, [sx * 0.082, ly(1.505), 0.008], [sx * 0.070, ly(1.488), -0.056], 0.028, 0.010, mats.tank);
  }
  // upper chest / collarbone / neck skin
  add(body, UNIT_SPHERE, mats.skin, 0, ly(1.458), 0.040, 0, 0, 0, 0.072, 0.060, 0.056);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.skin, sx * 0.052, ly(1.482), 0.052, 0.15, sx * 0.2, sx * -0.18, 0.054, 0.014, 0.018);
  add(body, new THREE.CylinderGeometry(0.034, 0.040, 0.165, 18), mats.skin, 0, ly(1.535), 0.006);
  // necklace silver chains (2 layers) + pendants
  add(body, new THREE.TorusGeometry(0.061, 0.0038, 6, 26), mats.silver, 0, ly(1.462), 0.010, Math.PI / 2 + 0.60, 0, 0);
  add(body, new THREE.TorusGeometry(0.075, 0.0045, 6, 28), mats.silver, 0, ly(1.468), 0.006, Math.PI / 2 + 0.72, 0, 0);
  // chain front links/clasp hint and pendants
  add(body, UNIT_BOX, mats.silver, 0, ly(1.398), 0.090, 0.15, 0, 0, 0.007, 0.026, 0.005);
  add(body, UNIT_SPHERE, mats.silver, 0, ly(1.381), 0.093, 0, 0, 0, 0.011, 0.014, 0.007);
  add(body, UNIT_BOX, mats.darkMetal, 0.004, ly(1.366), 0.094, 0.1, 0, 0.12, 0.012, 0.020, 0.005);
  // small neck tattoo (her right side of neck)
  addBeam(body, [-0.032, ly(1.548), 0.028], [-0.036, ly(1.514), 0.031], 0.004, 0.004, mats.ink);
  addBeam(body, [-0.034, ly(1.535), 0.029], [-0.044, ly(1.523), 0.025], 0.0035, 0.004, mats.ink);
  addBeam(body, [-0.035, ly(1.526), 0.030], [-0.027, ly(1.515), 0.032], 0.0035, 0.004, mats.ink);
  add(body, UNIT_SPHERE, mats.ink, -0.031, ly(1.509), 0.032, 0, 0, 0, 0.0045, 0.0045, 0.004);

  // ---- weathered dark charcoal leather bomber jacket (open front)
  const GAP = 0.40;
  const shellRings = [
    { y: ly(1.025), rx: 0.182, rz: 0.118 },
    { y: ly(1.090), rx: 0.189, rz: 0.122 },
    { y: ly(1.200), rx: 0.196, rz: 0.127 },
    { y: ly(1.320), rx: 0.203, rz: 0.131 },
    { y: ly(1.420), rx: 0.211, rz: 0.133 },
    { y: ly(1.475), rx: 0.209, rz: 0.130 },
    { y: ly(1.520), rx: 0.184, rz: 0.116 },
    { y: ly(1.550), rx: 0.132, rz: 0.094 },
    { y: ly(1.566), rx: 0.090, rz: 0.077 },
  ];
  add(body, buildLoft(shellRings, 36, { open: true, gap: GAP, uvU: 4.0, uvV: 2.6 }), mats.leather, 0, 0, 0);
  // ribbed hem (cropped bomber, open front)
  const hemRings = [
    { y: ly(0.986), rx: 0.177, rz: 0.115 }, { y: ly(1.008), rx: 0.181, rz: 0.117 }, { y: ly(1.030), rx: 0.180, rz: 0.116 },
  ];
  add(body, buildLoft(hemRings, 32, { open: true, gap: 0.425, uvU: 5.5, uvV: 1 }), mats.trim, 0, 0, 0);

  function shellPoint(worldY, phi) {
    const w = worldY - BODY_Y;
    let a = shellRings[0], b = shellRings[shellRings.length - 1];
    for (let i = 0; i < shellRings.length - 1; i++) if (w >= shellRings[i].y && w <= shellRings[i + 1].y) { a = shellRings[i]; b = shellRings[i + 1]; break; }
    const t = b.y === a.y ? 0 : Math.max(0, Math.min(1, (w - a.y) / (b.y - a.y)));
    const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
    return [rx * Math.sin(phi), w, rz * Math.cos(phi)];
  }
  // silver zipper tracks along both front edges + bottom pulls
  for (const sideSign of [1, -1]) {
    const phi = sideSign === 1 ? GAP : Math.PI * 2 - GAP;
    const ys = [1.032, 1.11, 1.21, 1.32, 1.42, 1.49, 1.54, 1.566];
    for (let i = 0; i < ys.length - 1; i++) {
      const p1 = shellPoint(ys[i], phi), p2 = shellPoint(ys[i + 1], phi);
      addBeam(body, [p1[0] * 0.996, p1[1], p1[2] - 0.004], [p2[0] * 0.996, p2[1], p2[2] - 0.004], 0.017, 0.009, mats.seam);
      addBeam(body, [p1[0], p1[1], p1[2] + 0.004], [p2[0], p2[1], p2[2] + 0.004], 0.009, 0.012, mats.zipper);
    }
    const pe = shellPoint(1.035, phi);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.002, pe[1] - 0.014, pe[2] + 0.014, 0, 0, sideSign * 0.08, 0.015, 0.038, 0.011);
    add(body, UNIT_BOX, mats.silver, pe[0] + sideSign * 0.002, pe[1] - 0.040, pe[2] + 0.015, 0.22, 0, 0, 0.011, 0.016, 0.009);
  }
  // slash pockets on the jacket front + chest pocket seams
  for (const sx of [1, -1]) {
    const pA = shellPoint(1.205, sx * 0.86), pB = shellPoint(1.115, sx * 1.10);
    addBeam(body, [pA[0], pA[1], pA[2] + 0.004], [pB[0], pB[1], pB[2] + 0.004], 0.014, 0.010, mats.seam);
    const cA = shellPoint(1.34, sx * 0.72), cB = shellPoint(1.34, sx * 1.12);
    addBeam(body, [cA[0], cA[1], cA[2] + 0.004], [cB[0], cB[1], cB[2] + 0.004], 0.010, 0.009, mats.seam);
  }
  // left-chest patch badge (her left = +X)
  {
    const pp = shellPoint(1.355, 0.72);
    const pg = new THREE.Group(); pg.position.set(pp[0], pp[1], pp[2] + 0.006); pg.rotation.y = 0.62; body.add(pg);
    add(pg, UNIT_BOX, mats.patch, 0, 0, 0, 0, 0, 0.04, 0.056, 0.046, 0.009);
    add(pg, UNIT_BOX, mats.patchEm, 0, 0.007, 0.006, 0, 0, 0, 0.036, 0.006, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, -0.008, -0.004, 0.006, 0, 0, 0.7, 0.022, 0.005, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, 0.008, -0.004, 0.006, 0, 0, -0.7, 0.022, 0.005, 0.004);
    add(pg, UNIT_BOX, mats.patchEm, 0, -0.014, 0.006, 0, 0, 0, 0.028, 0.004, 0.004);
  }
  // small right-chest badge strip (subtle)
  { const pp = shellPoint(1.365, -0.78); add(body, UNIT_BOX, mats.darkMetal, pp[0], pp[1], pp[2] + 0.004, 0, -0.72, 0, 0.044, 0.012, 0.008); }

  // stand collar inside + ribbed neck trim
  add(body, buildLoft([{ y: ly(1.535), rx: 0.099, rz: 0.088 }, { y: ly(1.582), rx: 0.091, rz: 0.080 }, { y: ly(1.604), rx: 0.086, rz: 0.076 }], 22, { open: true, gap: 0.86, uvU: 2, uvV: 1 }), mats.trim, 0, 0, 0);
  // dark grey hood resting behind the neck
  add(body, UNIT_SPHERE, mats.hood, 0, ly(1.560), -0.104, -0.25, 0, 0, 0.142, 0.090, 0.074);
  add(body, UNIT_SPHERE, std({ color: 0x3a3c42, roughness: 0.95 }), 0, ly(1.578), -0.066, 0, 0, 0, 0.095, 0.032, 0.045);
  add(body, buildLoft([{ y: ly(1.520), rx: 0.130, rz: 0.106 }, { y: ly(1.568), rx: 0.122, rz: 0.100 }, { y: ly(1.612), rx: 0.100, rz: 0.090 }], 24, { open: true, gap: 0.95, uvU: 2.4, uvV: 1 }), mats.hood, 0, 0, 0);
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.hood, sx * 0.092, ly(1.548), -0.024, 0.12, 0, sx * -0.35, 0.036, 0.052, 0.044);
  // hood drawstrings
  for (const sx of [1, -1]) {
    addBeam(body, [sx * 0.036, ly(1.532), 0.104], [sx * 0.042, ly(1.290), 0.118], 0.008, 0.008, mats.cord, new THREE.CylinderGeometry(0.0038, 0.0038, 1, 8));
    add(body, new THREE.CylinderGeometry(0.0055, 0.0055, 0.020, 8), mats.silver, sx * 0.042, ly(1.283), 0.118);
  }
  // shoulder caps (tucked, low-profile)
  for (const sx of [1, -1]) add(body, UNIT_SPHERE, mats.leatherSolid, sx * 0.180, ly(1.484), 0, 0, 0, 0, 0.062, 0.034, 0.070);

  // ---------------- Arms (slightly loose leather sleeves + ribbed cuffs, fingerless gloves, watch)
  const arms = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.181, ly(1.492), 0); body.add(shoulder);
    add(shoulder, new THREE.CylinderGeometry(0.066, 0.058, 0.34, 18), mats.leatherSolid, 0, -0.16, 0);
    add(shoulder, new THREE.SphereGeometry(0.066, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.leatherSolid, 0, -0.002, 0, 0, 0, 0, 1, 0.42, 1.03);
    // leather fold / wrinkle rings for the slouchy sleeve look
    add(shoulder, new THREE.TorusGeometry(0.061, 0.008, 6, 16), mats.leatherSolid, 0, -0.105, 0, Math.PI / 2 + 0.10, 0, 0);
    add(shoulder, new THREE.TorusGeometry(0.059, 0.008, 6, 16), mats.leatherSolid, 0, -0.245, 0, Math.PI / 2 - 0.08, 0, 0);
    // left upper-arm utility zip pocket
    if (side === 1) {
      add(shoulder, UNIT_BOX, mats.leatherSolid, 0.058, -0.112, 0.006, 0, 0.10, 0, 0.020, 0.108, 0.074);
      add(shoulder, UNIT_BOX, mats.seam, 0.066, -0.060, 0.008, 0, 0.10, 0, 0.010, 0.008, 0.070);
      add(shoulder, UNIT_BOX, mats.zipper, 0.0695, -0.112, 0.014, 0, 0.10, 0, 0.006, 0.096, 0.010);
      add(shoulder, UNIT_BOX, mats.silver, 0.0705, -0.156, 0.015, 0, 0.10, 0, 0.010, 0.020, 0.009);
    }
    const elbow = new THREE.Group(); elbow.position.set(0, -0.34, 0); shoulder.add(elbow);
    add(elbow, UNIT_SPHERE, mats.leatherSolid, 0, 0, 0, 0, 0, 0, 0.058, 0.060, 0.058);
    add(elbow, new THREE.CylinderGeometry(0.058, 0.049, 0.29, 18), mats.leatherSolid, 0, -0.145, 0);
    add(elbow, new THREE.TorusGeometry(0.052, 0.008, 6, 16), mats.leatherSolid, 0, -0.215, 0, Math.PI / 2 + 0.09, 0, 0);
    // long ribbed cuff (partly covering the hand back)
    add(elbow, new THREE.CylinderGeometry(0.048, 0.054, 0.068, 18), mats.trim, 0, -0.302, 0);
    // right forearm tattoo motif near wrist (subtle dark ink)
    if (side === -1) {
      addBeam(elbow, [-0.046, -0.205, 0.016], [-0.052, -0.258, 0.010], 0.005, 0.004, mats.ink);
      addBeam(elbow, [-0.049, -0.226, 0.013], [-0.038, -0.242, 0.020], 0.004, 0.004, mats.ink);
      addBeam(elbow, [-0.050, -0.236, 0.012], [-0.060, -0.250, 0.004], 0.004, 0.004, mats.ink);
      addBeam(elbow, [-0.045, -0.196, 0.018], [-0.033, -0.208, 0.026], 0.0035, 0.004, mats.ink);
    }
    // left wrist watch (below cuff)
    if (side === 1) {
      const wg = new THREE.Group(); wg.position.set(0.006, -0.345, 0.0); elbow.add(wg);
      add(wg, new THREE.CylinderGeometry(0.047, 0.048, 0.028, 18, 1, true), mats.watch, 0, 0, 0);
      add(wg, new THREE.CylinderGeometry(0.027, 0.027, 0.011, 20), mats.watch, 0.0435, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.031, 0.031, 0.007, 20), mats.silver, 0.049, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, new THREE.CylinderGeometry(0.0245, 0.0245, 0.008, 20), mats.watchFace, 0.0512, 0, 0.004, 0, 0, Math.PI / 2);
      add(wg, UNIT_BOX, mats.watchMark, 0.0558, 0.006, 0.004, 0, 0, 0.5, 0.0025, 0.017, 0.0032);
      add(wg, UNIT_BOX, mats.watchMark, 0.0558, 0.009, 0.010, 0.95, 0, 0, 0.0025, 0.011, 0.0032);
      for (let h = 0; h < 4; h++) { const a = h * Math.PI / 2; add(wg, UNIT_BOX, mats.watchMark, 0.0552, Math.sin(a) * 0.019, 0.004 + Math.cos(a) * 0.019, 0, 0, 0, 0.0025, 0.005, 0.005); }
    }
    // hand + black fingerless glove
    const hand = new THREE.Group(); hand.position.set(0, -0.318, 0); elbow.add(hand);
    add(hand, UNIT_SPHERE, mats.skin, 0, 0.004, 0, 0, 0, 0, 0.030, 0.028, 0.030); // wrist fill
    add(hand, UNIT_SPHERE, mats.glove, 0, -0.044, 0.002, 0.04, 0, 0, 0.0335, 0.044, 0.021); // palm/back glove
    add(hand, UNIT_BOX, mats.gloveTrim, 0, -0.020, 0.003, 0, 0, 0, 0.066, 0.012, 0.042); // glove cuff strap
    add(hand, UNIT_SPHERE, mats.skin, 0, -0.059, 0.0205, 0, 0, 0, 0.024, 0.010, 0.006); // exposed knuckles
    add(hand, UNIT_BOX, mats.glove, 0, -0.076, 0.004, 0, 0, 0, 0.068, 0.014, 0.038); // finger-base band
    const fingersF = [
      [-0.0225, -0.097, 0.0082, 0.031, 0.34], [-0.0075, -0.104, 0.0086, 0.037, 0.24],
      [0.0078, -0.102, 0.0086, 0.036, 0.24], [0.0225, -0.093, 0.0080, 0.030, 0.36],
    ];
    for (const [fx, fy, fr, fl, curl] of fingersF) {
      add(hand, new THREE.CapsuleGeometry(fr, fl, 4, 8), mats.skin, fx * side, fy, 0.006, -curl, 0, 0);
      add(hand, new THREE.CylinderGeometry(fr + 0.0024, fr + 0.0024, 0.018, 8), mats.glove, fx * side, fy + 0.022, 0.006, -curl * 0.5, 0, 0);
    }
    add(hand, new THREE.CapsuleGeometry(0.0098, 0.024, 4, 8), mats.skin, -side * 0.029, -0.055, 0.012, 0.15, 0, side * 0.72);
    add(hand, new THREE.CylinderGeometry(0.0112, 0.0112, 0.017, 8), mats.glove, -side * 0.026, -0.042, 0.010, 0.15, 0, side * 0.72);
    arms[key] = { shoulder, elbow, hand };
  }

  // ---------------- Head (slim feminine stylized face)
  const head = new THREE.Group(); head.position.set(0, ly(1.665), 0.010); body.add(head);
  const headRings = [
    { y: -0.042, rx: 0.021, rz: 0.025, cz: 0.028 },
    { y: -0.028, rx: 0.039, rz: 0.045, cz: 0.017 },
    { y: -0.006, rx: 0.055, rz: 0.062, cz: 0.010 },
    { y: 0.019, rx: 0.066, rz: 0.076, cz: 0.005 },
    { y: 0.055, rx: 0.074, rz: 0.087, cz: 0.002 },
    { y: 0.092, rx: 0.080, rz: 0.096, cz: 0.000 },
    { y: 0.130, rx: 0.078, rz: 0.094, cz: -0.002 },
    { y: 0.165, rx: 0.068, rz: 0.084, cz: -0.004 },
    { y: 0.195, rx: 0.050, rz: 0.064, cz: -0.006 },
    { y: 0.218, rx: 0.025, rz: 0.031, cz: -0.008 },
    { y: 0.226, rx: 0.004, rz: 0.005, cz: -0.008 },
  ];
  add(head, buildLoft(headRings, 30, { uvU: 1, uvV: 1 }), mats.skin, 0, 0, 0);
  // ears + silver earrings (hoop & stud)
  for (const sx of [1, -1]) {
    add(head, UNIT_SPHERE, mats.skin, sx * 0.079, 0.086, -0.010, 0.05, 0, sx * -0.12, 0.012, 0.024, 0.018);
    add(head, UNIT_SPHERE, mats.skinShade, sx * 0.084, 0.086, -0.006, 0, 0, 0, 0.0045, 0.013, 0.009);
    add(head, new THREE.TorusGeometry(0.0125, 0.0022, 6, 14), mats.silver, sx * 0.082, 0.058, 0.000, 0.0, Math.PI / 2, 0.10);
    add(head, UNIT_SPHERE, mats.silver, sx * 0.085, 0.094, -0.004, 0, 0, 0, 0.0036, 0.0036, 0.0036);
    if (sx === 1) add(head, new THREE.TorusGeometry(0.008, 0.0018, 6, 12), mats.silver, 0.083, 0.088, 0.006, 0, Math.PI / 2, 0);
  }
  // brow ridge subtle
  add(head, UNIT_SPHERE, mats.skinShade, 0, 0.119, 0.072, 0, 0, 0, 0.062, 0.007, 0.018);
  // slim feminine nose
  add(head, new THREE.CapsuleGeometry(0.0068, 0.028, 4, 10), mats.skin, 0, 0.094, 0.090, -0.16, 0, 0, 1.0, 1.0, 0.95);
  add(head, UNIT_SPHERE, mats.skin, 0, 0.060, 0.1005, 0, 0, 0, 0.0102, 0.0088, 0.0112);
  for (const sx of [1, -1]) {
    add(head, UNIT_SPHERE, mats.skin, sx * 0.0096, 0.0550, 0.0940, 0, 0, 0, 0.0070, 0.0062, 0.0080);
    add(head, UNIT_SPHERE, mats.mouthLine, sx * 0.0056, 0.0492, 0.1025, 0, 0, 0, 0.0026, 0.0022, 0.0022);
  }
  // eyebrows (slim, softly arched)
  for (const sx of [1, -1]) {
    add(head, UNIT_BOX, mats.brow, sx * 0.029, 0.1085, 0.0940, 0.10, sx * -0.22, sx * 0.16, 0.030, 0.0052, 0.008);
    add(head, UNIT_BOX, mats.brow, sx * 0.051, 0.1120, 0.0872, 0.10, sx * -0.52, sx * -0.16, 0.026, 0.0044, 0.007);
    add(head, UNIT_SPHERE, mats.brow, sx * 0.0150, 0.1062, 0.0962, 0, 0, 0, 0.0072, 0.0042, 0.006);
  }
  // eyes (almond, defined lashes, dark brown iris)
  for (const sx of [1, -1]) {
    add(head, UNIT_SPHERE, mats.eyeWhite, sx * 0.034, 0.0905, 0.0872, 0, 0, 0, 0.0172, 0.0100, 0.0080);
    add(head, UNIT_SPHERE, mats.iris, sx * 0.034, 0.0905, 0.0932, 0, 0, 0, 0.0080, 0.0080, 0.0036);
    add(head, UNIT_SPHERE, mats.pupil, sx * 0.034, 0.0905, 0.0960, 0, 0, 0, 0.0037, 0.0037, 0.0018);
    add(head, UNIT_SPHERE, mats.catch, sx * 0.034 + 0.0030, 0.0936, 0.0977, 0, 0, 0, 0.0018, 0.0018, 0.0011);
    add(head, UNIT_BOX, mats.lash, sx * 0.034, 0.1000, 0.0922, 0.20, 0, sx * 0.08, 0.040, 0.0032, 0.008);
    add(head, UNIT_BOX, mats.lash, sx * 0.0545, 0.1010, 0.0872, 0.20, sx * -0.5, sx * -0.10, 0.013, 0.0030, 0.006); // outer lash flick
    add(head, UNIT_BOX, mats.skin, sx * 0.034, 0.1042, 0.0916, 0.22, 0, sx * 0.05, 0.044, 0.0060, 0.011);
    add(head, UNIT_BOX, mats.skinShade, sx * 0.034, 0.0806, 0.0912, -0.18, 0, 0, 0.034, 0.0024, 0.005);
  }
  // lips (fuller, muted rose-brown)
  add(head, UNIT_SPHERE, mats.lip, -0.0088, 0.0228, 0.0856, 0, 0, 0.10, 0.0118, 0.0042, 0.0085);
  add(head, UNIT_SPHERE, mats.lip, 0.0088, 0.0228, 0.0856, 0, 0, -0.10, 0.0118, 0.0042, 0.0085);
  add(head, UNIT_SPHERE, mats.lipLower, 0, 0.0118, 0.0854, 0, 0, 0, 0.0192, 0.0062, 0.0095);
  add(head, UNIT_BOX, mats.mouthLine, 0, 0.0178, 0.0908, 0, 0, 0, 0.036, 0.0016, 0.0032);
  for (const sx of [1, -1]) add(head, UNIT_SPHERE, mats.mouthLine, sx * 0.0182, 0.0182, 0.0872, 0, 0, 0, 0.0024, 0.0018, 0.0028);
  add(head, UNIT_SPHERE, mats.skinShade, 0, 0.000, 0.076, 0, 0, 0, 0.010, 0.0036, 0.005);

  // ---------------- Dark espresso layered wolf-cut
  const hairRoot = new THREE.Group(); head.add(hairRoot);
  {
    const capGeo = new THREE.SphereGeometry(0.097, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45);
    add(hairRoot, capGeo, mats.hair[0], 0, 0.110, -0.006, 0, 0, 0, 0.97, 1.03, 1.0);
  }
  // back & side masses
  add(hairRoot, UNIT_SPHERE, mats.hair[0], 0, 0.080, -0.052, 0.10, 0, 0, 0.084, 0.104, 0.056);
  for (const sx of [1, -1]) {
    add(hairRoot, UNIT_SPHERE, mats.hair[1], sx * 0.075, 0.092, -0.010, 0.08, sx * 0.25, sx * -0.15, 0.021, 0.064, 0.047);
    add(hairRoot, UNIT_SPHERE, mats.hair[0], sx * 0.079, 0.060, -0.020, 0.08, sx * 0.2, 0, 0.017, 0.042, 0.036);
  }
  // top volume lobes
  const fTop = [
    { x: -0.022, y: 0.198, z: -0.004, s: [0.046, 0.028, 0.072], ry: 0.22, rz: 0.20, c: 1 },
    { x: 0.036, y: 0.197, z: -0.008, s: [0.042, 0.027, 0.070], ry: -0.25, rz: -0.20, c: 2 },
    { x: -0.036, y: 0.190, z: 0.042, s: [0.032, 0.024, 0.040], ry: -0.30, rz: 0.20, c: 2 },
    { x: 0.040, y: 0.188, z: 0.042, s: [0.030, 0.023, 0.040], ry: 0.30, rz: -0.22, c: 3 },
    { x: 0.000, y: 0.190, z: -0.058, s: [0.054, 0.032, 0.050], ry: 0.0, rz: 0.0, c: 0 },
    { x: 0.004, y: 0.196, z: 0.030, s: [0.030, 0.022, 0.040], ry: 0.05, rz: 0.12, c: 2 },
  ];
  for (const h of fTop) add(hairRoot, UNIT_SPHERE, mats.hair[h.c], h.x, h.y, h.z, 0.12, h.ry, h.rz, ...h.s);
  // curtain bangs, face-framing locks and back wolf layers (wavy strand tubes)
  const fStrands = [
    // left curtain bang sweeping from the part past the cheek to the jaw
    [[[0.008, 0.202, 0.046], [-0.018, 0.188, 0.078], [-0.048, 0.162, 0.088], [-0.074, 0.128, 0.080], [-0.086, 0.090, 0.062], [-0.084, 0.048, 0.050], [-0.074, 0.012, 0.036]], 0.018, 2],
    // right curtain bang
    [[[0.016, 0.202, 0.046], [0.038, 0.189, 0.076], [0.060, 0.164, 0.086], [0.080, 0.130, 0.078], [0.088, 0.092, 0.060], [0.084, 0.050, 0.048], [0.074, 0.014, 0.034]], 0.017, 1],
    // wispy forehead pieces (above the brows)
    [[[0.004, 0.196, 0.060], [-0.008, 0.178, 0.086], [-0.016, 0.155, 0.094], [-0.026, 0.134, 0.090]], 0.010, 3],
    [[[0.022, 0.195, 0.060], [0.034, 0.177, 0.086], [0.044, 0.156, 0.091], [0.050, 0.138, 0.085]], 0.009, 2],
    [[[0.000, 0.194, 0.066], [0.010, 0.176, 0.090], [0.004, 0.154, 0.097], [-0.004, 0.136, 0.092]], 0.0075, 2],
    // side locks in front of the ears
    [[[-0.074, 0.160, 0.020], [-0.086, 0.118, 0.034], [-0.088, 0.076, 0.032], [-0.080, 0.036, 0.020], [-0.070, 0.004, 0.010]], 0.014, 1],
    [[[0.074, 0.160, 0.020], [0.085, 0.118, 0.033], [0.087, 0.076, 0.031], [0.080, 0.036, 0.019], [0.071, 0.004, 0.009]], 0.0135, 2],
    // back wolf-cut layers flicking out at the nape
    [[[0.004, 0.198, -0.048], [-0.006, 0.160, -0.086], [0.006, 0.115, -0.096], [-0.004, 0.070, -0.092], [0.006, 0.030, -0.084], [0.018, -0.004, -0.066]], 0.022, 1],
    [[[-0.030, 0.194, -0.034], [-0.062, 0.162, -0.068], [-0.078, 0.122, -0.080], [-0.076, 0.078, -0.075], [-0.070, 0.038, -0.064], [-0.082, 0.006, -0.048]], 0.019, 0],
    [[[0.032, 0.194, -0.034], [0.064, 0.162, -0.068], [0.079, 0.122, -0.080], [0.077, 0.078, -0.075], [0.071, 0.038, -0.064], [0.083, 0.006, -0.048]], 0.019, 2],
    [[[-0.048, 0.090, -0.070], [-0.054, 0.045, -0.078], [-0.068, 0.012, -0.064]], 0.014, 2],
    [[[0.048, 0.090, -0.070], [0.054, 0.045, -0.078], [0.068, 0.012, -0.064]], 0.014, 0],
    [[[-0.042, 0.178, -0.060], [-0.058, 0.140, -0.086], [-0.050, 0.100, -0.090]], 0.014, 3],
    [[[0.044, 0.178, -0.060], [0.059, 0.140, -0.086], [0.051, 0.100, -0.090]], 0.014, 1],
  ];
  for (const [pts, r, c] of fStrands) {
    const rr = r * 0.9;
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    hairRoot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, rr, 6, false), mats.hair[c]));
    const tip = pts[pts.length - 1], rootP = pts[0];
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], tip[0], tip[1], tip[2], 0, 0, 0, rr * 0.9, rr * 0.8, rr * 0.9);
    add(hairRoot, UNIT_SPHERE_LO, mats.hair[c], rootP[0], rootP[1], rootP[2], 0, 0, 0, rr * 1.02, rr * 1.02, rr * 1.02);
  }

  // ---------------- Animation
  let phase = 0.6, jumpBlend = 0, enterBlend = 0;
  function update(dt, time, opts = {}) {
    if (opts.riding) {
      model.position.y = 0;
      legs.L.hip.rotation.set(-1.00, 0, -0.14); legs.R.hip.rotation.set(-1.00, 0, 0.14);
      legs.L.knee.rotation.set(1.34, 0, 0); legs.R.knee.rotation.set(1.34, 0, 0);
      legs.L.foot.rotation.set(0.22, 0, 0); legs.R.foot.rotation.set(0.22, 0, 0);
      body.rotation.set(0.28, 0, 0); head.rotation.set(-0.17, 0, 0);
      arms.L.shoulder.rotation.set(-1.10, 0, 0.17); arms.R.shoulder.rotation.set(-1.10, 0, -0.17);
      arms.L.elbow.rotation.set(-0.58, 0, 0); arms.R.elbow.rotation.set(-0.58, 0, 0);
      arms.L.hand.rotation.set(0.08, 0, 0); arms.R.hand.rotation.set(0.08, 0, 0);
      if (typeof hairRoot !== 'undefined' && hairRoot) hairRoot.rotation.set(-0.08, 0, 0);
      return;
    }
    const speed = Math.max(0, opts.speed || 0);
    const moving = speed > 0.25 && (opts.grounded !== false);
    const run = speed > 5.4;
    if (moving) phase += dt * (4.9 + Math.min(speed, 10) * 1.04);
    jumpBlend += ((opts.grounded === false ? 1 : 0) - jumpBlend) * Math.min(1, dt * 10);
    enterBlend += ((opts.enter || 0) - enterBlend) * Math.min(1, dt * 12);
    const moveBlend = Math.min(1, speed / 2.2) * (1 - jumpBlend * 0.6);
    const amp = moving ? Math.min(run ? 0.72 : 0.46, 0.18 + speed * 0.088) : 0;
    const armAmp = moving ? Math.min(run ? 0.72 : 0.42, 0.14 + speed * 0.078) : 0;
    const sinL = Math.sin(phase), sinR = Math.sin(phase + Math.PI);
    legs.L.hip.rotation.x = -sinL * amp; legs.R.hip.rotation.x = -sinR * amp;
    legs.L.hip.rotation.z = -0.02 - Math.max(0, Math.sin(phase)) * 0.015 * moveBlend;
    legs.R.hip.rotation.z = 0.02 + Math.max(0, Math.sin(phase + Math.PI)) * 0.015 * moveBlend;
    legs.L.knee.rotation.x = Math.max(0, Math.sin(phase - 0.25)) * (run ? 0.92 : 0.55) * (moving ? 1 : 0) + 0.05;
    legs.R.knee.rotation.x = Math.max(0, Math.sin(phase + Math.PI - 0.25)) * (run ? 0.92 : 0.55) * (moving ? 1 : 0) + 0.05;
    legs.L.foot.rotation.x = -legs.L.hip.rotation.x * 0.35 - legs.L.knee.rotation.x * 0.38;
    legs.R.foot.rotation.x = -legs.R.hip.rotation.x * 0.35 - legs.R.knee.rotation.x * 0.38;
    const idleBreath = (1 - moveBlend) * Math.sin(time * 1.7) * 0.010;
    if (jumpBlend > 0.001) {
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.28, jumpBlend); legs.R.hip.rotation.x = lerp(legs.R.hip.rotation.x, 0.14, jumpBlend);
      legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.92, jumpBlend); legs.R.knee.rotation.x = lerp(legs.R.knee.rotation.x, 0.64, jumpBlend);
    }
    const bob = moving ? Math.abs(Math.sin(phase)) * (run ? 0.028 : 0.018) : idleBreath;
    model.position.y = bob;
    body.rotation.x = (run ? 0.10 : 0.035) * moveBlend + idleBreath * 0.4 + 0.06 * enterBlend;
    body.rotation.y = -Math.sin(phase) * 0.065 * moveBlend;
    body.rotation.z = Math.sin(phase) * 0.034 * moveBlend;
    head.rotation.x = -(run ? 0.07 : 0.02) * moveBlend + Math.sin(time * 0.6) * 0.012 + jumpBlend * -0.10;
    head.rotation.y = Math.sin(phase) * 0.025 * moveBlend + Math.sin(time * 0.43) * 0.035 * (1 - moveBlend);
    head.rotation.z = -body.rotation.y * 0.5;
    arms.L.shoulder.rotation.x = sinL * armAmp + 0.03; arms.R.shoulder.rotation.x = sinR * armAmp + 0.03;
    arms.L.shoulder.rotation.z = 0.085 + idleBreath * 1.5; arms.R.shoulder.rotation.z = -0.085 - idleBreath * 1.5;
    arms.L.elbow.rotation.x = -(0.24 + Math.max(0, -sinL) * (run ? 0.8 : 0.45) * (moving ? 1 : 0));
    arms.R.elbow.rotation.x = -(0.24 + Math.max(0, -sinR) * (run ? 0.8 : 0.45) * (moving ? 1 : 0));
    arms.L.hand.rotation.x = 0.08; arms.R.hand.rotation.x = 0.08;
    if (jumpBlend > 0.001) {
      arms.L.shoulder.rotation.x = lerp(arms.L.shoulder.rotation.x, -0.68, jumpBlend); arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.68, jumpBlend);
      arms.L.shoulder.rotation.z = lerp(arms.L.shoulder.rotation.z, 0.42, jumpBlend); arms.R.shoulder.rotation.z = lerp(arms.R.shoulder.rotation.z, -0.42, jumpBlend);
      arms.L.elbow.rotation.x = lerp(arms.L.elbow.rotation.x, -0.45, jumpBlend); arms.R.elbow.rotation.x = lerp(arms.R.elbow.rotation.x, -0.45, jumpBlend);
    }
    if (enterBlend > 0.001) {
      body.rotation.x += 0.40 * enterBlend;
      legs.L.hip.rotation.x = lerp(legs.L.hip.rotation.x, -0.5, enterBlend); legs.L.knee.rotation.x = lerp(legs.L.knee.rotation.x, 0.85, enterBlend);
      arms.R.shoulder.rotation.x = lerp(arms.R.shoulder.rotation.x, -0.85, enterBlend);
    }
    hairRoot.rotation.x = -body.rotation.x * 0.22 + Math.sin(time * 1.2) * 0.006 + Math.sin(phase - 0.4) * 0.015 * moveBlend;
    hairRoot.rotation.z = -body.rotation.z * 0.6;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function resetPose() {
    phase = 0.6; jumpBlend = 0; enterBlend = 0;
    model.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); hairRoot.rotation.set(0, 0, 0);
    for (const k of ['L', 'R']) {
      legs[k].hip.rotation.set(0, 0, k === 'L' ? -0.02 : 0.02); legs[k].knee.rotation.set(0, 0, 0); legs[k].foot.rotation.set(0, 0, 0);
      arms[k].shoulder.rotation.set(0, 0, k === 'L' ? 0.085 : -0.085); arms[k].elbow.rotation.set(-0.24, 0, 0); arms[k].hand.rotation.set(0.08, 0, 0);
    }
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  resetPose(); update(0, 0, { speed: 0, grounded: true });
  return { group: root, rig: { root, model, body, head, arms, legs, hairRoot }, mats, update, resetPose, setVisible(v) { root.visible = v; } };
}

// ============================================================ Simple NPC pedestrian (cast-inspired outfits)
const PED_OUTFITS = [
  // 0 Danny — black printed tee, silver chain, messy curly brown hair
  { top: 0x1b1c22, bottom: 0x2b2d38, hair: 0x4a2f1f, skin: 0xd9a07c, curly: true, chain: true, print: 0x8b6fe0 },
  // 1 Sophia — red top, long dark-brown hair
  { top: 0xb9344c, bottom: 0x262b3d, hair: 0x3b2619, skin: 0xdca384, longHair: true, tank: true },
  // 2 Bradley — black & cream varsity jacket
  { top: 0x1b1d24, sleeve: 0xd8d2c4, bottom: 0x24262e, hair: 0x4a3121, skin: 0xdfa886, varsity: true, print: 0xe4e0d6 },
  // 3 Victor — black suit, white shirt, sunglasses, goatee
  { top: 0x1b1b20, bottom: 0x16171c, hair: 0x2a1c15, skin: 0xcf9874, suit: true, goatee: true, glass: true },
  // 4 Emma — white tank top, blue jeans, long blonde hair
  { top: 0xf0ede6, bottom: 0x3a527a, hair: 0xd6b77a, skin: 0xf0c6a6, longHair: true, tank: true },
  // 5 Officer Ryan — navy police uniform with black tactical vest & badge, sunglasses
  { top: 0x1c2638, bottom: 0x151b28, hair: 0x221812, skin: 0xcf9874, vest: true, glass: true, glassY: 0.030, glassW: 0.126, glassH: 0.026, cap: false, capColor: 0x16202f },
  // 6 Lucas — light shirt + blue 24/7 apron, cap
  { top: 0xc9ccd2, bottom: 0x23262f, hair: 0x5a3b24, skin: 0xdfa886, apron: true, apronColor: 0x254a7a, cap: true, capColor: 0x1b2740 },
  // ---- street-citizen variations (Miami / LA styles) ----
  // 7 teal hoodie + cargo pants
  { top: 0x1f8f8a, bottom: 0x4a4d3a, hair: 0x6b3f22, skin: 0xc98c66, hoodie: true, print: 0x9be8e0 },
  // 8 white graphic tee + denim shorts, long blonde ponytail
  { top: 0xf2efe8, bottom: 0x4566a0, hair: 0xe0c07a, skin: 0xe7b592, longHair: true, shorts: true, print: 0xff5f8f, tank: true },
  // 9 purple crop top + cargo shorts
  { top: 0x7b4bd6, bottom: 0x3b3f4a, hair: 0x1c1410, skin: 0x8a5a3c, crop: true, tank: true, shorts: true },
  // 10 black leather jacket + skinny jeans + sunglasses
  { top: 0x1c1d22, bottom: 0x2d3242, hair: 0x14100e, skin: 0xe6b896, leather: true, glass: true, print: 0xaab0c0 },
  // 11 red/white varsity jacket + dark jeans
  { top: 0x8e1f2a, sleeve: 0xe8e2d6, bottom: 0x262a3a, hair: 0x3c2416, skin: 0xd49a76, varsity: true, print: 0xf2efe8 },
  // 12 pastel-blue shirt + beige cargo pants
  { top: 0x7fb2d9, bottom: 0xb0a184, hair: 0x1d1612, skin: 0xb87c58, shirt: true, cap: true, capColor: 0x2a4a72 },
  // 13 mustard hoodie + black jeans, beanie-like short hair
  { top: 0xd9a02c, bottom: 0x1e2028, hair: 0xa8542e, skin: 0xf0c6a6, hoodie: true, crop: false, print: 0xffe2a0 },
  // 14 mint tank + white shorts, dark bun hair
  { top: 0x62c9a8, bottom: 0xe9e4d8, hair: 0x171310, skin: 0x9a6444, tank: true, shorts: true, glass: true },
  // 15 coral crop + light denim shorts, curly auburn hair
  { top: 0xff6a5a, bottom: 0x6f8fbd, hair: 0x8a3f22, skin: 0xdfa886, crop: true, tank: true, shorts: true, curly: true },
];
// soft contact-shadow texture shared by all characters (radial gradient with a tight dark core)
let SHARED_CONTACT_TEX = null;
function getContactShadowTex() {
  if (SHARED_CONTACT_TEX) return SHARED_CONTACT_TEX;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 3, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.80)');
  grd.addColorStop(0.30, 'rgba(0,0,0,0.56)');
  grd.addColorStop(0.62, 'rgba(0,0,0,0.24)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  SHARED_CONTACT_TEX = t; return t;
}
function addContactShadow(parent, w = 0.92, d = 0.64, y = 0.018, opacity = 0.62) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.set(w, d, 1); m.renderOrder = 1;
  parent.add(m); return m;
}
function toneHex(hex, l) { return new THREE.Color(hex).offsetHSL(0, 0, l).getHex(); }


// merge several rigid primitives (same material) into ONE BufferGeometry to cut draw calls
function mergePartsGeo(parts) {
  const pos = [], nor = [], uv = [];
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), vp = new THREE.Vector3(), vs = new THREE.Vector3();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    e.set((part.r && part.r[0]) || 0, (part.r && part.r[1]) || 0, (part.r && part.r[2]) || 0, 'YXZ');
    q.setFromEuler(e);
    vp.set(...(part.p || [0, 0, 0])); vs.set(...(part.s || [1, 1, 1]));
    m.compose(vp, q, vs);
    g.applyMatrix4(m);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    for (let i = 0; i < pa.count; i++) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      nor.push(na.getX(i), na.getY(i), na.getZ(i));
      uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

export function createPedestrian(seed = 0) {
  const box = UNIT_BOX;
  const o = PED_OUTFITS[((seed % PED_OUTFITS.length) + PED_OUTFITS.length) % PED_OUTFITS.length];
  const leather = !!o.leather, varsity = !!o.varsity, isSuit = !!o.suit, tankTop = !!o.tank || !!o.crop;
  const topRough = leather ? 0.34 : isSuit ? 0.50 : varsity ? 0.64 : 0.84;
  const topMetal = leather ? 0.06 : 0.02;
  const topEnv = leather ? 1.25 : isSuit ? 0.7 : 0.45;
  const m = {
    skin: new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.56, metalness: 0.0, envMapIntensity: 0.45 }),
    lip: new THREE.MeshStandardMaterial({ color: toneHex(o.skin, -0.20), roughness: 0.5, metalness: 0.0 }),
    top: new THREE.MeshStandardMaterial({ color: o.top, roughness: topRough, metalness: topMetal, envMapIntensity: topEnv }),
    sleeve: new THREE.MeshStandardMaterial({ color: o.sleeve !== undefined ? o.sleeve : o.top, roughness: varsity ? 0.68 : topRough, metalness: varsity ? 0.02 : topMetal, envMapIntensity: topEnv }),
    bottom: new THREE.MeshStandardMaterial({ color: o.bottom, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.4 }),
    hair: new THREE.MeshStandardMaterial({ color: o.hair, roughness: 0.50, metalness: 0.05, envMapIntensity: 0.55 }),
    shoe: new THREE.MeshStandardMaterial({ color: o.vest ? 0x121419 : 0xf2eee6, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.65 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.78, metalness: 0.0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x12141c, roughness: 0.10, metalness: 0.65, envMapIntensity: 1.65 }),
    accent: new THREE.MeshStandardMaterial({ color: o.apronColor || o.capColor || 0x254a7a, roughness: 0.78, metalness: 0.02 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd8c06a, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.35 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc8ccd6, roughness: 0.2, metalness: 0.9, envMapIntensity: 1.4 }),
    print: new THREE.MeshStandardMaterial({ color: o.print !== undefined ? o.print : 0x999999, roughness: 0.8 }),
  };
  const root = new THREE.Group();
  const model = new THREE.Group(); root.add(model);

  // ---------------- legs (hip y=0.9) — tapered thigh/knee/calf, ankle, sneaker flush with the ground (y=0)
  const hipX = 0.088, hipY = 0.9;
  const legs = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const hip = new THREE.Group(); hip.position.set(hipX * side, hipY, 0); model.add(hip);
    if (o.shorts) {
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(0.087, 0.080, 0.30, 12), p: [0, -0.15, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.295, 0], s: [0.080, 0.055, 0.080] },
      ]), m.bottom, 0, 0, 0);
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(0.061, 0.047, 0.44, 12), p: [0, -0.535, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.325, 0], s: [0.061, 0.055, 0.061] },
      ]), m.skin, 0, 0, 0);
    } else {
      add(hip, mergePartsGeo([
        { geo: new THREE.CylinderGeometry(0.090, 0.076, 0.39, 12), p: [0, -0.195, 0] },
        { geo: UNIT_SPHERE_LO, p: [0, -0.39, 0], s: [0.077, 0.068, 0.077] },
        { geo: new THREE.CylinderGeometry(0.075, 0.063, 0.37, 12), p: [0, -0.575, 0] },
        { geo: new THREE.CylinderGeometry(0.063, 0.066, 0.05, 12), p: [0, -0.775, 0] },
      ]), m.bottom, 0, 0, 0);
    }
    // ankle + low-top sneaker (batched per material: 4 meshes per foot instead of 12)
    add(hip, mergePartsGeo([
      { geo: new THREE.CylinderGeometry(0.038, 0.044, 0.065, 8), p: [0, -0.812, 0] },
      { geo: UNIT_SPHERE_LO, p: [0, -0.852, 0.165], s: [0.047, 0.031, 0.050] },
    ]), m.skin, 0, 0, 0);
    add(hip, mergePartsGeo([
      { geo: box, p: [0, -0.848, 0.052], s: [0.098, 0.070, 0.235] },
      { geo: box, p: [0, -0.848, -0.040], s: [0.094, 0.078, 0.070] },
    ]), m.shoe, 0, 0, 0);
    add(hip, mergePartsGeo([
      { geo: box, p: [0, -0.884, 0.055], s: [0.104, 0.026, 0.250] },
      { geo: box, p: [0, -0.808, 0.034], r: [0.2, 0, 0], s: [0.060, 0.007, 0.014] },
      { geo: box, p: [0, -0.808, 0.064], r: [0.2, 0, 0], s: [0.060, 0.007, 0.014] },
    ]), m.white, 0, 0, 0);
    add(hip, box, m.dark, 0, -0.895, 0.055, 0, 0, 0, 0.106, 0.010, 0.254);
    legs[key] = hip;
  }
  // pelvis / waist core — bridges thighs to torso so the midriff never opens a hole (cast/NPC fix)
  add(model, new THREE.CylinderGeometry(0.143, 0.151, 0.17, 16, 1, false), m.bottom, 0, 0.805, 0, 0, 0, 0, 1.03, 1, 0.68);
  add(model, new THREE.SphereGeometry(0.144, 16, 10), m.bottom, 0, 0.740, 0, 0, 0, 0, 1.03, 0.74, 0.68);
  const waistMat = tankTop ? m.skin : m.top;
  add(model, new THREE.CylinderGeometry(0.128, 0.138, 0.15, 16, 1, false), waistMat, 0, 0.905, 0, 0, 0, 0, 1.06, 1, 0.68);

  // ---------------- torso (lofted: waist → chest → shoulders → neck base)
  const body = new THREE.Group(); body.position.set(0, hipY, 0); model.add(body);
  const TR = (y, rx, rz) => ({ y, rx, rz });
  const torsoAll = [TR(-0.07, 0.132, 0.094), TR(0.03, 0.128, 0.090), TR(0.12, 0.140, 0.098), TR(0.25, 0.164, 0.109), TR(0.36, 0.184, 0.116), TR(0.45, 0.182, 0.112), TR(0.512, 0.126, 0.092), TR(0.548, 0.072, 0.066)];
  if (tankTop) {
    add(body, buildLoft([TR(-0.07, 0.132, 0.094), TR(0.03, 0.128, 0.090), TR(0.12, 0.140, 0.098), TR(0.24, 0.162, 0.108)], 20, { uvU: 2, uvV: 1.4 }), m.skin, 0, 0, 0);
    add(body, buildLoft([TR(0.225, 0.158, 0.106), TR(0.36, 0.185, 0.117), TR(0.435, 0.184, 0.113)], 20, { uvU: 2, uvV: 1.4 }), m.top, 0, 0, 0);
    add(body, buildLoft([TR(0.42, 0.184, 0.113), TR(0.512, 0.126, 0.092), TR(0.548, 0.072, 0.066)], 20, { uvU: 2, uvV: 1 }), m.skin, 0, 0, 0);
  } else {
    add(body, buildLoft(torsoAll, 22, { uvU: 2, uvV: 2.2 }), m.top, 0, 0, 0);
  }

  // ---- outfit details (on the new torso)
  if (o.print !== undefined) {
    add(body, box, m.print, o.varsity ? -0.085 : 0, o.varsity ? 0.34 : 0.30, 0.106, 0, 0, 0, o.varsity ? 0.07 : 0.16, o.varsity ? 0.09 : 0.12, 0.012);
    if (o.varsity) add(body, box, m.top, -0.085, 0.34, 0.114, 0, 0, 0, 0.035, 0.045, 0.012);
  }
  if (o.chain) add(body, new THREE.TorusGeometry(0.085, 0.007, 6, 18), m.silver, 0, 0.455, 0.024, Math.PI / 2 + 0.55, 0, 0);
  if (o.varsity) {
    for (const sx of [1, -1]) add(body, new THREE.CylinderGeometry(0.070, 0.074, 0.10, 10, 1, true), m.top, sx * 0.145, 0.105, 0, 0, 0, 0);
    // ribbed collar + zip line
    add(body, box, m.white, 0, 0.512, 0.03, 0, 0, 0, 0.20, 0.05, 0.12);
    add(body, box, m.dark, 0, 0.30, 0.106, 0, 0, 0, 0.012, 0.40, 0.012);
  }
  if (o.suit) {
    add(body, box, m.white, 0, 0.415, 0.092, 0, 0, 0, 0.10, 0.19, 0.034);
    for (const sx of [1, -1]) add(body, box, m.dark, sx * 0.062, 0.385, 0.108, 0, 0, sx * 0.30, 0.050, 0.27, 0.022);
    add(body, box, m.dark, 0, 0.50, 0.0, 0, 0, 0, 0.24, 0.06, 0.17); // suit collar
  }
  if (o.vest) {
    // black tactical vest over navy shirt + POLICE patch + gold badge
    add(body, box, m.dark, 0, 0.27, 0.0, 0, 0, 0, 0.345, 0.38, 0.225);
    for (let k = 0; k < 3; k++) add(body, box, new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.76, metalness: 0.06 }), -0.09 + k * 0.09, 0.18, 0.122, 0, 0, 0, 0.078, 0.11, 0.03);
    add(body, box, m.white, -0.10, 0.34, 0.118, 0, 0, 0, 0.10, 0.036, 0.012);
    add(body, box, m.dark, -0.10, 0.34, 0.126, 0, 0, 0, 0.03, 0.018, 0.010);
    add(body, UNIT_SPHERE_LO, m.gold, 0.085, 0.42, 0.112, 0, 0, 0, 0.034, 0.040, 0.012);
    add(body, box, m.silver, 0, 0.26, 0.115, 0, 0, 0, 0.24, 0.02, 0.01);
  }
  if (o.apron) {
    add(body, box, m.accent, 0, 0.20, 0.096, 0, 0, 0, 0.235, 0.42, 0.03);
    for (const sx of [1, -1]) addBeam(body, [sx * 0.085, 0.41, 0.098], [sx * 0.11, 0.52, 0.015], 0.024, 0.012, m.accent);
    add(body, box, new THREE.MeshStandardMaterial({ color: 0x49b36d, roughness: 0.7 }), 0.04, 0.32, 0.115, 0, 0, 0.12, 0.095, 0.045, 0.01);
    add(body, box, new THREE.MeshStandardMaterial({ color: 0xe07a3a, roughness: 0.7 }), -0.025, 0.32, 0.117, 0, 0, 0.12, 0.035, 0.040, 0.01);
    add(body, box, m.white, 0, 0.40, 0.100, 0, 0, 0, 0.085, 0.075, 0.02);
  }
  if (o.hoodie) {
    add(body, UNIT_SPHERE_LO, m.top, 0, 0.49, -0.092, 0.18, 0, 0, 0.115, 0.075, 0.075);
    add(body, box, new THREE.MeshStandardMaterial({ color: (o.top & 0xfefefe) >> 1, roughness: 0.84 }), 0, 0.14, 0.108, 0, 0, 0, 0.20, 0.14, 0.03);
    for (const sx of [1, -1]) add(body, box, m.white, sx * 0.035, 0.385, 0.104, 0, 0, sx * 0.10, 0.012, 0.16, 0.012);
  }
  if (o.leather) {
    add(body, box, m.silver, 0.02, 0.28, 0.105, 0, 0, 0.05, 0.014, 0.44, 0.012);
    add(body, box, m.dark, 0, 0.445, 0.0, 0, 0, 0, 0.30, 0.085, 0.24);
    for (const sx of [1, -1]) add(body, box, m.print, sx * 0.14, 0.475, 0.02, 0, 0, sx * 0.18, 0.09, 0.022, 0.05);
    add(body, box, m.silver, -0.075, 0.34, 0.108, 0, 0, -0.55, 0.02, 0.09, 0.012);
  }
  if (o.shirt) {
    add(body, box, m.white, 0, 0.455, 0.04, 0, 0, 0, 0.15, 0.075, 0.14);
    add(body, box, m.silver, 0, 0.30, 0.110, 0, 0, 0, 0.014, 0.36, 0.01);
    for (const y of [0.20, 0.30, 0.40]) add(body, UNIT_SPHERE_LO, m.dark, 0, y, 0.112, 0, 0, 0, 0.011, 0.011, 0.008);
  }

  // ---------------- arms (shoulder cap → upper arm → elbow → forearm → hand + thumb)
  const arms = {};
  for (const side of [1, -1]) {
    const key = side === 1 ? 'L' : 'R';
    const sh = new THREE.Group(); sh.position.set(side * 0.185, 0.45, 0); body.add(sh);
    const sleeveMat = tankTop ? m.skin : (varsity ? m.sleeve : m.top);
    const foreMat = (tankTop || o.apron) ? m.skin : sleeveMat;
    add(sh, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, 0, 0], s: [0.072, 0.068, 0.072] },
      { geo: new THREE.CylinderGeometry(0.060, 0.051, 0.24, 10), p: [0, -0.13, 0] },
    ]), sleeveMat, 0, 0, 0);
    add(sh, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, -0.265, 0], s: [0.052, 0.052, 0.052] },
      { geo: new THREE.CylinderGeometry(0.051, 0.041, 0.25, 10), p: [0, -0.395, 0] },
      { geo: new THREE.CylinderGeometry(0.035, 0.041, 0.045, 8), p: [0, -0.52, 0] },
    ]), foreMat, 0, 0, 0);
    add(sh, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, -0.572, 0.004], s: [0.040, 0.055, 0.034] },
      { geo: UNIT_SPHERE_LO, p: [side * 0.030, -0.552, 0.022], s: [0.016, 0.033, 0.018] },
    ]), m.skin, 0, 0, 0);
    sh.rotation.z = side * 0.075;
    arms[key] = sh;
  }

  // ---------------- neck, head, face, hair
  add(body, new THREE.CylinderGeometry(0.050, 0.058, 0.115, 12), m.skin, 0, 0.56, 0);
  const head = new THREE.Group(); head.position.set(0, 0.67, 0); body.add(head);
  add(head, mergePartsGeo([
    { geo: UNIT_SPHERE_LO, p: [0, 0.008, -0.004], s: [0.098, 0.122, 0.104] },
    { geo: UNIT_SPHERE_LO, p: [0, -0.056, 0.020], s: [0.070, 0.070, 0.076] },
    { geo: UNIT_SPHERE_LO, p: [0.096, -0.004, -0.006], s: [0.017, 0.030, 0.024] },
    { geo: UNIT_SPHERE_LO, p: [-0.096, -0.004, -0.006], s: [0.017, 0.030, 0.024] },
    { geo: UNIT_SPHERE_LO, p: [0, -0.010, 0.101], r: [0.25, 0, 0], s: [0.014, 0.026, 0.024] },
  ]), m.skin, 0, 0, 0); // cranium + jaw/chin + ears + nose in one mesh
  add(head, mergePartsGeo([
    { geo: box, p: [0.038, 0.036, 0.094], r: [0, 0, -0.10], s: [0.044, 0.008, 0.012] },
    { geo: box, p: [-0.038, 0.036, 0.094], r: [0, 0, 0.10], s: [0.044, 0.008, 0.012] },
  ]), m.hair, 0, 0, 0); // brows
  if (!o.glass) {
    add(head, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0.036, 0.013, 0.091], r: [0, 0, 0.05], s: [0.020, 0.013, 0.010] },
      { geo: UNIT_SPHERE_LO, p: [-0.036, 0.013, 0.091], r: [0, 0, -0.05], s: [0.020, 0.013, 0.010] },
    ]), m.white, 0, 0, 0);
    add(head, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0.036, 0.012, 0.098], s: [0.009, 0.010, 0.006] },
      { geo: UNIT_SPHERE_LO, p: [-0.036, 0.012, 0.098], s: [0.009, 0.010, 0.006] },
      { geo: box, p: [0.036, 0.028, 0.094], r: [0, 0, 0.14], s: [0.026, 0.005, 0.008] },
      { geo: box, p: [-0.036, 0.028, 0.094], r: [0, 0, -0.14], s: [0.026, 0.005, 0.008] },
    ]), m.dark, 0, 0, 0);
  }
  add(head, box, m.lip, 0, -0.050, 0.090, 0.08, 0, 0, 0.040, 0.008, 0.010);
  if (o.longHair) {
    add(head, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, -0.13, -0.062], r: [0.10, 0, 0], s: [0.106, 0.23, 0.062] },
      { geo: UNIT_SPHERE_LO, p: [0.078, -0.10, -0.020], r: [0.05, 0, 0], s: [0.040, 0.19, 0.052] },
      { geo: UNIT_SPHERE_LO, p: [-0.078, -0.10, -0.020], r: [0.05, 0, 0], s: [0.040, 0.19, 0.052] },
      { geo: UNIT_SPHERE_LO, p: [0.082, 0.010, 0.022], r: [0, 0.25, 0], s: [0.034, 0.105, 0.048] },
      { geo: UNIT_SPHERE_LO, p: [-0.082, 0.010, 0.022], r: [0, -0.25, 0], s: [0.034, 0.105, 0.048] },
    ]), m.hair, 0, 0, 0);
  }
  if (!o.cap) {
    add(head, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, 0.038, -0.022], s: [0.108, 0.112, 0.110] },
      { geo: UNIT_SPHERE_LO, p: [0, 0.086, 0.030], s: [0.086, 0.050, 0.074] },
      { geo: UNIT_SPHERE_LO, p: [0.062, 0.056, 0.036], r: [0, 0.4, -0.35], s: [0.046, 0.052, 0.058] },
      { geo: UNIT_SPHERE_LO, p: [-0.062, 0.056, 0.036], r: [0, -0.4, 0.35], s: [0.046, 0.052, 0.058] },
      { geo: UNIT_SPHERE_LO, p: [0, 0.020, -0.070], s: [0.096, 0.095, 0.060] },
    ]), m.hair, 0, 0, 0);
  }
  if (o.curly) {
    const curls = [[-0.07, 0.09, 0.03], [-0.03, 0.118, 0.055], [0.025, 0.12, 0.05], [0.07, 0.092, 0.03], [-0.085, 0.05, -0.01], [0.085, 0.05, -0.01], [0.0, 0.115, -0.035]];
    add(head, mergePartsGeo(curls.map(([cx, cy, cz]) => ({ geo: UNIT_SPHERE_LO, p: [cx, cy, cz], s: [0.045, 0.040, 0.045] }))), m.hair, 0, 0, 0);
  }
  if (o.cap) {
    add(head, mergePartsGeo([
      { geo: UNIT_SPHERE_LO, p: [0, 0.085, -0.004], s: [0.112, 0.070, 0.110] },
      { geo: box, p: [0, 0.072, 0.115], r: [0.10, 0, 0], s: [0.170, 0.014, 0.110] },
      { geo: new THREE.CylinderGeometry(0.104, 0.108, 0.03, 10, 1, true), p: [0, 0.045, -0.01] },
    ]), m.accent, 0, 0, 0);
    add(head, box, m.white, 0, 0.118, 0.085, -0.28, 0, 0, 0.07, 0.03, 0.01);
    add(head, UNIT_SPHERE_LO, m.hair, 0, 0.020, -0.078, 0, 0, 0, 0.094, 0.080, 0.050); // hair under cap
  }
  if (o.glass) {
    const gy = o.glassY !== undefined ? o.glassY : 0.016;
    add(head, mergePartsGeo([
      { geo: box, p: [0.040, gy, 0.094], r: [0, 0.16, 0], s: [0.060, 0.034, 0.014] },
      { geo: box, p: [-0.040, gy, 0.094], r: [0, -0.16, 0], s: [0.060, 0.034, 0.014] },
      { geo: box, p: [0, gy + 0.004, 0.098], s: [0.026, 0.008, 0.010] },
    ]), m.glass, 0, 0, 0);
    add(head, mergePartsGeo([
      { geo: box, p: [0.091, gy + 0.004, 0.028], s: [0.008, 0.009, 0.13] },
      { geo: box, p: [-0.091, gy + 0.004, 0.028], s: [0.008, 0.009, 0.13] },
    ]), m.dark, 0, 0, 0);
  }
  if (o.goatee) add(head, UNIT_SPHERE_LO, m.hair, 0, -0.068, 0.080, 0, 0, 0, 0.036, 0.026, 0.022);

  // soft contact shadow (grounds the character; no more square black plane)
  const shadow = addContactShadow(model, 0.98, 0.68, 0.016, 0.66);

  let phase = seed * 1.7;
  root.traverse((o2) => { if (o2.isMesh) o2.castShadow = false; });
  return {
    group: root, model, body, head, legs, arms, cast: o, shadow,
    update(dt, speed = 1.3, knocked = 0) {
      if (knocked > 0) { model.rotation.x = Math.min(Math.PI / 2, (1 - knocked / 2.2) * Math.PI * 0.55); model.position.y = 0; return; }
      model.rotation.x = 0;
      phase += dt * (4.2 + speed * 1.1);
      const amp = Math.min(0.55, 0.28 + speed * 0.13);
      const s = Math.sin(phase);
      legs.L.rotation.x = -s * amp; legs.R.rotation.x = s * amp;
      arms.L.rotation.x = s * amp * 0.85; arms.R.rotation.x = -s * amp * 0.85;
      model.position.y = Math.abs(Math.cos(phase)) * 0.016;
      body.rotation.y = -s * 0.045;
      body.rotation.x = 0.04;
    },
  };
}

// ============================================================ VANTA cast — dedicated 3D city NPCs (same 7 outfits, extra accessories)
const CAST_INDEX = { danny: 0, sophia: 1, bradley: 2, victor: 3, emma: 4, ryan: 5, lucas: 6 };
export function createCastNpc(id) {
  const idx = CAST_INDEX[id] !== undefined ? CAST_INDEX[id] : 0;
  const p = createPedestrian(idx);
  p.group.name = 'castNpc-' + id;
  p.model.scale.setScalar(1.045);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2, ...o });
  const silver = mat(0xd6dbe6, { metalness: 0.9, roughness: 0.25 });
  const gold = mat(0xd9b768, { metalness: 0.85, roughness: 0.3 });
  const dark = mat(0x14151a, { roughness: 0.6, metalness: 0.1 });
  const white = mat(0xf0ede8, { roughness: 0.8, metalness: 0.0 });
  const skin = mat(p.cast.skin, { roughness: 0.65, metalness: 0.0 });
  if (id === 'danny') {
    add(p.head, UNIT_SPHERE_LO, mat(0x4a2f1f, { roughness: 0.6 }), 0.02, 0.125, 0.02, 0, 0, 0, 0.070, 0.032, 0.060); // extra messy wave
    add(p.arms.R, UNIT_SPHERE_LO, dark, 0, -0.47, 0.02, 0, 0, 0, 0.056, 0.028, 0.056); // wristband
    add(p.arms.L, UNIT_BOX, dark, 0, -0.49, 0.02, 0, 0, 0, 0.062, 0.028, 0.058); // watch
    add(p.arms.L, UNIT_BOX, silver, 0, -0.49, 0.052, 0, 0, 0, 0.030, 0.030, 0.010);
  } else if (id === 'sophia') {
    for (const sx of [1, -1]) add(p.head, new THREE.TorusGeometry(0.024, 0.004, 6, 14), silver, sx * 0.102, -0.028, 0.0, 0, Math.PI / 2, 0); // hoop earrings
    add(p.body, new THREE.TorusGeometry(0.070, 0.006, 6, 16), gold, 0, 0.445, 0.03, Math.PI / 2 + 0.5, 0, 0); // chain necklace
    add(p.model, UNIT_BOX, mat(0x262b3d), 0, 0.886, 0.0, 0, 0, 0, 0.308, 0.052, 0.202); // waistband on pelvis core
    add(p.model, UNIT_BOX, mat(0xc9a227), 0, 0.886, 0.112, 0, 0, 0, 0.044, 0.034, 0.012); // belt buckle
  } else if (id === 'bradley') {
    add(p.body, UNIT_BOX, white, 0, 0.31, -0.112, 0, 0, 0, 0.115, 0.145, 0.014); // back varsity "A"
    add(p.body, UNIT_BOX, dark, 0, 0.31, -0.120, 0, 0, 0, 0.045, 0.085, 0.012);
    add(p.body, UNIT_BOX, white, 0, 0.34, -0.120, 0, 0, 0, 0.085, 0.022, 0.012);
    add(p.body, UNIT_BOX, dark, 0, 0.53, 0.0, 0, 0, 0, 0.20, 0.07, 0.19); // striped collar
    add(p.head, UNIT_BOX, dark, 0.068, -0.038, 0.06, 0.1, 0.4, 0.2, 0.032, 0.070, 0.012); // neck tattoo hint
  } else if (id === 'victor') {
    add(p.head, UNIT_SPHERE_LO, mat(0x2a1c15, { roughness: 0.5 }), 0, 0.100, -0.022, 0, 0, 0, 0.108, 0.058, 0.106); // slicked-back hair volume
    add(p.head, UNIT_SPHERE_LO, mat(0x2a1c15), 0, 0.052, -0.070, 0, 0, 0, 0.102, 0.072, 0.055);
    add(p.body, UNIT_BOX, white, 0.085, 0.335, 0.116, 0, 0, 0.18, 0.036, 0.024, 0.008); // pocket square
    add(p.body, UNIT_BOX, gold, 0.0, 0.31, 0.112, 0, 0, 0, 0.018, 0.018, 0.010); // tie pin
    add(p.body, UNIT_BOX, dark, 0, 0.19, 0.102, 0, 0, 0, 0.030, 0.26, 0.012); // tie
  } else if (id === 'emma') {
    add(p.body, new THREE.TorusGeometry(0.060, 0.0035, 6, 16), gold, 0, 0.455, 0.045, Math.PI / 2 + 0.5, 0, 0); // delicate necklace
    add(p.body, UNIT_SPHERE_LO, gold, 0, 0.405, 0.104, 0, 0, 0, 0.010, 0.010, 0.006); // pendant
    add(p.model, UNIT_BOX, mat(0x39517a), 0, 0.886, 0, 0, 0, 0, 0.308, 0.052, 0.202); // denim waistband on pelvis core
    add(p.model, UNIT_BOX, mat(0xc9a227), 0, 0.886, 0.112, 0, 0, 0, 0.040, 0.032, 0.012);
  } else if (id === 'ryan') {
    add(p.body, UNIT_BOX, dark, 0.12, 0.43, 0.085, 0, 0, 0.35, 0.045, 0.11, 0.035); // shoulder radio
    add(p.body, UNIT_BOX, dark, 0.152, 0.53, 0.07, 0, 0, 0.2, 0.012, 0.15, 0.012); // radio antenna
    add(p.body, UNIT_BOX, mat(0xf0f3f5), 0.10, 0.345, 0.128, 0, 0, 0, 0.085, 0.028, 0.008); // POLICE strip
    add(p.body, UNIT_BOX, dark, 0.0, 0.50, 0.0, 0, 0, 0, 0.335, 0.032, 0.225); // vest collar
    for (const sx of [1, -1]) add(p.arms[sx === 1 ? 'L' : 'R'], UNIT_BOX, mat(0xd8c06a), 0, -0.30, 0.05, 0, 0, 0, 0.050, 0.050, 0.014); // sleeve patches
    add(p.head, UNIT_BOX, dark, 0, 0.146, -0.010, 0, 0, 0, 0.168, 0.024, 0.184); // cropped hair / cap top raised clear of the face
    add(p.head, UNIT_BOX, mat(0xf0f3f5), 0, 0.122, 0.092, -0.08, 0, 0, 0.070, 0.012, 0.014); // cap brim highlight
  } else if (id === 'lucas') {
    add(p.body, UNIT_BOX, white, -0.085, 0.35, 0.108, 0, 0, 0.06, 0.075, 0.030, 0.010); // name tag
    add(p.body, UNIT_BOX, dark, -0.085, 0.35, 0.114, 0, 0, 0.06, 0.050, 0.012, 0.008);
    add(p.model, UNIT_BOX, mat(0x254a7a), 0, 0.886, 0.0, 0, 0, 0, 0.308, 0.050, 0.202);
    add(p.head, new THREE.TorusGeometry(0.045, 0.006, 5, 12, Math.PI), white, 0, 0.052, 0.088, 0.1, 0, 0); // smile hint
  }
  // ---- v2.5 silhouette polish: extra hair volume layers per cast member
  const hairMat = mat(p.cast.hair, { roughness: 0.5, metalness: 0.05, envMapIntensity: 0.6 });
  if (id === 'danny') {
    for (const [hx, hy, hz, hs] of [[-0.055, 0.108, 0.02, 0.058], [0.045, 0.112, -0.01, 0.060], [0.0, 0.118, -0.05, 0.064], [-0.03, 0.098, 0.055, 0.046]]) {
      add(p.head, UNIT_SPHERE_LO, hairMat, hx, hy, hz, 0, 0, 0, hs, hs * 0.72, hs);
    }
  } else if (id === 'sophia') {
    add(p.head, UNIT_SPHERE_LO, hairMat, 0, 0.072, -0.03, 0, 0, 0, 0.108, 0.086, 0.104);
    for (const sx of [1, -1]) add(p.head, UNIT_SPHERE_LO, hairMat, sx * 0.088, -0.12, -0.01, 0.06, 0, sx * 0.08, 0.036, 0.20, 0.056);
    add(p.head, UNIT_SPHERE_LO, hairMat, 0.03, 0.045, 0.065, 0, 0, -0.4, 0.062, 0.032, 0.045); // side-swept fringe
  } else if (id === 'bradley') {
    add(p.head, UNIT_SPHERE_LO, hairMat, 0.01, 0.105, 0.03, 0, 0, 0, 0.082, 0.040, 0.070); // quiff
    add(p.head, UNIT_SPHERE_LO, hairMat, -0.05, 0.085, -0.03, 0, 0, 0, 0.050, 0.048, 0.070);
  } else if (id === 'victor') {
    add(p.head, UNIT_SPHERE_LO, hairMat, 0.0, 0.118, 0.012, 0.2, 0, 0, 0.084, 0.034, 0.078);
    for (const sx of [1, -1]) add(p.head, UNIT_SPHERE_LO, hairMat, sx * 0.088, 0.02, -0.02, 0, 0, 0, 0.022, 0.062, 0.050); // sideburns
  } else if (id === 'emma') {
    add(p.head, UNIT_SPHERE_LO, hairMat, 0, 0.075, -0.02, 0, 0, 0, 0.106, 0.082, 0.106);
    for (const sx of [1, -1]) add(p.head, UNIT_SPHERE_LO, hairMat, sx * 0.086, -0.10, 0.012, 0.04, 0, sx * 0.06, 0.034, 0.18, 0.048);
    add(p.head, UNIT_SPHERE_LO, hairMat, -0.02, 0.048, 0.062, 0, 0, 0.35, 0.060, 0.030, 0.040);
  } else if (id === 'ryan') {
    add(p.head, UNIT_SPHERE_LO, hairMat, 0, 0.082, -0.045, 0, 0, 0, 0.098, 0.070, 0.058); // hair below cap line
    for (const sx of [1, -1]) add(p.head, UNIT_SPHERE_LO, hairMat, sx * 0.092, 0.030, -0.006, 0, 0, 0, 0.014, 0.040, 0.026);
  }
  return p;
}
