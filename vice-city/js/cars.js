// SUNSET VICE — vehicle state, arcade physics, collision resolution, police pursuit AI
import * as THREE from '../vendor/three.module.min.js';
import { VEHICLE_DEFS, WORLD } from './config.js';
import { groundHeight, pointToCollider } from './layout.js';
import { buildVehicleModel, initVehicleAssets } from './car_models.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// ---------------------------------------------------------------- factory
export function makeCar(opts) {
  const { id, type, x, z } = opts;
  const yaw = opts.yaw || 0;
  const def = VEHICLE_DEFS[type];
  initVehicleAssets(opts.assets);
  const model = buildVehicleModel(type, { color: opts.color, assets: opts.assets });
  const car = {
    id, type, def, model,
    owned: !!opts.owned, isAI: !!opts.isAI, isPolice: !!opts.isPolice, isTarget: !!opts.isTarget,
    tag: opts.tag || '',
    x, z, y: groundHeight(x, z), yaw,
    vx: 0, vz: 0, speed: 0, lateral: 0,
    steer: 0, wheelSpin: 0,
    nitro: 1, boosting: false, drifting: false, braking: false,
    throttleIn: 0, steerIn: 0,
    aiMaxSpeed: 0, siren: false, active: true,
    mode: opts.isAI ? 'traffic' : 'parked', // 'traffic' | 'parked' | 'player' | 'police' | 'target'
    impactCooldown: 0, stuckT: 0, reverseT: 0, reverseSteer: 1,
  };
  model.group.position.set(car.x, car.y, car.z);
  model.group.rotation.y = car.yaw;
  return car;
}

export function syncCarMesh(car, dt, time) {
  const m = car.model;
  m.group.position.set(car.x, car.y, car.z);
  m.group.rotation.y = car.yaw;
  // motorcycles bank/lean into turns
  m.group.rotation.z = car.def.bike ? -car.steer * Math.min(1, Math.abs(car.speed) / 16) * 0.44 * (car.speed >= 0 ? 1 : -1) : 0;
  car.wheelSpin += (car.speed / m.wheelRadius) * dt;
  for (const w of m.wheels) {
    if (w.front) w.pivot.rotation.y = car.steer * (car.def.bike ? 0.30 : 0.48);
    w.mesh.rotation.x = car.wheelSpin;
  }
  m.updateVisual(time, { brake: car.braking, boosting: car.boosting, siren: car.siren });
}

// ---------------------------------------------------------------- geometry helpers
export function carCircles(car) {
  const L = car.def.length, W = car.def.width;
  const r = W * 0.49;
  const off = Math.max(0.2, L / 2 - r);
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  return [
    { x: car.x - fx * off, z: car.z - fz * off, r },
    { x: car.x, z: car.z, r },
    { x: car.x + fx * off, z: car.z + fz * off, r },
  ];
}

// Push a car's 3 collision circles out of all static colliders. Returns strongest impact or null.
export function resolveCarStatic(car, colliders) {
  const circles = carCircles(car);
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  let best = null;
  for (let ci = 0; ci < circles.length; ci++) {
    const off = ci === 1 ? 0 : (ci === 0 ? -1 : 1);
    let cx = circles[ci].x, cz = circles[ci].z;
    const r = circles[ci].r;
    for (let k = 0; k < colliders.length; k++) {
      const c = colliders[k];
      const dx = cx - c.x, dz = cz - c.z;
      let nx = 0, nz = 0, pen = 0;
      if (c.shape === 'circle') {
        const minD = r + c.r;
        if (Math.abs(dx) > minD || Math.abs(dz) > minD) continue;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2);
        if (d > 0.0001) { nx = dx / d; nz = dz / d; } else { nx = 1; nz = 0; }
        pen = minD - d;
      } else {
        if (Math.abs(dx) > c.hw + r || Math.abs(dz) > c.hd + r) continue;
        // static box colliders have rot = 0 (keep general support cheaply)
        let lx = dx, lz = dz;
        if (c.rot) { const co = Math.cos(c.rot), si = Math.sin(c.rot); lx = dx * co - dz * si; lz = dx * si + dz * co; }
        const qx = clamp(lx, -c.hw, c.hw), qz = clamp(lz, -c.hd, c.hd);
        const ddx = lx - qx, ddz = lz - qz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r) continue;
        if (d2 > 0.000001) {
          const d = Math.sqrt(d2);
          let lxN = ddx / d, lzN = ddz / d;
          if (c.rot) { const co = Math.cos(c.rot), si = Math.sin(c.rot); nx = lxN * co + lzN * si; nz = -lxN * si + lzN * co; }
          else { nx = lxN; nz = lzN; }
          pen = r - d;
        } else {
          // circle centre inside the box — push along the shallowest axis
          const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
          let lxN, lzN;
          if (px < pz) { lxN = Math.sign(lx) || 1; lzN = 0; pen = px + r; } else { lxN = 0; lzN = Math.sign(lz) || 1; pen = pz + r; }
          if (c.rot) { const co = Math.cos(c.rot), si = Math.sin(c.rot); nx = lxN * co + lzN * si; nz = -lxN * si + lzN * co; }
          else { nx = lxN; nz = lzN; }
        }
      }
      if (pen > 0) {
        car.x += nx * pen; car.z += nz * pen;
        cx = circles[ci].x + (car.x - circles[ci].x); // keep record loosely consistent
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) {
          const impact = -vn;
          car.vx -= nx * vn * 1.16;
          car.vz -= nz * vn * 1.16;
          car.vx *= 0.82; car.vz *= 0.82;
          if (!best || impact > best.impact) best = { impact, nx, nz, collider: c };
        }
      }
    }
  }
  return best;
}

export function clampCarBounds(car) {
  const BX_MIN = -268, BX_MAX = 331.0, BZ_CITY = 161.0, BZ_BEACH = 176.0, EDGE_X = -191.0;
  // v2.8 eastern districts (strip + skyscraper district): x 331..697, z -233.5..14.3
  const EAST_Z_MIN = -233.5, EAST_Z_MAX = 14.3, EAST_X_MAX = 697.0;
  let hit = null;
  if (car.x > 191.0) {
    if (car.x > BX_MAX) {
      // --- eastern districts: clamp to their slab footprint
      if (car.z > EAST_Z_MAX) {
        const impact = Math.max(0, car.vz); car.z = EAST_Z_MAX; if (car.vz > 0) car.vz *= -0.18;
        if (!hit && impact > 1.5) hit = { impact, nx: 0, nz: -1, collider: { id: 'bound-strip-south' } };
      } else if (car.z < EAST_Z_MIN) {
        const impact = Math.max(0, -car.vz); car.z = EAST_Z_MIN; if (car.vz < 0) car.vz *= -0.18;
        if (!hit && impact > 1.5) hit = { impact, nx: 0, nz: 1, collider: { id: 'bound-sky-north' } };
      }
      if (car.x > EAST_X_MAX) {
        const impact = Math.max(0, car.vx); car.x = EAST_X_MAX; if (car.vx > 0) car.vx *= -0.18;
        if (impact > 1.5) hit = { impact, nx: -1, nz: 0, collider: { id: 'bound-east-districts' } };
      }
      return hit;
    }
    // --- DOWNTOWN DISTRICT extension bounds (x 191..331, z ±141); east gateway only within the strip corridor
    if (car.x > BX_MAX - 3.0 && (car.z > EAST_Z_MAX || car.z < EAST_Z_MIN)) {
      const impact = Math.max(0, car.vx); car.x = BX_MAX - 3.0; if (car.vx > 0) car.vx *= -0.18;
      if (impact > 1.5) hit = { impact, nx: -1, nz: 0, collider: { id: 'bound-downtown-east' } };
    }
    if (car.z > 141.0) {
      const impact = Math.max(0, car.vz); car.z = 141.0; if (car.vz > 0) car.vz *= -0.18;
      if (!hit && impact > 1.5) hit = { impact, nx: 0, nz: -1, collider: { id: 'bound-downtown-south' } };
    } else if (car.z < -141.0) {
      const impact = Math.max(0, -car.vz); car.z = -141.0; if (car.vz < 0) car.vz *= -0.18;
      if (!hit && impact > 1.5) hit = { impact, nx: 0, nz: 1, collider: { id: 'bound-downtown-north' } };
    }
    return hit;
  }
  if (car.x > BX_MAX) {
    const impact = Math.max(0, car.vx);
    car.x = BX_MAX; if (car.vx > 0) car.vx *= -0.18;
    if (impact > 1.5) hit = { impact, nx: -1, nz: 0, collider: { id: 'bound-east' } };
  }
  if (car.x < BX_MIN) {
    const impact = Math.max(0, -car.vx);
    car.x = BX_MIN; if (car.vx < 0) car.vx *= -0.18;
    if (impact > 1.5) hit = { impact, nx: 1, nz: 0, collider: { id: 'bound-ocean' } };
  }
  // east wall for beach-zone z values: city blocks only exist for |z| <= 161
  if (Math.abs(car.z) > BZ_CITY && car.x > EDGE_X) {
    const impact = Math.max(0, car.vx);
    car.x = EDGE_X; if (car.vx > 0) car.vx *= -0.18;
    if (impact > 1.5 && (!hit || impact > hit.impact)) hit = { impact, nx: -1, nz: 0, collider: { id: 'bound-city-edge' } };
  }
  const zLim = car.x <= EDGE_X ? BZ_BEACH : BZ_CITY;
  if (car.z > zLim) {
    const impact = Math.max(0, car.vz);
    car.z = zLim; if (car.vz > 0) car.vz *= -0.18;
    if (impact > 1.5 && (!hit || impact > hit.impact)) hit = { impact, nx: 0, nz: -1, collider: { id: 'bound-south' } };
  } else if (car.z < -zLim) {
    const impact = Math.max(0, -car.vz);
    car.z = -zLim; if (car.vz < 0) car.vz *= -0.18;
    if (impact > 1.5 && (!hit || impact > hit.impact)) hit = { impact, nx: 0, nz: 1, collider: { id: 'bound-north' } };
  }
  return hit;
}

// ---------------------------------------------------------------- core driving physics
function stepCarSub(car, dt, input, ctx) {
  const def = car.def;
  const throttle = clamp(input.throttle || 0, -1, 1);
  const steerIn = clamp(input.steer || 0, -1, 1);
  const driftKey = !!input.drift;
  const nitroKey = !!input.nitro;
  const brakeKey = !!input.brake;

  // current forward / right
  let fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  let rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
  let vf = car.vx * fx + car.vz * fz;

  // nitro tank
  const canNitro = !!(nitroKey && car.nitro > 0.02 && throttle > 0.1 && vf > -0.5);
  if (canNitro) car.nitro = Math.max(0, car.nitro - dt * 0.27);
  else car.nitro = Math.min(1, car.nitro + dt * 0.11);
  car.boosting = canNitro;

  const baseMax = car.aiMaxSpeed ? Math.min(def.maxSpeed, car.aiMaxSpeed) : def.maxSpeed;
  const targetMax = canNitro ? Math.max(baseMax, def.nitroMax) : baseMax;

  // acceleration / braking
  let acc = 0;
  if (throttle > 0.02) {
    if (vf < -0.3) acc += def.brake * throttle;
    else {
      const ratio = clamp(vf / targetMax, 0, 1);
      acc += def.accel * throttle * (canNitro ? 1.55 : 1) * (1 - 0.88 * ratio * ratio);
    }
    acc -= vf * 0.025;
  } else if (throttle < -0.02) {
    if (vf > 0.3) acc += def.brake * throttle;
    else {
      const ratio = clamp(-vf / def.reverseMax, 0, 1);
      acc += def.accel * 0.68 * throttle * (1 - 0.8 * ratio);
    }
  } else {
    acc -= vf * 0.65; // engine braking / coast
  }
  if (brakeKey) {
    if (Math.abs(vf) > 0.2) acc -= Math.sign(vf) * def.brake * 0.9;
    else { car.vx *= Math.exp(-6 * dt); car.vz *= Math.exp(-6 * dt); }
  }
  car.braking = !!(brakeKey || (throttle < -0.05 && vf > 0.4));
  car.throttleIn = throttle;

  // steering
  const speedAbs = Math.abs(vf);
  const steerMax = THREE.MathUtils.lerp(def.steer, def.steerHigh, clamp(speedAbs / 30, 0, 1));
  const steerRate = driftKey ? 9.5 : 7.0;
  car.steer += (steerIn - car.steer) * Math.min(1, dt * steerRate);
  car.steerIn = steerIn;

  const lowSpeed = Math.min(1, speedAbs / 4.2);
  const highDamp = 1 - Math.min(0.50, speedAbs / 72);
  const dirSign = vf >= 0 ? 1 : -1;
  const driftBoost = driftKey && speedAbs > 5 ? 1.38 : 1.0;
  const yawRate = car.steer * steerMax * lowSpeed * highDamp * dirSign * driftBoost;

  // rotate the car first; momentum stays in world space -> lateral slip appears
  car.yaw += yawRate * dt;
  fx = Math.sin(car.yaw); fz = Math.cos(car.yaw);
  rx = Math.cos(car.yaw); rz = -Math.sin(car.yaw);
  let nvf = car.vx * fx + car.vz * fz;
  let nvl = car.vx * rx + car.vz * rz;

  nvf += acc * dt;
  // drift reduces lateral grip and slightly scrubs speed
  const grip = (driftKey && speedAbs > 2.5) ? def.driftGrip : def.grip;
  nvl *= Math.exp(-grip * dt);
  if (driftKey && speedAbs > 5) nvf *= Math.exp(-0.13 * dt);
  if (brakeKey) nvl *= Math.exp(-3.0 * dt);

  // top speed / reverse limit trims
  if (!canNitro && nvf > baseMax) nvf -= (nvf - baseMax) * Math.min(1, dt * 2.4);
  if (nvf < -def.reverseMax) nvf += (-def.reverseMax - nvf) * Math.min(1, dt * 2.5);
  if (Math.abs(nvf) < 0.05 && Math.abs(throttle) < 0.02 && Math.abs(brakeKey) < 0.5) nvf = 0;
  if (Math.abs(nvl) < 0.05 && Math.abs(nvf) < 0.2) nvl = 0;

  car.vx = fx * nvf + rx * nvl;
  car.vz = fz * nvf + rz * nvl;
  car.speed = nvf;
  car.lateral = nvl;
  car.drifting = !!(driftKey && speedAbs > 5 && (Math.abs(nvl) > 1.5 || Math.abs(car.steer) > 0.3));

  // integrate & collide
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  let hit = resolveCarStatic(car, ctx.colliders);
  const bhit = clampCarBounds(car);
  if (bhit && (!hit || bhit.impact > hit.impact)) hit = bhit;
  if (hit) {
    // re-project displayed speeds after the bounce
    const vf2 = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
    car.speed = vf2;
  }
  const gy = groundHeight(car.x, car.z);
  car.y += (gy - car.y) * Math.min(1, dt * 12);
  return hit;
}

export function stepCarPhysics(car, dt, input, ctx) {
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / 0.018)));
  const sdt = dt / steps;
  let best = null;
  for (let i = 0; i < steps; i++) {
    const h = stepCarSub(car, sdt, input, ctx);
    if (h && (!best || h.impact > best.impact)) best = h;
  }
  return best;
}

// ---------------------------------------------------------------- car vs car collisions
export function collideCars(a, b, opts = {}) {
  // opts.bStatic: b is an immovable obstacle (traffic car on its loop)
  const ca = carCircles(a), cb = carCircles(b);
  let best = null;
  for (const A of ca) for (const B of cb) {
    const dx = A.x - B.x, dz = A.z - B.z;
    const minD = A.r + B.r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minD * minD) continue;
    const d = Math.sqrt(Math.max(d2, 1e-6));
    const nx = d > 0.001 ? dx / d : 1, nz = d > 0.001 ? dz / d : 0;
    const pen = minD - d;
    const ma = a.def.mass, mb = b.def.mass;
    const rvn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (opts.bStatic) {
      a.x += nx * pen; a.z += nz * pen;
      if (rvn < 0) {
        a.vx -= nx * rvn * 1.18; a.vz -= nz * rvn * 1.18;
        a.vx *= 0.8; a.vz *= 0.8;
      }
    } else {
      const wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.x += nx * pen * wa; a.z += nz * pen * wa;
      b.x -= nx * pen * wb; b.z -= nz * pen * wb;
      if (rvn < 0) {
        const j = -(1.22 * rvn) / (1 / ma + 1 / mb);
        a.vx += (j / ma) * nx; a.vz += (j / ma) * nz;
        b.vx -= (j / mb) * nx; b.vz -= (j / mb) * nz;
        a.vx *= 0.92; a.vz *= 0.92; b.vx *= 0.92; b.vz *= 0.92;
      }
    }
    const impact = rvn < 0 ? -rvn : 0;
    if (!best || impact > best.impact) best = { impact, nx, nz };
  }
  if (best) {
    a.speed = a.vx * Math.sin(a.yaw) + a.vz * Math.cos(a.yaw);
    b.speed = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);
  }
  return best && best.impact > 0 ? best : null;
}

// Collide a list of movable cars against each other pair-wise
export function collideCarList(cars) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue;
    collideCars(a, b);
  }
}

// ---------------------------------------------------------------- traffic loop driving
export function updateTrafficCar(car, dt, ai) {
  if (ai.stun > 0) { ai.stun -= dt; }
  else ai.s = (ai.s + ai.speed * dt) % ai.loop.length;
  // keep loop sampling local so cars.js does not import layout helpers
  const { x, z, yaw } = sampleLoopLocal(ai.loop, ai.s);
  car.x = x; car.z = z; car.yaw = yaw;
  car.vx = Math.sin(yaw) * ai.speed; car.vz = Math.cos(yaw) * ai.speed;
  car.speed = ai.stun > 0 ? 0 : ai.speed;
  car.y = groundHeight(x, z);
  car.braking = ai.stun > 0;
  // steering visual from path curvature
  const nxt = sampleLoopLocal(ai.loop, ai.s + 2.5);
  const diff = normalizeAngle(nxt.yaw - yaw);
  car.steer = clamp(diff * 2.2, -1, 1);
}

// local copy of loop sampler (layout.js also exports sampleLoop; duplicating the tiny lookup avoids a cycle)
function sampleLoopLocal(loop, s) {
  const { pts, cum, length } = loop;
  let t = ((s % length) + length) % length;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cum[mid] <= t) lo = mid; else hi = mid - 1; }
  const k = lo, n = (k + 1) % pts.length;
  const a = pts[k], b = pts[n];
  const seg = cum[k + 1] - cum[k];
  const f = seg > 0 ? (t - cum[k]) / seg : 0;
  const dx = b.x - a.x, dz = b.z - a.z;
  return { x: a.x + dx * f, z: a.z + dz * f, yaw: Math.atan2(dx, dz) };
}

// ---------------------------------------------------------------- police pursuit AI
function pointNearCollider(x, z, radius, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.kind === 'streetlight' || c.kind === 'palm' || c.kind === 'boardwalk_lamp') {
      // small poles: only matter when very close
      if (Math.abs(x - c.x) < radius + 1 && Math.abs(z - c.z) < radius + 1 && pointToCollider(x, z, c) < radius * 0.7) return true;
      continue;
    }
    if (Math.abs(x - c.x) > 30 || Math.abs(z - c.z) > 30) continue;
    if (pointToCollider(x, z, c) < radius) return true;
  }
  return false;
}

export function stepPoliceCar(cop, dt, target, ctx) {
  const car = cop.car;
  const dx = target.x - car.x, dz = target.z - car.z;
  const dist = Math.hypot(dx, dz);
  const desiredYaw = Math.atan2(dx, dz);
  const diff = normalizeAngle(desiredYaw - car.yaw);

  if (car.speed < 1.2 && cop.reverseT <= 0) cop.stuckT += dt;
  else cop.stuckT = Math.max(0, cop.stuckT - dt * 0.6);
  if (cop.stuckT > 1.15 && cop.reverseT <= 0) {
    cop.reverseT = 0.95; cop.reverseSteer = diff >= 0 ? -1 : 1; cop.stuckT = 0;
  }

  let throttle = clamp(0.45 + Math.abs(diff) * 0.15, 0.45, 1.0);
  let steer = clamp(diff * 2.1, -1, 1);
  const brake = false;

  // don't ram parked targets slowly when very close — circle around
  if (dist < 6.5 && car.speed > 8) throttle = -0.25;

  // obstacle ahead probe
  const look = 4.5 + Math.abs(car.speed) * 0.22;
  const ax = car.x + Math.sin(car.yaw) * look, az = car.z + Math.cos(car.yaw) * look;
  if (ctx.colliders && pointNearCollider(ax, az, 1.9, ctx.colliders)) {
    // check both sides for an escape direction
    const la = car.yaw + 0.65, ra = car.yaw - 0.65;
    const leftClear = !pointNearCollider(car.x + Math.sin(la) * look, car.z + Math.cos(la) * look, 1.9, ctx.colliders);
    const rightClear = !pointNearCollider(car.x + Math.sin(ra) * look, car.z + Math.cos(ra) * look, 1.9, ctx.colliders);
    if (leftClear && !rightClear) steer = 1;
    else if (rightClear && !leftClear) steer = -1;
    else steer = diff >= 0 ? 1 : -1;
    throttle = Math.min(throttle, 0.7);
  }

  if (cop.reverseT > 0) {
    cop.reverseT -= dt;
    throttle = -1; steer = cop.reverseSteer;
  }
  const hit = stepCarPhysics(car, dt, { throttle, steer, drift: false, nitro: false, brake }, ctx);
  return hit;
}
