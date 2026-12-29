// VANTA v2 — Real-Time World Simulation (8 managers)
// RealTimeManager · GameClock · SeasonManager · WeatherManager · SolarSystem · LightingManager · NPCScheduleManager · EnvironmentManager
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, QUALITY_PRESETS } from './config.js';
import { makePuddleMask } from './textures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;

export const MIAMI = { lat: 25.76, lon: -80.19, name: 'Miami, FL' };

export const SEASONS = {
  spring: {
    id: 'spring', label: '봄', months: [3, 4, 5], temp: [22, 28], humidity: 62, rainChance: 0.14, daylight: 12.5,
    foliage: 0x9fe07a, tint: 0.35, snow: 0,
    weights: { CLEAR: 46, CLOUDY: 22, RAIN: 14, HEAVY_RAIN: 5, THUNDERSTORM: 4, FOG: 4, STRONG_WIND: 3, TROPICAL_STORM: 2 },
  },
  summer: {
    id: 'summer', label: '여름', months: [6, 7, 8], temp: [29, 34], humidity: 78, rainChance: 0.24, daylight: 13.6,
    foliage: 0x3fae4f, tint: 0.65, snow: 0,
    weights: { CLEAR: 32, CLOUDY: 18, RAIN: 16, HEAVY_RAIN: 10, THUNDERSTORM: 12, FOG: 2, STRONG_WIND: 2, TROPICAL_STORM: 8 },
  },
  autumn: {
    id: 'autumn', label: '가을', months: [9, 10, 11], temp: [22, 27], humidity: 66, rainChance: 0.16, daylight: 11.4,
    foliage: 0xd9a441, tint: 0.8, snow: 0,
    weights: { CLEAR: 42, CLOUDY: 22, RAIN: 15, HEAVY_RAIN: 5, THUNDERSTORM: 4, FOG: 5, STRONG_WIND: 4, TROPICAL_STORM: 3 },
  },
  winter: {
    id: 'winter', label: '겨울', months: [12, 1, 2], temp: [18, 24], humidity: 58, rainChance: 0.10, daylight: 10.5,
    foliage: 0x6fb68a, tint: 0.15, snow: 0,
    weights: { CLEAR: 54, CLOUDY: 20, RAIN: 10, HEAVY_RAIN: 3, THUNDERSTORM: 2, FOG: 7, STRONG_WIND: 4, TROPICAL_STORM: 0 },
  },
};

export const WEATHERS = {
  CLEAR:         { id: 'CLEAR', label: '맑음', icon: '☀', overcast: 0.02, wetness: 0.0, wind: 0.15, rain: 0.0, storm: 0.0, fogAdd: 0.0, lightning: false, tempDelta: 1.0 },
  CLOUDY:        { id: 'CLOUDY', label: '흐림', icon: '☁', overcast: 0.55, wetness: 0.05, wind: 0.30, rain: 0.0, storm: 0.0, fogAdd: 0.0002, lightning: false, tempDelta: -1.0 },
  RAIN:          { id: 'RAIN', label: '비', icon: '🌧', overcast: 0.82, wetness: 0.72, wind: 0.40, rain: 0.55, storm: 0.0, fogAdd: 0.0006, lightning: false, tempDelta: -2.0 },
  HEAVY_RAIN:    { id: 'HEAVY_RAIN', label: '강한 비', icon: '🌧', overcast: 0.92, wetness: 0.95, wind: 0.55, rain: 1.0, storm: 0.15, fogAdd: 0.0010, lightning: false, tempDelta: -3.0 },
  THUNDERSTORM:  { id: 'THUNDERSTORM', label: '천둥번개', icon: '⛈', overcast: 0.97, wetness: 1.0, wind: 0.80, rain: 0.92, storm: 0.45, fogAdd: 0.0011, lightning: true, tempDelta: -4.0 },
  FOG:           { id: 'FOG', label: '안개', icon: '🌫', overcast: 0.68, wetness: 0.38, wind: 0.10, rain: 0.0, storm: 0.0, fogAdd: 0.0032, lightning: false, tempDelta: -1.5 },
  STRONG_WIND:   { id: 'STRONG_WIND', label: '강풍', icon: '💨', overcast: 0.40, wetness: 0.10, wind: 1.0, rain: 0.0, storm: 0.10, fogAdd: 0.0003, lightning: false, tempDelta: -1.5 },
  TROPICAL_STORM:{ id: 'TROPICAL_STORM', label: '열대성 폭풍', icon: '🌀', overcast: 1.0, wetness: 1.0, wind: 1.28, rain: 1.0, storm: 0.85, fogAdd: 0.0016, lightning: true, tempDelta: -4.5 },
};
export const WEATHER_LIST = Object.keys(WEATHERS);

const STORES = [
  { id: 'store', name: '24/7 CONVENIENCE', kr: '24/7 편의점', open: 0, close: 24, always: true, category: 'store' },
  { id: 'hospital', name: 'BAYFRONT MEDICAL', kr: '베이프론트 병원', open: 0, close: 24, always: true, category: 'medical' },
  { id: 'police', name: 'VCPD 9TH PRECINCT', kr: 'VCPD 경찰서', open: 0, close: 24, always: true, category: 'police' },
  { id: 'gas', name: 'SUNSET FUEL', kr: '선셋 주유소', open: 0, close: 24, always: true, category: 'gas' },
  { id: 'hotel', name: 'THE VANTA HOTEL', kr: '더 반타 호텔', open: 0, close: 24, always: true, category: 'hotel' },
  { id: 'apartment', name: 'OCEAN PALMS APT', kr: '오션 팜스 아파트', open: 0, close: 24, always: true, category: 'residential' },
  { id: 'villa', name: 'COCONUT GROVE VILLA', kr: '코코넛 그로브 빌라', open: 0, close: 24, always: true, category: 'residential' },
  { id: 'parking', name: 'MULTI-LEVEL PARKING', kr: '다층 주차장', open: 0, close: 24, always: true, category: 'parking' },
  { id: 'subway', name: 'OCEAN DRIVE STATION', kr: '오션 드라이브역', open: 5, close: 24, always: false, category: 'transit' },
  { id: 'restaurant', name: 'MIRAMAR RESTAURANT', kr: '미라마 레스토랑', open: 11, close: 23, always: false, category: 'food' },
  { id: 'bank', name: 'ATLANTIC TRUST BANK', kr: '애틀랜틱 은행', open: 9, close: 17, always: false, category: 'bank' },
  { id: 'autoshop', name: 'VICE CUSTOM AUTO', kr: '바이스 커스텀 정비소', open: 9, close: 19, always: false, category: 'auto' },
  { id: 'office', name: 'VANTA ONE OFFICE', kr: '반타 원 오피스', open: 8, close: 20, always: false, category: 'office' },
  { id: 'downtown_mall', name: 'DOWNTOWN MALL', kr: '다운타운 몰', open: 10, close: 22, always: false, category: 'shopping' },
  { id: 'downtown_park', name: 'VANTA CENTRAL PARK', kr: '반타 중앙공원', open: 6, close: 22, always: false, category: 'park' },
];

const MOON_NAMES = [
  ['New Moon', '삭'], ['Waxing Crescent', '초승달'], ['First Quarter', '상현달'], ['Waxing Gibbous', '차오르는 달'],
  ['Full Moon', '보름달'], ['Waning Gibbous', '기우는 달'], ['Last Quarter', '하현달'], ['Waning Crescent', '그믐달'],
];

function dayOfYear(d) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / 86400000);
}
function normHour(h) { h = h % 24; if (h < 0) h += 24; return h; }
function fmtHour(h) {
  h = normHour(h);
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  const carry = mm === 60 ? 1 : 0;
  return `${String((hh + carry) % 24).padStart(2, '0')}:${String(carry ? 0 : mm).padStart(2, '0')}`;
}

// NOAA / USNO sunrise & sunset in Miami local clock hours for the given local calendar date
function computeSunTimes(date) {
  const N = dayOfYear(date);
  const lat = MIAMI.lat, lon = MIAMI.lon;
  const lngHour = lon / 15;
  function timeFor(isSunrise) {
    const t = N + ((isSunrise ? 6 : 18) - lngHour) / 24;
    const M = (0.9856 * t) - 3.289;
    let L = M + (1.916 * Math.sin(rad(M))) + (0.020 * Math.sin(rad(2 * M))) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = deg(Math.atan(0.91764 * Math.tan(rad(L))));
    RA = ((RA % 360) + 360) % 360;
    RA = (RA + (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90)) / 15;
    const sinDec = 0.39782 * Math.sin(rad(L));
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(rad(90.833)) - (sinDec * Math.sin(rad(lat)))) / (cosDec * Math.cos(rad(lat)));
    if (cosH > 1 || cosH < -1) return isSunrise ? 6.5 : 18.0; // polar fallback (not reached at Miami)
    let H = isSunrise ? (360 - deg(Math.acos(cosH))) : deg(Math.acos(cosH));
    H /= 15;
    const T = H + RA - (0.06571 * t) - 6.622;
    let UT = ((T - lngHour) % 24 + 24) % 24;
    // convert UT to Miami local standard clock (UTC-5) → matches local wall-clock game time
    return normHour(UT - 5 + 0.0);
  }
  const sunrise = timeFor(true), sunset = timeFor(false);
  return { sunrise, sunset, sunriseStr: fmtHour(sunrise), sunsetStr: fmtHour(sunset), daylightHours: +(normHour(sunset - sunrise)).toFixed(2) };
}

function computeSolarPosition(date, hourFloat) {
  const N = dayOfYear(date);
  const lat = MIAMI.lat, lon = MIAMI.lon;
  // NOAA declination & equation of time
  const gamma = 2 * Math.PI / 365 * (N - 1 + (hourFloat - 12) / 24);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  // this NOAA expression is already in radians (do not wrap in rad() again)
  const decl = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  // standard meridian for Miami EST = -75°; local wall clock treated as EST clock
  const timeOffsetMin = eqTime + 4 * lon - 4 * (-75);
  const tst = hourFloat * 60 + timeOffsetMin; // true solar time in minutes
  const ha = rad((tst / 4) - 180);
  const sinEl = Math.sin(rad(lat)) * Math.sin(decl) + Math.cos(rad(lat)) * Math.cos(decl) * Math.cos(ha);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const cosAz = (Math.sin(decl) - Math.sin(el) * Math.sin(rad(lat))) / (Math.cos(el) * Math.cos(rad(lat)) || 1e-6);
  let az = Math.acos(clamp(cosAz, -1, 1));
  az = (ha > 0) ? (Math.PI * 2 - az) : az; // 0=N, clockwise
  return { elevationDeg: deg(el), azimuthDeg: deg(az), declinationDeg: deg(decl) };
}

function computeMoonPhase(date) {
  // days since reference new moon 2000-01-06 18:14 UTC, synodic month 29.530588853 d
  const ref = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (date.getTime() - ref) / 86400000;
  const phase = ((days / 29.530588853) % 1 + 1) % 1;
  const idx = Math.round(phase * 8) % 8;
  const [name, kr] = MOON_NAMES[idx];
  const illumination = +((1 - Math.cos(2 * Math.PI * phase)) / 2).toFixed(3);
  return { phase: +phase.toFixed(4), name, kr, illumination };
}

function dirFromAltAz(altDeg, azDeg) {
  // three.js: +Y up; azimuth 0=N(-Z), 90=E(+X)
  const alt = rad(Math.max(1, altDeg)), az = rad(azDeg);
  return new THREE.Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az)).normalize();
}

const CONSTELLATIONS = {
  winter: { name: 'ORION · TORUS', lines: [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5]], pts: [[-5, 0, -2], [0, 1.2, -2], [-4, -3.4, -2], [3.2, -3.2, -2], [-5.5, -7.2, -2], [4.5, -7.5, -2]] },
  spring: { name: 'LEO', lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], pts: [[-4, 2, -2], [0, 0.2, -2], [4, -1.2, -2], [6, -3, -2], [0, -4.2, -2], [-5, -3.2, -2]] },
  summer: { name: 'CYGNUS · LYRA', lines: [[0, 1], [1, 2], [2, 3], [1, 4]], pts: [[0, 4, -2], [0, 0.5, -2], [0, -3, -2], [0, -6, -2], [4, 1.2, -2]] },
  autumn: { name: 'PEGASUS', lines: [[0, 1], [1, 2], [2, 3], [3, 0]], pts: [[-3, 2, -2], [3, 2, -2], [3, -3, -2], [-3, -3, -2]] },
};

export function createWorldSim({ scene, world, renderer, camera, layout, audio, downtown }) {
  const state = {
    preview: { active: false, hour: null, minute: 0, weather: null, season: null },
    lastRealMs: Date.now(), lastCalcMs: 0, lastEnvMs: 0, lastMinuteKey: '', dirty: true,
    solarCalcCount: 0, systemTimeChanges: 0, offlineAdvanceSec: 0,
    season: SEASONS.winter, weather: WEATHERS.CLEAR, hourFloat: 0, sunTimes: null, solarPos: null, moon: null,
    night: 0, day: 0.2, env: { wetness: 0, wind: 0.15, overcast: 0.02, storm: 0 },
    lightningT: 3.5, flashT: 0, weatherSeedKey: '',
  };

  function realNow() { try { return new Date(); } catch (e) { return new Date(Date.now()); } }

  function getSeasonForMonth(month) {
    for (const k in SEASONS) if (SEASONS[k].months.includes(month)) return SEASONS[k];
    return SEASONS.winter;
  }

  function gameDate() {
    const now = realNow();
    if (!state.preview.active || state.preview.hour === null) return new Date(now.getTime());
    const d = new Date(now.getTime());
    const hour = ((Math.floor(state.preview.hour) % 24) + 24) % 24;
    d.setHours(hour, state.preview.minute || 0, 0, 0);
    return d;
  }

  function pickNaturalWeather(season, date) {
    const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate() + Math.floor((date.getHours() / 6)) * 97;
    let a = seed >>> 0;
    const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    const total = Object.values(season.weights).reduce((x, y) => x + y, 0);
    let r = rnd() * total;
    for (const [id, w] of Object.entries(season.weights)) { r -= w; if (r <= 0) return WEATHERS[id]; }
    return WEATHERS.CLEAR;
  }

  function recalc(force = false) {
    const d = gameDate();
    const hour = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
    state.hourFloat = hour;
    const month = d.getMonth() + 1;
    state.season = state.preview.season && SEASONS[state.preview.season] ? SEASONS[state.preview.season] : getSeasonForMonth(month);
    if (!state.preview.active || state.preview.weather === null) {
      // natural weather stays stable for 6-hour blocks (or per preview date)
      const wKey = `${d.toDateString()}_${Math.floor(hour / 6)}_${state.season.id}`;
      if (wKey !== state.weatherSeedKey || force) { state.weatherSeedKey = wKey; state.weather = pickNaturalWeather(state.season, d); }
    } else if (WEATHERS[state.preview.weather]) {
      state.weather = WEATHERS[state.preview.weather];
    }
    state.sunTimes = computeSunTimes(d);
    state.solarPos = computeSolarPosition(d, hour);
    state.moon = computeMoonPhase(d);
    state.solarCalcCount++;
    state.lastCalcMs = Date.now();
    state.dirty = false;
    // stars & seasonal constellations visibility (not per-frame)
    if (starGroup) {
      const nightVis = state.solarPos.elevationDeg < 2;
      starGroup.visible = nightVis;
      for (const k in constellationGroups) constellationGroups[k].visible = nightVis && state.season.id === k && !state.weather.lightning;
    }
  }

  // ---------------- stars & constellations (3D sky dome)
  const starGroup = new THREE.Group(); starGroup.name = 'vantaStars';
  {
    const N = 900, pos = [], cols = [];
    let s = 1234567;
    const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
    for (let i = 0; i < N; i++) {
      const az = rnd() * Math.PI * 2, el = Math.asin(0.08 + rnd() * 0.92);
      const R = 780;
      pos.push(Math.cos(el) * Math.sin(az) * R, Math.sin(el) * R, -Math.cos(el) * Math.cos(az) * R);
      const tint = rnd();
      cols.push(0.8 + tint * 0.2, 0.84 + tint * 0.12, 1.0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const mat = new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, fog: false });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = -8; starGroup.add(pts);
  }
  const constellationGroups = {};
  for (const [seasonId, c] of Object.entries(CONSTELLATIONS)) {
    const g = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: 0x9fd9ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false });
    const pMat = new THREE.PointsMaterial({ color: 0xdff4ff, size: 4.2, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, fog: false });
    const center = new THREE.Vector3(seasonId === 'winter' ? 0 : seasonId === 'spring' ? -200 : seasonId === 'summer' ? 180 : 40, 0, seasonId === 'winter' ? -640 : seasonId === 'spring' ? -520 : seasonId === 'summer' ? -560 : -660);
    const pGeo = new THREE.BufferGeometry(); const pp = [];
    for (const [x, y, z] of c.pts) pp.push(center.x + x * 22, 420 + y * 22, center.z + z * 22);
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; g.add(points);
    const lGeo = new THREE.BufferGeometry(); const lp = [];
    for (const [a, b] of c.lines) {
      const A = c.pts[a], B = c.pts[b];
      lp.push(center.x + A[0] * 22, 420 + A[1] * 22, center.z + A[2] * 22, center.x + B[0] * 22, 420 + B[1] * 22, center.z + B[2] * 22);
    }
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    const lines = new THREE.LineSegments(lGeo, mat); lines.frustumCulled = false; g.add(lines);
    g.visible = false; constellationGroups[seasonId] = g; starGroup.add(g);
  }
  scene.add(starGroup);

  // ---------------- rain particles (follows player focus)
  const maxDrops = 1600;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(maxDrops * 3);
  for (let i = 0; i < maxDrops; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 56;
    rainPos[i * 3 + 1] = Math.random() * 26;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainTex = (() => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, 'rgba(220,240,255,0)'); grd.addColorStop(0.35, 'rgba(200,230,255,0.85)'); grd.addColorStop(1, 'rgba(170,215,255,0)');
    g.fillStyle = grd; g.fillRect(6, 0, 4, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const rainMat = new THREE.PointsMaterial({ map: rainTex, color: 0xb9dcff, size: 0.40, sizeAttenuation: true, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, alphaTest: 0.02 });
  const rainPoints = new THREE.Points(rainGeo, rainMat); rainPoints.frustumCulled = false; rainPoints.visible = false; rainPoints.renderOrder = 5;
  rainPoints.userData.noReflect = true; // v2.7: rain excluded from planar mirror passes
  scene.add(rainPoints);

  // ---------------- rain puddles (soft-masked mirror patches, fade with wetness)
  const puddleGroup = new THREE.Group(); puddleGroup.name = 'puddles'; puddleGroup.userData.noReflect = true; scene.add(puddleGroup);
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x9fd2f2, roughness: 0.035, metalness: 0.80, envMapIntensity: 2.0, transparent: true, opacity: 0, depthWrite: false,
    alphaMap: makePuddleMask(),
  });
  const puddleGeos = [];
  {
    const spots = [
      [-157, 25, 3.8, 2.3], [-123, 34, 3.0, 1.8], [-122, -24, 4.4, 2.5], [-84, 64, 3.6, 2.1], [-60, 84, 3.9, 2.4], [-64, -86, 3.1, 1.9],
      [-24, -62, 3.7, 2.2], [3, -86, 4.1, 2.5], [26, 62, 3.5, 2.3], [62, -60, 3.9, 2.3], [63, 92, 3.1, 2.0], [92, -30, 4.3, 2.5],
      [118, 52, 3.3, 2.1], [122, 142, 3.7, 2.3], [148, -88, 3.1, 2.0], [-178, 86, 3.5, 2.1], [178, -122, 3.5, 2.3], [-38, 148, 3.3, 2.1],
      [32, -146, 3.5, 2.2], [86, 26, 2.9, 1.8], [-96, -146, 3.1, 1.9], [150, 26, 2.9, 1.9], [-146, -26, 3.1, 2.0], [0, 92, 3.7, 2.3],
      [212, 3.2, 4.4, 2.4], [232, -3.4, 4.0, 2.2], [252, 3.6, 4.6, 2.6], [282, -3.2, 4.2, 2.4], [306, 3.4, 4.4, 2.4], [326, -3, 3.6, 2.0],
      [262, 22, 3.0, 4.2], [262, -36, 3.2, 4.6], [262, 62, 3.0, 4.0], [262, -96, 3.2, 4.4], [258, 122, 3.0, 4.0],
    ];
    const baseGeo = new THREE.CircleGeometry(1, 22); baseGeo.rotateX(-Math.PI / 2);
    for (const [x, z, sx, sz] of spots) {
      const m = new THREE.Mesh(baseGeo, puddleMat);
      m.position.set(x, x > 192 ? 0.170 : 0.040, z);
      m.scale.set(sx, 1, sz);
      m.renderOrder = 2;
      puddleGroup.add(m);
    }
  }

  // ---------------- lightning overlay (CSS) + state
  let flashEl = null;
  try {
    flashEl = document.getElementById('lightning-flash');
    if (!flashEl) { flashEl = document.createElement('div'); flashEl.id = 'lightning-flash'; document.getElementById('app')?.appendChild(flashEl); }
  } catch (e) {}
  function triggerLightning(withThunder = true) {
    state.flashT = 0.28;
    if (flashEl) { flashEl.classList.remove('flash'); void flashEl.offsetWidth; flashEl.classList.add('flash'); }
    if (withThunder && audio && audio.thunder) {
      const delay = 200 + Math.random() * 500;
      setTimeout(() => { try { audio.thunder(); } catch (e) {} }, delay);
    }
    return { flashed: true };
  }

  // ---------------- environment / lighting calculation
  const cSunDay = new THREE.Color(0xfff0cf), cSunDusk = new THREE.Color(0xff9448), cSunNight = new THREE.Color(0xb8ccff);
  const cHemiDaySky = new THREE.Color(0xbfe6ff), cHemiDuskSky = new THREE.Color(0xffc4ae), cHemiNightSky = new THREE.Color(0x3a5480);
  const cHemiDayGnd = new THREE.Color(0x56667a), cHemiDuskGnd = new THREE.Color(0x34225c), cHemiNightGnd = new THREE.Color(0x101830);
  const cFogDay = new THREE.Color(0xbfd9ef), cFogDusk = new THREE.Color(0xd07898), cFogNight = new THREE.Color(0x121a36), cFogGray = new THREE.Color(0x6a7484);
  function applyEnvironment(force = false) {
    const now = Date.now();
    if (!force && !state.dirty && now - state.lastEnvMs < 450) return;
    state.lastEnvMs = now;
    const w = state.weather, sp = state.solarPos, st = state.sunTimes;
    const elev = sp.elevationDeg;
    const day = clamp((elev + 6) / 28, 0, 1);
    const night = clamp((4 - elev) / 14, 0, 1);
    const dusk = clamp(1 - Math.abs(elev - 4) / 18, 0, 1) * (1 - w.overcast * 0.5);
    state.day = day; state.night = night;
    state.env = { wetness: w.wetness, wind: w.wind, overcast: w.overcast, storm: w.storm };
    // celestial direction (sun by day / moon at night) — approximate moon opposite the sun
    let skyDir;
    if (elev > -2) skyDir = dirFromAltAz(Math.max(3, elev), sp.azimuthDeg);
    else skyDir = dirFromAltAz(Math.max(18, 38 - elev * 0.4), (sp.azimuthDeg + 180) % 360);
    const baseSunI = clamp(elev / 38, 0, 1) * 2.85 + 0.12;
    // golden-hour key light: keep a strong warm sun while it is low so west faces glow at sunset
    const golden = clamp(1 - Math.abs(elev - 5) / 13, 0, 1);
    const sunIntensity = (elev > -2 ? Math.max(baseSunI, 0.9 + 1.05 * golden) : 0.38) * (1 - w.overcast * 0.72);
    const sunColor = new THREE.Color().copy(elev > 2 ? cSunDay : (elev > -8 ? cSunDusk : cSunNight));
    if (elev <= -8) sunColor.copy(cSunNight); else if (elev < 18) sunColor.lerp(cSunDusk, clamp(1 - elev / 18, 0, 1));
    const hemiSky = new THREE.Color().copy(night > 0.5 ? cHemiNightSky : (dusk > 0.35 && night < 0.7 ? cHemiDuskSky : cHemiDaySky));
    if (w.overcast > 0.5) hemiSky.lerp(cFogGray, clamp(w.overcast * 0.55, 0, 0.6));
    const hemiGnd = new THREE.Color().copy(night > 0.5 ? cHemiNightGnd : (dusk > 0.35 && night < 0.7 ? cHemiDuskGnd : cHemiDayGnd));
    const hemiIntensity = (night > 0.5 ? 0.48 : 0.92) * (1 - w.overcast * 0.18) + 0.10;
    const fogColor = new THREE.Color().copy(night > 0.5 ? cFogNight : (dusk > 0.35 && night < 0.75 ? cFogDusk : cFogDay));
    fogColor.lerp(cFogGray, clamp(w.overcast * 0.65, 0, 0.7));
    const q = QUALITY_PRESETS[world.quality] || QUALITY_PRESETS.high;
    const baseFog = q.fogNear;
    const fogDensity = baseFog + w.fogAdd + (night > 0.5 ? 0.0003 : 0) + w.overcast * 0.0004;
    const fillColor = night > 0.5 ? new THREE.Color(0x385a9a) : new THREE.Color(0x8a78ff);
    const sunColorOut = sunColor.clone();
    world.applyEnv({
      skyDir, skyColor: sunColorOut, day, overcast: w.overcast, seasonTint: state.season.tint,
      sunIntensity, sunColor: sunColorOut, hemiSky, hemiGround: hemiGnd, hemiIntensity,
      fillIntensity: night > 0.5 ? 0.32 : 0.68, fillColor,
      fogColor, fogDensity, wetness: w.wetness, wind: w.wind, night,
      waterWeather: w.overcast, storm: w.storm,
      glowScale: 0.75 + night * 0.55,
      exposure: night > 0.5 ? 1.04 : (dusk > 0.35 ? 1.16 : 1.05),
    });
    if (downtown) downtown.setEnv(night, w.overcast, w.wetness);
    // puddles (v2.7: when the wet-road planar mirror is active it replaces these env-map puddle discs)
    puddleMat.opacity = clamp(w.wetness * 0.55, 0, 0.62);
    puddleMat.envMapIntensity = 1.5 + night * 0.9;
    const planarRoad = !!(world.atmosphere && world.atmosphere.roadPlanarActive());
    puddleGroup.visible = w.wetness > 0.04 && !planarRoad;
    // v2.7 HDRI: the real night-sky HDRI replaces the procedural star field when active
    if (starGroup) {
      const hdriOn = !!world.hdriActive;
      starGroup.visible = state.solarPos.elevationDeg < 2 && !hdriOn;
      for (const k in constellationGroups) constellationGroups[k].visible = starGroup.visible && state.season.id === k && !w.lightning;
    }
    // rain particles
    const scale = q.particleScale || 1;
    const dropCount = Math.floor(maxDrops * clamp(w.rain, 0, 1) * scale);
    rainPoints.visible = dropCount > 10;
    rainGeo.setDrawRange(0, dropCount);
    rainMat.opacity = 0.42 + w.rain * 0.34;
    rainMat.size = w.rain > 0.8 ? 0.44 : 0.34;
    state.dirty = false;
  }

  // ---------------- weather particle simulation
  const _focus = new THREE.Vector3();
  function updateRain(dt, focus) {
    const w = state.weather;
    if (!rainPoints.visible) return;
    const q = QUALITY_PRESETS[world.quality] || QUALITY_PRESETS.high;
    const count = Math.floor(maxDrops * clamp(w.rain, 0, 1) * (q.particleScale || 1));
    if (focus) _focus.copy(focus);
    const windX = w.wind * 9.5;
    const speed = 21 + w.storm * 12;
    const arr = rainGeo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      arr[j + 1] -= speed * dt;
      arr[j] += windX * dt;
      if (arr[j + 1] < 0) {
        arr[j] = _focus.x + (Math.random() - 0.5) * 56;
        arr[j + 1] = 24 + Math.random() * 6;
        arr[j + 2] = _focus.z + (Math.random() - 0.5) * 56;
      }
      // keep particles around focus
      if (Math.abs(arr[j] - _focus.x) > 30) arr[j] = _focus.x + (Math.random() - 0.5) * 50;
      if (Math.abs(arr[j + 2] - _focus.z) > 30) arr[j + 2] = _focus.z + (Math.random() - 0.5) * 50;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  function updateLightning(dt) {
    if (state.flashT > 0) { state.flashT -= dt; }
    if (!state.weather.lightning) return;
    state.lightningT -= dt;
    if (state.lightningT <= 0) {
      state.lightningT = 4.5 + Math.random() * 6.5;
      triggerLightning(true);
    }
  }

  // ---------------- NPC schedule manager
  function isStoreOpen(id, hour = state.hourFloat) {
    const s = STORES.find((x) => x.id === id);
    if (!s) return false;
    if (s.always) return true;
    if (s.open < s.close) return hour >= s.open && hour < s.close;
    return hour >= s.open || hour < s.close;
  }
  function openStores(hour = state.hourFloat) { return STORES.filter((s) => isStoreOpen(s.id, hour)); }
  function trafficMultiplier(hour = state.hourFloat) {
    if (hour >= 7 && hour < 9.5) return 1.25;
    if (hour >= 16.5 && hour < 19.5) return 1.28;
    if (hour >= 0 && hour < 6) return 0.52;
    if (hour >= 11 && hour < 14) return 1.08;
    return 1.0;
  }
  function cityActivity(hour = state.hourFloat) {
    if (hour >= 7 && hour < 22) return 'HIGH';
    if (hour >= 5 && hour < 7) return 'RISING';
    if (hour >= 22 || hour < 2) return 'NIGHTLIFE';
    return 'QUIET';
  }

  // ---------------- public API
  function update(dt, focus, nowOverride) {
    const real = realNow();
    const nowMs = nowOverride != null ? nowOverride : real.getTime();
    // detect manual system clock changes (> 3 minutes jump vs monotonic expectation)
    if (Math.abs(nowMs - state.lastRealMs) > 180000) state.systemTimeChanges++;
    state.lastRealMs = nowMs;
    if (state.dirty || nowMs - state.lastCalcMs > 30000) recalc(false);
    const minuteKey = `${state.hourFloat.toFixed(3)}|${state.season.id}|${state.weather.id}|${state.preview.active}`;
    if (minuteKey !== state.lastMinuteKey) { state.lastMinuteKey = minuteKey; state.dirty = true; }
    applyEnvironment(false);
    updateLightning(dt);
    updateRain(dt, focus);
  }

  function setPreview(patch = {}) {
    const p = state.preview;
    if (patch.hour !== undefined) { p.hour = patch.hour === null ? null : clamp(Number(patch.hour), 0, 23.99); p.active = p.hour !== null || p.weather !== null || p.season !== null; }
    if (patch.minute !== undefined) p.minute = clamp(Number(patch.minute), 0, 59);
    if (patch.weather !== undefined) { p.weather = patch.weather === null ? null : (WEATHERS[patch.weather] ? patch.weather : null); p.active = p.hour !== null || p.weather !== null || p.season !== null; }
    if (patch.season !== undefined) { p.season = patch.season === null ? null : (SEASONS[patch.season] ? patch.season : null); p.active = p.hour !== null || p.weather !== null || p.season !== null; }
    state.dirty = true; recalc(true); applyEnvironment(true);
    return getSnapshot();
  }
  function setHour(hour, minute = 0) { return setPreview({ hour, minute }); }
  function setWeather(id) {
    if (!WEATHERS[id]) return { ok: false, reason: 'unknown_weather' };
    setPreview({ weather: id });
    return { ok: true, weather: id, snapshot: getSnapshot() };
  }
  function setSeason(id) {
    if (id === null) return setPreview({ season: null });
    if (!SEASONS[id]) return { ok: false, reason: 'unknown_season' };
    setPreview({ season: id });
    return { ok: true, season: id, snapshot: getSnapshot() };
  }
  function returnToRealtime() {
    state.preview = { active: false, hour: null, minute: 0, weather: null, season: null };
    state.weatherSeedKey = '';
    state.dirty = true; recalc(true); applyEnvironment(true);
    return getSnapshot();
  }
  function advanceOffline(seconds) {
    state.offlineAdvanceSec += Math.max(0, seconds || 0);
    // Clock is wall-clock based; real time elapsed automatically reflected. Refresh weather seed / schedule.
    state.weatherSeedKey = ''; state.dirty = true; recalc(true); applyEnvironment(true);
    return getSnapshot();
  }

  function getSnapshot() {
    const d = gameDate();
    const w = state.weather, sp = state.solarPos || computeSolarPosition(d, d.getHours() + d.getMinutes() / 60);
    const temps = state.season.temp;
    const tempC = +(temps[0] + (temps[1] - temps[0]) * (0.5 + 0.5 * Math.sin((state.hourFloat - 9) / 24 * Math.PI * 2)) + w.tempDelta).toFixed(1);
    const st = state.sunTimes || computeSunTimes(d);
    const moon = state.moon || computeMoonPhase(d);
    const open = openStores().map((s) => s.id);
    return {
      nowIso: realNow().toISOString(), timezone: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'local'; } })(),
      tzOffsetMin: -new Date().getTimezoneOffset(),
      gameDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      hourFloat: +state.hourFloat.toFixed(3), hour: d.getHours(), minute: d.getMinutes(),
      clockStr: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      mode: state.preview.active ? 'preview' : 'realtime',
      preview: { ...state.preview },
      season: state.season.id, seasonKr: state.season.label, seasonMonths: state.season.months,
      weather: w.id, weatherLabel: w.label, weatherIcon: w.icon,
      temperatureC: tempC, humidity: state.season.humidity, rainChance: state.season.rainChance,
      daylightHours: st.daylightHours, foliage: '#' + state.season.foliage.toString(16).padStart(6, '0'), snow: state.season.snow,
      solar: {
        location: MIAMI, sunrise: st.sunriseStr, sunset: st.sunsetStr,
        sunriseHour: +st.sunrise.toFixed(2), sunsetHour: +st.sunset.toFixed(2),
        elevationDeg: +sp.elevationDeg.toFixed(2), azimuthDeg: +sp.azimuthDeg.toFixed(2),
        moonPhase: moon.phase, moonPhaseName: moon.name, moonPhaseKr: moon.kr, moonIllumination: moon.illumination,
        constellation: CONSTELLATIONS[state.season.id]?.name || '',
        starCount: 900, solarCalcCount: state.solarCalcCount, throttleMs: 30000,
      },
      lighting: { night: +state.night.toFixed(3), day: +state.day.toFixed(3), wetness: w.wetness, wind: w.wind, overcast: w.overcast },
      environment: { wetness: w.wetness, storm: w.storm, fogAdd: w.fogAdd, rainIntensity: w.rain, lightning: w.lightning },
      schedule: {
        storesOpen: open, storesClosed: STORES.filter((s) => !open.includes(s.id)).map((s) => s.id),
        trafficMultiplier: trafficMultiplier(), activity: cityActivity(), hour: +state.hourFloat.toFixed(2),
      },
      weatherList: WEATHER_LIST,
      offlineAdvanceSec: +state.offlineAdvanceSec.toFixed(1),
      systemTimeChanges: state.systemTimeChanges,
    };
  }

  function validate() {
    const weatherChecks = {};
    for (const id of WEATHER_LIST) { setPreview({ weather: id }); weatherChecks[id] = { snapshotWeather: state.weather.id, wetness: state.weather.wetness, rain: state.weather.rain, lightning: state.weather.lightning }; }
    returnToRealtime();
    const seasonChecks = {};
    for (const sid of Object.keys(SEASONS)) {
      setPreview({ season: sid });
      seasonChecks[sid] = { season: state.season.id, label: state.season.label, months: state.season.months, snow: state.season.snow, weights: Object.keys(state.season.weights), weatherList: WEATHER_LIST };
    }
    returnToRealtime();
    return {
      weatherCount: WEATHER_LIST.length, weatherChecks, weatherOk: Object.keys(weatherChecks).length === 8 && Object.values(weatherChecks).every((x) => x.snapshotWeather),
      seasonChecks, seasonCount: Object.keys(seasonChecks).length,
      winterSnow: seasonChecks.winter ? seasonChecks.winter.snow : null,
      allSeasonsNoSnow: Object.values(seasonChecks).every((s) => s.snow === 0 && !s.weatherList.some((w) => /SNOW|HAIL/i.test(w))),
      solarThrottleMs: 30000,
    };
  }

  recalc(true); applyEnvironment(true);

  return {
    state, update, setPreview, setHour, setWeather, setSeason, returnToRealtime, advanceOffline, getSnapshot, validate,
    triggerLightning, isStoreOpen, openStores, trafficMultiplier, cityActivity, stores: STORES,
    gameDate, get weather() { return state.weather; }, get season() { return state.season; },
    get hourFloat() { return state.hourFloat; }, get solar() { return state.solarPos; },
    sunTimes: () => state.sunTimes, moon: () => state.moon,
    objects: { starGroup, rainPoints, puddleGroup },
  };
}
