// VANTA v2.8 — VantaBuildings: 12 procedural glass-front architectural generators
// ------------------------------------------------------------------------------------------------
// Public API (matches the user-supplied VantaBuildings spec):
//   VantaBuildings.styles          — 12 building types (apartment, luxury, convenience, restaurant, police,
//                                    hospital, bank, garage, parking, office, subway, hotel)
//   VantaBuildings.materials       — shared PBR material set (concrete / darkConcrete / white / metal /
//                                    darkGlass / glass / road / windowLight ...)
//   VantaBuildings.create(type, { width, depth, floors, floorHeight }) → THREE.Group
//                                    standalone building, per-material boxes merged via mergeGeometries()
//   VantaBuildings.createInstanced(entries) → { group, meshes, stats }
//                                    GPU-instanced strip: ONE THREE.InstancedMesh per material for all 12
//                                    buildings (windows, frames, floor bands, balconies, windowLight, rooftop
//                                    HVAC …) with procedural seed-based variation + setColorAt tints
//   VantaBuildings.setNight(f) / getNight() — GameClock night factor drives lit windows (windowLight),
//                                    storefront glow, hospital cross, signs & neon strips through emissive maps
//   VantaBuildings.info()          — counts for QA (instanced meshes, instances, draw calls estimate)
//
// v2.8 design notes
//  · NO `transmission` anywhere: MeshPhysicalMaterial glass + HDRI scene.environment (envMapIntensity,
//    metalness, roughness, clearcoat, reflectivity) reproduces the original see-through glass sheen without
//    triggering three.js' extra full-scene transmission pass (mobile GPU budget).
//  · Every facade (+Z / -Z / +X / -X) is fenestrated. Street front (+Z) carries door / canopy / signs.
//  · Procedural high-res PBR textures (concrete, stucco, brushed metal, curtain wall, glass, roof; map + packed
//    ORM: R=height·G=roughness·B=metalness) with UVs scaled proportionally to real building dimensions
//    (UV = metres ÷ tile). InstancedMeshes get the same proportional UVs via a tiny vertex-shader hook.
//  · castShadow = true, receiveShadow = true on every opaque mesh (v2.7 PCFSoftShadowMap sun).
//  · Emissive maps: window light atlas (warm/cool), storefront interior, hospital cross, panel strips —
//    emissiveIntensity tied to the GameClock night factor.
import * as THREE from '../vendor/three.module.min.js';
import { makeBuildingTextureMaps, makeBuildingEmissiveMaps, makeSignTexture, makeGlowTexture } from './textures.js?v=2.9.2';

// ---------------------------------------------------------------- deterministic PRNG (seeded procedural variation)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- styles (user spec fields preserved + v2.8 extras)
export const BUILDING_STYLES = {
  apartment:   { wall: 'concrete',     glass: 'glass',     width: 20, depth: 16, defaultFloors: 12, floorHeight: 3.5, bayW: 3.6, band: 'concrete',     sign: { text: 'OCEAN PALMS', color: 0x4fc3ff }, accent: 0x4fc3ff, lit: 0.46 },
  luxury:      { wall: 'white',        glass: 'darkGlass', width: 24, depth: 18, defaultFloors: 3,  floorHeight: 4.0, bayW: 4.2, band: 'white',        sign: { text: 'COCONUT GROVE', color: 0xffd166 }, accent: 0xffd166, lit: 0.58 },
  convenience: { wall: 'white',        glass: 'glass',     width: 12, depth: 12, defaultFloors: 1,  floorHeight: 4.4, bayW: 3.0, band: 'metal',        sign: { text: '24/7 VANTA MART', color: 0x2ea8ff }, accent: 0x2ea8ff, lit: 0.80 },
  restaurant:  { wall: 'darkConcrete', glass: 'glass',     width: 18, depth: 14, defaultFloors: 2,  floorHeight: 4.2, bayW: 3.6, band: 'metal',        sign: { text: 'MIRAMAR', color: 0xff9a4d }, accent: 0xff9a4d, lit: 0.62 },
  police:      { wall: 'white',        glass: 'darkGlass', width: 25, depth: 16, defaultFloors: 5,  floorHeight: 3.8, bayW: 3.5, band: 'metal',        sign: { text: 'VCPD · 9TH PRECINCT', color: 0x3d7bff }, accent: 0x3d7bff, lit: 0.34 },
  hospital:    { wall: 'white',        glass: 'glass',     width: 28, depth: 16, defaultFloors: 6,  floorHeight: 3.9, bayW: 3.4, band: 'white',        sign: { text: '+ BAYFRONT MEDICAL', color: 0x27d9e6 }, accent: 0x27d9e6, lit: 0.52 },
  bank:        { wall: 'darkConcrete', glass: 'darkGlass', width: 26, depth: 18, defaultFloors: 4,  floorHeight: 4.6, bayW: 4.4, band: 'metal',        sign: { text: 'ATLANTIC TRUST', color: 0xf2c14e }, accent: 0xf2c14e, lit: 0.30 },
  garage:      { wall: 'darkConcrete', glass: 'glass',     width: 22, depth: 16, defaultFloors: 2,  floorHeight: 4.2, bayW: 4.4, band: 'metal',        sign: { text: 'VICE CUSTOM GARAGE', color: 0xff7a2a }, accent: 0xff7a2a, lit: 0.40 },
  parking:     { wall: 'concrete',     glass: 'darkGlass', width: 30, depth: 18, defaultFloors: 5,  floorHeight: 3.2, bayW: 5.0, band: 'concrete',     sign: { text: 'NOVA PARKING', color: 0x9b7bff }, accent: 0x9b7bff, lit: 0.25 },
  office:      { wall: 'darkGlass',    glass: 'glass',     width: 25, depth: 16, defaultFloors: 18, floorHeight: 3.6, bayW: 2.9, band: 'metal',        sign: { text: 'VANTA ONE', color: 0x8fd7ff }, accent: 0x4fe6ff, lit: 0.36 },
  subway:      { wall: 'darkConcrete', glass: 'glass',     width: 30, depth: 16, defaultFloors: 1,  floorHeight: 5.0, bayW: 3.6, band: 'metal',        sign: { text: 'OCEAN DRIVE STATION', color: 0x27f4ff }, accent: 0x27f4ff, lit: 0.55 },
  hotel:       { wall: 'white',        glass: 'glass',     width: 24, depth: 16, defaultFloors: 15, floorHeight: 3.5, bayW: 2.8, band: 'metal',        sign: { text: 'THE VANTA HOTEL', color: 0xff4f8f }, accent: 0xff4f8f, lit: 0.50 },
};
export const BUILDING_TYPES = Object.keys(BUILDING_STYLES);

// ---------------------------------------------------------------- shared state
let TEX = null;          // building PBR texture set
let EMIT = null;         // emissive maps
let MAT = null;          // shared materials
let glowTex = null;
let GLOW_TEX = null;
const nightRuntime = {
  value: 0,
  windowTargets: [],     // meshes that only show when night lights are on (windowLight)
  glowTargets: [],       // additive halo instanced meshes (opacity follows night)
  emitters: [],          // { mat, base, boost } standard materials with emissiveMap
  neons: [],             // { mat, day:Color, night:Color }
  storeTargets: [],      // always-on shop interiors (visible day too)
};
const materialTints = new Map(); // matKey → base tint Color (for instanceColor randomisation)

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------------------------------------------------------------- materials (lazy: needs DOM canvas)
function ensureMaterials() {
  if (MAT) return MAT;
  TEX = makeBuildingTextureMaps();
  EMIT = makeBuildingEmissiveMaps();
  glowTex = makeGlowTexture();
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const texMat = (key, { color = 0xffffff, env = 0.6, bump = 0.7, normalShade = 1.0, side = THREE.FrontSide } = {}) => {
    const t = TEX[key];
    return std({
      map: t.map, color, bumpMap: t.orm, bumpScale: bump, roughnessMap: t.orm, metalnessMap: t.orm,
      roughness: 1.0, metalness: 1.0, envMapIntensity: env, side,
    });
  };
  const neon = (dayHex, nightHex) => {
    const m = new THREE.MeshBasicMaterial({ color: dayHex, toneMapped: false });
    nightRuntime.neons.push({ mat: m, day: new THREE.Color(dayHex), night: new THREE.Color(nightHex) });
    return m;
  };
  const glassMat = new THREE.MeshPhysicalMaterial({
    map: TEX.glass.map, color: 0xd6eef8, bumpMap: null, roughnessMap: TEX.glass.orm, metalness: 1.0, roughness: 1.0,
    transparent: true, opacity: 0.80, envMapIntensity: 2.15, clearcoat: 1.0, clearcoatRoughness: 0.045,
    reflectivity: 0.92, ior: 1.52, specularIntensity: 1.0, depthWrite: true,
    // NOTE: `transmission` stays at its default 0 → NO extra full-scene transmission pass on mobile
  });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    map: TEX.curtain.map, color: 0xcfe2f2, roughnessMap: TEX.curtain.orm, metalnessMap: TEX.curtain.orm,
    metalness: 1.0, roughness: 1.0, envMapIntensity: 2.25, clearcoat: 1.0, clearcoatRoughness: 0.04,
    reflectivity: 0.92, ior: 1.52, specularIntensity: 1.0,
  });
  const emissiveMat = (map, { color = 0x141008, emissive = 0xffd99b, intensity = 0, transparent = false, rough = 0.7 } = {}) =>
    std({ map: null, color, emissive, emissiveMap: map, emissiveIntensity: intensity, roughness: rough, metalness: 0.0, transparent, depthWrite: !transparent });

  const windowLight = emissiveMat(EMIT.window, { color: 0x1a140c, emissive: 0xffe2b0, intensity: 0 });
  const storeGlow = emissiveMat(EMIT.store, { color: 0x2a2016, emissive: 0xffe6bc, intensity: 0.55 });
  const crossEmissive = emissiveMat(EMIT.cross, { color: 0x2a080c, emissive: 0xff5a6c, intensity: 0.8 });

  MAT = {
    // --- user-spec material keys
    concrete: texMat('concrete', { env: 0.62, bump: 0.75 }),
    darkConcrete: texMat('darkConcrete', { env: 0.66, bump: 0.7 }),
    white: texMat('white', { env: 0.55, bump: 0.55 }),
    metal: texMat('metal', { env: 1.35, bump: 0.5 }),
    glass: glassMat,
    darkGlass: darkGlassMat,
    road: std({ color: 0x292929, roughness: 0.95 }),
    windowLight,
    roof: texMat('roof', { env: 0.45, bump: 0.7 }),
    // --- v2.8 extras
    curtain: darkGlassMat, // office/hotel shafts reuse the curtain wall material
    trimDark: std({ color: 0x1b2029, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.9 }),
    roofUnit: texMat('metal', { color: 0xc8ccd2, env: 1.0, bump: 0.45 }), // tinted per instance with setColorAt
    stone: texMat('white', { color: 0xf0ece4, env: 0.5, bump: 0.5 }),
    gold: std({ color: 0xd9a942, roughness: 0.24, metalness: 0.92, envMapIntensity: 1.8 }),
    champFin: std({ color: 0xbfa77a, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.6 }),
    green: std({ color: 0x2f7a45, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3 }),
    planter: std({ color: 0x4a3a30, roughness: 0.8, metalness: 0.05 }),
    poolWater: new THREE.MeshPhysicalMaterial({ color: 0x1f8fb8, roughness: 0.06, metalness: 0.4, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 2.0 }),
    awning: std({ color: 0x8a2a2a, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.4 }),
    rollDoor: texMat('metal', { color: 0xd0d4da, env: 1.1, bump: 0.5 }),
    carBody: std({ color: 0xffffff, roughness: 0.28, metalness: 0.55, envMapIntensity: 1.6 }),
    storeGlow,
    crossEmissive,
    // --- neon strips (day colour → night colour handled by setNight)
    neonBlue: neon(0x123c66, 0x4cb8ff),
    neonRed: neon(0x4a0c12, 0xff3d52),
    neonTeal: neon(0x0d4d55, 0x3ff0ff),
    neonPink: neon(0x5a1038, 0xff5fa8),
    neonAmber: neon(0x5c3510, 0xffb050),
    neonPurple: neon(0x2c1c55, 0xa688ff),
    crownCyan: neon(0x1c4a5e, 0x7ae8ff),
    amberLight: neon(0x5e4014, 0xffd27a),
  };
  MAT.glass.name = 'VantaGlassNoTransmission';
  MAT.darkGlass.name = 'VantaDarkGlassNoTransmission';
  // base tints for instanceColor variation (white = no change)
  for (const k of Object.keys(MAT)) materialTints.set(k, new THREE.Color(0xffffff));
  return MAT;
}

function ensureGlowTex() {
  if (!GLOW_TEX) { ensureMaterials(); GLOW_TEX = glowTex; }
  return GLOW_TEX;
}

// ---------------------------------------------------------------- part accumulator
class Parts {
  constructor(type, options, seedBase, styleOverride = null) {
    const style = styleOverride || BUILDING_STYLES[type];
    if (!style) throw new Error('VantaBuildings: unknown building type "' + type + '"');
    this.type = type; this.style = style;
    this.W = options.width ?? style.width;
    this.D = options.depth ?? style.depth;
    this.F = Math.max(1, Math.round(options.floors ?? style.defaultFloors));
    this.FH = options.floorHeight ?? style.floorHeight;
    this.H = this.F * this.FH;
    this.root = { w: this.W, d: this.D, cx: 0, cz: 0 };
    this.mat = new Map();
    this.signs = []; this.glows = []; this.decals = [];
    this.windows = { front: 0, back: 0, left: 0, right: 0, lit: 0 };
    this.boxCount = 0;
    this.rnd = mulberry32((seedBase ?? hashStr(type) ^ 0x9e3779b9) >>> 0);
  }
  add(mat, x, y, z, sx, sy, sz, ry = 0, tint = null) {
    let a = this.mat.get(mat); if (!a) { a = []; this.mat.set(mat, a); }
    a.push([x, y, z, sx, sy, sz, ry, tint]);
    this.boxCount++;
  }
  // box on a facade plane of `dims` {w,d,cx,cz}; (u = along facade, y = centre height, out = distance beyond wall)
  fboxD(dims, mat, side, u, y, out, len, h, thick, tint = null) {
    if (side === 'front') this.add(mat, dims.cx + u, y, dims.cz + dims.d / 2 + out, len, h, thick, 0, tint);
    else if (side === 'back') this.add(mat, dims.cx + u, y, dims.cz - dims.d / 2 - out, len, h, thick, 0, tint);
    else if (side === 'right') this.add(mat, dims.cx + dims.w / 2 + out, y, dims.cz + u, thick, h, len, 0, tint);
    else this.add(mat, dims.cx - dims.w / 2 - out, y, dims.cz + u, thick, h, len, 0, tint);
  }
  fbox(mat, side, u, y, out, len, h, thick, tint = null) { this.fboxD(this.root, mat, side, u, y, out, len, h, thick, tint); }
  sign(text, color, w, h, x, y, z, ry = 0, opts = {}) { this.signs.push({ text, color, w, h, x, y, z, ry, opts }); }
  glow(color, w, h, x, y, z, ry = 0) { this.glows.push({ color, w, h, x, y, z, ry }); }
  decal(kind, w, h, x, y, z, ry = 0, extra = {}) { this.decals.push({ kind, w, h, x, y, z, ry, ...extra }); }
}

// ---------------------------------------------------------------- generic fenestration on all 4 facades
function fenestrate(P, dims, cfg = {}) {
  const { F, FH, style } = P;
  const sides = cfg.sides || ['front', 'back', 'left', 'right'];
  const startFloor = cfg.startFloor ?? 1;
  const endFloor = cfg.endFloor ?? F;
  const litFrac = cfg.litFrac ?? style.lit ?? 0.42;
  const bandH = cfg.bandH ?? 0.24;
  const out = {};
  for (const side of sides) {
    const L = (side === 'front' || side === 'back') ? dims.w : dims.d;
    const margin = cfg.margin ?? 1.1;
    const bayW = cfg.bayW ?? style.bayW;
    const n = Math.max(1, Math.round((L - margin * 2) / bayW));
    const span = L - margin * 2; const sp = span / n;
    const winW = Math.min(sp * (cfg.winWFrac ?? 0.68), cfg.maxWinW ?? 99);
    const winH = FH * (cfg.winHFrac ?? 0.56);
    const frameMat = cfg.frameMat ?? (style.band === 'white' ? 'white' : 'metal');
    const glassMat = cfg.glassMat ?? style.glass;
    for (let f = startFloor; f < endFloor; f++) {
      const yC = (cfg.baseY || 0) + f * FH + FH * 0.53;
      for (let i = 0; i < n; i++) {
        const u = -span / 2 + (i + 0.5) * sp;
        if (cfg.skip && cfg.skip(side, f, i, u)) continue;
        P.fboxD(dims, frameMat, side, u, yC, 0.045, winW + 0.22, winH + 0.22, 0.09);
        P.fboxD(dims, glassMat, side, u, yC, 0.10, winW, winH, 0.05);
        P.windows[side]++;
        if (P.rnd() < litFrac && cfg.lit !== false) {
          P.fboxD(dims, 'windowLight', side, u, yC, 0.135, winW - 0.14, winH - 0.14, 0.03);
          P.windows.lit++;
        }
      }
    }
    out[side] = { n, sp, span };
  }
  return out;
}

// ---------------------------------------------------------------- skeleton shared by enclosed buildings
function buildSkeleton(P, o = {}) {
  const { W, D, F, FH, H, style } = P;
  const bandMat = o.bandMat ?? style.band;
  const pierMat = o.pierMat ?? (style.wall === 'darkGlass' ? 'metal' : (style.wall === 'white' ? 'white' : (style.wall === 'darkConcrete' ? 'trimDark' : 'concrete')));
  // plinth
  P.add(style.wall === 'white' ? 'stone' : (style.wall === 'darkConcrete' ? 'darkConcrete' : 'concrete'), 0, 0.3, 0, W + 0.44, 0.6, D + 0.44);
  // main body
  const wallKey = o.wallKey ?? (style.wall === 'darkGlass' ? 'curtain' : style.wall);
  P.add(wallKey, 0, H / 2, 0, W - 0.04, H, D - 0.04);
  // roof slab + parapet
  P.add('roof', 0, H + 0.07, 0, W + 0.26, 0.14, D + 0.26);
  const ph = 0.85, pt = 0.34;
  P.add(bandMat, 0, H + ph / 2, D / 2 + 0.03, W + 0.42, ph, pt);
  P.add(bandMat, 0, H + ph / 2, -(D / 2 + 0.03), W + 0.42, ph, pt);
  P.add(bandMat, W / 2 + 0.03, H + ph / 2, 0, pt, ph, D + 0.42);
  P.add(bandMat, -(W / 2 + 0.03), H + ph / 2, 0, pt, ph, D + 0.42);
  // corner piers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    P.add(pierMat, sx * (W / 2 - 0.3), H / 2 + 0.2, sz * (D / 2 - 0.3), 0.64, H - 0.4, 0.64);
  }
  // floor bands on all 4 sides
  const bh = o.bandH ?? 0.24;
  for (let f = 1; f < F; f++) {
    const y = f * FH;
    P.add(bandMat, 0, y, D / 2 + 0.07, W + 0.32, bh, 0.2);
    P.add(bandMat, 0, y, -(D / 2 + 0.07), W + 0.32, bh, 0.2);
    P.add(bandMat, W / 2 + 0.07, y, 0, 0.2, bh, D + 0.32);
    P.add(bandMat, -(W / 2 + 0.07), y, 0, 0.2, bh, D + 0.32);
  }
  // top cornice
  P.add(bandMat, 0, H - 0.17, 0, W + 0.58, 0.34, D + 0.58);
}

// ---------------------------------------------------------------- seeded rooftop clutter (HVAC / vents / antennas)
function rooftopClutter(P, o = {}) {
  const { W, D, H, rnd } = P;
  const roofY = H + 0.14;
  const skipZones = o.skip || [];
  const fits = (x, z, r) => {
    if (Math.abs(x) > W / 2 - 1.4 || Math.abs(z) > D / 2 - 1.2) return false;
    for (const s of skipZones) if (Math.abs(x - s.x) < s.rx + r && Math.abs(z - s.z) < s.rz + r) return false;
    return true;
  };
  // 1) main mechanical penthouse (deterministic, slightly off-centre)
  const pentW = Math.min(W * 0.3, 7.5), pentD = Math.min(D * 0.32, 4.6), pentH = 1.7 + rnd() * 0.5;
  const px = (rnd() - 0.5) * W * 0.16, pz = -D * 0.16;
  P.add('roofUnit', px, roofY + pentH / 2, pz, pentW, pentH, pentD, 0, '#8d949e');
  P.add('trimDark', px, roofY + pentH + 0.06, pz, pentW * 0.8, 0.12, pentD * 0.8);
  skipZones.push({ x: px, z: pz, rx: pentW / 2 + 0.8, rz: pentD / 2 + 0.8 });
  // 2) HVAC units with seeded position / Y-rotation / scale ±10~25% / colour tint
  const hvacN = o.hvac ?? (2 + Math.floor(rnd() * 3));
  const grey = (b) => { const g = Math.round(clamp01(b + (rnd() - 0.5) * 0.12) * 255); return `rgb(${g},${g + 3},${g + 9})`; };
  for (let i = 0; i < hvacN; i++) {
    let placed = false;
    for (let t = 0; t < 14 && !placed; t++) {
      const x = (rnd() - 0.5) * (W - 4), z = (rnd() - 0.5) * (D - 3.5);
      const sc = 0.8 + rnd() * 0.45, sc2 = 0.8 + rnd() * 0.45;
      const sw = 2.2 * sc, sd = 1.5 * sc2, sh = 0.85 + rnd() * 0.45;
      if (!fits(x, z, Math.max(sw, sd) * 0.6)) continue;
      const ry = (rnd() - 0.5) * 0.35 + (rnd() < 0.5 ? 0 : Math.PI / 2);
      P.add('roofUnit', x, roofY + 0.1 + sh / 2, z, sw, sh, sd, ry, grey(0.62));
      P.add('trimDark', x, roofY + 0.1 + sh + 0.035, z, sw * 0.74, 0.07, sd * 0.74, ry);
      // fan grille
      P.add('roofUnit', x, roofY + 0.1 + sh + 0.08, z, sw * 0.42, 0.03, sd * 0.42, ry, grey(0.34));
      skipZones.push({ x, z, rx: sw / 2 + 0.4, rz: sd / 2 + 0.4 });
      placed = true;
    }
  }
  // 3) vent stacks (seeded scale & tint)
  const ventN = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < ventN; i++) {
    for (let t = 0; t < 10; t++) {
      const x = (rnd() - 0.5) * (W - 3), z = (rnd() - 0.5) * (D - 3);
      const s = 0.7 + rnd() * 0.5;
      if (!fits(x, z, 0.6)) continue;
      P.add('roofUnit', x, roofY + 0.45 * s, z, 0.55 * s, 0.9 * s, 0.55 * s, rnd() * Math.PI, grey(0.72));
      P.add('trimDark', x, roofY + 0.92 * s, z, 0.72 * s, 0.08, 0.72 * s, 0, null);
      break;
    }
  }
  // 4) antenna mast + beacon (probability seeded per building)
  if (o.antenna !== false && rnd() < (o.antennaP ?? 0.7)) {
    const ax = (rnd() < 0.5 ? -1 : 1) * (W / 2 - 1.6), az = (rnd() < 0.5 ? -1 : 1) * (D / 2 - 1.4);
    const ah = 3.6 + rnd() * 3.4;
    P.add('roofUnit', ax, roofY + ah / 2, az, 0.14, ah, 0.14, 0, '#9aa1ab');
    P.add('trimDark', ax, roofY + ah * 0.6, az, 0.5, 0.05, 0.05, 0, null);
    P.add('neonRed', ax, roofY + ah + 0.12, az, 0.2, 0.2, 0.2, 0, null);
  }
}

// ================================================================ 12 building generators
function buildApartment(P) {
  const { W, D, F, FH, H, rnd } = P;
  buildSkeleton(P);
  const bays = fenestrate(P, P.root, { bayW: 3.56, startFloor: 1, litFrac: 0.46, winWFrac: 0.66 });
  const sp = bays.front.sp, span = bays.front.span;
  // stacked glass balconies on 2 bays of the front facade (signature look)
  const balcUs = [-span / 2 + (1 + 0.5) * sp, -span / 2 + (3 + 0.5) * sp];
  const bw = Math.min(sp * 1.52, 5.6), bd = 1.3;
  for (let f = 1; f < F; f++) {
    for (const u of balcUs) {
      const y0 = f * FH;
      P.add('concrete', u, y0 + 0.08, D / 2 + bd / 2 + 0.02, bw, 0.16, bd);
      P.add('glass', u, y0 + 0.64, D / 2 + bd + 0.01, bw - 0.08, 0.95, 0.05);
      P.add('metal', u, y0 + 1.13, D / 2 + bd + 0.01, bw, 0.07, 0.09);
      // side returns
      for (const sx of [-1, 1]) {
        P.add('glass', u + sx * (bw / 2 - 0.02), y0 + 0.64, D / 2 + bd / 2 + 0.02, 0.05, 0.95, bd);
        P.add('metal', u + sx * (bw / 2 - 0.02), y0 + 1.13, D / 2 + bd / 2 + 0.02, 0.09, 0.07, bd);
      }
    }
  }
  // ground floor lobby: front glazing + entrance + awning
  const gH = FH;
  P.fbox('storeGlow', 'front', 0, gH * 0.5 + 0.1, 0.03, W * 0.42, gH * 0.72, 0.04);
  for (const u of [-W * 0.36, -W * 0.2, W * 0.2, W * 0.36]) {
    P.fbox('metal', 'front', u, gH * 0.5 + 0.15, 0.05, 4.4, gH * 0.68, 0.08);
    P.fbox('glass', 'front', u, gH * 0.5 + 0.15, 0.10, 4.15, gH * 0.62, 0.05);
  }
  P.fbox('metal', 'front', 0, gH * 0.5 + 0.1, 0.06, 2.5, gH * 0.7, 0.1);
  P.fbox('darkGlass', 'front', 0, gH * 0.5 + 0.1, 0.12, 2.2, gH * 0.62, 0.05);
  P.fbox('trimDark', 'front', 0, gH - 0.26, 1.05, 7.0, 0.18, 2.1);     // entrance canopy
  P.fbox('neonTeal', 'front', 0, gH - 0.38, 2.08, 6.7, 0.07, 0.07);    // canopy light strip
  P.fbox('amberLight', 'front', -1.25, gH * 0.5 + 0.1, 0.16, 0.1, 0.34, 0.08); // door lamps
  P.fbox('amberLight', 'front', 1.25, gH * 0.5 + 0.1, 0.16, 0.1, 0.34, 0.08);
  // building name sign on the cornice + halo
  P.sign('OCEAN PALMS', 0x4fc3ff, 10.5, 1.5, 0, H - 1.05, D / 2 + 0.36, 0, { glow: 1.3, base: 0.8, boost: 1.1, fontPx: 86, width: 1024, height: 160 });
  P.glow(0x4fc3ff, 16, 5, 0, H - 1.05, D / 2 + 0.42);
  // roof: water tank + railing ring
  P.add('roofUnit', -W * 0.26, H + 0.14 + 1.5, -D * 0.2, 3.2, 2.6, 3.2, 0, '#7d848e');
  P.add('trimDark', -W * 0.26, H + 0.14 + 0.2, -D * 0.2, 3.4, 0.25, 3.4);
  rooftopClutter(P, { skip: [{ x: -W * 0.26, z: -D * 0.2, rx: 2.0, rz: 2.0 }] });
}

function buildLuxury(P) {
  const { W, D, F, FH, H, rnd } = P;
  buildSkeleton(P, { bandMat: 'white', pierMat: 'white' });
  // full-height dark glass walls (all floors on all facades)
  const bays = fenestrate(P, P.root, { bayW: 4.2, startFloor: 0, litFrac: 0.58, winWFrac: 0.8, winHFrac: 0.74, glassMat: 'darkGlass', frameMat: 'metal',
    skip: (side, f, i) => side === 'front' && f === 0 && (i === 1 || i === 2) });
  // wrap-around terrace slabs + frameless glass balustrades at 2F / 3F
  for (let f = 1; f < F; f++) {
    const y = f * FH;
    P.add('white', 0, y + 0.04, 0, W + 1.9, 0.22, D + 1.9);
    P.add('trimDark', 0, y - 0.12, 0, W + 1.95, 0.08, D + 1.95);
    const gr = 1.06;
    P.add('glass', 0, y + 0.15 + gr / 2, D / 2 + 0.92, W + 1.86, gr, 0.05);
    P.add('glass', 0, y + 0.15 + gr / 2, -(D / 2 + 0.92), W + 1.86, gr, 0.05);
    P.add('glass', W / 2 + 0.92, y + 0.15 + gr / 2, 0, 0.05, gr, D + 1.86);
    P.add('glass', -(W / 2 + 0.92), y + 0.15 + gr / 2, 0, 0.05, gr, D + 1.86);
    P.add('metal', 0, y + 0.15 + gr + 0.03, D / 2 + 0.92, W + 1.9, 0.06, 0.1);
    P.add('metal', 0, y + 0.15 + gr + 0.03, -(D / 2 + 0.92), W + 1.9, 0.06, 0.1);
    P.add('metal', W / 2 + 0.92, y + 0.15 + gr + 0.03, 0, 0.1, 0.06, D + 1.9);
    P.add('metal', -(W / 2 + 0.92), y + 0.15 + gr + 0.03, 0, 0.1, 0.06, D + 1.9);
    // terrace planters
    for (const sx of [-1, 1]) {
      P.add('planter', sx * (W / 2 - 2.2), y + 0.15 + 0.35, D / 2 + 0.55, 2.2, 0.45, 0.55);
      P.add('green', sx * (W / 2 - 2.2), y + 0.15 + 0.72, D / 2 + 0.55, 2.0, 0.42, 0.42);
    }
  }
  // ground floor entry: steps + double dark-glass pivot door + wall sconces
  for (let s = 0; s < 3; s++) P.fbox('stone', 'front', 0, 0.1 + s * 0.14, 2.1 - s * 0.45, 5.2 - s * 0.5, 0.16, 0.9);
  P.fbox('metal', 'front', 0, 1.65, 0.08, 2.6, 3.0, 0.12);
  P.fbox('darkGlass', 'front', 0, 1.65, 0.15, 2.3, 2.75, 0.05);
  P.fbox('amberLight', 'front', -1.85, 2.05, 0.12, 0.12, 0.5, 0.08);
  P.fbox('amberLight', 'front', 1.85, 2.05, 0.12, 0.12, 0.5, 0.08);
  P.sign('COCONUT GROVE', 0xf2c866, 6.4, 0.7, 0, FH - 0.28, D / 2 + 0.34, 0, { glow: 1.0, base: 0.75, boost: 0.9, fontPx: 74, width: 768, height: 112 });
  // roof terrace: glass balustrade, pergola, plunge pool, planters
  const ry = H + 0.14;
  const rg = 1.12;
  P.add('glass', 0, ry + rg / 2, D / 2 - 0.25, W - 0.6, rg, 0.05);
  P.add('glass', 0, ry + rg / 2, -(D / 2 - 0.25), W - 0.6, rg, 0.05);
  P.add('glass', W / 2 - 0.25, ry + rg / 2, 0, 0.05, rg, D - 0.6);
  P.add('glass', -(W / 2 - 0.25), ry + rg / 2, 0, 0.05, rg, D - 0.6);
  P.add('metal', 0, ry + rg + 0.03, D / 2 - 0.25, W - 0.56, 0.06, 0.1);
  P.add('metal', 0, ry + rg + 0.03, -(D / 2 - 0.25), W - 0.56, 0.06, 0.1);
  // plunge pool
  P.add('white', -W * 0.22, ry + 0.18, D * 0.12, 6.4, 0.36, 4.2);
  P.add('poolWater', -W * 0.22, ry + 0.32, D * 0.12, 5.7, 0.16, 3.5);
  P.add('neonTeal', -W * 0.22, ry + 0.16, D * 0.12 + 2.12, 6.0, 0.06, 0.05);
  // pergola
  const pgx = W * 0.18, pgz = -D * 0.14;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('trimDark', pgx + sx * 3.4, ry + 1.35, pgz + sz * 2.0, 0.2, 2.7, 0.2);
  for (let i = 0; i < 9; i++) P.add('trimDark', pgx - 3.6 + i * 0.9, ry + 2.74, pgz, 0.14, 0.12, 4.5);
  P.add('trimDark', pgx, ry + 2.86, pgz - 2.0, 7.5, 0.14, 0.2);
  P.add('trimDark', pgx, ry + 2.86, pgz + 2.0, 7.5, 0.14, 0.2);
  P.add('amberLight', pgx, ry + 2.62, pgz, 1.6, 0.06, 0.3);
  rooftopClutter(P, { hvac: 2, skip: [{ x: -W * 0.22, z: D * 0.12, rx: 3.6, rz: 2.4 }, { x: pgx, z: pgz, rx: 4.0, rz: 2.6 }], antennaP: 0.4 });
}

function buildConvenience(P) {
  const { W, D, FH, H, rnd } = P;
  buildSkeleton(P, { bandMat: 'metal' });
  const gH = FH;
  // --- street front (+Z): 24/7 glass storefront with warm interior glow
  P.fbox('storeGlow', 'front', 0, gH * 0.5 + 0.05, 0.03, W - 1.5, gH * 0.66, 0.04);
  // glazing bays left / right of the door
  for (const u of [-4.25, -1.75, 1.75, 4.25]) {
    P.fbox('metal', 'front', u, gH * 0.5 + 0.02, 0.05, 2.35, gH * 0.64, 0.08);
    P.fbox('glass', 'front', u, gH * 0.5 + 0.02, 0.11, 2.12, gH * 0.58, 0.05);
  }
  // door (centre)
  P.fbox('trimDark', 'front', 0, 1.42, 0.07, 1.55, 2.72, 0.12);
  P.fbox('glass', 'front', 0, 1.42, 0.15, 1.3, 2.5, 0.05);
  P.fbox('metal', 'front', 0.28, 1.42, 0.20, 0.07, 0.7, 0.07);
  // base kick plate
  P.fbox('trimDark', 'front', 0, 0.42, 0.05, W - 0.8, 0.5, 0.12);
  // --- blue glowing fascia sign: backing + emissive text + halo
  P.fbox('trimDark', 'front', 0, gH - 0.62, 0.14, W - 0.5, 1.15, 0.2);
  P.sign('24/7 VANTA MART', 0x2ea8ff, W - 1.3, 0.95, 0, gH - 0.62, D / 2 + 0.26, 0, { glow: 1.5, base: 0.95, boost: 1.2, fontPx: 92, width: 1024, height: 160 });
  P.glow(0x2ea8ff, W + 5, 4.4, 0, gH - 0.62, D / 2 + 0.34);
  P.fbox('neonBlue', 'front', 0, gH - 1.27, 0.12, W - 0.3, 0.1, 0.1);
  for (const sx of [-1, 1]) P.fbox('neonBlue', 'front', sx * (W / 2 - 0.28), gH * 0.5, 0.12, 0.12, gH * 0.86, 0.1);
  // side + rear windows (4-facade fenestration)
  for (const side of ['left', 'right']) {
    for (const u of [-2.6, 2.6]) {
      P.fbox('metal', side, u, gH * 0.52, 0.05, 2.6, gH * 0.5, 0.08);
      P.fbox('glass', side, u, gH * 0.52, 0.10, 2.35, gH * 0.44, 0.05);
      P.windows[side]++;
      if (rnd() < 0.8) { P.fbox('windowLight', side, u, gH * 0.52, 0.135, 2.2, gH * 0.4, 0.03); P.windows.lit++; }
    }
  }
  for (const u of [-3.6, 0, 3.6]) {
    P.fbox('metal', 'back', u, gH * 0.52, 0.05, 2.6, gH * 0.5, 0.08);
    P.fbox('glass', 'back', u, gH * 0.52, 0.10, 2.35, gH * 0.44, 0.05);
    P.windows.back++;
  }
  P.fbox('trimDark', 'back', 0, 1.3, 0.06, 1.4, 2.5, 0.1); // rear service door
  // roof: AC units + ice merchandiser outside + vending machine
  P.add('trimDark', 5.1, 0.95, D / 2 + 0.7, 1.1, 1.9, 0.85);
  P.add('neonBlue', 5.1, 1.45, D / 2 + 1.15, 0.8, 0.75, 0.05);
  P.add('white', -5.1, 0.95, D / 2 + 0.62, 0.95, 1.9, 0.7);
  P.add('neonTeal', -5.1, 1.3, D / 2 + 0.99, 0.62, 0.55, 0.04);
  rooftopClutter(P, { hvac: 2, antenna: false });
}

function buildRestaurant(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'metal' });
  fenestrate(P, P.root, { bayW: 3.8, startFloor: 1, litFrac: 0.62, glassMat: 'glass', frameMat: 'metal' });
  // ground floor dining-room glazing + interior glow
  P.fbox('storeGlow', 'front', 0, FH * 0.5 + 0.05, 0.03, W - 2.4, FH * 0.62, 0.04);
  for (const u of [-6.1, -3.05, 3.05, 6.1]) {
    P.fbox('metal', 'front', u, FH * 0.5 + 0.08, 0.06, 2.85, FH * 0.64, 0.08);
    P.fbox('glass', 'front', u, FH * 0.5 + 0.08, 0.11, 2.6, FH * 0.58, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.35, 0.08, 1.7, 2.6, 0.12);
  P.fbox('glass', 'front', 0, 1.35, 0.16, 1.45, 2.38, 0.05);
  // awning + string lights
  P.fbox('awning', 'front', 0, 3.32, 1.15, 14.2, 0.14, 2.15);
  P.fbox('trimDark', 'front', 0, 3.2, 2.22, 14.3, 0.2, 0.1);
  P.fbox('neonAmber', 'front', 0, 3.1, 2.24, 13.8, 0.06, 0.05);
  for (let i = 0; i < 13; i++) P.fbox('amberLight', 'front', -6.2 + i * 1.033, 3.03, 2.2, 0.13, 0.13, 0.13);
  // 2F balcony + planters + exterior string lights
  P.add('trimDark', 0, FH + 0.05, D / 2 + 0.66, W * 0.86, 0.16, 1.35);
  P.add('glass', 0, FH + 0.62, D / 2 + 1.3, W * 0.86 - 0.06, 0.94, 0.05);
  P.add('metal', 0, FH + 1.1, D / 2 + 1.3, W * 0.86, 0.06, 0.09);
  for (const sx of [-1, 1]) {
    P.add('glass', sx * (W * 0.43 - 0.03), FH + 0.62, D / 2 + 0.66, 0.05, 0.94, 1.3);
    P.add('planter', sx * (W * 0.34), FH + 0.36, D / 2 + 0.55, 1.7, 0.44, 0.5);
    P.add('green', sx * (W * 0.34), FH + 0.72, D / 2 + 0.55, 1.55, 0.42, 0.4);
  }
  for (let i = 0; i < 9; i++) P.add('amberLight', -6.4 + i * 1.6, FH + 0.95, D / 2 + 1.42, 0.12, 0.12, 0.12);
  // rooftop MIRAMAR sign + kitchen exhaust hood
  P.add('trimDark', 0, H + 1.0, D / 2 - 0.2, 8.4, 1.55, 0.22);
  P.sign('MIRAMAR', 0xff9a4d, 7.6, 1.15, 0, H + 1.0, D / 2 + 0.02, 0, { glow: 1.4, base: 0.9, boost: 1.1, fontPx: 92, width: 768, height: 128 });
  P.glow(0xff9a4d, 12, 4, 0, H + 1.0, D / 2 + 0.08);
  P.add('roofUnit', -W * 0.26, H + 0.14 + 0.9, -D * 0.18, 2.4, 1.8, 2.0, 0, '#7c838d');
  P.add('trimDark', -W * 0.26, H + 0.14 + 1.84, -D * 0.18, 1.7, 0.25, 1.3);
  rooftopClutter(P, { skip: [{ x: -W * 0.26, z: -D * 0.18, rx: 1.8, rz: 1.6 }] });
}

function buildPolice(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'metal' });
  fenestrate(P, P.root, { bayW: 3.5, startFloor: 1, litFrac: 0.34, glassMat: 'darkGlass', frameMat: 'metal' });
  // ground floor: lobby glazing + entrance
  P.fbox('storeGlow', 'front', 0, FH * 0.52, 0.03, W * 0.6, FH * 0.66, 0.04);
  for (const u of [-8.6, -4.3, 4.3, 8.6]) {
    P.fbox('metal', 'front', u, FH * 0.52, 0.06, 4.0, FH * 0.68, 0.08);
    P.fbox('darkGlass', 'front', u, FH * 0.52, 0.11, 3.7, FH * 0.6, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.55, 0.08, 3.5, 3.05, 0.12);
  P.fbox('glass', 'front', 0, 1.55, 0.16, 3.2, 2.8, 0.05);
  P.fbox('metal', 'front', 0.35, 1.5, 0.21, 0.08, 1.0, 0.07);
  P.fbox('metal', 'front', -0.35, 1.5, 0.21, 0.08, 1.0, 0.07);
  // --- full-width front canopy with blue light strip and VCPD sign
  const cy = FH - 0.3, cd = 4.4;
  P.add('trimDark', 0, cy, D / 2 + cd / 2 - 0.12, W * 0.68, 0.46, cd);
  P.add('white', 0, cy + 0.25, D / 2 + cd / 2 - 0.12, W * 0.7, 0.08, cd + 0.1);
  P.fbox('neonBlue', 'front', 0, cy - 0.05, cd - 0.02, W * 0.64, 0.12, 0.1);
  for (const sx of [-1, 1]) P.add('white', sx * W * 0.27, (cy - 0.23) / 2 + 0.3, D / 2 + cd - 0.55, 0.56, cy - 0.72, 0.56);
  P.sign('VCPD · 9TH PRECINCT', 0x3d7bff, 9.6, 1.12, 0, cy + 0.82, D / 2 + cd - 0.02, 0, { glow: 1.5, base: 0.95, boost: 1.2, fontPx: 84, width: 1024, height: 128 });
  P.add('trimDark', 0, cy + 0.84, D / 2 + cd - 0.12, 10.0, 1.3, 0.16);
  P.glow(0x3d7bff, 16, 3.8, 0, cy + 0.84, D / 2 + cd + 0.04);
  // big "POLICE" lettering above the canopy on the 1F band
  P.sign('POLICE', 0x3d7bff, 5.6, 0.72, 0, FH + 0.95, D / 2 + 0.26, 0, { glow: 1.2, base: 0.85, boost: 1.05, fontPx: 90, width: 512, height: 96 });
  // red / blue beacons on top of the canopy sign frame
  P.add('neonRed', -0.85, cy + 1.6, D / 2 + cd - 0.1, 1.0, 0.2, 0.3);
  P.add('neonBlue', 0.85, cy + 1.6, D / 2 + cd - 0.1, 1.0, 0.2, 0.3);
  P.add('trimDark', 0, cy + 1.54, D / 2 + cd - 0.1, 1.6, 0.12, 0.34);
  // blue vertical accent strips flanking the entrance
  for (const sx of [-1, 1]) P.fbox('neonBlue', 'front', sx * (W * 0.145), FH * 0.52, 0.12, 0.16, FH * 0.86, 0.1);
  P.fbox('neonBlue', 'front', 0, FH + 0.3, 0.14, W * 0.9, 0.12, 0.1);
  // rooftop radio mast + rooftop VCPD sign
  P.add('roofUnit', W * 0.3, H + 0.14 + 4.5, -D * 0.2, 0.2, 9.0, 0.2, 0, '#99a0aa');
  P.add('roofUnit', W * 0.3, H + 0.14 + 6.4, -D * 0.2, 1.5, 0.07, 0.07, 0, '#99a0aa');
  P.add('roofUnit', W * 0.3, H + 0.14 + 7.6, -D * 0.2, 1.1, 0.07, 0.07, 0, '#99a0aa');
  P.add('neonRed', W * 0.3, H + 0.14 + 9.1, -D * 0.2, 0.26, 0.26, 0.26);
  P.add('trimDark', 0, H + 1.15, D / 2 - 0.6, 7.4, 1.5, 0.22);
  P.sign('VCPD', 0x3d7bff, 6.6, 1.15, 0, H + 1.15, D / 2 - 0.46, 0, { glow: 1.2, base: 0.85, boost: 1.0, fontPx: 96, width: 512, height: 128 });
  P.glow(0x3d7bff, 11, 4, 0, H + 1.15, D / 2 - 0.4);
  rooftopClutter(P, { skip: [{ x: W * 0.3, z: -D * 0.2, rx: 1.2, rz: 1.2 }], hvac: 2 });
}

function buildHospital(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'white', pierMat: 'white' });
  fenestrate(P, P.root, { bayW: 3.4, startFloor: 1, litFrac: 0.52, glassMat: 'glass', frameMat: 'metal' });
  // ground: emergency department glazing
  P.fbox('storeGlow', 'front', 0, FH * 0.52, 0.03, W * 0.62, FH * 0.66, 0.04);
  for (const u of [-9.6, -4.9, 4.9, 9.6]) {
    P.fbox('metal', 'front', u, FH * 0.52, 0.06, 4.5, FH * 0.68, 0.08);
    P.fbox('glass', 'front', u, FH * 0.52, 0.11, 4.2, FH * 0.6, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.6, 0.08, 4.2, 3.15, 0.12);
  P.fbox('glass', 'front', 0, 1.6, 0.16, 3.9, 2.9, 0.05);
  // entrance canopy + teal strip + signs
  const cy = FH - 0.42, cd = 3.8;
  P.add('trimDark', 0, cy, D / 2 + cd / 2 - 0.1, W * 0.52, 0.3, cd);
  P.add('white', 0, cy + 0.18, D / 2 + cd / 2 - 0.1, W * 0.54, 0.06, cd + 0.08);
  P.fbox('neonTeal', 'front', 0, cy - 0.05, cd - 0.04, W * 0.5, 0.11, 0.1);
  for (const sx of [-1, 1]) P.add('metal', sx * W * 0.2, (cy - 0.15) / 2 + 0.3, D / 2 + cd - 0.5, 0.42, cy - 0.6, 0.42);
  P.sign('EMERGENCY', 0xff4a5a, 4.6, 0.62, 0, cy - 0.1, D / 2 + cd + 0.06, 0, { glow: 1.0, base: 0.95, boost: 1.1, fontPx: 78, width: 640, height: 96 });
  P.sign('+ BAYFRONT MEDICAL', 0x27d9e6, 11.0, 1.05, 0, FH + 0.62, D / 2 + 0.26, 0, { glow: 1.4, base: 0.9, boost: 1.15, fontPx: 82, width: 1024, height: 128 });
  P.glow(0x27d9e6, 17, 3.8, 0, FH + 0.62, D / 2 + 0.34);
  // rooftop illuminated cross on a signboard frame (emissive map)
  const bx = 0, bz = D / 2 - 4.2, by = H + 0.14 + 2.05;
  P.add('trimDark', bx, by - 0.1, bz, 5.4, 3.5, 0.42);
  P.add('white', bx, by - 0.1, bz + 0.02, 5.0, 3.1, 0.46);
  P.add('metal', bx - 1.8, H + 0.14 + 0.45, bz, 0.22, 0.9, 0.22);
  P.add('metal', bx + 1.8, H + 0.14 + 0.45, bz, 0.22, 0.9, 0.22);
  P.decal('cross', 2.9, 2.9, bx, by - 0.06, bz + 0.26, 0);
  P.glow(0xff5a6c, 8.5, 7.5, bx, by, bz + 0.34);
  P.decal('crossPlane', 1.5, 1.5, -W * 0.36, H - 1.1, D / 2 + 1.32, 0, { onTrim: true });
  // roof helipad mark + tanks
  P.add('trimDark', W * 0.26, H + 0.16, -D * 0.22, 5.6, 0.06, 5.6);
  P.add('white', W * 0.26, H + 0.2, -D * 0.22, 0.5, 0.03, 2.8);
  P.add('white', W * 0.26 - 0.9, H + 0.2, -D * 0.22, 0.5, 0.03, 2.8);
  P.add('white', W * 0.26 + 0.9, H + 0.2, -D * 0.22, 0.5, 0.03, 2.8);
  P.add('white', W * 0.26, H + 0.2, -D * 0.22, 2.3, 0.03, 0.5);
  rooftopClutter(P, { skip: [{ x: bx, z: bz, rx: 3.2, rz: 0.9 }, { x: W * 0.26, z: -D * 0.22, rx: 3.2, rz: 3.2 }], hvac: 3 });
}

function buildBank(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'metal', pierMat: 'darkConcrete' });
  fenestrate(P, P.root, { bayW: 4.4, startFloor: 1, litFrac: 0.3, glassMat: 'darkGlass', frameMat: 'gold' });
  // monumental columned portico (front)
  const colY0 = 0.62, colY1 = 2 * FH - 0.35, colH = colY1 - colY0, colYc = (colY0 + colY1) / 2;
  const colXs = [-W * 0.37, -W * 0.125, W * 0.125, W * 0.37];
  for (const cx of colXs) {
    P.add('stone', cx, colYc, D / 2 + 1.15, 0.95, colH, 0.95);
    P.add('gold', cx, colY1 + 0.1, D / 2 + 1.15, 1.28, 0.28, 1.28);
    P.add('gold', cx, colY0 - 0.02, D / 2 + 1.15, 1.22, 0.24, 1.22);
    P.add('stone', cx, colYc, D / 2 + 1.15, 0.7, colH * 0.96, 1.08); // fluting hint
  }
  // entablature over the columns with gold trim
  P.add('darkConcrete', 0, 2 * FH + 0.25, D / 2 + 0.7, W + 1.5, 0.6, 3.6);
  P.add('gold', 0, 2 * FH + 0.6, D / 2 + 0.7, W + 1.58, 0.12, 3.66);
  // 4 m tall entrance portal
  P.add('trimDark', 0, 2.12, D / 2 + 0.08, 4.9, 4.3, 0.2);
  P.add('gold', 0, 4.28, D / 2 + 0.14, 4.6, 0.24, 0.34);
  for (const sx of [-1, 1]) {
    P.add('gold', sx * 2.05, 2.12, D / 2 + 0.14, 0.26, 4.2, 0.34);
    P.add('darkGlass', sx * 1.0, 2.1, D / 2 + 0.18, 1.86, 3.86, 0.05);
    P.add('gold', sx * 0.3, 2.2, D / 2 + 0.26, 0.07, 1.2, 0.1);
    P.add('gold', sx * 0.55, 2.2, D / 2 + 0.26, 0.07, 1.2, 0.1);
  }
  P.fbox('storeGlow', 'front', 0, 2.1, 0.09, 3.7, 3.65, 0.03);
  P.add('gold', 0, 4.05, D / 2 + 0.2, 4.2, 0.1, 0.14);
  for (let s = 0; s < 3; s++) P.add('stone', 0, 0.08 + s * 0.155, D / 2 + 1.65 - s * 0.34, 7.6 - s * 0.55, 0.16, 1.5 - s * 0.3);
  // sign + gold diamond emblem
  P.add('trimDark', 0, 2 * FH + 1.85, D / 2 - 0.4, 10.6, 1.7, 0.24);
  P.sign('ATLANTIC TRUST', 0xf2c14e, 9.2, 1.15, 0, 2 * FH + 1.85, D / 2 - 0.27, 0, { glow: 1.3, base: 0.85, boost: 1.05, fontPx: 86, width: 1024, height: 128 });
  P.glow(0xf2c14e, 14, 4, 0, 2 * FH + 1.85, D / 2 - 0.2);
  // gold diamond emblem centred on the entablature below the signboard (kept clear of the text)
  P.add('gold', 0, 2 * FH + 0.3, D / 2 + 2.56, 0.95, 0.95, 0.14, Math.PI / 4);
  P.add('trimDark', 0, 2 * FH + 0.3, D / 2 + 2.6, 0.45, 0.45, 0.14, Math.PI / 4);
  // heavy roof cornice + gold line
  P.add('darkConcrete', 0, H - 0.35, 0, W + 0.9, 0.5, D + 0.9);
  P.add('gold', 0, H - 0.68, 0, W + 0.94, 0.08, D + 0.94);
  rooftopClutter(P, { hvac: 2 });
}

function buildGarage(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'metal' });
  fenestrate(P, P.root, { sides: ['back', 'left', 'right'], bayW: 4.6, startFloor: 1, litFrac: 0.45, glassMat: 'glass' });
  // 2F showroom band across the front
  P.fbox('storeGlow', 'front', 0, FH + FH * 0.54, 0.03, W * 0.76, FH * 0.56, 0.04);
  for (const u of [-7.2, 0, 7.2]) {
    P.fbox('metal', 'front', u, FH + FH * 0.54, 0.06, 6.6, FH * 0.62, 0.08);
    P.fbox('glass', 'front', u, FH + FH * 0.54, 0.11, 6.3, FH * 0.54, 0.05);
  }
  // two roll-up garage doors with slatted panels
  const doorW = 5.7, doorH = 3.5, slats = 8;
  for (const dx of [-5.6, 5.6]) {
    P.fbox('trimDark', 'front', dx, doorH / 2 + 0.1, 0.06, doorW + 0.5, doorH + 0.42, 0.16);
    for (let s = 0; s < slats; s++) {
      const sy = 0.34 + (s + 0.5) * (doorH - 0.3) / slats;
      P.fbox('rollDoor', 'front', dx, sy, 0.13, doorW, (doorH - 0.3) / slats - 0.08, 0.1, null, s % 2 ? 'rgb(150,156,166)' : 'rgb(176,182,192)');
    }
    P.fbox('neonAmber', 'front', dx, doorH + 0.42, 0.2, doorW, 0.09, 0.09);
  }
  // centre service bay: door + office window + sign
  P.fbox('trimDark', 'front', 0, 1.32, 0.08, 1.5, 2.55, 0.12);
  P.fbox('glass', 'front', 0, 1.45, 0.15, 1.24, 2.1, 0.05);
  P.fbox('glass', 'front', 0, FH + 0.5, 0.1, 3.0, 1.1, 0.05);
  // fascia sign + orange neon
  P.fbox('trimDark', 'front', 0, H - 0.55, 0.16, W - 1.8, 1.05, 0.22);
  P.sign('VICE CUSTOM GARAGE', 0xff7a2a, W - 2.6, 0.86, 0, H - 0.55, D / 2 + 0.3, 0, { glow: 1.4, base: 0.9, boost: 1.1, fontPx: 88, width: 1024, height: 128 });
  P.glow(0xff7a2a, W + 2, 4, 0, H - 0.55, D / 2 + 0.38);
  P.fbox('neonAmber', 'front', 0, H - 1.14, 0.14, W - 1.6, 0.1, 0.1);
  // tire rack & tool chest outside (visual only, kept close to the wall)
  for (let i = 0; i < 4; i++) P.add('trimDark', -10.2 + 0.3, 0.62 + i * 0.46, D / 2 + 0.34, 1.1, 0.42, 0.6);
  P.add('neonRed', 10.2, 1.05, D / 2 + 0.34, 1.4, 0.9, 0.55);
  rooftopClutter(P, { hvac: 3 });
}

function buildParking(P) {
  const { W, D, F, FH, H, rnd } = P;
  const lvlY = (k) => 0.15 + k * FH; // slab top of level k (k = 0..F)
  // --- open-deck parking structure: columns + decks + perimeter spandrels
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('concrete', sx * (W / 2 - 0.4), H / 2, sz * (D / 2 - 0.4), 0.8, H, 0.8);
  for (const u of [-W / 2 + 7.6, 0, W / 2 - 7.6]) for (const sz of [-1, 1]) P.add('concrete', u, H / 2, sz * (D / 2 - 0.35), 0.6, H, 0.6);
  for (const sz of [-D / 2 + 5.2, 0, D / 2 - 5.2]) for (const sx of [-1, 1]) P.add('concrete', sx * (W / 2 - 0.35), H / 2, sz, 0.6, H, 0.6);
  // decks
  for (let k = 0; k <= F; k++) P.add('concrete', 0, lvlY(k) - 0.16, 0, W, 0.32, D);
  // perimeter parapets / guard walls
  for (let k = 0; k <= F; k++) {
    const gy = lvlY(k) + 0.48;
    if (k > 0) {
      P.add('concrete', 0, gy, D / 2 - 0.1, W, 0.96, 0.2);
      P.add('concrete', 0, gy, -(D / 2 - 0.1), W, 0.96, 0.2);
    } else {
      // ground floor: front opening (drive-in) flanked by parapet strips
      const sideW = (W - 13) / 2;
      P.add('concrete', -(13 / 2 + sideW / 2), gy, D / 2 - 0.1, sideW, 0.96, 0.2);
      P.add('concrete', (13 / 2 + sideW / 2), gy, D / 2 - 0.1, sideW, 0.96, 0.2);
      P.add('concrete', 0, gy, -(D / 2 - 0.1), W, 0.96, 0.2);
    }
    P.add('concrete', W / 2 - 0.1, gy, 0, 0.2, 0.96, D);
    P.add('concrete', -(W / 2 - 0.1), gy, 0, 0.2, 0.96, D);
    // accent stripe on the front guard wall
    if (k > 0) { P.add('neonPurple', 0, gy + 0.5, D / 2 + 0.02, W - 0.4, 0.08, 0.06); P.add('trimDark', 0, gy - 0.46, D / 2 + 0.01, W, 0.12, 0.24); }
  }
  // glass lift tower (front-left corner)
  const lx = -W / 2 + 3.4, lz = D / 2 - 3.2;
  P.add('darkConcrete', lx, H / 2 + 1.1, lz, 3.6, H + 2.2, 3.6);
  P.add('glass', lx, H / 2 + 1.1, lz + 1.84, 2.8, H + 1.4, 0.08);
  P.add('glass', lx + 1.84, H / 2 + 1.1, lz, 0.08, H + 1.4, 2.8);
  // v2.8: stair / lift core — curtain windows with frames on all 4 faces (lit at night)
  fenestrate(P, { w: 3.6, d: 3.6, cx: lx, cz: lz }, { startFloor: 1, endFloor: F, bayW: 3.6, margin: 0.5, winWFrac: 0.7, winHFrac: 0.44, litFrac: 0.55, frameMat: 'metal', glassMat: 'darkGlass' });
  for (let k = 0; k <= F; k++) P.add('metal', lx, lvlY(k) + 0.2, lz + 1.92, 3.2, 0.18, 0.14);
  // parked cars (simple silhouettes, instanceColor tint variation)
  const carCols = ['#c0392b', '#2e5fa8', '#d8d8dc', '#e0a93a', '#3b3f46', '#2d8a6a'];
  for (let k = 1; k < F; k++) {
    const n = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const cx = (rnd() - 0.5) * (W - 12), cz = D / 2 - 3.4 + (rnd() - 0.5) * 1.0, tint = carCols[Math.floor(rnd() * carCols.length)];
      const y = lvlY(k) + 0.34;
      P.add('trimDark', cx, y + 0.16, cz, 4.2, 0.32, 1.78);
      P.add('carBody', cx, y + 0.58, cz, 4.3, 0.62, 1.82, 0, tint);
      P.add('carBody', cx - 0.15, y + 1.05, cz, 2.2, 0.52, 1.62, 0, tint);
      P.add('darkGlass', cx - 0.15, y + 1.07, cz, 2.05, 0.4, 1.68, 0, null);
      if (rnd() < 0.4) P.add('headPool', cx, y + 0.6, cz, 0.1, 0.1, 0.1, 0, null);
    }
  }
  // ground entrance: barrier arm + pay station + signage
  P.add('trimDark', 2.6, 1.45, D / 2 + 0.9, 0.9, 1.5, 0.6);
  P.add('neonTeal', 2.6, 1.72, D / 2 + 1.22, 0.62, 0.42, 0.04);
  P.add('neonAmber', 5.2, 1.15, D / 2 + 0.85, 5.0, 0.12, 0.12);
  P.add('trimDark', 2.75, 1.1, D / 2 + 0.85, 0.35, 1.25, 0.35);
  P.add('trimDark', 0, H + 1.35, D / 2 - 0.4, 11.4, 1.7, 0.24);
  P.sign('NOVA PARKING', 0x9b7bff, 10.2, 1.25, 0, H + 1.35, D / 2 - 0.27, 0, { glow: 1.4, base: 0.9, boost: 1.1, fontPx: 92, width: 1024, height: 128 });
  P.glow(0x9b7bff, 16, 4.4, 0, H + 1.35, D / 2 - 0.2);
  P.decal('signP', 2.6, 2.6, -W / 2 + 7.2, H + 1.95, D / 2 - 0.2, 0);
  // rooftop HVAC clusters (seeded)
  rooftopClutter(P, { hvac: 4, skip: [{ x: 0, z: D / 2 - 0.4, rx: 6.2, rz: 0.8 }], antennaP: 0.8 });
}

function buildOffice(P) {
  const { W, D, F, FH, H, rnd } = P;
  buildSkeleton(P, { bandMat: 'metal', pierMat: 'metal', bandH: 0.16 });
  const bays = fenestrate(P, P.root, { bayW: 2.9, startFloor: 1, litFrac: 0.36, winWFrac: 0.84, winHFrac: 0.72, glassMat: 'glass', frameMat: 'metal' });
  // full-height vertical mullion fins on all 4 facades
  for (const side of ['front', 'back', 'left', 'right']) {
    const b = bays[side]; const L = (side === 'front' || side === 'back') ? W : D;
    for (let i = 0; i <= b.n; i++) {
      const u = -b.span / 2 + i * b.sp;
      const edge = i === 0 || i === b.n;
      const fw = edge ? 0.72 : 0.24;
      P.fbox('metal', side, Math.max(-L / 2 + fw / 2, Math.min(L / 2 - fw / 2, u)), H / 2 + 0.5, edge ? 0.26 : 0.16, fw, H + 1.0, edge ? 0.52 : 0.34);
    }
  }
  // crown light band + mechanical penthouse + spire
  const cy = H + 0.82;
  P.add('crownCyan', 0, cy, D / 2 + 0.06, W + 0.5, 0.14, 0.12);
  P.add('crownCyan', 0, cy, -(D / 2 + 0.06), W + 0.5, 0.14, 0.12);
  P.add('crownCyan', W / 2 + 0.06, cy, 0, 0.12, 0.14, D + 0.5);
  P.add('crownCyan', -(W / 2 + 0.06), cy, 0, 0.12, 0.14, D + 0.5);
  P.add('darkConcrete', 0, H + 1.9, -0.6, W * 0.52, 3.2, D * 0.52);
  P.add('trimDark', 0, H + 3.56, -0.6, W * 0.56, 0.16, D * 0.56);
  P.add('crownCyan', 0, H + 3.66, -0.6, W * 0.5, 0.08, 0.1);
  P.add('metal', 0, H + 3.6 + 5.0, -0.6, 0.42, 10.0, 0.42);
  P.add('metal', 0, H + 3.6 + 11.0, -0.6, 0.16, 12.0, 0.16);
  P.add('neonRed', 0, H + 3.6 + 17.2, -0.6, 0.3, 0.3, 0.3);
  // ground floor entrance: lobby glazing + tall canopy + VANTA ONE sign
  P.fbox('storeGlow', 'front', 0, FH * 0.52, 0.03, W * 0.46, FH * 0.68, 0.04);
  for (const u of [-8.4, -2.8, 2.8, 8.4]) {
    P.fbox('metal', 'front', u, FH * 0.52, 0.06, 5.4, FH * 0.68, 0.08);
    P.fbox('glass', 'front', u, FH * 0.52, 0.11, 5.1, FH * 0.6, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.55, 0.08, 3.2, 3.0, 0.12);
  P.fbox('glass', 'front', 0, 1.55, 0.16, 2.9, 2.76, 0.05);
  const cyy = FH - 0.32, cdd = 3.7;
  P.add('trimDark', 0, cyy, D / 2 + cdd / 2 - 0.1, 10.5, 0.3, cdd);
  P.add('metal', 0, cyy + 0.18, D / 2 + cdd / 2 - 0.1, 10.7, 0.06, cdd + 0.08);
  P.fbox('crownCyan', 'front', 0, cyy - 0.03, cdd - 0.04, 10.1, 0.1, 0.1);
  for (const sx of [-1, 1]) P.add('metal', sx * 4.7, (cyy - 0.15) / 2 + 0.3, D / 2 + cdd - 0.45, 0.34, cyy - 0.55, 0.34);
  P.sign('VANTA ONE', 0x8fd7ff, 8.2, 1.0, 0, FH + 0.58, D / 2 + 0.26, 0, { glow: 1.4, base: 0.9, boost: 1.15, fontPx: 92, width: 768, height: 128 });
  P.glow(0x8fd7ff, 13, 3.6, 0, FH + 0.58, D / 2 + 0.34);
  // rooftop HVAC (seeded) on the tower roof
  rooftopClutter(P, { hvac: 4, skip: [{ x: 0, z: -0.6, rx: 7.0, rz: 4.8 }], antenna: false });
}

function buildSubway(P) {
  const { W, D, FH, H } = P;
  buildSkeleton(P, { bandMat: 'metal' });
  // --- vaulted glass barrel roof (stepped ribs)
  const rg = 'glass';
  P.add(rg, 0, H + 1.42, 0, W * 0.86, 0.14, 5.6);
  P.add(rg, 0, H + 0.92, 4.4, W * 0.86, 0.14, 3.2);
  P.add(rg, 0, H + 0.92, -4.4, W * 0.86, 0.14, 3.2);
  P.add(rg, 0, H + 0.42, 7.4, W * 0.86, 0.14, 3.0);
  P.add(rg, 0, H + 0.42, -7.4, W * 0.86, 0.14, 3.0);
  for (let x = -W * 0.42; x <= W * 0.42 + 0.01; x += 4.28) {
    P.add('metal', x, H + 1.44, 0, 0.3, 0.22, 5.8);
    P.add('metal', x, H + 0.94, 4.4, 0.3, 0.22, 3.3);
    P.add('metal', x, H + 0.94, -4.4, 0.3, 0.22, 3.3);
    P.add('metal', x, H + 0.44, 7.4, 0.3, 0.22, 3.1);
    P.add('metal', x, H + 0.44, -7.4, 0.3, 0.22, 3.1);
    P.add('metal', x, H + 0.9, 6.05, 0.3, 0.9, 0.16);
    P.add('metal', x, H + 0.9, -6.05, 0.3, 0.9, 0.16);
  }
  // --- front portal + concourse glow through glass
  P.fbox('storeGlow', 'front', 0, FH * 0.48, 0.03, 13.0, FH * 0.68, 0.04);
  for (const u of [-4.7, 0, 4.7]) {
    P.fbox('metal', 'front', u, FH * 0.47, 0.06, 4.5, FH * 0.7, 0.1);
    P.fbox('glass', 'front', u, FH * 0.47, 0.12, 4.2, FH * 0.62, 0.05);
  }
  for (const sx of [-1, 1]) {
    P.add('trimDark', sx * 7.6, FH * 0.47, D / 2 + 0.62, 0.6, FH * 0.95, 1.4);
    P.fbox('neonTeal', 'front', sx * 7.6, FH * 0.47, 0.12, 0.12, FH * 0.86, 0.08);
  }
  P.add('trimDark', 0, FH * 0.47 + FH * 0.5, D / 2 + 0.62, 15.8, 0.55, 1.5);
  P.fbox('neonTeal', 'front', 0, FH * 0.47 + FH * 0.5 - 0.02, 1.39, 15.2, 0.1, 0.1);
  // ticket machines + station clock
  for (const sx of [-1, 1]) {
    P.add('trimDark', sx * 9.3, 1.0, D / 2 + 0.62, 0.9, 1.75, 0.6);
    P.add('neonTeal', sx * 9.3, 1.32, D / 2 + 0.94, 0.62, 0.44, 0.04);
  }
  // sides & rear windows (4-facade fenestration)
  for (const side of ['left', 'right']) {
    for (const u of [-4.4, 0, 4.4]) {
      P.fbox('metal', side, u, FH * 0.5, 0.05, 3.6, FH * 0.58, 0.08);
      P.fbox('glass', side, u, FH * 0.5, 0.10, 3.3, FH * 0.5, 0.05);
      P.windows[side]++;
      P.fbox('windowLight', side, u, FH * 0.5, 0.135, 3.1, FH * 0.44, 0.03); P.windows.lit++;
    }
  }
  for (const u of [-9.5, -5.2, 5.2, 9.5]) {
    P.fbox('metal', 'back', u, FH * 0.5, 0.05, 3.4, FH * 0.58, 0.08);
    P.fbox('glass', 'back', u, FH * 0.5, 0.10, 3.1, FH * 0.5, 0.05);
    P.windows.back++;
  }
  P.fbox('trimDark', 'back', 0, 1.5, 0.07, 2.4, 2.9, 0.12);
  // signage: OCEAN DRIVE STATION + M metro roundel (sign raised above the portal beam)
  P.add('trimDark', 0, FH + 0.98, D / 2 - 0.3, 12.6, 1.45, 0.24);
  P.sign('OCEAN DRIVE STATION', 0x27f4ff, 11.4, 1.12, 0, FH + 0.98, D / 2 - 0.16, 0, { glow: 1.4, base: 0.9, boost: 1.15, fontPx: 82, width: 1024, height: 128 });
  P.glow(0x27f4ff, 17, 4.2, 0, FH + 0.98, D / 2 - 0.1);
  P.decal('signM', 2.3, 2.3, -11.6, FH + 1.0, D / 2 + 0.06, 0);
  P.add('trimDark', -11.6, FH * 0.5, D / 2 + 0.55, 0.3, FH, 0.3);
  P.glow(0x27f4ff, 5.5, 5.5, -11.6, FH + 1.0, D / 2 + 0.14);
  rooftopClutter(P, { hvac: 2, skip: [{ x: 0, z: 0, rx: W * 0.44, rz: D * 0.44 }], antenna: false });
}

function buildHotel(P) {
  const { W, D, F, FH, H, rnd } = P;
  // --- podium (2 floors full footprint) + set-back tower shaft
  const towerW = W - 2.6, towerD = D - 2.0, towerCZ = -0.4;
  // --- podium (2 floors, full footprint): custom low-rise skeleton — the set-back tower shaft is added separately
  const pH2 = 2 * FH;
  P.add('stone', 0, 0.3, 0, W + 0.44, 0.6, D + 0.44);
  P.add('white', 0, pH2 / 2, 0, W - 0.04, pH2, D - 0.04);
  P.add('roof', 0, pH2 + 0.07, 0, W + 0.26, 0.14, D + 0.26);
  P.add('white', 0, pH2 + 0.18, D / 2 + 0.03, W + 0.44, 0.36, 0.36);
  P.add('white', 0, pH2 + 0.18, -(D / 2 + 0.03), W + 0.44, 0.36, 0.36);
  P.add('white', W / 2 + 0.03, pH2 + 0.18, 0, 0.36, 0.36, D + 0.44);
  P.add('white', -(W / 2 + 0.03), pH2 + 0.18, 0, 0.36, 0.36, D + 0.44);
  for (const s of [1, -1]) {
    P.add('white', 0, FH, s * (D / 2 + 0.07), W + 0.32, 0.22, 0.2);
    P.add('champFin', 0, FH + 0.13, s * (D / 2 + 0.1), W + 0.36, 0.08, 0.16);
  }
  P.add('white', W / 2 + 0.07, FH, 0, 0.2, 0.22, D + 0.32);
  P.add('white', -(W / 2 + 0.07), FH, 0, 0.2, 0.22, D + 0.32);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('white', sx * (W / 2 - 0.32), pH2 / 2 + 0.15, sz * (D / 2 - 0.32), 0.66, pH2 - 0.3, 0.66);
  // set-back tower shaft
  P.add('white', 0, (2 * FH + H) / 2, towerCZ, towerW, H - 2 * FH, towerD);
  P.add('roof', 0, H + 0.08, towerCZ, towerW + 0.3, 0.14, towerD + 0.3);
  const th = 0.85, tt = 0.32;
  P.add('white', 0, H + th / 2, towerCZ + towerD / 2 + 0.03, towerW + 0.4, th, tt);
  P.add('white', 0, H + th / 2, towerCZ - towerD / 2 - 0.03, towerW + 0.4, th, tt);
  P.add('white', towerW / 2 + 0.03, H + th / 2, towerCZ, tt, th, towerD + 0.4);
  P.add('white', -towerW / 2 - 0.03, H + th / 2, towerCZ, tt, th, towerD + 0.4);
  const towerDims = { w: towerW, d: towerD, cx: 0, cz: towerCZ };
  const tb = fenestrate(P, towerDims, { bayW: 2.8, startFloor: 2, litFrac: 0.5, winWFrac: 0.72, winHFrac: 0.62, glassMat: 'glass', frameMat: 'champFin' });
  // podium windows (floor 0 & 1) on all sides
  const pb = fenestrate(P, P.root, { bayW: 3.6, startFloor: 0, endFloor: 2, litFrac: 0.55, winWFrac: 0.7, winHFrac: 0.62, glassMat: 'glass', frameMat: 'champFin',
    skip: (side, f) => side === 'front' && f === 0 });
  // --- vertical champagne mullion fins on the tower (4 facades)
  const towerTop = H + 1.1, towerBase = 2 * FH;
  for (const side of ['front', 'back', 'left', 'right']) {
    const b = tb[side];
    for (let i = 0; i <= b.n; i++) {
      const u = -b.span / 2 + i * b.sp;
      const edge = i === 0 || i === b.n;
      P.fboxD(towerDims, 'champFin', side, u, (towerBase + towerTop) / 2, edge ? 0.2 : 0.14, edge ? 0.56 : 0.18, towerTop - towerBase, edge ? 0.42 : 0.3);
    }
    // tower floor bands
    for (let f = 2; f < F; f++) {
      P.fboxD(towerDims, 'champFin', side, 0, f * FH, 0.05, (side === 'front' || side === 'back') ? towerW + 0.16 : towerD + 0.16, 0.1, 0.12);
    }
  }
  // --- guest balconies on the front face (alternating bays per floor)
  const fb = tb.front;
  for (let f = 2; f < F; f++) {
    for (let i = 0; i < fb.n; i++) {
      if ((i + f) % 3 === 0) continue;
      const u = -fb.span / 2 + (i + 0.5) * fb.sp;
      if (rnd() < 0.25) continue;
      const y = f * FH;
      P.add('white', u, y + 0.07, towerCZ + towerD / 2 + 0.5, fb.sp * 0.86, 0.14, 1.0);
      P.add('glass', u, y + 0.62, towerCZ + towerD / 2 + 0.98, fb.sp * 0.86 - 0.06, 0.9, 0.05);
      P.add('champFin', u, y + 1.1, towerCZ + towerD / 2 + 0.98, fb.sp * 0.9, 0.06, 0.08);
    }
  }
  // --- ground floor: grand lobby glazing, porte-cochère canopy, gold columns
  P.fbox('storeGlow', 'front', 0, FH * 0.5 + 0.02, 0.03, W * 0.56, FH * 0.68, 0.04);
  for (const u of [-8.4, 0, 8.4]) {
    P.fbox('champFin', 'front', u, FH * 0.5 + 0.05, 0.06, 7.6, FH * 0.72, 0.1);
    P.fbox('glass', 'front', u, FH * 0.5 + 0.05, 0.12, 7.24, FH * 0.64, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.62, 0.09, 3.4, 3.15, 0.12);
  P.fbox('glass', 'front', 0, 1.62, 0.17, 3.1, 2.9, 0.05);
  P.fbox('gold', 'front', 0.3, 1.6, 0.22, 0.08, 1.05, 0.07);
  P.fbox('gold', 'front', -0.3, 1.6, 0.22, 0.08, 1.05, 0.07);
  const cy = FH - 0.24, cd = 5.0;
  P.add('trimDark', 0, cy, D / 2 + cd / 2 - 0.1, 11.6, 0.34, cd);
  P.add('gold', 0, cy + 0.2, D / 2 + cd / 2 - 0.1, 11.8, 0.08, cd + 0.08);
  P.fbox('neonPink', 'front', 0, cy - 0.03, cd - 0.04, 11.0, 0.1, 0.1);
  for (const sx of [-1, 1]) { P.add('gold', sx * 5.2, (cy - 0.17) / 2 + 0.25, D / 2 + cd - 0.55, 0.42, cy - 0.6, 0.42); P.add('gold', sx * 5.2, cy + 0.26, D / 2 + cd - 0.55, 0.6, 0.12, 0.6); }
  // hotel sign stands ON TOP of the porte-cochère (raised above the canopy edge so the neon strip never crosses the text)
  P.add('trimDark', 0, cy + 0.72, D / 2 + cd - 0.1, 8.2, 1.06, 0.16);
  P.sign('THE VANTA HOTEL', 0xff4f8f, 7.8, 0.88, 0, cy + 0.72, D / 2 + cd + 0.0, 0, { glow: 1.2, base: 0.9, boost: 1.1, fontPx: 80, width: 1024, height: 112 });
  P.glow(0xff4f8f, 12, 3.2, 0, cy + 0.72, D / 2 + cd + 0.06);
  // --- rooftop: huge pink sign, neon strip, rooftop bar (pergola, planters, pool)
  P.add('trimDark', 0, H + 2.15, towerCZ + towerD / 2 - 0.4, 16.4, 2.7, 0.34);
  P.sign('THE VANTA HOTEL', 0xff4f8f, 15.2, 2.15, 0, H + 2.15, towerCZ + towerD / 2 - 0.2, 0, { glow: 1.8, base: 0.95, boost: 1.25, fontPx: 120, width: 1024, height: 160 });
  P.glow(0xff4f8f, 22, 6.5, 0, H + 2.15, towerCZ + towerD / 2 - 0.12);
  for (const sx of [-1, 1]) P.add('metal', sx * 7.2, H + 0.14 + 0.6, towerCZ + towerD / 2 - 0.4, 0.22, 1.2, 0.22);
  P.add('neonPink', 0, H + 0.82, towerCZ + towerD / 2 + 0.08, towerW + 0.3, 0.12, 0.1);
  P.add('neonPink', 0, H + 0.82, towerCZ - towerD / 2 - 0.08, towerW + 0.3, 0.12, 0.1);
  // rooftop terrace glass balustrade sits along the podium edge (pry = 2·FH + 0.14)
  const pry = 2 * FH + 0.14;
  P.add('glass', 0, pry + 0.56, D / 2 - 0.2, W - 0.5, 1.05, 0.05);
  P.add('glass', 0, pry + 0.56, -(D / 2 - 0.2), W - 0.5, 1.05, 0.05);
  P.add('glass', W / 2 - 0.2, pry + 0.56, 0, 0.05, 1.05, D - 0.5);
  P.add('glass', -(W / 2 - 0.2), pry + 0.56, 0, 0.05, 1.05, D - 0.5);
  for (const sx of [-1, 1]) {
    P.add('planter', sx * (W / 2 - 2.6), pry + 0.34, D / 2 - 1.4, 2.8, 0.5, 0.6);
    P.add('green', sx * (W / 2 - 2.6), pry + 0.7, D / 2 - 1.4, 2.6, 0.46, 0.46);
    P.add('amberLight', sx * (W / 2 - 2.6), pry + 1.15, D / 2 - 1.4, 0.2, 0.2, 0.2);
  }
  // rooftop bar / pool on tower roof
  const ry = H + 0.15;
  P.add('white', -towerW * 0.24, ry + 0.18, towerCZ - towerD * 0.16, 5.6, 0.36, 3.4);
  P.add('poolWater', -towerW * 0.24, ry + 0.32, towerCZ - towerD * 0.16, 5.0, 0.16, 2.8);
  for (let i = 0; i < 6; i++) P.add('amberLight', towerW * 0.1 + i * 0.9, ry + 2.2, towerCZ + towerD * 0.1, 0.12, 0.12, 0.12);
  for (const sx of [-1, 1]) P.add('trimDark', towerW * 0.32 + sx * 1.8, ry + 1.1, towerCZ + towerD * 0.1, 0.16, 2.2, 0.16);
  for (let i = 0; i < 5; i++) P.add('trimDark', towerW * 0.32 - 1.9 + i * 0.95, ry + 2.26, towerCZ + towerD * 0.1, 0.12, 0.1, 3.4);
  rooftopClutter(P, { hvac: 3, skip: [{ x: 0, z: towerCZ + towerD / 2 - 0.4, rx: 8.2, rz: 0.9 }, { x: -towerW * 0.24, z: towerCZ - towerD * 0.16, rx: 3.2, rz: 2.0 }, { x: towerW * 0.32, z: towerCZ + towerD * 0.1, rx: 2.4, rz: 2.0 }], antennaP: 0.5 });
}

const BUILDERS = {
  apartment: buildApartment, luxury: buildLuxury, convenience: buildConvenience, restaurant: buildRestaurant,
  police: buildPolice, hospital: buildHospital, bank: buildBank, garage: buildGarage, parking: buildParking,
  office: buildOffice, subway: buildSubway, hotel: buildHotel,
};

// spec signs for parking / subway (canvas)
function makeSpecialSignTexture(kind) {
  const c = document.createElement('canvas');
  if (kind === 'signM') {
    c.width = c.height = 256; const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(6,14,24,0.92)'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#27f4ff'; g.lineWidth = 14; g.shadowColor = '#27f4ff'; g.shadowBlur = 24; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 10; g.fillStyle = '#f2fdff'; g.font = '900 150px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M', 128, 136);
  } else {
    c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(12,8,28,0.92)'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#9b7bff'; g.lineWidth = 12; g.shadowColor = '#9b7bff'; g.shadowBlur = 22; g.strokeRect(10, 10, 236, 236);
    g.shadowBlur = 12; g.fillStyle = '#f4f0ff'; g.font = '900 190px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 128, 144);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- build parts for one building
export function buildParts(type, options = {}) {
  if (type === 'skyscraper') return buildSkyscraperParts(options);
  const P = new Parts(type, options, options.seed);
  (BUILDERS[type] || buildApartment)(P);
  return P;
}

// ---------------------------------------------------------------- SKYSCRAPER DISTRICT generator (Brickell-style supertalls)
// seed-driven procedural modeling: wide low podium (lobby + canopy + curtain-wall showrooms) · 2-3 stepped setback
// tiers · vertical fins/mullions · 45° chamfered corners · crown LED · antenna/spire · helipad (H) · rooftop HVAC.
const SKY_NEON_KEYS = ['crownCyan', 'neonPink', 'neonPurple', 'neonTeal', 'neonAmber', 'neonBlue'];
function buildSkyscraperParts(ent) {
  const FH = ent.floorHeight || 3.6;
  const F = ent.floors || 40;
  const seed = (ent.seed || 1) >>> 0;
  const style = { wall: 'curtain', glass: 'glass', width: ent.podiumW, depth: ent.podiumD, defaultFloors: F, floorHeight: FH, bayW: 3.2, band: 'metal', sign: { text: ent.name, color: 0x6fe3ff }, accent: 0x6fe3ff, lit: 0.42 };
  const P = new Parts('skyscraper', { width: ent.podiumW, depth: ent.podiumD, floors: F, floorHeight: FH }, seed, style);
  const rnd = P.rnd;
  const { W, D, H } = P; // podium footprint (W×D) and total height H
  const pw = W, pd = D;
  const pFloors = ent.podiumFloors || 2;
  const pH = ent.podiumHeight || pFloors * FH;
  const T = ent.width || Math.round(pw * 0.64), Td = ent.depth || Math.round(pd * 0.68);
  const tiers = ent.tiers || [0.6, 0.25, 0.15];
  const neonKey = SKY_NEON_KEYS[seed % SKY_NEON_KEYS.length];
  const accentHex = { crownCyan: 0x7ae8ff, neonPink: 0xff5fa8, neonPurple: 0xa688ff, neonTeal: 0x3ff0ff, neonAmber: 0xffb050, neonBlue: 0x4cb8ff }[neonKey];
  // ============ 1) wide low podium (lobby + canopy + curtain-wall showroom)
  P.add('curtain', 0, pH / 2, 0, pw - 0.06, pH, pd - 0.06);
  P.add('stone', 0, 0.35, 0, pw + 0.5, 0.7, pd + 0.5);
  P.add('metal', 0, pH + 0.14, 0, pw + 0.5, 0.28, pd + 0.5);
  P.add('roof', 0, pH + 0.3, 0, pw - 1.0, 0.06, pd - 1.0);
  // podium roof glass balustrade (4 sides)
  P.add('glass', 0, pH + 0.85, pd / 2 - 0.45, pw - 0.9, 1.0, 0.06);
  P.add('glass', 0, pH + 0.85, -(pd / 2 - 0.45), pw - 0.9, 1.0, 0.06);
  P.add('glass', pw / 2 - 0.45, pH + 0.85, 0, 0.06, 1.0, pd - 0.9);
  P.add('glass', -(pw / 2 - 0.45), pH + 0.85, 0, 0.06, 1.0, pd - 0.9);
  // podium upper floor windows on all 4 sides (floor 1 .. pFloors-1)
  fenestrate(P, P.root, { bayW: 4.6, startFloor: 1, endFloor: pFloors, litFrac: 0.55, winWFrac: 0.78, winHFrac: 0.6, glassMat: 'glass', frameMat: 'metal' });
  // podium ground floor showroom glazing (sides & rear) + street-front lobby
  fenestrate(P, P.root, { sides: ['back', 'left', 'right'], bayW: 4.6, startFloor: 0, endFloor: 1, litFrac: 0.6, winWFrac: 0.8, winHFrac: 0.62, glassMat: 'glass', frameMat: 'metal', margin: 1.4 });
  P.fbox('storeGlow', 'front', 0, FH * 0.48, 0.03, pw * 0.58, FH * 0.66, 0.04);
  for (const u of [-pw * 0.33, -pw * 0.2, pw * 0.2, pw * 0.33]) {
    P.fbox('metal', 'front', u, FH * 0.48, 0.06, 3.9, FH * 0.68, 0.09);
    P.fbox('glass', 'front', u, FH * 0.48, 0.11, 3.62, FH * 0.6, 0.05);
  }
  P.fbox('trimDark', 'front', 0, 1.6, 0.08, 3.6, 3.1, 0.12);
  P.fbox('glass', 'front', 0, 1.6, 0.16, 3.3, 2.86, 0.05);
  P.fbox('metal', 'front', 0.35, 1.55, 0.21, 0.08, 1.05, 0.07);
  P.fbox('metal', 'front', -0.35, 1.55, 0.21, 0.08, 1.05, 0.07);
  // podium columns + entrance canopy with LED edge + tower-name sign
  for (const sx of [-1, 1]) P.add('stone', sx * pw * 0.36, FH * 0.5, pd / 2 + 0.55, 0.8, FH, 0.8);
  const cy = FH - 0.28, cd = 4.6;
  P.add('trimDark', 0, cy, pd / 2 + cd / 2 - 0.1, pw * 0.82, 0.34, cd);
  P.add('metal', 0, cy + 0.2, pd / 2 + cd / 2 - 0.1, pw * 0.84, 0.07, cd + 0.08);
  P.fbox(neonKey, 'front', 0, cy - 0.03, cd - 0.02, pw * 0.78, 0.11, 0.1);
  for (const sx of [-1, 1]) P.add('metal', sx * pw * 0.34, (cy - 0.15) / 2 + 0.3, pd / 2 + cd - 0.5, 0.4, cy - 0.55, 0.4);
  P.sign(ent.name || 'VANTA TOWER', accentHex, Math.min(pw * 0.62, 13.5), 1.15, 0, cy + 0.84, pd / 2 + cd - 0.02, 0, { glow: 1.4, base: 0.9, boost: 1.15, fontPx: 86, width: 1024, height: 128 });
  P.add('trimDark', 0, cy + 0.86, pd / 2 + cd - 0.12, Math.min(pw * 0.66, 14.0), 1.34, 0.16);
  P.glow(accentHex, Math.min(pw * 0.9, 19), 4.2, 0, cy + 0.86, pd / 2 + cd + 0.04);
  // ============ 2) stepped setback tower body (2-3 tiers)
  const towerFloors = F - pFloors;
  const shapes = tiers.length >= 3 ? [1, 0.8, 0.56] : (tiers.length === 2 ? [1, 0.68] : [1]);
  let y = pH;
  let acc = 0;
  const roofLevels = [];
  let topTw = T, topTd = Td;
  for (let ti = 0; ti < tiers.length; ti++) {
    const nF = ti === tiers.length - 1 ? Math.max(1, towerFloors - acc) : Math.max(1, Math.round(towerFloors * tiers[ti]));
    const th = nF * FH;
    const tw = Math.max(9, Math.round(T * shapes[ti])), td = Math.max(9, Math.round(Td * shapes[ti]));
    const dims = { w: tw, d: td, cx: 0, cz: 0 };
    const yc = y + th / 2;
    P.add('curtain', 0, yc, 0, tw - 0.04, th, td - 0.04);
    // 45° chamfered corner points
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('metal', sx * (tw / 2 - 0.32), yc, sz * (td / 2 - 0.32), 1.0, th, 1.0, Math.PI / 4);
    // fenestration on all 4 tiers faces
    const b = fenestrate(P, dims, { bayW: 3.0, startFloor: 0, endFloor: nF, baseY: y, litFrac: 0.44, winWFrac: 0.8, winHFrac: 0.68, glassMat: 'glass', frameMat: 'metal', margin: 0.9 });
    // vertical fins + spandrel bands on all 4 sides
    for (const side of ['front', 'back', 'left', 'right']) {
      const bb = b[side]; const L = (side === 'front' || side === 'back') ? tw : td;
      for (let i = 0; i <= bb.n; i++) {
        const u = -bb.span / 2 + i * bb.sp; const edge = i === 0 || i === bb.n;
        P.fboxD(dims, 'metal', side, u, yc, edge ? 0.2 : 0.13, edge ? 0.52 : 0.18, th, edge ? 0.42 : 0.3);
      }
      for (let f = 1; f <= nF; f++) P.fboxD(dims, 'metal', side, 0, y + f * FH, 0.05, L + 0.1, 0.16, 0.13);
      // corner LED accent spine on the top tier's front corners
      if (ti === tiers.length - 1) P.fboxD(dims, neonKey, side, (side === 'front' || side === 'back') ? -(tw / 2 - 0.75) : -(td / 2 - 0.75), y + th * 0.62, 0.17, 0.14, th * 0.74, 0.1);
    }
    // roof cap for this tier
    P.add('roof', 0, y + th + 0.05, 0, tw + 0.24, 0.12, td + 0.24);
    roofLevels.push({ y: y + th + 0.11, w: tw, d: td });
    // LED crown around the tier top
    const cL = ti === tiers.length - 1 ? 0.2 : 0.12;
    P.add(neonKey, 0, y + th - 0.06, td / 2 + 0.1, tw + 0.2, cL, 0.12);
    P.add(neonKey, 0, y + th - 0.06, -(td / 2 + 0.1), tw + 0.2, cL, 0.12);
    P.add(neonKey, tw / 2 + 0.1, y + th - 0.06, 0, 0.12, cL, td + 0.2);
    P.add(neonKey, -(tw / 2 + 0.1), y + th - 0.06, 0, 0.12, cL, td + 0.2);
    P.glow(accentHex, tw + 7, 5.2, 0, y + th, td / 2 + 0.4);
    y += th; acc += nF; topTw = tw; topTd = td;
  }
  const topY = roofLevels[roofLevels.length - 1].y;
  // ============ 3) rooftop kit: spire / antenna, helipad (H), mechanical penthouse, seeded HVAC
  const hasSpire = rnd() < 0.62, hasPad = rnd() < 0.5;
  if (hasPad) {
    const px = 0, pz = 0, py = topY + 0.07;
    const padW = Math.min(topTw - 3, 9.5);
    P.add('trimDark', px, py, pz, padW, 0.14, padW);
    P.add('neonAmber', px - padW / 2 + 0.3, py + 0.1, pz - padW / 2 + 0.3, 0.26, 0.14, 0.26);
    P.add('neonAmber', px + padW / 2 - 0.3, py + 0.1, pz + padW / 2 - 0.3, 0.26, 0.14, 0.26);
    P.add('white', px - 1.0, py + 0.12, pz, 0.36, 0.04, 3.0);
    P.add('white', px + 1.0, py + 0.12, pz, 0.36, 0.04, 3.0);
    P.add('white', px, py + 0.12, pz, 2.36, 0.04, 0.36);
    P.add('neonTeal', px, py + 0.12, pz + padW / 2 - 0.5, padW * 0.5, 0.05, 0.08);
  } else {
    P.add('trimDark', 0, topY + 1.1, 0, Math.min(topTw * 0.5, 6.5), 2.2, Math.min(topTd * 0.5, 5.0));
    P.add('metal', 0, topY + 2.24, 0, Math.min(topTw * 0.52, 6.8), 0.1, Math.min(topTd * 0.52, 5.3));
  }
  if (hasSpire) {
    const spH = 9 + rnd() * 8, spX = hasPad ? topTw * 0.26 : 0, spZ = hasPad ? -topTd * 0.26 : 0;
    P.add('metal', spX, topY + spH / 2, spZ, 0.46, spH, 0.46);
    P.add('metal', spX, topY + spH + 3.5, spZ, 0.18, 9.0, 0.18);
    P.add('neonRed', spX, topY + spH + 8.2, spZ, 0.32, 0.32, 0.32);
    P.add('metal', spX, topY + spH * 0.72, spZ, 1.8, 0.1, 0.1);
  }
  // seeded HVAC on podium roof ring + setback roofs
  const hvacCount = 6 + Math.floor(rnd() * 4);
  const grey = (b) => { const g = Math.round(clamp01(b + (rnd() - 0.5) * 0.12) * 255); return `rgb(${g},${g + 3},${g + 9})`; };
  let placedH = 0;
  for (let tries = 0; tries < 60 && placedH < hvacCount; tries++) {
    const ring = tries < 40;
    let x, z, yy;
    if (ring) {
      // podium roof ring: outside the tower footprint, inside the balustrade
      const side = Math.floor(rnd() * 4), u = (rnd() - 0.5) * 2 * (pw / 2 - 3), v = (Td / 2 + 2.2 + rnd() * (pd / 2 - Td / 2 - 3.4));
      if (side === 0) { x = u; z = v; } else if (side === 1) { x = u; z = -v; } else { x = (T / 2 + 2.2 + rnd() * (pw / 2 - T / 2 - 3.4)) * (side === 2 ? 1 : -1); z = (rnd() - 0.5) * 2 * (pd / 2 - 3); }
      if (Math.abs(x) < T / 2 + 1.6 && Math.abs(z) < Td / 2 + 1.6) continue;
      yy = pH + 0.36;
    } else {
      const rl = roofLevels[Math.floor(rnd() * Math.max(1, roofLevels.length - 1))];
      const lim = Math.min(rl.w, rl.d) / 2 - 1.8; if (lim < 1) continue;
      x = (rnd() - 0.5) * 2 * lim; z = (rnd() - 0.5) * 2 * lim; yy = rl.y;
    }
    const sc = 0.85 + rnd() * 0.45, sw = 2.0 * sc, sd = 1.4 * (0.85 + rnd() * 0.45), sh = 0.8 + rnd() * 0.45;
    const ry = (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.3;
    P.add('roofUnit', x, yy + sh / 2, z, sw, sh, sd, ry, grey(0.6));
    P.add('trimDark', x, yy + sh + 0.04, z, sw * 0.72, 0.07, sd * 0.72, ry);
    placedH++;
  }
  return P;
}

// ---------------------------------------------------------------- geometry merge (per-material BoxGeometry merge)
// Equivalent of BufferGeometryUtils.mergeGeometries for unit boxes: plain transform + UV proportional to metres ÷ tile.
const UNIT_N = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  return { pos: g.attributes.position.array, nor: g.attributes.normal.array, uv: g.attributes.uv.array, count: g.attributes.position.count };
})();
function matTile(matKey, mat) {
  const t = matTile.cache;
  if (t.has(matKey)) return t.get(matKey);
  let tile = null;
  if (TEX && mat.map) {
    for (const k of Object.keys(TEX)) if (TEX[k].map === mat.map) { tile = TEX[k].tile; break; }
  }
  t.set(matKey, tile); return tile;
}
matTile.cache = new Map();

export function mergeGeometries(boxes, matKey, mat) {
  const tile = matTile(matKey, mat);
  const n = boxes.length, vc = n * UNIT_N.count;
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const up = UNIT_N.pos, un = UNIT_N.nor, uu = UNIT_N.uv;
  let o3 = 0, o2 = 0;
  for (let b = 0; b < n; b++) {
    const [x, y, z, sx, sy, sz, ry] = boxes[b];
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);
    for (let i = 0; i < UNIT_N.count; i++) {
      const lx = up[i * 3] * sx, ly = up[i * 3 + 1] * sy, lz = up[i * 3 + 2] * sz;
      pos[o3] = x + c * lx + s * lz; pos[o3 + 1] = y + ly; pos[o3 + 2] = z - s * lx + c * lz;
      const nx = un[i * 3], ny = un[i * 3 + 1], nz = un[i * 3 + 2];
      nor[o3] = c * nx + s * nz; nor[o3 + 1] = ny; nor[o3 + 2] = -s * nx + c * nz;
      o3 += 3;
      let u = uu[i * 2], v = uu[i * 2 + 1];
      if (tile) {
        const ax = Math.abs(nx), ay = Math.abs(ny);
        const U = ax > 0.5 ? sz : sx;
        const V = ay > 0.5 ? sz : sy;
        if (matKey === 'windowLight') { u = u * 0.5 + ((b & 1) ? 0.5 : 0); v = v; } // 2×1 emissive atlas: warm / cool
        u = u * U / tile[0]; v = v * V / tile[1];
      }
      uv[o2] = u; uv[o2 + 1] = v; o2 += 2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

// ---------------------------------------------------------------- sign / decal meshes (canvas textures, emissive map bonus)
const signTexCache = new Map();
function signMaterial(text, color, opts = {}) {
  const key = text + '|' + color + '|' + JSON.stringify(opts);
  if (signTexCache.has(key)) return signTexCache.get(key).mat;
  const tex = makeSignTexture(text, color, { width: opts.width || 768, height: opts.height || 128, fontPx: opts.fontPx || 76, panel: opts.panel !== false });
  const mat = new THREE.MeshStandardMaterial({
    map: tex, color: 0x9aa0aa, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opts.base ?? 0.85,
    transparent: true, depthWrite: false, toneMapped: false, roughness: 0.5, metalness: 0.0, side: THREE.DoubleSide,
  });
  nightRuntime.emitters.push({ mat, base: opts.base ?? 0.85, boost: opts.boost ?? 1.1 });
  signTexCache.set(key, { mat, tex });
  return mat;
}

function buildSignMesh(s, pos3 = null) {
  const mat = signMaterial(s.text, s.color, s.opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
  m.position.set(s.x + (pos3 ? pos3.x : 0), s.y + (pos3 ? pos3.y : 0), s.z + (pos3 ? pos3.z : 0));
  m.rotation.y = s.ry || 0;
  m.renderOrder = 5; m.castShadow = false; m.receiveShadow = false;
  return m;
}

function buildDecalMesh(d) {
  let mat;
  if (d.kind === 'cross' || d.kind === 'crossPlane') mat = MAT.crossEmissive;
  else {
    if (!buildDecalMesh.cache) buildDecalMesh.cache = {};
    const kind = d.kind;
    if (!buildDecalMesh.cache[kind]) {
      buildDecalMesh.cache[kind] = new THREE.MeshBasicMaterial({ map: makeSpecialSignTexture(kind), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    }
    mat = buildDecalMesh.cache[kind];
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), mat);
  m.position.set(d.x, d.y, d.z); m.rotation.y = d.ry || 0;
  m.renderOrder = 5; m.castShadow = false; m.receiveShadow = false;
  if (d.kind === 'cross') m.userData.crossPlane = true;
  else m.userData.crossPlane = d.kind === 'crossPlane';
  return m;
}

// ---------------------------------------------------------------- standalone create(type, opts) → THREE.Group (merged geometry)
export function create(type, options = {}) {
  ensureMaterials();
  const P = buildParts(type, options);
  const group = new THREE.Group(); group.name = `vanta-building-${type}`;
  const meshes = [];
  for (const [matKey, boxes] of P.mat) {
    const mat = MAT[matKey]; if (!mat) continue;
    const geo = mergeGeometries(boxes, matKey, mat);
    const mesh = new THREE.Mesh(geo, mat);
    const emissiveOnly = matKey === 'windowLight';
    mesh.castShadow = !(matKey === 'glass' || emissiveOnly || matKey === 'storeGlow');
    mesh.receiveShadow = !emissiveOnly;
    mesh.name = `${type}-${matKey}`;
    if (emissiveOnly) { mesh.visible = nightRuntime.value > 0.03; nightRuntime.windowTargets.push(mesh); }
    group.add(mesh); meshes.push(mesh);
  }
  for (const s of P.signs) group.add(buildSignMesh(s));
  for (const d of P.decals) group.add(buildDecalMesh(d));
  const geo = new THREE.Group(); geo.name = `${type}-glow-planes`;
  group.add(geo);
  group.userData = {
    vantaBuilding: true, type, width: P.W, depth: P.D, floors: P.F, floorHeight: P.FH, height: P.H,
    windows: { ...P.windows }, boxCount: P.boxCount, materials: [...P.mat.keys()], meshes: meshes.length,
    merged: true, signs: P.signs.map((s) => s.text), glows: P.glows.length,
    hasTransmission: false,
  };
  return group;
}

// ---------------------------------------------------------------- GPU instancing: one InstancedMesh per material for many buildings
// instanced UVs: scale UV by instance world size (metres ÷ tile) in the vertex shader.
function applyInstancedUvScale(mat, tile, paneAtlas = false) {
  if (!tile && !paneAtlas) return;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uInstUvTile = { value: tile ? new THREE.Vector2(tile[0], tile[1]) : new THREE.Vector2(0, 0) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uInstUvTile;\n' + (paneAtlas ? 'attribute float aPaneOffset;' : ''))
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_INSTANCING
          float iSX = length(instanceMatrix[0].xyz);
          float iSY = length(instanceMatrix[1].xyz);
          float iSZ = length(instanceMatrix[2].xyz);
          float iU = abs(normal.x) > 0.5 ? iSZ : iSX;
          float iV = abs(normal.y) > 0.5 ? iSZ : iSY;
          vec2 uvS = uInstUvTile.x > 0.0 ? vec2(iU, iV) / uInstUvTile : vec2(1.0);
          #ifdef USE_MAP
            vMapUv *= uvS;
          #endif
          #ifdef USE_EMISSIVEMAP
            ${paneAtlas ? 'vEmissiveMapUv.x = vEmissiveMapUv.x * 0.5 + aPaneOffset;' : 'vEmissiveMapUv *= uvS;'}
          #endif
          #ifdef USE_BUMPMAP
            vBumpMapUv *= uvS;
          #endif
          #ifdef USE_ROUGHNESSMAP
            vRoughnessMapUv *= uvS;
          #endif
          #ifdef USE_METALNESSMAP
            vMetalnessMapUv *= uvS;
          #endif
        #endif
      `);
  };
  mat.customProgramCacheKey = () => 'vantaInstUv_v28_' + (tile ? tile[0] + '_' + tile[1] : '0') + (paneAtlas ? '_pane' : '');
  mat.needsUpdate = true;
}

export function createInstanced(entries) {
  ensureMaterials();
  const group = new THREE.Group(); group.name = 'vantaBuildingsStrip';
  const batch = new Map(); // matKey → { matrices:[], colors:[], panes:[] }
  const signs = [], decals = [], glows = [];
  const buildingMeta = [];
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
  const tintCol = new THREE.Color();
  for (const ent of entries) {
    const P = buildParts(ent.type, ent);
    const ex = ent.x || 0, ey = ent.y || 0, ez = ent.z || 0, ery = ent.ry || 0;
    const ec = Math.cos(ery), es = Math.sin(ery);
    for (const [matKey, boxes] of P.mat) {
      let b = batch.get(matKey); if (!b) { b = { matrices: [], colors: [], panes: [] }; batch.set(matKey, b); }
      for (const bx of boxes) {
        const [x, y, z, sx, sy, sz, ry, tint] = bx;
        const wx = ex + ec * x + es * z, wz = ez - es * x + ec * z, wy = ey + y;
        _p.set(wx, wy, wz); _e.set(0, ery + (ry || 0), 0); _q.setFromEuler(_e); _s.set(sx, sy, sz);
        _m.compose(_p, _q, _s);
        b.matrices.push(_m.clone());
        if (tint) { tintCol.set(tint); b.colors.push(tintCol.clone()); } else b.colors.push(null);
        if (matKey === 'windowLight') b.panes.push((b.panes.length % 3 === 0) ? 0.5 : 0);
      }
    }
    for (const s of P.signs) {
      const wx = ex + ec * s.x + es * s.z, wz = ez - es * s.x + ec * s.z;
      signs.push({ ...s, x: wx, y: ey + s.y, z: wz, ry: (s.ry || 0) + ery });
    }
    for (const d of P.decals) {
      const wx = ex + ec * d.x + es * d.z, wz = ez - es * d.x + ec * d.z;
      decals.push({ ...d, x: wx, y: ey + d.y, z: wz, ry: (d.ry || 0) + ery });
    }
    for (const g of P.glows) {
      const wx = ex + ec * g.x + es * g.z, wz = ez - es * g.x + ec * g.z;
      glows.push({ ...g, x: wx, y: ey + g.y, z: wz, ry: (g.ry || 0) + ery });
    }
    buildingMeta.push({
      id: ent.id || `strip-${ent.type}`, type: ent.type, x: ex, y: ey, z: ez, ry: ery,
      width: P.W, depth: P.D, floors: P.F, floorHeight: P.FH, height: P.H,
      boxCount: P.boxCount, windows: { ...P.windows }, materials: [...P.mat.keys()],
      signs: P.signs.map((s) => s.text), collisionId: ent.collisionId || null,
    });
  }
  // --- build one InstancedMesh per material
  const meshes = {};
  let totalInstances = 0, instancedMeshCount = 0;
  for (const [matKey, b] of batch) {
    const mat = MAT[matKey]; if (!mat) continue;
    const count = b.matrices.length; if (!count) continue;
    const geo = UNIT_BOX.clone();
    const hasColor = b.colors.some((c) => c);
    const meshMat = mat;
    // materials with textures need proportional UVs for instanced boxes
    const tile = matTile(matKey, mat);
    const needsPaneAttr = matKey === 'windowLight';
    if (needsPaneAttr) {
      const arr = new Float32Array(count); for (let i = 0; i < count; i++) arr[i] = b.panes[i];
      geo.setAttribute('aPaneOffset', new THREE.InstancedBufferAttribute(arr, 1));
    }
    if (!mat.userData._instUvHooked && (tile || needsPaneAttr)) {
      // hook UV scaling once (if same material is used both instanced & merged this stays valid)
      applyInstancedUvScale(mat, tile, needsPaneAttr);
      mat.userData._instUvHooked = true;
    }
    const im = new THREE.InstancedMesh(geo, meshMat, count);
    im.name = `stripInst-${matKey}`;
    for (let i = 0; i < count; i++) {
      im.setMatrixAt(i, b.matrices[i]);
      if (hasColor && b.colors[i]) im.setColorAt(i, b.colors[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    const emissiveOnly = matKey === 'windowLight';
    im.castShadow = !(matKey === 'glass' || emissiveOnly || matKey === 'storeGlow' || matKey === 'neonBlue' || matKey === 'neonRed' || matKey === 'neonTeal' || matKey === 'neonPink' || matKey === 'neonAmber' || matKey === 'neonPurple' || matKey === 'crownCyan' || matKey === 'amberLight');
    im.receiveShadow = !emissiveOnly;
    im.frustumCulled = true;
    im.computeBoundingSphere();
    if (emissiveOnly) { im.visible = nightRuntime.value > 0.03; nightRuntime.windowTargets.push(im); }
    if (matKey === 'storeGlow') nightRuntime.storeTargets.push(im);
    group.add(im);
    meshes[matKey] = im; totalInstances += count; instancedMeshCount++;
  }
  // --- signs (canvas planes, emissive-mapped standard material)
  for (const s of signs) { const m = buildSignMesh(s); m.userData.signText = s.text; group.add(m); }
  for (const d of decals) { const m = buildDecalMesh(d); group.add(m); }
  // --- additive halo glows: ONE InstancedMesh with per-instance colour & night-driven opacity
  let glowMesh = null;
  if (glows.length) {
    const gt = ensureGlowTex();
    const gm = new THREE.MeshBasicMaterial({ map: gt, color: 0xffffff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const gg = new THREE.PlaneGeometry(1, 1);
    glowMesh = new THREE.InstancedMesh(gg, gm, glows.length);
    glowMesh.name = 'stripInst-signGlow';
    glowMesh.renderOrder = 3; glowMesh.castShadow = false; glowMesh.receiveShadow = false; glowMesh.frustumCulled = false;
    glowMesh.userData.noReflect = false;
    const c = new THREE.Color();
    glows.forEach((g, i) => {
      _p.set(g.x, g.y, g.z); _e.set(0, g.ry || 0, 0); _q.setFromEuler(_e); _s.set(g.w, g.h, 1);
      _m.compose(_p, _q, _s); glowMesh.setMatrixAt(i, _m);
      c.setHex(g.color); glowMesh.setColorAt(i, c);
    });
    glowMesh.instanceMatrix.needsUpdate = true;
    if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;
    group.add(glowMesh);
    nightRuntime.glowTargets.push(glowMesh);
    nightRuntime.glowMat = gm;
  }
  const stats = {
    type: 'VantaBuildingsStrip', buildings: buildingMeta.length,
    instancedMeshes: instancedMeshCount + (glowMesh ? 1 : 0),
    buildingInstancedMeshes: instancedMeshCount,
    totalInstances: totalInstances + glows.length,
    boxInstances: totalInstances, glowInstances: glows.length,
    perMaterial: Object.fromEntries(Object.keys(meshes).map((k) => [k, meshes[k].count])),
    signMeshes: signs.length, decalMeshes: decals.length, glowInstancesCount: glows.length,
    drawCalls: instancedMeshCount + (glowMesh ? 1 : 0) + signs.length + decals.length,
    transmission: 0,
  };
  group.userData = { vantaBuildingsStrip: true, stats, buildings: buildingMeta };
  setNight(nightRuntime.value);
  return { group, meshes, glowMesh, stats, buildings: buildingMeta };
}

// ---------------------------------------------------------------- GameClock night factor → lit windows / signs / emissive
export function setNight(f) {
  const n = clamp01(Number(f) || 0);
  nightRuntime.value = n;
  const k = sstep(0.04, 0.42, n);
  if (MAT) {
    MAT.windowLight.emissiveIntensity = k * 2.4;
    MAT.storeGlow.emissiveIntensity = 0.55 + k * 1.3;
    MAT.crossEmissive.emissiveIntensity = 0.8 + k * 1.6;
  }
  for (const e of nightRuntime.emitters) e.mat.emissiveIntensity = e.base + e.boost * k;
  for (const ne of nightRuntime.neons) ne.mat.color.copy(ne.day).lerp(ne.night, k);
  for (const t of nightRuntime.windowTargets) t.visible = k > 0.02;
  if (nightRuntime.glowMat) nightRuntime.glowMat.opacity = 0.12 + 0.64 * k;
  if (glowTex) glowTex.needsUpdate = false;
  return n;
}
export function getNight() { return nightRuntime.value; }

export function info() {
  return {
    night: +nightRuntime.value.toFixed(3),
    windowTargets: nightRuntime.windowTargets.length,
    emitters: nightRuntime.emitters.length,
    neons: nightRuntime.neons.length,
    glowTargets: nightRuntime.glowTargets.length,
    styles: BUILDING_TYPES.length,
  };
}

export function createSkyscraperDistrict(entries) { return createInstanced(entries); }

export const VantaBuildings = {
  get materials() { ensureMaterials(); return MAT; },
  styles: BUILDING_STYLES,
  types: BUILDING_TYPES,
  create,
  createInstanced,
  createSkyscraperDistrict,
  buildParts,
  mergeGeometries,
  setNight,
  getNight,
  info,
  get textures() { ensureMaterials(); return TEX; },
  get emissiveMaps() { ensureMaterials(); return EMIT; },
};
export default VantaBuildings;
