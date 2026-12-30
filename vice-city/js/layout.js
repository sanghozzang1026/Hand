// SUNSET VICE — deterministic city layout + full collision / overlap audit
// Pure geometry: no Three.js dependency so the same data drives rendering, physics and the audit.

import { WORLD, MISSION_DEFS, AI_LOOP_BLOCKS, NEON_SIGN_WORDS, VEHICLE_DEFS, VEHICLE_LIST } from './config.js';
import { generateProps } from './props.js';
import { generateDowntownLayout, DOWNTOWN_BOUNDS } from './downtown_data.js';
import { generateStripLayout, generateSkyLayout, STRIP_BOUNDS, SKY_BOUNDS } from './buildings_strip_data.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const NEON_COLORS = [0xff3ea8, 0x27f4ff, 0xffe066, 0xb26bff, 0xff7a4d, 0x7dffb2, 0xff5fb0, 0x5ae4ff];

const BEACH_STYLES = ['decoCoral', 'decoMint', 'decoCream', 'pinkHotel', 'decoMint', 'glassRose'];
const MID_STYLES = ['glassTeal', 'brickRed', 'decoCream', 'glassPurple', 'whiteModern', 'pinkHotel', 'glassBlue', 'midnightBlue'];
const DOWN_STYLES = ['glassTeal', 'glassPurple', 'glassBlue', 'darkObsidian', 'whiteModern', 'glassRose', 'midnightBlue', 'glassTeal'];

function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

export function blockSlab(i, j) {
  const x0 = WORLD.XS[i] + WORLD.ROAD_HALF;
  const x1 = WORLD.XS[i + 1] - WORLD.ROAD_HALF;
  const z0 = WORLD.ZS[j] + WORLD.ROAD_HALF;
  const z1 = WORLD.ZS[j + 1] - WORLD.ROAD_HALF;
  return {
    i, j, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, size: x1 - x0,
    interior: { x0: x0 + WORLD.SIDEWALK_INNER, x1: x1 - WORLD.SIDEWALK_INNER, z0: z0 + WORLD.SIDEWALK_INNER, z1: z1 - WORLD.SIDEWALK_INNER },
  };
}

export function groundHeight(x, z) {
  // v2.8 eastern districts: VANTA ARCHITECTURE STRIP (x 334..694, z -40..18) + SKYSCRAPER DISTRICT (x 340..700, z -236..-40)
  if (x >= STRIP_BOUNDS.xMin && x <= STRIP_BOUNDS.xMax && z >= STRIP_BOUNDS.zMin && z <= STRIP_BOUNDS.zMax) return STRIP_BOUNDS.slabY;
  if (x >= SKY_BOUNDS.xMin && x <= SKY_BOUNDS.xMax && z >= SKY_BOUNDS.zMin && z <= SKY_BOUNDS.zMax) return SKY_BOUNDS.slabY;
  // Expanded DOWNTOWN DISTRICT (east of the original city): one continuous raised slab at 0.15 m
  if (x >= DOWNTOWN_BOUNDS.xMin && x <= DOWNTOWN_BOUNDS.xMax && z >= DOWNTOWN_BOUNDS.zMin - 0.5 && z <= DOWNTOWN_BOUNDS.zMax + 0.5) return DOWNTOWN_BOUNDS.slabY;
  // Pier deck first (it juts into the ocean, west of the boardwalk)
  if (x <= WORLD.PIER.x1 && x >= WORLD.PIER.x0 && Math.abs(z) <= WORLD.PIER.z1 + 0.2) return WORLD.PIER.top;
  // Boardwalk deck
  if (x >= WORLD.BOARDWALK.x0 && x <= WORLD.BOARDWALK.x1 && z >= WORLD.BOARDWALK.z0 && z <= WORLD.BOARDWALK.z1) return WORLD.BOARDWALK.top;
  // City block slabs (blocks + outer perimeter sidewalks)
  if (x >= -192 && x <= 192 && Math.abs(z) <= 162) {
    // Inside a road strip? Roads are centered at XS / ZS, half-width 8.
    let onNSRoad = false, onEWRoad = false;
    for (const rx of WORLD.XS) if (Math.abs(x - rx) <= WORLD.ROAD_HALF) onNSRoad = true;
    for (const rz of WORLD.ZS) if (Math.abs(z - rz) <= WORLD.ROAD_HALF) onEWRoad = true;
    if (!onNSRoad && !onEWRoad) return WORLD.SLAB_Y;
    // outer perimeter sidewalks (east x 188..192, north/south z 158..162, west x -192..-188)
    const outerEast = x > 188, outerWest = x < -188, outerN = z < -158, outerS = z > 158;
    // outer strips only where they are not covered by a road crossing
    if (outerEast && !onEWRoad) return WORLD.SLAB_Y;
    if (outerWest && !onEWRoad) return WORLD.SLAB_Y;
    if ((outerN || outerS) && !onNSRoad) return WORLD.SLAB_Y;
    if ((outerN || outerS) && onNSRoad && Math.abs(x) > 188) return WORLD.SLAB_Y;
  }
  return 0;
}

export function buildLayout() {
  const rnd = mulberry32(20261227);
  const blocks = [];
  for (let i = 0; i < WORLD.XS.length - 1; i++) for (let j = 0; j < WORLD.ZS.length - 1; j++) blocks.push(blockSlab(i, j));

  const buildings = [];
  const colliders = [];
  const signs = [];
  let billboardIdx = 0;

  for (const b of blocks) {
    const isGarage = b.i === WORLD.GARAGE_BLOCK.i && b.j === WORLD.GARAGE_BLOCK.j;
    if (isGarage) continue;
    for (let lx = 0; lx < 2; lx++) {
      for (let lz = 0; lz < 2; lz++) {
        const lotCx = b.interior.x0 + 9 + lx * 18;
        const lotCz = b.interior.z0 + 9 + lz * 18;
        const w = r1(14.2 + rnd() * 1.7);
        const d = r1(14.2 + rnd() * 1.7);
        const ox = (rnd() - 0.5) * 0.4;
        const oz = (rnd() - 0.5) * 0.4;
        const cx = r1(lotCx + ox);
        const cz = r1(lotCz + oz);
        const colRange = [[11, 27], [17, 38], [23, 52], [30, 68], [40, 88], [50, 106]][b.i];
        const rowFactor = b.j === 2 ? 1.16 : (b.j === 1 || b.j === 3 ? 1.0 : 0.84);
        const raw = (colRange[0] + (colRange[1] - colRange[0]) * Math.pow(rnd(), 1.22)) * rowFactor;
        const height = clamp(Math.round(raw * 2) / 2, 9, 112);
        let style;
        if (b.i === 0) style = pick(rnd, BEACH_STYLES);
        else if (b.i === 1 || b.i === 2) style = pick(rnd, rnd() < 0.55 ? MID_STYLES : DOWN_STYLES);
        else style = pick(rnd, DOWN_STYLES);
        const neonColor = NEON_COLORS[Math.floor(rnd() * NEON_COLORS.length) % NEON_COLORS.length];
        const hasSign = rnd() < 0.68;
        let face = null;
        if (hasSign) {
          if (b.i === 0 && lx === 0) face = 'w';
          else if (b.i === 5 && lx === 1) face = 'e';
          else face = rnd() < 0.55 ? (lx === 0 ? 'w' : 'e') : (lz === 0 ? 'n' : 's');
        }
        const signWord = NEON_SIGN_WORDS[(billboardIdx++) % NEON_SIGN_WORDS.length];
        const id = `bld-${b.i}-${b.j}-${lx}-${lz}`;
        const bld = {
          id, kind: 'building', block: [b.i, b.j], lot: [lx, lz], x: cx, z: cz, w, d, h: height, baseY: WORLD.SLAB_Y,
          style, neonColor, face, sign: hasSign ? signWord : null,
          signWidth: hasSign ? Math.min(w * 0.76, 10.5) : 0,
          crown: height > 46 || (height > 28 && rnd() < 0.25), antenna: height > 34 && rnd() < 0.55,
          tint: rnd(),
        };
        buildings.push(bld);
        colliders.push({ id, kind: 'building', shape: 'box', x: cx, z: cz, hw: w / 2, hd: d / 2, top: WORLD.SLAB_Y + height, rot: 0 });
      }
    }
  }

  // Garage building (inside GARAGE_BLOCK, east side) — custom facade + roll-up door
  const G = WORLD.GARAGE_BUILDING;
  const garage = {
    id: 'garage', kind: 'garage', block: [WORLD.GARAGE_BLOCK.i, WORLD.GARAGE_BLOCK.j], lot: [1, 0],
    x: G.x, z: G.z, w: G.hw * 2, d: G.hd * 2, h: G.h, baseY: WORLD.SLAB_Y, style: 'garage',
    neonColor: 0x27f4ff, face: 'w', sign: 'SUNSET GARAGE', signWidth: 11, crown: true, antenna: false, tint: 0.4, isGarage: true,
  };
  buildings.push(garage);
  colliders.push({ id: 'garage', kind: 'garage', shape: 'box', x: G.x, z: G.z, hw: G.hw, hd: G.hd, top: WORLD.SLAB_Y + G.h, rot: 0 });

  // --- Streetlights: 4 per block on the sidewalk midpoints (arm points into the road) ---
  const streetlights = [];
  const lightColors = [0xffb469, 0xffb469, 0xffb469, 0xff6ac8, 0x4fe6ff];
  for (const b of blocks) {
    const defs = [
      { side: 'n', x: b.cx, z: b.z0 + 1.0, dir: 'n' },
      { side: 's', x: b.cx, z: b.z1 - 1.0, dir: 's' },
      { side: 'w', x: b.x0 + 1.0, z: b.cz, dir: 'w' },
      { side: 'e', x: b.x1 - 1.0, z: b.cz, dir: 'e' },
    ];
    for (const d of defs) {
      const id = `light-${b.i}-${b.j}-${d.side}`;
      const color = lightColors[Math.floor(rnd() * lightColors.length) % lightColors.length];
      streetlights.push({ id, kind: 'streetlight', x: d.x, z: d.z, dir: d.dir, side: d.side, color, baseY: WORLD.SLAB_Y });
      colliders.push({ id, kind: 'streetlight', shape: 'circle', x: d.x, z: d.z, r: 0.27 });
    }
  }

  // --- Boardwalk lamps (art-deco neon posts) ---
  const boardwalkLamps = [];
  const bwLampZ = [-157.5, -122.5, -87.5, -52.5, -17.5, 17.5, 52.5, 87.5, 122.5, 157.5];
  const bwLampCols = [0x27f4ff, 0xff5fae, 0xffc66b, 0x27f4ff, 0xff5fae];
  bwLampZ.forEach((z, idx) => {
    const id = `bwlamp-${idx}`;
    const x = -194.6;
    boardwalkLamps.push({ id, kind: 'boardwalk_lamp', x, z, color: bwLampCols[idx % bwLampCols.length], baseY: WORLD.BOARDWALK.top });
    colliders.push({ id, kind: 'boardwalk_lamp', shape: 'circle', x, z, r: 0.26 });
  });

  // --- Palm trees: two rows on the boardwalk (skip the pier entrance at z=0) ---
  const palms = [];
  const outerZ = [-166, -142, -118, -94, -70, -46, -22, 22, 46, 70, 94, 118, 142, 166];
  outerZ.forEach((z, idx) => {
    const id = `palm-outer-${idx}`;
    palms.push({ id, row: 'outer', x: -209.8, z, scale: 0.92 + rnd() * 0.22, lean: -0.35 - rnd() * 0.25, rot: rnd() * Math.PI * 2 });
    colliders.push({ id, kind: 'palm', shape: 'circle', x: -209.8, z, r: 0.55 });
  });
  const innerZ = [-152, -128, -104, -80, -56, -32, 32, 56, 80, 104, 128, 152];
  innerZ.forEach((z, idx) => {
    const id = `palm-inner-${idx}`;
    palms.push({ id, row: 'inner', x: -197.8, z, scale: 0.86 + rnd() * 0.24, lean: -0.35 - rnd() * 0.25, rot: rnd() * Math.PI * 2 });
    colliders.push({ id, kind: 'palm', shape: 'circle', x: -197.8, z, r: 0.55 });
  });

  // --- Benches along the boardwalk facing the ocean ---
  const benches = [];
  const benchZ = [-156, -132, -108, -84, -60, -36, -12, 12, 36, 60, 84, 108, 132, 156];
  benchZ.forEach((z, idx) => {
    const id = `bench-${idx}`;
    benches.push({ id, x: -206.5, z, face: 'w', baseY: WORLD.BOARDWALK.top });
    colliders.push({ id, kind: 'bench', shape: 'box', x: -206.5, z, hw: 0.42, hd: 1.2, top: 0.12 + 0.95, rot: 0 });
  });

  // --- Lifeguard towers on the sand ---
  const lifeguards = [];
  [[-246, -130, 0xff76a8], [-246, -65, 0x4fe6ff], [-246, 65, 0xffd36b], [-246, 130, 0x9b7bff]].forEach(([x, z, color], idx) => {
    const id = `lifeguard-${idx}`;
    lifeguards.push({ id, x, z, color, rot: Math.PI / 2 });
    colliders.push({ id, kind: 'lifeguard', shape: 'box', x, z, hw: 1.9, hd: 1.9, top: 4.6, rot: 0 });
  });

  // --- Pier (PIER 66) ---
  const pier = {
    deck: { ...WORLD.PIER },
    rails: [
      { id: 'pier-rail-n', shape: 'box', kind: 'pier_rail', x: -274, z: -4.36, hw: 61.5, hd: 0.14, top: 1.5, rot: 0 },
      { id: 'pier-rail-s', shape: 'box', kind: 'pier_rail', x: -274, z: 4.36, hw: 61.5, hd: 0.14, top: 1.5, rot: 0 },
    ],
    kiosk: { id: 'pier-kiosk', shape: 'box', kind: 'pier_kiosk', x: -331.5, z: 0, hw: 2.2, hd: 1.8, top: WORLD.PIER.top + 3.6, rot: 0 },
  };
  colliders.push(...pier.rails, pier.kiosk);

  // --- Initial vehicle spawns (static positions)
  // 8-car full lineup displayed in a row at the VICE BEACH AUTO LOT (sand lot, x=-246, z 92.8..115.2)
  const BEACH_LOT = { x: -246, z0: 92.8, dz: 3.2, count: 8 };
  const vehiclesInitial = [
    { id: 'own-supercar', type: 'supercar', x: -173.8, z: 8.0, yaw: 0, owned: true, tag: '비치 발렛' },
    { id: 'garage-sedan', type: 'sedan', x: 20.0, z: 10.5, yaw: 0, owned: false, tag: '차고' },
    { id: 'garage-pickup', type: 'pickup', x: 28.5, z: 10.8, yaw: 0, owned: false, tag: '차고' },
  ];
  VEHICLE_LIST.forEach((type, idx) => {
    vehiclesInitial.push({ id: `display-${type}`, type, x: BEACH_LOT.x, z: BEACH_LOT.z0 + idx * BEACH_LOT.dz, yaw: Math.PI / 2, owned: false, tag: 'VICE BEACH AUTO LOT' });
  });
  const beachLot = BEACH_LOT;

  // --- AI traffic loops ---
  const aiLoops = AI_LOOP_BLOCKS.map(({ i, j }, idx) => {
    const loop = buildLoop(WORLD.XS[i], WORLD.XS[i + 1], WORLD.ZS[j], WORLD.ZS[j + 1], WORLD.AI_LANE, 2.1);
    loop.id = `loop-${idx}`;
    loop.block = [i, j];
    return loop;
  });

  const aiSpawns = [];
  aiLoops.forEach((loop, li) => {
    [0, 0.5].forEach((frac, ci) => {
      const s = loop.length * frac + (li % 2) * 3.5;
      const p = sampleLoop(loop, s);
      const type = ['sedan', 'taxi', 'suv', 'pickup', 'van', 'sedan', 'moto', 'pickup', 'suv', 'taxi'][(li * 2 + ci) % 10];
      const def = VEHICLE_DEFS[type];
      aiSpawns.push({
        id: `ai-${li}-${ci}`, type, x: p.x, z: p.z, yaw: p.yaw, loopId: loop.id, s, speed: 7.0 + ((li * 2 + ci) % 4) * 0.45,
        width: def.width, length: def.length, owned: false, isAI: true,
      });
    });
  });

  // --- Pedestrian paths (40 city + boardwalk strollers; active count scales with quality LOW16/MED24/HIGH32/ULTRA40)
  const peds = [];
  let pedIdx = 0;
  const makeCityPed = (b, inset) => {
    const corners = [
      { x: b.x0 + inset, z: b.z0 + inset },
      { x: b.x1 - inset, z: b.z0 + inset },
      { x: b.x1 - inset, z: b.z1 - inset },
      { x: b.x0 + inset, z: b.z1 - inset },
    ];
    const segLens = corners.map((c, k) => { const n = corners[(k + 1) % 4]; return Math.hypot(n.x - c.x, n.z - c.z); });
    const total = segLens.reduce((a, v) => a + v, 0);
    const idx = pedIdx++;
    return {
      id: `ped-city-${idx}`, kind: 'city', corners, segLens, length: total,
      start: rnd() * total, dir: rnd() < 0.5 ? 1 : -1, speed: 1.12 + rnd() * 0.52, colorIdx: 100 + idx,
      x: corners[0].x, z: corners[0].z, radius: 0.34, baseY: WORLD.SLAB_Y,
    };
  };
  // one stroller on every block
  for (const b of blocks) peds.push(makeCityPed(b, 1.95 + rnd() * 0.12));
  // a second stroller on 6 scattered blocks (opposite sidewalk lane) → 36 city walkers
  const secondBlocks = blocks.filter((b) => (b.i * 3 + b.j * 5) % 5 === 0).slice(0, 6);
  for (const b of secondBlocks) peds.push(makeCityPed(b, 2.10 + rnd() * 0.08));
  for (const b of blocks) { if (pedIdx >= 36) break; peds.push(makeCityPed(b, 2.08 + rnd() * 0.08)); }
  // four boardwalk strollers
  const bwLine = { x: -203.6, z0: -168, z1: 168 };
  const bwStarts = [-128, -44, 42, 122];
  for (let k = 0; k < 4; k++) {
    peds.push({
      id: `ped-bw-${k}`, kind: 'line', x: bwLine.x, z: bwStarts[k], z0: bwLine.z0, z1: bwLine.z1,
      dir: k % 2 === 0 ? 1 : -1, speed: 1.15 + (k % 3) * 0.16, colorIdx: 50 + k, radius: 0.34, baseY: WORLD.BOARDWALK.top,
    });
  }
  // initial exact ped positions for the audit
  for (const p of peds) {
    if (p.kind === 'city') {
      const sp = samplePedPath(p, p.start);
      p.x = sp.x; p.z = sp.z; p.yaw = sp.yaw;
    }
  }

  // --- Mission zones (markers, checkpoints, garage drop) ---
  const zones = [];
  Object.values(MISSION_DEFS).forEach((m) => {
    zones.push({ id: `marker-${m.id}`, kind: 'mission_marker', x: m.marker.x, z: m.marker.z, r: 1.5 });
  });
  MISSION_DEFS.race.checkpoints.forEach((c, idx) => {
    zones.push({ id: `cp-${idx}`, kind: 'checkpoint', x: c.x, z: c.z, r: 1.5 });
  });
  zones.push({ id: 'garage-drop', kind: 'garage_drop', x: WORLD.GARAGE_DROP.x, z: WORLD.GARAGE_DROP.z, r: 1.5 });
  // de-duplicate identical zone centers for the overlap audit (race start == last checkpoint)
  const uniqueZones = [];
  for (const z of zones) {
    if (!uniqueZones.some((u) => Math.hypot(u.x - z.x, u.z - z.z) < 0.01)) uniqueZones.push(z);
  }

  // --- Compile spawn audit list (player + initial cars + target recovery car + AI traffic starts) ---
  const spawns = [];
  spawns.push({ id: 'player-spawn', kind: 'player', x: WORLD.SPAWN_PLAYER.x, z: WORLD.SPAWN_PLAYER.z, hw: 0.45, hd: 0.45, rot: 0, shape: 'obb' });
  for (const v of vehiclesInitial) {
    const def = VEHICLE_DEFS[v.type];
    spawns.push({ id: `spawn-${v.id}`, kind: 'vehicle', x: v.x, z: v.z, hw: def.width / 2, hd: def.length / 2, rot: v.yaw, shape: 'obb' });
  }
  {
    const t = MISSION_DEFS.recover.targetSpawn, def = VEHICLE_DEFS.sedan;
    spawns.push({ id: 'spawn-recovery-target', kind: 'vehicle_target', x: t.x, z: t.z, hw: def.width / 2, hd: def.length / 2, rot: t.yaw, shape: 'obb' });
  }
  for (const a of aiSpawns) {
    spawns.push({ id: `spawn-${a.id}`, kind: 'ai_traffic', x: a.x, z: a.z, hw: a.width / 2, hd: a.length / 2, rot: a.yaw, shape: 'obb' });
  }

  // --- Street detail prop pack (signals, lamps, hydrants, signs, mailboxes, phone booths, bins, benches, barriers, cones...)
  // Generated against the complete existing occupancy (colliders / spawns / zones / pedestrian paths) so every prop
  // collider is overlap-free by construction; auditLayout() below re-verifies all of them along with the rest of the city.
  const propPack = generateProps({ blocks, buildings, colliders, spawns, zones: uniqueZones, uniqueZones, peds, garage, streetlights });
  const props = propPack.props;

  // --- DOWNTOWN DISTRICT expansion (v2): skyline towers, central park, multi-level parking, commercial/residential zones.
  // Appended after the legacy prop pack so v1.2 street furniture stays byte-for-byte identical; auditLayout() re-checks everything.
  const downtown = generateDowntownLayout();
  colliders.push(...downtown.colliders);

  // --- v2.8 eastern districts: 12 VantaBuildings types + Brickell-style skyscraper cluster (appended last, audited together)
  const strip = generateStripLayout();
  colliders.push(...strip.colliders);
  const sky = generateSkyLayout();
  colliders.push(...sky.colliders);

  return {
    blocks, buildings, garage, streetlights, boardwalkLamps, palms, benches, lifeguards, pier,
    vehiclesInitial, aiLoops, aiSpawns, peds, zones, uniqueZones, colliders, spawns,
    signs, props, propCounts: propPack.countsByType, propPlaced: propPack.placed, beachLot,
    downtown, strip, sky,
  };
}

// --- AI loop helpers -------------------------------------------------------
export function buildLoop(xLeft, xRight, zTop, zBottom, lane, r) {
  const xW = xLeft + lane, xE = xRight - lane, zN = zTop + lane, zS = zBottom - lane;
  const pts = [];
  const push = (x, z) => {
    const last = pts[pts.length - 1];
    if (last && Math.hypot(last.x - x, last.z - z) < 0.05) return;
    pts.push({ x, z });
  };
  const line = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 2));
    for (let k = 0; k <= n; k++) push(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n);
  };
  const arc = (cx, cz, rad, a0, a1, n = 5) => {
    for (let k = 1; k <= n; k++) {
      const a = a0 + (a1 - a0) * k / n;
      push(cx + Math.cos(a) * rad, cz + Math.sin(a) * rad);
    }
  };
  // west side (northbound)
  line(xW, zS - r, xW, zN + r);
  arc(xW + r, zN + r, r, Math.PI, Math.PI * 1.5);
  line(xW + r, zN, xE - r, zN);
  arc(xE - r, zN + r, r, Math.PI * 1.5, Math.PI * 2);
  line(xE, zN + r, xE, zS - r);
  arc(xE - r, zS - r, r, 0, Math.PI * 0.5);
  line(xE - r, zS, xW + r, zS);
  arc(xW + r, zS - r, r, Math.PI * 0.5, Math.PI);
  // last point duplicates the first — drop it
  if (pts.length > 2 && Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].z - pts[0].z) < 0.05) pts.pop();
  const cum = [0];
  for (let k = 1; k <= pts.length; k++) {
    const a = pts[k - 1], b = pts[k % pts.length];
    cum.push(cum[k - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const length = cum[pts.length];
  return { pts, cum, length };
}

export function sampleLoop(loop, s) {
  const { pts, cum, length } = loop;
  let t = ((s % length) + length) % length;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= t) lo = mid; else hi = mid - 1;
  }
  const k = lo, n = (k + 1) % pts.length;
  const a = pts[k], b = pts[n];
  const seg = cum[k + 1] - cum[k];
  const f = seg > 0 ? (t - cum[k]) / seg : 0;
  const dx = b.x - a.x, dz = b.z - a.z;
  const yaw = Math.atan2(dx, dz);
  return { x: a.x + dx * f, z: a.z + dz * f, yaw };
}

export function samplePedPath(ped, s) {
  if (ped.kind === 'line') {
    const span = ped.z1 - ped.z0;
    let d = ((s - ped.z0) % (2 * span) + 2 * span) % (2 * span);
    let z, yaw;
    if (d <= span) { z = ped.z0 + d; yaw = 0; } else { z = ped.z1 - (d - span); yaw = Math.PI; }
    return { x: ped.x, z, yaw };
  }
  const { corners, segLens, length } = ped;
  let t = ((s % length) + length) % length;
  let k = 0;
  while (k < 3 && t > segLens[k]) { t -= segLens[k]; k++; }
  const a = corners[k], b = corners[(k + 1) % 4];
  const f = segLens[k] > 0 ? t / segLens[k] : 0;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

// --- Geometry / intersection helpers --------------------------------------
function obbAxes(o) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  return { ax: { x: c, z: -s }, az: { x: s, z: c } };
}
function obbCorners(o) {
  const { ax, az } = obbAxes(o);
  const out = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    out.push({ x: o.x + ax.x * o.hw * sx + az.x * o.hd * sz, z: o.z + ax.z * o.hw * sx + az.z * o.hd * sz });
  }
  return out;
}
function projRange(pts, ax) {
  let mn = Infinity, mx = -Infinity;
  for (const p of pts) { const v = p.x * ax.x + p.z * ax.z; if (v < mn) mn = v; if (v > mx) mx = v; }
  return [mn, mx];
}
const norm2 = (v) => { const L = Math.hypot(v.x, v.z) || 1; return { x: v.x / L, z: v.z / L }; };

export function obbOverlap(a, b, eps = 0.005) {
  const ca = obbCorners(a), cb = obbCorners(b);
  const aa = obbAxes(a), ab = obbAxes(b);
  const axes = [aa.ax, aa.az, ab.ax, ab.az];
  for (const ax of axes) {
    const [a0, a1] = projRange(ca, ax), [b0, b1] = projRange(cb, ax);
    const overlap = Math.min(a1, b1) - Math.max(a0, b0);
    if (overlap <= eps) return false;
  }
  return true;
}
export function obbOverlapDepth(a, b, eps = 0.005) {
  if (!obbOverlap(a, b, eps)) return 0;
  const ca = obbCorners(a), cb = obbCorners(b);
  const aa = obbAxes(a), ab = obbAxes(b);
  const axes = [aa.ax, aa.az, ab.ax, ab.az];
  let minOv = Infinity;
  for (const ax of axes) {
    const [a0, a1] = projRange(ca, ax), [b0, b1] = projRange(cb, ax);
    const overlap = Math.min(a1, b1) - Math.max(a0, b0);
    if (overlap < minOv) minOv = overlap;
  }
  return minOv;
}
export function circleVsObb(circle, o, eps = 0.005) {
  const dx = circle.x - o.x, dz = circle.z - o.z;
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  // world -> local: dot with local axes ax=(c,-s), az=(s,c)
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const cx = clamp(lx, -o.hw, o.hw), cz = clamp(lz, -o.hd, o.hd);
  const d = Math.hypot(lx - cx, lz - cz);
  return d < circle.r - eps;
}
export function circleVsCircle(a, b, eps = 0.005) {
  return Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - eps;
}
export function colliderVsCollider(a, b, eps = 0.005) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleVsCircle(a, b, eps);
  if (a.shape === 'circle' && b.shape === 'box') return circleVsObb(a, b, eps);
  if (a.shape === 'box' && b.shape === 'circle') return circleVsObb(b, a, eps);
  return obbOverlap(a, b, eps);
}
export function spawnVsCollider(s, c, eps = 0.005) {
  if (c.shape === 'circle') return circleVsObb(c, s, eps);
  return obbOverlap(s, c, eps);
}
export function spawnVsSpawn(a, b, eps = 0.005) { return obbOverlap(a, b, eps); }
export function zoneVsCollider(z, c, eps = 0.005) {
  const circ = { x: z.x, z: z.z, r: z.r };
  if (c.shape === 'circle') return circleVsCircle(circ, c, eps);
  return circleVsObb(circ, c, eps);
}

// Distance from a point to a collider's surface (negative inside)
export function pointToCollider(x, z, c) {
  if (c.shape === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
  // rotate the query point into the box's local frame (local X axis = (cos, -sin), local Z axis = (sin, cos))
  const cos = Math.cos(c.rot || 0), sin = Math.sin(c.rot || 0);
  const wx = x - c.x, wz = z - c.z;
  const lx = wx * cos - wz * sin, lz = wx * sin + wz * cos;
  const dx = Math.max(Math.abs(lx) - c.hw, 0);
  const dz = Math.max(Math.abs(lz) - c.hd, 0);
  const outside = Math.hypot(dx, dz);
  if (outside > 0) return outside;
  // inside: negative distance to nearest edge
  const inside = Math.min(c.hw - Math.abs(lx), c.hd - Math.abs(lz));
  return -inside;
}

// --- Full overlap audit -----------------------------------------------------
export function auditLayout(layout) {
  const cols = layout.colliders;
  const overlaps = [];
  let pairsChecked = 0;
  for (let i = 0; i < cols.length; i++) {
    for (let j = i + 1; j < cols.length; j++) {
      pairsChecked++;
      if (colliderVsCollider(cols[i], cols[j])) {
        overlaps.push({ type: 'collider-collider', a: cols[i].id, b: cols[j].id, ak: cols[i].kind, bk: cols[j].kind });
      }
    }
  }
  let spawnChecks = 0;
  for (const s of layout.spawns) {
    for (const c of cols) {
      spawnChecks++;
      if (spawnVsCollider(s, c)) overlaps.push({ type: 'spawn-collider', a: s.id, b: c.id, ak: s.kind, bk: c.kind });
    }
  }
  let spawnPairChecks = 0;
  for (let i = 0; i < layout.spawns.length; i++) {
    for (let j = i + 1; j < layout.spawns.length; j++) {
      spawnPairChecks++;
      if (spawnVsSpawn(layout.spawns[i], layout.spawns[j])) {
        overlaps.push({ type: 'spawn-spawn', a: layout.spawns[i].id, b: layout.spawns[j].id });
      }
    }
  }
  let zoneChecks = 0;
  for (const z of layout.uniqueZones) {
    for (const c of cols) {
      zoneChecks++;
      if (zoneVsCollider(z, c)) overlaps.push({ type: 'zone-collider', a: z.id, b: c.id, ak: z.kind, bk: c.kind });
    }
  }

  // Min clearance along pedestrian paths (samples every 1m)
  let minPedClearance = Infinity, minPedAt = null;
  const pedR = 0.34;
  for (const ped of layout.peds) {
    const samples = [];
    if (ped.kind === 'line') {
      for (let z = ped.z0; z <= ped.z1; z += 1) samples.push({ x: ped.x, z });
    } else {
      for (let k = 0; k < 4; k++) {
        const a = ped.corners[k], b = ped.corners[(k + 1) % 4];
        const L = ped.segLens[k], n = Math.ceil(L);
        for (let q = 0; q <= n; q++) samples.push({ x: a.x + (b.x - a.x) * q / n, z: a.z + (b.z - a.z) * q / n });
      }
    }
    for (const p of samples) {
      for (const c of cols) {
        const d = pointToCollider(p.x, p.z, c) - pedR;
        if (d < minPedClearance) { minPedClearance = d; minPedAt = { ped: ped.id, collider: c.id, x: p.x, z: p.z }; }
      }
    }
  }

  const byKind = {};
  for (const c of cols) byKind[c.kind] = (byKind[c.kind] || 0) + 1;

  return {
    passed: overlaps.length === 0 && minPedClearance > 0,
    overlapCount: overlaps.length,
    overlaps,
    colliderCount: cols.length,
    colliderKinds: byKind,
    pairsChecked,
    spawnCount: layout.spawns.length,
    spawnChecks,
    spawnPairChecks,
    zoneCount: layout.uniqueZones.length,
    zoneChecks,
    totalChecks: pairsChecked + spawnChecks + spawnPairChecks + zoneChecks,
    minPedClearance: Math.round(minPedClearance * 1000) / 1000,
    minPedAt,
    buildings: layout.buildings.length + (layout.downtown ? layout.downtown.towers.length : 0) + (layout.strip ? layout.strip.buildings.length : 0) + (layout.sky ? layout.sky.towers.length : 0) + (layout.sky && layout.sky.landmarks ? layout.sky.landmarks.length : 0),
    legacyBuildings: layout.buildings.length,
    downtownTowers: layout.downtown ? layout.downtown.towers.length : 0,
    downtownColliders: layout.downtown ? layout.downtown.colliders.length : 0,
    stripBuildings: layout.strip ? layout.strip.buildings.length : 0,
    stripColliders: layout.strip ? layout.strip.colliders.length : 0,
    skyscrapers: layout.sky ? layout.sky.towers.length : 0,
    landmarks: layout.sky && layout.sky.landmarks ? layout.sky.landmarks.length : 0,
    landmarkColliders: layout.sky && layout.sky.landmarks ? layout.sky.landmarks.reduce((n, l) => n + l.colliders.length, 0) : 0,
    skyColliders: layout.sky ? layout.sky.colliders.length : 0,
    streetlights: layout.streetlights.length + layout.boardwalkLamps.length,
    palms: layout.palms.length,
    benches: layout.benches.length,
    coastal: layout.lifeguards.length + 2 + 1,
    pedPaths: layout.peds.length,
    props: layout.props ? layout.props.length : 0,
    propColliders: layout.props ? layout.props.filter((p) => p.collider).length : 0,
    propDecals: layout.props ? layout.props.filter((p) => !p.collider).length : 0,
    propKinds: layout.propCounts || {},
  };
}
