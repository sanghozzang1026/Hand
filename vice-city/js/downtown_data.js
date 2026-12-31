// VANTA v2 — DOWNTOWN DISTRICT pure layout data (no Three.js dependency; audited by auditLayout()).
// Expanded skyline district east of the original city: x 196..336, z -150..150.

// v2.9.1: xMin 192.6 → 192.0 so the downtown slab meets the original city's east sidewalk (x 188..192) flush — no 0.6 m crack at the EAST SIDE gateway.
export const DOWNTOWN_BOUNDS = { xMin: 192.0, xMax: 334, zMin: -144, zMax: 144, slabY: 0.15 };

const TOWER_SPECS = [
  // id, x, z, hw, hd, height, style, zone, label
  // --- Commercial / financial north-west block (200..252, -140..-12)
  ['dt-nw-01', 212, -130, 8.4, 8.4, 132, 'curved', 'commercial', 'VANTA CAPITAL'],
  ['dt-nw-02', 233, -130, 8.9, 8.9, 108, 'stepped', 'commercial', 'MERIDIAN BANK'],
  ['dt-nw-03', 212, -105, 8.4, 8.4, 150, 'glass', 'commercial', 'ATLANTIC TOWER'],
  ['dt-nw-04', 234, -105, 8.8, 8.8, 92, 'curved', 'commercial', 'CORAL EXCHANGE'],
  ['dt-nw-05', 213, -80, 8.8, 8.3, 120, 'stepped', 'commercial', 'PALM FINANCIAL'],
  ['dt-nw-06', 235, -79, 8.0, 8.0, 78, 'glass', 'commercial', 'NOVA MEDIA'],
  ['dt-nw-07', 214, -50, 7.8, 8.8, 64, 'residential', 'mixed', 'MARINA RESIDENCES'],
  ['dt-nw-08', 236, -52, 8.4, 7.8, 88, 'glass', 'commercial', 'VANTA LOGISTICS'],
  ['dt-nw-09', 220, -26, 7.0, 7.0, 54, 'residential', 'mixed', 'OCEAN GATE'],
  ['dt-nw-10', 240, -26, 6.5, 6.5, 46, 'glass', 'commercial', 'NOVA ARCADE'],
  // --- Commercial / skyline north-east block (272..326, -140..-12)
  ['dt-ne-01', 285, -131, 8.8, 8.8, 172, 'curved', 'commercial', 'VANTA ONE SKY'],
  ['dt-ne-02', 308, -131, 8.8, 8.8, 124, 'stepped', 'commercial', 'NOVA TRADE CENTER'],
  ['dt-ne-03', 285, -104, 8.3, 8.3, 110, 'curved', 'commercial', 'COBALT TOWER'],
  ['dt-ne-04', 308, -103, 8.8, 8.3, 142, 'glass', 'commercial', 'SOLARIS'],
  ['dt-ne-05', 286, -77, 8.8, 8.3, 96, 'stepped', 'commercial', 'HARBOR POINT'],
  ['dt-ne-06', 309, -76, 8.3, 8.3, 118, 'glass', 'commercial', 'VICE VENTURES'],
  ['dt-ne-07', 285, -50, 7.8, 7.8, 72, 'residential', 'mixed', 'SKYLINE LOFTS'],
  ['dt-ne-08', 308, -49, 8.3, 7.8, 86, 'curved', 'commercial', 'NOVA GRAND HOTEL'],
  ['dt-ne-09', 296, -24, 8.5, 7.0, 58, 'glass', 'commercial', 'DOWNTOWN MALL'],
  // --- Residential south-west block (200..252, 12..140)
  ['dt-sw-01', 212, 29, 7.4, 7.4, 56, 'residential', 'residential', 'PARKVIEW APT'],
  ['dt-sw-02', 234, 29, 7.4, 7.4, 64, 'glass', 'residential', 'BAYVIEW RESIDENCES'],
  ['dt-sw-03', 212, 50, 7.0, 5.8, 44, 'residential', 'residential', 'GARDEN COURT'],
  ['dt-sw-04', 236, 51, 7.0, 5.8, 52, 'glass', 'residential', 'PALM COURT'],
  // --- Residential / parking south-east block (272..326, 12..140)
  ['dt-se-01', 286, 30, 7.8, 7.8, 78, 'stepped', 'residential', 'HORIZON TOWER'],
  ['dt-se-02', 310, 30, 7.8, 7.8, 94, 'glass', 'residential', 'VANTA SUITES'],
  ['dt-se-03', 286, 55, 7.8, 7.8, 68, 'curved', 'residential', 'PALM BAY TOWER'],
  ['dt-se-04', 310, 55, 7.8, 7.8, 82, 'residential', 'residential', 'SUNSET TERRACE'],
  ['dt-se-05', 285, 126, 8.0, 7.0, 60, 'glass', 'residential', 'PARK CREST'],
  ['dt-se-06', 310, 126, 8.0, 7.0, 72, 'stepped', 'residential', 'OCEAN CREST'],
];

const PARK = {
  id: 'downtown-park', name: 'VANTA CENTRAL PARK', kr: '반타 중앙공원',
  x: 226, z: 100, hw: 24, hd: 36,
  pond: { x: 226, z: 115, r: 7.2 },
  gazebo: { x: 226, z: 80, r: 3.4 },
  trees: [
    [207, 72, 0.7], [213, 68, 0.75], [220, 70, 0.7], [228, 68, 0.7], [236, 69, 0.75], [244, 72, 0.7],
    [207, 92, 0.75], [210, 108, 0.7], [243, 92, 0.75], [245, 108, 0.7],
    [212, 126, 0.7], [221, 133, 0.75], [233, 132, 0.7], [243, 125, 0.72],
    [208, 132, 0.68], [245, 134, 0.68],
  ],
  benches: [
    [214, 88, 0], [238, 88, 0], [214, 122, 0], [238, 122, 0],
  ],
};

const PARKING = {
  id: 'downtown-parking', name: 'NOVA MULTI-LEVEL PARKING', kr: '노바 다층 주차장',
  x: 299, z: 92, hw: 12, hd: 16, h: 16, levels: 4,
};

export function generateDowntownLayout() {
  const colliders = [];
  const towers = [];
  for (const [id, x, z, hw, hd, h, style, zone, label] of TOWER_SPECS) {
    const t = { id, x, z, hw, hd, h, baseY: DOWNTOWN_BOUNDS.slabY, style, zone, label };
    towers.push(t);
    colliders.push({ id, kind: 'downtown_tower', shape: 'box', x, z, hw, hd, top: t.baseY + h, rot: 0 });
  }
  const parkTrees = PARK.trees.map(([x, z, r], i) => ({ id: `dt-park-tree-${i}`, x, z, r, baseY: DOWNTOWN_BOUNDS.slabY }));
  for (const t of parkTrees) {
    colliders.push({ id: t.id, kind: 'downtown_tree', shape: 'circle', x: t.x, z: t.z, r: t.r + 0.18 });
  }
  // pond and gazebo are solid landscape features (circle colliders; well separated from trees)
  colliders.push({ id: 'dt-park-pond', kind: 'park_pond', shape: 'circle', x: PARK.pond.x, z: PARK.pond.z, r: PARK.pond.r });
  colliders.push({ id: 'dt-park-gazebo', kind: 'park_gazebo', shape: 'circle', x: PARK.gazebo.x, z: PARK.gazebo.z, r: PARK.gazebo.r });
  // parking structure
  colliders.push({ id: PARKING.id, kind: 'downtown_parking', shape: 'box', x: PARKING.x, z: PARKING.z, hw: PARKING.hw, hd: PARKING.hd, top: DOWNTOWN_BOUNDS.slabY + PARKING.h, rot: 0 });

  const blocks = [
    { id: 'downtown-commercial-nw', x0: 200, x1: 252, z0: -140, z1: -12, zone: 'commercial', label: 'FINANCIAL DISTRICT' },
    { id: 'downtown-commercial-ne', x0: 272, x1: 326, z0: -140, z1: -12, zone: 'commercial', label: 'SKYLINE ROW' },
    { id: 'downtown-residential-sw', x0: 200, x1: 252, z0: 12, z1: 140, zone: 'residential', label: 'PARK DISTRICT' },
    { id: 'downtown-residential-se', x0: 272, x1: 326, z0: 12, z1: 140, zone: 'residential', label: 'MARINA HEIGHTS' },
  ];
  const roads = [
    { id: 'vanta-blvd', name: 'VANTA BOULEVARD', axis: 'x', x0: 192.0, x1: 334, z: 0, halfWidth: 6.5 },
    { id: 'park-ave', name: 'PARK AVENUE', axis: 'z', x: 262, z0: -144, z1: 144, halfWidth: 5.5 },
  ];
  // free open plaza / walkable reference points (for NPCs, missions, respawns)
  const spots = {
    plaza: { x: 262, z: 0, yaw: -Math.PI / 2 },
    commercialNorth: { x: 262, z: -30, yaw: 0 },
    parkEntrance: { x: 226, z: 60, yaw: 0 },
    parkCenter: { x: 226, z: 99, yaw: Math.PI },
    residentialSouth: { x: 262, z: 65, yaw: 0 },
    parkingFront: { x: 299, z: 71, yaw: 0 },
  };
  return { bounds: DOWNTOWN_BOUNDS, towers, park: { ...PARK, trees: parkTrees }, parking: PARKING, blocks, roads, spots, colliders };
}
