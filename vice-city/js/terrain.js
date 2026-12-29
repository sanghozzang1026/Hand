// VANTA v2.8 — NOISE TERRAIN (fBM multi-octave procedural Miami-inspired coast)
// --------------------------------------------------------------------------------------------
// NOT a 1:1 satellite copy (web/iPhone can't hold that); it reproduces Miami's landform traits procedurally:
//   · calm South-Beach style barrier island + dunes west of the bay (x ≈ -570)
//   · shallow → deeper Biscayne-Bay seabed slope from the shoreline (x -276 → -440)
//   · Key-Biscayne style low keys in the south-west + a small north-west key
//   · gentle coastal-park hills north / south of the city + mainland rise east of the districts
//   · a tidal channel south of the architecture strip so the promenade is a real waterfront
// CITY CORE (original city + beach, downtown, architecture strip, skyscraper district) is 100% masked flat:
//   terrain vertices there sit at y = -0.06 *under* the slabs, getTerrainHeight() returns exactly 0, so roads,
//   sidewalks, building slots and colliders stay perfectly level (0 overlaps / 0 floating cars or buildings).
import * as THREE from '../vendor/three.module.min.js';
import { STRIP_BOUNDS, SKY_BOUNDS } from './buildings_strip_data.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// deterministic value-noise fBM
function hash2(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}
export function fbm(x, z, oct = 5, lac = 2.03, gain = 0.5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * vnoise(x * freq, z * freq); norm += amp; amp *= gain; freq *= lac; }
  return sum / norm;
}

// flat core rectangles (city + beach, downtown, strip, skyscraper district)
export const CORE_RECTS = [
  { id: 'city', x0: -278, x1: 192, z0: -190, z1: 190 },
  { id: 'downtown', x0: 192, x1: 336, z0: -150, z1: 150 },
  { id: 'strip', x0: STRIP_BOUNDS.xMin, x1: STRIP_BOUNDS.xMax, z0: STRIP_BOUNDS.zMin, z1: STRIP_BOUNDS.zMax },
  { id: 'sky', x0: SKY_BOUNDS.xMin, x1: SKY_BOUNDS.xMax, z0: SKY_BOUNDS.zMin, z1: SKY_BOUNDS.zMax },
];
const FEATHER = 16;
export function coreMask(x, z) {
  // 0 inside a core rect, → 1 outside beyond the FEATHER band
  let best = Infinity;
  for (const r of CORE_RECTS) {
    const dx = Math.max(r.x0 - x, 0, x - r.x1), dz = Math.max(r.z0 - z, 0, z - r.z1);
    const d = Math.hypot(dx, dz);
    if (d < best) best = d;
  }
  if (best <= 0) return { inside: true, feather: 0, dist: 0 };
  return { inside: false, feather: clamp01(best / FEATHER), dist: best };
}

// raw Miami-style landform height (metres, sea level = 0; water surface sits at y = -0.32)
export function terrainRaw(x, z) {
  let h;
  if (x < -276) {
    // --- Biscayne Bay: shallow shelf sloping to a deeper trough
    const bay = sstep(-276, -445, x);
    h = -0.08 - bay * (6.4 + 2.4 * fbm(x * 0.01, z * 0.01));
    // --- South-Beach style barrier island (long dune ridge, x ≈ -570)
    const bx = (x + 570) / 64, bz = z / 560;
    const bd = Math.max(0, 1 - bx * bx - bz * bz);
    if (bd > 0) {
      const body = Math.pow(bd, 0.48) * (2.9 + 3.9 * fbm(x * 0.012 + 7, z * 0.012 + 3));
      const dune = bd * (0.55 + 0.45 * Math.sin(z * 0.05 + fbm(x * 0.02, z * 0.02) * 5)) * 1.1;
      const ripple = (fbm(x * 0.045 + 3, z * 0.045 + 8, 4) - 0.5) * 1.8 * Math.min(1, bd * 3);
      h = Math.max(h, body + Math.max(0, dune) + ripple - 0.55);
    }
    // --- Key-Biscayne style island (south-west)
    const kx = (x + 430) / 95, kz = (z - 430) / 70;
    const kd = Math.max(0, 1 - kx * kx - kz * kz);
    if (kd > 0) h = Math.max(h, Math.pow(kd, 0.7) * (3.0 + 2.8 * fbm(x * 0.014 + 11, z * 0.014 + 5)) - 0.5);
    // --- small north-west key
    const nx = (x + 500) / 70, nz = (z + 380) / 55;
    const nd = Math.max(0, 1 - nx * nx - nz * nz);
    if (nd > 0) h = Math.max(h, Math.pow(nd, 0.7) * (2.2 + 2.4 * fbm(x * 0.015 + 17, z * 0.015 + 9)) - 0.4);
    // --- Atlantic side falls away west of the barrier island
    if (x < -640) h = lerp(h, -7.5 - 2.0 * fbm(x * 0.008, z * 0.008), sstep(-640, -760, x));
    return h;
  }
  // --- mainland: coastal park hills north / south + rise east of the districts (fBM, multi-octave)
  const northSouth = Math.max(sstep(194, 310, z), sstep(194, 310, -z));
  const east = sstep(704, 800, x);
  const far = Math.max(northSouth, east);
  h = -0.06 + far * (1.8 + 3.4 * fbm(x * 0.006 + 2, z * 0.006 + 4) + 1.15 * fbm(x * 0.021 + 1, z * 0.021 + 6));
  // --- tidal channel / marina bay south of the architecture strip (x 320..720, z 30..140)
  const chan = sstep(18, 44, z) * (1 - sstep(128, 196, z)) * sstep(296, 332, x) * (1 - sstep(700, 734, x));
  if (chan > 0) h = lerp(h, -5.6 - 1.8 * fbm(x * 0.01 + 3, z * 0.01 + 8), chan);
  return h;
}

// exported API: exact 0 over the flat core, masked fBM terrain outside
export function getTerrainHeight(x, z) {
  const m = coreMask(x, z);
  if (m.inside) return 0;
  const raw = terrainRaw(x, z);
  return lerp(-0.06, raw, m.feather);
}
export function meshHeight(x, z) {
  const m = coreMask(x, z);
  if (m.inside) return -0.06;
  return lerp(-0.06, terrainRaw(x, z), m.feather);
}

// vertex colour palette (sand → dune grass → park green, wet shoreline, seabed)
function terrainColor(h, x, z, out) {
  const n = fbm(x * 0.028 + 5, z * 0.028 + 9, 4);
  const n2 = fbm(x * 0.09 + 2, z * 0.09 + 4, 3);
  if (h < -0.42) {
    // seabed: shallow sandy-grey → deeper blue-green
    const t = clamp01((-0.42 - h) / 6.5);
    out[0] = lerp(0.42, 0.05, t); out[1] = lerp(0.47, 0.14, t); out[2] = lerp(0.38, 0.21, t);
    out[0] = Math.pow(out[0], 2.2); out[1] = Math.pow(out[1], 2.2); out[2] = Math.pow(out[2], 2.2);
    return out;
  }
  const wet = [0.52, 0.44, 0.34], sand = [0.86, 0.77, 0.60], dune = [0.42, 0.53, 0.30], grass = [0.20, 0.42, 0.23];
  let c;
  if (h < 0.5) { const t = clamp01((h + 0.42) / 0.92); c = [lerp(wet[0], sand[0], t), lerp(wet[1], sand[1], t), lerp(wet[2], sand[2], t)]; }
  else if (h < 1.45) {
    const t = clamp01((h - 0.5) / 0.95) * (0.3 + 0.7 * n);
    c = [lerp(sand[0], dune[0], t), lerp(sand[1], dune[1], t), lerp(sand[2], dune[2], t)];
  } else {
    const t = clamp01((h - 1.45) / 1.9) * (0.5 + 0.5 * n);
    c = [lerp(dune[0], grass[0], t), lerp(dune[1], grass[1], t), lerp(dune[2], grass[2], t)];
  }
  const v = 0.92 + n2 * 0.16;
  // palette authored as display (sRGB) values → convert to linear for the vertex-colour attribute
  out[0] = Math.pow(clamp01(c[0] * v), 2.2); out[1] = Math.pow(clamp01(c[1] * v), 2.2); out[2] = Math.pow(clamp01(c[2] * v), 2.2);
  return out;
}

export function createTerrain(scene, { size = 2400, seg = 132, cx = -450, cz = 0 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = [0, 0, 0];
  let minH = Infinity, maxH = -Infinity, nonZero = 0, coreVertices = 0, coreMaxAbs = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    const h = meshHeight(x, z);
    pos.setY(i, h);
    if (h > maxH) maxH = h; if (h < minH) minH = h;
    const m = coreMask(x, z);
    if (m.inside) { coreVertices++; coreMaxAbs = Math.max(coreMaxAbs, Math.abs(h + 0.06)); } else if (Math.abs(h + 0.06) > 0.02) nonZero++;
    terrainColor(h, x, z, tmp);
    colors[i * 3] = tmp[0]; colors[i * 3 + 1] = tmp[1]; colors[i * 3 + 2] = tmp[2];
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.22 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'noiseTerrain'; mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = false; mesh.castShadow = false;
  mesh.frustumCulled = true;
  scene.add(mesh);

  // sample check points for QA
  const samples = {};
  for (const [k, x, z] of [
    ['cityCore', 0, 0], ['downtownCore', 262, -40], ['stripCore', 520, -10], ['skyCore', 520, -140],
    ['duneIsland', -570, 120], ['bayShelf', -360, 0], ['keyBiscayne', -430, 430], ['northHills', 100, 380], ['southHills', 100, -380], ['eastMainland', 900, -120], ['stripChannel', 520, 80],
  ]) samples[k] = +getTerrainHeight(x, z).toFixed(2);

  return {
    mesh, geometry: geo, material: mat,
    getHeight: getTerrainHeight, meshHeight, terrainRaw, coreMask, fbm,
    info: {
      type: 'fbm-noise-terrain', size, seg, triangles: seg * seg * 2, vertices: pos.count,
      minHeight: +minH.toFixed(2), maxHeight: +maxH.toFixed(2), coreVertices, coreFlatErr: +coreMaxAbs.toFixed(4),
      nonCoreReliefVertices: nonZero, hasVertexColors: true, hasNormals: !!geo.attributes.normal, samples,
      coreRects: CORE_RECTS.map((r) => r.id),
    },
  };
}
