// MARS: THE LAST SIGNAL — WebGL vertical slice main (boot, world, physics, camera, game loop)
import * as THREE from '../vendor/three.module.min.js';
import { CREW, OBJECTIVES } from './data.js?v=3.1';
import {
  makeRegolithTextures, makeGravelTextures, makeRockTextures,
  makeEnvTexture, makeGlowTexture, makeFootprintTexture, makeTireTrackTexture
} from './textures.js?v=3.1';
import { createTerrain, heightAt } from './terrain.js?v=3.1';
import {
  createMaterials, buildAresBase, buildLander, buildRocket, buildRover, buildSolarArray,
  buildCommsRelay, buildOrbitalRelay, buildDrone, buildSample, buildCommsBeacon, buildLandingBeacon
} from './models.js?v=3.1';
import { buildAstronaut, createCrewMaterials, CrewViewer } from './crew.js?v=3.1';
import { createScorchDecal, createDecalTrail, createDustPuffs } from './fx.js?v=3.1';
import { MarsAudio } from './audio.js?v=3.1';
import { initUI, loadSave, writeSave, loadSettings, writeSettings } from './ui.js?v=3.1';
import { makeLabelSprite } from './textures.js?v=3.1';

const GRAVITY = 3.71;          // Mars gravity (m/s²)
const JUMP_V = 2.58;           // → ~0.9 m apex on Mars
const WALK = 3.2, SPRINT = 5.6, CROUCH = 1.6;
const BOUND_R = 112;
const SOL_LEN = 24 * 60 + 39;  // Mars sol in minutes (24h 39m)

const $ = (id) => document.getElementById(id);
const nextFrame = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 60); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ============================================================
// State
// ============================================================
const settings = loadSettings();
const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0;
if (isTouch) document.body.classList.add('touch');
const quality = settings.quality || 'high';
// graphics quality presets: LOW / MEDIUM / HIGH / ULTRA (pixel ratio · shadows · dust density)
const QUALITY_PR = { low: 1.0, mid: 1.5, high: isTouch ? 1.75 : 2.0, ultra: 2.0 };
function applyQualityPreset(q) {
  if (!renderer || !terrain) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PR[q] ?? 2));
  const { w, h } = logicalSize();
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = q !== 'low';
  const sm = q === 'low' ? 512 : q === 'mid' ? 1024 : 2048;
  const sh = terrain.sun.shadow;
  if (sh.mapSize.x !== sm) { sh.mapSize.set(sm, sm); if (sh.map) { sh.map.dispose(); sh.map = null; } }
  terrain.sun.castShadow = q !== 'low';
  scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
  renderer.shadowMap.needsUpdate = true;
}

const state = {
  mode: 'loading',        // loading | menu | play
  inGame: false,
  paused: false,
  time: 0,
  solDay: 1,
  solMin: 15 * 60 + 40,
  crewIndex: 0,
  suit: 'eva',
  view: 'third',
  driving: false,
  storm: false,
  stormVal: 0,
  chapterDone: false,
  audioOn: true,
  objectives: { samples: 0, beacon: 0, lander: 0 },
  vitals: { o2: 88, temp: -63, hydration: 76, food: 71, health: 100, energy: 93 },
  player: { pos: new THREE.Vector3(1.5, 0.05, 15.5), vel: new THREE.Vector3(), yaw: -0.14, pitch: 0.10, grounded: true, crouch: false, speed: 0, inside: false, stepDist: 0 },
  rover: { x: 9.2, z: 5.4, y: 0, heading: 0.45, speed: 0, steer: 0, pitch: 0, roll: 0 },
  prompt: null,
  touchRun: false,
  squadO2: { 1: 94, 2: 91, 3: 97, 4: 96 },
  activeSample: -1,
  nearBeacon: false,
  nearRover: false,
  nearConsole: false,
};

let renderer, scene, camera, ui, terrain, M, audio, crewViewer;
let playerRig, playerModels = {}, playerModel = null;
const SUITS = ['eva', 'hab', 'apollo'];
let baseObj, landerObj, rocketObj, roverObj, solarObj, commsObj, beaconObj, droneObj, orbitalObj;
let samples = [], teammates = [], menuAngle = -0.42;
let envRT = null;
const roverPos = new THREE.Vector3(9.2, 0, 5.4);
let camPos = new THREE.Vector3(0, 8, 38), camTarget = new THREE.Vector3(0, 4, 0);
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();
let roverDust = null;
let footprints = null, tireTracks = null, dustPuffs = null, landerScorch = null, padScorch = null;
let photoCam = null;   // optional debug/photo camera override { pos, target }
let clockLast = 0, uiAcc = 0;

// ============================================================
// Boot
// ============================================================
async function boot() {
  ui = initUI(handlers);
  ui.setLoading(6, 'INITIALIZING ARES-1 MISSION CONTROL…');
  await nextFrame();

  // ---- textures ----
  const texSize = (quality === 'high' || quality === 'ultra') ? 768 : 512;
  ui.setLoading(12, `GENERATING MARTIAN REGOLITH + GRAVEL + BASALT STRATA PBR (${texSize}²)…`);
  await nextFrame();
  const regolith = makeRegolithTextures(texSize, 2089);
  const gravelTex = makeGravelTextures(512, 4411);
  const rockTex = makeRockTextures(512, 9021);
  const groundTextures = { sand: regolith, gravel: gravelTex, rock: rockTex };
  await nextFrame();

  // ---- renderer ----
  ui.setLoading(38, 'BOOTING WEBGL RENDERER…');
  await nextFrame();
  const canvas = $('scene');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    $('load-text').textContent = 'WebGL를 초기화하지 못했습니다: ' + (e.message || e);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_PR[quality] ?? 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc99466, 0.0026);
  camera = new THREE.PerspectiveCamera(settings.fov || 65, window.innerWidth / window.innerHeight, 0.08, 1200);
  camera.rotation.order = 'YXZ';

  // environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = makeEnvTexture();
  envRT = pmrem.fromEquirectangular(envTex);
  envTex.dispose(); pmrem.dispose();

  // ---- materials & world ----
  ui.setLoading(46, 'CRAFTING MARTIAN HORIZON & SKY SHADER…');
  await nextFrame();
  M = createMaterials();
  // v2 perf: PMREM environment only on reflective materials (metals, gold foil, glass, solar) —
  // matte regolith/hull/concrete skip the expensive cube sampling (big win on mobile & SwiftShader)
  for (const k of ['goldFoil', 'goldBlanket', 'chrome', 'glass', 'glassDark', 'visorGlass', 'gunMetal', 'darkMetal', 'steelDark', 'solar', 'screenCyan', 'screenAmber']) {
    if (M[k] && M[k].isMeshStandardMaterial) { M[k].envMap = envRT.texture; }
  }
  terrain = createTerrain(scene, { quality, groundTextures });
  await nextFrame();

  ui.setLoading(58, 'CONSTRUCTING ARES-1 BASE · HEX CORRIDOR · LANDER · AETHELRED…');
  await nextFrame();
  baseObj = buildAresBase(M); baseObj.group.position.y = 0; scene.add(baseObj.group);
  landerObj = buildLander(M); scene.add(landerObj.group);
  rocketObj = buildRocket(M); scene.add(rocketObj.group);
  roverObj = buildRover(M); scene.add(roverObj.group);
  solarObj = buildSolarArray(M); scene.add(solarObj.group);
  commsObj = buildCommsRelay(M); scene.add(commsObj.group);
  beaconObj = buildCommsBeacon(M); scene.add(beaconObj.group);
  scene.add(buildLandingBeacon(M));
  droneObj = buildDrone(M); scene.add(droneObj.group);
  orbitalObj = buildOrbitalRelay(M); scene.add(orbitalObj);
  await nextFrame();

  // ---- v2 ground-contact FX: scorch decal under lander, footprint & tire-track decals, dust puffs ----
  landerScorch = createScorchDecal(scene, 20, 10, 8.6, heightAt, { opacity: 0.92 });
  padScorch = createScorchDecal(scene, -24, 12, 7.2, heightAt, { opacity: 0.5 });
  footprints = createDecalTrail(scene, { max: 300, texture: makeFootprintTexture(), opacity: 0.62, color: 0x23150e, sx: 0.30, sz: 0.46, name: 'footprints' });
  tireTracks = createDecalTrail(scene, { max: 360, texture: makeTireTrackTexture(), opacity: 0.52, color: 0x23150e, sx: 0.46, sz: 0.60, name: 'tireTracks' });
  dustPuffs = createDustPuffs(scene, { max: 260 });

  // samples
  const samplePos = [[14.5, 20.5], [-13.5, 15.0], [3.5, 25.5]];
  samplePos.forEach(([x, z], i) => {
    const s = buildSample(M, i);
    s.group.position.set(x, heightAt(x, z), z);
    s.collected = false;
    samples.push(s); scene.add(s.group);
  });
  // rover initial placement
  roverPos.set(state.rover.x, 0, state.rover.z);
  roverPos.y = heightAt(roverPos.x, roverPos.z);
  await nextFrame();

  // ---- rover dust plume ----
  roverDust = makeDustPlume();

  // ---- crew head/suit textures are generated procedurally by suit_tex.js / head3d.js (no face photos) ----
  ui.setLoading(72, 'GENERATING SUIT PBR TEXTURES & PROCEDURAL 3D CREW HEADS…');
  await nextFrame();

  // ---- player rig ----
  ui.setLoading(82, 'FITTING EVA ARMORED SUIT (REF 01) & HAB UNDERSUIT (REF 02)…');
  await nextFrame();
  playerRig = new THREE.Group(); scene.add(playerRig);
  applyCrewModels(0, 'eva', true);
  await nextFrame();

  // ---- AI teammates ----
  buildTeammates();
  await nextFrame();

  // ---- crew 3D viewer is created lazily when the CREW / SUITS panel opens (saves a WebGL context) ----
  ui.setLoading(90, 'WARMING UP CREW DATABASE…');
  await nextFrame();

  // ---- audio ----
  audio = new MarsAudio();
  audio.volume = (settings.vol ?? 85) / 100;

  // ---- input ----
  setupInput();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => { setTimeout(onOrientationCheck, 120); setTimeout(onResize, 260); });
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onOrientationCheck);
  // WebGL context-loss resilience: re-upload textures / shadows if the GPU resets the context
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const et = makeEnvTexture();
      const newRT = pm.fromEquirectangular(et);
      et.dispose(); pm.dispose();
      envRT = newRT;
      scene.traverse((o) => {
        if (!o.material) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          for (const k in m) {
            const v = m[k];
            if (v && v.isTexture) v.needsUpdate = true;
          }
          if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) v.needsUpdate = true; }
          if (m.isMeshStandardMaterial && m.envMap) m.envMap = newRT.texture;
          m.needsUpdate = true;
        }
      });
      renderer.shadowMap.needsUpdate = true;
      ui.toast('GPU 컨텍스트가 복구되었습니다 — 텍스처를 다시 불러옵니다.', 'warn');
    } catch (err) { console.warn('context restore handler', err); }
  }, false);

  // ---- finish ----
  ui.setLoading(100, 'READY');
  await nextFrame();
  ui.hideLoading();
  state.mode = 'menu';
  enterMenu();
  clockLast = performance.now();
  requestAnimationFrame(tick);
}

// ============================================================
// Crew models & teammates
// ============================================================
function makeAstronautFor(crewIdx, suit) {
  const crew = CREW[crewIdx];
  const CM = createCrewMaterials(M, crew.accent, null, crew.id);
  return buildAstronaut(M, CM, crew, suit);
}

function applyCrewModels(crewIdx, suit, force) {
  if (!force && playerModels.eva && playerModels.apollo && playerModels._crew === crewIdx) { setPlayerSuit(suit); return; }
  for (const k of SUITS) if (playerModels[k]) {
    playerRig.remove(playerModels[k].group);
    playerModels[k].group.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  if (playerModels._cms) for (const cm of playerModels._cms) for (const key in cm) { const m = cm[key]; if (m && m.isMaterial) m.dispose(); }
  const cms = SUITS.map(() => null);
  playerModels = { _crew: crewIdx, _cms: cms };
  SUITS.forEach((k, i) => {
    const crew = CREW[crewIdx];
    const CM = createCrewMaterials(M, crew.accent, null, crew.id); cms[i] = CM;
    playerModels[k] = buildAstronaut(M, CM, crew, k);
    playerRig.add(playerModels[k].group);
  });
  setPlayerSuit(suit);
  // hide the teammate that shares this crew identity
  teammates.forEach(t => { if (t.model) t.model.group.visible = (t.crewId !== crewIdx + 1); t.label.visible = (t.crewId !== crewIdx + 1); });
}

function ensureCrewViewer() {
  if (!crewViewer) {
    try {
      crewViewer = new CrewViewer($('crew-canvas'), M, null);
      crewViewer.resize();
    } catch (e) {
      console.warn('CrewViewer init failed', e);
      crewViewer = null;
      ui.toast('3D 크루 뷰어를 초기화하지 못했습니다 (WebGL 컨텍스트 제한).', 'warn');
    }
  }
  return crewViewer;
}
function disposeCrewViewer() {
  // Kept alive once created: a second WebGL context is cheap on real GPUs and
  // recreating it after a force-lost context fails on some software renderers.
}

function setPlayerSuit(suit) {
  if (!SUITS.includes(suit)) suit = 'eva';
  state.suit = suit;
  for (const k of SUITS) if (playerModels[k]) playerModels[k].group.visible = (suit === k);
  playerModel = playerModels[suit];
}

const PATROLS = {
  1: [[-4.2, 3.4], [3.0, 2.0], [-1.6, -4.2]],
  2: [[5.4, 2.4], [8.6, -1.2], [4.2, 5.0]],
  3: [[-7.4, 7.4], [-10.4, 3.6], [-6.2, 10.2]],
  4: [[4.6, -5.2], [8.2, -6.4], [1.2, -6.2]]
};

function buildTeammates() {
  for (const c of CREW) {
    const idx = c.id - 1;
    const model = makeAstronautFor(idx, 'eva');
    model.group.position.set(PATROLS[c.id][0][0], heightAt(PATROLS[c.id][0][0], PATROLS[c.id][0][1]), PATROLS[c.id][0][1]);
    scene.add(model.group);
    const label = makeLabelSprite(c.role, c.name + ' · ' + c.tag, c.accent);
    label.position.y = 2.42;
    scene.add(label);
    teammates.push({
      crewId: c.id, model, label, pts: PATROLS[c.id], seg: 0, t: Math.random(), speed: 0.95 + Math.random() * 0.3,
      x: PATROLS[c.id][0][0], z: PATROLS[c.id][0][1], yaw: 0
    });
  }
  // the crew identity currently played by the user is not shown as a teammate
  teammates.forEach(t => { const vis = (t.crewId !== state.crewIndex + 1); t.model.group.visible = vis; t.label.visible = vis; });
}

function updateTeammates(dt) {
  for (const tm of teammates) {
    const a = tm.pts[tm.seg], b = tm.pts[(tm.seg + 1) % tm.pts.length];
    const dx = b[0] - tm.x, dz = b[1] - tm.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) { tm.seg = (tm.seg + 1) % tm.pts.length; }
    else {
      // wait occasionally so they feel alive
      const walk = Math.max(0.25, 0.6 + 0.4 * Math.sin(state.time * 0.35 + tm.crewId * 2.1));
      tm.x += (dx / d) * tm.speed * walk * dt;
      tm.z += (dz / d) * tm.speed * walk * dt;
      const targetYaw = Math.atan2(dx, dz);
      let dy = targetYaw - tm.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      tm.yaw += dy * Math.min(1, dt * 4);
      tm.model.group.rotation.y = tm.yaw;
      tm.model.update(dt, { speed: tm.speed * walk, grounded: true, sprinting: false, crouch: false, vy: 0 });
      tm.model.consumeEvents();
    }
    tm.model.group.position.set(tm.x, heightAt(tm.x, tm.z), tm.z);
    tm.label.position.set(tm.x, heightAt(tm.x, tm.z) + 2.45, tm.z);
  }
}

// ============================================================
// Rover dust plume
// ============================================================
function makeDustPlume() {
  const N = 80;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), life = new Float32Array(N), vel = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -999; life[i] = 0; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: makeGlowTexture('rgba(255,220,180,1)', 'rgba(255,190,140,0)'), color: 0xe0b088, size: 1.0, sizeAttenuation: true, transparent: true, opacity: 0.42, depthWrite: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  let cursor = 0, acc = 0;
  return {
    emit(wp, back, intensity, dt) {
      acc += dt * 26 * intensity;
      while (acc > 1) {
        acc -= 1;
        const i = cursor; cursor = (cursor + 1) % N;
        pos[i * 3] = wp.x + (Math.random() - 0.5) * 1.6;
        pos[i * 3 + 1] = wp.y + Math.random() * 0.3;
        pos[i * 3 + 2] = wp.z + (Math.random() - 0.5) * 1.6;
        vel[i * 3] = back.x * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.2;
        vel[i * 3 + 1] = 0.7 + Math.random() * 1.4;
        vel[i * 3 + 2] = back.z * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.2;
        life[i] = 1.0 + Math.random() * 0.8;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3] *= (1 - dt * 0.9); vel[i * 3 + 1] *= (1 - dt * 0.5); vel[i * 3 + 2] *= (1 - dt * 0.9);
        if (life[i] <= 0) pos[i * 3 + 1] = -999;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}

// ============================================================
// Input
// ============================================================
const keys = {};
const joy = { active: false, id: null, x: 0, y: 0, cx: 0, cy: 0 };
const look = { active: false, id: null, lx: 0, ly: 0 };
let pointerLocked = false;

// ============================================================
// Software landscape (iOS Safari blocks fullscreen + orientation.lock):
// html.force-landscape rotates #app 90° and swaps its box to 100dvh × 100dvw.
// Screen deltas → game-space deltas: logical dx = +screen dy, logical dy = −screen dx.
// ============================================================
let forceLandscape = false;
function isForceLandscape() { return document.documentElement.classList.contains('force-landscape'); }
function logicalSize() {
  return isForceLandscape() ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight };
}
function ptrDelta(sdx, sdy) { return isForceLandscape() ? [sdy, -sdx] : [sdx, sdy]; }
function setForceLandscape(on) {
  on = !!on;
  if (forceLandscape === on) return;
  forceLandscape = on;
  document.documentElement.classList.toggle('force-landscape', on);
  if (ui && ui.setLandscapeLabel) ui.setLandscapeLabel(on);
  requestAnimationFrame(onResize);
  setTimeout(onResize, 80); setTimeout(onResize, 260);
}
// if the device is physically turned to landscape while software-rotated, release the CSS rotation
function onOrientationCheck() {
  if (isForceLandscape() && window.innerWidth > window.innerHeight * 1.02) {
    forceLandscape = false;
    document.documentElement.classList.remove('force-landscape');
    if (ui && ui.setLandscapeLabel) ui.setLandscapeLabel(false);
    onResize();
  }
}

function setupInput() {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') { onEscape(); return; }
    if (state.mode !== 'play' || state.paused || ui.isPanelOpen()) return;
    if (e.code === 'Space') jump();
    else if (e.code === 'KeyC') { state.player.crouch = !state.player.crouch; }
    else if (e.code === 'KeyE') interact();
    else if (e.code === 'KeyV') toggleView();
    else if (e.code === 'KeyF') toggleFullscreen();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const canvas = $('scene');
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'play' || state.paused || ui.isPanelOpen()) return;
    if (e.pointerType === 'mouse' && pointerLocked) return;
    look.active = true; look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointerLocked && state.mode === 'play' && !state.paused) {
      applyLook(e.movementX || 0, e.movementY || 0);
      return;
    }
    if (!look.active || e.pointerId !== look.id) return;
    const [dx, dy] = ptrDelta(e.clientX - look.lx, e.clientY - look.ly);
    look.lx = e.clientX; look.ly = e.clientY;
    applyLook(dx * 1.15, dy * 1.15);
  });
  const endLook = (e) => { if (e.pointerId === look.id) { look.active = false; look.id = null; } };
  canvas.addEventListener('pointerup', endLook);
  canvas.addEventListener('pointercancel', endLook);
  canvas.addEventListener('dblclick', () => {
    if (state.mode === 'play' && !isTouch && canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (e) { /* noop */ } }
  });
  document.addEventListener('pointerlockchange', () => { pointerLocked = (document.pointerLockElement === canvas); });

  // joystick
  const zone = $('joy-zone'), knob = $('joy-knob'), base = $('joy-base');
  const updateJoy = (e) => {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const [ldx, ldy] = ptrDelta(e.clientX - cx, e.clientY - cy);
    let dx = ldx / (r.width / 2), dy = ldy / (r.height / 2);
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    joy.x = dx; joy.y = dy;
    knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault(); joy.active = true; joy.id = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    updateJoy(e);
  });
  zone.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) updateJoy(e); });
  const endJoy = (e) => { if (e.pointerId === joy.id) { joy.active = false; joy.id = null; joy.x = 0; joy.y = 0; knob.style.transform = 'translate(0,0)'; } };
  zone.addEventListener('pointerup', endJoy); zone.addEventListener('pointercancel', endJoy);
  zone.addEventListener('lostpointercapture', endJoy);

  // first user gesture unlocks audio + menu click sound
  window.addEventListener('pointerdown', () => { if (audio) audio.unlock(); }, { passive: true });
  window.addEventListener('pointerdown', () => { if (audio && audio.ready && state.mode === 'menu') audio.uiClick(); }, { passive: true });

  // crew viewer drag (rotate) + click (zoom helmet close-up)
  const cv = $('crew-canvas');
  let vDrag = false, vlx = 0, vDownX = 0, vMoved = 0;
  cv.addEventListener('pointerdown', (e) => { vDrag = true; vlx = e.clientX; vDownX = e.clientX; vMoved = 0; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ } });
  cv.addEventListener('pointermove', (e) => { if (!vDrag) return; const [dx0] = ptrDelta(e.clientX - vlx, 0); vlx = e.clientX; vMoved += Math.abs(dx0); if (crewViewer) crewViewer.userRot += dx0 * 0.012; });
  cv.addEventListener('pointerup', () => { if (vDrag && vMoved < 5 && crewViewer) { crewViewer.toggleZoom(); ui.setViewerZoom(crewViewer.zoomTarget > 0.5); } vDrag = false; });
  cv.addEventListener('pointercancel', () => { vDrag = false; });
}

function applyLook(dx, dy) {
  const sens = (settings.sens || 1.0) * 0.0024;
  const inv = settings.invertY ? -1 : 1;
  if (state.driving) {
    state.player.yaw -= dx * sens; // orbit offset around rover
    state.player.pitch = clamp(state.player.pitch + dy * sens * inv, -0.25, 0.5);
    return;
  }
  state.player.yaw -= dx * sens;
  state.player.pitch = clamp(state.player.pitch - dy * sens * inv, -1.2, 1.25);
}

function onEscape() {
  if (ui && ui.isPanelOpen()) {
    if (ui.panel === 'panel-pause') resumeGame(); else ui.closePanel();
    return;
  }
  if (state.mode === 'play' && !state.paused) pauseGame();
}

function onResize() {
  if (!renderer) return;
  const { w, h } = logicalSize();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  if (crewViewer) crewViewer.resize();
  const compass = $('compass-strip'); if (compass) compass.parentElement.clientWidth;
  if (ui && ui._invalidateCompass) ui._invalidateCompass();
}

// ============================================================
// Actions
// ============================================================
function jump() {
  const p = state.player;
  if (state.driving) return;
  if (p.grounded) {
    p.vel.y = JUMP_V; p.grounded = false;
  }
}

function toggleView() {
  if (state.driving) { state.view = state.view === 'third' ? 'first' : 'third'; }
  else state.view = state.view === 'third' ? 'first' : 'third';
  ui.setViewLabel(state.view);
  applyViewVisibility();
  ui.toast(state.view === 'first' ? 'CAMERA: FIRST PERSON · HELMET VISOR HUD' : 'CAMERA: THIRD PERSON · EVA SUIT', '');
}

function applyViewVisibility() {
  if (!playerModel) return;
  const first = state.view === 'first' && !state.driving && state.mode === 'play' && !state.paused;
  ui.showVisor(first);
  playerModel.group.visible = !first && !state.driving;
}

function toggleStorm(force) {
  state.storm = (typeof force === 'boolean') ? force : !state.storm;
  terrain.setStormTarget(state.storm ? 1 : 0);
  ui.setStormLabel(state.storm);
  $('btn-storm').classList.toggle('active', state.storm);
  if (state.storm) {
    audio.klaxon();
    ui.toast('⚠ DUST STORM WARNING — 시야 18 m · 태양광 출력 급감 · 풍속 상승', 'warn');
  } else {
    ui.toast('DUST STORM CLEARING — 태양광 출력 회복 중', '');
  }
}

function toggleAudio() {
  state.audioOn = !state.audioOn;
  audio.setEnabled(state.audioOn);
  ui.setAudioLabel(state.audioOn);
}

function pauseGame() {
  if (state.mode !== 'play' || state.paused) return;
  state.paused = true; ui.showTouch(false); ui.showVisor(false);
  if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* noop */ } }
  ui.openPanel('panel-pause');
  applyViewVisibility();
}
function resumeGame() {
  ui.closePanel('panel-pause', true);
  state.paused = false;
  ui.showTouch(isTouch && state.mode === 'play');
  applyViewVisibility();
}

function goMainMenu() {
  ui.closePanel(); ui.closePanel('panel-pause', true); ui.showBanner(false);
  state.inGame = false; state.paused = false; state.mode = 'menu'; state.driving = false;
  exitRoverVisual();
  enterMenu();
}

function enterMenu() {
  state.paused = false;
  ui.showMenu(!!loadSave());
  applyViewVisibility();
  playerModel.group.visible = true;
  ui.showVisor(false);
  ui.showTouch(false);
}

function startNewGame() {
  state.objectives = { samples: 0, beacon: 0, lander: 0 };
  state.chapterDone = false;
  state.vitals = { o2: 88, temp: -63, hydration: 76, food: 71, health: 100, energy: 93 };
  state.solDay = 1; state.solMin = 15 * 60 + 40;
  state.storm = false; terrain.setStormTarget(0); ui.setStormLabel(false);
  // reset world interactables
  samples.forEach(s => { s.collected = false; s.group.visible = true; });
  beaconObj.active = false; applyBeaconVisual(false);
  state.rover.x = 7.0; state.rover.z = 7.2; state.rover.heading = 0.55; state.rover.speed = 0;
  state.driving = false;
  resetPlayerAt(1.5, 15.5, -0.14, 0.10);
  if (footprints) footprints.clear();
  if (tireTracks) tireTracks.clear();
  if (playerModel && playerModel.resetPose) playerModel.resetPose();
  state.rover.trackDist = 0;
  saveProgress(true);
  enterPlay();
}

function continueGame() {
  const sv = loadSave();
  if (sv) {
    state.crewIndex = clamp(sv.crewIndex | 0, 0, 3);
    state.suit = SUITS.includes(sv.suit) ? sv.suit : 'eva';
    state.objectives = Object.assign({ samples: 0, beacon: 0, lander: 0 }, sv.objectives || {});
    state.chapterDone = !!sv.chapterDone;
    ui.setSuit(state.suit); ui.selectCrew(state.crewIndex, true);
    applyCrewModels(state.crewIndex, state.suit, true);
    samples.forEach((s, i) => { s.collected = i < state.objectives.samples; s.group.visible = !s.collected; });
    beaconObj.active = !!state.objectives.beacon; applyBeaconVisual(beaconObj.active);
    resetPlayerAt(1.5, 15.5, -0.14, 0.10);
  } else { startNewGame(); return; }
  enterPlay();
  ui.toast(`CONTINUE · ${CREW[state.crewIndex].name} (${CREW[state.crewIndex].role}) — CHAPTER 1`, 'sys');
}

function enterPlay() {
  state.mode = 'play'; state.inGame = true; state.paused = false;
  ui.hideMenu(); ui.showHUD(true);
  ui.showTouch(isTouch);
  ui.setObjectives(state.objectives);
  ui.setViewLabel(state.view);
  ui.setAudioLabel(state.audioOn);
  applyViewVisibility();
  ui.toast('ARES-1 · SOL 01 — 통신 장애 감지. 생존 절차를 시작합니다.', 'sys');
  audio.comms && audio.ready && audio.comms('beacon');
}

function resetPlayerAt(x, z, yaw, pitch) {
  const p = state.player;
  p.pos.set(x, heightAt(x, z), z); p.vel.set(0, 0, 0); p.yaw = yaw; p.pitch = pitch; p.speed = 0; p.grounded = true; p.crouch = false; p.inside = false;
  p.stepDist = 0;
}

function saveProgress(silent) {
  writeSave({
    crewIndex: state.crewIndex, suit: state.suit, objectives: state.objectives, chapterDone: state.chapterDone, ts: Date.now()
  });
  if (!silent && state.mode === 'menu') ui.showMenu(true);
}

function resetSave() {
  try { localStorage.removeItem('mars-save-v1'); } catch (e) { /* noop */ }
  state.objectives = { samples: 0, beacon: 0, lander: 0 }; state.chapterDone = false;
  if (state.mode === 'menu') ui.showMenu(false);
  ui.setObjectives(state.objectives);
}

function applySettings(s, key) {
  if (s.fov && camera) { camera.fov = s.fov; camera.updateProjectionMatrix(); }
  if (audio && s.vol != null) audio.setVolume(s.vol / 100);
  if (key === 'quality' && s.quality) {
    applyQualityPreset(s.quality);
    ui.toast(`GRAPHICS QUALITY → ${String(s.quality).toUpperCase()} (pixelRatio · shadow · dust)` , 'sys');
  }
}

async function toggleFullscreen() {
  // 0) already in software landscape → tap again to go back to portrait
  if (isForceLandscape()) {
    setForceLandscape(false);
    ui.toast('세로 모드로 돌아왔어요', 'sys');
    return;
  }
  const el = document.documentElement;
  let fsOK = false;
  try {
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      fsOK = !!(document.fullscreenElement || document.webkitFullscreenElement);
    } else fsOK = true;
  } catch (e) { fsOK = false; /* iOS Safari blocks element fullscreen */ }
  let locked = false;
  try {
    if (screen.orientation && screen.orientation.lock) { await screen.orientation.lock('landscape'); locked = true; }
  } catch (e) { locked = false; }
  // give a real orientation lock a moment to apply
  if (locked) await new Promise(r => setTimeout(r, 260));
  const nativeLand = () => window.innerWidth > window.innerHeight || (screen.orientation && screen.orientation.type && screen.orientation.type.indexOf('landscape') === 0);
  // 1) device / browser is actually landscape now → native landscape fills the screen
  if (nativeLand()) {
    ui.toast(fsOK || locked ? 'LANDSCAPE FULL · 가로 전체화면' : '가로 모드 — 화면이 꽉 차 있어요', 'sys');
    return;
  }
  // 2) iOS Safari (or any browser that refuses the lock / reports portrait) → CSS software landscape
  setForceLandscape(true);
  ui.toast('가로 모드 ON — 폰을 세로로 쥔 채로 넓게 플레이! ⤢ 를 다시 누르면 세로로 돌아와요', 'sys');
}

// ============================================================
// v2 ground-contact events (footsteps → dust + footprint + sound, landing → dust burst)
// ============================================================
function handleModelEvents(model, p) {
  const evs = model.consumeEvents();
  if (!evs.length) return;
  const fwX = -Math.sin(p.yaw), fwZ = -Math.cos(p.yaw);
  const rtX = Math.cos(p.yaw), rtZ = -Math.sin(p.yaw);
  for (const ev of evs) {
    if (ev.type === 'step') {
      if (audio && audio.ready) audio.footstep(ev.sprint);
      if (!p.inside) {
        const fx = p.pos.x + rtX * 0.14 * ev.side + fwX * 0.04;
        const fz = p.pos.z + rtZ * 0.14 * ev.side + fwZ * 0.04;
        footprints.add(fx, fz, p.yaw, heightAt, terrain.normalAt, ev.side > 0 ? 1 : -1, 1);
        dustPuffs.burst(fx, heightAt(fx, fz), fz, ev.sprint ? 5 : 3, ev.sprint ? 0.75 : 0.42, { x: -fwX * 0.35, z: -fwZ * 0.35 });
      }
    } else if (ev.type === 'land') {
      if (audio && audio.ready) audio.footstep(true);
      if (!p.inside) {
        const gy = heightAt(p.pos.x, p.pos.z);
        dustPuffs.burst(p.pos.x, gy, p.pos.z, Math.round(12 + ev.impact * 14), 1.0 + ev.impact * 0.8);
        footprints.add(p.pos.x, p.pos.z, p.yaw, heightAt, terrain.normalAt, 1.25, 1.25);
      }
    }
  }
}

// ============================================================
// Interactions
// ============================================================
function applyBeaconVisual(on) {
  beaconObj.screenMat.emissive.set(on ? 0x46ff9e : 0xff8a2a);
  beaconObj.lampMat.emissive.set(on ? 0x46ff9e : 0xff8a2a);
  beaconObj.halo.material.color.set(on ? 0x62ff9e : 0xff9a3a);
}

function nearestInteractable() {
  const p = state.player.pos;
  if (state.driving) {
    if (state.rover.speed > 3.2) return { type: 'rover_slow' };
    return { type: 'exit_rover' };
  }
  // samples
  let best = null, bd = 3.3;
  samples.forEach((s, i) => {
    if (s.collected) return;
    const d = Math.hypot(p.x - s.group.position.x, p.z - s.group.position.z);
    if (d < bd) { bd = d; best = { type: 'sample', index: i }; }
  });
  if (best) return best;
  // beacon console
  { const d = Math.hypot(p.x - beaconObj.group.position.x, p.z - beaconObj.group.position.z); if (d < 3.6) return { type: beaconObj.active ? 'beacon_on' : 'beacon' }; }
  // hab console (inside corridor near -5.4)
  if (p.inside && Math.hypot(p.x - (-1.7), p.z - (-5.4)) < 2.6) return { type: 'console' };
  // rover
  { const d = Math.hypot(p.x - roverPos.x, p.z - roverPos.z); if (d < 3.9) return { type: 'rover' }; }
  return null;
}

function interact() {
  if (state.mode !== 'play' || state.paused || ui.isPanelOpen()) return;
  const it = nearestInteractable();
  if (!it) return;
  if (it.type === 'sample') {
    const s = samples[it.index]; if (s.collected) return;
    s.collected = true; s.group.visible = false;
    state.objectives.samples = Math.min(3, state.objectives.samples + 1);
    const comp = ['Fe₂O₃ 18.4% · SiO₂ 43.1% · SO₄ 2.7%', 'Fe₂O₃ 21.9% · MgO 8.3% · H₂O 추정 1.2%', 'SiO₂ 47.6% · Al₂O₃ 9.1% · CaO 6.4%'][it.index % 3];
    audio.comms('sample');
    ui.toast(`REGOLITH SAMPLE ${String(state.objectives.samples).padStart(2, '0')}/03 — ${comp}`, '');
    if (state.objectives.samples >= 3) ui.toast('ALL 3 REGOLITH SAMPLES COLLECTED — SCIENTIST ANALYSIS READY', 'sys');
  } else if (it.type === 'beacon') {
    beaconObj.active = true; applyBeaconVisual(true);
    state.objectives.beacon = 1;
    audio.comms('beacon');
    ui.toast('COMMS BEACON ONLINE — SIGNAL LOCK: ARES-1 // NEXT TRANSMISSION 00:12:44', 'sys');
  } else if (it.type === 'beacon_on') {
    audio.comms('sample');
    ui.toast('COMMS BEACON ONLINE — 신호 추적이 계속되고 있습니다.', '');
  } else if (it.type === 'console') {
    audio.comms('sample');
    ui.toast(`ARES-1 HAB CONSOLE — O₂ ${state.vitals.o2.toFixed(0)}% · PWR ${state.vitals.energy.toFixed(0)}% · GRID NOMINAL · 외부 −63°C`, '');
  } else if (it.type === 'rover') {
    boardRover();
    return;
  } else if (it.type === 'exit_rover') {
    exitRover();
    return;
  } else if (it.type === 'rover_slow') {
    audio.error();
    ui.toast('로버를 완전히 세운 뒤 하차하세요.', 'warn');
    return;
  }
  afterObjectiveChange();
}

function afterObjectiveChange() {
  ui.setObjectives(state.objectives);
  saveProgress();
  const o = state.objectives;
  if (!state.chapterDone && o.samples >= 3 && o.beacon >= 1 && o.lander >= 1) {
    state.chapterDone = true;
    saveProgress(true);
    audio.comms('chapter');
    setTimeout(() => {
      if (state.mode !== 'play') return;
      state.paused = true; ui.showTouch(false); ui.showVisor(false);
      ui.showBanner(true);
    }, 900);
  }
}

function boardRover() {
  state.driving = true;
  state.rover.speed = 0;
  if (state.player.vel.y < 0) state.player.vel.y = 0;
  ui.toast('ROVER 07 — 전기 구동 · 6륜 · 배터리 76% · 하차: E / DRIVE', '');
  roverObj.spot.intensity = 55;
  applyViewVisibility();
  audio.comms && audio.comms('sample');
}

function exitRover() {
  state.driving = false;
  const rx = state.rover.x, rz = state.rover.z, h = state.rover.heading;
  const sideX = Math.cos(h) * 2.6, sideZ = -Math.sin(h) * 2.6;
  state.player.pos.set(rx + sideX, heightAt(rx + sideX, rz + sideZ), rz + sideZ);
  state.player.vel.set(0, 0, 0);
  state.player.yaw = h;
  state.player.pitch = 0.12;
  state.player.speed = 0;
  roverObj.spot.intensity = 24;
  audio.roverDismount();
  applyViewVisibility();
  ui.toast('ROVER 07 — 주차 완료 (하차)', '');
}

function exitRoverVisual() {
  roverObj.spot.intensity = 24;
  state.rover.speed = 0;
  applyViewVisibility();
}

// ============================================================
// Per-frame simulation
// ============================================================
function updatePlay(dt) {
  const p = state.player;
  // ---- input vector ----
  let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  let mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y;
  if (document.pointerLockElement) { /* look via pointerlock movement */ }
  const mlen = Math.hypot(mx, mz); if (mlen > 1) { mx /= mlen; mz /= mlen; }
  const sprint = !!(keys.ShiftLeft || keys.ShiftRight || state.touchRun) && !p.crouch && state.vitals.energy > 0;

  if (!state.driving) {
    // ---------- on-foot physics ----------
    const fwX = -Math.sin(p.yaw), fwZ = -Math.cos(p.yaw);
    const rtX = Math.cos(p.yaw), rtZ = -Math.sin(p.yaw);
    const dirX = fwX * mz + rtX * mx, dirZ = fwZ * mz + rtZ * mx;
    const maxSpd = p.crouch ? CROUCH : (sprint ? SPRINT : WALK);
    const target = maxSpd * Math.min(1, Math.hypot(mx, mz));
    p.speed += (target - p.speed) * Math.min(1, dt * 10);
    if (p.speed < 0.02) p.speed = 0;
    p.pos.x += dirX * p.speed * dt;
    p.pos.z += dirZ * p.speed * dt;

    resolveCollisions(p.pos);
    p.inside = (p.pos.z < 7.95 && p.pos.z > -8.2 && Math.abs(p.pos.x) < 1.95);
    const gy = p.inside ? 0.06 : heightAt(p.pos.x, p.pos.z);
    // gravity 3.71 m/s²
    const wasGrounded = p.grounded, vyBefore = p.vel.y;
    p.vel.y -= GRAVITY * dt;
    p.pos.y += p.vel.y * dt;
    if (p.pos.y <= gy + 0.001) { p.pos.y = gy; p.vel.y = 0; p.grounded = true; } else p.grounded = false;
    if (!wasGrounded && p.grounded && playerModel) playerModel.triggerLand(Math.abs(vyBefore));

    // model + articulated animation (footstep events drive dust, footprints & sound)
    playerRig.position.set(p.pos.x, p.pos.y, p.pos.z);
    playerRig.rotation.y = p.yaw + Math.PI;
    if (playerModel) {
      playerModel.update(dt, { speed: p.speed, grounded: p.grounded, crouch: p.crouch, sprinting: sprint && p.speed > 3.4, vy: p.vel.y });
      handleModelEvents(playerModel, p);
    }

    // vitals
    applyVitals(dt, p.inside, sprint && p.speed > 4);

    // lander delivery objective while on foot? (needs rover)
  } else {
    // ---------- rover driving ----------
    const r = state.rover;
    const throttle = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, -1, 1);
    const steerIn = clamp((keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - joy.x, -1, 1);
    r.speed += throttle * 4.6 * dt;
    if (throttle === 0) r.speed -= r.speed * Math.min(1, dt * 1.1);
    r.speed = clamp(r.speed, -4.2, 9.6);
    if (Math.abs(r.speed) < 0.02) r.speed = 0;
    r.heading += steerIn * 1.35 * dt * clamp(r.speed / 3.2, -1, 1);
    const fwX = -Math.sin(r.heading), fwZ = -Math.cos(r.heading);
    r.x += fwX * r.speed * dt; r.z += fwZ * r.speed * dt;
    resolveRoverCollisions(r);
    const y = heightAt(r.x, r.z);
    // terrain tilt sampling
    const hf = heightAt(r.x + fwX * 1.6, r.z + fwZ * 1.6), hb = heightAt(r.x - fwX * 1.6, r.z - fwZ * 1.6);
    const hR = heightAt(r.x + Math.cos(r.heading) * 1.3, r.z - Math.sin(r.heading) * 1.3), hL = heightAt(r.x - Math.cos(r.heading) * 1.3, r.z + Math.sin(r.heading) * 1.3);
    const tp = Math.atan2(hf - hb, 3.2), tr = Math.atan2(hR - hL, 2.6);
    r.pitch += (tp - r.pitch) * Math.min(1, dt * 6);
    r.roll += (tr - r.roll) * Math.min(1, dt * 6);
    r.y = y;
    roverPos.set(r.x, y, r.z);
    roverObj.group.position.set(r.x, y, r.z);
    roverObj.group.rotation.order = 'YXZ';
    roverObj.group.rotation.y = r.heading; roverObj.group.rotation.x = r.pitch; roverObj.group.rotation.z = r.roll;
    const wheelRot = (r.speed * dt) / 0.6;
    roverObj.wheels.forEach(w => { w.rotation.x -= wheelRot; });
    // dust plume
    roverObj.dustAnchor.getWorldPosition(tmpV);
    const back = { x: -fwX, z: -fwZ };
    if (Math.abs(r.speed) > 1.2) roverDust.emit(tmpV, back, Math.min(1, Math.abs(r.speed) / 6), dt);
    // tire tracks + wheel dust puffs (v2 ground contact)
    r.trackDist = (r.trackDist || 0) + Math.abs(r.speed) * dt;
    if (Math.abs(r.speed) > 0.5 && r.trackDist > 0.58) {
      r.trackDist = 0;
      const bh = r.heading, bkx = Math.sin(bh), bkz = Math.cos(bh), ltx = Math.cos(bh), ltz = -Math.sin(bh);
      for (const sx of [-1.08, 1.08]) {
        const tx = r.x + ltx * sx + bkx * 1.95, tz = r.z + ltz * sx + bkz * 1.95;
        tireTracks.add(tx, tz, bh, heightAt, terrain.normalAt, 1, 1);
      }
      dustPuffs.burst(r.x + bkx * 2.0, y, r.z + bkz * 2.0, 3, 0.55 + Math.min(0.9, Math.abs(r.speed) / 10), { x: bkx, z: bkz });
    }
    // player follows rover (for proximity & exit)
    p.pos.set(r.x, y + 1.2, r.z); p.speed = 0;
    applyVitals(dt, false, false);
    // lander delivery objective
    if (state.objectives.lander < 1 && Math.hypot(r.x - 20, r.z - 10) < 12) {
      state.objectives.lander = 1;
      audio.comms('objective');
      ui.toast('ROVER 07 → LANDER LZ-01 도착 — DELIVERY COMPLETE', 'sys');
      afterObjectiveChange();
    }
  }

  // ---- camera ----
  updateGameCamera(dt);

  // ---- prompt ----
  const it = nearestInteractable();
  let promptHtml = null;
  if (it) {
    if (it.type === 'sample') promptHtml = '<kbd>E</kbd> COLLECT REGOLITH SAMPLE';
    else if (it.type === 'beacon') promptHtml = '<kbd>E</kbd> ACTIVATE COMMS BEACON';
    else if (it.type === 'beacon_on') promptHtml = '<kbd>E</kbd> BEACON STATUS';
    else if (it.type === 'console') promptHtml = '<kbd>E</kbd> HAB CONSOLE';
    else if (it.type === 'rover') promptHtml = '<kbd>E</kbd> BOARD ROVER 07';
    else if (it.type === 'exit_rover') promptHtml = '<kbd>E</kbd> EXIT ROVER';
    else if (it.type === 'rover_slow') promptHtml = 'STOP ROVER TO EXIT';
  }
  const key = promptHtml || '';
  if (key !== state.prompt) { state.prompt = key; ui.setPrompt(promptHtml); }
}

function applyVitals(dt, inside, sprinting) {
  const v = state.vitals;
  const st = terrain.getStorm();
  if (inside) {
    v.o2 = Math.min(100, v.o2 + 2.5 * dt);
    v.energy = Math.min(100, v.energy + 0.7 * dt);
    v.health = Math.min(100, v.health + 0.6 * dt);
    v.temp += (21 - v.temp) * Math.min(1, dt * 1.6);
    v.hydration = Math.min(100, v.hydration + 0.01 * dt);
  } else {
    let drain = 0.06 * (sprinting ? 1.8 : (state.player.crouch ? 0.7 : 1));
    drain += st * 0.02;
    v.o2 = Math.max(0, v.o2 - drain * dt);
    const targetT = -63 - st * 24;
    v.temp += (targetT - v.temp) * Math.min(1, dt * 0.8);
    v.hydration = Math.max(0, v.hydration - 0.02 * dt);
    v.food = Math.max(0, v.food - 0.008 * dt);
    v.energy = Math.max(0, v.energy - (state.driving ? 0.05 : 0.028) * dt);
    if (v.o2 < 5) v.health = Math.max(0, v.health - 2.5 * dt);
  }
  if (v.health <= 0.01) {
    // emergency recall to ARES-1 corridor (non-lethal fail state)
    v.o2 = 100; v.health = 100; v.temp = 21;
    state.driving = false;
    resetPlayerAt(0, 4.5, 0, 0.08);
    audio.klaxon();
    ui.toast('⚠ SUIT FAILURE — EMERGENCY RECALL TO ARES-1 AIRLOCK', 'warn');
    applyViewVisibility();
  }
}

function updateGameCamera(dt) {
  const p = state.player;
  const sensYaw = p.yaw, sensPitch = p.pitch;
  if (state.driving) {
    const r = state.rover;
    const orbit = p.yaw - r.heading; // drag offset
    const yawC = r.heading + clamp(orbit * 0.55, -2.5, 2.5);
    const dist = state.view === 'first' ? 0.01 : 9.6;
    if (state.view === 'first') {
      tmpV.set(r.x, r.y + 2.05, r.z).addScaledVector(tmpV2.set(-Math.sin(r.heading), 0, -Math.cos(r.heading)), -0.2);
      camPos.lerp(tmpV, 1);
      camTarget.set(r.x - Math.sin(r.heading) * 12, r.y + 1.6, r.z - Math.cos(r.heading) * 12);
      camera.position.copy(camPos); camera.lookAt(camTarget);
      return;
    }
    tmpV.set(r.x + Math.sin(yawC) * dist, r.y + 4.3 + Math.sin(p.pitch) * dist * 0.7, r.z + Math.cos(yawC) * dist);
    const gy = heightAt(tmpV.x, tmpV.z) + 1.0; if (tmpV.y < gy) tmpV.y = gy;
    camPos.lerp(tmpV, 1 - Math.exp(-dt * 4.2));
    camera.position.copy(camPos);
    tmpV2.set(r.x - Math.sin(r.heading) * 2.4, r.y + 1.9, r.z - Math.cos(r.heading) * 2.4);
    camTarget.lerp(tmpV2, 1 - Math.exp(-dt * 6));
    camera.lookAt(camTarget);
    return;
  }
  const eye = p.crouch ? 1.16 : 1.64;
  if (state.view === 'first') {
    camera.position.set(p.pos.x, p.pos.y + eye, p.pos.z);
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    camPos.copy(camera.position);
    return;
  }
  // third person orbit
  const target = tmpV.set(p.pos.x, p.pos.y + (p.crouch ? 1.15 : 1.5), p.pos.z);
  const dist = p.crouch ? 4.1 : 4.9;
  const cp = Math.cos(sensPitch), sp = Math.sin(sensPitch);
  const dx = Math.sin(sensYaw) * cp, dz = Math.cos(sensYaw) * cp;
  const desired = tmpV2.set(target.x + dx * dist, target.y - sp * dist + 0.25, target.z + dz * dist);
  const gy = heightAt(desired.x, desired.z) + 0.5; if (desired.y < gy) desired.y = gy;
  const k = 1 - Math.exp(-dt * 14);
  camPos.lerp(desired, k);
  camera.position.copy(camPos);
  camTarget.lerp(target, k);
  camera.lookAt(camTarget);
}

function resolveCollisions(pos) {
  // boundary
  const rr = Math.hypot(pos.x, pos.z);
  if (rr > BOUND_R) { pos.x *= BOUND_R / rr; pos.z *= BOUND_R / rr; }
  const inCorridorX = Math.abs(pos.x) < 1.9;
  // corridor walls & hatch
  if (pos.z < 8.05 && pos.z > -9.3) {
    const ax = Math.abs(pos.x);
    if (ax >= 1.9 && ax < 3.25) { pos.x = Math.sign(pos.x) * 3.25; }
    if (inCorridorX) {
      if (pos.z < -8.1) pos.z = -8.1;
    }
  }
  // dome circle (0,-17) r 9.1, except corridor mouth |x|<2.4
  { const dx = pos.x, dz = pos.z + 17; const d = Math.hypot(dx, dz); if (d < 9.1 && !(Math.abs(pos.x) < 2.2 && pos.z > -9.4)) { const k = 9.1 / (d || 1); pos.x = dx * k; pos.z = dz * k - 17; } }
  // circular obstacles [x, z, r]
  const obs = [[20, 10, 3.1], [-24, 12, 7.9], [12.5, -4, 1.9], [11.6, 2.6, 0.9], [5.6, -3.2, 1.0], [-5.4, -1.4, 1.0], [-7.6, -2.6, 1.3]];
  for (const [ox, oz, or] of obs) {
    const dx = pos.x - ox, dz = pos.z - oz, d = Math.hypot(dx, dz);
    if (d < or) { const k = or / (d || 1); pos.x = ox + dx * k; pos.z = oz + dz * k; }
  }
  // solar poles
  for (const [ox, oz] of [[-8.5, 7.5], [-3.1, 7.7], [-13.9, 7.9]]) {
    const dx = pos.x - ox, dz = pos.z - oz, d = Math.hypot(dx, dz);
    if (d < 0.7) { pos.x = ox + dx / (d || 1) * 0.7; pos.z = oz + dz / (d || 1) * 0.7; }
  }
  // parked rover
  if (!state.driving) {
    const dx = pos.x - roverPos.x, dz = pos.z - roverPos.z, d = Math.hypot(dx, dz);
    if (d < 2.3) { const k = 2.3 / (d || 1); pos.x = roverPos.x + dx * k; pos.z = roverPos.z + dz * k; }
  }
}

function resolveRoverCollisions(r) {
  const rr = Math.hypot(r.x, r.z);
  if (rr > BOUND_R + 2) { r.x *= (BOUND_R + 2) / rr; r.z *= (BOUND_R + 2) / rr; r.speed *= 0.5; }
  const obs = [[0, -17, 11.0], [20, 10, 5.2], [-24, 12, 8.4], [12.5, -4, 2.6], [11.6, 2.6, 1.6]];
  for (const [ox, oz, or] of obs) {
    const dx = r.x - ox, dz = r.z - oz, d = Math.hypot(dx, dz);
    if (d < or) { const k = or / (d || 1); r.x = ox + dx * k; r.z = oz + dz * k; r.speed *= 0.4; }
  }
  // corridor box for rover (cannot drive inside)
  if (Math.abs(r.x) < 3.6 && r.z > -9.5 && r.z < 9.2) {
    r.x = Math.sign(r.x || 1) * 3.6; r.speed *= 0.3;
  }
}

// ============================================================
// HUD / world per-frame
// ============================================================
function solText() {
  let m = state.solMin % SOL_LEN;
  const hh = Math.floor(m / 60), mm = Math.floor(m % 60);
  return `SOL ${String(state.solDay).padStart(2, '0')} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function locationText() {
  const p = state.player.pos;
  if (state.driving) return 'ROVER 07 · DRIVING';
  if (state.player.inside) return 'ARES-1 HAB CORRIDOR';
  const r = Math.hypot(p.x, p.z);
  if (Math.hypot(p.x - 20, p.z - 10) < 15) return 'LANDER LZ-01';
  if (Math.hypot(p.x + 24, p.z - 12) < 17) return 'AETHELRED PAD';
  if (r < 32) return 'ARES-1 PLAZA';
  if (r < 70) return 'ARES-1 OUTSKIRTS';
  return 'MARTIAN WILDS';
}

function updateHud(dt) {
  uiAcc += dt;
  if (uiAcc < 0.08) return;
  uiAcc = 0;
  const st = terrain.getStorm();
  const yaw = state.driving ? state.rover.heading : state.player.yaw;
  const heading = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
  const solar = 4.8 * (1 - 0.88 * st);
  ui.updateHUD({
    solText: solText(),
    solarText: solar.toFixed(1) + ' kW',
    location: locationText(),
    chapterText: state.chapterDone ? 'CH.1 ✓ COMPLETE' : 'CH.1 ALONE',
    heading,
    crewId: state.crewIndex + 1,
    vitals: state.vitals,
    squadO2: state.squadO2
  });
  // teammates vitals drift slightly for life
  for (const c of CREW) {
    if (c.id === state.crewIndex + 1) continue;
    state.squadO2[c.id] = clamp(88 + 8 * Math.sin(state.time * 0.21 + c.id * 1.7) + 2 * Math.cos(state.time * 0.5 + c.id), 70, 100);
  }
}

// ============================================================
// Main loop
// ============================================================
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - clockLast) / 1000));
  clockLast = now;
  state.time += dt;

  // menu orbit camera
  if (state.mode === 'menu') {
    menuAngle += dt * 0.045;
    const R = 36, h = 8.4 + Math.sin(state.time * 0.11) * 1.2;
    const mcx = -5.5, mcz = 1.5;
    camPos.set(mcx + Math.sin(menuAngle) * R, h, mcz + Math.cos(menuAngle) * R);
    camTarget.set(mcx, 4.8, mcz);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    playerModel.update(dt, { speed: 0, grounded: true });
    playerRig.position.copy(state.player.pos); playerRig.rotation.y = state.player.yaw + Math.PI;
  }

  const active = state.mode === 'play' && !state.paused && !ui.isPanelOpen();

  if (active) {
    updatePlay(dt);
    state.stormVal = terrain.getStorm();
    state.solMin += dt * 0.9;
    if (state.solMin >= SOL_LEN) { state.solMin -= SOL_LEN; state.solDay++; }
    // storm-driven exposure & fog
    const st = state.stormVal;
    scene.fog.density = 0.0026 + st * 0.019;
    scene.fog.color.setRGB(lerp(0.79, 0.49, st), lerp(0.58, 0.25, st), lerp(0.40, 0.13, st));
    renderer.toneMappingExposure = 1.02 - st * 0.14;
    // audio
    const p = state.player.pos;
    const habProx = clamp(1 - Math.hypot(p.x, p.z - 0) / 34, 0, 1);
    audio.update(dt, { storm: st, inside: state.player.inside && !state.driving, habProx, driving: state.driving, roverSpeed: state.rover.speed });
    updateHud(dt);
  } else if (state.mode === 'menu') {
    // gentle menu atmosphere
    scene.fog.density = 0.0026;
    renderer.toneMappingExposure = 1.02;
    if (audio && audio.ready) audio.update(dt, { storm: 0, inside: false, habProx: 0.35, driving: false, roverSpeed: 0 });
  }

  // ---- world animation (always) ----
  terrain.update(dt, camera);
  // sun follows player for crisp shadows
  const fx = state.mode === 'play' ? state.player.pos.x : 0, fz = state.mode === 'play' ? state.player.pos.z : 0;
  terrain.sun.target.position.set(fx, 0, fz);
  terrain.sun.position.copy(terrain.sunDir).multiplyScalar(120).add(terrain.sun.target.position);
  terrain.sun.target.updateMatrixWorld();

  // blinks
  const bl = (Math.sin(state.time * 3.2) > 0.2) ? 1 : 0.15;
  baseObj.beacon.scale.setScalar(0.7 + 0.5 * bl); baseObj.beaconGlow.material.opacity = 0.35 + 0.55 * bl;
  rocketObj.tipGlow.material.opacity = (Math.sin(state.time * 2.4) > 0.3 ? 0.85 : 0.2);
  rocketObj.gGlow.material.opacity = (Math.sin(state.time * 2.4 + 1.6) > 0.3 ? 0.85 : 0.2);
  commsObj.bGlow.material.opacity = (Math.sin(state.time * 2.9 + 0.7) > 0.2 ? 0.8 : 0.2);
  beaconObj.halo.material.opacity = beaconObj.active ? 0.65 + 0.3 * Math.sin(state.time * 4) : 0.5 + 0.3 * Math.sin(state.time * 1.5);
  // v2 — rocket LOX vapor plumes breathe, lander porch light flickers, dust puffs simulate
  if (rocketObj.vapor) {
    for (const v of rocketObj.vapor) {
      const s = v.base * (0.8 + 0.35 * Math.sin(state.time * 1.3 + v.ph));
      v.sp.scale.set(s, s, 1);
      v.sp.position.y += Math.sin(state.time * 0.9 + v.ph) * 0.002;
      v.sp.material.opacity = 0.22 + 0.14 * Math.sin(state.time * 0.8 + v.ph * 2.0);
    }
  }
  if (landerObj.porchGlow) landerObj.porchGlow.material.opacity = 0.45 + 0.18 * Math.sin(state.time * 2.2);
  if (dustPuffs) dustPuffs.update(dt);
  // floating sample rings
  samples.forEach((s, i) => { if (!s.collected) { s.ring.rotation.z += dt * 0.6; s.ring.position.y = 1.12 + Math.sin(state.time * 1.6 + i) * 0.05; s.beam.material.opacity = 0.2 + 0.1 * Math.sin(state.time * 2.2 + i); if (s.ring2) { s.ring2.rotation.z -= dt * 0.9; s.ring2.position.y = 1.12 - Math.sin(state.time * 1.6 + i) * 0.05; } } });
  // drone circling overhead
  {
    const a = state.time * 0.16;
    const R = 33, y = 15.5 + Math.sin(state.time * 0.5) * 1.1;
    droneObj.group.position.set(Math.sin(a) * R, y, Math.cos(a) * R);
    const tx = Math.cos(a) * R, tz = -Math.sin(a) * R; // tangent
    droneObj.group.rotation.y = Math.atan2(tx, tz);
    droneObj.group.rotation.z = -0.3;
    droneObj.group.rotation.x = 0.05;
    droneObj.nozzles.forEach((n, i) => { n.material.opacity = 0.7 + 0.25 * Math.sin(state.time * 22 + i * 2); });
  }
  // orbital relay drift
  orbitalObj.rotation.y += dt * 0.02;
  orbitalObj.position.y = 78 + Math.sin(state.time * 0.07) * 1.5;
  // rover idle wheel & headlight (when not driving)
  if (!state.driving) {
    roverObj.group.position.set(roverPos.x, heightAt(roverPos.x, roverPos.z), roverPos.z);
    roverObj.group.rotation.set(0, state.rover.heading, 0);
  }
  roverDust.update(dt);
  updateTeammates(dt);
  if (state.mode === 'play' && state.paused === false && ui.isPanelOpen()) {
    if (playerModel) { playerModel.update(dt, { speed: 0, grounded: true }); playerModel.consumeEvents(); }
  }
  if (state.mode === 'menu' && playerModel) playerModel.consumeEvents();

  if (photoCam) {
    camera.position.copy(photoCam.pos);
    camera.lookAt(photoCam.target);
  }

  // crew viewer render
  if (ui.isPanelOpen() && ui.panel === 'panel-crew' && crewViewer) {
    crewViewer.resize();
    crewViewer.render(dt);
  }

  renderer.render(scene, camera);
}

// ============================================================
// UI handlers
// ============================================================
const SUIT_NAMES = { eva: 'EVA ARMORED SUIT', hab: 'HAB UNDERSUIT', apollo: 'APOLLO CLASSIC SUIT' };
const handlers = {
  onNewGame: () => startNewGame(),
  onContinue: () => continueGame(),
  onSelectCrew: (idx) => {
    state.crewIndex = idx;
    applyCrewModels(idx, state.suit);
    if (crewViewer) crewViewer.setModel(CREW[idx], state.suit);
    if (state.inGame) saveProgress();
  },
  onSelectSuit: (suit) => {
    state.suit = suit;
    applyCrewModels(state.crewIndex, suit);
    if (crewViewer) crewViewer.setModel(CREW[state.crewIndex], suit);
    if (state.inGame) saveProgress();
  },
  onDeploy: (idx, suit) => {
    state.crewIndex = idx; state.suit = suit;
    applyCrewModels(idx, suit);
    ui.setSuit(suit); ui.selectCrew(idx, true);
    if (!state.inGame) {
      ui.closePanel('panel-crew', true);
      startNewGame();
    } else {
      ui.closePanel('panel-crew');
      ui.toast(`DEPLOYED AS ${CREW[idx].name} · ${CREW[idx].role} · ${SUIT_NAMES[suit] || suit}`, 'sys');
      saveProgress();
    }
  },
  onCrewPanelOpen: () => {
    if (ui.selectedCrew == null) ui.selectedCrew = state.crewIndex;
    ui.selectCrew(ui.selectedCrew, true);
    const v = ensureCrewViewer();
    if (v) { v.resize(); ui.setViewerZoom(v.zoomTarget > 0.5); v.setModel(CREW[ui.selectedCrew], ui.selectedSuit); }
  },
  onSoundToggle: () => toggleAudio(),
  onViewerZoom: () => { if (crewViewer) { crewViewer.toggleZoom(); ui.setViewerZoom(crewViewer.zoomTarget > 0.5); } },
  onStormToggle: () => { if (state.mode === 'play') toggleStorm(); else ui.toast('게임을 시작한 뒤 먼지 폭풍을 켤 수 있습니다.', 'warn'); },
  onViewToggle: () => { if (state.mode === 'play') toggleView(); },
  onPause: () => pauseGame(),
  onResume: () => resumeGame(),
  onMainMenu: () => goMainMenu(),
  onTouchJump: () => jump(),
  onTouchRun: (on) => { state.touchRun = !!on; },
  onInteract: () => { if (state.mode === 'play') interact(); },
  onBannerContinue: () => { state.paused = false; ui.showTouch(isTouch && state.mode === 'play'); applyViewVisibility(); },
  onSettingsChange: (s, key) => applySettings(s, key),
  onQualityReload: () => { },
  onResetSave: () => resetSave(),
  onFullscreen: () => toggleFullscreen(),
  onPanelChange: (id) => {
    ui.showTouch(false);
    if (id !== 'panel-pause' && state.mode === 'play') state.paused = true;
    if (id !== 'panel-crew') disposeCrewViewer();
    applyViewVisibility();
  },
  onPanelClose: (target) => {
    if (target === 'panel-crew') disposeCrewViewer();
    if (state.mode === 'play') {
      state.paused = false;
      ui.showTouch(isTouch);
    }
    applyViewVisibility();
  }
};

// ============================================================
// Debug / test hooks
// ============================================================
window.__mars = {
  state, CREW,
  get ui() { return ui; }, get scene() { return scene; }, get camera() { return camera; }, get terrain() { return terrain; },
  get audio() { return audio; }, get crewViewer() { return crewViewer; }, get renderer() { return renderer; },
  start: () => startNewGame(),
  continue: () => continueGame(),
  menu: () => goMainMenu(),
  openPanel: (id) => ui.openPanel(id),
  closePanel: () => { if (ui.isPanelOpen()) ui.closePanel(); },
  teleport: (x, z, yaw) => { const p = state.player; p.pos.set(x, heightAt(x, z), z); if (yaw != null) p.yaw = yaw; p.vel.set(0, 0, 0); },
  setView: (v) => { if (state.view !== v) toggleView(); },
  storm: (on) => toggleStorm(!!on),
  jump: () => jump(),
  interact: () => interact(),
  boardRover: () => { if (!state.driving) boardRover(); },
  exitRover: () => { if (state.driving) exitRover(); },
  collectAll: () => { samples.forEach((s, i) => { if (!s.collected) { state.player.pos.set(s.group.position.x + 1, heightAt(s.group.position.x + 1, s.group.position.z), s.group.position.z); interact(); } }); },
  updatePlay: (dt) => updatePlay(dt),
  _setStormVal: (v) => { terrain.state.storm = v; terrain.state.stormTarget = v; },
  photo: (px, py, pz, tx, ty, tz) => { photoCam = (px == null) ? null : { pos: new THREE.Vector3(px, py, pz), target: new THREE.Vector3(tx, ty, tz) }; },
  viewerZoom: (z) => { if (crewViewer) { crewViewer.setZoom(z); ui.setViewerZoom(crewViewer.zoomTarget > 0.5); } },
  toggleLandscape: () => toggleFullscreen(),
  isForceLandscape: () => isForceLandscape(),
  selectCrew: (i) => { ui.selectCrew(i); handlers.onSelectCrew(i); },
  selectSuit: (s) => { ui.setSuit(s); handlers.onSelectSuit(s); },
  get playerRig() { return playerRig; },
  _stepFrames: (n, dt) => { for (let i = 0; i < n; i++) { updatePlay(dt); updateHud(1); } },
  toast: (m) => ui.toast(m),
  get samples() { return samples; }, get beacon() { return beaconObj; }, get rover() { return roverObj; },
  get playerModel() { return playerModel; },
  get fx() { return { footprints, tireTracks, dustPuffs, landerScorch, padScorch }; },
  anim: () => playerModel ? ({
    state: playerModel.anim.stateName, phase: +playerModel.anim.phase.toFixed(3), steps: playerModel.anim.steps,
    move: +playerModel.anim.move.toFixed(3), sprint: +playerModel.anim.sprint.toFixed(3),
    crouch: +playerModel.anim.crouch.toFixed(3), air: +playerModel.anim.air.toFixed(3),
    pose: Object.fromEntries(Object.entries(playerModel.pose).map(([k, v]) => [k, +v.toFixed(3)]))
  }) : null,
  fullscreen: () => toggleFullscreen()
};

boot().catch((e) => {
  console.error('BOOT ERROR', e);
  const lt = $('load-text'); if (lt) lt.textContent = '오류: ' + (e && e.message ? e.message : e);
});
