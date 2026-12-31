// VANTA v2.8 — pure layout data (no Three.js dependency → audited by auditLayout())
//  · VANTA ARCHITECTURE STRIP (12 VantaBuildings types, east of downtown): x 334..694, z -40..18
//  · SKYSCRAPER DISTRICT (Brickell-style supertall cluster, north of the strip): x 340..700, z -236..-40
// Both districts are raised slabs at y = 0.15 (same as DOWNTOWN_BOUNDS.slabY) so groundHeight() stays exact.
// All colliders (buildings + seeded street furniture) are overlap-free by construction — auditLayout() re-verifies.

const r1 = (v) => Math.round(v * 10) / 10;

export const STRIP_BOUNDS = { xMin: 334, xMax: 694, zMin: -40, zMax: 18, slabY: 0.15 };
export const STRIP_ROAD = { x0: 334, x1: 694, z: 0, halfWidth: 7, y: 0.15 };
export const STRIP_FRONT_Z = -15; // street-front (+Z facade) line of the 12-building row
export const STRIP_PROMENADE_Z = 15.4;

// type, floors, width (x), depth (z), floorHeight — widths from the user's VantaBuildings style table
const STRIP_SPECS = [
  ['apartment', 12, 20, 16, 3.5],
  ['luxury', 3, 24, 18, 4.0],
  ['convenience', 1, 12, 12, 4.4],
  ['restaurant', 2, 18, 14, 4.2],
  ['police', 5, 25, 16, 3.8],
  ['hospital', 6, 28, 16, 3.9],
  ['bank', 4, 26, 18, 4.6],
  ['garage', 2, 22, 16, 4.2],
  ['parking', 5, 30, 18, 3.2],
  ['office', 18, 25, 16, 3.6],
  ['subway', 1, 30, 16, 5.0],
  ['hotel', 15, 24, 16, 3.5],
];
export const STRIP_GAP = 5;
export const STRIP_START_X = 352;

export function buildStripBuildings() {
  const out = [];
  let x = STRIP_START_X;
  for (const [type, floors, width, depth, floorHeight] of STRIP_SPECS) {
    const cx = x + width / 2;
    const cz = STRIP_FRONT_Z - depth / 2;
    out.push({
      id: `strip-${type}`, collisionId: `strip-${type}`, type, floors, width, depth, floorHeight,
      x: r1(cx), y: STRIP_BOUNDS.slabY, z: r1(cz), frontZ: STRIP_FRONT_Z, height: r1(floors * floorHeight),
      ry: 0,
    });
    x += width + STRIP_GAP;
  }
  return out;
}
export const STRIP_BUILDINGS = buildStripBuildings();

// deterministic PRNG for seeded street furniture placement / variation
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Street furniture for the strip — seeded position / Y-rotation / scale (±10~25%) / tint (setColorAt in 3D builder).
// kind → collider shape: lamp/tree/bin/bollard circle; bench/planter box.
function buildStripProps() {
  const rnd = mulberry32(20261228);
  const props = [];
  const add = (kind, x, z, extra = {}) => {
    const p = { id: `strip-${kind}-${props.filter((q) => q.kind === kind).length}`, kind: `strip_${kind}`, x: r1(x), z: r1(z), baseY: STRIP_BOUNDS.slabY, ...extra };
    props.push(p); return p;
  };
  // street lamps: north kerb z=-7.8 and south kerb z=+7.8, every 24 m
  for (let i = 0; i < 14; i++) add('lamp', 360 + i * 24, -7.8, { rotY: 0, scale: 0.92 + rnd() * 0.2, hue: 0.02 + rnd() * 0.06, collider: { r: 0.22 } });
  for (let i = 0; i < 14; i++) add('lamp', 372 + i * 24, 7.8, { rotY: Math.PI, scale: 0.92 + rnd() * 0.2, hue: 0.02 + rnd() * 0.06, collider: { r: 0.22 } });
  // street trees (planted in tree pits on the south sidewalk)
  for (let i = 0; i < 14; i++) add('tree', 366 + i * 24, 12.2, { rotY: rnd() * Math.PI * 2, scale: 0.86 + rnd() * 0.34, tint: 0.86 + rnd() * 0.3, collider: { r: 0.55 } });
  // benches facing the buildings (north) on the promenade side
  for (let i = 0; i < 7; i++) add('bench', 372 + i * 48, 13.6, { rotY: 0, scale: 0.95 + rnd() * 0.16, tint: 0.82 + rnd() * 0.34, collider: { box: { hw: 1.1, hd: 0.42 }, top: 1.05 } });
  // trash bins
  for (let i = 0; i < 7; i++) add('bin', 384 + i * 48, 11.0, { rotY: rnd() * Math.PI * 2, scale: 0.9 + rnd() * 0.22, collider: { r: 0.32 } });
  // bollards along the south kerb edge
  for (let i = 0; i < 29; i++) add('bollard', 354 + i * 12, 8.4, { rotY: rnd(), scale: 0.9 + rnd() * 0.26, tint: 0.8 + rnd() * 0.4, collider: { r: 0.16 } });
  // planters + shrubs in front of the building line (1.5 m off the facades)
  for (let i = 0; i < 11; i++) add('planter', 384 + i * 30, -13.6, { rotY: 0, scale: 0.94 + rnd() * 0.2, tint: 0.84 + rnd() * 0.32, collider: { box: { hw: 0.8, hd: 0.45 }, top: 0.8 } });
  return props;
}
export const STRIP_PROPS = buildStripProps();

// ================================================================ SKYSCRAPER DISTRICT — v2.9 WORLD LANDMARK TOWERS
// v2.9.1: xMin 340 → 334 so the skyscraper/landmark slab meets the downtown slab (ends x 334) — no 6 m seam between districts
export const SKY_BOUNDS = { xMin: 334, xMax: 700, zMin: -236, zMax: -40, slabY: 0.15 };
export const SKY_PLAZA_Z = -140; // central plaza axis

// v2.9 — 8 world-famous supertall landmarks replace 8 of the 10 v2.8 skyscraper slots (the last two stay as classic towers).
// Each landmark is a bespoke sculpted geometry (see js/landmarks.js); this file only carries the pure-data footprint,
// podium apron and collider shapes so auditLayout() can verify everything without Three.js.
//   kind, id, name, kr, x, z, height (m, pinnacle), yaw, padW, padD (podium apron), colliders (relative to x/z)
const LANDMARK_SPECS = [
  { kind: 'taipei101', id: 'landmark-taipei101', name: 'TAIPEI 101', kr: '타이베이 101', x: 382, z: -80, height: 218, yaw: 0, padW: 36, padD: 34,
    colliders: [{ dx: 0, dz: 0, shape: 'box', hw: 17, hd: 16, top: 218 }] },
  { kind: 'lotte', id: 'landmark-lotte', name: 'LOTTE WORLD TOWER', kr: '롯데월드타워', x: 452, z: -80, height: 240, yaw: 0, padW: 42, padD: 36,
    colliders: [{ dx: 0, dz: 0, shape: 'box', hw: 18.5, hd: 15.5, top: 240 }] },
  { kind: 'pearl', id: 'landmark-pearl', name: 'ORIENTAL PEARL TOWER', kr: '동방명주', x: 522, z: -80, height: 205, yaw: 0, padW: 32, padD: 32,
    colliders: [{ dx: 0, dz: 0, shape: 'circle', r: 15.2 }] },
  { kind: 'mbs', id: 'landmark-mbs', name: 'MARINA BAY SANDS', kr: '마리나 베이 샌즈', x: 592, z: -80, height: 122, yaw: 0, padW: 40, padD: 24,
    colliders: [
      { dx: -25, dz: 0, shape: 'box', hw: 6.8, hd: 8.6, top: 112 },
      { dx: 0, dz: 0, shape: 'box', hw: 6.8, hd: 8.6, top: 112 },
      { dx: 25, dz: 0, shape: 'box', hw: 6.8, hd: 8.6, top: 112 },
    ] },
  { kind: 'wtc', id: 'landmark-wtc', name: 'ONE WORLD TRADE CENTER', kr: '원 월드 트레이드 센터', x: 592, z: -200, height: 258, yaw: 0, padW: 34, padD: 34,
    colliders: [{ dx: 0, dz: 0, shape: 'box', hw: 14.4, hd: 14.4, top: 258 }] },
  { kind: 'burj', id: 'landmark-burj', name: 'BURJ KHALIFA', kr: '부르즈 할리파', x: 382, z: -200, height: 300, yaw: 0, padW: 48, padD: 48,
    colliders: [{ dx: 0, dz: 0, shape: 'circle', r: 20 }] },
  { kind: 'gherkin', id: 'landmark-gherkin', name: 'THE GHERKIN', kr: '거킨 타워', x: 452, z: -200, height: 140, yaw: 0, padW: 32, padD: 32,
    colliders: [{ dx: 0, dz: 0, shape: 'circle', r: 13.4 }] },
  { kind: 'torso', id: 'landmark-torso', name: 'TURNING TORSO', kr: '터닝 토르소', x: 522, z: -200, height: 152, yaw: 0, padW: 28, padD: 28,
    colliders: [{ dx: 0, dz: 0, shape: 'circle', r: 10.2 }] },
];
export const SKY_LANDMARKS = LANDMARK_SPECS.map((l) => ({
  ...l, type: 'landmark', collisionId: l.id, y: SKY_BOUNDS.slabY, ry: 0,
  colliders: l.colliders.map((c, i) => ({ ...c, id: `${l.id}-base${i}` })),
}));

// 2 remaining classic Brickell-style supertalls (north row, east half) keep the district's density
const SKY_SPECS = [
  // id, name, x, z, floors, width, depth, podiumW, podiumD, podiumFloors, tiers (setback ratios), seed
  ['sky-s5', 'SOLARIS II', 662, -80, 36, 24, 20, 36, 28, 2, [0.64, 0.22, 0.14], 8105],
  ['sky-n5', 'SKYLINE 45', 662, -200, 40, 24, 20, 36, 28, 2, [0.60, 0.26, 0.14], 8205],
];
export const SKY_FLOOR_HEIGHT = 3.6;
export const SKY_TOWERS = SKY_SPECS.map(([id, name, x, z, floors, width, depth, podiumW, podiumD, podiumFloors, tiers, seed]) => ({
  id, collisionId: id, name, type: 'skyscraper', x, z, floors, width, depth, podiumW, podiumD, podiumFloors,
  floorHeight: SKY_FLOOR_HEIGHT, podiumHeight: r1(podiumFloors * SKY_FLOOR_HEIGHT),
  height: r1(podiumFloors * SKY_FLOOR_HEIGHT + (floors - podiumFloors) * SKY_FLOOR_HEIGHT), tiers, seed,
  y: SKY_BOUNDS.slabY, ry: 0,
}));

function buildSkyProps() {
  const rnd = mulberry32(20261229);
  const props = [];
  const add = (kind, x, z, extra = {}) => {
    const p = { id: `sky-${kind}-${props.filter((q) => q.kind === kind).length}`, kind: `sky_${kind}`, x: r1(x), z: r1(z), baseY: SKY_BOUNDS.slabY, ...extra };
    props.push(p); return p;
  };
  // plaza tree rows (south row z=-102, north row z=-178 — 8 m clear of the podium faces)
  for (let i = 0; i < 12; i++) add('tree', 366 + i * 28, -102, { rotY: rnd() * Math.PI * 2, scale: 0.9 + rnd() * 0.4, tint: 0.84 + rnd() * 0.32, collider: { r: 0.55 } });
  for (let i = 0; i < 11; i++) add('tree', 380 + i * 28, -178, { rotY: rnd() * Math.PI * 2, scale: 0.9 + rnd() * 0.4, tint: 0.84 + rnd() * 0.32, collider: { r: 0.55 } });
  // plaza lamps down the promenade axis
  for (let i = 0; i < 12; i++) add('lamp', 360 + i * 30, -140, { rotY: (i % 2) * Math.PI, scale: 0.95 + rnd() * 0.22, hue: 0.02 + rnd() * 0.05, collider: { r: 0.22 } });
  // benches + bins
  for (let i = 0; i < 6; i++) add('bench', 388 + i * 52, -146, { rotY: Math.PI, scale: 0.96 + rnd() * 0.16, tint: 0.82 + rnd() * 0.34, collider: { box: { hw: 1.1, hd: 0.42 }, top: 1.05 } });
  for (let i = 0; i < 6; i++) add('bin', 414 + i * 52, -134, { rotY: rnd() * Math.PI * 2, scale: 0.9 + rnd() * 0.22, collider: { r: 0.32 } });
  // planters in the plaza corners
  for (let i = 0; i < 8; i++) add('planter', 360 + i * 44, -156, { rotY: 0, scale: 0.96 + rnd() * 0.22, tint: 0.84 + rnd() * 0.32, collider: { box: { hw: 0.8, hd: 0.45 }, top: 0.8 } });
  // bollards along the plaza south edge
  for (let i = 0; i < 19; i++) add('bollard', 358 + i * 18, -96.6, { rotY: rnd(), scale: 0.9 + rnd() * 0.26, tint: 0.8 + rnd() * 0.4, collider: { r: 0.16 } });
  return props;
}
export const SKY_PROPS = buildSkyProps();

export const STRIP_SPOTS = {
  arrival: { x: 340.5, z: 9.5, yaw: 2.05, name: '신규 건축 스트립' },       // west end of the strip, looking east at all 12 types
  center: { x: 520, z: 10.5, yaw: Math.PI, name: '건축 스트립 중앙' },
  skyArrival: { x: 520, z: -106, yaw: Math.PI, name: '마천루 지구' },      // plaza between the two tower rows, looking north
  skyPlaza: { x: 520, z: -140, yaw: Math.PI, name: '마천루 지구 광장' },
  // v2.9 — east end of the landmark boulevard, looking west: 7 landmarks + 1 tower recede down the plaza corridor
  landmarkSky: { x: 676, z: -140.5, yaw: -Math.PI / 2, name: '랜드마크 스카이라인' },
};

// ---------------------------------------------------------------- layout compilers
export function generateStripLayout() {
  const colliders = [];
  for (const b of STRIP_BUILDINGS) {
    colliders.push({ id: b.collisionId, kind: 'strip_building', shape: 'box', x: b.x, z: b.z, hw: b.width / 2, hd: b.depth / 2, top: r1(STRIP_BOUNDS.slabY + b.height), rot: 0 });
  }
  for (const p of STRIP_PROPS) {
    if (p.collider.r) colliders.push({ id: p.id, kind: p.kind, shape: 'circle', x: p.x, z: p.z, r: p.collider.r });
    else if (p.collider.box) colliders.push({ id: p.id, kind: p.kind, shape: 'box', x: p.x, z: p.z, hw: p.collider.box.hw, hd: p.collider.box.hd, top: r1(p.baseY + (p.collider.top || 1.0)), rot: 0 });
  }
  // promenade glass railing along the south edge of the strip (z = 15.4)
  colliders.push({ id: 'strip-rail', kind: 'strip_rail', shape: 'box', x: (STRIP_BOUNDS.xMin + STRIP_BOUNDS.xMax) / 2, z: STRIP_PROMENADE_Z, hw: (STRIP_BOUNDS.xMax - STRIP_BOUNDS.xMin) / 2 - 2, hd: 0.1, top: r1(STRIP_BOUNDS.slabY + 1.3), rot: 0 });
  const skins = {
    blocks: STRIP_BUILDINGS.map((b) => ({ x0: b.x - b.width / 2, x1: b.x + b.width / 2, z0: b.z - b.depth / 2, z1: b.z + b.depth / 2 })),
    road: { ...STRIP_ROAD }, promenadeZ: STRIP_PROMENADE_Z, frontZ: STRIP_FRONT_Z,
  };
  return { bounds: STRIP_BOUNDS, buildings: STRIP_BUILDINGS, props: STRIP_PROPS, colliders, skins, spots: STRIP_SPOTS };
}

export function generateSkyLayout() {
  const colliders = [];
  for (const t of SKY_TOWERS) {
    colliders.push({ id: t.collisionId, kind: 'skyscraper', shape: 'box', x: t.x, z: t.z, hw: t.podiumW / 2, hd: t.podiumD / 2, top: r1(SKY_BOUNDS.slabY + t.height), rot: 0 });
  }
  // v2.9 — landmark tower colliders (box hw/hd or circle r), one per tower base (MBS has 3 tower legs)
  for (const l of SKY_LANDMARKS) {
    for (const c of l.colliders) {
      if (c.shape === 'circle') colliders.push({ id: c.id, kind: 'landmark', shape: 'circle', x: l.x + c.dx, z: l.z + c.dz, r: c.r });
      else colliders.push({ id: c.id, kind: 'landmark', shape: 'box', x: l.x + c.dx, z: l.z + c.dz, hw: c.hw, hd: c.hd, top: r1(SKY_BOUNDS.slabY + (c.top || l.height)), rot: 0 });
    }
  }
  for (const p of SKY_PROPS) {
    if (p.collider.r) colliders.push({ id: p.id, kind: p.kind, shape: 'circle', x: p.x, z: p.z, r: p.collider.r });
    else if (p.collider.box) colliders.push({ id: p.id, kind: p.kind, shape: 'box', x: p.x, z: p.z, hw: p.collider.box.hw, hd: p.collider.box.hd, top: r1(p.baseY + (p.collider.top || 1.0)), rot: 0 });
  }
  return { bounds: SKY_BOUNDS, towers: SKY_TOWERS, landmarks: SKY_LANDMARKS, props: SKY_PROPS, colliders, spots: { arrival: STRIP_SPOTS.skyArrival, plaza: STRIP_SPOTS.skyPlaza, landmarkSky: STRIP_SPOTS.landmarkSky } };
}
