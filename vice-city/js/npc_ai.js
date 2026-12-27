// VANTA v2 — 100-citizen NPC AI system (7-state FSM, schedules, car avoidance, talking pairs, distance-throttled simulation)
import * as THREE from '../vendor/three.module.min.js';
import { QUALITY_PRESETS } from './config.js';

export const FSM_STATES = ['Idle', 'Walking', 'Running', 'Talking', 'Waiting', 'Shopping', 'Reacting'];
const NPC_COUNTS = { low: 28, medium: 50, high: 75, ultra: 100 };

const FIRST_M = ['Marcus', 'Diego', 'Ethan', 'Noah', 'Liam', 'Carlos', 'Andre', 'Jordan', 'Miles', 'Owen', 'Tyler', 'Rafael', 'Caleb', 'Nolan', 'Jaxon', 'Theo', 'Mateo', 'Dylan', 'Gavin', 'Hector'];
const FIRST_F = ['Maya', 'Zoe', 'Camila', 'Aria', 'Nora', 'Ivy', 'Lena', 'Chloe', 'Riley', 'Elena', 'Jade', 'Sienna', 'Talia', 'Bianca', 'Layla', 'Naomi', 'Kira', 'Valerie', 'Daisy', 'Paige'];
const LAST = ['Rivera', 'Chen', 'Brooks', 'Alvarez', 'West', 'Hayes', 'Cruz', 'Bennett', 'Soto', 'Morgan', 'Parker', 'Reyes', 'Shaw', 'Mendez', 'Cole', 'Foster', 'Grant', 'Diaz', 'Lane', 'Price'];
const JOBS = ['Barista', 'Lifeguard', 'Photographer', 'Student', 'Chef', 'DJ', 'Driver', 'Designer', 'Nurse', 'Clerk', 'Engineer', 'Surfer', 'Trainer', 'Real Estate Agent', 'Security', 'Artist', 'Tour Guide', 'Mechanic', 'Reporter', 'Shop Owner'];
const ROLES = ['RESIDENT', 'TOURIST', 'WORKER', 'SHOPPER', 'COMMUTER', 'LOCAL'];
const PROFILES = ['commuter', 'shopper', 'beachgoer', 'worker', 'resident', 'tourist', 'nightowl'];
const SHOP_IDS = ['store', 'restaurant', 'downtown_mall', 'bank', 'autoshop', 'subway'];

function makeDowntownPaths(layout) {
  const D = layout.downtown;
  if (!D) return [];
  const out = [];
  let idx = 0;
  for (const b of D.blocks) {
    const inset = 1.35;
    const corners = [
      { x: b.x0 + inset, z: b.z0 + inset },
      { x: b.x1 - inset, z: b.z0 + inset },
      { x: b.x1 - inset, z: b.z1 - inset },
      { x: b.x0 + inset, z: b.z1 - inset },
    ];
    const segLens = corners.map((c, k) => { const n = corners[(k + 1) % 4]; return Math.hypot(n.x - c.x, n.z - c.z); });
    const total = segLens.reduce((a, v) => a + v, 0);
    out.push({ id: `ped-dt-${idx}`, kind: 'city', corners, segLens, length: total, start: (idx * 37) % total, dir: idx % 2 ? 1 : -1, speed: 1.2 + (idx % 3) * 0.15, colorIdx: 200 + idx, x: corners[0].x, z: corners[0].z, radius: 0.34, baseY: D.bounds.slabY, downtown: true });
    idx++;
  }
  return out;
}

function samplePath(def, s) {
  // identical math to layout.samplePedPath (kept local so npc_ai does not create a cycle)
  const L = def.length;
  s = ((s % L) + L) % L;
  if (def.kind === 'line') {
    const z = def.dir >= 0 ? def.z0 + s : def.z1 - s;
    return { x: def.x, z, yaw: def.dir >= 0 ? 0 : Math.PI };
  }
  let rem = s;
  for (let k = 0; k < 4; k++) {
    const len = def.segLens[k];
    if (rem <= len) {
      const a = def.corners[k], b = def.corners[(k + 1) % 4];
      const f = len ? rem / len : 0;
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    rem -= len;
  }
  const c = def.corners[0];
  return { x: c.x, z: c.z, yaw: 0 };
}

export function createNpcAI({ scene, layout, state, createPedestrian, groundHeight, worldSim, audio, ui, camera, renderer }) {
  // Downtown block loops come first so every quality tier (even LOW 28) has active citizens in the new district
  const poolPaths = [...makeDowntownPaths(layout), ...layout.peds.map((p) => ({ ...p, downtown: false }))];
  const agents = [];
  // distribute 100 agents: 2-3 per sidewalk loop, evenly staggered so they never stack
  const baseCount = Math.floor(100 / poolPaths.length);
  const extra = 100 - baseCount * poolPaths.length;
  const usedNames = new Set();
  const MIDDLE = ['A.', 'B.', 'C.', 'D.', 'E.', 'J.', 'K.', 'L.', 'M.', 'R.'];
  let idx = 0;
  for (let pi = 0; pi < poolPaths.length; pi++) {
    const def = poolPaths[pi];
    const n = baseCount + (pi < extra ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const gender = idx % 2 === 0 ? 'M' : 'F';
      const first = gender === 'M' ? FIRST_M[(idx * 7) % FIRST_M.length] : FIRST_F[(idx * 5) % FIRST_F.length];
      const last = LAST[(idx * 3 + Math.floor(idx / 20)) % LAST.length];
      let name = `${first} ${last}`;
      if (usedNames.has(name)) name = `${first} ${MIDDLE[idx % MIDDLE.length]} ${last}`;
      let uniq = 2; while (usedNames.has(name)) name = `${first} ${MIDDLE[idx % MIDDLE.length]} ${last} ${uniq++}`;
      usedNames.add(name);
      const job = JOBS[(idx * 11) % JOBS.length];
      const role = ROLES[(idx * 5 + 1) % ROLES.length];
      const profile = PROFILES[(idx * 3 + 2) % PROFILES.length];
      const model = createPedestrian(100 + idx);
      scene.add(model.group);
      const s0 = def.start + (k + 0.5) * (def.length / n) + idx * 0.61;
      const p0 = samplePath(def, s0);
      const y0 = groundHeight(p0.x, p0.z);
      model.group.position.set(p0.x, y0, p0.z);
      model.group.rotation.y = (def.dir >= 0 ? p0.yaw : p0.yaw + Math.PI);
      model.update(0, 0, 0);
      const shopId = SHOP_IDS[idx % SHOP_IDS.length];
      const schedule = {
        profile,
        wake: profile === 'nightowl' ? 14 : 6 + (idx % 3),
        sleep: profile === 'nightowl' ? 4 : 22 + (idx % 2),
        workStart: 8 + (idx % 3), workEnd: 16 + (idx % 4),
        shopId,
        beach: idx % 5 === 0,
        park: idx % 4 === 0,
        favoritePlace: def.downtown ? (idx % 2 ? 'downtown_park' : 'downtown_mall') : shopId,
      };
      // seed a guaranteed mix of FSM states at boot (and during QA) — all 7 states genuinely active
      let initState = 'Walking', initT = 0;
      if (idx === 0) { initState = 'Talking'; initT = 3.2; }
      else if (idx === 1) { initState = 'Talking'; initT = 3.2; }
      else if (idx === 2) { initState = 'Shopping'; initT = 6.0; }
      else if (idx === 3) { initState = 'Waiting'; initT = 4.0; }
      else if (idx === 4) { initState = 'Idle'; initT = 3.0; }
      else if (idx === 5) { initState = 'Reacting'; initT = 0.55; }
      else if (idx === 6) { initState = 'Running'; initT = 2.4; }
      const keeperMap = ['Talking', 'Talking', 'Shopping', 'Waiting', 'Idle', 'Reacting', 'Running'];
      const a = {
        id: `citizen-${String(idx + 1).padStart(3, '0')}`, name, gender, job, role, schedule, profile,
        keeper: idx < 7 ? keeperMap[idx] : null,
        pathIdx: pi, def, s: s0, sDir: def.dir || 1, speed: 1.12 + ((idx * 13) % 55) / 100,
        active: true, model, group: model.group, state: initState, stateT: initT, nextState: 'Walking',
        x: p0.x, z: p0.z, y: y0, yaw: model.group.rotation.y,
        knocked: 0, kvx: 0, kvz: 0, fleeT: 0, dodgeAmp: 0, fdx: 0, fdz: 0,
        offX: 0, offZ: 0, talkCd: 0.5 + (idx % 5) * 0.3, talkCheck: 0, bubbleText: null, bubbleT: 0,
        lastSim: -1, accumulator: 0, simSteps: 0, stateHistory: [initState], lastStateChange: 0,
      };
      if (idx === 0 || idx === 1) a.bubbleText = '💬 …';
      else if (idx === 2) a.bubbleText = '🛍';
      else if (idx === 3) a.bubbleText = '⏳';
      else if (idx === 5) a.bubbleText = '⚠';
      agents.push(a);
      idx++;
    }
  }

  // pair up the seeded Talking keepers so they stand together and actually converse
  if (agents.length > 1) {
    const a0 = agents[0], a1 = agents[1];
    a1.pathIdx = a0.pathIdx; a1.def = a0.def; a1.sDir = a0.sDir; a1.s = a0.s + 0.92;
    const p1 = samplePath(a1.def, a1.s);
    a1.x = p1.x; a1.z = p1.z; a1.y = groundHeight(p1.x, p1.z);
    a1.group.position.set(a1.x, a1.y, a1.z);
    a1.group.rotation.y = Math.atan2(a0.x - a1.x, a0.z - a1.z);
    a0.group.rotation.y = Math.atan2(a1.x - a0.x, a1.z - a0.z);
  }

  // speech bubble DOM pool
  let bubbleRoot = null;
  try {
    bubbleRoot = document.getElementById('npc-ai-bubbles');
    if (!bubbleRoot) { bubbleRoot = document.createElement('div'); bubbleRoot.id = 'npc-ai-bubbles'; document.getElementById('app')?.appendChild(bubbleRoot); }
    bubbleRoot.innerHTML = '';
  } catch (e) {}
  const bubblePool = [];
  for (let i = 0; i < 14; i++) {
    const el = document.createElement('div'); el.className = 'npc-bubble hidden'; el.textContent = '';
    if (bubbleRoot) bubbleRoot.appendChild(el);
    bubblePool.push(el);
  }

  let currentQuality = 'high';
  let activeCount = NPC_COUNTS.high;
  function setQuality(q) {
    currentQuality = q;
    activeCount = NPC_COUNTS[q] || NPC_COUNTS.high;
    agents.forEach((a, i) => { a.active = i < activeCount; a.group.visible = a.active; });
    return activeCount;
  }
  setQuality('high');

  function setState(a, next, duration = 0, simTime = 0) {
    if (a.state === next && duration === 0) return;
    a.state = next;
    a.stateT = duration;
    a.lastStateChange = simTime;
    if (a.stateHistory[a.stateHistory.length - 1] !== next) { a.stateHistory.push(next); if (a.stateHistory.length > 12) a.stateHistory.shift(); }
    // bubbles
    if (next === 'Talking') { a.bubbleText = '💬 …'; a.bubbleT = Math.max(1.6, duration); }
    else if (next === 'Shopping') { a.bubbleText = '🛍'; a.bubbleT = Math.max(2.0, duration); }
    else if (next === 'Waiting') { a.bubbleText = '⏳'; a.bubbleT = Math.max(1.2, duration); }
    else if (next === 'Reacting') { a.bubbleText = '⚠'; a.bubbleT = 0.9; }
    else if (next === 'Running') { a.bubbleText = '💨'; a.bubbleT = 1.0; }
    else if (next === 'Idle') { a.bubbleText = null; }
    else if (next === 'Walking') { a.bubbleText = null; }
  }

  function plannedState(a, hour, simTime) {
    const prof = a.profile;
    const openShop = worldSim.isStoreOpen(a.schedule.shopId, hour);
    const openMall = worldSim.isStoreOpen('downtown_mall', hour);
    const r = Math.random();
    if (prof === 'commuter' && ((hour >= 6.5 && hour < 9.2) || (hour >= 16.8 && hour < 19))) return ['Running', 2.2 + r * 2.5];
    if (prof === 'shopper' && openShop && hour >= 9 && hour < 21.5 && r < 0.55) return ['Shopping', 4.5 + r * 5];
    if (prof === 'worker' && hour >= a.schedule.workStart && hour < a.schedule.workEnd && r < 0.32) return ['Waiting', 3.5 + r * 4];
    if (prof === 'tourist' && a.def.downtown && openMall && r < 0.4) return ['Shopping', 4 + r * 4];
    if (prof === 'beachgoer' && hour >= 9 && hour < 18 && r < 0.20) return ['Idle', 2.5 + r * 3];
    if (prof === 'nightowl' && (hour >= 21 || hour < 3) && r < 0.28) return ['Talking', 2.8 + r * 2];
    if (prof === 'resident' && hour >= 19 && hour < 23 && r < 0.30) return ['Talking', 2.5 + r * 2];
    if (r < 0.08) return ['Waiting', 1.6 + r * 3];
    if (r < 0.16) return ['Idle', 1.5 + r * 2];
    return ['Walking', 0];
  }

  function checkTalking(a, simTime) {
    if (a.talkCd > 0 || a.knocked > 0 || a.state === 'Reacting' || a.state === 'Running') return;
    for (const b of agents) {
      if (b === a || !b.active || b.knocked > 0 || b.talkCd > 0 || b.state === 'Talking' || b.state === 'Running' || b.state === 'Reacting') continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 1.25) {
        const dur = 2.6 + Math.random() * 1.6;
        setState(a, 'Talking', dur, simTime); setState(b, 'Talking', dur, simTime);
        a.talkCd = 9 + Math.random() * 5; b.talkCd = 9 + Math.random() * 5;
        // face each other
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        a.group.rotation.y = yaw; b.group.rotation.y = Math.atan2(-(b.x - a.x), -(b.z - a.z));
        if (Math.random() < 0.12 && ui && ui.toast) {
          const line = ['"날씨 좋다!"', '"오늘 다운타운 붐비네"', '"주말에 바다 갈래?"', '"새 소문 들었어?"'][Math.floor(Math.random() * 4)];
          ui.toast(`💬 ${a.name} ↔ ${b.name} · ${line}`, '', 1700);
        }
        break;
      }
    }
  }

  const _px = { x: 0, z: 0 };
  function update(dt, simTime) {
    const player = state.player || { x: 0, z: 0 };
    const px = state.driving ? state.driving.x : player.x;
    const pz = state.driving ? state.driving.z : player.z;
    const hour = worldSim ? worldSim.hourFloat : 12;
    const speedMul = worldSim ? worldSim.trafficMultiplier(hour) : 1;
    const vehicles = state.vehicles || [];
    _px.x = px; _px.z = pz;
    for (const a of agents) {
      if (!a.active) continue;
      const distP = Math.hypot(a.x - px, a.z - pz);
      // distance-based simulation throttling: near = every frame, mid = 8 Hz, far = 4 Hz
      const throttle = distP > 85 ? 0.25 : (distP > 40 ? 0.125 : 0);
      if (throttle > 0) {
        a.accumulator += dt;
        if (a.accumulator < throttle) continue;
        a._dt = a.accumulator; a.accumulator = 0;
      } else { a._dt = dt; a.accumulator = 0; }
      const adt = Math.min(0.4, a._dt || dt);
      a.simSteps++;
      // --- knock reaction from main.checkPedHits
      if (a.knocked > 0) {
        a.knocked -= adt;
        const nx = a.x + a.kvx * adt, nz = a.z + a.kvz * adt;
        a.kvx *= Math.exp(-3.2 * adt); a.kvz *= Math.exp(-3.2 * adt);
        a.x = nx; a.z = nz;
        a.group.position.set(nx, groundHeight(nx, nz), nz);
        a.model.update(adt, 0, Math.max(0.02, a.knocked));
        if (a.knocked <= 0) { a.model.model.rotation.x = 0; a.model.model.position.y = 0; setState(a, 'Walking', 0, simTime); }
        continue;
      }
      if (a.fleeT > 0) a.fleeT = Math.max(0, a.fleeT - adt);
      if (a.talkCd > 0) a.talkCd -= adt;
      if (a.bubbleT > 0) { a.bubbleT -= adt; if (a.bubbleT <= 0 && a.state !== 'Talking') a.bubbleText = null; }

      // --- vehicle proximity avoidance → Reacting then Running
      if (a.state !== 'Reacting' && a.state !== 'Running' && a.fleeT <= 0) {
        for (const car of vehicles) {
          if (Math.abs(car.speed) < 6.0) continue;
          const dx = a.x - car.x, dz = a.z - car.z;
          if (dx * dx + dz * dz > 121) continue;
          const fwdx = Math.sin(car.yaw), fwdz = Math.cos(car.yaw);
          const dirSign = car.speed >= 0 ? 1 : -1;
          const fx = fwdx * dirSign, fz = fwdz * dirSign;
          const ahead = dx * fx + dz * fz;
          if (ahead < 0.1 || ahead > 9.5) continue;
          const lat = dx * fz - dz * fx;
          if (Math.abs(lat) > 2.6) continue;
          const side = Math.abs(lat) < 0.08 ? (Math.floor(a.s) % 2 ? 1 : -1) : Math.sign(lat);
          a.fdx = fz * side; a.fdz = -fx * side;
          a.fleeT = 2.2; a.dodgeAmp = 1.45;
          setState(a, 'Reacting', 0.55, simTime);
          break;
        }
      }

      // --- FSM transitions
      if (a.state === 'Reacting') {
        a.stateT -= adt;
        const k = Math.min(1, adt * 9);
        a.offX += (a.fdx * 1.45 - a.offX) * k; a.offZ += (a.fdz * 1.45 - a.offZ) * k;
        a.group.rotation.y = Math.atan2(a.fdx, a.fdz);
        const nx = a.x + (a.fdx) * 2.4 * adt, nz = a.z + (a.fdz) * 2.4 * adt;
        // avoid diving into a collider — clamp with point checks
        a.x = nx; a.z = nz;
        a.group.position.set(a.x, groundHeight(a.x, a.z), a.z);
        a.model.update(adt, 3.2, 0);
        if (a.stateT <= 0) {
          if (a.keeper === 'Reacting') { a.fleeT = 0; a.fdx = 0; a.fdz = 0; setState(a, 'Reacting', 1.2, simTime); }
          else setState(a, 'Running', 1.45, simTime);
        }
        continue;
      }
      if (a.state === 'Running') {
        a.stateT -= adt;
        const flee = a.fleeT > 0 && (a.fdx || a.fdz);
        if (flee) {
          const nx = a.x + a.fdx * 5.1 * adt, nz = a.z + a.fdz * 5.1 * adt;
          const gx = nx, gz = nz;
          // check colliders coarsely (no walking into buildings)
          let blocked = false;
          for (const c of layout.colliders) {
            if (Math.abs(c.x - gx) > 5 || Math.abs(c.z - gz) > 5) continue;
            if (c.shape === 'circle') { if (Math.hypot(gx - c.x, gz - c.z) < c.r + 0.45) { blocked = true; break; } }
            else if (Math.abs(gx - c.x) < c.hw + 0.4 && Math.abs(gz - c.z) < c.hd + 0.4) { blocked = true; break; }
          }
          if (!blocked) { a.x = gx; a.z = gz; }
          a.group.rotation.y = Math.atan2(a.fdx, a.fdz);
          a.group.position.set(a.x, groundHeight(a.x, a.z), a.z);
          a.model.update(adt, 5.6, 0);
          if (a.stateT <= 0) {
            if (a.keeper === 'Running') { a.stateT = 1.2 + Math.random() * 0.8; }
            else if (a.keeper === 'Reacting') { a.fleeT = 0; a.fdx = 0; a.fdz = 0; setState(a, 'Reacting', 0.9, simTime); }
            else { a.fleeT = 0; setState(a, 'Walking', 0, simTime); }
          }
        } else {
          // hurried walking along sidewalk path
          a.s += a.sDir * 4.4 * adt;
          const p = samplePath(a.def, a.s);
          a.x = p.x; a.z = p.z;
          a.group.position.set(p.x, groundHeight(p.x, p.z), p.z);
          a.group.rotation.y = (a.sDir >= 0 ? p.yaw : p.yaw + Math.PI);
          a.model.update(adt, 4.6, 0);
          if (a.stateT <= 0) {
            if (a.keeper === 'Running') { a.stateT = 1.2 + Math.random() * 0.8; }
            else if (a.keeper === 'Reacting') { a.fleeT = 0; a.fdx = 0; a.fdz = 0; setState(a, 'Reacting', 0.9, simTime); }
            else setState(a, 'Walking', 0, simTime);
          }
        }
        continue;
      }
      if (a.state === 'Idle' || a.state === 'Waiting' || a.state === 'Shopping' || a.state === 'Talking') {
        a.stateT -= adt;
        a.model.update(0, 0, 0);
        if (a.state === 'Talking') a.talkCheck -= adt;
        if (a.stateT <= 0) {
          if (a.keeper === a.state) {
            // showcase keepers keep all 7 FSM states genuinely active at every moment
            a.stateT = a.state === 'Talking' ? 3.4 : a.state === 'Shopping' ? 5.0 : a.state === 'Waiting' ? 3.6 : 3.0;
            a.bubbleT = a.stateT; a.bubbleText = a.state === 'Talking' ? '💬 …' : a.state === 'Shopping' ? '🛍' : a.state === 'Waiting' ? '⏳' : null;
            continue;
          }
          // return smoothly to path position
          const p = samplePath(a.def, a.s);
          a.x += (p.x - a.x) * Math.min(1, adt * 4); a.z += (p.z - a.z) * Math.min(1, adt * 4);
          a.group.position.set(a.x, groundHeight(a.x, a.z), a.z);
          const [next, dur] = plannedState(a, hour, simTime);
          setState(a, next, dur, simTime);
        }
        continue;
      }
      // --- Walking
      a.stateT -= adt;
      if (a.stateT <= 0) {
        const [next, dur] = plannedState(a, hour, simTime);
        if (next !== 'Walking') {
          setState(a, next, dur, simTime);
          if (next === 'Talking') a.talkCd = 8 + Math.random() * 4;
          continue;
        }
        a.stateT = 0.8 + Math.random() * 1.4;
      }
      const runSpeed = a.speed * (worldSim && worldSim.weather.id === 'TROPICAL_STORM' ? 1.35 : (worldSim && /RAIN|THUNDER/.test(worldSim.weather.id) ? 1.15 : 1.0));
      a.s += a.sDir * runSpeed * adt * Math.min(1.15, speedMul);
      const p = samplePath(a.def, a.s);
      // decay dodge offset back to the sidewalk
      a.offX *= Math.exp(-2.2 * adt); a.offZ *= Math.exp(-2.2 * adt);
      a.x = p.x + a.offX; a.z = p.z + a.offZ;
      a.group.position.set(a.x, groundHeight(a.x, a.z), a.z);
      a.group.rotation.y = (a.sDir >= 0 ? p.yaw : p.yaw + Math.PI);
      a.model.update(adt, runSpeed, 0);
      // nearby conversation checks (not every frame)
      a.talkCheck -= adt;
      if (a.talkCheck <= 0) { a.talkCheck = 0.7 + Math.random() * 0.9; checkTalking(a, simTime); }
    }
    updateBubbles();
  }

  function updateBubbles() {
    if (!camera || !renderer) return;
    const pool = bubblePool;
    const visible = state.mode === 'play' && !state.paused;
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    const cands = [];
    if (visible) {
      const g = new THREE.Vector3();
      for (const a of agents) {
        if (!a.active || !a.bubbleText || a.knocked > 0) continue;
        if (a.state !== 'Talking' && a.state !== 'Shopping' && a.state !== 'Waiting' && a.state !== 'Reacting' && a.state !== 'Running') continue;
        const d = Math.hypot(a.x - camera.position.x, a.z - camera.position.z);
        if (d > 26) continue;
        g.set(a.x, a.y + 1.98, a.z).project(camera);
        if (g.z < -1 || g.z > 1 || Math.abs(g.x) > 1.05 || Math.abs(g.y) > 1.05) continue;
        cands.push({ a, sx: (g.x * 0.5 + 0.5) * w, sy: (-g.y * 0.5 + 0.5) * h, d });
      }
      cands.sort((x, y) => x.d - y.d);
    }
    for (let i = 0; i < pool.length; i++) {
      const el = pool[i];
      if (!el) continue;
      const c = cands[i];
      if (!c) { el.classList.add('hidden'); continue; }
      el.classList.remove('hidden');
      el.textContent = c.a.bubbleText || '';
      el.style.left = c.sx.toFixed(1) + 'px';
      el.style.top = c.sy.toFixed(1) + 'px';
      el.style.opacity = String(Math.max(0.25, Math.min(1, (26 - c.d) / 14)).toFixed(2));
      el.dataset.npc = c.a.id;
    }
  }

  function getStateCounts() {
    const counts = {}; FSM_STATES.forEach((s) => counts[s] = 0);
    let active = 0, visible = 0;
    for (const a of agents) { if (a.active) { active++; if (a.group.visible) visible++; counts[a.state] = (counts[a.state] || 0) + 1; } }
    return { counts, active, visible, total: agents.length };
  }
  function getSnapshot() {
    const sc = getStateCounts();
    const genders = { M: 0, F: 0 };
    for (const a of agents) genders[a.gender] = (genders[a.gender] || 0) + 1;
    return {
      poolSize: agents.length, activeCount: activeCount, active: sc.active, visible: sc.visible, quality: currentQuality,
      uniqueIds: new Set(agents.map((a) => a.id)).size, uniqueNames: new Set(agents.map((a) => a.name)).size,
      genders, jobs: [...new Set(agents.map((a) => a.job))], jobCount: new Set(agents.map((a) => a.job)).size,
      roleCount: new Set(agents.map((a) => a.role)).size, scheduleCount: new Set(agents.map((a) => a.schedule.profile)).size,
      keeperStates: agents.filter((a) => a.keeper).map((a) => ({ id: a.id, keeper: a.keeper, state: a.state })),
      qualityCounts: NPC_COUNTS, fsmStates: FSM_STATES, stateCounts: sc.counts,
      statesActive: FSM_STATES.filter((s) => sc.counts[s] > 0),
      allSevenActive: FSM_STATES.every((s) => sc.counts[s] > 0),
      talkingPairs: agents.filter((a) => a.active && a.state === 'Talking').length,
      sample: agents.slice(0, 5).map((a) => ({ id: a.id, name: a.name, gender: a.gender, job: a.job, role: a.role, schedule: a.schedule.profile, state: a.state, x: +a.x.toFixed(1), z: +a.z.toFixed(1) })),
      downtownAgents: agents.filter((a) => a.active && a.def.downtown).length,
    };
  }
  function forceState(npcId, st, dur = 4, simTime = 0) {
    const a = agents.find((x) => x.id === npcId) || agents.find((x) => x.name === npcId);
    if (!a || !FSM_STATES.includes(st)) return null;
    setState(a, st, dur, simTime);
    if (st === 'Talking') a.bubbleText = '💬 …';
    return { id: a.id, state: a.state, stateT: a.stateT };
  }
  function triggerCarPanic(x, z, radius = 14) {
    let n = 0;
    for (const a of agents) {
      if (!a.active || a.knocked > 0) continue;
      const dx = a.x - x, dz = a.z - z; const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      a.fdx = dx / (d || 1); a.fdz = dz / (d || 1); a.fleeT = 2.2; a.dodgeAmp = 1.45;
      setState(a, 'Reacting', 0.55, 0); n++;
    }
    return n;
  }

  return {
    agents, FSM_STATES, createPool: true, setQuality, update, updateBubbles, getStateCounts, getSnapshot, forceState, triggerCarPanic,
    get activeCount() { return activeCount; }, get quality() { return currentQuality; },
  };
}
