// Static geometry merging — collapses hundreds of small part meshes into a handful of
// per-material draw calls (critical for mobile GPUs & software renderers).
import * as THREE from '../vendor/three.module.min.js';

function mergeGeos(geos) {
  let vCount = 0, iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      pos[(vo + k) * 3] = p.getX(k); pos[(vo + k) * 3 + 1] = p.getY(k); pos[(vo + k) * 3 + 2] = p.getZ(k);
      if (n) { nor[(vo + k) * 3] = n.getX(k); nor[(vo + k) * 3 + 1] = n.getY(k); nor[(vo + k) * 3 + 2] = n.getZ(k); }
      if (u) { uv[(vo + k) * 2] = u.getX(k); uv[(vo + k) * 2 + 1] = u.getY(k); }
    }
    if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[io + k] = a[k] + vo; io += a.length; }
    else { for (let k = 0; k < p.count; k++) idx[io + k] = vo + k; io += p.count; }
    vo += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

function meshRadius(m) {
  const g = m.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const s = m.scale;
  const smax = Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
  return (g.boundingSphere ? g.boundingSphere.radius : 1) * smax;
}

// Merge all static mesh descendants of `root` (except subtrees in keep / userData.keep).
export function mergeStatic(root, opts = {}) {
  const keep = new Set(opts.keep || []);
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const toRemove = [];
  const visit = (node) => {
    if (keep.has(node) || node.userData.keep) return;
    if (node.isMesh && !node.isInstancedMesh && !node.isSprite && !node.isSkinnedMesh && !Array.isArray(node.material)) {
      const r = meshRadius(node);
      if (r < 0.004) return;
      const cast = node.castShadow && r > 0.14;
      const recv = node.receiveShadow;
      const key = node.material.uuid + '|' + (cast ? 1 : 0) + '|' + (recv ? 1 : 0);
      if (!buckets.has(key)) buckets.set(key, { mat: node.material, cast, recv, geos: [] });
      const g = node.geometry.clone();
      const m = new THREE.Matrix4().multiplyMatrices(invRoot, node.matrixWorld);
      g.applyMatrix4(m);
      buckets.get(key).geos.push(g);
      toRemove.push(node);
      return;
    }
    for (const c of [...node.children]) visit(c);
  };
  for (const c of [...root.children]) visit(c);
  for (const n of toRemove) if (n.parent) n.parent.remove(n);
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeos(b.geos), b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    root.add(mesh);
  }
  return root;
}

// Merge mesh descendants of a rig joint into per-material meshes, keeping animated child joints.
export function mergeJoint(joint, keepGroups = []) {
  const keep = new Set(keepGroups);
  joint.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(joint.matrixWorld).invert();
  const buckets = new Map();
  const toRemove = [];
  const visit = (node) => {
    if (node !== joint && keep.has(node)) return;
    if (node.isMesh && !node.isInstancedMesh && !node.isSprite && !Array.isArray(node.material)) {
      const r = meshRadius(node);
      const cast = node.castShadow && r > 0.09;
      const key = node.material.uuid + '|' + (cast ? 1 : 0);
      if (!buckets.has(key)) buckets.set(key, { mat: node.material, cast, geos: [] });
      const g = node.geometry.clone();
      const m = new THREE.Matrix4().multiplyMatrices(inv, node.matrixWorld);
      g.applyMatrix4(m);
      buckets.get(key).geos.push(g);
      toRemove.push(node);
      return;
    }
    for (const c of [...node.children]) visit(c);
  };
  for (const c of [...joint.children]) visit(c);
  for (const n of toRemove) if (n.parent) n.parent.remove(n);
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeos(b.geos), b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = false;
    joint.add(mesh);
  }
  return joint;
}
