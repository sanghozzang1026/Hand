// v3 geometry helpers shared by the procedural crew head & suit builders.
import * as THREE from '../vendor/three.module.min.js';

export function ellipsoid(r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ws = 18, hs = 14) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = false;
  return m;
}
export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16, open = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function capsule(r, len, mat, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function torus(R, t, mat, x = 0, y = 0, z = 0, rx = Math.PI / 2, seg = 18, ry = 0) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, 6, seg), mat);
  m.position.set(x, y, z); m.rotation.x = rx; if (ry) m.rotation.y = ry; m.castShadow = false;
  return m;
}
// LatheGeometry around Y with optional elliptical scale (x/z) to flatten a torso/limb
export function lathe(profile, mat, seg = 24, sx = 1, sz = 1, x = 0, y = 0, z = 0) {
  const pts = profile.map(p => new THREE.Vector2(Math.max(0.0006, p[0]), p[1]));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, seg), mat);
  m.scale.set(sx, 1, sz); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// accordion bellows profile (real geometry ridges) between y0..y1
export function accordionProfile(r, y0, y1, folds, amp, phase = 0) {
  const out = []; const n = folds * 4;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = y0 + (y1 - y0) * t;
    const k = 0.5 - 0.5 * Math.cos(t * folds * Math.PI * 2 + phase); // 0..1
    out.push([r + amp * (k - 0.5), y]);
  }
  return out;
}
// variable-radius swept tube along a Catmull-Rom curve (hair locks, lips, cords, brows)
export function sweepTube(pts, radii, mat, tubular = 20, radial = 7) {
  const V = pts.map(p => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(V);
  const g = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const pos = g.attributes.position, P0 = new THREE.Vector3();
  const rAt = (t) => {
    if (typeof radii === 'function') return radii(t);
    if (Array.isArray(radii)) { const f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)); return radii[i] + (radii[i + 1] - radii[i]) * (f - i); }
    return radii;
  };
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular; curve.getPointAt(t, P0); const r = rAt(t);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, P0.x + (pos.getX(k) - P0.x) * r, P0.y + (pos.getY(k) - P0.y) * r, P0.z + (pos.getZ(k) - P0.z) * r);
    }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = false;
  return m;
}
// symmetric strut between two points (cylinders aligned along p1→p2)
export function strut(p1, p2, r1, r2, mat, seg = 10) {
  const a = p1.isVector3 ? p1 : new THREE.Vector3(p1[0], p1[1], p1[2]);
  const b = p2.isVector3 ? p2 : new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 ?? r1, r1, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// mirror helper: create mesh for both sides
export function mirrorX(mesh) {
  const m2 = mesh.clone(); m2.position.x *= -1; m2.scale.x *= -1; return m2;
}
