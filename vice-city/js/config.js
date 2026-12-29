// SUNSET VICE — shared configuration constants

export const WORLD = {
  ROAD_HALF: 8,
  XS: [-180, -120, -60, 0, 60, 120, 180],
  ZS: [-150, -90, -30, 30, 90, 150],
  SLAB_Y: 0.15,
  SIDEWALK_INNER: 4,
  BOARDWALK: { x0: -212, x1: -192, z0: -178, z1: 178, top: 0.12 },
  SAND: { x0: -276, x1: -212, z0: -190, z1: 190 },
  PIER: { x0: -336, x1: -212, z0: -4.5, z1: 4.5, top: 0.45 },
  CITY_LIMIT: { xMin: -192, xMax: 192, zMin: -162, zMax: 162 },
  DOWNTOWN: { xMin: 196, xMax: 336, zMin: -150, zMax: 150, slabY: 0.15, plaza: { x: 282, z: 0 } },
  GARAGE_BLOCK: { i: 3, j: 2 },
  GARAGE_BUILDING: { x: 40.75, z: -5, hw: 6.75, hd: 7, h: 7.5 },
  GARAGE_DROP: { x: 29, z: -6, r: 5.6 },
  SPAWN_PLAYER: { x: -171.4, z: 8.0, yaw: -Math.PI / 2 },
  SUN_DIR: [-0.92, 0.135, 0.12],
  ROAD_MARK_Y: 0.025,
  PLAYER_HEIGHT: 1.82,
  AI_LANE: 3.4,
  PARK_LANE: 6.2,
  CITY_BOUNDS: {
    // polygon is handled in code; these are rough extents for the minimap
    xMin: -338, xMax: 336, zMin: -190, zMax: 190,
  },
};

export const VEHICLE_DEFS = {
  sedan: {
    id: 'sedan', name: 'SEDAN', kr: '스포티 세단', cls: 'SPORT SEDAN',
    length: 4.62, width: 1.90, height: 1.30, wheelR: 0.335, wheelbase: 2.82, track: 1.58,
    accel: 13.8, brake: 27, maxSpeed: 39, nitroMax: 52, reverseMax: 11,
    grip: 5.0, driftGrip: 1.25, steer: 2.85, steerHigh: 1.50, mass: 1.05,
    defaultColor: 0x1f5fbf, accent: 0x9fd0ff, glow: 0x2f8bff,
  },
  suv: {
    id: 'suv', name: 'SUV', kr: '오프로드 SUV', cls: 'OFF-ROAD SUV',
    length: 4.88, width: 2.06, height: 1.86, wheelR: 0.43, wheelbase: 2.95, track: 1.72,
    accel: 11.6, brake: 25, maxSpeed: 32, nitroMax: 42, reverseMax: 10,
    grip: 4.6, driftGrip: 1.35, steer: 2.50, steerHigh: 1.35, mass: 1.36,
    defaultColor: 0x7a7f87, accent: 0xd7dde6, glow: 0xfff0c8,
  },
  pickup: {
    id: 'pickup', name: 'PICKUP', kr: '오프로드 픽업', cls: 'UTILITY PICKUP',
    length: 5.25, width: 2.02, height: 1.84, wheelR: 0.41, wheelbase: 3.25, track: 1.70,
    accel: 12.2, brake: 24, maxSpeed: 34, nitroMax: 44, reverseMax: 10,
    grip: 4.4, driftGrip: 1.20, steer: 2.45, steerHigh: 1.30, mass: 1.30,
    defaultColor: 0xe8611a, accent: 0x14151a, glow: 0xff8a3a,
  },
  van: {
    id: 'van', name: 'VAN', kr: '카고 밴', cls: 'CARGO VAN',
    length: 5.55, width: 2.08, height: 2.22, wheelR: 0.37, wheelbase: 3.35, track: 1.74,
    accel: 10.2, brake: 23, maxSpeed: 28, nitroMax: 38, reverseMax: 9,
    grip: 4.2, driftGrip: 1.40, steer: 2.30, steerHigh: 1.25, mass: 1.52,
    defaultColor: 0x3b3e46, accent: 0xc7ccd6, glow: 0xffe2a8,
  },
  police: {
    id: 'police', name: 'POLICE', kr: 'POLICE 세단', cls: 'POLICE CRUISER',
    length: 4.74, width: 1.95, height: 1.46, wheelR: 0.355, wheelbase: 2.86, track: 1.60,
    accel: 14.2, brake: 27, maxSpeed: 41, nitroMax: 48, reverseMax: 10,
    grip: 5.0, driftGrip: 1.30, steer: 2.75, steerHigh: 1.45, mass: 1.12,
    defaultColor: 0xf2f4f7, accent: 0x141821, glow: 0x4f8dff,
  },
  taxi: {
    id: 'taxi', name: 'TAXI', kr: '옐로우 택시', cls: 'CITY TAXI',
    length: 4.64, width: 1.90, height: 1.46, wheelR: 0.345, wheelbase: 2.82, track: 1.58,
    accel: 12.0, brake: 25, maxSpeed: 34, nitroMax: 44, reverseMax: 10,
    grip: 4.7, driftGrip: 1.20, steer: 2.80, steerHigh: 1.50, mass: 1.06,
    defaultColor: 0xffc21a, accent: 0x16171d, glow: 0xffe08a,
  },
  moto: {
    id: 'moto', name: 'MOTORCYCLE', kr: '스포츠 바이크', cls: 'SPORT BIKE', bike: true,
    length: 2.22, width: 0.78, height: 1.18, wheelR: 0.34, wheelbase: 1.48, track: 0.30,
    accel: 17.5, brake: 30, maxSpeed: 49, nitroMax: 62, reverseMax: 4,
    grip: 6.0, driftGrip: 1.60, steer: 3.20, steerHigh: 1.70, mass: 0.62,
    defaultColor: 0x1b1c20, accent: 0xd9242c, glow: 0xff3048,
  },
  supercar: {
    id: 'supercar', name: 'SUPERCAR', kr: '오렌지 슈퍼카', cls: 'SUPERCAR',
    length: 4.62, width: 2.02, height: 1.02, wheelR: 0.345, wheelbase: 2.78, track: 1.68,
    accel: 16.8, brake: 30, maxSpeed: 45, nitroMax: 60, reverseMax: 11,
    grip: 5.8, driftGrip: 1.15, steer: 3.00, steerHigh: 1.60, mass: 1.00,
    defaultColor: 0xff6a1a, accent: 0x14151a, glow: 0xff7a2a,
  },
};
export const VEHICLE_LIST = ['sedan', 'suv', 'pickup', 'van', 'police', 'taxi', 'moto', 'supercar'];

export const QUALITY_PRESETS = {
  low: { id: 'low', label: 'LOW', pixelRatio: 0.8, shadows: false, shadowSize: 1024, shadowHalf: 50, glow: 0.55, particleScale: 0.5, fogNear: 0.0022, water: 0, npcs: 28, towersHigh: 0 },
  medium: { id: 'medium', label: 'MEDIUM', pixelRatio: 1.0, shadows: true, shadowSize: 2048, shadowHalf: 58, glow: 0.85, particleScale: 0.75, fogNear: 0.0018, water: 1, npcs: 50, towersHigh: 8 },
  high: { id: 'high', label: 'HIGH', pixelRatio: 1.5, shadows: true, shadowSize: 2048, shadowHalf: 64, glow: 1.0, particleScale: 1.0, fogNear: 0.00155, water: 1, npcs: 75, towersHigh: 99 },
  ultra: { id: 'ultra', label: 'ULTRA', pixelRatio: 2.0, shadows: true, shadowSize: 4096, shadowHalf: 64, glow: 1.25, particleScale: 1.35, fogNear: 0.00135, water: 2, npcs: 100, towersHigh: 99 },
};

export const MISSION_DEFS = {
  race: {
    id: 'race', name: '체크포인트 레이스', tag: 'TIME ATTACK',
    desc: '네온 링을 순서대로 통과해 제한 시간 안에 코스를 완주하세요.',
    marker: { x: -120, z: 30 }, color: 0x27f4ff, reward: 1500, time: 55,
    checkpoints: [
      { x: -120, z: -30, axis: 'z' },
      { x: -120, z: -90, axis: 'z' },
      { x: -60, z: -90, axis: 'x' },
      { x: 0, z: -90, axis: 'x' },
      { x: 0, z: -30, axis: 'z' },
      { x: 0, z: 30, axis: 'z' },
      { x: -60, z: 30, axis: 'x' },
      { x: -120, z: 30, axis: 'x' },
    ],
  },
  survive: {
    id: 'survive', name: '경찰 추격 생존', tag: 'SURVIVE',
    desc: '수배 ★3 상태로 40초 동안 경찰을 따돌리세요. 차가 멈추면 체포됩니다.',
    marker: { x: 0, z: -30 }, color: 0xff4d9e, reward: 2500, time: 40,
  },
  recover: {
    id: 'recover', name: '차량 회수', tag: 'RECOVER',
    desc: '지정된 차량을 탈취해 차고(또는 차고 마커)로 배달하세요.',
    marker: { x: 60, z: 30 }, color: 0xffd84d, reward: 2000, time: 150,
    targetSpawn: { x: 66.2, z: 18, yaw: 0 },
  },
};

export const PAINTS = [
  { name: '네온 틸', hex: '#14e0d0', color: 0x14e0d0 },
  { name: '핫 핑크', hex: '#ff3ea8', color: 0xff3ea8 },
  { name: '썬셋 오렌지', hex: '#ff6a2a', color: 0xff6a2a },
  { name: '일렉트릭 퍼플', hex: '#8a4dff', color: 0x8a4dff },
  { name: '아이스 화이트', hex: '#f2f4ff', color: 0xf2f4ff },
  { name: '미드나잇 블랙', hex: '#161826', color: 0x161826 },
];

export const PRICES = { paint: 250, summon: 300, startCash: 1200 };

export const AI_LOOP_BLOCKS = [
  { i: 0, j: 1 },
  { i: 2, j: 1 },
  { i: 4, j: 0 },
  { i: 1, j: 3 },
  { i: 4, j: 3 },
];

export const NEON_SIGN_WORDS = [
  'HOTEL', 'OCEAN', 'NEON', 'VICE', 'CLUB', 'PALMS', 'SUNSET', 'ARCADE',
  'MOTEL', 'DINER', 'CASINO', 'DRIVE', 'WAVES', 'CORAL', 'TIKI', 'STARLITE',
  'FLAMINGO', 'SEA BREEZE', 'NIGHT', 'RIVIERA',
];

export const SAFE_HEADING = (h) => {
  // normalize helper documented for callers
  while (h > Math.PI) h -= Math.PI * 2;
  while (h < -Math.PI) h += Math.PI * 2;
  return h;
};

// VANTA — AN OPEN WORLD EXPERIENCE cast (7 characters from the studio poster)
export const CAST = [
  { id: 'danny',   slug: '01-danny',   name: 'Daniel "Danny" Miller', role: 'FRIEND',         quote: "Bro, let's roll.",       img: 'assets/cast/danny.jpg',   color: '#ff7a59', trigger: '체크포인트 레이스 · 메인 스토리 CH.1' },
  { id: 'sophia',  slug: '02-sophia',  name: 'Sophia Martinez',       role: 'KEY ALLY',       quote: "I've got your back.",    img: 'assets/cast/sophia.jpg',  color: '#ff4f8f', trigger: '차량 회수 · 메인 스토리 CH.2' },
  { id: 'bradley', slug: '03-bradley', name: 'Bradley Harris',        role: 'RIVAL',          quote: "You're finished.",       img: 'assets/cast/bradley.jpg', color: '#ffb347', trigger: '레이스 라이벌 · 배신 CH.3' },
  { id: 'victor',  slug: '04-victor',  name: 'Victor Moretti',        role: 'MAIN VILLAIN',   quote: 'This city... is mine.',  img: 'assets/cast/victor.jpg',  color: '#b06bff', trigger: '경찰 추격 생존 · 최종 결정 CH.5' },
  { id: 'emma',    slug: '05-emma',    name: 'Emma Wilson',           role: 'CIVILIAN',       quote: 'Please... help me.',     img: 'assets/cast/emma.jpg',    color: '#ffd166', trigger: '보행자 근접 · 도움 이벤트' },
  { id: 'ryan',    slug: '06-ryan',    name: 'Officer Ryan Davis',    role: 'POLICE OFFICER', quote: 'Stop right there!',      img: 'assets/cast/ryan.jpg',    color: '#4f8dff', trigger: '수배 ★ 상승 · 진실 추적 CH.4' },
  { id: 'lucas',   slug: '07-lucas',   name: 'Lucas Taylor',          role: 'SHOP EMPLOYEE',  quote: 'Anything else?',         img: 'assets/cast/lucas.jpg',   color: '#42d6a4', trigger: '24/7 상점 · 생활/상점 탭' },
];

// 6-expression studio sheet grid order: neutral, smile, angry / surprised, determined, worried
export const EXPRESSION_KEYS = ['neutral', 'smile', 'angry', 'surprised', 'determined', 'worried'];
export const EXPRESSIONS = EXPRESSION_KEYS;
export const EXPRESSION_KR = { neutral: '무표정', smile: '미소', angry: '분노', surprised: '놀람', determined: '결의', worried: '걱정' };
