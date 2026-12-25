// v2 ground-contact FX: terrain-conforming scorch decal, instanced footprint / tire-track decals,
// and a soft dust-puff particle pool (footsteps, landings, wheel roost).
import * as THREE from '../vendor/three.module.min.js';
import {
  makeFootprintTexture, makeTireTrackTexture, makeGlowTexture, makeScorchTexture
} from './textures.js?v=3.1';

// ---------- Scorch mark decal (conforms to the height field) ----------
export function createScorchDecal(scene, x, z, radius, heightAt, opts = {}) {
  const seg = opts.seg || 26;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const baseY = heightAt(x, z);
  for (let i = 0; i < pos.count; i++) {
    const wx = x + pos.getX(i), wz = z + pos.getZ(i);
    pos.setY(i, heightAt(wx, wz) - baseY + 0.035);
  }
  geo.computeVertexNormals();
  const tex = makeScorchTexture(512);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: opts.opacity ?? 0.92, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, baseY, z);
  mesh.renderOrder = 1;
  mesh.name = 'scorch';
  scene.add(mesh);
  return mesh;
}

// ---------- Instanced ground decal trail (footprints / tire tracks) ----------
export function createDecalTrail(scene, opts = {}) {
  const max = opts.max || 280;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);           // lies in XZ; local -Z is "forward"
  const mat = new THREE.MeshBasicMaterial({
    map: opts.texture, transparent: true, opacity: opts.opacity ?? 0.55,
    color: opts.color ?? 0x2a1a12, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.frustumCulled = false; mesh.renderOrder = 2;
  mesh.name = opts.name || 'decalTrail';
  const dummy = new THREE.Object3D();
  dummy.scale.set(0, 0, 0); dummy.updateMatrix();
  for (let i = 0; i < max; i++) mesh.setMatrixAt(i, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);

  const up = new THREE.Vector3(0, 1, 0);
  const nrm = new THREE.Vector3();
  const qTilt = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let cursor = 0, count = 0;
  const sx0 = opts.sx ?? 0.34, sz0 = opts.sz ?? 0.5;

  return {
    mesh,
    get count() { return count; },
    add(x, z, yaw, heightAt, normalAt, sx = 1, sz = 1) {
      const nx = normalAt ? normalAt(x, z, nrm).x : 0;
      const ny = normalAt ? nrm.y : 1;
      const nz = normalAt ? nrm.z : 0;
      dummy.position.set(x, heightAt(x, z) + 0.028, z);
      if (normalAt) {
        qTilt.setFromUnitVectors(up, nrm.set(nx, ny, nz).normalize());
        qYaw.setFromAxisAngle(yAxis, yaw);
        dummy.quaternion.copy(qTilt).multiply(qYaw);
      } else {
        dummy.quaternion.setFromAxisAngle(yAxis, yaw);
      }
      dummy.scale.set(sx0 * sx, 1, sz0 * sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(cursor, dummy.matrix);
      cursor = (cursor + 1) % max;
      count++;
      mesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      dummy.scale.set(0, 0, 0); dummy.updateMatrix();
      for (let i = 0; i < max; i++) mesh.setMatrixAt(i, dummy.matrix);
      mesh.instanceMatrix.needsUpdate = true; cursor = 0; count = 0;
    }
  };
}

// ---------- Dust puff particle pool (GPU points with per-particle size/alpha) ----------
export function createDustPuffs(scene, opts = {}) {
  const N = opts.max || 240;
  const pos = new Float32Array(N * 3);
  const aSize = new Float32Array(N);
  const aAlpha = new Float32Array(N);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const maxLife = new Float32Array(N);
  const size0 = new Float32Array(N);
  const size1 = new Float32Array(N);
  const rnd = () => Math.random();
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -999; aAlpha[i] = 0; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {
      uTex: { value: makeGlowTexture('rgba(255,225,190,1)', 'rgba(255,190,140,0)', 128) },
      uColor: { value: new THREE.Color(0.86, 0.62, 0.44) },
      uOpacity: { value: 1.0 }
    },
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aAlpha;
      varying float vAlpha;
      void main(){
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * (420.0 / max(0.1, -mv.z)), 1.0, 220.0);
        if (aAlpha <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uTex; uniform vec3 uColor; uniform float uOpacity;
      varying float vAlpha;
      void main(){
        float a = texture2D(uTex, gl_PointCoord).a * vAlpha * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }`
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  pts.name = 'dustPuffs';
  scene.add(pts);
  let cursor = 0;

  function spawnOne(x, y, z, vx, vy, vz, l, s0, s1) {
    const i = cursor; cursor = (cursor + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = l; maxLife[i] = l; size0[i] = s0; size1[i] = s1;
  }

  return {
    points: pts,
    material: mat,
    // burst: dust kicked up at a point. dir(bias) pushes particles along a direction
    burst(x, y, z, count = 6, strength = 1, bias = null) {
      for (let k = 0; k < count; k++) {
        const a = rnd() * Math.PI * 2;
        const sp = (0.5 + rnd() * 1.4) * strength;
        let vx = Math.cos(a) * sp, vz = Math.sin(a) * sp;
        if (bias) { vx += bias.x * strength * 0.8; vz += bias.z * strength * 0.8; }
        const s0 = (0.10 + rnd() * 0.12) * strength;
        spawnOne(x + (rnd() - 0.5) * 0.3, y + 0.05 + rnd() * 0.12, z + (rnd() - 0.5) * 0.3,
          vx, (0.35 + rnd() * 0.9) * strength, vz, 0.55 + rnd() * 0.75, s0, s0 * (3.2 + rnd() * 2.2));
      }
    },
    update(dt) {
      let any = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { if (aAlpha[i] !== 0) { aAlpha[i] = 0; any = true; } continue; }
        life[i] -= dt;
        const t = 1 - Math.max(0, life[i]) / maxLife[i];
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3] *= (1 - dt * 1.5); vel[i * 3 + 1] *= (1 - dt * 1.2); vel[i * 3 + 2] *= (1 - dt * 1.5);
        aSize[i] = size0[i] + (size1[i] - size0[i]) * Math.min(1, t * 1.4);
        aAlpha[i] = Math.max(0, Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - t * 0.35)) * 0.7;
        if (life[i] <= 0) aAlpha[i] = 0;
        any = true;
      }
      if (any) {
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aSize.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
      }
    }
  };
}
