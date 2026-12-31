// SUNSET VICE — main orchestrator: boot, simulation, missions, wanted/police, camera, input, debug hooks
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, VEHICLE_DEFS, VEHICLE_LIST, QUALITY_PRESETS, MISSION_DEFS, PAINTS, PRICES, CAST, EXPRESSIONS, EXPRESSION_KR } from './config.js';
import {
  buildLayout, auditLayout, groundHeight, samplePedPath, spawnVsCollider, circleVsObb, colliderVsCollider, pointToCollider,
} from './layout.js';
import { createWorld } from './world.js?v=2.9.2';
import { createPlayerCharacter, createFemaleCharacter, createPedestrian, createCastNpc } from './character.js?v=2.9.2';
import { createProps } from './props.js?v=2.9.2';
import { LOCATIONS, buildLandmarkSystem } from './locations.js';
import {
  makeCar, syncCarMesh, stepCarPhysics, collideCars, updateTrafficCar, stepPoliceCar, carCircles, normalizeAngle,
} from './cars.js';
import { initVehicleAssets, setVehicleEnv } from './car_models.js';
import { createMarkerSystem } from './markers.js';
import { createFX } from './fx.js';
import { GameAudio } from './audio.js?v=2.9.2';
import { createUI } from './ui.js';
import { createDowntown } from './downtown.js?v=2.9.2';
import { createWorldSim, WEATHERS, WEATHER_LIST, SEASONS } from './worldsim.js';
import { createNpcAI } from './npc_ai.js';
import { createStorySystem } from './story.js';
import { createMissionSystem } from './missions.js';
import { createEconomy } from './economy.js';
import { createSaveSystem } from './save.js';
import { createGallery } from './gallery.js';
import { createBuildingsStrip } from './buildings_strip.js?v=2.9.2';
import { VantaBuildings } from './buildings_kit.js?v=2.9.2';
import { STRIP_SPOTS } from './buildings_strip_data.js';
import { setGlobalAnisotropy } from './textures.js?v=2.9.2';
import { createColorGrading } from './color_grading.js?v=2.9.2';
import { createTerrain } from './terrain.js?v=2.9.2';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angleLerp = (a, b, t) => a + normalizeAngle(b - a) * Math.min(1, Math.max(0, t));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

let renderer, scene, camera, world, fx, markers, playerChar, ui, layout, audit;
let viewerKey, viewerRim, viewerFill, propsSys, landmarkSys = null;
let worldSim = null, downtown = null, npcAI = null, storySys = null, missionSys = null, economySys = null, saveSys = null, gallerySys = null;
let buildingsStrip = null, colorGrade = null, terrain = null;
let envUiBound = false, hudEnvCache = { at: 0, text: '' };
let maleChar = null, femaleChar = null;
const chars = {};
let splashEnded = false, splashStartTime = (typeof performance !== 'undefined' ? performance.now() : 0);
const SPLASH_MS = 2200;
const CHARACTER_META = {
  female: {
    id: 'female', label: '1. 여자', viewerLabel: '1. 여자',
    viewerDesc: 'WOLF-CUT · LEATHER BOMBER · CROP TANK · DOUBLE BELT · DISTRESSED CARGO · COMBAT BOOTS',
  },
  male: {
    id: 'male', label: '2. 남자', viewerLabel: '2. 남자',
    viewerDesc: 'MA-1 BOMBER · HEATHER HOODIE · WASHED BLACK DENIM · OFF-WHITE LOW-TOPS · WRISTWATCH',
  },
};
const TITLE_SPOT = { x: 676.6, z: -140.6, yaw: 1.05 }; // v2.9: character standing on the landmark boulevard, 3/4 to camera, world landmark skyline behind
const audio = new GameAudio();

const savedQuality = (() => { try { return localStorage.getItem('sunset-vice-quality'); } catch (e) { return null; } })();
const initialQuality = QUALITY_PRESETS[savedQuality] ? savedQuality : 'high';

const state = {
  mode: 'loading', paused: false, debugFrozen: false,
  time: 0, worldTime: 0, quality: initialQuality,
  cash: PRICES.startCash, wanted: 0, wantedLocked: 0, heat: -99, evadeT: 0, bustT: 0,
  crimeCooldown: 0, lastImpactSfx: -9, shake: 0, policeSpawnCd: 0, copSeq: 0,
  debris: [], waterJets: [], propCrimeCd: 0, trafficCrimeCd: 0, rampage: 0, lastRampageT: -99, destroyedProps: 0,
  player: {
    x: WORLD.SPAWN_PLAYER.x, z: WORLD.SPAWN_PLAYER.z, y: groundHeight(WORLD.SPAWN_PLAYER.x, WORLD.SPAWN_PLAYER.z),
    yaw: WORLD.SPAWN_PLAYER.yaw, vx: 0, vz: 0, vy: 0, yOff: 0, speed: 0, grounded: true,
  },
  driving: null, ownedNeon: null, vehicles: [], traffic: [], police: [], peds: [],
  mission: null, missionDone: { race: false, survive: false, recover: false }, recoveryCar: null,
  enterAnim: null,
  paintIndex: 0, muted: false, bgmOn: true,
  cameraMode: 0, camYaw: WORLD.SPAWN_PLAYER.yaw, camPitch: 0.22, camOrbit: 0, camSnap: true, lastDragTime: -9,
  skidLevel: 0,
  viewer: { active: false, view: 'threequarter', spin: false, charYaw: 0, saved: null },
  islandHintShown: false,
  character: 'female', splashDone: false, bootReady: false,
  castCd: { ryan: 0, bradley: 0, emma: 0, lucas: -1 },
  castNpcs: [], npcLineup: false, pickVehicle: 'supercar', summonedCar: null, ownedSummoned: null, vehicleLineup: false,
  placeModal: null, loadedSave: false, footT: 0, envRefreshT: 0,
};
const castById = (id) => CAST.find((c) => c.id === id);
function showCast(id, side = 'left', opts = {}) {
  const person = castById(id);
  if (person && ui) ui.castToast(person, { side, ...opts });
  return person;
}
const savedChar = (() => { try { return localStorage.getItem('sunset-vice-character'); } catch (e) { return null; } })();
if (savedChar === 'male' || savedChar === 'female') state.character = savedChar;

// input state
const keys = {};
const touch = { left: false, right: false, gas: false, brake: false, drift: false, nitro: false, sprint: false };
const joy = { active: false, id: null, x: 0, y: 0, cx: 0, cy: 0 };
const look = { active: false, id: null, lx: 0, ly: 0 };

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const focusVec = new THREE.Vector3();

// ---------------------------------------------------------------- force landscape
let forceLandscape = false;
function isForceLandscape() { return document.documentElement.classList.contains('force-landscape'); }
function logicalSize() {
  return forceLandscape ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight };
}
function ptrDelta(sdx, sdy) { return forceLandscape ? [sdy, -sdx] : [sdx, sdy]; }
function onResize() {
  if (!renderer || !camera) return;
  const { w, h } = logicalSize();
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
function setForceLandscape(on) {
  on = !!on;
  if (forceLandscape === on) return;
  forceLandscape = on;
  document.documentElement.classList.toggle('force-landscape', on);
  if (ui) ui.setLandscape(on);
  requestAnimationFrame(onResize);
  setTimeout(onResize, 80); setTimeout(onResize, 260);
}
function toggleLandscape() {
  ensureAudio(); audio.uiClick();
  setForceLandscape(!isForceLandscape());
  if (ui) ui.toast(isForceLandscape() ? '가로 모드 ON — 화면이 90° 회전했습니다' : '가로 모드 OFF', '', 1800);
}
function toggleFullscreen() {
  ensureAudio(); audio.uiClick();
  const d = document.documentElement;
  try {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl) {
      const rq = d.requestFullscreen || d.webkitRequestFullscreen;
      if (rq) {
        const p = rq.call(d);
        if (p && p.catch) p.catch(() => ui.toast('이 브라우저는 전체화면을 막았습니다. iOS는 ↻ 가로 모드를 쓰세요', 'pink', 2600));
      } else ui.toast('이 브라우저는 전체화면을 지원하지 않습니다. iOS는 ↻ 가로 모드를 쓰세요', 'pink', 2600);
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) ex.call(document);
    }
  } catch (e) { ui.toast('전체화면 전환 불가 — ↻ 가로 모드를 사용하세요', 'pink', 2400); }
}

// ---------------------------------------------------------------- audio
function ensureAudio() {
  audio.unlock();
  audio.setMuted(state.muted);
  audio.setBgm(state.bgmOn && !state.muted);
}
function toggleMute() {
  state.muted = !state.muted;
  audio.unlock(); audio.setMuted(state.muted);
  ui.setMuteUI(state.muted);
  try { localStorage.setItem('sunset-vice-mute', state.muted ? '1' : '0'); } catch (e) {}
  ui.toast(state.muted ? '🔇 음소거' : '🔊 사운드 ON', '', 1400);
}
function toggleBgm() {
  state.bgmOn = !state.bgmOn;
  audio.unlock(); audio.setBgm(state.bgmOn);
  ui.setBgmUI(state.bgmOn);
  ui.toast(state.bgmOn ? '🎵 신스웨이브 BGM ON' : '🎵 BGM OFF', '', 1400);
}

// ---------------------------------------------------------------- quality / camera / menu handlers
const PED_COUNT_BY_QUALITY = { low: 16, medium: 24, high: 32, ultra: 40 };
function applyPedQuality(qId = state.quality) {
  if (npcAI) { npcAI.setQuality(qId); state.pedActive = npcAI.activeCount; return; }
  const n = Math.min(state.peds.length, PED_COUNT_BY_QUALITY[qId] || 32);
  state.pedActive = n;
  state.peds.forEach((ped, i) => { ped.active = i < n; ped.model.group.visible = ped.active; });
}
function setQuality(qId, silent = false) {
  if (!QUALITY_PRESETS[qId] || !world) return;
  state.quality = qId;
  applyPedQuality(qId);
  try { localStorage.setItem('sunset-vice-quality', qId); } catch (e) {}
  world.applyQuality(qId);
  if (downtown) downtown.setQuality(qId);
  if (colorGrade) colorGrade.setQuality(qId);
  if (worldSim) { worldSim.state.dirty = true; }
  if (fx) fx.setQuality(QUALITY_PRESETS[qId]);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[qId].pixelRatio));
  onResize();
  ui.setQualityUI(qId);
  if (!silent) { ui.toast(`그래픽 프리셋: ${qId.toUpperCase()} · NPC ${QUALITY_PRESETS[qId].npcs}명`, '', 1600); if (saveSys) saveSys.requestSave('quality'); }
}
function cycleCamera() {
  state.cameraMode = (state.cameraMode + 1) % 3;
  const names = state.driving ? ['추격', '원거리', '보닛'] : ['추격', '원거리', '클로즈'];
  state.camSnap = true;
  if (ui) { ui.setCameraLabel(['CHASE', 'FAR', state.driving ? 'HOOD' : 'CLOSE'][state.cameraMode]); ui.toast(`📷 카메라: ${names[state.cameraMode]}`, '', 1300); }
  audio.uiClick();
}

// ---------------------------------------------------------------- character selection / title character / splash
function setCharacter(id, silent = false) {
  const next = id === 'male' ? 'male' : 'female';
  const changed = state.character !== next;
  state.character = next;
  playerChar = chars[next] || chars.female;
  for (const k of Object.keys(chars)) chars[k].setVisible(k === next);
  try { localStorage.setItem('sunset-vice-character', next); } catch (e) {}
  if (ui) { ui.setCharacterUI(next); ui.setViewerCharacter(CHARACTER_META[next]); }
  if (changed && !silent) { audio.uiClick(); if (ui) ui.toast(`플레이어 캐릭터: ${CHARACTER_META[next].label}`, '', 1600); }
  if (!renderer || !camera) return next;
  if (state.mode === 'viewer') {
    const yv = groundHeight(VIEWER.x, VIEWER.z);
    playerChar.setVisible(true);
    playerChar.group.position.set(VIEWER.x, yv, VIEWER.z);
    playerChar.group.rotation.y = state.viewer.charYaw;
    updateViewerMode(0); applySceneSync(0);
    world.update(0, state.worldTime, focusVec.set(VIEWER.x + 4, 0, VIEWER.z));
    renderer.render(scene, camera);
  } else if (state.mode === 'menu') {
    positionTitleCharacter(0.016);
    renderer.render(scene, camera);
  } else if (state.mode === 'play') {
    playerChar.setVisible(!state.driving);
    applySceneSync(0.016);
    refreshHud(0.016, true);
    renderer.render(scene, camera);
  }
  if (economySys) economySys.applyOutfitToChar(next);
  if (!silent && saveSys) saveSys.requestSave('character');
  return next;
}
function positionTitleCharacter(dt = 0.016) {
  if (!playerChar || !chars) return;
  for (const k of Object.keys(chars)) chars[k].setVisible(k === state.character);
  const yv = groundHeight(TITLE_SPOT.x, TITLE_SPOT.z);
  playerChar.group.position.set(TITLE_SPOT.x, yv, TITLE_SPOT.z);
  playerChar.group.rotation.y = TITLE_SPOT.yaw;
  playerChar.update(dt, state.worldTime, { speed: 0, grounded: true });
}
function endSplash(immediate = false) {
  if (splashEnded) return;
  splashEnded = true; state.splashDone = true;
  const sp = $('splash');
  const done = () => {
    if (sp) sp.classList.add('hidden');
    if (state.mode === 'menu' && state.bootReady && ui) ui.showTitle();
  };
  if (!sp) { done(); return; }
  sp.classList.add('out');
  if (immediate) done(); else setTimeout(done, 620);
}

// ---------------------------------------------------------------- helpers
function addCar(opts) {
  const car = makeCar({ ...opts, assets: { glowTex: world.glowTex, underTex: world.underTex } });
  scene.add(car.model.group);
  state.vehicles.push(car);
  return car;
}
function removeFromVehicles(car) {
  const i = state.vehicles.indexOf(car); if (i >= 0) state.vehicles.splice(i, 1);
}
function addCash(amount, reason = '') {
  state.cash += amount;
  ui.setCash(state.cash, true);
  if (ui.isDrawerOpen()) updateGarageUI();
  if (economySys && ui.isDrawerOpen()) economySys.renderUI();
  if (saveSys) saveSys.requestSave('cash');
}
function pointInDrivable(x, z) {
  if (x < -267 || x > 696.8) return false;
  if (x > 331.5) return z >= -233.2 && z <= 17.3; // v2.8 eastern districts (strip + skyscraper district)
  if (x > 191) return Math.abs(z) <= 141.5; // DOWNTOWN DISTRICT extension (x 192..334, z ±144)
  if (Math.abs(z) > 174.5) return false;
  if (Math.abs(z) > 160.5 && x > -191) return false;
  return true;
}
function isCarSpotFree(x, z, yaw) {
  const def = VEHICLE_DEFS[state.pickVehicle] || VEHICLE_DEFS.supercar;
  const obb = { x, z, hw: def.width / 2 + 0.12, hd: def.length / 2 + 0.12, rot: yaw };
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = x + c * sx * obb.hw + s * sz * obb.hd;
    const pz = z - s * sx * obb.hw + c * sz * obb.hd;
    if (!pointInDrivable(px, pz)) return false;
  }
  for (const col of layout.colliders) {
    const dx = Math.abs(col.x - x), dz = Math.abs(col.z - z);
    if (col.shape === 'box') { if (dx > col.hw + 5 || dz > col.hd + 5) continue; }
    else if (dx > col.r + 5 || dz > col.r + 5) continue;
    if (spawnVsCollider(obb, col)) return false;
  }
  for (const car of state.vehicles) {
    if (Math.abs(car.x - x) > 7 || Math.abs(car.z - z) > 7) continue;
    for (const cc of carCircles(car)) if (circleVsObb(cc, obb)) return false;
  }
  return true;
}
function nearestRoadYaw(x, z) {
  let best = 0, bd = 1e9;
  for (const rx of WORLD.XS) { const d = Math.abs(x - rx); if (d < bd) { bd = d; best = 0; } }
  for (const rz of WORLD.ZS) { const d = Math.abs(z - rz); if (d < bd) { bd = d; best = Math.PI / 2; } }
  return best;
}
function findFreeCarSpotNear(px, pz) {
  const roadCands = [], otherCands = [];
  for (const rad of [7.5, 9.5, 11.5, 13.5, 16, 19, 23]) {
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2 + rad * 0.37;
      const x = Math.round((px + Math.cos(a) * rad) * 10) / 10;
      const z = Math.round((pz + Math.sin(a) * rad) * 10) / 10;
      const yaw = nearestRoadYaw(x, z);
      const onNS = WORLD.XS.some((rx) => Math.abs(x - rx) <= 7.2);
      const onEW = WORLD.ZS.some((rz) => Math.abs(z - rz) <= 7.2);
      if (!onNS && !onEW) continue;
      if (isCarSpotFree(x, z, yaw)) roadCands.push({ x, z, yaw, rad });
    }
  }
  if (roadCands.length) { roadCands.sort((a, b) => a.rad - b.rad); return roadCands[0]; }
  // fallback: any open ground (plaza / lot / beach)
  for (const rad of [7, 9, 11, 14, 18]) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = Math.round((px + Math.cos(a) * rad) * 10) / 10, z = Math.round((pz + Math.sin(a) * rad) * 10) / 10;
      for (const yaw of [0, Math.PI / 2]) if (isCarSpotFree(x, z, yaw)) otherCands.push({ x, z, yaw, rad });
    }
  }
  if (otherCands.length) { otherCands.sort((a, b) => a.rad - b.rad); return otherCands[0]; }
  return null;
}
function isPlayerSpotFree(x, z) {
  // bounds
  if (x < -270) return false;
  if (x > 191) {
    if (x > 331.5) { if (x > 695.5 || z < -232.5 || z > 16.5) return false; }
    else if (Math.abs(z) > 141.5) return false;
  } else {
    if (Math.abs(z) > 175.5) return false;
    if (Math.abs(z) > 161.2 && x > -191) return false;
    if (Math.abs(z) > 4.1 && x < -212.2) return false;
  }
  const circ = { shape: 'circle', x, z, r: 0.48 };
  for (const col of layout.colliders) {
    const dx = Math.abs(col.x - x), dz = Math.abs(col.z - z);
    if (col.shape === 'box') { if (dx > col.hw + 1.5 || dz > col.hd + 1.5) continue; }
    else if (dx > col.r + 1.5 || dz > col.r + 1.5) continue;
    if (colliderVsCollider(circ, col)) return false;
  }
  for (const car of state.vehicles) {
    if (Math.abs(car.x - x) > 5 || Math.abs(car.z - z) > 5) continue;
    for (const cc of carCircles(car)) if (Math.hypot(cc.x - x, cc.z - z) < cc.r + 0.55) return false;
  }
  return true;
}

// ---------------------------------------------------------------- garage actions
function garageNoteText() {
  const type = state.pickVehicle || 'supercar';
  const def = VEHICLE_DEFS[type] || VEHICLE_DEFS.supercar;
  const active = state.driving && ((type === 'supercar' && state.driving === state.ownedNeon) || (state.summonedCar && state.driving === state.summonedCar));
  if (active) return `지금 ${def.name}을(를) 운전 중입니다. 차에서 내린 뒤 호출할 수 있어요.`;
  if (state.cash < PRICES.summon) return `현금이 부족합니다. 호출에는 $${PRICES.summon}이 필요해요.`;
  return `${def.name} (${def.kr})을(를) 지금 있는 곳 근처의 빈 도로로 호출합니다. 차고 메뉴에서 8종 차량을 골라 호출할 수 있어요.`;
}
function updateGarageUI() {
  if (!ui) return;
  const type = state.pickVehicle || 'supercar';
  const active = state.driving && ((type === 'supercar' && state.driving === state.ownedNeon) || (state.summonedCar && state.driving === state.summonedCar));
  ui.updateGarage({ cash: state.cash, paintIndex: state.paintIndex, canSummon: !active, note: garageNoteText(), pickVehicle: state.pickVehicle });
}

function applyPaint(idx) {
  if (idx === state.paintIndex) { ui.toast('이미 같은 도색입니다', '', 1500); return; }
  if (state.cash < PRICES.paint) { ui.toast(`현금이 부족합니다 (도색 $${PRICES.paint} 필요)`, 'pink', 2200); return; }
  state.cash -= PRICES.paint;
  state.paintIndex = idx;
  if (state.ownedNeon) state.ownedNeon.model.setPaint(PAINTS[idx].color);
  if (economySys) economySys.syncPaint('supercar', idx);
  ui.setCash(state.cash, true);
  updateGarageUI();
  audio.uiClick(); audio.money(150);
  ui.toast(`🎨 SUPER CAR 도색 완료 — ${PAINTS[idx].name} (-$${PRICES.paint})`, 'gold', 2600);
  if (saveSys) saveSys.requestSave('paint');
}
function summonSportsCar() {
  const type = state.pickVehicle || 'supercar';
  const def = VEHICLE_DEFS[type] || VEHICLE_DEFS.supercar;
  if (state.driving && ((type === 'supercar' && state.driving === state.ownedNeon) || (state.summonedCar && state.driving === state.summonedCar))) {
    ui.toast(`이미 ${def.name}을(를) 운전 중입니다!`, '', 2200); return;
  }
  if (state.cash < PRICES.summon) { ui.toast(`현금이 부족합니다 (호출 $${PRICES.summon} 필요)`, 'pink', 2200); return; }
  const px = state.driving ? state.driving.x : state.player.x;
  const pz = state.driving ? state.driving.z : state.player.z;
  const spot = findFreeCarSpotNear(px, pz);
  if (!spot) { ui.toast('주변에 차를 세울 빈 공간이 없습니다. 도로 쪽으로 이동해 보세요', 'pink', 2600); return; }
  state.cash -= PRICES.summon;
  ui.setCash(state.cash, true);
  let car;
  if (type === 'supercar') {
    car = state.ownedNeon;
  } else {
    if (state.summonedCar && state.summonedCar !== state.driving) {
      scene.remove(state.summonedCar.model.group); removeFromVehicles(state.summonedCar);
      state.summonedCar = null;
    }
    car = addCar({ id: `summon-${type}`, type, x: spot.x, z: spot.z, yaw: spot.yaw, owned: true, tag: '호출' });
    state.summonedCar = car;
  }
  car.x = spot.x; car.z = spot.z; car.yaw = spot.yaw;
  car.vx = 0; car.vz = 0; car.speed = 0; car.lateral = 0; car.steer = 0;
  car.y = groundHeight(car.x, car.z);
  car.mode = 'parked'; car.braking = false; car.boosting = false; car.drifting = false;
  car.model.group.position.set(car.x, car.y, car.z); car.model.group.rotation.y = car.yaw; car.model.group.rotation.z = 0;
  if (fx) {
    fx.spawnSparks(car.x, car.y + 0.5, car.z, 26, 1.2);
    for (let i = 0; i < 8; i++) fx.spawnSmoke(car.x + (Math.random() - 0.5) * 2, car.y + 0.35, car.z + (Math.random() - 0.5) * 3, 0, 1.2, 0, 1.0, 0.85);
  }
  state.camSnap = false;
  audio.money(500);
  updateGarageUI();
  ui.toast(`🚗 ${def.name} 호출 완료! 근처에 도착했습니다 (-$${PRICES.summon})`, 'gold', 2800);
}

// ---------------------------------------------------------------- wanted & police (v2.6: multi-unit instant pursuit)
// ★1 → 2 cruisers, ★2 → 3, ★3 → 4, ★4 → 5, ★5 → 6 — they spawn just out of view (behind / flanking roads) and box the player in.
const COP_COUNTS = [0, 2, 3, 4, 5, 6];
function desiredCops(w) { return COP_COUNTS[clamp(Math.round(w || 0), 0, 5)]; }
// prop collider -> layout prop (built once props exist)
let colliderProp = new Map();
function nearestRoadPointClear(x, z, r) {
  for (const c of layout.colliders) {
    if (c.kind === 'downtown_tower' || c.kind && (c.hw !== undefined && Math.hypot(c.hw, c.hd) > 6)) continue; // buildings handled by lane sampling below
    if (Math.abs(x - c.x) > 40 || Math.abs(z - c.z) > 40) continue;
    if (pointToCollider(x, z, c) < r) return false;
  }
  return true;
}
function copCandidates(tx, tz) {
  const pts = [];
  if (tx > 330) {
    // v2.8 eastern districts: architecture strip boulevard (z=0) + skyscraper district plaza (z=-140)
    for (let x = 348; x <= 686; x += 12) pts.push({ x, z: 0 });
    for (let x = 360; x <= 680; x += 14) pts.push({ x, z: -140 });
    for (let x = 372; x <= 668; x += 16) { pts.push({ x, z: -104 }); pts.push({ x, z: -170 }); }
  } else if (tx > 190) {
    // DOWNTOWN: VANTA BOULEVARD (z=0, x 196..330) & PARK AVENUE (x=262, z -138..138)
    for (let x = 204; x <= 330; x += 12) pts.push({ x, z: 0 });
    for (let z = -132; z <= 132; z += 14) pts.push({ x: 262, z });
  } else {
    // legacy city grid: roads along every XS (varying z) and every ZS (varying x)
    for (const x of WORLD.XS) for (let z = -144; z <= 144; z += 16) pts.push({ x: x + 2.8, z });
    for (const z of WORLD.ZS) for (let x = -174; x <= 174; x += 16) pts.push({ x, z: z + 2.8 });
  }
  return pts;
}
function pickCopSpot(tx, tz, opts = {}) {
  const heading = opts.heading;
  const wantDist = opts.dist || 42;
  const behind = !!opts.behind, ahead = !!opts.ahead;
  let best = null, bestScore = 1e9;
  for (const p of copCandidates(tx, tz)) {
    const dx = p.x - tx, dz = p.z - tz, d = Math.hypot(dx, dz);
    if (d < 21 || d > 96) continue;
    if (state.police.some((c) => Math.hypot(c.car.x - p.x, c.car.z - p.z) < 8.5)) continue;
    if (!nearestRoadPointClear(p.x, p.z, 2.3)) continue;
    // also reject spots too close to the player's current view-forward direction when spawning fresh
    let score = Math.abs(d - wantDist) + Math.random() * 4;
    if (heading !== undefined && heading !== null) {
      const fx = Math.sin(heading), fz = Math.cos(heading);
      const fwd = (dx * fx + dz * fz) / (d || 1);
      if (behind) score += fwd * 34; else if (ahead) score -= fwd * 34;
      // slight preference for pure side/behind (out of the windscreen)
    }
    if (score < bestScore) { bestScore = score; best = p; }
  }
  if (best) return best;
  // loose fallback: any candidate at all in range
  let fb = null, fbd = 1e9;
  for (const p of copCandidates(tx, tz)) {
    const d = Math.hypot(p.x - tx, p.z - tz);
    if (d > 14 && d < 140 && d < fbd && !state.police.some((c) => Math.hypot(c.car.x - p.x, c.car.z - p.z) < 6)) { fbd = d; fb = p; }
  }
  return fb || { x: tx + 30, z: tz + 0 };
}
function spawnCop(tx, tz, opts = {}) {
  const s = pickCopSpot(tx, tz, opts);
  const yaw = Math.atan2(tx - s.x, tz - s.z);
  const car = addCar({ id: 'cop-' + (++state.copSeq), type: 'police', x: s.x, z: s.z, yaw, isPolice: true, owned: false });
  car.mode = 'police'; car.siren = true; car.aiMaxSpeed = 24;
  const cop = { car, stuckT: 0, reverseT: 0, reverseSteer: 1, slotLat: 0, rank: 0 };
  state.police.push(cop);
  return cop;
}
function relocateCop(cop, tx, tz, opts = {}) {
  const s = pickCopSpot(tx, tz, { dist: 52, ...opts });
  const car = cop.car;
  car.x = s.x; car.z = s.z; car.yaw = Math.atan2(tx - s.x, tz - s.z);
  car.vx = 0; car.vz = 0; car.speed = 0; car.lateral = 0; car.y = groundHeight(s.x, s.z);
  cop.stuckT = 0; cop.reverseT = 0;
}
function despawnCop(cop) {
  scene.remove(cop.car.model.group);
  removeFromVehicles(cop.car);
}
function clearPolice() {
  for (const cop of state.police) despawnCop(cop);
  state.police.length = 0;
  state.bustT = 0;
}
function removeFarthestCop(tx, tz) {
  if (!state.police.length) return;
  let idx = 0, far = -1;
  state.police.forEach((c, i) => { const d = Math.hypot(c.car.x - tx, c.car.z - tz); if (d > far) { far = d; idx = i; } });
  const cop = state.police[idx];
  despawnCop(cop);
  state.police.splice(idx, 1);
}
function addWanted(n, reason) {
  if (state.wantedLocked) return;
  const before = state.wanted;
  state.wanted = clamp(state.wanted + n, 0, 5);
  if (state.wanted === before) return;
  state.heat = state.time; state.evadeT = 0; state.policeSpawnCd = 0;
  ui.setWanted(state.wanted, false);
  audio.wantedUp();
  ui.toast(`★ 수배 ${state.wanted} — ${reason}`, 'pink', 2600);
  showCast('ryan', 'right', { duration: 2600 });
  // v2.6: the moment the heat rises, the full unit pack rolls in right behind / beside the player
  const target = state.driving ? { x: state.driving.x, z: state.driving.z } : { x: state.player.x, z: state.player.z };
  const heading = state.driving ? state.driving.yaw : state.player.yaw;
  const desired = desiredCops(state.wanted);
  let guard = 0;
  while (state.police.length < desired && guard++ < 8) spawnCop(target.x, target.z, { heading, behind: true, dist: 40 });
}
function busted() {
  state.bustT = 0;
  if (state.mission && state.mission.id === 'survive') {
    finishMission('fail', '🚔 경찰에게 체포되었습니다! 생존 실패');
    return;
  }
  if (missionSys && missionSys.current && missionSys.currentDef && missionSys.currentDef.failureConditions && missionSys.currentDef.failureConditions.busted) {
    missionSys.fail('경찰에게 체포됨');
  }
  const fine = Math.min(state.cash, 300 + state.wanted * 150);
  state.cash -= fine; ui.setCash(state.cash, true);
  if (state.driving) {
    const car = state.driving;
    car.vx = 0; car.vz = 0; car.speed = 0; car.lateral = 0; car.mode = 'parked'; car.braking = false; car.boosting = false;
    state.driving = null; state.player.onFoot = true;
    playerChar.setVisible(true); ui.setMode(true);
  }
  const spn = economySys ? economySys.getSpawnPoint() : null;
  const sx = spn ? spn.x : 26.5, sz = spn ? spn.z : -6.5, syaw = spn ? (spn.yaw || 0) : 0;
  Object.assign(state.player, { x: sx, z: sz, y: groundHeight(sx, sz), yOff: 0, vy: 0, grounded: true, vx: 0, vz: 0, speed: 0, yaw: syaw });
  if (playerChar) { playerChar.group.position.set(sx, groundHeight(sx, sz), sz); playerChar.group.rotation.set(0, syaw, 0, 'YXZ'); }
  state.camYaw = syaw; state.camSnap = true; state.camPitch = 0.24; state.camOrbit = 0;
  state.wanted = 0; state.wantedLocked = 0; state.evadeT = 0;
  clearPolice(); ui.setWanted(0, false);
  audio.missionFail();
  ui.toast(`🚔 체포됨! 벌금 $${fine} · ${spn ? '지정된 리스폰 지점' : '차고 앞'}으로 복귀`, 'pink', 3600);
  updateGarageUI();
  if (saveSys) saveSys.requestSave('busted');
}
function updateWantedAndPolice(dt, ctx) {
  const target = state.driving
    ? { x: state.driving.x + state.driving.vx * 0.32, z: state.driving.z + state.driving.vz * 0.32 }
    : { x: state.player.x, z: state.player.z };
  if (state.wanted <= 0) {
    if (state.police.length) clearPolice();
    state.bustT = 0; state.evadeT = 0;
    return;
  }
  const desired = desiredCops(state.wanted);
  const headingYaw = state.driving
    ? (Math.hypot(state.driving.vx, state.driving.vz) > 1.5 ? Math.atan2(state.driving.vx, state.driving.vz) : state.driving.yaw)
    : state.player.yaw;
  state.policeSpawnCd -= dt;
  let added = 0;
  while (state.police.length < desired && state.policeSpawnCd <= 0 && added < 2) {
    spawnCop(target.x, target.z, { heading: headingYaw, behind: true, dist: 42 });
    state.policeSpawnCd = 0.14; added++;
  }
  if (state.police.length > desired) removeFarthestCop(target.x, target.z);
  // flank slots: nearest cruiser takes the nose, the others split left/right/outer lanes to box the player in
  const SLOTS = [0, 2.9, -2.9, 5.0, -5.0, 1.4];
  const sorted = [...state.police].sort((c1, c2) => Math.hypot(c1.car.x - target.x, c1.car.z - target.z) - Math.hypot(c2.car.x - target.x, c2.car.z - target.z));
  sorted.forEach((cop, rank) => { cop.rank = rank; cop.slotLat = SLOTS[rank % SLOTS.length]; });
  const fx = Math.sin(headingYaw), fz = Math.cos(headingYaw), px = -fz, pz = fx;
  for (const cop of state.police) {
    cop.car.aiMaxSpeed = 26.5 + state.wanted * 2.9 + (state.wantedLocked ? 2.0 : 0);
    cop.car.siren = true;
    const ddx = target.x - cop.car.x, ddz = target.z - cop.car.z, dd = Math.hypot(ddx, ddz);
    // far → straight intercept; close → swing wide to the assigned flank lane, slightly behind the player's nose
    const k = clamp((36 - dd) / 18, 0, 1);
    const lane = cop.slotLat === 0 ? 0 : cop.slotLat;
    const aim = { x: target.x + px * lane * k - fx * (lane === 0 ? 0 : 1.4 * k), z: target.z + pz * lane * k - fz * (lane === 0 ? 0 : 1.4 * k) };
    const hit = stepPoliceCar(cop, dt, aim, ctx);
    if (hit && hit.impact > 5) {
      const d = Math.hypot(cop.car.x - state.player.x, cop.car.z - state.player.z);
      if (d < 45) audio.crash(Math.min(0.55, hit.impact / 26));
    }
    if (dd > 140) relocateCop(cop, target.x, target.z, { heading: headingYaw, ahead: Math.random() < 0.55, dist: 50 });
  }
  // bust check
  let minD = Infinity;
  for (const cop of state.police) minD = Math.min(minD, Math.hypot(cop.car.x - state.player.x, cop.car.z - state.player.z));
  const pSpeed = state.driving ? Math.abs(state.driving.speed) : 0;
  const close = state.driving ? (minD < 3.5 && pSpeed < 3.4) : (minD < 2.9);
  if (close) state.bustT += dt; else state.bustT = Math.max(0, state.bustT - dt * 1.3);
  if (state.bustT > 2.1) { busted(); return; }
  // evade (★0 release → all cruisers despawn, siren stops)
  if (!state.wantedLocked) {
    const far = minD > 42;
    if (far && state.time - state.heat > 3.5) state.evadeT += dt;
    else if (!far) state.evadeT = Math.max(0, state.evadeT - dt * 2.4);
    const need = 8 + state.wanted * 1.6;
    if (state.evadeT >= need) {
      const bonus = state.wanted * 250;
      const old = state.wanted;
      state.wanted = 0; state.evadeT = 0; state.heat = -99;
      clearPolice(); ui.setWanted(0, false);
      addCash(bonus, 'evade');
      audio.wantedClear();
      ui.toast(`★×${old} 수배 해제! 보너스 +$${bonus}`, 'green', 3600);
    }
  } else {
    state.evadeT = 0;
  }
}

// ---------------------------------------------------------------- missions
function showRaceCheckpoints(cur) {
  markers.checkpoints.forEach((c, i) => {
    const active = i === cur;
    c.group.visible = i === cur || i === cur + 1;
    const col = active ? 0x27f4ff : 0x1b6f88;
    c.mainMat.color.setHex(col); c.glowMat.color.setHex(col); c.groundMat.color.setHex(col);
    c.glowMat.opacity = active ? 0.45 : 0.14;
    c.groundMat.opacity = active ? 0.35 : 0.10;
    c.group.scale.setScalar(1);
  });
}
function startMission(id) {
  const def = MISSION_DEFS[id];
  if (!def || state.mission) return;
  ensureAudio(); audio.missionStart();
  markers.setActiveMission(id);
  if (id === 'race') {
    state.mission = { id: 'race', timeLeft: def.time, cpIndex: 0, total: def.checkpoints.length };
    showRaceCheckpoints(0);
    ui.setMissionStatus('race', '진행 중 · 체크포인트 통과', true);
    ui.setObjective('체크포인트 레이스', `1/${def.checkpoints.length} · ${def.time.toFixed(1)}s`, false);
    ui.toast('🏁 체크포인트 레이스 시작! 네온 링을 순서대로 통과하세요', 'gold', 3200);
    showCast('danny', 'left', { duration: 3300 });
  } else if (id === 'survive') {
    state.mission = { id: 'survive', timeLeft: def.time };
    state.wanted = 3; state.wantedLocked = 3; state.heat = state.time; state.evadeT = 0; state.bustT = 0; state.policeSpawnCd = 0;
    ui.setWanted(3, false); audio.wantedUp();
    ui.setMissionStatus('survive', '진행 중 · 40초 생존', true);
    ui.setObjective('경찰 추격 생존', `${def.time.toFixed(1)}s`, true);
    ui.toast('🚨 수배 ★3 — 경찰을 40초 동안 따돌리세요!', 'pink', 3400);
    showCast('victor', 'left', { duration: 3300 });
  } else if (id === 'recover') {
    let sp = def.targetSpawn;
    if (!isCarSpotFree(sp.x, sp.z, sp.yaw)) {
      const alt = findFreeCarSpotNear(sp.x, sp.z);
      sp = alt ? { x: alt.x, z: alt.z, yaw: alt.yaw } : sp;
    }
    const tc = addCar({ id: 'recovery-target', type: 'sedan', x: sp.x, z: sp.z, yaw: sp.yaw, isTarget: true, owned: false, color: 0xff3ea8, tag: 'RECOVERY' });
    tc.mode = 'target'; tc.isTarget = true;
    state.recoveryCar = tc;
    state.mission = { id: 'recover', timeLeft: def.time };
    markers.setDropEmphasis(true);
    markers.setTargetVisible(true, { x: tc.x, y: tc.y, z: tc.z });
    ui.setMissionStatus('recover', '진행 중 · 차량 회수', true);
    ui.setObjective('차량 회수', '목표 차량 탈취', false);
    ui.toast('📦 차량 회수 시작 — 핑크 SEDAN을 탈취해 SUNSET GARAGE로!', 'gold', 3400);
    showCast('sophia', 'left', { duration: 3300 });
  }
  state.camSnap = false;
}
function tryStartMission(id) {
  if (id !== 'recover' && !state.driving) {
    audio.uiClick();
    ui.toast('레이스·생존 미션은 차량에 탑승한 채로 시작하세요!', 'pink', 2600);
    return;
  }
  startMission(id);
}
function finishMission(result, message) {
  const M = state.mission;
  if (!M) return;
  const id = M.id;
  for (const c of markers.checkpoints) c.group.visible = false;
  markers.setActiveMission(null);
  markers.setDropEmphasis(false);
  markers.setTargetVisible(false);
  state.wantedLocked = 0; state.bustT = 0;
  if (id === 'survive') {
    state.wanted = 0; state.evadeT = 0; state.heat = -99;
    clearPolice(); ui.setWanted(0, false);
  }
  if (id === 'recover' && state.recoveryCar) {
    const tc = state.recoveryCar;
    tc.isTarget = false;
    if (result === 'success') tc.owned = true;
    else if (state.driving !== tc) { scene.remove(tc.model.group); removeFromVehicles(tc); }
    state.recoveryCar = null;
  }
  state.mission = null;
  ui.hideObjective();
  ui.setMissionAbortVisible(false);
  if (result === 'success') {
    state.missionDone[id] = true;
    ui.setMissionStatus(id, '완료 · 다시 도전 가능', false);
    audio.missionSuccess();
    ui.toast(message, 'green', 4300);
    if (id === 'race') showCast('danny', 'left', { duration: 3400 });
    else if (id === 'survive') showCast('victor', 'left', { duration: 3400 });
    else if (id === 'recover') showCast('sophia', 'left', { duration: 3400 });
  } else if (result === 'fail') {
    ui.setMissionStatus(id, state.missionDone[id] ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
    audio.missionFail();
    ui.toast(message, 'pink', 3900);
    if (id === 'race') showCast('bradley', 'right', { duration: 3000 });
  } else {
    ui.setMissionStatus(id, state.missionDone[id] ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
    ui.toast(message || '미션을 포기했습니다', '', 2200);
  }
  updateGarageUI();
  if (saveSys) saveSys.requestSave('mission');
}
function abortMission() {
  const M = state.mission;
  if (!M) return;
  const id = M.id;
  if (id === 'survive') { state.wanted = 0; state.wantedLocked = 0; state.evadeT = 0; clearPolice(); ui.setWanted(0, false); }
  if (id === 'recover' && state.recoveryCar) {
    const tc = state.recoveryCar; tc.isTarget = false;
    if (state.driving !== tc) { scene.remove(tc.model.group); removeFromVehicles(tc); }
    state.recoveryCar = null;
  }
  for (const c of markers.checkpoints) c.group.visible = false;
  markers.setActiveMission(null); markers.setDropEmphasis(false); markers.setTargetVisible(false);
  state.wantedLocked = 0; state.bustT = 0;
  state.mission = null;
  ui.hideObjective(); ui.setMissionAbortVisible(false);
  ui.setMissionStatus(id, state.missionDone[id] ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
  ui.toast('미션을 포기했습니다', '', 2000);
  updateGarageUI();
  if (saveSys) saveSys.requestSave('mission');
}
function updateMission(dt) {
  const M = state.mission;
  if (!M) return;
  M.timeLeft -= dt;
  const px = state.driving ? state.driving.x : state.player.x;
  const pz = state.driving ? state.driving.z : state.player.z;
  if (M.id === 'race') {
    const cps = MISSION_DEFS.race.checkpoints;
    const cp = cps[M.cpIndex];
    if (!cp) { finishMission('fail', '레이스 코스 오류'); return; }
    const d = Math.hypot(px - cp.x, pz - cp.z);
    if (state.driving && d < 5.8) {
      M.cpIndex++;
      audio.money(100);
      if (M.cpIndex >= cps.length) {
        const bonus = Math.max(0, Math.round(M.timeLeft)) * 20;
        const reward = MISSION_DEFS.race.reward + bonus;
        addCash(reward, 'race');
        finishMission('success', `🏁 레이스 완주! +$${reward} (시간 보너스 +$${bonus})`);
        return;
      }
      showRaceCheckpoints(M.cpIndex);
      ui.toast(`체크포인트 ${M.cpIndex}/${cps.length} 통과!`, '', 1100);
    }
    ui.setObjective('체크포인트 레이스', `${Math.min(M.cpIndex + 1, cps.length)}/${cps.length} · ${Math.max(0, M.timeLeft).toFixed(1)}s`, M.timeLeft < 10);
    if (M.timeLeft <= 0) { finishMission('fail', '⏱ 시간 초과! 레이스 실패'); return; }
  } else if (M.id === 'survive') {
    ui.setObjective('경찰 추격 생존', `${Math.max(0, M.timeLeft).toFixed(1)}s`, true);
    if (M.timeLeft <= 0) {
      const reward = MISSION_DEFS.survive.reward;
      addCash(reward, 'survive');
      finishMission('success', `🚨 40초 생존 성공! +$${reward}`);
      return;
    }
  } else if (M.id === 'recover') {
    const tc = state.recoveryCar;
    if (!tc) { finishMission('fail', '목표 차량이 사라졌습니다'); return; }
    if (state.driving === tc) {
      markers.setTargetVisible(false);
      const dd = Math.hypot(tc.x - WORLD.GARAGE_DROP.x, tc.z - WORLD.GARAGE_DROP.z);
      ui.setObjective('차량 회수', `차고까지 ${Math.round(dd)}m`, dd < 12);
      if (dd < 5.8) {
        const reward = MISSION_DEFS.recover.reward;
        addCash(reward, 'recover');
        finishMission('success', `📦 차량 회수 완료! +$${reward}`);
        return;
      }
    } else {
      markers.setTargetVisible(true, { x: tc.x, y: tc.y, z: tc.z });
      ui.setObjective('차량 회수', `목표 차량 탈취 · ${Math.max(0, M.timeLeft).toFixed(0)}s`, false);
    }
    if (M.timeLeft <= 0) { finishMission('fail', '⏱ 시간 초과! 차량 회수 실패'); return; }
  }
}

// ---------------------------------------------------------------- context / interactions
function computeContext() {
  if (state.mode !== 'play' || state.enterAnim) return null;
  const px = state.driving ? state.driving.x : state.player.x;
  const pz = state.driving ? state.driving.z : state.player.z;
  if (!state.mission) {
    let bestM = null, bd = 5.0;
    for (const m of Object.values(MISSION_DEFS)) {
      const d = Math.hypot(px - m.marker.x, pz - m.marker.z);
      if (d < bd) { bd = d; bestM = m; }
    }
    if (bestM) {
      const needsCar = !state.driving && bestM.id !== 'recover';
      return { kind: 'mission', mission: bestM, text: `미션 시작 · ${bestM.name}${needsCar ? ' (차량 필요)' : ''}`, touch: '시작' };
    }
  }
  if (missionSys && !state.mission) {
    const mctx = missionSys.getContext(px, pz, !!state.driving);
    if (mctx) return mctx;
  }
  if (state.driving) {
    const car = state.driving;
    if (!state.mission || state.mission.id !== 'recover') {
      const dd = Math.hypot(car.x - WORLD.GARAGE_DROP.x, car.z - WORLD.GARAGE_DROP.z);
      if (dd < 5.2 && Math.abs(car.speed) < 1.8) return { kind: 'garage', text: '차고 메뉴 열기 · 도색 / 차량 호출', touch: '차고' };
    }
    return null;
  }
  const lucas = state.castNpcs.find((n) => n.id === 'lucas');
  const lucasD = lucas ? Math.hypot(px - lucas.x, pz - lucas.z) : Infinity;
  const lm = landmarkSys ? landmarkSys.nearest(px, pz, 3.4) : null;
  if (lm && lm.dist <= lucasD) {
    return { kind: 'place', placeId: lm.entry.loc.id, text: `입장/보기 · ${lm.entry.loc.kr}`, touch: '보기' };
  }
  if (lucas && lucasD < 3.2) {
    return { kind: 'lucas', text: '차고 메뉴 열기 · 도색 / 차량 호출 (24/7)', touch: '차고' };
  }
  let best = null, bd = 5.4;
  for (const car of state.vehicles) {
    if (car.mode === 'traffic' && Math.abs(car.speed) > 16) continue;
    const d = Math.hypot(car.x - px, car.z - pz);
    if (d < bd) { bd = d; best = car; }
  }
  if (best) {
    let action = '탑승', tl = '탑승';
    if (best.mode === 'traffic') { action = '탈취'; tl = '탈취'; }
    else if (best.isTarget && state.mission && state.mission.id === 'recover') { action = '목표 차량 탈취'; tl = '탈취'; }
    return { kind: 'car', car: best, text: `${action} · ${best.def.name}`, touch: tl };
  }
  return null;
}
function startEnterCar(car) {
  if (state.enterAnim || state.driving) return;
  const p = state.player;
  const d = Math.hypot(car.x - p.x, car.z - p.z);
  if (d > 5.8) return;
  if (car.mode === 'traffic' && Math.abs(car.speed) > 16) { ui.toast('너무 빠른 차는 탈취할 수 없습니다!', 'pink', 1800); return; }
  const lx = Math.cos(car.yaw), lz = -Math.sin(car.yaw);
  state.enterAnim = {
    car, t: 0, dur: 0.34, sx: p.x, sz: p.z, sy: p.y,
    door: { x: car.x + lx * 1.55, z: car.z + lz * 1.55 },
  };
  p.vx = 0; p.vz = 0; p.speed = 0;
  audio.uiClick();
}
function finishEnterCar(car) {
  const wasPolice = car.isPolice, wasAI = car.isAI;
  if (wasPolice) {
    state.police = state.police.filter((c) => c.car !== car);
    car.siren = false;
  }
  if (wasAI || wasPolice) state.traffic = state.traffic.filter((t) => t.car !== car);
  car.isAI = false; car.isPolice = false; car.mode = 'player'; car.aiMaxSpeed = 0;
  car.steer = 0; car.boosting = false; car.braking = false; car.siren = false;
  state.driving = car;
  state.player.onFoot = false;
  state.player.x = car.x; state.player.z = car.z; state.player.y = car.y;
  playerChar.setVisible(false);
  state.camSnap = true; state.camOrbit = 0; state.camPitch = CAM_PITCH.driveNeutral;
  updateLookUpUI();
  ui.setMode(false);
  if (wasAI || wasPolice) {
    if (!state.wantedLocked) addWanted(1, wasPolice ? '경찰차 탈취!' : '차량 탈취!');
    else ui.toast('차량 탈취!', 'pink', 1600);
  }
  if (car.isTarget && state.mission && state.mission.id === 'recover') {
    markers.setTargetVisible(false);
    ui.toast('목표 차량 확보! 이제 차고(SUNSET GARAGE)로 배달하세요', 'gold', 2800);
  }
  ui.setCameraLabel(['CHASE', 'FAR', 'HOOD'][state.cameraMode]);
}
function exitCar() {
  const car = state.driving;
  if (!car || state.enterAnim) return;
  if (Math.abs(car.speed) > 7.5) { ui.toast('브레이크로 속도를 줄인 뒤 하차하세요!', 'pink', 1800); return; }
  const fx1 = Math.sin(car.yaw), fz1 = Math.cos(car.yaw);
  const lx = Math.cos(car.yaw), lz = -Math.sin(car.yaw);
  const cands = [
    [car.x + lx * 1.65, car.z + lz * 1.65],
    [car.x - lx * 1.65, car.z - lz * 1.65],
    [car.x - fx1 * 3.1, car.z - fz1 * 3.1],
    [car.x + fx1 * 3.1, car.z + fz1 * 3.1],
  ];
  let spot = cands.find(([cx, cz]) => isPlayerSpotFree(cx, cz)) || { 0: cands[0][0], 1: cands[0][1] };
  const sx = Array.isArray(spot) ? spot[0] : spot.x, sz = Array.isArray(spot) ? spot[1] : spot.z;
  car.mode = 'parked'; car.braking = false; car.boosting = false; car.drifting = false; car.throttleIn = 0;
  car.vx *= 0.55; car.vz *= 0.55;
  state.driving = null;
  state.player.onFoot = true;
  Object.assign(state.player, { x: sx, z: sz, y: groundHeight(sx, sz), yaw: car.yaw, vx: 0, vz: 0, vy: 0, yOff: 0, grounded: true, speed: 0 });
  state.camYaw = car.yaw; state.camPitch = CAM_PITCH.footNeutral; state.camSnap = true; state.camOrbit = 0;
  updateLookUpUI();
  playerChar.setVisible(true); ui.setMode(true);
  ui.setCameraLabel(['CHASE', 'FAR', 'CLOSE'][state.cameraMode]);
  audio.uiClick();
}
function interact() {
  if (state.mode !== 'play' || state.paused || state.enterAnim) return;
  ensureAudio();
  const ctx = computeContext();
  if (ctx) {
    if (ctx.kind === 'mission') { tryStartMission(ctx.mission.id); return; }
    if (ctx.kind === 'mission_action') { if (missionSys && missionSys.tryInteract(ctx)) return; }
    if (ctx.kind === 'car') { startEnterCar(ctx.car); return; }
    if (ctx.kind === 'garage') { ui.openDrawer('garage'); audio.uiClick(); return; }
    if (ctx.kind === 'lucas') { ui.openDrawer('garage'); audio.uiClick(); return; }
    if (ctx.kind === 'place') { openPlaceModal(ctx.placeId); audio.uiClick(); return; }
  }
  if (state.driving) exitCar();
}
function doJump() {
  const p = state.player;
  if (state.mode !== 'play' || state.paused || state.driving || state.enterAnim || !p.grounded) return;
  p.vy = 7.3; p.grounded = false;
}

// ---------------------------------------------------------------- player on foot / driving
function resolvePlayerStatic() {
  const p = state.player;
  const r = 0.42;
  for (let iter = 0; iter < 2; iter++) {
    for (const c of layout.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z;
      let nx = 0, nz = 0, pen = 0;
      if (c.shape === 'circle') {
        const minD = r + c.r;
        if (Math.abs(dx) > minD || Math.abs(dz) > minD) continue;
        const d = Math.hypot(dx, dz);
        if (d >= minD) continue;
        if (d > 0.0001) { nx = dx / d; nz = dz / d; } else { nx = 1; nz = 0; }
        pen = minD - d;
      } else {
        if (Math.abs(dx) > c.hw + r || Math.abs(dz) > c.hd + r) continue;
        const qx = clamp(dx, -c.hw, c.hw), qz = clamp(dz, -c.hd, c.hd);
        const ddx = dx - qx, ddz = dz - qz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r) continue;
        if (d2 > 0.000001) { const d = Math.sqrt(d2); nx = ddx / d; nz = ddz / d; pen = r - d; }
        else {
          const px = c.hw - Math.abs(dx), pz = c.hd - Math.abs(dz);
          if (px < pz) { nx = Math.sign(dx) || 1; nz = 0; pen = px + r; } else { nx = 0; nz = Math.sign(dz) || 1; pen = pz + r; }
        }
      }
      if (pen > 0) { p.x += nx * pen; p.z += nz * pen; }
    }
  }
}
// v2.9.1 — walkable union east of the original city. Rectangles overlap so crossing from one district to the next is seamless:
//   CITY      x -191..191        |z| ≤ 161.2
//   DOWNTOWN  x 191..333.6       |z| ≤ 141.5   (slab x 192..334, VANTA BOULEVARD along z=0)
//   STRIP     x 331.5..696.6     z  -40..17.2  (VANTA ARCHITECTURE STRIP, slab z -40..18)
//   SKY+LMs   x 333.2..696.6     z -233.5..-40 (SKYSCRAPER + WORLD LANDMARK DISTRICT, slab z -236..-40)
// v2.9.1 fix: x 191..192.5 used to snap straight back to 191 — an invisible wall at the EAST SIDE edge (user report).
// Rectangles overlap by ≥0.4 m so the nearest-point resolver always lets you step across a seam (no invisible seam walls).
const WALK_RECTS = [
  { x0: 191.0, x1: 333.6, z0: -141.5, z1: 141.5 },   // DOWNTOWN DISTRICT (slab x 192..334, z -144..144)
  { x0: 331.5, x1: 696.6, z0: -40.0, z1: 17.2 },      // VANTA ARCHITECTURE STRIP (x 334..694, z -40..18)
  { x0: 333.2, x1: 696.6, z0: -233.5, z1: -40.0 },    // SKYSCRAPER + WORLD LANDMARK DISTRICT (x 334..700, z -236..-40)
  { x0: 190.5, x1: 191.0, z0: -161.2, z1: 161.2 },    // city east edge — stays put instead of teleporting when blocked
];
function clampPlayerBounds() {
  const p = state.player;
  if (p.x > 191) {
    let bx = p.x, bz = p.z, bd = Infinity;
    for (const r of WALK_RECTS) {
      const cx = clamp(p.x, r.x0, r.x1), cz = clamp(p.z, r.z0, r.z1);
      const d = (cx - p.x) * (cx - p.x) + (cz - p.z) * (cz - p.z);
      if (d < bd) { bd = d; bx = cx; bz = cz; }
    }
    p.x = bx; p.z = bz;
    return;
  }
  if (Math.abs(p.z) > 161.2 && p.x > -191) p.x = -191;
  if (p.x > 191) p.x = 191;
  if (Math.abs(p.z) > 175.5) p.z = Math.sign(p.z) * 175.5;
  if (p.x <= -191) {
    if (p.x < -212.2) {
      // pier deck reaches far into the ocean; the beach sand is freely walkable down to the shoreline (-266)
      if (Math.abs(p.z) <= 4.15) p.x = Math.max(p.x, -334.6);
      else p.x = Math.max(p.x, -266.0);
    }
    p.z = clamp(p.z, -175.5, 175.5);
  } else {
    p.z = clamp(p.z, -161.2, 161.2);
  }
}
function updateOnFoot(dt, opt) {
  const p = state.player;
  let f = 0, r = 0, sprint = false;
  if (opt && opt.foot) { f = opt.foot.f || 0; r = opt.foot.r || 0; sprint = !!opt.foot.sprint; }
  else {
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) r += 1;
    if (keys.KeyA || keys.ArrowLeft) r -= 1;
    f += joy.y; r += joy.x;
    sprint = !!(keys.ShiftLeft || keys.ShiftRight || touch.sprint);
  }
  const mag = Math.hypot(f, r);
  if (mag > 1 && !(opt && opt.foot)) { f /= mag; r /= mag; }
  else if (mag > 1) { const k = mag; f /= k; r /= k; }
  const moving = Math.hypot(f, r) > 0.08;
  const targetSpeed = moving ? (sprint ? 8.6 : 4.9) : 0;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 10);
  if (moving) {
    const Fx = Math.sin(state.camYaw), Fz = Math.cos(state.camYaw);
    const Rx = -Math.cos(state.camYaw), Rz = Math.sin(state.camYaw); // screen right
    const dx = Fx * f + Rx * r, dz = Fz * f + Rz * r;
    const l = Math.hypot(dx, dz) || 1;
    const ty = Math.atan2(dx / l, dz / l);
    p.yaw = angleLerp(p.yaw, ty, dt * 11);
    p.vx = (dx / l) * p.speed; p.vz = (dz / l) * p.speed;
    if (state.time - state.lastDragTime > 1.0) state.camYaw = angleLerp(state.camYaw, p.yaw, dt * 1.7);
  } else {
    p.vx *= Math.exp(-12 * dt); p.vz *= Math.exp(-12 * dt);
    if (p.speed < 0.06) p.speed = 0;
  }
  p.x += p.vx * dt; p.z += p.vz * dt;
  if (moving && p.grounded) {
    state.footT = (state.footT || 0) - dt;
    if (state.footT <= 0) {
      state.footT = sprint ? 0.27 : 0.41;
      const surface = p.x < -212 ? 'sand' : (p.x < -192 ? 'boardwalk' : 'street');
      audio.footstep(surface);
    }
  }
  if (!p.grounded) {
    p.vy -= 23 * dt; p.yOff += p.vy * dt;
    if (p.yOff <= 0) { p.yOff = 0; p.vy = 0; p.grounded = true; }
  }
  resolvePlayerStatic();
  clampPlayerBounds();
  p.y = groundHeight(p.x, p.z);
}
function checkPedHits(car) {
  if (Math.abs(car.speed) < 2.0) return;
  const circles = carCircles(car);
  for (const ped of state.peds) {
    if (!ped.active || ped.knocked > 0) continue;
    const px = ped.model.group.position.x, pz = ped.model.group.position.z;
    for (const cc of circles) {
      if (Math.hypot(px - cc.x, pz - cc.z) < cc.r + 0.1) {
        ped.knocked = 2.2;
        ped.kvx = car.vx * 0.45 + (Math.random() - 0.5) * 2;
        ped.kvz = car.vz * 0.45 + (Math.random() - 0.5) * 2;
        audio.crash(0.42);
        if (Math.abs(car.speed) > 3.5 && state.crimeCooldown <= 0) { state.crimeCooldown = 0.5; addWanted(1, '보행자 충돌!'); }
        fx.spawnSmoke(px, groundHeight(px, pz) + 0.4, pz, ped.kvx * 0.5, 1.2, ped.kvz * 0.5, 0.9, 0.8);
        break;
      }
    }
  }
}
function handleImpact(hit, car) {
  if (!hit || hit.impact < 1.0) return;
  if (state.mission && state.mission.id === 'race' && hit.impact > 3.0 && state.castCd.bradley <= 0) {
    state.castCd.bradley = 7; showCast('bradley', 'right', { duration: 2800 });
  }
  if (state.time - state.lastImpactSfx > 0.1) {
    audio.crash(clamp(hit.impact / 16, 0.2, 1));
    state.lastImpactSfx = state.time;
  }
  state.shake = Math.min(1.2, state.shake + Math.min(0.9, hit.impact * 0.045));
  if (hit.impact > 4) {
    const rear = -car.def.length * 0.38;
    fx.spawnSparks(car.x + Math.sin(car.yaw) * rear, car.y + 0.5, car.z + Math.cos(car.yaw) * rear, Math.min(26, Math.round(6 + hit.impact * 0.9)), Math.min(1.5, 0.6 + hit.impact * 0.05));
  }
  if (handlePropImpact(hit, car)) return;         // smashed street prop: debris flies, its own sound + escalation
  const cid = hit.collider ? hit.collider.id || '' : '';
  const isBound = cid.startsWith('bound-');
  if (hit.impact > 10 && state.crimeCooldown <= 0 && !isBound && state.driving) {
    state.crimeCooldown = 1.0;
    addWanted(1, '고속 충돌!');
  }
}

// ---------------------------------------------------------------- v2.6 street destruction: shatter props → flying debris, hydrant water jet, instant heat
const PROP_SMASH_MIN = {
  cone: 1.2, trash_round: 2.0, trash_wheel: 2.2, barricade: 2.2, news_box: 2.4, newspaper: 2.4,
  sign_stop: 2.2, sign_oneway: 2.2, sign_speed: 2.2, sign_dne: 2.2, street_sign: 2.2,
  bollard: 2.6, hydrant: 2.6, mailbox: 3.0, city_bench: 3.2, bike_rack: 3.2, drum: 2.4, utility_box: 5.0,
};
const PROP_DEBRIS_MASS = { cone: 0.35, trash_round: 0.7, trash_wheel: 0.8, news_box: 1.0, newspaper: 1.0, sign_stop: 1.0, sign_oneway: 1.0, sign_speed: 1.0, sign_dne: 1.0, street_sign: 1.0, bollard: 1.6, hydrant: 2.4, mailbox: 2.0, city_bench: 2.8, bike_rack: 2.6, drum: 1.5, utility_box: 3.4 };
let WATER_TEX = null;
function getWaterTex() {
  if (WATER_TEX) return WATER_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.45, 'rgba(210,236,255,0.65)'); gr.addColorStop(1, 'rgba(180,220,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  WATER_TEX = new THREE.CanvasTexture(c); WATER_TEX.colorSpace = THREE.SRGBColorSpace; WATER_TEX.needsUpdate = true; return WATER_TEX;
}
function spawnHydrantJet(prop) {
  const N = 70;
  const pos = new Float32Array(N * 3), vel = [];
  const y0 = (prop.y || 0.15) + 0.34;
  for (let i = 0; i < N; i++) {
    pos[i * 3] = prop.x; pos[i * 3 + 1] = y0 + Math.random() * 1.8; pos[i * 3 + 2] = prop.z;
    vel.push({ vx: (Math.random() - 0.5) * 1.7, vy: 5.6 + Math.random() * 5.2, vz: (Math.random() - 0.5) * 1.7, t: Math.random() });
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: getWaterTex(), color: 0xd7efff, size: 0.40, sizeAttenuation: true, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  state.waterJets.push({ pts, vel, x: prop.x, y: y0, z: prop.z, t: 0, ttl: 10 });
  audio.hydrantBurst();
}
function updateWaterJets(dt) {
  for (let i = state.waterJets.length - 1; i >= 0; i--) {
    const j = state.waterJets[i]; j.t += dt;
    const arr = j.pts.geometry.attributes.position;
    for (let k = 0; k < j.vel.length; k++) {
      const p = j.vel[k]; p.t += dt; p.vy -= 15 * dt;
      if (p.t > 1.05 || arr.getY(k) < j.y - 0.15) {
        p.vx = (Math.random() - 0.5) * 1.8; p.vy = 5.4 + Math.random() * 5.4; p.vz = (Math.random() - 0.5) * 1.8; p.t = 0;
        arr.setXYZ(k, j.x, j.y, j.z);
      } else arr.setXYZ(k, arr.getX(k) + p.vx * dt, arr.getY(k) + p.vy * dt, arr.getZ(k) + p.vz * dt);
    }
    arr.needsUpdate = true;
    if (j.t > j.ttl - 1.4) j.pts.material.opacity = Math.max(0, 0.92 * (j.ttl - j.t) / 1.4);
    if (j.t > j.ttl) { scene.remove(j.pts); j.pts.geometry.dispose(); j.pts.material.dispose(); state.waterJets.splice(i, 1); }
  }
}
function handlePropImpact(hit, car) {
  if (!hit || !hit.collider || car !== state.driving) return false;
  const prop = colliderProp.get(hit.collider);
  if (!prop) return false;
  const kind = prop.type, minImp = PROP_SMASH_MIN[kind];
  if (minImp === undefined) return false;              // dumpster / phone booth / lamps / signals stay solid
  if (hit.impact < minImp) return false;
  if (propsSys.shattered.has(prop.id)) return false;
  const res = propsSys.shatter(prop.id);
  if (!res) return false;
  // remove the collider so the car ploughs through the cleared spot
  const ci = layout.colliders.indexOf(hit.collider);
  if (ci >= 0) layout.colliders.splice(ci, 1);
  scene.add(res.group);
  const mass = PROP_DEBRIS_MASS[kind] || 1.2;
  const nx = hit.nx || 0, nz = hit.nz || 0;            // push-out normal (collider → car): debris flies the other way
  const dx = -nx, dz = -nz, spd = Math.max(3, Math.abs(hit.impact));
  const kick = (0.55 + 0.75 / mass) * Math.min(1.25, spd / 14);
  state.debris.push({
    group: res.group, t: 0, ttl: 16, kind, settled: false,
    vx: dx * spd * kick + (Math.random() - 0.5) * 1.4, vz: dz * spd * kick + (Math.random() - 0.5) * 1.4,
    vy: Math.min(8.5, (1.4 + spd * 0.15) / Math.sqrt(mass)) + Math.random() * 1.1,
    avx: (Math.random() - 0.5) * 10 / Math.sqrt(mass), avy: (Math.random() - 0.5) * 8, avz: (Math.random() - 0.5) * 10 / Math.sqrt(mass),
  });
  const py = (prop.y || 0.15);
  fx.spawnSparks(prop.x + dx * 0.2, py + 0.55, prop.z + dz * 0.2, 18, 1.2);
  fx.spawnSmoke(prop.x, py + 0.45, prop.z, dx * 1.6, 1.0, dz * 1.6, 1.2, 0.86);
  fx.spawnSmoke(prop.x + dx * 0.7, py + 0.7, prop.z + dz * 0.7, dx * 2.4, 1.4, dz * 2.4, 0.95, 0.8);
  if (state.time - state.lastImpactSfx > 0.06) { audio.smash(clamp(0.5 + hit.impact / 20, 0.45, 1)); state.lastImpactSfx = state.time; }
  state.shake = Math.min(1.35, state.shake + 0.22 + Math.min(0.55, hit.impact * 0.028));
  state.destroyedProps++;
  if (kind === 'hydrant') spawnHydrantJet(prop);
  // instant heat: every hit adds a star (0.28s cooldown so one bumper-crash doesn't chain-fire), every 2nd prop in a 4s streak adds another
  state.rampage = (state.time - state.lastRampageT < 4.0) ? state.rampage + 1 : 1;
  state.lastRampageT = state.time;
  let stars = 0;
  if (state.propCrimeCd <= 0) { stars += 1; state.propCrimeCd = 0.28; }
  if (state.rampage % 2 === 0) stars += 1;
  if (stars > 0) addWanted(Math.min(2, stars), state.rampage >= 3 ? '연속 소품 파괴!' : '소품 파괴!');
  return true;
}
function updateDebris(dt) {
  state.propCrimeCd = Math.max(0, state.propCrimeCd - dt);
  state.trafficCrimeCd = Math.max(0, state.trafficCrimeCd - dt);
  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i]; d.t += dt; const g = d.group;
    if (!d.settled) {
      d.vy -= 20 * dt;
      g.position.x += d.vx * dt; g.position.y += d.vy * dt; g.position.z += d.vz * dt;
      g.rotation.x += d.avx * dt; g.rotation.y += d.avy * dt; g.rotation.z += d.avz * dt;
      const gy = groundHeight(g.position.x, g.position.z) + 0.07;
      if (g.position.y <= gy) {
        g.position.y = gy;
        if (d.vy < -2.4) {
          d.vy = -d.vy * 0.36; d.vx *= 0.60; d.vz *= 0.60; d.avx *= 0.55; d.avy *= 0.55; d.avz *= 0.55;
          if (d.kind === 'hydrant' || d.kind === 'trash_round' || d.kind === 'trash_wheel') audio.smash(0.32);
        } else { d.settled = true; d.vy = 0; d.vx *= 0.25; d.vz *= 0.25; }
      }
    } else {
      const f = Math.exp(-6 * dt);
      d.vx *= f; d.vz *= f;
      g.position.x += d.vx * dt; g.position.z += d.vz * dt;
      g.rotation.x *= Math.exp(-2.2 * dt); g.rotation.z *= Math.exp(-2.2 * dt);
    }
    if (d.t > d.ttl) {
      const k = Math.max(0, 1 - (d.t - d.ttl) / 0.7);
      g.scale.setScalar(k);
      if (k <= 0.02) { scene.remove(g); g.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); state.debris.splice(i, 1); }
    }
  }
  updateWaterJets(dt);
}
function drivePlayer(dt, opt, ctx) {
  const car = state.driving;
  let inp;
  if (opt && opt.drive) inp = opt.drive;
  else {
    const throttle = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) + (touch.gas ? 1 : 0);
    const steer = ((keys.KeyA || keys.ArrowLeft) ? 1 : 0) - ((keys.KeyD || keys.ArrowRight) ? 1 : 0) + (touch.left ? 1 : 0) - (touch.right ? 1 : 0);
    inp = {
      throttle: clamp(throttle, -1, 1), steer: clamp(steer, -1, 1),
      drift: !!(keys.Space || touch.drift), nitro: !!(keys.ShiftLeft || keys.ShiftRight || touch.nitro), brake: !!touch.brake,
    };
  }
  const wasBoost = car.boosting;
  const hit = stepCarPhysics(car, dt, inp, ctx);
  if (car.boosting && !wasBoost) audio.nitroBurst();
  if (hit) handleImpact(hit, car);
  if (car.drifting) {
    fx.emitTireFX(car, dt, clamp(Math.abs(car.lateral) / 8 + 0.4, 0.4, 1.2));
    state.skidLevel = clamp(Math.abs(car.lateral) / 9 + Math.abs(car.speed) / 95, 0.25, 1);
  } else if (car.braking && Math.abs(car.speed) > 11) {
    fx.emitTireFX(car, dt, 0.6);
    state.skidLevel = 0.42;
  } else state.skidLevel = Math.max(0, state.skidLevel - dt * 4);
  state.player.x = car.x; state.player.z = car.z; state.player.y = car.y;
  checkPedHits(car);
}

// ---------------------------------------------------------------- peds
function updatePeds(dt) {
  for (const ped of state.peds) {
    if (!ped.active) continue;
    const g = ped.model.group;
    if (ped.knocked > 0) {
      ped.knocked -= dt;
      const nx = g.position.x + ped.kvx * dt, nz = g.position.z + ped.kvz * dt;
      ped.kvx *= Math.exp(-3.2 * dt); ped.kvz *= Math.exp(-3.2 * dt);
      g.position.set(nx, groundHeight(nx, nz), nz);
      ped.model.update(dt, 0, Math.max(0.02, ped.knocked));
      if (ped.knocked <= 0) { ped.model.model.rotation.x = 0; ped.model.model.position.y = 0; }
      continue;
    }
    if (ped.fleeT > 0) ped.fleeT -= dt;
    // dodge: a fast car is heading straight at this pedestrian → jump sideways / sprint out of the lane
    if (ped.fleeT <= 0 && !ped.fdx && !ped.fdz) {
      for (const car of state.vehicles) {
        if (Math.abs(car.speed) < 6.2) continue;
        const dx = g.position.x - car.x, dz = g.position.z - car.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 44) continue;
        const fwdx = Math.sin(car.yaw), fwdz = Math.cos(car.yaw);
        const dirSign = car.speed >= 0 ? 1 : -1;
        const fx = fwdx * dirSign, fz = fwdz * dirSign;
        const ahead = dx * fx + dz * fz;
        if (ahead < 0.3 || ahead > 7.0) continue;
        const lat = dx * fz - dz * fx; // signed lateral offset from the car's line
        if (Math.abs(lat) > 2.25) continue;
        const side = Math.abs(lat) < 0.08 ? (Math.floor(ped.s) % 2 ? 1 : -1) : Math.sign(lat);
        const rvx = fz * side, rvz = -fx * side;
        // pick the free side (no static collider / cast NPC within reach)
        let sx = 0, sz = 0;
        for (const tryS of [1, -1]) {
          const tx = g.position.x + rvx * 1.12 * tryS, tz = g.position.z + rvz * 1.12 * tryS;
          let free = true;
          for (const c of layout.colliders) {
            if (Math.abs(c.x - tx) > 4.2 || Math.abs(c.z - tz) > 4.2) continue;
            if (pointToCollider(tx, tz, c) < 0.38) { free = false; break; }
          }
          if (free) { sx = rvx * tryS; sz = rvz * tryS; break; }
        }
        if (sx || sz) { ped.fleeT = 1.35; ped.fdx = sx; ped.fdz = sz; ped.dodgeAmp = 0; }
        break;
      }
    }
    const fleeing = ped.fleeT > 0;
    if (!fleeing) ped.s += ped.dir * ped.speed * dt;
    const p = samplePedPath(ped.def, ped.s);
    const k = Math.min(1, dt * (fleeing ? 10 : 5));
    ped.dodgeAmp += ((fleeing ? 1.12 : 0) - ped.dodgeAmp) * k;
    let nx = p.x, nz = p.z;
    if (ped.fdx || ped.fdz) {
      nx += ped.fdx * ped.dodgeAmp; nz += ped.fdz * ped.dodgeAmp;
      if (!fleeing && ped.dodgeAmp < 0.02) { ped.dodgeAmp = 0; ped.fdx = 0; ped.fdz = 0; nx = p.x; nz = p.z; }
    }
    g.position.set(nx, groundHeight(nx, nz), nz);
    if (fleeing) {
      g.rotation.y = Math.atan2(ped.fdx, ped.fdz);
      ped.model.update(dt, 5.8, 0);
    } else {
      g.rotation.y = ped.dir >= 0 ? p.yaw : p.yaw + Math.PI;
      ped.model.update(dt, ped.speed, 0);
    }
  }
}

// ---------------------------------------------------------------- collisions between dynamic cars
function resolveDynamicCarCollisions() {
  const dyn = [];
  for (const car of state.vehicles) {
    if (car.mode === 'traffic') continue;
    if (car === state.driving || car.mode === 'police' || Math.abs(car.vx) + Math.abs(car.vz) > 0.05) dyn.push(car);
  }
  for (let i = 0; i < dyn.length; i++) for (let j = i + 1; j < dyn.length; j++) {
    const a = dyn[i], b = dyn[j];
    if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue;
    const hit = collideCars(a, b);
    if (hit && hit.impact > 1.2) {
      if (a === state.driving) handleImpact(hit, a);
      else if (b === state.driving) handleImpact(hit, b);
    }
  }
}

// ---------------------------------------------------------------- main simulation step
function stepGame(dt, opt = {}) {
  state.time += dt;
  state.crimeCooldown = Math.max(0, state.crimeCooldown - dt);
  for (const k in state.castCd) state.castCd[k] = Math.max(0, state.castCd[k] - dt);
  const ctx = { colliders: layout.colliders };

  if (state.enterAnim) {
    const ea = state.enterAnim;
    ea.t += dt;
    const k = Math.min(1, ea.t / ea.dur);
    const e = k * k * (3 - 2 * k);
    const p = state.player;
    p.x = lerp(ea.sx, ea.door.x, e); p.z = lerp(ea.sz, ea.door.z, e);
    p.y += (groundHeight(p.x, p.z) - p.y) * Math.min(1, dt * 12);
    p.yaw = angleLerp(p.yaw, Math.atan2(ea.car.x - ea.sx, ea.car.z - ea.sz), dt * 13);
    if (ea.t >= ea.dur) { state.enterAnim = null; finishEnterCar(ea.car); }
  }

  if (state.driving && !state.enterAnim) drivePlayer(dt, opt, ctx);
  else if (!state.enterAnim) updateOnFoot(dt, opt);

  const playerCar = state.driving;

  // AI traffic (traffic density varies with time of day via NPCScheduleManager)
  const trafficMul = worldSim ? worldSim.trafficMultiplier(worldSim.hourFloat) : 1;
  for (const ai of state.traffic) {
    if (ai.baseSpeed === undefined) ai.baseSpeed = ai.speed;
    ai.speed = ai.baseSpeed * (0.55 + 0.45 * trafficMul);
    updateTrafficCar(ai.car, dt, ai);
    if (playerCar && Math.abs(ai.car.x - playerCar.x) < 9 && Math.abs(ai.car.z - playerCar.z) < 9) {
      const hit = collideCars(playerCar, ai.car, { bStatic: true });
      if (hit) {
        ai.stun = Math.max(ai.stun, 0.85 + Math.min(2.2, hit.impact * 0.085));
        handleImpact(hit, playerCar);
        if (hit.impact > 2.4 && state.trafficCrimeCd <= 0) {
          state.trafficCrimeCd = 0.45;
          addWanted(1, '차량 추돌!');
          fx.spawnSparks(ai.car.x + hit.nx * 1.2, ai.car.y + 0.7, ai.car.z + hit.nz * 1.2, 14, 1.0);
          fx.spawnSmoke(ai.car.x, ai.car.y + 0.8, ai.car.z, -hit.nx * 1.2, 0.8, -hit.nz * 1.2, 0.9, 0.8);
        }
      }
    }
  }

  // parked / target / other non-traffic, non-police cars coast to rest & resolve static
  for (const car of state.vehicles) {
    if (car === playerCar || car.mode === 'traffic' || car.mode === 'police') continue;
    if (Math.abs(car.vx) + Math.abs(car.vz) > 0.12) {
      const hit = stepCarPhysics(car, dt, { throttle: 0, steer: 0, drift: false, nitro: false, brake: false }, ctx);
      car.braking = false; car.boosting = false; car.drifting = false;
      if (Math.abs(car.vx) + Math.abs(car.vz) < 0.1) { car.vx = 0; car.vz = 0; car.speed = 0; }
    } else {
      car.vx = 0; car.vz = 0; car.speed = 0; car.braking = false; car.boosting = false; car.drifting = false;
      car.y += (groundHeight(car.x, car.z) - car.y) * Math.min(1, dt * 10);
    }
  }

  // wanted / cops (steps police AI)
  updateWantedAndPolice(dt, ctx);

  // dynamic collisions (after all cars moved)
  resolveDynamicCarCollisions();

  // v2.6 flying debris, hydrant jets & crime cooldowns
  updateDebris(dt);

  // peds — 100-citizen AI (or legacy fallback)
  if (npcAI) npcAI.update(dt, state.worldTime); else updatePeds(dt);
  // VANTA cast NPC proximity dialogue + Lucas (24/7) opens the garage/paint menu when approached on foot
  for (const npc of state.castNpcs) {
    if (npc.cd > 0) npc.cd -= dt;
    const d = Math.hypot(npc.x - state.player.x, npc.z - state.player.z);
    if (d < 3.0 && npc.cd <= 0 && !state.enterAnim) {
      npc.cd = 14; showCast(npc.id, npc.id === 'ryan' ? 'right' : 'left', { duration: 3200 });
    }
    if (npc.id === 'lucas' && !state.driving && !state.enterAnim && d < 2.15 && state.castCd.lucas <= 0) {
      if (ui && !ui.isDrawerOpen()) ui.openDrawer('garage');
      state.castCd.lucas = 22;
    }
  }
  // Emma (civilian) reacts when the player on foot gets close to any pedestrian
  if (!state.driving && !state.enterAnim && state.castCd.emma <= 0) {
    for (const ped of state.peds) {
      if (!ped.active || ped.knocked > 0) continue;
      const g = ped.model.group.position;
      if (Math.hypot(g.x - state.player.x, g.z - state.player.z) < 1.75) {
        state.castCd.emma = 16; showCast('emma', 'left', { duration: 3000 }); break;
      }
    }
  }

  // mission logic — free missions + v2 event-driven mission system
  updateMission(dt);
  if (missionSys) missionSys.update(dt);

  // camera orbit decay
  if (state.time - state.lastDragTime > 0.9) state.camOrbit += (0 - state.camOrbit) * Math.min(1, dt * 4);

  // sync player pos to car (driving)
  if (state.driving) { state.player.x = state.driving.x; state.player.z = state.driving.z; state.player.y = state.driving.y; }
}

// ---------------------------------------------------------------- scene sync / audio / camera
function applySceneSync(dt) {
  if (world && world.envState) setVehicleEnv(world.envState.night, world.envState.wetness, state.quality, world.envState.day);
  for (const ai of state.traffic) syncCarMesh(ai.car, dt, state.worldTime);
  for (const cop of state.police) syncCarMesh(cop.car, dt, state.worldTime);
  for (const car of state.vehicles) {
    if (car.mode === 'traffic' || car.mode === 'police') continue;
    syncCarMesh(car, dt, state.worldTime);
  }
  if (state.mode === 'viewer') {
    // character viewer handles its own transform in updateViewerMode
  } else if (state.driving) {
    const car = state.driving;
    if (car.def.bike) {
      // rider sits on the sport bike and leans with it
      playerChar.setVisible(true);
      playerChar.group.position.set(car.x, car.y - 0.07, car.z);
      playerChar.group.rotation.set(0, car.yaw, 0, 'YXZ');
      playerChar.group.rotation.z = car.model.group.rotation.z;
      playerChar.update(dt, state.worldTime, { speed: 0, grounded: true, riding: true });
    } else {
      playerChar.setVisible(false);
    }
  } else {
    playerChar.setVisible(true);
    const p = state.player;
    playerChar.group.position.set(p.x, p.y + p.yOff, p.z);
    playerChar.group.rotation.set(0, p.yaw, 0, 'YXZ');
    const enter = state.enterAnim ? Math.min(1, state.enterAnim.t / state.enterAnim.dur) : 0;
    playerChar.update(dt, state.worldTime, { speed: p.speed, grounded: p.grounded, enter });
  }
  markers.update(dt, state.worldTime);
}
function updateAudioLoops() {
  if (state.mode !== 'play' || state.paused) {
    audio.updateEngine(false, 0, 0, false); audio.updateSkid(0); audio.updateSiren(0, state.worldTime);
    if (audio.updateAmbience) audio.updateAmbience({ rain: 0, wind: 0.15, sea: 0.25 });
    return;
  }
  if (worldSim && audio.updateAmbience) {
    const w = worldSim.weather;
    audio.updateAmbience({ rain: w.rain, wind: w.wind, sea: 0.45 });
  }
  if (state.driving) {
    const car = state.driving;
    const ratio = Math.abs(car.speed) / car.def.maxSpeed + (car.boosting ? 0.16 : 0);
    audio.updateEngine(true, ratio, Math.max(0, car.throttleIn), car.boosting);
    audio.updateSkid(state.skidLevel || 0);
  } else {
    audio.updateEngine(false, 0, 0, false); audio.updateSkid(0);
  }
  if (state.police.length && state.wanted > 0) {
    let minD = Infinity;
    for (const cop of state.police) minD = Math.min(minD, Math.hypot(cop.car.x - state.player.x, cop.car.z - state.player.z));
    const lv = clamp(1 - (minD - 5) / 65, 0, 1) * 0.95;
    audio.updateSiren(lv, state.worldTime);
  } else audio.updateSiren(0, state.worldTime);
}

// camera occlusion shrink against tall box colliders
function rayBox2D(ox, oz, dx, dz, minx, maxx, minz, maxz) {
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-6) { if (ox < minx || ox > maxx) return null; }
  else { let t1 = (minx - ox) / dx, t2 = (maxx - ox) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null; }
  if (Math.abs(dz) < 1e-6) { if (oz < minz || oz > maxz) return null; }
  else { let t1 = (minz - oz) / dz, t2 = (maxz - oz) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null; }
  return tmin;
}
// v2.9.2 — camera occlusion now covers every tall solid in the world (old city, DOWNTOWN towers & parking, architecture
// strip, skyscrapers, landmark podiums), boxes and circles alike. Low street furniture (top below the camera) is ignored.
const CAM_SOLID_KINDS = new Set(['building', 'garage', 'lifeguard', 'downtown_tower', 'downtown_parking', 'strip_building', 'skyscraper', 'landmark']);
const CAM_COLLIDE = { pad: 0.45, minBoom: 1.25 };
function rayCircle2D(ox, oz, dx, dz, cx, cz, r) {
  const fx = ox - cx, fz = oz - cz;
  const a = dx * dx + dz * dz; if (a < 1e-9) return null;
  const b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - r * r;
  if (c <= 0) return null; // anchor already inside the radius → never fold the camera onto the character
  const disc = b * b - 4 * a * c; if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t > 0 ? t : null;
}
function collideCamera(target, desired, lift = 1, ahead = 0.9) {
  const dx = desired.x - target.x, dz = desired.z - target.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return 1;
  let tMin = 1;
  const pad = CAM_COLLIDE.pad;
  const lowY = Math.min(target.y, desired.y) + 0.3;
  for (const c of layout.colliders) {
    if (!CAM_SOLID_KINDS.has(c.kind)) continue;
    if (c.top !== undefined && c.top < lowY) continue;
    if (c.shape === 'box') {
      if (Math.abs(c.x - target.x) > len + c.hw + 4 || Math.abs(c.z - target.z) > len + c.hd + 4) continue;
      const t = rayBox2D(target.x, target.z, dx, dz, c.x - c.hw - pad, c.x + c.hw + pad, c.z - c.hd - pad, c.z + c.hd + pad);
      if (t !== null && t > 0.02 && t < tMin) tMin = t;
    } else if (c.shape === 'circle') {
      if (Math.hypot(c.x - target.x, c.z - target.z) > len + c.r + pad + 2) continue;
      const t = rayCircle2D(target.x, target.z, dx, dz, c.x, c.z, c.r + pad);
      if (t !== null && t > 0.02 && t < tMin) tMin = t;
    }
  }
  if (tMin < 1) {
    // v2.9.2: stop just in front of the wall (never past it — the old 0.22 floor could push the camera into the wall when
    // the wall was right behind the player); as the boom shortens the camera also rises over the character so the frame
    // still shows the whole body instead of blowing up inside it.
    const f = Math.max(0.04, tMin - 0.035);
    desired.x = target.x + dx * f;
    desired.z = target.z + dz * f;
    const boom = len * f - ahead;                       // metres behind the character
    const short = Math.max(0, CAM_COLLIDE.minBoom - boom);
    desired.y += ((1 - f) * 2.6 + short * 1.6) * lift;
  }
  return tMin;
}
const _desired = new THREE.Vector3(), _lookTarget = new THREE.Vector3(), _camAnchor = new THREE.Vector3();
// v2.9.2 — CAMERA PITCH RIG, three clean zones. (v2.9.1 started the look-up rig right AT the neutral pitch 0.22, so the
// first small upward swipe on the touch screen sank the camera, tilted it up and pushed the character's legs/shoes out of
// the bottom of the frame — the IMG_0266 "몸이 잘림" report.)
//   ① pitch ≥ 0.08          : the v2.9 third-person camera, formula unchanged (same boom, height, lookAt → full body + shoes).
//   ② 0.08 > pitch ≥ -0.40  : FULL-BODY LOOK-UP. The boom backs off (×~1.4) and the camera drops to ~0.6 m so the shoes
//                             stay inside the frame (≥3° bottom margin) while the view tilts up to ~22°.
//   ③ pitch < -0.40         : SKY VIEW. The camera glides to eye level just behind the head (on foot) / low behind the car
//                             and tilts up to 70° (foot) / 56° (car) — the character leaves the frame cleanly.
const CAM_PITCH = { max: 0.62, footNeutral: 0.22, driveNeutral: 0.24, lookStart: 0.08, skyStart: -0.40, footMin: -1.18, driveMin: -1.0, footSkyDeg: 70, driveSkyDeg: 56, floorMargin: 0.38, bottomMarginDeg: 3 };
const CAM_DEG = Math.PI / 180;
// per-mode boom numbers: dist · baseH · pitch slope k · lookY · look-ahead · look-up back-off · low cam height · sky (dist, height) · look-up elevation cap
const CAM_RIG = [
  [ // on foot: mode 0 chase / 1 far / 2 close
    { dist: 4.65, baseH: 2.15, k: 3.4, lookY: 1.36, ahead: 0.9, back: 1.40, lowH: 0.62, skyD: 0.42, skyH: 1.62, eCap: 22 },
    { dist: 7.2, baseH: 3.7, k: 5.0, lookY: 1.36, ahead: 0.9, back: 1.40, lowH: 0.95, skyD: 0.52, skyH: 1.72, eCap: 22 },
    { dist: 3.15, baseH: 1.85, k: 3.4, lookY: 1.36, ahead: 0.9, back: 1.42, lowH: 0.78, skyD: 0.36, skyH: 1.52, eCap: 18 },
  ],
  [ // driving: mode 0 chase / 1 far
    { dist: 7.4, baseH: 3.05, k: 3.4, lookY: 1.12, ahead: 3.0, back: 1.42, lowH: 1.15, skyD: 6.2, skyH: 0.9, eCap: 22 },
    { dist: 11.8, baseH: 5.1, k: 5.0, lookY: 1.12, ahead: 3.0, back: 1.42, lowH: 1.6, skyD: 9.6, skyH: 1.3, eCap: 22 },
  ],
];
function camRig(driving, mode) { const t = CAM_RIG[driving ? 1 : 0]; return t[Math.min(mode, t.length - 1)] || t[0]; }
// zones ② and ③ — sets _desired / _lookTarget for the on-foot player or the car (cx,cy,cz = orbit point, fx/fz = view heading)
function placeLookUpCamera(R, pitch, neutral, minP, skyDeg, cx, cy, cz, fx, fz, anchorY, anchorAhead) {
  const hAtStart = R.baseH + (CAM_PITCH.lookStart - neutral) * R.k;          // height where zone ① hands over to ②
  const e0 = Math.atan2(R.lookY - hAtStart, R.dist + R.ahead);
  const D1 = R.dist * R.back;
  const e1 = Math.min(R.eCap * CAM_DEG, (30 - CAM_PITCH.bottomMarginDeg) * CAM_DEG - Math.atan2(R.lowH, D1));
  _camAnchor.set(cx, anchorY, cz);
  if (pitch >= CAM_PITCH.skyStart) {
    // ② full-body look-up: back off + drop, feet stay in frame
    const u = clamp((CAM_PITCH.lookStart - pitch) / (CAM_PITCH.lookStart - CAM_PITCH.skyStart), 0, 1);
    const s = u * u * (3 - 2 * u);
    const D = lerp(R.dist, D1, s), hRel = lerp(hAtStart, R.lowH, s);
    let e = lerp(e0, e1, s);
    _desired.set(cx - fx * D, cy + hRel, cz - fz * D);
    collideCamera(_camAnchor, _desired, 1 - s, anchorAhead);
    const gy = groundHeight(_desired.x, _desired.z) + CAM_PITCH.floorMargin;
    if (_desired.y < gy) _desired.y = gy;
    // a wall or the floor may have shortened / raised the boom — re-cap the tilt so the shoes never leave the frame
    const Da = Math.max(0.5, Math.hypot(_desired.x - cx, _desired.z - cz));
    const Ha = Math.max(0.05, _desired.y - cy);
    const maxE = (30 - CAM_PITCH.bottomMarginDeg) * CAM_DEG - Math.atan2(Ha, Da);
    if (e > maxE) e = maxE;
    _lookTarget.set(cx + fx * R.ahead, _desired.y + Math.tan(e) * (Da + R.ahead), cz + fz * R.ahead);
  } else {
    // ③ sky view: glide to eye level behind the head and tilt up to 70° / 56°
    const v = clamp((CAM_PITCH.skyStart - pitch) / (CAM_PITCH.skyStart - minP), 0, 1);
    const s = v * v * (3 - 2 * v);
    const D = lerp(D1, R.skyD, s), hRel = lerp(R.lowH, R.skyH, s), e = lerp(e1, skyDeg * CAM_DEG, s);
    _desired.set(cx - fx * D, cy + hRel, cz - fz * D);
    if (D > 1.3) collideCamera(_camAnchor, _desired, 1 - s, anchorAhead);
    const gy = groundHeight(_desired.x, _desired.z) + CAM_PITCH.floorMargin;
    if (_desired.y < gy) _desired.y = gy;
    const Da = Math.max(0.3, Math.hypot(_desired.x - cx, _desired.z - cz));
    _lookTarget.set(cx + fx * R.ahead, _desired.y + Math.tan(e) * (Da + R.ahead), cz + fz * R.ahead);
  }
}
function camPitchMin() { return state.driving ? CAM_PITCH.driveMin : CAM_PITCH.footMin; }
function camPitchNeutral() { return state.driving ? CAM_PITCH.driveNeutral : CAM_PITCH.footNeutral; }
function camPitchZone(p = state.camPitch) { return p >= CAM_PITCH.lookStart ? 'normal' : (p >= CAM_PITCH.skyStart ? 'lookup' : 'sky'); }
function camLookUpAmount(pitch = state.camPitch) { const n = camPitchNeutral(); return pitch >= n ? 0 : Math.min(1, (n - pitch) / (n - camPitchMin())); }
function isLookingUp() { return state.camPitch <= CAM_PITCH.skyStart + 0.02; }
function setLookUp(on) {
  state.camPitch = clamp(on ? camPitchMin() : camPitchNeutral(), camPitchMin(), CAM_PITCH.max);
  updateLookUpUI();
  return state.camPitch;
}
function toggleLookUp() {
  ensureAudio(); if (audio && audio.uiClick) audio.uiClick();
  const on = !isLookingUp();
  setLookUp(on);
  if (state.mode === 'play') { state.camSnap = false; ui.toast(on ? '↑ 올려다보기 — 하늘과 타워 꼭대기' : '📷 기본 시점', '', 1300); }
  return state.camPitch;
}
function updateLookUpUI() {
  const on = isLookingUp();
  const b = $('btn-lookup'); if (b) b.classList.toggle('active', on);
  const s = $('set-lookup'); if (s) { s.classList.toggle('on', on); s.textContent = on ? 'ON' : 'OFF'; }
}
function updateTitleCamera(dt) {
  // v2.9 — title framing looks west down the landmark boulevard: 7 world landmarks + the plaza corridor recede into the sunset
  const t = state.worldTime;
  camera.fov = 58;
  const cx = 684.6 + Math.sin(t * 0.035) * 0.7;
  const cz = -138.9 + Math.sin(t * 0.045) * 2.4;
  camera.position.set(cx, 2.35 + Math.sin(t * 0.05) * 0.14, cz);
  camera.lookAt(540, 28.5 + Math.sin(t * 0.03) * 2.2, -144.5 + Math.sin(t * 0.03) * 1.5);
  camera.updateProjectionMatrix();
}
function updateViewerMode(dt) {
  const yv = groundHeight(VIEWER.x, VIEWER.z);
  // character idle animation
  playerChar.setVisible(true);
  playerChar.group.position.set(VIEWER.x, yv, VIEWER.z);
  playerChar.group.rotation.y = state.viewer.charYaw;
  playerChar.update(dt, state.worldTime, { speed: 0, grounded: true });
  const cx = VIEWER.x + Math.sin(VIEWER.az) * VIEWER.dist;
  const cz = VIEWER.z + Math.cos(VIEWER.az) * VIEWER.dist;
  camera.fov = VIEWER.fov;
  camera.position.set(cx, yv + 1.36, cz);
  // shift framing slightly so the character sits right of centre (title stays clear on the left)
  const lookX = VIEWER.x - Math.cos(VIEWER.az) * 0.26, lookZ = VIEWER.z + Math.sin(VIEWER.az) * 0.26;
  camera.lookAt(lookX, yv + 1.00, lookZ);
  camera.updateProjectionMatrix();
  if (viewerKey) {
    // warm key from camera-left, cool fill from camera-right, pink sunset rim from behind
    viewerKey.position.set(cx - Math.cos(VIEWER.az) * 1.8 + Math.sin(VIEWER.az) * 0.8, yv + 2.05, cz + Math.sin(VIEWER.az) * 1.8 + Math.cos(VIEWER.az) * 0.8);
    viewerFill.position.set(cx + Math.cos(VIEWER.az) * 1.7 + Math.sin(VIEWER.az) * 0.6, yv + 1.55, cz - Math.sin(VIEWER.az) * 1.7 + Math.cos(VIEWER.az) * 0.6);
    viewerRim.position.set(VIEWER.x - Math.sin(VIEWER.az + 2.1) * 2.4 - 0.8, yv + 2.35, VIEWER.z - Math.cos(VIEWER.az + 2.1) * 2.4 + 0.6);
  }
}
const VIEWER = { x: -203.3, z: 44.0, az: 1.84, dist: 3.55, fov: 35 }; 
const VIEW_OFFSETS = { front: 0.0, threequarter: 0.66, side: Math.PI / 2, back: Math.PI };

function updateCamera(dt, snap = false) {
  if (state.mode === 'menu') { positionTitleCharacter(dt); updateTitleCamera(dt); return; }
  if (state.mode === 'viewer') { updateViewerMode(dt); return; }
  let fov = 60;
  const mode = state.cameraMode;
  if (state.driving) {
    const car = state.driving;
    const yaw = car.yaw + state.camOrbit;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (mode === 2) {
      _desired.set(car.x + Math.sin(car.yaw) * 0.45, car.y + 1.16, car.z + Math.cos(car.yaw) * 0.45);
      _lookTarget.set(car.x + Math.sin(car.yaw) * 22, car.y + 1.25, car.z + Math.cos(car.yaw) * 22);
      camPos.copy(_desired); camLook.copy(_lookTarget);
      fov = 70 + Math.min(12, Math.abs(car.speed) * 0.22) + (car.boosting ? 5 : 0);
      state.camSnap = false;
      camera.position.copy(camPos); camera.lookAt(camLook);
      const tf = fov; camera.fov += (tf - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();
      return;
    }
    const R = camRig(true, mode);
    const dist = R.dist;
    const baseH = R.baseH;
    const pitch = clamp(state.camPitch, CAM_PITCH.driveMin, CAM_PITCH.max);
    if (pitch >= CAM_PITCH.lookStart) {
      // ① v2.9 chase camera — unchanged (neutral 0.24 and everything above)
      const h = baseH + (pitch - CAM_PITCH.driveNeutral) * (mode === 1 ? 5 : 3.4);
      _desired.set(car.x - fx * dist, car.y + h, car.z - fz * dist);
      _lookTarget.set(car.x + Math.sin(car.yaw) * 3.0, car.y + 1.12, car.z + Math.cos(car.yaw) * 3.0);
      collideCamera(_lookTarget, _desired, 1, R.ahead);
    } else {
      placeLookUpCamera(R, pitch, CAM_PITCH.driveNeutral, CAM_PITCH.driveMin, CAM_PITCH.driveSkyDeg, car.x, car.y, car.z, fx, fz, car.y + 1.1, R.ahead);
    }
    fov = 59 + Math.min(10, Math.abs(car.speed) / 35.5 * 8) + (car.boosting ? 6 : 0);
  } else {
    const p = state.player;
    const yaw = state.camYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const R = camRig(false, mode);
    const dist = R.dist;
    const baseH = R.baseH;
    const pitch = clamp(state.camPitch, CAM_PITCH.footMin, CAM_PITCH.max);
    if (pitch >= CAM_PITCH.lookStart) {
      // ① v2.9 third-person camera — identical boom / height / lookAt (pitch 0.08 ~ 0.62: character full body + shoes in frame)
      const h = baseH + (pitch - CAM_PITCH.footNeutral) * (mode === 1 ? 5 : 3.4);
      _desired.set(p.x - fx * dist, p.y + p.yOff * 0.5 + h, p.z - fz * dist);
      _lookTarget.set(p.x + fx * 0.9, p.y + p.yOff + 1.36, p.z + fz * 0.9);
      collideCamera(_lookTarget, _desired, 1, 0.9);
    } else {
      placeLookUpCamera(R, pitch, CAM_PITCH.footNeutral, CAM_PITCH.footMin, CAM_PITCH.footSkyDeg, p.x, p.y + p.yOff * 0.5, p.z, fx, fz, p.y + p.yOff + 1.2, 0.9);
    }
    fov = mode === 2 ? 54 : 60;
  }
  if (state.shake > 0.002) {
    const s = state.shake;
    _desired.x += (Math.random() - 0.5) * s * 0.5;
    _desired.y += (Math.random() - 0.5) * s * 0.35;
    state.shake *= Math.exp(-dt * 6);
  } else state.shake = 0;
  if (snap || state.camSnap) {
    camPos.copy(_desired); camLook.copy(_lookTarget); state.camSnap = false;
  } else {
    const k = 1 - Math.exp(-dt * (state.driving ? 6.4 : 7.6));
    camPos.lerp(_desired, k); camLook.lerp(_lookTarget, k);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 3.2);
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- HUD refresh
// ---------------------------------------------------------------- landmark photo modal & 장소 tab
function initPlacesUI() {
  const grid = $('places-grid');
  if (grid) {
    grid.innerHTML = LOCATIONS.map((l) => {
      const hex = '#' + l.color.toString(16).padStart(6, '0');
      return `<div class="place-card" style="--pc:${hex}"><div class="pc-img"><img src="${l.file}" alt="${l.name}" loading="lazy"><span class="pc-num">${l.num}</span></div>` +
        `<div class="pc-body"><span class="pc-cat">${l.cat}</span><b class="pc-name">${l.name}</b><span class="pc-kr">${l.kr}</span>` +
        `<div class="pc-actions"><button type="button" data-act="view" data-loc="${l.id}">보기</button><button type="button" data-act="go" class="go" data-loc="${l.id}">이동</button></div></div></div>`;
    }).join('');
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      if (audio && audio.uiClick) audio.uiClick();
      if (b.dataset.act === 'view') openPlaceModal(b.dataset.loc); else travelToPlace(b.dataset.loc);
    });
  }
  const stripGo = $('strip-go'); if (stripGo) stripGo.addEventListener('click', () => { if (audio && audio.uiClick) audio.uiClick(); travelToDistrict('strip'); });
  const skyGo = $('sky-go'); if (skyGo) skyGo.addEventListener('click', () => { if (audio && audio.uiClick) audio.uiClick(); travelToDistrict('sky'); });
  const landmarkGo = $('landmark-go'); if (landmarkGo) landmarkGo.addEventListener('click', () => { if (audio && audio.uiClick) audio.uiClick(); travelToDistrict('landmarks'); });
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('pm-close', closePlaceModal); on('pm-close2', closePlaceModal); on('pm-backdrop', closePlaceModal);
  on('pm-travel', () => { const t = $('pm-travel').dataset.target || state.placeModal; if (t) travelToPlace(t); });
  on('pm-garage', () => { closePlaceModal(); if (state.mode !== 'play') return; ui.openDrawer('garage'); });
  const tg = $('pm-toggle');
  if (tg) tg.addEventListener('click', (e) => { const b = e.target.closest('button[data-pm]'); if (b) { if (audio && audio.uiClick) audio.uiClick(); renderPlaceModal(b.dataset.pm); } });
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && state.placeModal) { e.preventDefault(); closePlaceModal(); } });
}
// ================================================================ VANTA v2 helpers (economy hooks, outfits, env UI, save)
function applyOutfitColors(char, def) {
  const pc = chars[char]; if (!pc || !def) return;
  const m = pc.mats; const isDef = def.id === 'default';
  const tint = (mat, hex, origHex, emis) => {
    if (!mat) return;
    mat.color.setHex(isDef ? origHex : hex);
    if (mat.emissive) { mat.emissive.setHex(isDef ? 0x000000 : hex); mat.emissiveIntensity = isDef ? 0 : emis; }
    mat.needsUpdate = true;
  };
  if (char === 'female') {
    tint(m.leather, def.jacket, 0xffffff, 0.30); tint(m.leatherSolid, def.jacket, 0xf2f2f6, 0.30);
    tint(m.trim, def.trim, 0xffffff, 0.24); tint(m.tank, def.inner, 0xffffff, 0.18); tint(m.hood, def.inner, 0xffffff, 0.16);
  } else {
    tint(m.jacket, def.jacket, 0xffffff, 0.30); tint(m.jacketSolid, def.jacket, 0x262830, 0.30);
    tint(m.jacketTrim, def.trim, 0xffffff, 0.24); tint(m.pocket, def.jacket, 0x2c2e37, 0.18);
    tint(m.hoodie, def.inner, 0xffffff, 0.16); tint(m.hoodieRib, def.trim, 0xffffff, 0.16); tint(m.tee, def.inner, 0xece9e3, 0.12);
  }
}
function hookSummonOwned(type, color, hex) {
  const def = VEHICLE_DEFS[type]; if (!def) return { ok: false, reason: 'unknown_vehicle' };
  const px = state.driving ? state.driving.x : state.player.x, pz = state.driving ? state.driving.z : state.player.z;
  const spot = findFreeCarSpotNear(px, pz);
  if (!spot) return { ok: false, reason: 'no_space' };
  let car;
  if (type === 'supercar') {
    if (state.driving === state.ownedNeon) return { ok: false, reason: 'driving' };
    car = state.ownedNeon;
  } else {
    car = state.vehicles.find((c) => c.id === `owned-${type}`);
    if (state.driving === car) return { ok: false, reason: 'driving' };
    if (state.ownedSummoned && state.ownedSummoned !== car && state.ownedSummoned !== state.driving) {
      scene.remove(state.ownedSummoned.model.group); removeFromVehicles(state.ownedSummoned);
    }
    if (!car) car = addCar({ id: `owned-${type}`, type, x: spot.x, z: spot.z, yaw: spot.yaw, owned: true, color, tag: '소유 차고' });
  }
  car.x = spot.x; car.z = spot.z; car.yaw = spot.yaw; car.y = groundHeight(spot.x, spot.z);
  car.vx = 0; car.vz = 0; car.speed = 0; car.lateral = 0; car.steer = 0; car.mode = 'parked'; car.owned = true;
  if (typeof color === 'number') car.model.setPaint(color);
  state.ownedSummoned = car; state.camSnap = false;
  syncCarMesh(car, 0, state.worldTime);
  return { ok: true, x: +car.x.toFixed(1), z: +car.z.toFixed(1), yaw: car.yaw, type };
}
function hookRepaintVehicle(type, idx, color) {
  const car = type === 'supercar' ? state.ownedNeon : state.vehicles.find((c) => c.id === `owned-${type}`);
  if (car) car.model.setPaint(color);
  if (type === 'supercar') { state.paintIndex = idx; if (state.ownedNeon) state.ownedNeon.model.setPaint(color); }
  updateGarageUI(); if (ui && ui.refreshGarage) ui.refreshGarage();
}
function getLandmarkSpotHook(locId) {
  if (!landmarkSys) return null;
  const rt = landmarkSys.byId(locId); if (!rt) return null;
  let yaw = 0;
  if (rt.rt && rt.rt.face) yaw = Math.atan2(-rt.rt.face.nx, -rt.rt.face.nz);
  return { x: rt.spot.x, z: rt.spot.z, yaw };
}
function travelToSpotHook(locId) {
  travelToPlace(locId); closePlaceModal();
}

function refreshEnvPanel(snap) {
  if (!worldSim) return;
  const s = snap || worldSim.getSnapshot();
  const live = $('env-live');
  if (live) {
    live.innerHTML = `<b>${s.mode === 'realtime' ? '● 실시간 모드' : '◐ 미리보기 모드'}</b> · ${s.timezone} (UTC${s.tzOffsetMin >= 0 ? '+' : ''}${(s.tzOffsetMin / 60).toFixed(1)}h)<br>` +
      `<b>${s.gameDate} ${s.clockStr}</b> · ${s.seasonKr} (${s.seasonMonths.join('/')}월) · ${s.temperatureC}°C · 습도 ${s.humidity}% · 강수확률 ${Math.round(s.rainChance * 100)}%<br>` +
      `${s.weatherIcon} <b>${s.weatherLabel}</b> (${s.weather}) · 눈 ${s.snow}% · 일조 ${s.daylightHours}h · 식생 <span style="color:${s.foliage}">●</span><br>` +
      `📍 ${s.solar.location.name} (${s.solar.location.lat}°N, ${Math.abs(s.solar.location.lon)}°W) · 일출 <b>${s.solar.sunrise}</b> · 일몰 <b>${s.solar.sunset}</b>`;
  }
  const hourEl = $('env-hour'); if (hourEl && document.activeElement !== hourEl) hourEl.value = String(s.hour);
  const hv = $('env-hour-val'); if (hv) hv.textContent = s.clockStr;
  const wg = $('env-weather-grid');
  if (wg) [...wg.children].forEach((b) => b.classList.toggle('active', b.dataset.weather === s.weather));
  const seg = $('env-season-seg');
  if (seg) [...seg.children].forEach((b) => b.classList.toggle('active', s.preview.season ? b.dataset.season === s.preview.season : b.dataset.season === 'auto'));
  const sg = $('env-solar-grid');
  if (sg) sg.innerHTML = `<div>일출 / 일몰<b>${s.solar.sunrise} / ${s.solar.sunset}</b></div><div>태양 고도 / 방위각<b>${s.solar.elevationDeg}° / ${s.solar.azimuthDeg}°</b></div><div>달 위상 (${s.solar.moonPhaseKr})<b>${s.solar.moonPhaseName} · ${Math.round(s.solar.moonIllumination * 100)}%</b></div><div>별 / 별자리<b>${s.solar.starCount} stars · ${s.solar.constellation}</b></div><div>도시 활성도 / 교통량<b>${s.schedule.activity} · ×${s.schedule.trafficMultiplier}</b></div><div>영업 중 / 휴점<b>${s.schedule.storesOpen.length} / ${s.schedule.storesClosed.length}</b></div>`;
  const ret = $('env-return'); if (ret) ret.textContent = s.mode === 'realtime' ? '⏱ 실시간 모드 유지 중' : '⏱ 실시간 복귀';
}
function bindEnvUI() {
  if (envUiBound || !worldSim) return; envUiBound = true;
  const wg = $('env-weather-grid');
  if (wg) {
    wg.innerHTML = WEATHER_LIST.map((id) => { const w = WEATHERS[id]; return `<button type="button" class="env-w-btn" data-weather="${id}">${w.icon} ${w.label}<small style="margin-left:auto;font-family:var(--font-mono);font-size:8px;opacity:.55">${id}</small></button>`; }).join('');
    wg.addEventListener('click', (e) => { const b = e.target.closest('button[data-weather]'); if (!b) return; if (audio) audio.uiClick(); worldSim.setWeather(b.dataset.weather); refreshEnvPanel(); if (saveSys) saveSys.requestSave('weather'); });
  }
  const hourEl = $('env-hour');
  if (hourEl) hourEl.addEventListener('input', () => { worldSim.setHour(Number(hourEl.value), 0); refreshEnvPanel(); if (saveSys) saveSys.requestSave('weather'); });
  document.querySelectorAll('.env-q').forEach((b) => b.addEventListener('click', () => { if (audio) audio.uiClick(); worldSim.setHour(Number(b.dataset.hour), 0); refreshEnvPanel(); if (saveSys) saveSys.requestSave('weather'); }));
  const seg = $('env-season-seg');
  if (seg) seg.addEventListener('click', (e) => { const b = e.target.closest('button[data-season]'); if (!b) return; if (audio) audio.uiClick(); if (b.dataset.season === 'auto') worldSim.setPreview({ season: null }); else worldSim.setSeason(b.dataset.season); refreshEnvPanel(); if (saveSys) saveSys.requestSave('weather'); });
  const back = () => { if (audio) audio.uiClick(); worldSim.returnToRealtime(); refreshEnvPanel(); ui.toast('⏱ 실시간 모드로 복귀했습니다', '', 1800); if (saveSys) saveSys.requestSave('weather'); };
  const ret = $('env-return'); if (ret) ret.addEventListener('click', back);
  const hn = $('env-hour-now'); if (hn) hn.addEventListener('click', back);
  refreshEnvPanel();
}

function collectMainSave() {
  const p = state.player, car = state.driving;
  return {
    quality: state.quality, character: state.character, muted: state.muted, bgmOn: state.bgmOn, cash: state.cash, paintIndex: state.paintIndex, cameraMode: state.cameraMode,
    player: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3) },
    driving: car ? { id: car.id, type: car.type, x: +car.x.toFixed(2), z: +car.z.toFixed(2), yaw: +car.yaw.toFixed(3), color: car.model && car.model.paintMat ? car.model.paintMat.color.getHex() : null, owned: !!car.owned } : null,
    world: worldSim ? { preview: { ...worldSim.state.preview } } : null,
  };
}
function applyMainSave(core, raw) {
  if (core.quality && QUALITY_PRESETS[core.quality]) setQuality(core.quality, true);
  if (core.cash !== null && core.cash !== undefined) { state.cash = core.cash; ui.setCash(state.cash, false); }
  if (core.muted !== undefined) { state.muted = core.muted; audio.setMuted(state.muted); ui.setMuteUI(state.muted); }
  if (core.bgmOn !== undefined) { state.bgmOn = core.bgmOn; audio.setBgm(state.bgmOn); ui.setBgmUI(state.bgmOn); }
  if (core.cameraMode !== null && core.cameraMode !== undefined) state.cameraMode = core.cameraMode;
  if (core.character) setCharacter(core.character, true);
  if (core.paintIndex !== null && core.paintIndex !== undefined && PAINTS[core.paintIndex]) {
    state.paintIndex = core.paintIndex; if (state.ownedNeon) state.ownedNeon.model.setPaint(PAINTS[core.paintIndex].color);
  }
  if (core.driving) {
    let car = state.vehicles.find((c) => c.id === core.driving.id) || (core.driving.type === 'supercar' ? state.ownedNeon : null);
    if (!car) car = addCar({ id: core.driving.id || `saved-${core.driving.type}`, type: core.driving.type, x: core.driving.x, z: core.driving.z, yaw: core.driving.yaw, owned: core.driving.owned, color: core.driving.color ?? undefined, tag: '저장 차량' });
    car.x = core.driving.x; car.z = core.driving.z; car.yaw = core.driving.yaw; car.y = groundHeight(car.x, car.z);
    car.vx = 0; car.vz = 0; car.speed = 0; car.lateral = 0; car.steer = 0; car.mode = 'player';
    if (core.driving.color !== null && core.driving.color !== undefined) car.model.setPaint(core.driving.color);
    state.driving = car; state.player.x = car.x; state.player.z = car.z; state.player.y = car.y; state.player.yaw = car.yaw;
    playerChar.setVisible(false); ui.setMode(false);
  } else if (core.player) {
    Object.assign(state.player, { x: core.player.x, z: core.player.z, y: groundHeight(core.player.x, core.player.z), yaw: core.player.yaw, vx: 0, vz: 0, vy: 0, yOff: 0, grounded: true, speed: 0 });
    state.camYaw = core.player.yaw; state.camSnap = true; state.driving = null;
    if (playerChar) { playerChar.setVisible(true); playerChar.group.position.set(state.player.x, state.player.y, state.player.z); playerChar.group.rotation.set(0, state.player.yaw, 0, 'YXZ'); }
    ui.setMode(true);
  }
  state.loadedSave = true;
}

function renderPlaceModal(id) {
  const loc = LOCATIONS.find((l) => l.id === id); if (!loc) return;
  state.placeModal = id;
  const img = $('pm-img'); if (img) { img.src = loc.file; img.alt = loc.name; }
  const set = (elId, txt) => { const el = $(elId); if (el) el.textContent = txt; };
  set('pm-num', loc.num); set('pm-cat', loc.cat); set('pm-name', loc.name); set('pm-desc', loc.desc);
  const rt = landmarkSys ? landmarkSys.byId(id) : null;
  set('pm-pos', `${loc.kr}${rt && rt.rt && rt.rt.building ? ' · ' + rt.rt.building.id.toUpperCase() : ''}`);
  const q = $('pm-quote'); const cast = loc.cast ? castById(loc.cast) : null;
  if (q) {
    if (cast) { q.classList.remove('hidden'); q.style.setProperty('--accent', cast.color); q.innerHTML = `<img src="${cast.img}" alt="${cast.name}"><div><b>${cast.name}</b><small>${cast.role}</small></div><q>“${cast.quote}”</q>`; }
    else q.classList.add('hidden');
  }
  const tg = $('pm-toggle');
  if (tg) {
    const pairKey = loc.pair;
    const opts = pairKey ? LOCATIONS.filter((l) => l.pair === pairKey) : [];
    if (opts.length > 1) tg.innerHTML = opts.map((o) => `<button type="button" data-pm="${o.id}" class="${o.id === id ? 'active' : ''}">${o.id.includes('interior') ? '🪟 내부' : '🏢 외관'} · ${o.num}</button>`).join('');
    else tg.innerHTML = '';
  }
  // police station 10-view consistent gallery (v2 asset set)
  const pg = $('pm-gallery');
  if (pg) {
    if (loc.id === 'police') {
      pg.classList.remove('hidden');
      const views = [
        ['01-front', '정면'], ['02-side', '측면'], ['03-rear', '후면'], ['04-entrance', '입구'], ['05-lobby', '로비'],
        ['06-rooms', '작전실'], ['07-props', '소품'], ['08-night', '야간'], ['09-rain', '비'], ['10-rooftop', '옥상'],
      ];
      if (!pg.dataset.bound) {
        pg.dataset.bound = '1';
        pg.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-pview]'); if (!b) return;
          const im = $('pm-img'); if (im) im.src = `assets/police/${b.dataset.pview}.jpg`;
          [...pg.children].forEach((c) => c.classList.toggle('active', c === b));
          const numEl = $('pm-num'); if (numEl) numEl.textContent = String([...pg.children].indexOf(b) + 1).padStart(2, '0');
          if (audio) audio.uiClick();
        });
      }
      pg.innerHTML = views.map(([f, label], i) => `<button type="button" class="pm-police-view ${i === 0 ? 'active' : ''}" data-pview="${f}"><span>${String(i + 1).padStart(2, '0')}</span>${label}</button>`).join('');
      if (img) img.src = 'assets/police/01-front.jpg';
      const num0 = $('pm-num'); if (num0) num0.textContent = '01';
    } else { pg.classList.add('hidden'); pg.innerHTML = ''; }
  }
  const gm = $('pm-garage'); if (gm) gm.classList.toggle('hidden', !loc.garage);
  const tr = $('pm-travel');
  if (tr) {
    const base = loc.pair ? (LOCATIONS.find((l) => l.pair === loc.pair && !l.id.includes('interior')) || loc) : loc;
    tr.dataset.target = base.id;
  }
  const modal = $('place-modal'); if (modal) modal.classList.remove('hidden');
  state.paused = true;
  if (ui && ui.isDrawerOpen && ui.isDrawerOpen()) { /* keep drawer underneath */ }
  audio.uiClick();
}
function openPlaceModal(id) { renderPlaceModal(id); return snapshot(); }
function closePlaceModal() {
  if (!state.placeModal) return;
  state.placeModal = null;
  const modal = $('place-modal'); if (modal) modal.classList.add('hidden');
  state.paused = !!(ui && ui.isDrawerOpen && ui.isDrawerOpen());
  audio.uiClick();
}
function travelToPlace(id) {
  const loc = LOCATIONS.find((l) => l.id === id); if (!loc) return null;
  const baseId = loc.pair ? ((LOCATIONS.find((l) => l.pair === loc.pair && !l.id.includes('interior')) || loc).id) : id;
  const entry = landmarkSys ? (landmarkSys.byId(baseId) || landmarkSys.byId(id)) : null;
  const spot = entry ? entry.spot : { x: loc.target.x, z: loc.target.z };
  if (state.mode !== 'play') startPlay();
  if (state.driving) { const c = state.driving; c.speed = 0; c.vx = 0; c.vz = 0; exitCar(); }
  ui.closeDrawer();
  let yaw = 0;
  if (entry && entry.rt && entry.rt.face) yaw = Math.atan2(-entry.rt.face.nx, -entry.rt.face.nz);
  const p = state.player;
  p.x = spot.x; p.z = spot.z; p.y = groundHeight(p.x, p.z); p.yaw = yaw; p.vx = 0; p.vz = 0; p.vy = 0; p.yOff = 0; p.grounded = true; p.speed = 0;
  state.camYaw = yaw; state.camSnap = true; state.camPitch = 0.22;
  if (playerChar) {
    playerChar.setVisible(true);
    playerChar.group.position.set(p.x, p.y, p.z);
    playerChar.group.rotation.set(0, p.yaw, 0, 'YXZ');
  }
  applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true);
  if (ui && ui.toast) ui.toast(`📍 ${loc.kr} (${loc.num}) 도착`, '', 2000);
  renderPlaceModal(id);
  renderer.render(scene, camera);
  return snapshot();
}

function travelToDistrict(kind) {
  const spot = kind === 'sky' ? STRIP_SPOTS.skyArrival : (kind === 'landmarks' ? STRIP_SPOTS.landmarkSky : STRIP_SPOTS.arrival);
  if (state.mode !== 'play') startPlay();
  if (state.driving) { const c = state.driving; c.speed = 0; c.vx = 0; c.vz = 0; exitCar(); }
  ui.closeDrawer();
  const p = state.player;
  p.x = spot.x; p.z = spot.z; p.y = groundHeight(p.x, p.z); p.yaw = spot.yaw; p.vx = 0; p.vz = 0; p.vy = 0; p.yOff = 0; p.grounded = true; p.speed = 0;
  state.camYaw = spot.yaw; state.camSnap = true;
  // v2.9.1: at the landmark skyline viewpoint start low and already tilted up so the whole tower row soars into frame
  state.camPitch = kind === 'landmarks' ? -0.36 : CAM_PITCH.footNeutral;
  state.cameraMode = 0;
  updateLookUpUI();
  if (playerChar) {
    playerChar.setVisible(true);
    playerChar.group.position.set(p.x, p.y, p.z);
    playerChar.group.rotation.set(0, p.yaw, 0, 'YXZ');
  }
  applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true);
  if (ui && ui.toast) ui.toast(kind === 'sky' ? '🏙 마천루 지구 (Skyscraper District) 도착' : (kind === 'landmarks' ? '🏙 세계 랜드마크 스카이라인 8종 도착' : '🏢 신규 건축 스트립 (12종) 도착'), '', 2200);
  renderer.render(scene, camera);
  return snapshot();
}

const _npcV = new THREE.Vector3();
function updateNpcLabels() {
  if (!state.castNpcs.length) return;
  const show = (state.mode === 'play' && !state.paused && !state.vehicleLineup && !state.debugFrozen) || state.npcLineup;
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  for (const npc of state.castNpcs) {
    const el = npc.labelEl; if (!el) continue;
    if (!show) { if (el.style.display !== 'none') { el.style.display = 'none'; el.style.opacity = '0'; } continue; }
    const g = npc.group.position;
    _npcV.set(g.x, g.y + 2.12, g.z).project(camera);
    const inFront = _npcV.z > -1 && _npcV.z < 1;
    const dist = Math.hypot(camera.position.x - g.x, camera.position.y - (g.y + 1.4), camera.position.z - g.z);
    const vis = inFront && Math.abs(_npcV.x) < 1.06 && Math.abs(_npcV.y) < 1.08 && (state.npcLineup || dist < 16);
    if (!vis) { if (el.style.display !== 'none') { el.style.display = 'none'; el.style.opacity = '0'; } continue; }
    el.style.display = 'flex';
    const sx = (_npcV.x * 0.5 + 0.5) * w, sy = (-_npcV.y * 0.5 + 0.5) * h;
    el.style.left = sx.toFixed(1) + 'px'; el.style.top = (sy - 7).toFixed(1) + 'px';
    el.style.opacity = state.npcLineup ? '1' : Math.max(0, Math.min(1, (16 - dist) / 5)).toFixed(2);
  }
}

function districtName(x, z) {
  if (x >= 334) {
    if (z >= -40) return z < -7 ? 'VANTA ARCHITECTURE STRIP' : (z < 7 ? 'ARCHITECTURE STRIP · BLVD' : 'ARCHITECTURE STRIP · PROMENADE');
    return 'LANDMARK SKYLINE · WORLD TOWERS';
  }
  if (x >= 192) {
    if (Math.abs(z) < 10) return 'VANTA BOULEVARD';
    if (z < 0) return 'DOWNTOWN · FINANCIAL DISTRICT';
    if (x < 260 && z > 58) return 'VANTA CENTRAL PARK';
    if (x >= 275 && z > 70) return 'NOVA PARKING · MARINA HEIGHTS';
    return 'DOWNTOWN · RESIDENTIAL';
  }
  if (x < -192) return z < -60 ? 'NORTH BEACH' : (z > 60 ? 'SOUTH BEACH' : 'OCEAN DRIVE');
  if (x < -90) return 'VICE BEACH';
  if (x < 20) return 'MIDTOWN VICE';
  if (x < 125) return 'DOWNTOWN VICE';
  return 'EAST SIDE';
}
function updateHudEnv(force = false) {
  if (!worldSim) return;
  const now = performance.now();
  if (!force && now - hudEnvCache.at < 500) return;
  hudEnvCache.at = now;
  const s = worldSim.getSnapshot();
  const icon = s.lighting.night > 0.6 ? '🌙' : (s.lighting.day > 0.75 ? '☀' : (s.hour < 6 || s.hour >= 19 ? '🌆' : '🌤'));
  const text = `${icon} ${s.clockStr} · ${s.seasonKr} ${s.temperatureC}°C · ${s.weatherIcon} ${s.weatherLabel}${s.mode === 'preview' ? ' · 미리보기' : ''}`;
  if (text !== hudEnvCache.text) { hudEnvCache.text = text; const el = $('hud-env'); if (el) el.textContent = text; }
  const envTab = $('tab-environment');
  if (envTab && envTab.classList.contains('active') && ui && ui.isDrawerOpen()) refreshEnvPanel(s);
}
let lastDistrict = '';
function refreshHud(dt, force = false) {
  if (state.mode !== 'play') return;
  const ctx = computeContext();
  if (ctx) ui.setPrompt(ctx.text, ctx.touch);
  else ui.setPrompt(null);
  const tExit = $('t-exit');
  if (tExit) tExit.textContent = ctx && ctx.touch ? ctx.touch : '하차';
  const px = state.driving ? state.driving.x : state.player.x;
  const pz = state.driving ? state.driving.z : state.player.z;
  if (state.driving) {
    const car = state.driving;
    ui.setMode(false);
    ui.setSpeed({
      kmh: Math.abs(car.speed) * 3.6,
      frac: (Math.abs(car.speed) * 3.6) / 220,
      nitro: car.nitro, carName: car.def.name.toUpperCase(), boosting: car.boosting,
    });
  } else {
    ui.setMode(true);
  }
  ui.setWanted(state.wanted, state.evadeT > 0.7 && state.wanted > 0);
  const loc = districtName(px, pz);
  if (loc !== lastDistrict) { lastDistrict = loc; ui.setLocation(loc); }
  updateHudEnv(force);

  // minimap
  const markersInfo = [];
  const colHex = (c) => '#' + c.toString(16).padStart(6, '0');
  if (state.mission && state.mission.id === 'race') {
    const cp = MISSION_DEFS.race.checkpoints[state.mission.cpIndex];
    if (cp) markersInfo.push({ x: cp.x, z: cp.z, color: '#27f4ff', label: 'R', pulse: true, outer: true });
  } else if (state.mission && state.mission.id === 'recover') {
    if (state.recoveryCar && state.driving !== state.recoveryCar) markersInfo.push({ x: state.recoveryCar.x, z: state.recoveryCar.z, color: '#ffe066', label: 'T', pulse: true });
    markersInfo.push({ x: WORLD.GARAGE_DROP.x, z: WORLD.GARAGE_DROP.z, color: '#5dffb0', label: 'G', pulse: true });
  } else if (!state.mission) {
    for (const m of Object.values(MISSION_DEFS)) markersInfo.push({ x: m.marker.x, z: m.marker.z, color: colHex(m.color), label: m.id === 'race' ? 'R' : m.id === 'survive' ? 'S' : 'V', r: 8 });
    markersInfo.push({ x: WORLD.GARAGE_DROP.x, z: WORLD.GARAGE_DROP.z, color: '#5dffb0', label: 'G', r: 7 });
  }
  const carsInfo = [];
  for (const ai of state.traffic) carsInfo.push({ x: ai.car.x, z: ai.car.z, color: 'rgba(255,255,255,0.55)' });
  if (state.recoveryCar && state.driving !== state.recoveryCar) carsInfo.push({ x: state.recoveryCar.x, z: state.recoveryCar.z, color: '#ffe066', isTarget: true });
  const copsInfo = [];
  const flash = Math.floor(state.time * 8) % 2 === 0;
  for (const cop of state.police) copsInfo.push({ x: cop.car.x, z: cop.car.z, flash });
  const checkpointsInfo = [];
  if (state.mission && state.mission.id === 'race') {
    MISSION_DEFS.race.checkpoints.forEach((cp, i) => { if (i >= state.mission.cpIndex) checkpointsInfo.push({ x: cp.x, z: cp.z, active: i === state.mission.cpIndex }); });
  }
  ui.drawMinimap({
    layout, x: px, z: pz,
    heading: state.driving ? state.driving.yaw + state.camOrbit * 0.3 : state.camYaw,
    markers: markersInfo, cars: carsInfo, cops: copsInfo, checkpoints: checkpointsInfo,
  });
  if (ui.isDrawerOpen() && force) ui.drawBigMap({ layout, player: { x: px, z: pz, yaw: state.driving ? state.driving.yaw : state.player.yaw }, target: state.recoveryCar ? { x: state.recoveryCar.x, z: state.recoveryCar.z } : null });
}

// ---------------------------------------------------------------- game start / viewer / title
function startPlay() {
  ensureAudio(); audio.uiClick();
  const resumed = state.loadedSave;
  state.mode = 'play'; state.paused = false; state.camSnap = true;
  ui.hideTitle(); ui.hideViewer(); ui.showHUD();
  markers.setActiveMission(null); markers.setDropEmphasis(false); markers.setTargetVisible(false);
  for (const c of markers.checkpoints) c.group.visible = false;
  state.mission = null;
  if (!resumed) {
    ui.setMode(true);
    const sp = WORLD.SPAWN_PLAYER;
    Object.assign(state.player, { x: sp.x, z: sp.z, y: groundHeight(sp.x, sp.z), yaw: sp.yaw, vx: 0, vz: 0, vy: 0, yOff: 0, grounded: true, speed: 0, onFoot: true });
    state.camYaw = sp.yaw; state.camPitch = CAM_PITCH.footNeutral; state.camOrbit = 0;
    updateLookUpUI();
    playerChar.setVisible(true);
    state.driving = null; state.wanted = 0; state.wantedLocked = 0; state.evadeT = 0; state.bustT = 0;
    clearPolice();
    ui.setWanted(0, false);
    ui.hideObjective();
    ui.toast('🌴 VANTA v2.5 · NOVA CITY — 차 옆에서 E(또는 탑승 버튼)로 탑승!', 'gold', 3400);
  } else {
    ui.setMode(!state.driving);
    playerChar.setVisible(!state.driving);
    if (state.driving) {
      state.driving.mode = 'player'; state.driving.speed = 0; state.driving.vx = 0; state.driving.vz = 0;
      syncCarMesh(state.driving, 0, state.worldTime);
      state.player.x = state.driving.x; state.player.z = state.driving.z; state.player.y = state.driving.y;
      state.camSnap = true;
    } else {
      playerChar.group.position.set(state.player.x, state.player.y, state.player.z);
      playerChar.group.rotation.set(0, state.player.yaw, 0, 'YXZ');
    }
    ui.setWanted(state.wanted || 0, false);
    if (!(missionSys && missionSys.current)) ui.hideObjective();
    ui.toast(`💾 저장된 게임 이어하기 — ${state.loadedSave ? '마지막 위치 · $' + Math.round(state.cash).toLocaleString('en-US') : ''}`, 'gold', 3000);
    state.loadedSave = false;
  }
  ui.setMissionStatus('race', state.missionDone.race ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
  ui.setMissionStatus('survive', state.missionDone.survive ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
  ui.setMissionStatus('recover', state.missionDone.recover ? '완료 · 다시 도전 가능' : '대기 중 · 마커에서 E', false);
  ui.setMissionAbortVisible(false);
  ui.setCash(state.cash, false);
  ui.setCameraLabel(['CHASE', 'FAR', 'CLOSE'][state.cameraMode]);
  updateGarageUI();
  if (economySys) economySys.renderUI();
  audio.setPaused(false);
  refreshHud(0.016, true);
  applySceneSync(0.016);
  updateCamera(0.016, true);
  if (saveSys) saveSys.markReady();
}
function openCharacterViewer(view = 'threequarter') {
  ensureAudio();
  if (state.mode === 'viewer') { setViewerAngle(view); return; }
  state.viewer.saved = {
    mode: state.mode, x: state.player.x, z: state.player.z, y: state.player.y, yaw: state.player.yaw,
    visible: playerChar.group.visible, driving: state.driving,
  };
  state.viewer.active = true;
  state.viewer.view = view;
  state.viewer.spin = false;
  state.mode = 'viewer';
  state.paused = false;
  ui.hideTitle(); ui.hideHUD(); ui.showViewer();
  ui.setViewerView(view); ui.setViewerSpin(false);
  const yv = groundHeight(VIEWER.x, VIEWER.z);
  // face camera in 3/4, showing the character's left side (utility pocket + watch)
  state.viewer.charYaw = VIEWER.az - (VIEW_OFFSETS[view] ?? 0.66);
  playerChar.group.position.set(VIEWER.x, yv, VIEWER.z);
  playerChar.group.rotation.y = state.viewer.charYaw;
  playerChar.setVisible(true);
  viewerKey.intensity = 34; viewerFill.intensity = 5; viewerRim.intensity = 10;
  world.hemi.intensity = 0.58;
  ui.setCharacterUI(state.character);
  ui.setViewerCharacter(CHARACTER_META[state.character]);
  audio.setPaused(true);
  updateViewerMode(0);
  applySceneSync(0);
  world.update(0, state.worldTime, focusVec.set(VIEWER.x + 4, 0, VIEWER.z));
  renderer.render(scene, camera);
}
function setViewerAngle(view) {
  if (!VIEW_OFFSETS.hasOwnProperty(view)) return;
  state.viewer.view = view;
  state.viewer.charYaw = VIEWER.az - VIEW_OFFSETS[view];
  state.viewer.spin = false;
  ui.setViewerView(view); ui.setViewerSpin(false);
  updateViewerMode(0);
  renderer.render(scene, camera);
}
function closeCharacterViewer() {
  if (state.mode !== 'viewer') return;
  const s = state.viewer.saved || { mode: 'menu' };
  state.viewer.active = false; state.viewer.spin = false;
  if (viewerKey) viewerKey.intensity = 0;
  if (viewerRim) viewerRim.intensity = 0;
  if (viewerFill) viewerFill.intensity = 0;
  world.hemi.intensity = QUALITY_PRESETS[state.quality]?.id === 'low' ? 1.3 : 1.15;
  ui.hideViewer();
  if (s.mode === 'play') {
    state.mode = 'play';
    Object.assign(state.player, { x: s.x, z: s.z, y: s.y, yaw: s.yaw });
    state.camSnap = true;
    playerChar.group.rotation.y = s.yaw;
    playerChar.setVisible(!state.driving);
    ui.showHUD(); ui.setMode(!state.driving);
    audio.setPaused(false);
    updateCamera(0.016, true);
    refreshHud(0.016, true);
  } else {
    state.mode = 'menu';
    positionTitleCharacter(0.016);
    if (state.splashDone) ui.showTitle();
    state.worldTime += 0.01;
    updateTitleCamera(0);
  }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- camera drag / input binding
function bindInput() {
  const canvas = renderer.domElement;
  // drag to orbit camera / rotate character in viewer
  const isUiTarget = (t) => t && t.closest && t.closest('button, .drawer-panel, #joy-zone, #drive-right, #drive-left, #foot-btns');
  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    if (isUiTarget(e.target)) return;
    look.active = true; look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!look.active || e.pointerId !== look.id) return;
    const [dx, dy] = ptrDelta(e.clientX - look.lx, e.clientY - look.ly);
    look.lx = e.clientX; look.ly = e.clientY;
    if (state.mode === 'viewer') {
      state.viewer.charYaw -= dx * 0.011;
      state.viewer.spin = false; ui.setViewerSpin(false);
    } else if (state.mode === 'play' && !state.paused) {
      state.lastDragTime = state.time;
      if (state.driving) {
        state.camOrbit = clamp(state.camOrbit - dx * 0.0055, -1.6, 1.6);
        state.camPitch = clamp(state.camPitch + dy * 0.0038, CAM_PITCH.driveMin, CAM_PITCH.max);
      } else {
        state.camYaw -= dx * 0.0062;
        state.camPitch = clamp(state.camPitch + dy * 0.0048, CAM_PITCH.footMin, CAM_PITCH.max);
      }
      updateLookUpUI();
    }
  });
  const endLook = (e) => { if (e.pointerId === look.id) { look.active = false; look.id = null; } };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);
  canvas.addEventListener('wheel', (e) => {
    if (state.mode !== 'play' || state.paused) return;
    e.preventDefault();
    const dir = Math.sign(e.deltaY);
    if (!dir) return;
    // v2.9.1: wheel tilts the camera (scroll up = look up to the sky). In a car Shift+wheel / horizontal wheel still orbits.
    if (state.driving && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
      state.camOrbit = clamp(state.camOrbit - Math.sign(e.deltaX || e.deltaY) * 0.08, -1.6, 1.6);
      return;
    }
    state.camPitch = clamp(state.camPitch + dir * 0.07, camPitchMin(), CAM_PITCH.max);
    updateLookUpUI();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // keyboard
  window.addEventListener('keydown', (e) => {
    ensureAudio();
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (e.repeat) { keys[code] = true; return; }
    keys[code] = true;
    if (state.mode === 'viewer') {
      if (code === 'Escape' || code === 'KeyV') { closeCharacterViewer(); return; }
      if (code === 'Digit1') setViewerAngle('front');
      else if (code === 'Digit2') setViewerAngle('threequarter');
      else if (code === 'Digit3') setViewerAngle('side');
      else if (code === 'Digit4') setViewerAngle('back');
      return;
    }
    if (code === 'Escape') {
      if (ui.isDrawerOpen()) ui.closeDrawer();
      return;
    }
    if (code === 'KeyM') {
      if (state.mode === 'play') ui.toggleDrawer();
      return;
    }
    if (code === 'KeyF') { toggleFullscreen(); return; }
    if (state.mode !== 'play' || state.paused) return;
    if (code === 'KeyE') interact();
    else if (code === 'KeyC') cycleCamera();
    else if (code === 'KeyT') toggleLookUp();
    else if (code === 'KeyH') { if (state.driving) audio.horn(); }
    else if (code === 'Space') { if (!state.driving) doJump(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    Object.assign(touch, { left: false, right: false, gas: false, brake: false, drift: false, nitro: false, sprint: false });
    joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
    if ($('joy-knob')) $('joy-knob').style.transform = 'translate(0px, 0px)';
  });

  // virtual joystick (on foot)
  const joyEl = $('joy-zone'), knob = $('joy-knob');
  const maxR = 38;
  if (joyEl) {
    joyEl.addEventListener('pointerdown', (e) => {
      ensureAudio(); e.preventDefault(); e.stopPropagation();
      joy.active = true; joy.id = e.pointerId;
      const r = joyEl.getBoundingClientRect();
      // centre of the (possibly rotated) control's bounding box
      joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2;
      joy.x = 0; joy.y = 0;
      try { joyEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    joyEl.addEventListener('pointermove', (e) => {
      if (!joy.active || e.pointerId !== joy.id) return;
      const [ldx, ldy] = ptrDelta(e.clientX - joy.cx, e.clientY - joy.cy);
      const mag = Math.hypot(ldx, ldy);
      const k = mag > maxR ? maxR / mag : 1;
      const dx = ldx * k, dy = ldy * k;
      joy.x = dx / maxR; joy.y = -dy / maxR;
      if (knob) knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    const resetJoy = (e) => {
      if (!joy.active || (e.pointerId !== undefined && e.pointerId !== joy.id)) return;
      joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
      if (knob) knob.style.transform = 'translate(0px, 0px)';
    };
    joyEl.addEventListener('pointerup', resetJoy);
    joyEl.addEventListener('pointercancel', resetJoy);
    joyEl.addEventListener('lostpointercapture', resetJoy);
  }

  // hold buttons
  const holdBtn = (id, setter, onDown, onUp) => {
    const el = $(id); if (!el) return;
    const down = (e) => {
      e.preventDefault(); e.stopPropagation(); ensureAudio();
      el.classList.add('down');
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (setter) setter(true);
      if (onDown) onDown();
    };
    const up = (e) => {
      el.classList.remove('down');
      if (setter) setter(false);
      if (onUp) onUp();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  };
  holdBtn('t-left', (v) => { touch.left = v; });
  holdBtn('t-right', (v) => { touch.right = v; });
  holdBtn('t-gas', (v) => { touch.gas = v; });
  holdBtn('t-brake', (v) => { touch.brake = v; });
  holdBtn('t-drift', (v) => { touch.drift = v; });
  holdBtn('t-nitro', (v) => { touch.nitro = v; });
  holdBtn('t-sprint', (v) => { touch.sprint = v; });
  holdBtn('t-horn', null, () => { if (state.driving) audio.horn(); });
  holdBtn('t-jump', null, () => { if (!state.driving) doJump(); });
  holdBtn('t-exit', null, () => { interact(); });
  holdBtn('t-interact-foot', null, () => { interact(); });

  // first gesture unlocks audio
  window.addEventListener('pointerdown', ensureAudio, { capture: true, passive: true });
  window.addEventListener('touchstart', ensureAudio, { capture: true, passive: true });

  // resize / orientation
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => {
    setTimeout(onResize, 120);
    setTimeout(() => { if (isForceLandscape() && window.innerWidth > window.innerHeight * 1.02) setForceLandscape(false); else onResize(); }, 220);
  });
  document.addEventListener('fullscreenchange', () => setTimeout(onResize, 100));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(onResize, 100));
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

// ---------------------------------------------------------------- frame loop
let lastT = 0;
function tickV2(dt) {
  if (worldSim) worldSim.update(dt, focusVec);
  if (downtown) downtown.update(dt, camera, focusVec);
  if (npcAI) npcAI.updateBubbles();
  if (world && world.envState) {
    setVehicleEnv(world.envState.night, world.envState.wetness, state.quality, world.envState.day);
    if (buildingsStrip) {
      buildingsStrip.setNight(world.envState.night);
      buildingsStrip.update(world.envState, renderer, camera, state.quality, world.atmosphere ? world.atmosphere.roadGroup : null);
    }
    if (colorGrade) colorGrade.apply(world.envState, state.quality);
  }
}
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - lastT) / 1000 || 0.016));
  lastT = now;
  if (state.shotHold) { requestAnimationFrame(frame); return; } // v2.8 QA: remote/CI screenshot hold (no renders while frozen)
  state.worldTime += dt;

  if (propsSys) propsSys.update(state.worldTime);
  if (landmarkSys) landmarkSys.update(state.worldTime);
  if (state.vehicleLineup) {
    camera.fov = 46; camera.position.set(-226.0, 4.3, 104.0); camera.lookAt(-246.0, 0.82, 104.0); camera.updateProjectionMatrix();
    for (const car of state.vehicles) { if (car.mode === 'traffic' || car.mode === 'police') syncCarMesh(car, dt, state.worldTime); }
    world.update(dt, state.worldTime, focusVec.set(-246, 0, 104));
    tickV2(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  if (state.npcLineup) {
    camera.fov = 42; camera.position.set(-198.0, 1.66, 24.2); camera.lookAt(-204.0, 1.04, 24.2); camera.updateProjectionMatrix();
    for (const npc of state.castNpcs) npc.model.update(dt, 0, 0);
    world.update(dt, state.worldTime, focusVec.set(-200, 0, 24));
    tickV2(dt);
    updateNpcLabels();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  if (state.mode === 'play') {
    if (!state.paused && !state.debugFrozen) stepGame(dt);
    if (!state.paused && !state.debugFrozen) {
      applySceneSync(dt);
      fx.update(dt);
      updateAudioLoops();
      updateCamera(dt, false);
    }
    refreshHud(dt, false);
    focusVec.set(state.driving ? state.driving.x : state.player.x, 0, state.driving ? state.driving.z : state.player.z);
    world.update(dt, state.worldTime, focusVec);
    tickV2(dt);
    renderer.render(scene, camera);
  } else if (state.mode === 'viewer') {
    if (state.viewer.spin) {
      state.viewer.charYaw += dt * 0.55;
    }
    updateViewerMode(dt);
    focusVec.set(VIEWER.x + 4, 0, VIEWER.z);
    world.update(dt, state.worldTime, focusVec);
    tickV2(dt);
    renderer.render(scene, camera);
  } else if (state.mode === 'menu') {
    // title scene with the selected character standing on the boardwalk under the sunset
    positionTitleCharacter(dt);
    updateTitleCamera(dt);
    focusVec.set(-202, 0, 14);
    world.update(dt, state.worldTime, focusVec);
    tickV2(dt);
    renderer.render(scene, camera);
  } else {
    updateTitleCamera(dt);
    focusVec.set(-202, 0, 14);
    if (world) world.update(dt, state.worldTime, focusVec);
    tickV2(dt);
    if (renderer) renderer.render(scene, camera);
  }
  updateNpcLabels();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
async function boot() {
  const canvas = $('scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // v2.8: global anisotropic filtering for every procedural texture (asphalt, sidewalk, plank, sand, curtain wall, building kit)
  const maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
  setGlobalAnisotropy(Math.max(4, Math.min(8, maxAniso)));
  colorGrade = createColorGrading({ canvas, app: document.getElementById('app') });
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 1700);

  // handlers for UI (hoisted function declarations are already available)
  ui = createUI({
    onPlay: startPlay,
    onCharacterSelect: (id) => setCharacter(id),
    onCharacter: () => openCharacterViewer('threequarter'),
    onGarageTab: () => {
      if (state.mode === 'play' && state.castCd.lucas <= 0) {
        state.castCd.lucas = 6; showCast('lucas', 'left', { duration: 3200 });
      }
    },
    onPickVehicle: (t) => { if (VEHICLE_DEFS[t]) { state.pickVehicle = t; updateGarageUI(); audio.uiClick(); } },
    onViewerClose: closeCharacterViewer,
    onViewerView: (v) => { audio.uiClick(); setViewerAngle(v); },
    onViewerSpin: (on) => { audio.uiClick(); if (state.mode === 'viewer') state.viewer.spin = on; },
    onPaint: applyPaint,
    onSummon: summonSportsCar,
    onQuality: (q) => { ensureAudio(); setQuality(q); },
    onMute: toggleMute,
    onBgm: toggleBgm,
    onCamera: cycleCamera,
    onLandscape: toggleLandscape,
    onFullscreen: toggleFullscreen,
    onLookUp: toggleLookUp,
    onAbortMission: abortMission,
    onUiSound: () => { ensureAudio(); audio.uiClick(); },
    onTabChange: (tab) => {
      if (tab === 'economy' && economySys) economySys.renderUI();
      if (tab === 'story' && storySys) storySys.renderTab();
      if (tab === 'environment' && worldSim) refreshEnvPanel();
      if (tab === 'gallery' && gallerySys) gallerySys.renderGrid();
      if (tab === 'settings' && saveSys) { const st = $('save-status'); if (st) st.textContent = `💾 저장됨 · ${saveSys.getSnapshot().lastSavedAt ? new Date(saveSys.getSnapshot().lastSavedAt).toLocaleTimeString('ko-KR') : '대기'}`; }
    },
    onDrawerChange: (open) => {
      if (state.mode === 'play') {
        state.paused = open && !state.debugFrozen;
        audio.setPaused(open);
        if (open) {
          updateGarageUI();
          const px = state.driving ? state.driving.x : state.player.x, pz = state.driving ? state.driving.z : state.player.z;
          ui.drawBigMap({ layout, player: { x: px, z: pz, yaw: state.driving ? state.driving.yaw : state.player.yaw }, target: state.recoveryCar ? { x: state.recoveryCar.x, z: state.recoveryCar.z } : null });
        } else { state.camSnap = true; }
      }
    },
  });

  try { const m = localStorage.getItem('sunset-vice-mute'); if (m === '1') { state.muted = true; } } catch (e) {}
  try { const b = localStorage.getItem('sunset-vice-bgm'); if (b === '0') state.bgmOn = false; } catch (e) {}
  ui.setMuteUI(state.muted); ui.setBgmUI(state.bgmOn);

  ui.setLoading(12, '도시 레이아웃 계산 · 전수 겹침 검사…');
  await new Promise((r) => setTimeout(r, 30));
  layout = buildLayout();
  audit = auditLayout(layout);

  ui.setLoading(36, '선셋 스카이 · 해변 · 다운타운 건설…');
  await nextFrame();
  world = createWorld(renderer, scene, layout, state.quality, camera);
  terrain = createTerrain(scene);
  downtown = createDowntown(scene, layout, state.quality);
  buildingsStrip = createBuildingsStrip(scene, layout, state.quality);
  worldSim = createWorldSim({ scene, world, renderer, camera, layout, audio, downtown });
  initVehicleAssets({ glowTex: world.glowTex, underTex: world.underTex });
  fx = createFX(scene, { glowTex: world.glowTex, underTex: world.underTex });
  fx.setQuality(QUALITY_PRESETS[state.quality]);
  markers = createMarkerSystem(scene, { poolTex: world.poolTex });
  propsSys = createProps(scene, layout);
  colliderProp = new Map();
  for (const pr of (layout.props || [])) if (pr.collider) colliderProp.set(pr.collider, pr);
  landmarkSys = buildLandmarkSystem({ scene, layout, castById });
  initPlacesUI();

  // ---------- VANTA v2 systems (story, economy, missions, gallery, save)
  const onModalPause = (open) => {
    if (state.mode !== 'play') return;
    state.paused = open ? true : (ui.isDrawerOpen() || !!state.placeModal);
    audio.setPaused(state.paused);
  };
  gallerySys = createGallery({ onUiClick: () => { ensureAudio(); audio.uiClick(); } });
  storySys = createStorySystem({
    audio,
    hooks: {
      ui, audio, save: (reason = 'story') => { if (saveSys) saveSys.requestSave(reason); },
      onStoryOpen: (open) => { onModalPause(open); if (!open && state.mode === 'play') { state.camSnap = true; state.paused = ui.isDrawerOpen() || !!state.placeModal; audio.setPaused(state.paused); } },
    },
  });
  economySys = createEconomy({
    state,
    hooks: {
      ui, audio, updateGarageUI,
      save: (reason = 'economy') => { if (saveSys) saveSys.requestSave(reason); },
      getLandmarkSpot: getLandmarkSpotHook, travelToSpot: travelToSpotHook,
      applyOutfitColors, summonOwned: hookSummonOwned, repaintVehicle: hookRepaintVehicle,
      onModalOpen: (open) => onModalPause(open),
    },
  });
  missionSys = createMissionSystem({
    scene, state,
    hooks: {
      ui, audio, save: (reason = 'missions') => { if (saveSys) saveSys.requestSave(reason); },
      addCash, addAffinity: (k, v) => storySys && storySys.addAffinity(k, v),
      startChase: (level = 2, duration = 10) => {
        const lv = clamp(level, 0, 5);
        state.wanted = lv; state.wantedLocked = lv; state.heat = state.time; state.evadeT = 0; state.bustT = 0; state.policeSpawnCd = 0;
        ui.setWanted(state.wanted, false); audio.wantedUp();
        const tx = state.driving ? state.driving.x : state.player.x, tz = state.driving ? state.driving.z : state.player.z;
        const wantN2 = desiredCops(lv); let g3 = 0;
        while (state.police.length < wantN2 && g3++ < 8) spawnCop(tx, tz, { behind: true, heading: state.driving ? state.driving.yaw : state.player.yaw, dist: 40 });
      },
      stopChase: () => {
        state.wanted = 0; state.wantedLocked = 0; state.evadeT = 0; state.bustT = 0;
        clearPolice(); ui.setWanted(0, false);
      },
      showCast, onEndingChoice: (ending) => { if (storySys) storySys.applyEnding(ending, { open: true }); },
      onMissionChapterComplete: (chapter) => { if (storySys) storySys.addFlag(`mission_ch${chapter}`); },
      getLandmarkSpot: getLandmarkSpotHook,
    },
  });
  const systems = {
    worldSim,
    collectSub: () => ({ story: storySys.getSaveData(), missions: missionSys.getSaveData(), economy: economySys.getSaveData() }),
    restoreSub: (raw) => {
      if (raw.economy !== undefined) economySys.restoreSaveData(raw.economy);
      if (raw.story !== undefined) storySys.restoreSaveData(raw.story);
      if (raw.missions !== undefined) missionSys.restoreSaveData(raw.missions);
    },
    persistSub: () => {
      try {
        localStorage.setItem('vanta-v2-economy', JSON.stringify(economySys.getSaveData()));
        localStorage.setItem('vanta-v2-story', JSON.stringify(storySys.getSaveData()));
        localStorage.setItem('vanta-v2-missions', JSON.stringify(missionSys.getSaveData()));
      } catch (e) {}
    },
  };
  saveSys = createSaveSystem({ state, systems, hooks: { collectMain: collectMainSave, applyMain: applyMainSave, resetWorld: () => location.reload() } });

  ui.setLoading(66, '차량 · 교통 · 100인 NPC · 캐릭터 · 거리 소품 배치…');
  await nextFrame();
  initEntities();
  bindInput();
  setCharacter(state.character, true);
  ui.setCharacterUI(state.character);
  ui.setViewerCharacter(CHARACTER_META[state.character]);
  positionTitleCharacter(0);

  ui.setLoading(92, '최적화 · 마무리…');
  await nextFrame();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PRESETS[state.quality].pixelRatio));
  onResize();
  world.applyQuality(state.quality);
  if (downtown) downtown.setQuality(state.quality);
  ui.setQualityUI(state.quality);
  bindEnvUI();

  // ---------- load complete autosave (corrupt JSON recovery; offline elapsed; systems restored)
  let loadInfo = { loaded: false };
  try { loadInfo = saveSys.loadAndApply(); } catch (e) { console.warn('save load error', e); }
  window.__vice.loadInfo = loadInfo;

  state.mode = 'menu';
  state.bootReady = true;
  ui.hideLoading();
  ui.setWanted(0, false);
  ui.setCash(state.cash, false);
  updateGarageUI();
  ui.refreshGarage();
  if (economySys) economySys.renderUI();
  if (storySys) storySys.renderTab();
  if (missionSys) missionSys.renderUI();
  refreshEnvPanel(); updateHudEnv(true);
  updateTitleCamera(0);
  positionTitleCharacter(0.016);
  world.update(0.016, state.worldTime, focusVec.set(-202, 0, 14));
  if (worldSim) worldSim.update(0.016, focusVec);
  if (downtown) downtown.update(0.016, camera, focusVec);
  renderer.render(scene, camera);
  if (splashEnded) ui.showTitle();
  lastT = performance.now();
  requestAnimationFrame(frame);
}

function initEntities() {
  // owned / parked cars — personal SUPER CAR + garage pair + 8-car VICE BEACH AUTO LOT lineup
  state.ownedNeon = addCar({ id: 'own-supercar', type: 'supercar', x: -173.8, z: 8.0, yaw: 0, owned: true, color: PAINTS[0].color, tag: '비치 발렛' });
  for (const v of layout.vehiclesInitial) {
    if (v.id === 'own-supercar') continue;
    addCar({ ...v });
  }

  // AI traffic (mixed 8-car lineup)
  const palette = [0x1f5fbf, 0x7a7f87, 0xe8611a, 0x3b3e46, 0xb8323a, 0x2e7d6b, 0xd8b33a, 0x5a4bb0, 0xdfe3ea, 0x2b6e8f];
  layout.aiSpawns.forEach((a, i) => {
    const paintColor = (a.type === 'taxi' || a.type === 'police' || a.type === 'moto') ? undefined : palette[i % palette.length];
    const car = addCar({ id: a.id, type: a.type, x: a.x, z: a.z, yaw: a.yaw, owned: false, isAI: true, color: paintColor });
    car.mode = 'traffic';
    const loop = layout.aiLoops.find((l) => l.id === a.loopId);
    state.traffic.push({ car, loop, s: a.s, speed: a.speed, stun: 0 });
  });

  // pedestrians — VANTA v2 100-citizen AI pool (LOW 28 / MEDIUM 50 / HIGH 75 / ULTRA 100 active; 7-state FSM + schedules)
  npcAI = createNpcAI({ scene, layout, state, createPedestrian, groundHeight, worldSim, audio, ui, camera, renderer });
  state.peds = npcAI.agents;
  state.pedActive = npcAI.activeCount;
  applyPedQuality(state.quality);

  // player characters (1. 여자 wolf-cut · leather bomber / 2. 남자 MA-1 · hoodie) — only the selected one is active
  maleChar = createPlayerCharacter();
  femaleChar = createFemaleCharacter();
  chars.male = maleChar; chars.female = femaleChar;
  scene.add(maleChar.group, femaleChar.group);
  maleChar.setVisible(false); femaleChar.setVisible(false);
  playerChar = chars[state.character] || femaleChar;
  const sp = WORLD.SPAWN_PLAYER;
  playerChar.group.position.set(sp.x, groundHeight(sp.x, sp.z), sp.z);
  playerChar.group.rotation.y = sp.yaw;

  // ---- VANTA 7 cast NPCs — real 3D characters standing around their story spots (colliders come from layout.props)
  state.castNpcs = [];
  const labelsRoot = $('npc-labels'); if (labelsRoot) labelsRoot.innerHTML = '';
  for (const prop of (layout.props || []).filter((p) => p.type === 'cast_npc')) {
    const id = prop.npcId, meta = castById(id);
    if (!id) continue;
    const model = createCastNpc(id);
    scene.add(model.group);
    const py = prop.y !== undefined ? prop.y : 0.15;
    model.group.position.set(prop.x, py, prop.z);
    model.group.rotation.y = prop.yaw || 0;
    model.update(0.016, 0, 0);
    const npc = { id, name: prop.name || meta?.name || id, role: prop.role || meta?.role || '', color: meta?.color || '#27f4ff', x: prop.x, z: prop.z, y: py, yaw: prop.yaw || 0, model, group: model.group, cd: 3, labelEl: null };
    if (labelsRoot) {
      const el = document.createElement('div'); el.className = 'npc-label'; el.style.setProperty('--accent', npc.color);
      el.innerHTML = `<b>${npc.name}</b><span>${npc.role}</span>`;
      labelsRoot.appendChild(el); npc.labelEl = el;
    }
    state.castNpcs.push(npc);
  }

  // viewer studio lights (off outside viewer)
  viewerKey = new THREE.PointLight(0xfff1e2, 0, 16, 2);
  viewerRim = new THREE.PointLight(0xff6fbf, 0, 18, 2);
  viewerFill = new THREE.PointLight(0x9fd8ff, 0, 16, 2);
  scene.add(viewerKey, viewerRim, viewerFill);

  // initialize visual positions for all cars/peds
  for (const car of state.vehicles) {
    car.y = groundHeight(car.x, car.z);
    car.model.group.position.set(car.x, car.y, car.z);
    car.model.group.rotation.y = car.yaw;
  }
  if (!npcAI) updatePeds(0.0001);
}

// ---------------------------------------------------------------- debug hooks (Playwright / QA)
function snapshot() {
  const p = state.player, car = state.driving;
  const rect = renderer.domElement.getBoundingClientRect();
  const app = $('app');
  return {
    mode: state.mode, paused: state.paused, onFoot: !car,
    player: { x: +p.x.toFixed(2), z: +p.z.toFixed(2), y: +p.y.toFixed(2), yOff: +p.yOff.toFixed(2), yaw: +p.yaw.toFixed(3), speed: +p.speed.toFixed(2) },
    driving: car ? {
      type: car.type, name: car.def.name, x: +car.x.toFixed(2), z: +car.z.toFixed(2),
      speed: +car.speed.toFixed(2), kmh: +(Math.abs(car.speed) * 3.6).toFixed(1),
      lateral: +car.lateral.toFixed(2), drifting: !!car.drifting, boosting: !!car.boosting, nitro: +car.nitro.toFixed(2),
    } : null,
    wanted: state.wanted, wantedLocked: state.wantedLocked, evadeT: +state.evadeT.toFixed(2), cash: state.cash,
    policeCount: state.police.length, trafficCount: state.traffic.length,
    mission: state.mission ? { id: state.mission.id, timeLeft: +state.mission.timeLeft.toFixed(1), cpIndex: state.mission.cpIndex || 0 } : null,
    missionDone: { ...state.missionDone },
    quality: state.quality, forceLandscape: isForceLandscape(),
    character: state.character, splashDone: state.splashDone,
    castNpcs: state.castNpcs.map((n) => ({ id: n.id, x: +n.x.toFixed(1), z: +n.z.toFixed(1) })), npcLineup: state.npcLineup, vehicleLineup: state.vehicleLineup,
    pedsTotal: state.peds.length, pedsActive: state.pedActive || 0, fleeingPeds: state.peds.filter((p) => p.fleeT > 0).length,
    placeModal: state.placeModal, places: LOCATIONS.length,
    vehicles: state.vehicles.map((c) => c.type), displayVehicles: state.vehicles.filter((c) => c.tag === 'VICE BEACH AUTO LOT').map((c) => c.type), pickVehicle: state.pickVehicle,
    splashHidden: !!(($('splash')) && $('splash').classList.contains('hidden')),
    props: layout && layout.props ? layout.props.length : 0, propColliders: layout && layout.props ? layout.props.filter((p) => p.collider).length : 0,
    signal: propsSys ? { red: !!(propsSys.signal.red && propsSys.signal.red.visible), yellow: !!(propsSys.signal.yellow && propsSys.signal.yellow.visible), green: !!(propsSys.signal.green && propsSys.signal.green.visible) } : null,
    canvasCssRect: { x: +rect.x.toFixed(1), y: +rect.y.toFixed(1), w: +rect.width.toFixed(1), h: +rect.height.toFixed(1) },
    canvasBuffer: { w: renderer.domElement.width, h: renderer.domElement.height },
    appTransform: app ? getComputedStyle(app).transform : '',
    window: { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio },
    viewer: state.mode === 'viewer' ? { view: state.viewer.view, spin: state.viewer.spin, charYaw: +state.viewer.charYaw.toFixed(2) } : null,
    prompt: (() => { const pr = $('prompt'); return pr && !pr.classList.contains('hidden') ? $('prompt-text').textContent : null; })(),
    objective: (() => { const o = $('objective'); return o && !o.classList.contains('hidden') ? ($('obj-name').textContent + ' | ' + $('obj-val').textContent) : null; })(),
    touchUI: { bodyTouch: document.body.classList.contains('touch'), joyDisplay: getComputedStyle($('joy-zone')).display, driveDisplay: getComputedStyle($('drive-right')).display },
    audit: { passed: audit.passed, overlapCount: audit.overlapCount, totalChecks: audit.totalChecks, colliderCount: audit.colliderCount },
  };
}

const debug = {
  snapshot,
  audit: () => auditLayout(layout),
  freeze(on) { state.debugFrozen = !!on; if (typeof on === 'boolean' && !on) state.paused = false; return state.debugFrozen; },
  shotHold(on = true) { state.shotHold = !!on; return state.shotHold; },
  render() {
    this.frameSync(0.016, true);
    return snapshot();
  },
  frameSync(dt = 0.016, snapCam = true) {
    applySceneSync(dt);
    updateCamera(dt, snapCam);
    refreshHud(dt, true);
    fx.update(dt);
    updateAudioLoops();
    focusVec.set(state.driving ? state.driving.x : state.player.x, 0, state.driving ? state.driving.z : state.player.z);
    if (state.mode === 'viewer') focusVec.set(VIEWER.x + 4, 0, VIEWER.z);
    world.update(dt, state.worldTime, focusVec);
    tickV2(dt);
    renderer.render(scene, camera);
  },
  simulate(seconds, opts = {}) {
    const n = Math.max(1, Math.round(seconds * 60));
    for (let i = 0; i < n; i++) stepGame(1 / 60, opts);
    state.worldTime += seconds;
    this.frameSync(1 / 60, true);
    return snapshot();
  },
  interact() { interact(); applySceneSync(0.016); refreshHud(0.016, true); return snapshot(); },
  exitCar() { exitCar(); applySceneSync(0.016); refreshHud(0.016, true); return snapshot(); },
  jump() { doJump(); return snapshot(); },
  startPlay() { startPlay(); this.frameSync(0.016, true); return snapshot(); },
  setCash(v) { state.cash = v; ui.setCash(v, false); updateGarageUI(); return state.cash; },
  setWanted(n, spawnNow = true) {
    state.wanted = clamp(n, 0, 5); state.heat = state.time; state.evadeT = 0;
    ui.setWanted(state.wanted, false);
    if (spawnNow) {
      const tx = state.driving ? state.driving.x : state.player.x, tz = state.driving ? state.driving.z : state.player.z;
      const wantN = desiredCops(state.wanted); let g2 = 0;
      while (state.police.length < wantN && g2++ < 8) spawnCop(tx, tz, { behind: true, heading: state.driving ? state.driving.yaw : state.player.yaw, dist: 40 });
    }
    return snapshot();
  },
  startMission(id) { tryStartMission(id); applySceneSync(0.016); refreshHud(0.016, true); return snapshot(); },
  abortMission() { abortMission(); return snapshot(); },
  teleportPlayer(x, z, yaw = 0) {
    if (state.driving) exitCar();
    Object.assign(state.player, { x, z, y: groundHeight(x, z), yaw, vx: 0, vz: 0, vy: 0, yOff: 0, grounded: true, speed: 0 });
    state.camYaw = yaw; state.camSnap = true;
    playerChar.group.position.set(x, groundHeight(x, z), z); playerChar.group.rotation.y = yaw;
    applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true); renderer.render(scene, camera);
    return snapshot();
  },
  teleportCar(x, z, yaw = 0, speed = 0) {
    const car = state.driving; if (!car) return null;
    car.x = x; car.z = z; car.yaw = yaw; car.y = groundHeight(x, z);
    car.vx = Math.sin(yaw) * speed; car.vz = Math.cos(yaw) * speed; car.speed = speed; car.lateral = 0;
    state.player.x = x; state.player.z = z; state.player.y = car.y;
    state.camSnap = true; syncCarMesh(car, 0, state.worldTime);
    applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true); renderer.render(scene, camera);
    return snapshot();
  },
  placeTargetCar(x, z, yaw = 0) {
    const tc = state.recoveryCar; if (!tc) return null;
    tc.x = x; tc.z = z; tc.yaw = yaw; tc.y = groundHeight(x, z); tc.vx = 0; tc.vz = 0;
    return snapshot();
  },
  openViewer(view = 'threequarter') { openCharacterViewer(view); return snapshot(); },
  setViewerAngle(view) { setViewerAngle(view); return snapshot(); },
  viewerSpin(on) { state.viewer.spin = !!on; ui.setViewerSpin(!!on); const t0 = performance.now(); while (performance.now() - t0 < 16) {} state.worldTime += 0.016; updateViewerMode(0.016); renderer.render(scene, camera); return snapshot(); },
  closeViewer() { closeCharacterViewer(); return snapshot(); },
  setForceLandscape(on) { setForceLandscape(!!on); return snapshot(); },
  setQuality(q) { setQuality(q, true); return snapshot(); },
  skipSplash() { endSplash(true); const sp = $('splash'); if (sp) sp.classList.add('hidden'); if (state.mode === 'menu' && state.bootReady && ui) ui.showTitle(); return snapshot(); },
  showSplash() {
    const sp = $('splash'); if (!sp) return snapshot();
    splashEnded = false; state.splashDone = false;
    sp.classList.remove('hidden', 'out');
    const img = $('splash-logo');
    if (img) { img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
    if (ui) ui.hideTitle();
    return snapshot();
  },
  setCharacter(id) { setCharacter(id); return snapshot(); },
  openGarage() { ui.openDrawer('garage'); return snapshot(); },
  closeDrawer() { ui.closeDrawer(); return snapshot(); },
  paint(i) { applyPaint(i); return snapshot(); },
  summon() { summonSportsCar(); this.frameSync(0.016, true); return snapshot(); },
  cast(id, side = 'left', duration = 3200) { const p = showCast(id, side, { duration }); return p ? p.name : null; },
  wantedUp(n = 1, reason = '수배 상승') { addWanted(n, reason); return snapshot(); },
  // ---------- v2.6 destruction / pursuit debug helpers
  propStats() { return { destroyedProps: state.destroyedProps, shattered: propsSys.shattered.size, debris: state.debris.length, waterJets: state.waterJets.length, colliders: layout.colliders.length }; },
  policeInfo() {
    const px = state.driving ? state.driving.x : state.player.x, pz = state.driving ? state.driving.z : state.player.z;
    return { wanted: state.wanted, wantedLocked: state.wantedLocked, count: state.police.length, cops: state.police.map((c) => ({ x: +c.car.x.toFixed(1), z: +c.car.z.toFixed(1), dist: +Math.hypot(c.car.x - px, c.car.z - pz).toFixed(1), speed: +c.car.speed.toFixed(1), slot: c.slotLat, siren: !!c.car.siren, maxSpeed: c.car.aiMaxSpeed })) };
  },
  clearDebris() {
    for (const d of state.debris) { scene.remove(d.group); d.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); }
    state.debris.length = 0;
    for (const j of state.waterJets) { scene.remove(j.pts); j.pts.geometry.dispose(); j.pts.material.dispose(); }
    state.waterJets.length = 0;
    return true;
  },
  listProps(type, max = 8) {
    const px = state.driving ? state.driving.x : state.player.x, pz = state.driving ? state.driving.z : state.player.z;
    return (layout.props || []).filter((p) => p.type === type && p.collider && !propsSys.shattered.has(p.id)).map((p) => ({ id: p.id, type: p.type, x: +p.x.toFixed(1), z: +p.z.toFixed(1), d: +Math.hypot(p.x - px, p.z - pz).toFixed(1) })).sort((a, b) => a.d - b.d).slice(0, max);
  },
  ramProp(propId, speed = 16) {
    const car = state.driving; if (!car) return null;
    const px = car.x, pz = car.z;
    const cands = (layout.props || []).filter((p) => p.collider && (p.id === propId || p.type === propId) && !propsSys.shattered.has(p.id));
    cands.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
    const prop = cands[0]; if (!prop) return null;
    const clear = (x, z) => {
      for (const c of layout.colliders) {
        if (c === prop.collider) continue;
        if (Math.abs(x - c.x) > 14 || Math.abs(z - c.z) > 14) continue;
        if (pointToCollider(x, z, c) < 1.6) return false;
      }
      return true;
    };
    let best = null;
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let ok = true;
      for (let k = 1; k <= 5; k++) { const t = k / 5; if (!clear(prop.x - ux * 7.5 * t, prop.z - uz * 7.5 * t)) { ok = false; break; } }
      if (ok) { best = { sx: prop.x - ux * 7.5, sz: prop.z - uz * 7.5, yaw: Math.atan2(ux, uz) }; break; }
    }
    if (!best) return null;
    car.x = best.sx; car.z = best.sz; car.yaw = best.yaw; car.y = groundHeight(best.sx, best.sz);
    car.vx = Math.sin(best.yaw) * speed; car.vz = Math.cos(best.yaw) * speed; car.speed = speed; car.lateral = 0;
    state.player.x = car.x; state.player.z = car.z; state.camSnap = true;
    syncCarMesh(car, 0, state.worldTime);
    this.simulate(0.42, { drive: { throttle: 1, steer: 0, drift: false, nitro: false, brake: false } });
    return { prop: { id: prop.id, type: prop.type }, destroyed: propsSys.shattered.has(prop.id), stats: this.propStats(), snap: snapshot() };
  },
  openPlace(id) { openPlaceModal(id); return snapshot(); },
  closePlace() { closePlaceModal(); return snapshot(); },
  travelPlace(id) { travelToPlace(id); return snapshot(); },
  travelStrip() { return travelToDistrict('strip'); },
  travelSky() { return travelToDistrict('sky'); },
  travelLandmarks() { return travelToDistrict('landmarks'); },
  // v2.9.1 — sky look-up camera helpers
  lookUp(on = true) { setLookUp(!!on); return { camPitch: +state.camPitch.toFixed(3), lookUp: isLookingUp(), elevDeg: +(Math.asin(clamp(camera.getWorldDirection(new THREE.Vector3()).y, -1, 1)) * 180 / Math.PI).toFixed(1) }; },
  setCamPitch(v) { state.camPitch = clamp(v, camPitchMin(), CAM_PITCH.max); updateLookUpUI(); return state.camPitch; },
  camPitchInfo() { const d = camera.getWorldDirection(new THREE.Vector3()); return { camPitch: +state.camPitch.toFixed(3), elevDeg: +(Math.asin(clamp(d.y, -1, 1)) * 180 / Math.PI).toFixed(1), lookUp: isLookingUp(), zone: camPitchZone(), camY: +camera.position.y.toFixed(2), camX: +camera.position.x.toFixed(1), camZ: +camera.position.z.toFixed(1), floorY: +(groundHeight(camera.position.x, camera.position.z) + CAM_PITCH.floorMargin).toFixed(2), driving: !!state.driving, mode: state.cameraMode, limits: [camPitchMin(), CAM_PITCH.max], lookUpAmount: +camLookUpAmount().toFixed(3) }; },
  buildingsInfo() {
    if (!buildingsStrip) return null;
    const info = buildingsStrip.info();
    const r = renderer.info;
    return {
      ...info,
      vanta: VantaBuildings.info(),
      night: VantaBuildings.getNight(),
      render: { calls: r.render.calls, triangles: r.render.triangles, points: r.render.points, lines: r.render.lines, geometries: r.memory.geometries, textures: r.memory.textures },
      windowVisible: buildingsStrip.strip.meshes.windowLight ? buildingsStrip.strip.meshes.windowLight.visible : null,
      skyWindowVisible: buildingsStrip.sky.meshes.windowLight ? buildingsStrip.sky.meshes.windowLight.visible : null,
      materials: {
        glass: { isPhysical: !!VantaBuildings.materials.glass.isMeshPhysicalMaterial, transmission: VantaBuildings.materials.glass.transmission, opacity: VantaBuildings.materials.glass.opacity, envMapIntensity: VantaBuildings.materials.glass.envMapIntensity, clearcoat: VantaBuildings.materials.glass.clearcoat, metalness: VantaBuildings.materials.glass.metalness, roughness: VantaBuildings.materials.glass.roughness },
        darkGlass: { transmission: VantaBuildings.materials.darkGlass.transmission, envMapIntensity: VantaBuildings.materials.darkGlass.envMapIntensity, clearcoat: VantaBuildings.materials.darkGlass.clearcoat },
        windowLight: { emissiveIntensity: VantaBuildings.materials.windowLight.emissiveIntensity, hasEmissiveMap: !!VantaBuildings.materials.windowLight.emissiveMap },
        storeGlow: { emissiveIntensity: VantaBuildings.materials.storeGlow.emissiveIntensity, hasEmissiveMap: !!VantaBuildings.materials.storeGlow.emissiveMap },
        cross: { emissiveIntensity: VantaBuildings.materials.crossEmissive.emissiveIntensity, hasEmissiveMap: !!VantaBuildings.materials.crossEmissive.emissiveMap },
      },
      textures: (() => { const T = VantaBuildings.textures; const out = {}; for (const k of Object.keys(T)) out[k] = { map: [T[k].map.image.width, T[k].map.image.height], orm: [T[k].orm.image.width, T[k].orm.image.height], tile: T[k].tile, aniso: T[k].map.anisotropy }; return out; })(),
    };
  },
  colorGradeInfo() { return colorGrade ? colorGrade.getState() : null; },
  terrainInfo() { return terrain ? terrain.info : null; },
  placesInfo() { return landmarkSys ? landmarkSys.entries.map((e) => ({ id: e.loc.id, spot: { x: +e.spot.x.toFixed(1), z: +e.spot.z.toFixed(1) }, building: e.rt ? e.rt.building.id : null, face: e.rt ? e.rt.face.key : null })) : []; },
  npcLineup(on = true) {
    if (on) {
      if (state.mode !== 'play') startPlay();
      state.npcLineup = true; state.debugFrozen = true; state.paused = false;
      ui.closeDrawer(); ui.hideHUD();
      if (playerChar) playerChar.setVisible(false);
      const ct = $('cast-toasts'); if (ct) ct.innerHTML = '';
      const bn = $('npc-lineup-banner'); if (bn) bn.classList.remove('hidden');
      state.castNpcs.forEach((npc, i) => {
        if (!npc.savedPos) npc.savedPos = { x: npc.group.position.x, y: npc.group.position.y, z: npc.group.position.z, ry: npc.group.rotation.y };
        npc.group.position.set(-204.15, 0.12, 24.2 + (i - 3) * 1.20);
        npc.group.rotation.y = Math.PI / 2 - 0.16 + (i % 2 ? 0.04 : -0.02);
        npc.model.update(0.016, 0, 0);
      });
      camera.fov = 42; camera.position.set(-198.0, 1.66, 24.2); camera.lookAt(-204.0, 1.04, 24.2); camera.updateProjectionMatrix();
      world.update(0.016, state.worldTime, focusVec.set(-200, 0, 24)); propsSys.update(state.worldTime); updateNpcLabels(); renderer.render(scene, camera);
      return snapshot();
    }
    const bn = $('npc-lineup-banner'); if (bn) bn.classList.add('hidden');
    for (const npc of state.castNpcs) if (npc.savedPos) { npc.group.position.set(npc.savedPos.x, npc.savedPos.y, npc.savedPos.z); npc.group.rotation.y = npc.savedPos.ry; npc.model.update(0.016, 0, 0); }
    state.npcLineup = false; state.debugFrozen = false;
    ui.showHUD(); if (!state.driving && playerChar) playerChar.setVisible(true);
    state.camSnap = true; applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true); updateNpcLabels(); renderer.render(scene, camera);
    return snapshot();
  },
  lineupFrame() { camera.fov = 42; camera.position.set(-198.0, 1.66, 24.2); camera.lookAt(-204.0, 1.04, 24.2); camera.updateProjectionMatrix(); world.update(0.016, state.worldTime, focusVec.set(-200, 0, 24)); propsSys.update(state.worldTime); updateNpcLabels(); renderer.render(scene, camera); return snapshot(); },
  vehiclesLineup(on = true) {
    if (on) {
      if (state.mode !== 'play') startPlay();
      state.vehicleLineup = true; state.debugFrozen = true; state.paused = false;
      ui.closeDrawer(); ui.hideHUD();
      if (playerChar) playerChar.setVisible(false);
      const ct = $('cast-toasts'); if (ct) ct.innerHTML = '';
      const bn = $('vehicle-lineup-banner'); if (bn) bn.classList.remove('hidden');
      for (const car of state.vehicles) { if (car.tag === 'VICE BEACH AUTO LOT') { car.model.group.position.set(car.x, car.y, car.z); car.model.group.rotation.set(0, car.yaw, 0, 'YXZ'); } }
      camera.fov = 46; camera.position.set(-226.0, 4.3, 104.0); camera.lookAt(-246.0, 0.82, 104.0); camera.updateProjectionMatrix();
      world.update(0.016, state.worldTime, focusVec.set(-246, 0, 104)); propsSys.update(state.worldTime); renderer.render(scene, camera);
      return snapshot();
    }
    const bn = $('vehicle-lineup-banner'); if (bn) bn.classList.add('hidden');
    state.vehicleLineup = false; state.debugFrozen = false;
    ui.showHUD(); if (!state.driving && playerChar) playerChar.setVisible(true);
    state.camSnap = true; applySceneSync(0.016); updateCamera(0.016, true); refreshHud(0.016, true); renderer.render(scene, camera);
    return snapshot();
  },
  spawnCop, clearPolice,
  setPoliceCount(n) { const tx = state.driving ? state.driving.x : state.player.x, tz = state.driving ? state.driving.z : state.player.z; while (state.police.length < n) spawnCop(tx, tz); return state.police.length; },
  getLayout: () => layout,
  getMarkers: () => markers,
  forceCopNear(idx = 0, dist = 9) {
    const cop = state.police[idx]; const car = state.driving; if (!cop || !car) return null;
    const bx = car.x - Math.sin(car.yaw) * dist, bz = car.z - Math.cos(car.yaw) * dist;
    cop.car.x = bx; cop.car.z = bz; cop.car.yaw = car.yaw; cop.car.vx = 0; cop.car.vz = 0; cop.car.speed = 0;
    applySceneSync(0.016); updateCamera(0.016, true); renderer.render(scene, camera);
    return snapshot();
  },
  driveToCheckpoint() {
    const M = state.mission; if (!M || M.id !== 'race' || !state.driving) return null;
    const cp = MISSION_DEFS.race.checkpoints[M.cpIndex]; if (!cp) return null;
    this.teleportCar(cp.x, cp.z, 0, 12);
    return snapshot();
  },
  // ---------- VANTA v2 debug helpers
  saveNow(reason = 'debug') { return saveSys ? saveSys.saveNow(reason) : null; },
  setHour(h, m = 0) { const s = worldSim.setHour(h, m); refreshEnvPanel(s); return s; },
  setWeather(id) { const r = worldSim.setWeather(id); refreshEnvPanel(); return r; },
  setPreview(p) { const s = worldSim.setPreview(p); refreshEnvPanel(s); return s; },
  returnToRealtime() { const s = worldSim.returnToRealtime(); refreshEnvPanel(s); return s; },
  openTab(tab) {
    ui.openDrawer(tab);
    if (tab === 'economy' && economySys) economySys.renderUI();
    if (tab === 'story' && storySys) storySys.renderTab();
    if (tab === 'environment') refreshEnvPanel();
    if (tab === 'gallery' && gallerySys) gallerySys.renderGrid();
    return snapshot();
  },
  v2() {
    return {
      worldSim: worldSim ? worldSim.getSnapshot() : null,
      npcAI: npcAI ? npcAI.getSnapshot() : null,
      story: storySys ? storySys.getSnapshot() : null,
      missions: missionSys ? missionSys.getSnapshot() : null,
      economy: economySys ? economySys.getSnapshot() : null,
      save: saveSys ? saveSys.getSnapshot() : null,
      downtown: downtown ? { towers: downtown.towers.length, stats: { ...downtown.stats }, bounds: downtown.bounds } : null,
      gallery: gallerySys ? gallerySys.getSnapshot() : null,
    };
  },
  setNpcQuality(q) { setQuality(q, true); return npcAI ? npcAI.getSnapshot() : null; },
};

window.__vice = { state, debug, audio };
window.VantaBuildings = VantaBuildings; // v2.8: console API — VantaBuildings.create('hotel', { floors: 15 }) etc.
// expose live getters once booted
Object.defineProperties(window.__vice, {
  layout: { get: () => layout }, audit: { get: () => audit }, camera: { get: () => camera }, renderer: { get: () => renderer },
  scene: { get: () => scene }, world: { get: () => world }, ui: { get: () => ui }, markers: { get: () => markers },
  playerChar: { get: () => playerChar }, fx: { get: () => fx },
  worldSim: { get: () => worldSim }, downtown: { get: () => downtown }, npcAI: { get: () => npcAI },
  story: { get: () => storySys }, missions: { get: () => missionSys }, economy: { get: () => economySys },
  save: { get: () => saveSys }, gallery: { get: () => gallerySys }, chars: { get: () => chars },
  atmosphere: { get: () => (world ? world.atmosphere : null) },
  buildings: { get: () => buildingsStrip }, colorGrade: { get: () => colorGrade }, terrain: { get: () => terrain },
});

// VANTA splash: tap/key anywhere to skip, otherwise auto-dismiss after 2.2 s with a soft fade
window.addEventListener('pointerdown', () => { if (!splashEnded) endSplash(); }, { capture: true, passive: true });
window.addEventListener('keydown', () => { if (!splashEnded) endSplash(); }, { capture: true });
setTimeout(() => endSplash(), SPLASH_MS);

boot().catch((err) => {
  console.error('SUNSET VICE boot error', err);
  const lt = $('load-text'); if (lt) lt.textContent = '부팅 오류: ' + (err && err.message ? err.message : err);
});
