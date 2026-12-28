// SUNSET VICE — street detail prop pack (geometric placement generator + merged static renderer)
// Props: cantilever traffic signals, classic & modern streetlights (banner / planter), fire hydrants (red / yellow),
// STOP / ONE WAY / SPEED LIMIT 25·50 / DO NOT ENTER / street-name signs, blue US mailboxes, PUBLIC PHONE booths,
// newspaper vending machines (blue / red / yellow), city benches, bike racks, wheeled & round trash cans, dumpsters,
// striped concrete barricades, traffic cones, red/white bollards, manhole covers, green utility boxes, oil drums.
import * as THREE from '../vendor/three.module.min.js';

// ------------------------------------------------------------------ collision helpers (local, no circular import)
function toCir(c) { return { x: c.x, z: c.z, r: c.r }; }
function boxAxes(rot) { const c = Math.cos(rot || 0), s = Math.sin(rot || 0); return [{ x: c, z: -s }, { x: s, z: c }]; }
function obbCorners(o) {
  const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
  const pts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push({ x: o.x + c * sx * o.hw + s * sz * o.hd, z: o.z - s * sx * o.hw + c * sz * o.hd });
  return pts;
}
function obbOverlap(a, b) {
  const A = boxAxes(a.rot), B = boxAxes(b.rot);
  const axes = [...A, ...B];
  const ca = obbCorners(a), cb = obbCorners(b);
  for (const ax of axes) {
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
    for (const p of ca) { const v = p.x * ax.x + p.z * ax.z; if (v < amin) amin = v; if (v > amax) amax = v; }
    for (const p of cb) { const v = p.x * ax.x + p.z * ax.z; if (v < bmin) bmin = v; if (v > bmax) bmax = v; }
    if (amax < bmin + 0.002 || bmax < amin + 0.002) return false;
  }
  return true;
}
function circleVsObb(c, o) {
  const cos = Math.cos(o.rot || 0), sin = Math.sin(o.rot || 0);
  const dx = c.x - o.x, dz = c.z - o.z;
  const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
  const qx = Math.max(-o.hw, Math.min(o.hw, lx)), qz = Math.max(-o.hd, Math.min(o.hd, lz));
  const ddx = lx - qx, ddz = lz - qz;
  return ddx * ddx + ddz * ddz < c.r * c.r - 0.0001;
}
function colliderOverlap(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 0.001;
  if (a.shape === 'circle') return circleVsObb(a, b);
  if (b.shape === 'circle') return circleVsObb(b, a);
  return obbOverlap(a, b);
}
function pointToCollider(x, z, c) {
  if (c.shape === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
  const cos = Math.cos(c.rot || 0), sin = Math.sin(c.rot || 0);
  const dx = x - c.x, dz = z - c.z;
  const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
  const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
  const inside = Math.abs(lx) <= c.hw && Math.abs(lz) <= c.hd;
  const d = Math.hypot(lx - qx, lz - qz);
  return inside ? -Math.min(c.hw - Math.abs(lx), c.hd - Math.abs(lz)) : d;
}

// ------------------------------------------------------------------ prop footprints
export const PROP_FOOTPRINTS = {
  traffic_light: { shape: 'circle', r: 0.25 },
  classic_lamp: { shape: 'circle', r: 0.27 },
  modern_lamp: { shape: 'circle', r: 0.22 },
  hydrant: { shape: 'circle', r: 0.24 },
  sign_stop: { shape: 'circle', r: 0.13 },
  sign_oneway: { shape: 'circle', r: 0.13 },
  sign_speed: { shape: 'circle', r: 0.13 },
  sign_dne: { shape: 'circle', r: 0.13 },
  street_sign: { shape: 'circle', r: 0.13 },
  mailbox: { shape: 'box', hw: 0.30, hd: 0.28 },
  phone_booth: { shape: 'box', hw: 0.47, hd: 0.45 },
  news_box: { shape: 'box', hw: 0.27, hd: 0.27 },
  city_bench: { shape: 'box', hw: 0.84, hd: 0.35 },
  bike_rack: { shape: 'box', hw: 0.86, hd: 0.30 },
  trash_wheel: { shape: 'circle', r: 0.34 },
  trash_round: { shape: 'circle', r: 0.30 },
  dumpster: { shape: 'box', hw: 1.02, hd: 0.64 },
  barricade: { shape: 'box', hw: 1.12, hd: 0.33 },
  cone: { shape: 'circle', r: 0.22 },
  bollard: { shape: 'circle', r: 0.15 },
  utility_box: { shape: 'box', hw: 0.52, hd: 0.32 },
  drum: { shape: 'circle', r: 0.32 },
  cast_npc: { shape: 'circle', r: 0.34 },
};

// ------------------------------------------------------------------ placement generator (pure data)
export function generateProps(base) {
  const { blocks, buildings, colliders, spawns, zones, peds, garage } = base;
  const props = [];
  const colById = () => colliders;
  const rnd = (() => { let a = 0x51f3c7a1 >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const hash = (i, j, k, n = 1) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + n * 19.19) * 43758.5453; return v - Math.floor(v); };
  let seq = 0;
  const nameCount = {};

  // ped path samples (for clearance)
  const pedSamples = [];
  for (const ped of peds) {
    if (ped.kind === 'line') { for (let z = ped.z0; z <= ped.z1; z += 1.5) pedSamples.push({ x: ped.x, z }); }
    else for (let k = 0; k < 4; k++) {
      const a = ped.corners[k], b = ped.corners[(k + 1) % 4], L = ped.segLens[k], n = Math.max(1, Math.ceil(L / 1.6));
      for (let q = 0; q <= n; q++) pedSamples.push({ x: a.x + (b.x - a.x) * q / n, z: a.z + (b.z - a.z) * q / n });
    }
  }
  function inSlab(x, z, margin = 0.22) {
    for (const b of blocks) if (x > b.x0 + margin && x < b.x1 - margin && z > b.z0 + margin && z < b.z1 - margin) return true;
    return false;
  }
  function clearOfEverything(col, opts = {}) {
    const margin = opts.margin !== undefined ? opts.margin : 0.16;
    const cand = col.shape === 'circle' ? { ...col, r: col.r + margin } : { ...col, hw: col.hw + margin, hd: col.hd + margin };
    // existing & new colliders (broadphase reach accounts for large buildings: up to 8m half-extent + prop size)
    const candReach = cand.shape === 'circle' ? cand.r : Math.hypot(cand.hw, cand.hd);
    for (const c of colliders) {
      const cReach = (c.shape === 'circle' ? c.r : Math.hypot(c.hw, c.hd)) + candReach + margin;
      if (Math.abs(c.x - cand.x) > cReach || Math.abs(c.z - cand.z) > cReach) continue;
      if (colliderOverlap(cand, c)) return false;
    }
    // spawns
    for (const s of spawns) {
      if (Math.abs(s.x - cand.x) > 8 || Math.abs(s.z - cand.z) > 8) continue;
      const so = { x: s.x, z: s.z, hw: s.hw, hd: s.hd, rot: s.rot || 0 };
      if (cand.shape === 'circle') { if (circleVsObb(cand, so)) return false; }
      else if (obbOverlap(cand, so)) return false;
    }
    // mission zones & garage drop
    for (const z of [...zones, ...(base.uniqueZones || []), { x: garage.x, z: garage.z, r: Math.max(garage.hw, garage.hd) }]) {
      if (Math.abs(z.x - cand.x) > 4 || Math.abs(z.z - cand.z) > 4) continue;
      if (z.r !== undefined) { if (Math.hypot(z.x - cand.x, z.z - cand.z) < z.r + (cand.shape === 'circle' ? cand.r : Math.max(cand.hw, cand.hd))) return false; }
    }
    // pedestrian clearance: keep at least 0.34 (ped radius) + 0.35m free from every ped path sample
    for (const p of pedSamples) {
      if (Math.abs(p.x - cand.x) > 3.5 || Math.abs(p.z - cand.z) > 3.5) continue;
      if (cand.shape === 'circle') { if (Math.hypot(p.x - cand.x, p.z - cand.z) < cand.r + 0.34 + 0.34) return false; }
      else if (pointToCollider(p.x, p.z, cand) < 0.34 + 0.30) return false;
    }
    return true;
  }
  function place(type, variant, x, z, yaw, extra = {}) {
    const fp = PROP_FOOTPRINTS[type];
    if (!fp) return null;
    if (!extra.allowOffSlab && !inSlab(x, z, extra.slabMargin !== undefined ? extra.slabMargin : 0.22)) return null;
    const col = fp.shape === 'circle'
      ? { id: `prop-${type}-${seq}`, kind: `prop_${type}`, shape: 'circle', x, z, r: fp.r }
      : { id: `prop-${type}-${seq}`, kind: `prop_${type}`, shape: 'box', x, z, hw: fp.hw, hd: fp.hd, rot: yaw, top: 0.15 + (extra.top || 2.2) };
    if (!extra.noCollision && !clearOfEverything(col, extra)) return null;
    seq++;
    nameCount[type] = (nameCount[type] || 0) + 1;
    const prop = {
      id: col.id, type, variant: variant || 'default', x, z, y: extra.y !== undefined ? extra.y : 0.15, yaw,
      collider: extra.noCollision ? null : col, ...(extra.data || {}),
    };
    props.push(prop);
    if (col && !extra.noCollision) colliders.push(col);
    return prop;
  }
  const deg = Math.PI / 180;
  const faceYaw = { w: -Math.PI / 2, e: Math.PI / 2, n: Math.PI, s: 0 }; // local +Z (front) faces the road
  const alongYaw = { w: Math.PI / 2, e: Math.PI / 2, n: 0, s: 0 };     // length along sidewalk
  const toward = (dx, dz) => Math.atan2(-dz, dx); // local +X points toward (dx,dz)

  // ---------- 1. Key intersections: cantilever traffic signals + street-name blades
  const intersections = [
    [-120, -30], [-60, -30], [-120, 30], [0, -30], [0, 30], [60, 30],
    [-120, -90], [60, -30], [120, -30], [-60, 30], [-60, 90], [0, -90], [120, 30], [-180, -30], [-180, 30],
  ];
  const streetNamesNS = ['E 24 St', 'Ocean Dr', 'E 12 St', 'E 6 St', 'Collins Ave', 'Sunset Blvd'];
  const streetNamesEW = ['Washington Ave', 'Espanola Way', 'Lincoln Rd', 'Ocean Dr', 'Calder Way', 'Dade Blvd'];
  intersections.forEach(([cx, cz], ii) => {
    const xsIdx = Math.round((cx + 180) / 60), zsIdx = Math.round((cz + 150) / 60);
    const corners = [];
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const bx = sx === 1 ? xsIdx : xsIdx - 1, bz = sz === 1 ? zsIdx : zsIdx - 1;
      if (bx < 0 || bx > 5 || bz < 0 || bz > 4) continue; // slab must exist in that quadrant
      corners.push({ sx, sz });
    }
    // two opposite corners get a cantilever signal
    const pick = (ii % 2 === 0) ? [corners[0], corners[corners.length - 1]] : [corners[Math.min(1, corners.length - 1)], corners[Math.max(0, corners.length - 2)]];
    pick.forEach((c, k) => {
      if (!c) return;
      const px = cx + c.sx * 8.72, pz = cz + c.sz * 8.72;
      const yaw = toward(cx - px, cz - pz);
      place('traffic_light', k % 2 === 0 ? 'a' : 'b', px, pz, yaw, { top: 5.6, margin: 0.14 });
    });
    // street-name blades on a slim pole near one corner
    const c0 = corners[ii % corners.length];
    if (c0) {
      // stand the blade pole along the corner sidewalk, ~2.9m in from the corner (clear of the signal pole)
      const qx = cx + c0.sx * (8.72 + 2.9), qz = cz + c0.sz * 8.72;
      place('street_sign', 'default', qx, qz, 0, { top: 3.0, margin: 0.16, data: { top: streetNamesNS[(ii + 1) % streetNamesNS.length], bottom: streetNamesEW[(ii + 2) % streetNamesEW.length] } });
    }
  });

  // ---------- 1b. VANTA cast — all 7 characters as real 3D NPCs placed around their story spots (colliders audited)
  const castNpcs = [
    // Danny: sidewalk corner beside the checkpoint race marker (-120, 30)
    ['danny', 'Daniel "Danny" Miller', 'FRIEND', -111.05, 21.05, -Math.PI / 4, {}],
    // Sophia: corner beside the sports-car recovery marker (60, 30) / target pickup
    ['sophia', 'Sophia Martinez', 'KEY ALLY', 51.25, 21.25, Math.PI / 4, {}],
    // Bradley: rival spot next to the parked V8 Fury muscle car in the garage lot
    ['bradley', 'Bradley Harris', 'RIVAL', 22.4, 14.2, 2.78, {}],
    // Victor: downtown corner beside the survive (★3) chase marker (0, -30)
    ['victor', 'Victor Moretti', 'MAIN VILLAIN', 9.25, -21.05, -2.34, {}],
    // Emma: beach boardwalk stroller (close-up dialogue "Please... help me.")
    ['emma', 'Emma Wilson', 'CIVILIAN', -201.3, 20.5, Math.PI / 2 + 0.18, { allowOffSlab: true, y: 0.12 }],
    // Officer Ryan Davis: intersection corner (60, -30) near police patrol routes
    ['ryan', 'Officer Ryan Davis', 'POLICE OFFICER', 68.9, -21.15, -2.35, {}],
    // Lucas Taylor: 24/7 shop / SUNSET GARAGE entrance (opens garage & paint menu when approached)
    ['lucas', 'Lucas Taylor', 'SHOP EMPLOYEE', 32.55, -5.2, -Math.PI / 2, {}],
  ];
  for (const [npcId, name, role, x, z, yaw, extra] of castNpcs) {
    place('cast_npc', npcId, x, z, yaw, { ...extra, margin: 0.15, top: 1.95, data: { npcId, name, role } });
  }

  // ---------- 2. Curated hero props around the player spawn / on-foot & boardwalk view (Ocean Drive, block 0-2 west sidewalk)
  place('newspaper', 'yellow', -171.22, 3.1, faceYaw.e, { margin: 0.14 });
  place('bollard', 'red', -171.25, 6.2, 0, { margin: 0.12 });
  place('hydrant', 'red', -171.28, 11.5, 0.4, { margin: 0.12 });
  place('mailbox', 'blue', -171.22, 14.3, faceYaw.e, { margin: 0.14, top: 1.2 });
  place('classic_lamp', 'banner', -171.28, 16.9, Math.PI, { margin: 0.14, top: 5.2 });
  place('trash_wheel', 'green', -171.22, 19.0, faceYaw.e, { margin: 0.14, top: 1.1 });
  place('newspaper', 'blue', -171.22, 21.4, faceYaw.e, { margin: 0.14 });
  // opposite corner across Ocean Drive: mailbox / phone / bench on the boardwalk edge (safe, clear of boardwalk lamps)
  place('phone_booth', 'default', -193.3, 6.0, -Math.PI / 2, { allowOffSlab: true, margin: 0.2, top: 2.4 });
  // Note: boardwalk x is -212..-192 (prop y should be boardwalk height 0.12) – fix y for the boardwalk prop we just placed
  const pb = props[props.length - 1]; if (pb && pb.type === 'phone_booth') pb.y = 0.12;

  // ---------- 3. Construction pocket along the west-bound drive/chase route (road z=-30, north curb around x=-99)
  {
    const cz = -38.72; // inside block (1,1) south edge, 0.72 from the slab curb
    place('barricade', 'default', -100.5, cz + 0.05, 0, { margin: 0.26, top: 1.2 });
    place('drum', 'orange', -96.4, cz, 0.2, { margin: 0.18, top: 1.0 });
    place('drum', 'white', -95.55, cz + 0.35, 1.1, { margin: 0.18, top: 1.0 });
    place('cone', 'default', -98.6, cz + 0.25, 0.3, { margin: 0.12 });
    place('cone', 'default', -103.3, cz + 0.25, 1.2, { margin: 0.12 });
    place('sign_speed', '25', -104.6, cz + 0.05, faceYaw.n, { margin: 0.14, top: 2.6 });
  }

  // ---------- 4. Generic curbside furniture around every block
  const curbTypes = [
    ['hydrant', 'red', 0.09], ['hydrant', 'yellow', 0.05],
    ['sign_stop', 'default', 0.075], ['sign_oneway', 'default', 0.055], ['sign_speed', '25', 0.045], ['sign_speed', '50', 0.025], ['sign_dne', 'default', 0.035],
    ['mailbox', 'blue', 0.055], ['newspaper', 'blue', 0.022], ['newspaper', 'red', 0.022], ['newspaper', 'yellow', 0.02],
    ['trash_wheel', 'blue', 0.045], ['trash_wheel', 'green', 0.045], ['trash_round', 'default', 0.05],
    ['bike_rack', 'default', 0.035], ['bollard', 'red', 0.05], ['cone', 'default', 0.03], ['city_bench', 'default', 0.035],
    ['classic_lamp', 'banner', 0.035], ['classic_lamp', 'planter', 0.03], ['modern_lamp', 'planter', 0.035],
  ];
  const curbTotal = curbTypes.reduce((s, t) => s + t[2], 0);
  function pickCurb(h) { let acc = 0; for (const t of curbTypes) { acc += t[2] / curbTotal; if (h <= acc) return t; } return curbTypes[0]; }
  const offsets = [5.0, 8.7, 12.4, 16.3, 27.7, 31.6, 35.3, 39.0];
  let placedCurb = 0, placedWall = 0;
  for (const b of blocks) {
    for (const side of ['n', 'e', 's', 'w']) {
      const distToSpawn = 0, sideIdx = side.charCodeAt(0);
      for (let oi = 0; oi < offsets.length; oi++) {
        const off = offsets[oi];
        let x, z;
        if (side === 'w') { x = b.x0 + 0.72; z = b.z0 + off; }
        else if (side === 'e') { x = b.x1 - 0.72; z = b.z0 + off; }
        else if (side === 'n') { x = b.x0 + off; z = b.z0 + 0.72; }
        else { x = b.x0 + off; z = b.z1 - 0.72; }
        // leave the curated spawn corner + garage drop area breathable
        if (Math.hypot(x - (-171.4), z - 8) < 5.5) continue;
        if (Math.hypot(x - 29, z - (-6)) < 6.5) continue;
        // curated construction corner
        if (Math.hypot(x - (-99), z - (-38.7)) < 6.5) continue;
        // sparse deterministic occupancy
        const hOcc = hash(b.i, b.j, sideIdx, oi + 0.37);
        if (hOcc > 0.56) continue;
        const t = pickCurb(hash(b.i, b.j, sideIdx, oi + 11.3));
        const [type, variant] = t;
        let yaw;
        if (['sign_stop', 'sign_oneway', 'sign_speed', 'sign_dne'].includes(type)) yaw = faceYaw[side];
        else if (['newspaper', 'mailbox', 'phone_booth', 'trash_wheel', 'utility_box'].includes(type)) yaw = faceYaw[side] + (hash(b.i, b.j, sideIdx, oi + 5) - 0.5) * 0.1;
        else if (['city_bench', 'bike_rack'].includes(type)) yaw = alongYaw[side];
        else if (['classic_lamp', 'modern_lamp'].includes(type)) yaw = faceYaw[side]; // arm extends local +X: adjust so arm points toward road
        else yaw = hash(b.i, b.j, sideIdx, oi + 3.3) * Math.PI * 2;
        if (['classic_lamp', 'modern_lamp'].includes(type)) {
          // local +X must point toward the road: w -> -X, e -> +X, n -> -Z, s -> +Z
          yaw = side === 'w' ? Math.PI : side === 'e' ? 0 : side === 'n' ? Math.PI / 2 : -Math.PI / 2;
        }
        const data = {};
        if (type === 'street_sign') { data.top = streetNamesNS[(b.i + b.j) % streetNamesNS.length]; data.bottom = streetNamesEW[(b.i * 2 + b.j) % streetNamesEW.length]; }
        const px = x + (hash(b.i, b.j, sideIdx, oi + 8.8) - 0.5) * 0.10, pz = z + (hash(b.i, b.j, sideIdx, oi + 9.9) - 0.5) * 0.10;
        let prop = null;
        if (type === 'city_bench' || type === 'bike_rack' || type === 'classic_lamp' || type === 'modern_lamp') {
          prop = place(type, variant, px, pz, yaw, { margin: 0.16, data, top: type.includes('lamp') ? 5 : 2 });
        } else if (type === 'cone') {
          prop = place('cone', variant, px, pz, yaw, { margin: 0.1 });
          if (prop && hash(b.i, b.j, sideIdx, oi + 2.4) < 0.6) {
            const d = 1.45;
            const ox = side === 'n' || side === 's' ? d : 0, oz = side === 'w' || side === 'e' ? d : 0;
            place('cone', variant, px + ox, pz + oz, yaw + 0.7, { margin: 0.1 });
          }
        } else {
          prop = place(type, variant, px, pz, yaw, { margin: 0.15, data, top: 2.4 });
        }
        if (prop) placedCurb++;
      }
    }
    // ---------- building-side larger props (phone booths, dumpsters, utility boxes, benches, drums, bike racks)
    for (const side of ['w', 'e', 'n', 's']) {
      const sidx = side.charCodeAt(0);
      for (let k = 0; k < 2; k++) {
        const h = hash(b.i, b.j, sidx + k * 7, 21 + k);
        if (h > 0.36) continue;
        const x = side === 'w' ? b.x0 + 4.42 : side === 'e' ? b.x1 - 4.42 : b.x0 + 9 + k * 18 + (h - 0.18) * 9;
        const z = side === 'n' ? b.z0 + 4.42 : side === 's' ? b.z1 - 4.42 : b.z0 + 8 + k * 12 + (h - 0.18) * 5;
        if (Math.hypot(x - (-171.4), z - 8) < 6) continue;
        if (Math.hypot(x - 29, z + 6) < 7) continue;
        const pick = hash(b.i, b.j, sidx, 77 + k);
        const type = pick < 0.22 ? 'phone_booth' : pick < 0.46 ? 'dumpster' : pick < 0.60 ? 'utility_box' : pick < 0.78 ? 'city_bench' : pick < 0.9 ? 'bike_rack' : 'drum';
        const variant = type === 'dumpster' ? (pick < 0.34 ? 'yellow' : 'green') : type === 'drum' ? ['black', 'red', 'blue', 'yellow'][Math.floor(h * 997) % 4] : type === 'utility_box' ? 'green' : 'default';
        let yaw = faceYaw[side];
        if (type === 'city_bench' || type === 'bike_rack' || type === 'dumpster') yaw = (side === 'w' || side === 'e') ? Math.PI / 2 : 0;
        if (type === 'utility_box' && (side === 'w' || side === 'e')) yaw = faceYaw[side];
        const top = type === 'phone_booth' ? 2.5 : type === 'utility_box' ? 1.7 : type === 'dumpster' ? 1.4 : 2.2;
        const prop = place(type, variant, x, z, yaw, { margin: 0.14, top });
        if (prop) placedWall++;
        // small companion: a trash can next to wall benches/dumpsters
        if (prop && type === 'city_bench') {
          const ox = (side === 'n' || side === 's') ? (k ? 1.25 : -1.25) : 0, oz = (side === 'w' || side === 'e') ? (k ? 1.25 : -1.25) : 0;
          place('trash_round', 'default', x + ox, z + oz, 0, { margin: 0.12, top: 1.0 });
        }
      }
    }
  }

  // ---------- 4b. VICE BEACH AUTO LOT display pad (sand lot under the 8-car lineup; flat decal, no collision)
  props.push({ id: 'prop-beach-lot-pad', type: 'beach_lot', variant: 'default', x: -246, z: 104, y: 0.005, yaw: 0, collider: null });

  // ---------- 5. Manhole covers on roads (flat decals, no collision)
  let manholes = 0;
  for (const rx of [-150, -90, -30, 30, 90, 150]) {
    for (const rz of [-60, 0, 60]) {
      const x = rx + (hash(rx, rz, 1) - 0.5) * 5.2, z = rz + (hash(rx, rz, 2) - 0.5) * 5.2;
      // keep clear of intersection centers & lane markers? flat decals are fine; just avoid exact mission marker centers
      props.push({ id: `prop-manhole-${manholes++}`, type: 'manhole', variant: 'default', x, z, y: 0.012, yaw: hash(rx, rz, 3) * 6.28, collider: null });
    }
  }
  for (const rz of [-30, 30]) {
    for (const x of [-99, -72, -39, -12, 12, 42, 78, 108, 138]) {
      const z = rz + (hash(x, rz, 4) - 0.5) * 4.0;
      props.push({ id: `prop-manhole-${manholes++}`, type: 'manhole', variant: 'default', x: x + (hash(x, rz, 5) - 0.5) * 1.5, z, y: 0.012, yaw: hash(x, rz, 6) * 6.28, collider: null });
    }
  }

  const countsByType = {};
  for (const p of props) countsByType[p.type] = (countsByType[p.type] || 0) + 1;
  return { props, countsByType, placed: { curb: placedCurb, wall: placedWall, total: props.length } };
}

// ------------------------------------------------------------------ SIGN ATLAS (canvas 1024 x 1280, 4 x 5 cells of 256)
function makeSignAtlas() {
  const W = 1024, H = 1280, cols = 4, rows = 5, S = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const cell = (idx, fn) => { const x = (idx % cols) * S, y = Math.floor(idx / cols) * S; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, S, S); g.clip(); fn(g, S); g.restore(); };
  const font = (px, weight = 900) => `${weight} ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  const centerText = (g, text, x, y, px, color, weight = 900, stroke = null, strokeW = 0) => {
    g.font = font(px, weight); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = strokeW; g.lineJoin = 'round'; g.strokeText(text, x, y); }
    g.fillStyle = color; g.fillText(text, x, y);
  };
  // 0 STOP octagon (transparent corners)
  cell(0, (g, s) => {
    const cx = s / 2, cy = s / 2, R = s * 0.49, r2 = s * 0.43;
    const oct = (rad) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
    oct(R); g.fillStyle = '#b3141f'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#6d0b12'; g.stroke();
    oct(r2); g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.stroke();
    centerText(g, 'STOP', cx, cy + 4, 84, '#ffffff');
  });
  // 1 ONE WAY
  cell(1, (g, s) => {
    g.fillStyle = '#111114'; g.fillRect(0, 38, s, s - 76);
    g.strokeStyle = '#e9e9ee'; g.lineWidth = 7; g.strokeRect(4, 42, s - 8, s - 84);
    // arrow pointing left
    g.fillStyle = '#f4f4f6'; g.beginPath(); g.moveTo(26, 128); g.lineTo(92, 88); g.lineTo(92, 112); g.lineTo(228, 112); g.lineTo(228, 144); g.lineTo(92, 144); g.lineTo(92, 168); g.closePath(); g.fill();
    centerText(g, 'ONE WAY', 128, 190, 34, '#f4f4f6');
  });
  // 2 SPEED LIMIT 25
  const drawSpeed = (idx, num) => cell(idx, (g, s) => {
    g.fillStyle = '#f5f4ef'; g.fillRect(14, 8, s - 28, s - 16);
    g.strokeStyle = '#16161a'; g.lineWidth = 12; g.strokeRect(22, 16, s - 44, s - 32);
    g.strokeStyle = '#16161a'; g.lineWidth = 5; g.strokeRect(34, 28, s - 68, s - 56);
    centerText(g, 'SPEED', 128, 68, 34, '#141418'); centerText(g, 'LIMIT', 128, 104, 34, '#141418');
    centerText(g, num, 128, 180, 108, '#141418');
  });
  drawSpeed(2, '25'); drawSpeed(3, '50');
  // 4 DO NOT ENTER
  cell(4, (g, s) => {
    g.fillStyle = '#f4f3ee'; g.fillRect(8, 8, s - 16, s - 16);
    g.beginPath(); g.arc(128, 124, 96, 0, Math.PI * 2); g.fillStyle = '#c11a24'; g.fill();
    g.lineWidth = 8; g.strokeStyle = '#7a0c14'; g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(46, 104, 164, 38);
    centerText(g, 'DO NOT', 128, 224, 22, '#16161a'); centerText(g, 'ENTER', 128, 246, 22, '#16161a');
  });
  // 5-9 street name blades (green)
  const blade = (idx, line1, line2) => cell(idx, (g, s) => {
    g.fillStyle = '#14532f'; g.fillRect(0, 54, s, s - 108);
    g.strokeStyle = '#f2f5f0'; g.lineWidth = 7; g.strokeRect(6, 60, s - 12, s - 120);
    centerText(g, line1, 128, 104, line2 ? 36 : 42, '#f6f8f4');
    if (line2) centerText(g, line2, 128, 152, 36, '#f6f8f4');
    // arrow hint
    centerText(g, '◀  VICE CITY  ▶', 128, 196, 16, 'rgba(240,246,240,0.8)', 700);
  });
  blade(5, 'E 24 St', ''); blade(6, 'Ocean Dr', ''); blade(7, 'E 12 St', '');
  blade(8, 'Collins Ave', ''); blade(9, 'Vice Beach', '');
  // 10 PUBLIC PHONE header
  cell(10, (g, s) => {
    g.fillStyle = '#1c5fb4'; g.fillRect(0, 60, s, s - 120);
    g.strokeStyle = '#d7ebff'; g.lineWidth = 6; g.strokeRect(5, 65, s - 10, s - 130);
    centerText(g, 'PUBLIC', 128, 110, 46, '#ffffff'); centerText(g, 'PHONE', 128, 164, 46, '#ffffff');
    centerText(g, '☎', 128, 66, 30, '#d7ebff');
  });
  // 11 ROAD CLOSED
  cell(11, (g, s) => {
    g.fillStyle = '#f6f2e8'; g.fillRect(10, 62, s - 20, s - 124);
    g.strokeStyle = '#e0661e'; g.lineWidth = 14; g.strokeRect(18, 70, s - 36, s - 140);
    centerText(g, 'ROAD', 128, 108, 52, '#1a1814'); centerText(g, 'CLOSED', 128, 162, 48, '#1a1814');
  });
  // 12 blue P parking
  cell(12, (g, s) => {
    g.fillStyle = '#1b56c4'; g.fillRect(16, 16, s - 32, s - 32);
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(24, 24, s - 48, s - 48);
    centerText(g, 'P', 128, 124, 160, '#ffffff');
    centerText(g, 'VICE PARK', 128, 212, 20, '#d9e8ff', 800);
  });
  // 13 newspaper front page
  cell(13, (g, s) => {
    g.fillStyle = '#ece8de'; g.fillRect(10, 14, s - 20, s - 28);
    g.fillStyle = '#2a2a2e'; g.fillRect(10, 14, s - 20, 28); centerText(g, 'VICE NEWS', 128, 29, 18, '#f4f1e8', 800);
    g.fillStyle = '#7a7a80'; for (let r = 0; r < 8; r++) { g.fillRect(22, 58 + r * 15, 92, 7); g.fillRect(124, 58 + r * 15, 110, 7); }
    g.fillStyle = '#b5b2a8'; g.fillRect(22, 186, 212, 36); centerText(g, 'SUNSET EDITION', 128, 204, 16, '#2b2b30', 800);
  });
  // 14/15/16 vertical banners
  const banner = (idx, text, c1, c2, c3) => cell(idx, (g, s) => {
    const grd = g.createLinearGradient(0, 0, 0, s); grd.addColorStop(0, c1); grd.addColorStop(0.55, c2); grd.addColorStop(1, c3);
    g.fillStyle = grd; g.fillRect(24, 0, s - 48, s);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 5; g.strokeRect(28, 4, s - 56, s - 8);
    g.save(); g.translate(128, 128); g.rotate(-Math.PI / 2);
    centerText(g, text, 0, 0, 64, '#ffffff', 900, 'rgba(20,8,40,0.55)', 6);
    g.restore();
  });
  banner(14, 'VICE', '#ff2f8f', '#9b4dff', '#2a0f5e');
  banner(15, 'SUNSET', '#ff8a4c', '#ff3e8f', '#4a1a8a');
  banner(16, 'VANTA', '#1a1c22', '#43464f', '#0c0d11');
  // 17 PUBLIC PHONE vertical
  cell(17, (g, s) => {
    g.fillStyle = '#1c5fb4'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#d7ebff'; g.lineWidth = 6; g.strokeRect(10, 10, s - 20, s - 20);
    centerText(g, 'PUBLIC', 128, 96, 44, '#ffffff'); centerText(g, 'PHONE', 128, 150, 44, '#ffffff');
    centerText(g, '25¢', 128, 200, 28, '#ffe066');
  });
  // 18 ONE WAY arrow right (for variety) / PED XING? -> TAXI
  cell(18, (g, s) => {
    g.fillStyle = '#f4c430'; g.fillRect(12, 76, s - 24, s - 152);
    g.strokeStyle = '#1a1811'; g.lineWidth = 8; g.strokeRect(20, 84, s - 40, s - 168);
    centerText(g, 'TAXI', 128, 124, 64, '#16140e'); centerText(g, 'STAND', 128, 164, 26, '#16140e');
  });
  // 19 SPEED LIMIT 25? -> "KEEP VICE CLEAN"? use "VICE CITY LIMIT" no -> "ONE WAY" right arrow
  cell(19, (g, s) => {
    g.fillStyle = '#111114'; g.fillRect(0, 54, s, s - 108);
    g.strokeStyle = '#e9e9ee'; g.lineWidth = 7; g.strokeRect(4, 60, s - 8, s - 120);
    g.fillStyle = '#f4f4f6'; g.beginPath(); g.moveTo(230, 128); g.lineTo(164, 88); g.lineTo(164, 112); g.lineTo(28, 112); g.lineTo(28, 144); g.lineTo(164, 144); g.lineTo(164, 168); g.closePath(); g.fill();
    centerText(g, 'ONE WAY', 128, 190, 34, '#f4f4f6');
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, cols, rows };
}

// ------------------------------------------------------------------ geometry merge helper
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12, 1, false),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6, 1, false),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8, 1, false),
  cylHi: new THREE.CylinderGeometry(1, 1, 1, 18, 1, false),
  cone: new THREE.ConeGeometry(1, 1, 12, 1, false),
  cone6: new THREE.ConeGeometry(1, 1, 6, 1, false),
  sph: new THREE.SphereGeometry(1, 12, 9),
  torus: new THREE.TorusGeometry(1, 0.16, 6, 14),
};
class Merger {
  constructor() { this.buckets = {}; }
  b(key) { return this.buckets[key] || (this.buckets[key] = { pos: [], nor: [], uv: [], col: [] }); }
  addMatrix(key, geo, color, matrix) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    const bk = this.b(key);
    const c = new THREE.Color(color);
    const withColor = !key.startsWith('sig');
    for (let i = 0; i < pa.count; i++) {
      bk.pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      bk.nor.push(na.getX(i), na.getY(i), na.getZ(i));
      bk.uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
      if (withColor) bk.col.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  buildGeometries() {
    const out = {};
    for (const [key, bk] of Object.entries(this.buckets)) {
      if (!bk.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(bk.nor, 3));
      if (key === 'signs') geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
      if (!key.startsWith('sig')) geo.setAttribute('color', new THREE.Float32BufferAttribute(bk.col, 3));
      geo.computeBoundingSphere();
      out[key] = geo;
    }
    return out;
  }
}

class Writer {
  constructor(merger, x, y, z, yaw, atlas) {
    this.M = merger; this.atlas = atlas;
    this.base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  _localMatrix(px, py, pz, rx, ry, rz, sx, sy, sz) {
    this._e.set(rx, ry, rz, 'YXZ'); this._q.setFromEuler(this._e);
    this._v.set(px, py, pz); this._s.set(sx, sy, sz);
    const m = new THREE.Matrix4().compose(this._v, this._q, this._s);
    return new THREE.Matrix4().multiplyMatrices(this.base, m);
  }
  add(key, geo, color, px = 0, py = 0, pz = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    this.M.addMatrix(key, geo, color, this._localMatrix(px, py, pz, rx, ry, rz, sx, sy, sz));
  }
  box(color, px, py, pz, sx, sy, sz, rx = 0, ry = 0, rz = 0, key = 'std') { this.add(key, G.box, color, px, py, pz, sx, sy, sz, rx, ry, rz); }
  cyl(color, px, py, pz, r, h, rx = 0, ry = 0, rz = 0, key = 'std', geo = G.cyl, rTop = null) {
    if (rTop !== null) {
      // tapered cylinder: bottom radius r, top radius rTop (geometry scaled x,z by r, y by h)
      const g2 = new THREE.CylinderGeometry(Math.max(0.001, rTop / r), 1, 1, 14, 1, false);
      this.add(key, g2, color, px, py, pz, r, h, r, rx, ry, rz);
      g2.dispose();
    } else this.add(key, geo, color, px, py, pz, r, h, r, rx, ry, rz);
  }
  sph(color, px, py, pz, sx, sy, sz, key = 'std', geo = G.sph) { this.add(key, geo, color, px, py, pz, sx, sy, sz); }
  cone(color, px, py, pz, r, h, key = 'std', geo = G.cone, rx = 0, ry = 0, rz = 0) { this.add(key, geo, color, px, py, pz, r, h, r, rx, ry, rz); }
  // textured quad using sign atlas cell
  quad(cellIdx, px, py, pz, w, h, rx = 0, ry = 0, rz = 0) {
    const { cols, rows } = this.atlas;
    const col = cellIdx % cols, row = Math.floor(cellIdx / cols);
    const u0 = col / cols + 0.002, u1 = (col + 1) / cols - 0.002;
    const v0 = 1 - row / rows - 0.002, v1 = 1 - (row + 1) / rows + 0.002;
    const local = [[-w / 2, -h / 2, 0, u0, v0], [w / 2, -h / 2, 0, u1, v0], [w / 2, h / 2, 0, u1, v1], [-w / 2, h / 2, 0, u0, v1]];
    const m = this._localMatrix(px, py, pz, rx, ry, rz, 1, 1, 1);
    const bk = this.M.b('signs');
    const pts = local.map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(m));
    // normal (informational)
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      bk.pos.push(pts[i].x, pts[i].y, pts[i].z);
      bk.nor.push(n.x, n.y, n.z);
      bk.uv.push(local[i][3], local[i][4]);
    }
  }
}

// ------------------------------------------------------------------ individual prop painters (local origin at ground, +X arm/length, +Z front)
const C = {
  pole: 0x3a3d44, poleLight: 0x8f959f, iron: 0x24262b, concrete: 0x9a9aa0, concreteDark: 0x6c6d72,
  white: 0xe9e7e1, red: 0xc8262c, fireRed: 0xb52126, fireYellow: 0xc9a227, yellow: 0xe0b024, orange: 0xe8631c,
  blue: 0x22509a, blueMail: 0x244f9e, blueMailTop: 0x163b7d, green: 0x2f6c4c, greenBin: 0x2e6b46, greenDark: 0x234c36,
  yellowDump: 0xc4a12b, steel: 0x8b919b, black: 0x18191c, rubber: 0x141416, wood: 0x8a5c37, woodDark: 0x6e4529,
  glass: 0x6f93b5, glowWarm: 0xffd48a, glowWhite: 0xfff1d6, redGlow: 0xff2a36, yellowGlow: 0xffc93c, greenGlow: 0x2dff7a,
  newsBlue: 0x2957a8, newsRed: 0xb12a2f, newsYellow: 0xdfb228, olive: 0x55584b,
};
const A = {
  STOP: 0, ONEWAY: 1, SPEED25: 2, SPEED50: 3, DNE: 4, ST_24: 5, ST_OCEAN: 6, ST_12: 7, ST_COLLINS: 8, ST_BEACH: 9,
  PUBPHONE: 10, ROADCLOSED: 11, PARK: 12, NEWS: 13, BANNER_VICE: 14, BANNER_SUNSET: 15, BANNER_VANTA: 16, PUBPHONE_V: 17, TAXI: 18, ONEWAY_R: 19,
};
const STREET_CELL = { 'E 24 St': A.ST_24, 'Ocean Dr': A.ST_OCEAN, 'E 12 St': A.ST_12, 'Collins Ave': A.ST_COLLINS, 'Vice Beach': A.ST_BEACH, 'E 6 St': A.ST_24, 'Sunset Blvd': A.ST_OCEAN, 'Washington Ave': A.ST_COLLINS, 'Espanola Way': A.ST_12, 'Lincoln Rd': A.ST_COLLINS, 'Calder Way': A.ST_OCEAN, 'Dade Blvd': A.ST_BEACH };

function drawTrafficLight(w, p) {
  const armLen = p.variant === 'b' ? 5.2 : 4.6;
  // base & mast
  w.cyl(C.concreteDark, 0, 0.06, 0, 0.26, 0.14, 0, 0, 0, 'std', G.cylHi);
  w.cyl(C.pole, 0, 0.45, 0, 0.14, 0.75, 0, 0, 0, 'metal', G.cylHi, 0.12);
  w.cyl(C.pole, 0, 2.55, 0, 0.105, 3.4, 0, 0, 0, 'metal', G.cylHi, 0.085);
  w.sph(C.poleLight, 0, 4.36, 0, 0.125, 0.10, 0.125, 'metal');
  // cantilever arm (local +X toward intersection) with slight up-sweep via 2 segments + brace
  w.box(C.pole, armLen / 2, 4.82, 0, armLen, 0.12, 0.12, 0, 0, 0, 'metal');
  w.box(C.pole, 0.75, 4.58, 0, 1.6, 0.075, 0.075, 0, 0, -0.62, 'metal');
  w.box(C.poleLight, armLen - 0.15, 4.92, 0, 0.25, 0.16, 0.14, 0, 0, 0, 'metal');
  // hanging signal head at the arm end
  const hx = armLen - 0.55, hy = 4.1, hz = 0.0;
  w.box(C.black, hx, 4.74, 0, 0.08, 0.30, 0.08, 0, 0, 0, 'metal');
  w.box(0x23262a, hx, hy, hz, 0.44, 1.02, 0.24);
  w.box(0x2d3036, hx, hy, hz + 0.02, 0.50, 1.10, 0.05);
  // visors
  for (const k of [-1, 0, 1]) {
    const ly = hy + k * 0.31;
    w.box(C.black, hx, ly + 0.065, hz + 0.16, 0.30, 0.05, 0.14, -0.15, 0, 0, 'std');
    // dark lens base
    w.cyl(0x15171a, hx, ly, hz + 0.135, 0.095, 0.05, Math.PI / 2, 0, 0, 'std', G.cylHi);
  }
  // lit lens overlays: red top, yellow mid, green bottom (cycled by updateProps)
  w.cyl(C.redGlow, hx, hy + 0.31, hz + 0.165, 0.085, 0.028, Math.PI / 2, 0, 0, 'sigRed', G.cylHi);
  w.cyl(C.yellowGlow, hx, hy, hz + 0.165, 0.085, 0.028, Math.PI / 2, 0, 0, 'sigYellow', G.cylHi);
  w.cyl(C.greenGlow, hx, hy - 0.31, hz + 0.165, 0.085, 0.028, Math.PI / 2, 0, 0, 'sigGreen', G.cylHi);
  // pole-side repeater signal + pedestrian box
  w.box(0x23262a, 0.20, 2.72, 0.05, 0.30, 0.70, 0.22);
  for (const k of [-1, 0, 1]) w.cyl(0x15171a, 0.20, 2.72 + k * 0.21, 0.17, 0.062, 0.04, Math.PI / 2, 0, 0, 'std', G.cylHi);
  w.cyl(C.redGlow, 0.20, 2.93, 0.195, 0.055, 0.022, Math.PI / 2, 0, 0, 'sigRed', G.cylHi);
  w.cyl(C.yellowGlow, 0.20, 2.72, 0.195, 0.055, 0.022, Math.PI / 2, 0, 0, 'sigYellow', G.cylHi);
  w.cyl(C.greenGlow, 0.20, 2.51, 0.195, 0.055, 0.022, Math.PI / 2, 0, 0, 'sigGreen', G.cylHi);
  w.box(0x1c1e22, 0.12, 1.55, 0.10, 0.28, 0.34, 0.16);
  w.box(C.orange, 0.12, 1.55, 0.185, 0.18, 0.18, 0.02, 0, 0, 0, 'flat');
  w.box(C.poleLight, 0.0, 1.10, 0.09, 0.26, 0.04, 0.05, 0, 0, 0, 'metal');
}

function drawClassicLamp(w, p) {
  // cast iron base + fluted post
  w.cyl(C.iron, 0, 0.16, 0, 0.34, 0.32, 0, 0, 0, 'std', G.cyl8);
  w.cyl(C.iron, 0, 0.36, 0, 0.25, 0.16, 0, 0, 0, 'std', G.cyl8);
  w.cyl(C.iron, 0, 0.55, 0, 0.15, 0.26, 0, 0, 0, 'metal', G.cylHi, 0.11);
  w.cyl(C.iron, 0, 2.55, 0, 0.075, 3.7, 0, 0, 0, 'metal', G.cylHi, 0.062);
  w.cyl(C.iron, 0, 1.2, 0, 0.11, 0.10, 0, 0, 0, 'metal', G.cylHi);
  w.cyl(C.iron, 0, 4.35, 0, 0.12, 0.10, 0, 0, 0, 'metal', G.cylHi);
  // curved arm toward local +X with shepherd's crook
  w.box(C.iron, 0.25, 4.62, 0, 0.55, 0.06, 0.06, 0, 0, 0.62, 'metal');
  w.box(C.iron, 0.68, 4.86, 0, 0.42, 0.055, 0.055, 0, 0, -0.20, 'metal');
  w.box(C.iron, 1.0, 4.76, 0, 0.26, 0.05, 0.05, 0, 0, -0.55, 'metal');
  // hanging lantern
  const lx = 1.08, ly = 4.44;
  w.box(C.iron, lx, ly + 0.32, 0, 0.05, 0.18, 0.05, 0, 0, 0, 'metal');
  w.cone(C.iron, lx, ly + 0.20, 0, 0.20, 0.16, 'metal', G.cone6);
  w.cyl(C.glowWarm, lx, ly + 0.02, 0, 0.155, 0.24, 0, 0, 0, 'flat', G.cyl6, 0.13);
  w.cyl(C.iron, lx, ly - 0.12, 0, 0.17, 0.04, 0, 0, 0, 'metal', G.cyl6);
  w.sph(C.glowWarm, lx, ly + 0.02, 0, 0.26, 0.26, 0.26, 'glow', G.sph);
  w.cone(C.iron, lx, ly - 0.20, 0, 0.055, 0.14, 'metal', G.cone6);
  if (p.variant === 'banner') {
    // double-sided vertical banner on the pole (faces ±local X so it reads from the sidewalk)
    for (const sx of [1, -1]) {
      w.quad(sx === 1 ? A.BANNER_VICE : A.BANNER_SUNSET, 0.105 * sx, 3.25, 0, 0.46, 1.65, 0, sx * Math.PI / 2, 0);
      w.add('metal', G.cyl, C.iron, 0.005, 4.12, 0, 0.035, 0.78, 0.035, Math.PI / 2, 0, 0);
      w.add('metal', G.cyl, C.iron, 0.005, 2.42, 0, 0.035, 0.78, 0.035, Math.PI / 2, 0, 0);
    }
  } else {
    // hanging flower planter
    w.cyl(C.iron, 0.16, 3.15, 0, 0.22, 0.20, 0, 0, 0, 'std', G.cylHi, 0.26);
    w.sph(0x3f7d45, 0.16, 3.32, 0.0, 0.24, 0.13, 0.22);
    w.sph(0x4f9a52, 0.05, 3.36, 0.12, 0.13, 0.10, 0.13);
    w.sph(0x3a7040, 0.28, 3.36, -0.10, 0.13, 0.10, 0.13);
    w.sph(0xff5f9e, 0.10, 3.42, 0.14, 0.055, 0.055, 0.055);
    w.sph(0xffd35c, 0.25, 3.41, 0.06, 0.05, 0.05, 0.05);
    w.sph(0xffffff, 0.20, 3.43, -0.08, 0.045, 0.045, 0.045);
  }
}

function drawModernLamp(w, p) {
  w.cyl(C.concreteDark, 0, 0.06, 0, 0.22, 0.12, 0, 0, 0, 'std', G.cylHi);
  w.cyl(C.poleLight, 0, 2.4, 0, 0.10, 4.6, 0, 0, 0, 'metal', G.cylHi, 0.07);
  w.box(C.poleLight, 0.45, 4.78, 0, 0.95, 0.07, 0.07, 0, 0, 0.22, 'metal');
  w.box(C.poleLight, 1.15, 4.96, 0, 0.75, 0.075, 0.11, 0, 0, 0.08, 'metal');
  w.box(C.glowWarm, 1.12, 4.90, 0, 0.62, 0.04, 0.13, 0, 0, 0.08, 'flat');
  w.sph(C.glowWarm, 1.12, 4.88, 0, 0.42, 0.13, 0.22, 'glow');
  if (p.variant === 'planter') {
    w.cyl(0x8a5a45, 0.32, 1.35, 0, 0.24, 0.30, 0, 0, 0, 'std', G.cylHi, 0.28);
    w.sph(0x357a43, 0.32, 1.58, 0, 0.27, 0.16, 0.25);
    w.sph(0x4f9a52, 0.22, 1.66, 0.10, 0.15, 0.12, 0.14);
    w.sph(0x2f6c3d, 0.44, 1.64, -0.06, 0.14, 0.11, 0.14);
    w.sph(0xff7ac8, 0.26, 1.74, 0.08, 0.05, 0.05, 0.05);
    w.sph(0xffe066, 0.42, 1.72, 0.04, 0.05, 0.05, 0.05);
    w.box(C.iron, 0.22, 1.50, 0, 0.30, 0.035, 0.03, 0, 0, 0.0, 'metal');
  }
}

function drawHydrant(w, p) {
  const col = p.variant === 'yellow' ? C.fireYellow : C.fireRed;
  w.cyl(C.concreteDark, 0, 0.05, 0, 0.22, 0.10, 0, 0, 0, 'std', G.cyl8);
  w.cyl(col, 0, 0.09, 0, 0.19, 0.10, 0, 0, 0, 'std', G.cylHi);
  w.cyl(col, 0, 0.38, 0, 0.135, 0.50, 0, 0, 0, 'std', G.cylHi, 0.12);
  w.cyl(col, 0, 0.63, 0, 0.16, 0.06, 0, 0, 0, 'std', G.cylHi);
  w.sph(col, 0, 0.68, 0, 0.145, 0.13, 0.145);
  w.cyl(col, 0, 0.80, 0, 0.055, 0.12, 0, 0, 0, 'std', G.cyl6);
  w.cone(col, 0, 0.90, 0, 0.08, 0.10, 'std', G.cyl8);
  // nozzles: left / right + big front pumper cap
  w.cyl(col, 0.135, 0.45, 0, 0.075, 0.17, 0, 0, Math.PI / 2, 'std', G.cylHi);
  w.cyl(C.steel, 0.225, 0.45, 0, 0.085, 0.035, 0, 0, Math.PI / 2, 'metal', G.cylHi);
  w.cyl(col, -0.135, 0.45, 0, 0.075, 0.17, 0, 0, Math.PI / 2, 'std', G.cylHi);
  w.cyl(C.steel, -0.225, 0.45, 0, 0.085, 0.035, 0, 0, Math.PI / 2, 'metal', G.cylHi);
  w.cyl(col, 0, 0.42, 0.13, 0.09, 0.15, Math.PI / 2, 0, 0, 'std', G.cylHi);
  w.cyl(C.steel, 0, 0.42, 0.21, 0.10, 0.04, Math.PI / 2, 0, 0, 'metal', G.cylHi);
  w.cyl(C.steel, 0.0, 0.18, 0.0, 0.10, 0.025, 0, 0, 0, 'metal', G.cylHi); // chain ring
  w.cyl(C.olive, 0.10, 0.33, 0.075, 0.012, 0.26, 0.35, 0, -0.55, 'metal', G.cyl6);
}

function drawPoleSign(w, p) {
  // galvanized post
  w.cyl(C.steel, 0, 1.08, 0, 0.036, 2.16, 0, 0, 0, 'metal', G.cyl6);
  w.cyl(C.concreteDark, 0, 0.04, 0, 0.09, 0.08, 0, 0, 0, 'std', G.cyl6);
  if (p.type === 'sign_stop') {
    w.add('signs', G.cyl8, C.red, 0, 2.28, 0.03, 0.40, 0.03, 0.40, Math.PI / 2, Math.PI / 8, 0); // octagon plate back/edge
    w.quad(A.STOP, 0, 2.28, 0.052, 0.80, 0.80);
    w.add('metal', G.box, C.steel, 0, 2.28, 0.014, 0.74, 0.74, 0.02, 0, 0, Math.PI / 4);
  } else if (p.type === 'sign_oneway') {
    w.box(C.black, 0, 2.18, 0.0, 0.92, 0.34, 0.025, 0, 0, 0, 'std');
    w.quad(p.variant === 'right' ? A.ONEWAY_R : A.ONEWAY, 0, 2.18, 0.019, 0.92, 0.92 * 0.62);
  } else if (p.type === 'sign_speed') {
    w.box(C.white, 0, 2.16, 0.0, 0.56, 0.72, 0.025);
    w.quad(p.variant === '50' ? A.SPEED50 : A.SPEED25, 0, 2.16, 0.015, 0.56, 0.72);
  } else if (p.type === 'sign_dne') {
    w.box(C.white, 0, 2.12, 0.0, 0.64, 0.64, 0.025);
    w.quad(A.DNE, 0, 2.12, 0.015, 0.64, 0.64);
  }
  w.sph(C.steel, 0, 2.18, 0, 0.018, 0.018, 0.012, 'metal');
  w.sph(C.steel, 0, 2.05, 0, 0.018, 0.018, 0.012, 'metal');
}

function drawStreetSign(w, p) {
  w.cyl(C.steel, 0, 1.55, 0, 0.038, 3.10, 0, 0, 0, 'metal', G.cyl6);
  w.cyl(C.concreteDark, 0, 0.05, 0, 0.10, 0.10, 0, 0, 0, 'std', G.cyl6);
  const topCell = STREET_CELL[p.top] ?? A.ST_24, botCell = STREET_CELL[p.bottom] ?? A.ST_OCEAN;
  // blade 1: faces ±X (plane in YZ)
  w.box(0x0f4024, 0.0, 3.18, 0.0, 0.03, 0.26, 1.16);
  w.quad(topCell, 0.018, 3.18, 0, 1.16, 1.16 * 0.62, 0, Math.PI / 2, 0);
  w.quad(topCell, -0.018, 3.18, 0, 1.16, 1.16 * 0.62, 0, -Math.PI / 2, 0);
  // blade 2: faces ±Z (plane in XY) slightly lower
  w.box(0x0f4024, 0.0, 2.92, 0.0, 1.16, 0.26, 0.03);
  w.quad(botCell, 0, 2.92, 0.018, 1.16, 1.16 * 0.62);
  w.quad(botCell, 0, 2.92, -0.018, 1.16, 1.16 * 0.62, 0, Math.PI, 0);
  w.cyl(C.steel, 0, 3.34, 0, 0.05, 0.07, 0, 0, 0, 'metal', G.cyl6);
}

function drawMailbox(w, p) {
  const col = p.variant === 'blue' ? C.blueMail : 0x7d2a2f;
  for (const sx of [1, -1]) for (const sz of [1, -1]) w.box(C.black, sx * 0.20, 0.17, sz * 0.18, 0.055, 0.34, 0.055, 0, 0, 0, 'metal');
  w.box(col, 0, 0.72, 0, 0.54, 0.78, 0.46);
  w.add('std', G.cyl, col, 0, 1.11, 0, 0.50, 0.54, 0.46, 0, 0, Math.PI / 2); // arched top (axis along X)
  // arched front & back face plates
  for (const sz of [1, -1]) w.add('std', G.cyl, col, 0, 1.11, sz * 0.228, 0.50, 0.045, 0.46, 0, 0, Math.PI / 2);
  w.box(C.black, 0, 1.24, 0.238, 0.34, 0.065, 0.025); // mail slot
  w.box(C.poleLight, 0, 1.24, 0.252, 0.36, 0.02, 0.01, 0, 0, 0, 'metal');
  w.box(0xe7e4da, 0, 0.86, 0.236, 0.30, 0.20, 0.012); // label
  w.box(col, 0, 0.92, 0.246, 0.26, 0.045, 0.012);
  w.box(C.steel, 0, 1.31, 0.25, 0.05, 0.07, 0.02, 0, 0, 0, 'metal'); // latch
  w.box(col, 0, 0.50, 0, 0.57, 0.06, 0.49); // bottom rim
  w.box(0x9fb7e6, 0.12, 1.16, 0.243, 0.10, 0.10, 0.01); // decal
  w.box(col, -0.06, 1.16, 0.248, 0.08, 0.06, 0.01);
  w.box(C.white, 0.20, 0.75, 0.238, 0.04, 0.24, 0.01); // stripes
}

function drawPhoneBooth(w, p) {
  w.box(C.concreteDark, 0, 0.06, 0, 0.92, 0.12, 0.86);
  // frame posts
  for (const sx of [1, -1]) for (const sz of [1, -1]) w.box(C.steel, sx * 0.41, 1.18, sz * 0.38, 0.085, 2.26, 0.085, 0, 0, 0, 'metal');
  // glass side panels + back
  w.box(C.glass, 0, 1.16, -0.38, 0.76, 1.85, 0.055, 0, 0, 0, 'std');
  for (const sx of [1, -1]) w.box(C.glass, sx * 0.41, 1.16, 0.0, 0.055, 1.85, 0.72, 0, 0, 0, 'std');
  w.box(C.steel, 0, 2.02, 0.39, 0.86, 0.08, 0.08, 0, 0, 0, 'metal');
  // roof: canopy with sloped top + header sign
  w.box(0x6e7682, 0, 2.30, 0, 0.96, 0.12, 0.90, 0, 0, 0, 'metal');
  w.box(C.steel, 0, 2.40, 0.0, 0.88, 0.10, 0.78, 0, 0, 0, 'metal');
  w.box(0x1c5fb4, 0, 2.58, 0.08, 0.90, 0.32, 0.52);
  w.quad(A.PUBPHONE, 0, 2.58, 0.345, 0.86, 0.34);
  w.quad(A.PUBPHONE, 0, 2.58, -0.185, 0.86, 0.34, 0, Math.PI, 0);
  w.quad(A.PUBPHONE_V, 0.47, 2.58, 0.08, 0.30, 0.30, 0, Math.PI / 2, 0);
  w.quad(A.PUBPHONE_V, -0.47, 2.58, 0.08, 0.30, 0.30, 0, -Math.PI / 2, 0);
  // phone unit inside on the back wall
  w.box(0x2b2e34, 0, 1.36, -0.30, 0.52, 0.78, 0.18);
  w.box(0x101114, 0, 1.48, -0.20, 0.36, 0.34, 0.03);
  w.box(C.steel, 0.05, 1.46, -0.175, 0.18, 0.22, 0.025, 0, 0, 0, 'metal');
  w.box(0x1a1c20, -0.20, 1.42, -0.18, 0.10, 0.34, 0.06, 0, 0, 0.12, 'metal'); // handset
  w.box(C.steel, 0, 1.06, -0.21, 0.30, 0.10, 0.025, 0, 0, 0, 'metal'); // coin return
  w.box(0xb9c0cc, 0, 1.12, 0.10, 0.56, 0.035, 0.50); // shelf
  // yellow phone directory
  w.box(0xe0b024, 0.0, 0.72, -0.24, 0.36, 0.44, 0.12);
  w.box(0xc49a1c, 0.0, 0.72, -0.17, 0.30, 0.36, 0.02);
}

function drawNewsBox(w, p) {
  const col = p.variant === 'red' ? C.newsRed : p.variant === 'yellow' ? C.newsYellow : C.newsBlue;
  const dark = p.variant === 'red' ? 0x7c1c20 : p.variant === 'yellow' ? 0x9c7a16 : 0x1a3a76;
  for (const sx of [1, -1]) for (const sz of [1, -1]) w.box(C.black, sx * 0.20, 0.13, sz * 0.19, 0.05, 0.26, 0.05, 0, 0, 0, 'metal');
  w.box(col, 0, 0.68, 0, 0.50, 0.86, 0.44);
  w.box(dark, 0, 1.13, 0.0, 0.54, 0.06, 0.48);
  w.box(dark, 0, 1.19, -0.04, 0.44, 0.07, 0.34);
  // slanted top/display
  w.box(col, 0, 1.20, 0.06, 0.50, 0.04, 0.30, -0.35, 0, 0);
  w.box(0x16181c, 0, 0.82, 0.222, 0.38, 0.44, 0.018);
  w.quad(A.NEWS, 0, 0.83, 0.236, 0.35, 0.40);
  // coin mechanism & handle
  w.box(C.steel, 0.14, 0.56, 0.228, 0.10, 0.14, 0.03, 0, 0, 0, 'metal');
  w.box(0x22252a, 0.14, 0.58, 0.25, 0.035, 0.06, 0.02);
  w.box(C.steel, -0.09, 0.42, 0.225, 0.05, 0.10, 0.04, 0, 0, 0, 'metal');
  w.box(0xe8e5dc, 0, 0.38, 0.224, 0.28, 0.10, 0.012);
  w.box(col, 0, 0.38, 0.232, 0.22, 0.04, 0.012);
  w.box(C.black, 0, 0.28, 0.15, 0.36, 0.10, 0.06); // pickup slot
}

function drawCityBench(w, p) {
  // cast iron frame legs & arm rests
  for (const sx of [1, -1]) {
    w.box(C.iron, sx * 0.70, 0.20, 0.0, 0.075, 0.40, 0.62, 0, 0, 0, 'metal');
    w.box(C.iron, sx * 0.70, 0.40, 0.24, 0.07, 0.62, 0.065, 0.05, 0, 0, 'metal');
    w.box(C.iron, sx * 0.70, 0.72, -0.24, 0.07, 0.66, 0.065, -0.16, 0, 0, 'metal');
    w.box(C.iron, sx * 0.70, 0.64, 0.27, 0.07, 0.055, 0.58, 0, 0, 0, 'metal'); // armrest
    w.box(C.iron, sx * 0.70, 0.98, -0.21, 0.075, 0.07, 0.10, 0, 0, 0, 'metal'); // top finial
  }
  w.box(C.iron, 0, 0.30, 0, 1.42, 0.055, 0.055, 0, 0, 0, 'metal');
  w.box(C.iron, 0, 0.92, -0.25, 1.42, 0.055, 0.055, 0, 0, 0, 'metal');
  // wood slats: seat
  for (let k = 0; k < 4; k++) w.box(k % 2 ? C.wood : C.woodDark, 0, 0.46, -0.18 + k * 0.12, 1.52, 0.045, 0.095, 0, 0, 0);
  // wood slats: back
  for (let k = 0; k < 4; k++) w.box(k % 2 ? C.wood : C.woodDark, 0, 0.66 + k * 0.125, -0.30 + k * 0.022, 1.52, 0.085, 0.045, -0.16, 0, 0);
}

function drawBikeRack(w, p) {
  // steel rails + 4 hoops
  for (const sx of [1, -1]) for (const sz of [1, -1]) w.box(C.steel, sx * 0.78, 0.06, sz * 0.24, 0.06, 0.12, 0.12, 0, 0, 0, 'metal');
  for (let k = 0; k < 4; k++) {
    const x = -0.60 + k * 0.40;
    for (const sz of [1, -1]) w.cyl(C.steel, x, 0.42, sz * 0.20, 0.028, 0.74, 0, 0, 0, 'metal', G.cyl6);
    w.add('metal', G.cyl, C.steel, x, 0.80, 0, 0.028, 0.44, 0.028, Math.PI / 2, 0, 0);
    w.sph(C.steel, x, 0.80, 0.20, 0.03, 0.03, 0.03, 'metal');
    w.sph(C.steel, x, 0.80, -0.20, 0.03, 0.03, 0.03, 'metal');
  }
  w.add('metal', G.cyl, C.steel, 0, 0.11, 0.22, 0.03, 1.62, 0.03, 0, 0, Math.PI / 2);
  w.add('metal', G.cyl, C.steel, 0, 0.11, -0.22, 0.03, 1.62, 0.03, 0, 0, Math.PI / 2);
}

function drawTrashWheel(w, p) {
  const col = p.variant === 'green' ? C.greenBin : C.blue;
  const dark = p.variant === 'green' ? C.greenDark : 0x173a72;
  // tapered body (4-sided cylinder rotated 45°)
  w.add('std', G.box, col, 0, 0.50, 0, 0.52, 0.84, 0.50, 0, 0, 0);
  w.add('std', G.box, col, 0, 0.86, 0, 0.58, 0.12, 0.56, 0, 0, 0);
  w.box(dark, 0, 0.94, -0.02, 0.62, 0.07, 0.60);
  w.box(col, 0, 1.00, -0.04, 0.56, 0.06, 0.50, 0.12, 0, 0);
  w.cyl(C.black, 0, 1.01, 0.28, 0.028, 0.56, 0, 0, Math.PI / 2, 'std', G.cyl6); // handle
  // ribs / recycle mark
  w.box(dark, 0, 0.56, 0.256, 0.26, 0.32, 0.012);
  w.cyl(0x9fb4d8, 0, 0.56, 0.266, 0.12, 0.014, Math.PI / 2, 0, 0, 'std', G.cylHi);
  w.cyl(col, 0, 0.56, 0.275, 0.075, 0.012, Math.PI / 2, 0, 0, 'std', G.cylHi);
  for (const sz of [1, -1]) w.box(dark, 0, 0.30, sz * 0.25, 0.46, 0.05, 0.02);
  // wheels
  for (const sx of [1, -1]) w.cyl(C.rubber, sx * 0.27, 0.11, -0.22, 0.11, 0.06, 0, 0, Math.PI / 2, 'std', G.cylHi);
  w.cyl(C.black, 0, 0.10, 0.22, 0.10, 0.07, 0, 0, Math.PI / 2, 'std', G.cylHi);
  w.box(C.steel, 0, 0.06, 0.0, 0.44, 0.05, 0.06, 0, 0, 0, 'metal');
}

function drawTrashRound(w, p) {
  w.cyl(0x2a2d32, 0, 0.42, 0, 0.25, 0.78, 0, 0, 0, 'metal', G.cylHi, 0.21);
  w.add('metal', G.cyl, 0x3a3e45, 0, 0.84, 0, 0.28, 0.08, 0.28, 0, 0, 0, G.cylHi);
  w.add('metal', G.torus, 0x4a4e55, 0, 0.86, 0, 0.27, 0.27, 0.27, Math.PI / 2, 0, 0);
  w.add('metal', G.torus, 0x4a4e55, 0, 0.12, 0, 0.23, 0.23, 0.23, Math.PI / 2, 0, 0);
  for (let k = 0; k < 10; k++) { const a = k * Math.PI * 2 / 10; w.cyl(0x3b3f46, Math.sin(a) * 0.245, 0.46, Math.cos(a) * 0.245, 0.022, 0.66, 0, 0, 0, 'metal', G.cyl6); }
  w.cyl(0x111214, 0, 0.85, 0, 0.22, 0.04, 0, 0, 0, 'std', G.cylHi);
  w.box(0x4a4e55, 0, 0.88, 0.27, 0.16, 0.05, 0.05, 0, 0, 0, 'metal');
}

function drawDumpster(w, p) {
  const col = p.variant === 'yellow' ? C.yellowDump : C.green;
  const dark = p.variant === 'yellow' ? 0x8c6f1d : C.greenDark;
  w.box(col, 0, 0.62, 0, 1.92, 0.96, 1.12);
  w.box(dark, 0, 0.14, 0, 1.98, 0.10, 1.18);
  // sloped lids (left & right halves)
  w.box(dark, -0.48, 1.16, 0.02, 0.94, 0.09, 1.20, 0.05, 0, 0.20);
  w.box(dark, 0.48, 1.16, 0.02, 0.94, 0.09, 1.20, -0.05, 0, -0.20);
  w.box(col, 0, 1.20, -0.42, 1.98, 0.06, 0.30);
  // front ribs + stickers
  for (let k = 0; k < 5; k++) w.box(dark, -0.72 + k * 0.36, 0.58, 0.575, 0.07, 0.80, 0.035);
  w.box(C.yellow, 0.62, 0.82, 0.592, 0.28, 0.20, 0.012);
  w.box(C.black, 0.62, 0.82, 0.60, 0.20, 0.12, 0.01);
  w.box(C.steel, -0.72, 0.55, 0.598, 0.07, 0.22, 0.03, 0, 0, 0, 'metal');
  w.box(C.steel, 0.72, 0.55, 0.598, 0.07, 0.22, 0.03, 0, 0, 0, 'metal');
  // wheels
  for (const sx of [1, -1]) for (const sz of [1, -1]) w.cyl(C.rubber, sx * 0.72, 0.13, sz * 0.44, 0.13, 0.08, 0, 0, Math.PI / 2, 'std', G.cylHi);
  // side lifting pockets
  for (const sx of [1, -1]) w.box(dark, sx * 0.975, 0.88, 0, 0.035, 0.16, 0.72);
}

function drawBarricade(w, p) {
  // striped concrete jersey barrier
  w.box(C.concrete, 0, 0.15, 0, 2.20, 0.30, 0.62);
  w.box(C.concrete, 0, 0.50, 0, 2.20, 0.42, 0.34);
  w.box(0xb9b8b3, 0, 0.78, 0, 2.16, 0.16, 0.28);
  // diagonal red stripes both faces
  for (const sz of [1, -1]) for (let k = 0; k < 3; k++) {
    const x = -0.72 + k * 0.72;
    w.box(C.red, x, 0.52, sz * 0.176, 0.22, 0.56, 0.014, 0, 0, -0.50 * sz, 'std');
    w.box(C.red, x, 0.18, sz * 0.316, 0.24, 0.20, 0.014, 0, 0, -0.50 * sz, 'std');
  }
  w.box(0x8c8b86, 0, 0.87, 0, 2.18, 0.035, 0.20);
  // steel lifting loops
  for (const sx of [1, -1]) w.add('metal', G.torus, C.steel, sx * 0.72, 0.91, 0, 0.07, 0.07, 0.07, 0, Math.PI / 2, 0);
}

function drawCone(w, p) {
  w.box(0xd9581c, 0, 0.035, 0, 0.40, 0.06, 0.40);
  w.cone(C.orange, 0, 0.10, 0, 0.19, 0.10, 'std', G.cylHi, 0, 0, 0);
  w.cone(C.orange, 0, 0.36, 0, 0.145, 0.46, 'std', G.cone, 0, 0, 0);
  w.cyl(C.white, 0, 0.36, 0, 0.092, 0.12, 0, 0, 0, 'flat', G.cylHi, 0.112);
  w.cone(C.orange, 0, 0.55, 0, 0.075, 0.20, 'std', G.cone);
}

function drawBollard(w, p) {
  w.cyl(C.iron, 0, 0.03, 0, 0.16, 0.06, 0, 0, 0, 'std', G.cylHi);
  w.cyl(0x37393f, 0, 0.52, 0, 0.075, 0.95, 0, 0, 0, 'metal', G.cylHi);
  w.cyl(C.red, 0, 0.62, 0, 0.078, 0.20, 0, 0, 0, 'std', G.cylHi);
  w.cyl(C.red, 0, 0.86, 0, 0.078, 0.20, 0, 0, 0, 'std', G.cylHi);
  w.cyl(C.white, 0, 0.74, 0, 0.079, 0.055, 0, 0, 0, 'flat', G.cylHi);
  w.cyl(C.white, 0, 0.98, 0, 0.079, 0.055, 0, 0, 0, 'flat', G.cylHi);
  w.sph(C.steel, 0, 1.01, 0, 0.08, 0.035, 0.08, 'metal');
}

function drawUtilityBox(w, p) {
  w.box(C.concreteDark, 0, 0.07, 0, 1.08, 0.14, 0.66);
  w.box(0x647a66, 0, 0.82, 0, 1.00, 1.38, 0.56);
  w.box(0x506452, 0, 1.53, 0, 1.06, 0.08, 0.62);
  w.box(0x788c78, 0, 1.58, 0, 0.92, 0.04, 0.50, 0, 0, 0.0);
  w.box(0x435245, 0, 0.84, 0.285, 0.025, 1.16, 0.02); // door seam
  for (const sx of [1, -1]) {
    w.box(0x546a57, sx * 0.25, 1.26, 0.286, 0.34, 0.11, 0.012);
    w.box(0x2b372d, sx * 0.25, 1.26, 0.294, 0.30, 0.022, 0.012);
    w.box(0x546a57, sx * 0.25, 0.50, 0.286, 0.34, 0.11, 0.012);
    w.box(0x2b372d, sx * 0.25, 0.50, 0.294, 0.30, 0.022, 0.012);
    w.box(C.steel, sx * 0.035, 0.86, 0.292, 0.035, 0.14, 0.03, 0, 0, 0, 'metal');
  }
  w.box(0xd8b23a, -0.30, 1.08, 0.287, 0.18, 0.14, 0.012);
  w.box(C.black, -0.30, 1.08, 0.295, 0.12, 0.04, 0.008);
  w.box(0x3c4d40, 0, 1.24, -0.286, 0.80, 0.55, 0.015);
}

function drawDrum(w, p) {
  const map = { orange: 0xd7631f, white: 0xe4e0d6, blue: 0x2857a6, yellow: 0xd3ac22, black: 0x1d1f23, red: 0xa52b2b, rust: 0x8a4a2a };
  const col = map[p.variant] || 0x2857a6;
  w.cyl(col, 0, 0.44, 0, 0.29, 0.88, 0, 0, 0, 'std', G.cylHi);
  for (const y of [0.24, 0.48, 0.72]) w.add('std', G.torus, p.variant === 'orange' || p.variant === 'white' ? 0xd7631f : 0x3a3d44, 0, y, 0, 0.295, 0.295, 0.295, Math.PI / 2, 0, 0);
  w.cyl(0x2a2c30, 0, 0.89, 0, 0.295, 0.035, 0, 0, 0, 'std', G.cylHi);
  w.cyl(0x8d9199, 0, 0.905, 0.13, 0.04, 0.02, 0, 0, 0, 'metal', G.cyl6);
  if (p.variant === 'orange' || p.variant === 'white') {
    for (const y of [0.32, 0.60]) w.cyl(C.white, 0, y, 0, 0.293, 0.10, 0, 0, 0, 'flat', G.cylHi);
  } else if (p.variant === 'yellow') {
    w.cyl(C.black, 0, 0.50, 0, 0.294, 0.16, 0, 0, 0, 'flat', G.cylHi);
    w.cyl(C.yellow, 0, 0.50, 0, 0.296, 0.05, 0, 0, 0, 'flat', G.cylHi);
    w.box(C.black, 0, 0.78, 0.294, 0.20, 0.14, 0.012);
  } else {
    w.box(0xd9d6ca, 0, 0.58, 0.292, 0.22, 0.16, 0.012);
    w.box(0x3d3f45, 0, 0.58, 0.300, 0.10, 0.05, 0.01);
  }
  w.sph(0x15161a, 0.15, 0.90, -0.15, 0.09, 0.05, 0.09, 'std', G.sph); // small lid valve
}

function drawManhole(w, p) {
  // flat cast-iron cover sitting on the asphalt (decal-height plate)
  w.cyl(0x232428, 0, 0.012, 0, 0.46, 0.024, 0, 0, 0, 'metal', G.cylHi);
  w.add('metal', G.torus, 0x3d3f46, 0, 0.026, 0, 0.36, 0.36, 0.36, Math.PI / 2, 0, 0);
  w.add('metal', G.torus, 0x3d3f46, 0, 0.026, 0, 0.20, 0.20, 0.20, Math.PI / 2, 0, 0);
  for (let k = 0; k < 4; k++) w.box(0x33353b, 0, 0.028, 0, 0.72, 0.012, 0.035, 0, k * Math.PI / 4, 0, 'metal');
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; w.box(0x16171a, Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, 0.07, 0.008, 0.07, 0, a, 0, 'metal'); }
  w.cyl(0x111214, 0, 0.03, 0.0, 0.045, 0.012, 0, 0, 0, 'metal', G.cyl6);
}

function drawBeachLot(w, p) {
  // dark asphalt display pad + painted white bay lines + yellow wheel stops
  w.box(0x2c2f38, 0, 0.018, 0, 11.4, 0.028, 30.8);
  w.box(0x3a3e49, 0, 0.034, 0, 11.0, 0.012, 30.4);
  for (let k = 0; k < 9; k++) w.box(0xe9e6de, 0, 0.046, -12.8 + k * 3.2, 6.6, 0.010, 0.10);
  for (let k = 0; k < 8; k++) {
    const z = -11.2 + k * 3.2;
    w.box(0xe0b024, 3.35, 0.07, z, 0.22, 0.075, 1.25);
    w.box(0x1a1b20, 3.35, 0.105, z, 0.10, 0.02, 1.25);
    w.box(0xe8611a, -3.7, 0.05, z, 0.35, 0.012, 0.10); // orange valet tick marks
  }
  // entry arrows
  for (const zz of [-14.4, 14.4]) {
    w.box(0xe9e6de, 0, 0.046, zz, 4.8, 0.010, 0.22);
    w.box(0xe9e6de, -1.9, 0.046, zz + 0.45, 0.22, 0.010, 1.1, 0, 0.5, 0);
    w.box(0xe9e6de, -1.9, 0.046, zz - 0.45, 0.22, 0.010, 1.1, 0, -0.5, 0);
  }
}

const PROP_PAINTERS = {
  traffic_light: drawTrafficLight, classic_lamp: drawClassicLamp, modern_lamp: drawModernLamp, hydrant: drawHydrant,
  sign_stop: drawPoleSign, sign_oneway: (w, p) => { p.variant = p.variant || 'left'; drawPoleSign(w, p); }, sign_speed: drawPoleSign, sign_dne: drawPoleSign,
  street_sign: drawStreetSign, mailbox: drawMailbox, phone_booth: drawPhoneBooth, news_box: drawNewsBox, newspaper: drawNewsBox,
  city_bench: drawCityBench, bike_rack: drawBikeRack, trash_wheel: drawTrashWheel, trash_round: drawTrashRound,
  dumpster: drawDumpster, barricade: drawBarricade, cone: drawCone, bollard: drawBollard, utility_box: drawUtilityBox,
  drum: drawDrum, manhole: drawManhole, beach_lot: drawBeachLot,
};

// ------------------------------------------------------------------ build merged prop meshes
// v2.6: every prop records its vertex range per material bucket, so a prop can be shattered:
// its triangles are collapsed out of the merged mesh and handed back as a rigid debris group
// that the game throws in the impact direction (with rotation, sparks & bounce).
export function createProps(scene, layout) {
  const merger = new Merger();
  const atlas = makeSignAtlas();
  const list = layout.props || [];
  const rangeByIndex = new Array(list.length);
  const indexById = new Map();
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const fn = PROP_PAINTERS[p.type];
    if (!fn) { rangeByIndex[i] = null; continue; }
    const starts = {};
    for (const k in merger.buckets) starts[k] = merger.buckets[k].pos.length;
    const w = new Writer(merger, p.x, p.y || 0, p.z, p.yaw || 0, atlas);
    fn(w, p);
    const ranges = {};
    for (const k in merger.buckets) {
      const len = merger.buckets[k].pos.length, st = starts[k] || 0;
      if (len > st) ranges[k] = [st / 3, len / 3];
    }
    rangeByIndex[i] = ranges;
    if (p.id) indexById.set(p.id, i);
  }
  const geos = merger.buildGeometries();
  const group = new THREE.Group(); group.name = 'streetProps';
  const mats = {
    std: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.06, envMapIntensity: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.78, envMapIntensity: 1.0 }),
    flat: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
    signs: new THREE.MeshBasicMaterial({ map: atlas.tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false }),
    sigRed: new THREE.MeshBasicMaterial({ color: 0xff2a38, toneMapped: false }),
    sigYellow: new THREE.MeshBasicMaterial({ color: 0xffc83a, toneMapped: false }),
    sigGreen: new THREE.MeshBasicMaterial({ color: 0x2dff7e, toneMapped: false }),
  };
  const meshes = {};
  for (const [key, geo] of Object.entries(geos)) {
    const mat = mats[key] || mats.std;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'props-' + key;
    mesh.frustumCulled = false;
    if (key === 'std' || key === 'metal') { mesh.castShadow = true; mesh.receiveShadow = true; }
    if (key === 'glow') mesh.renderOrder = 3;
    group.add(mesh);
    meshes[key] = mesh;
  }
  scene.add(group);
  const signal = { red: meshes.sigRed || null, yellow: meshes.sigYellow || null, green: meshes.sigGreen || null };
  let lastPhase = -1;
  function update(time) {
    // cycle traffic signals: red 5.6s -> green 5.8s -> yellow 1.4s
    const t = ((time % 12.8) + 12.8) % 12.8;
    const phase = t < 5.6 ? 0 : (t < 11.4 ? 1 : 2);
    if (phase !== lastPhase) {
      lastPhase = phase;
      if (signal.red) signal.red.visible = phase === 0;
      if (signal.yellow) signal.yellow.visible = phase === 2;
      if (signal.green) signal.green.visible = phase === 1;
    }
  }
  update(0.1);
  const propColliders = list.filter((p) => p.collider).length;

  // ---- v2.6 prop shattering ----
  const shattered = new Set();
  function shatter(propId) {
    const idx = indexById.get(propId);
    if (idx === undefined || shattered.has(propId)) return null;
    const ranges = rangeByIndex[idx], p = list[idx];
    if (!ranges) return null;
    shattered.add(propId);
    const baseY = p.y !== undefined ? p.y : 0.15;
    const debris = new THREE.Group();
    debris.name = 'debris-' + propId;
    debris.position.set(p.x, baseY, p.z);
    let verts = 0;
    const touched = new Set();
    for (const key of Object.keys(ranges)) {
      const mesh = meshes[key]; if (!mesh || key.startsWith('sig')) continue;
      const src = mesh.geometry, [v0, v1] = ranges[key], n = v1 - v0;
      if (n <= 0) continue;
      const sp = src.attributes.position, sn = src.attributes.normal, sc = src.attributes.color, su = src.attributes.uv;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = sc ? new Float32Array(n * 3) : null, uv = (key === 'signs' && su) ? new Float32Array(n * 2) : null;
      for (let i = 0; i < n; i++) {
        const vi = v0 + i;
        pos[i * 3] = sp.getX(vi) - p.x; pos[i * 3 + 1] = sp.getY(vi) - baseY; pos[i * 3 + 2] = sp.getZ(vi) - p.z;
        nor[i * 3] = sn.getX(vi); nor[i * 3 + 1] = sn.getY(vi); nor[i * 3 + 2] = sn.getZ(vi);
        if (col) { col[i * 3] = sc.getX(vi); col[i * 3 + 1] = sc.getY(vi); col[i * 3 + 2] = sc.getZ(vi); }
        if (uv) { uv[i * 2] = su.getX(vi); uv[i * 2 + 1] = su.getY(vi); }
        // collapse the source triangles to a point under the slab (prop disappears from the merged mesh)
        sp.setXYZ(vi, p.x, baseY - 3, p.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mesh.material);
      m.frustumCulled = false; m.castShadow = false;
      debris.add(m);
      touched.add(key); verts += n;
    }
    for (const key of touched) { meshes[key].geometry.attributes.position.needsUpdate = true; }
    if (!debris.children.length) return null;
    return { group: debris, verts, prop: p };
  }
  return { group, meshes, signal, update, atlas, counts: list.length, propColliders, triangles: Object.values(geos).reduce((s, g) => s + g.attributes.position.count / 3, 0), shatter, shattered };
}
