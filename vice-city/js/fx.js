// SUNSET VICE — visual effects: tyre skid marks, drift smoke, crash sparks
import * as THREE from '../vendor/three.module.min.js';
import { makeSmokeTexture } from './textures.js';

const SKID_MAX = 340;
const SMOKE_MAX = 220;
const SPARK_MAX = 140;

export function createFX(scene, assets) {
  // ---- skid marks (instanced quads)
  const skidGeo = new THREE.PlaneGeometry(1, 1); skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x08080b, transparent: true, opacity: 0.52, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, SKID_MAX);
  skidMesh.frustumCulled = false; skidMesh.renderOrder = 1;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < SKID_MAX; i++) skidMesh.setMatrixAt(i, zero);
  skidMesh.instanceMatrix.needsUpdate = true;
  scene.add(skidMesh);
  const skidLife = new Float32Array(SKID_MAX);
  let skidPtr = 0;
  const skidMatrix = new THREE.Matrix4(), skidQ = new THREE.Quaternion(), skidP = new THREE.Vector3(), skidS = new THREE.Vector3(), skidE = new THREE.Euler();

  function dropSkid(x, y, z, yaw, width = 0.22, len = 0.55, life = 7.5) {
    const i = skidPtr; skidPtr = (skidPtr + 1) % SKID_MAX;
    skidP.set(x, y + 0.028, z); skidE.set(0, yaw, 0); skidQ.setFromEuler(skidE); skidS.set(width, 1, len);
    skidMatrix.compose(skidP, skidQ, skidS);
    skidMesh.setMatrixAt(i, skidMatrix);
    skidMesh.instanceMatrix.needsUpdate = true;
    skidLife[i] = life;
  }

  // ---- smoke particles
  const smokeTex = makeSmokeTexture();
  const smokePos = new Float32Array(SMOKE_MAX * 3).fill(-999);
  const smokeCol = new Float32Array(SMOKE_MAX * 3).fill(1);
  const smokeVel = new Float32Array(SMOKE_MAX * 3);
  const smokeLife = new Float32Array(SMOKE_MAX);
  const smokeMaxLife = new Float32Array(SMOKE_MAX);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeCol, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: smokeTex, size: 2.5, sizeAttenuation: true, transparent: true, opacity: 0.52, depthWrite: false,
    vertexColors: true, blending: THREE.NormalBlending, color: 0xffffff,
  });
  const smokePts = new THREE.Points(smokeGeo, smokeMat);
  smokePts.frustumCulled = false; smokePts.renderOrder = 3;
  scene.add(smokePts);
  let smokePtr = 0;

  function spawnSmoke(x, y, z, vx = 0, vy = 0.8, vz = 0, life = 1.1, bright = 0.82) {
    const i = smokePtr; smokePtr = (smokePtr + 1) % SMOKE_MAX;
    smokePos[i * 3] = x; smokePos[i * 3 + 1] = y; smokePos[i * 3 + 2] = z;
    smokeVel[i * 3] = vx; smokeVel[i * 3 + 1] = vy; smokeVel[i * 3 + 2] = vz;
    smokeLife[i] = life; smokeMaxLife[i] = life;
    const c = bright * (0.82 + Math.random() * 0.2) * 1.4;
    smokeCol[i * 3] = c * 0.94; smokeCol[i * 3 + 1] = c * 0.9; smokeCol[i * 3 + 2] = c * 1.0;
  }

  // ---- sparks
  const sparkPos = new Float32Array(SPARK_MAX * 3).fill(-999);
  const sparkCol = new Float32Array(SPARK_MAX * 3).fill(1);
  const sparkVel = new Float32Array(SPARK_MAX * 3);
  const sparkLife = new Float32Array(SPARK_MAX);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: assets.glowTex, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false,
    vertexColors: true, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const sparkPts = new THREE.Points(sparkGeo, sparkMat);
  sparkPts.frustumCulled = false; sparkPts.renderOrder = 4;
  scene.add(sparkPts);
  let sparkPtr = 0;

  function spawnSparks(x, y, z, count = 14, power = 1) {
    for (let k = 0; k < count; k++) {
      const i = sparkPtr; sparkPtr = (sparkPtr + 1) % SPARK_MAX;
      sparkPos[i * 3] = x + (Math.random() - 0.5) * 0.5;
      sparkPos[i * 3 + 1] = y + 0.15 + Math.random() * 0.25;
      sparkPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      const a = Math.random() * Math.PI * 2, sp = (2.2 + Math.random() * 5.5) * power;
      sparkVel[i * 3] = Math.cos(a) * sp;
      sparkVel[i * 3 + 1] = 1.8 + Math.random() * 4.2 * power;
      sparkVel[i * 3 + 2] = Math.sin(a) * sp;
      sparkLife[i] = 0.32 + Math.random() * 0.38;
      const hot = 0.9 + Math.random() * 0.35;
      sparkCol[i * 3] = 1.0 * hot; sparkCol[i * 3 + 1] = (0.55 + Math.random() * 0.35) * hot; sparkCol[i * 3 + 2] = (0.16 + Math.random() * 0.2) * hot;
    }
  }

  // ---- drift emitter for a vehicle
  let skidAccum = 0;
  function emitTireFX(car, dt, intensity = 1) {
    const def = car.def;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
    const rearZ = -def.wheelbase / 2 - 0.12;
    const wheelOff = def.track / 2 + 0.02;
    skidAccum += dt;
    const drop = skidAccum > 0.028;
    if (drop) skidAccum = 0;
    for (const sx of [1, -1]) {
      const lx = sx * wheelOff, lz = rearZ;
      const wx = car.x + rx * lx + fx * lz;
      const wz = car.z + rz * lx + fz * lz;
      if (drop) dropSkid(wx, car.y, wz, car.yaw, 0.23, 0.52 + Math.abs(car.speed) * 0.006);
      if (Math.random() < Math.min(1, dt * 28 * intensity)) {
        spawnSmoke(wx + (Math.random() - 0.5) * 0.25, car.y + 0.18, wz + (Math.random() - 0.5) * 0.25,
          -fx * car.speed * 0.12 + (Math.random() - 0.5) * 1.1, 0.75 + Math.random() * 0.7, -fz * car.speed * 0.12 + (Math.random() - 0.5) * 1.1,
          0.85 + Math.random() * 0.6, 0.62 + Math.min(0.25, Math.abs(car.lateral) * 0.03));
      }
    }
  }

  function update(dt) {
    // expire skid marks
    let skidDirty = false;
    for (let i = 0; i < SKID_MAX; i++) {
      if (skidLife[i] > 0) {
        skidLife[i] -= dt;
        if (skidLife[i] <= 0) { skidMesh.setMatrixAt(i, zero); skidDirty = true; }
      }
    }
    if (skidDirty) skidMesh.instanceMatrix.needsUpdate = true;
    // smoke
    let smokeDirty = false;
    for (let i = 0; i < SMOKE_MAX; i++) {
      if (smokeLife[i] > 0) {
        smokeLife[i] -= dt;
        const j = i * 3;
        if (smokeLife[i] <= 0) { smokePos[j + 1] = -999; smokeDirty = true; continue; }
        smokeVel[j + 1] += 0.35 * dt;
        smokeVel[j] *= Math.exp(-1.2 * dt); smokeVel[j + 2] *= Math.exp(-1.2 * dt);
        smokePos[j] += smokeVel[j] * dt; smokePos[j + 1] += smokeVel[j + 1] * dt; smokePos[j + 2] += smokeVel[j + 2] * dt;
        const k = Math.max(0, smokeLife[i] / smokeMaxLife[i]);
        smokeCol[j] = 0.8 * (0.35 + 0.65 * k); smokeCol[j + 1] = 0.78 * (0.35 + 0.65 * k); smokeCol[j + 2] = 0.86 * (0.35 + 0.65 * k);
        smokeDirty = true;
      }
    }
    if (smokeDirty) { smokeGeo.attributes.position.needsUpdate = true; smokeGeo.attributes.color.needsUpdate = true; }
    // sparks
    let sparkDirty = false;
    for (let i = 0; i < SPARK_MAX; i++) {
      if (sparkLife[i] > 0) {
        sparkLife[i] -= dt;
        const j = i * 3;
        if (sparkLife[i] <= 0) { sparkPos[j + 1] = -999; sparkDirty = true; continue; }
        sparkVel[j + 1] -= 12.5 * dt;
        sparkPos[j] += sparkVel[j] * dt; sparkPos[j + 1] += sparkVel[j + 1] * dt; sparkPos[j + 2] += sparkVel[j + 2] * dt;
        if (sparkPos[j + 1] < 0.04) { sparkPos[j + 1] = 0.04; sparkVel[j + 1] *= -0.4; sparkVel[j] *= 0.6; sparkVel[j + 2] *= 0.6; }
        sparkDirty = true;
      }
    }
    if (sparkDirty) { sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.color.needsUpdate = true; }
  }

  function setQuality(q) {
    smokeMat.size = q.id === 'low' ? 2.0 : q.id === 'ultra' ? 2.9 : 2.5;
    skidMat.opacity = q.id === 'low' ? 0.42 : 0.52;
  }

  return { skidMesh, smokePts, sparkPts, dropSkid, spawnSmoke, spawnSparks, emitTireFX, update, setQuality };
}
