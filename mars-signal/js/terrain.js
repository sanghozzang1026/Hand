// Procedural Mars terrain, dynamic sky shader, Phobos & Deimos, rocks instancing and drifting dust.
import * as THREE from '../vendor/three.module.min.js';
import { makeMoonTexture, makeGlowTexture } from './textures.js';

function ihash(ix, iy, seed = 1) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vn2(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = ihash(x0, y0, seed), b = ihash(x0 + 1, y0, seed), c = ihash(x0, y0 + 1, seed), d = ihash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm2(x, y, seed = 1, oct = 4) {
  let s = 0, amp = 0.5, norm = 0, f = 1;
  for (let o = 0; o < oct; o++) { s += amp * vn2(x * f, y * f, seed + o * 31); norm += amp; amp *= 0.5; f *= 2; }
  return s / norm;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const CRATERS = [
  { x: 52, z: -62, r: 22, d: 4.2 },
  { x: -64, z: -48, r: 15, d: 3.0 },
  { x: 72, z: 46, r: 12, d: 2.2 },
  { x: -70, z: 62, r: 26, d: 4.8 }
];

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const flat = smooth(30, 62, r);
  let h = (fbm2(x * 0.017 + 3.1, z * 0.017 + 7.7, 11, 4) - 0.5) * 7.5 * flat;
  const warp = fbm2(x * 0.028 + 5.0, z * 0.028 + 1.0, 23, 3);
  h += Math.sin((x * 0.7 + z * 0.35) * 0.085 + warp * 4.2) * 1.25 * flat;
  h += (fbm2(x * 0.05, z * 0.05, 37, 3) - 0.5) * 1.4 * flat;
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.45) {
      const t = d / c.r;
      if (t < 1) h += -c.d * Math.pow(1 - t * t, 1.4);
      h += c.d * 0.32 * Math.exp(-Math.pow((d - c.r * 1.02) / (c.r * 0.12), 2));
    }
  }
  if (r > 76) {
    const m = smooth(0.50, 0.66, fbm2(x * 0.021 + 31.0, z * 0.021 + 17.0, 53, 3)) * smooth(80, 118, r);
    h += m * 27 + smooth(84, 160, r) * 9;
  }
  h += (fbm2(x * 0.16 + 5, z * 0.16 + 9, 71, 2) - 0.5) * 0.22 * (0.15 + 0.85 * flat);
  return h;
}

export function createTerrain(scene, opts = {}) {
  const quality = opts.quality || 'high';
  const segs = quality === 'low' ? 128 : 200;
  const SIZE = 340;
  const TILE = 9.0; // metres per texture tile

  const group = new THREE.Group();
  group.name = 'terrain';
  scene.add(group);

  // ---------------- terrain mesh ----------------
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    // vertex colour: dust-light crests, darker hollows, stratified mesas
    const r = Math.hypot(x, z);
    let cr = 1.0, cg = 0.95, cb = 0.9;
    const v = fbm2(x * 0.06 + 2, z * 0.06 + 8, 91, 3);
    const shade = 0.82 + v * 0.34;
    cr = shade; cg = shade * 0.95; cb = shade * 0.9;
    if (y > 4) {
      const band = 0.5 + 0.5 * Math.sin(y * 0.9 + fbm2(x * 0.03, z * 0.03, 99, 2) * 5.0);
      const k = 0.78 + band * 0.26;
      cr *= k; cg *= k * 0.97; cb *= k * 0.93;
    }
    // crater sandy floors a bit lighter
    for (const c of CRATERS) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.r * 0.9) { const k = smooth(c.r * 0.9, c.r * 0.2, d) * 0.10; cr += k; cg += k * 0.9; cb += k * 0.8; }
    }
    colors[i * 3] = cr; colors[i * 3 + 1] = cg; colors[i * 3 + 2] = cb;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const txt = opts.regolithTextures;
  if (txt) {
    txt.albedo.repeat.set(SIZE / TILE, SIZE / TILE);
    txt.normal.repeat.set(SIZE / TILE, SIZE / TILE);
    txt.roughness.repeat.set(SIZE / TILE, SIZE / TILE);
  }
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: txt ? txt.albedo : null,
    normalMap: txt ? txt.normal : null,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: txt ? txt.roughness : null,
    roughness: 1.0, metalness: 0.0, vertexColors: true
  });
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  // ---------------- sky dome ----------------
  const sunDir = new THREE.Vector3(0.62, 0.36, 0.70).normalize();
  const skyUniforms = {
    uSunDir: { value: sunDir.clone() },
    uStorm: { value: 0.0 },
    uTime: { value: 0.0 },
    uDust: { value: 0.0 }
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      varying vec3 vDir;
      uniform vec3 uSunDir;
      uniform float uStorm, uTime, uDust;
      float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        float hh = max(h, 0.0);
        float st = clamp(uStorm, 0.0, 1.0);
        // Martian butterscotch daytime palette → deep rust during dust storm
        vec3 zen = mix(vec3(0.50, 0.305, 0.205), vec3(0.24, 0.105, 0.055), st);
        vec3 mid = mix(vec3(0.76, 0.48, 0.315), vec3(0.46, 0.215, 0.11), st);
        vec3 hor = mix(vec3(1.05, 0.82, 0.57), vec3(0.70, 0.36, 0.17), st);
        float t1 = pow(1.0 - hh, 2.2);
        float t2 = pow(1.0 - hh, 7.0);
        vec3 col = mix(zen, mid, t1);
        col = mix(col, hor, t2);
        col = mix(col, hor * 0.62, smoothstep(0.0, -0.10, h));
        // sun disc (≈ 2/3 of Earth's apparent size) + halo
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float disc = smoothstep(0.99986, 0.99995, sd);
        float halo = pow(sd, 90.0) * 0.55 + pow(sd, 900.0) * 1.2;
        vec3 sunCol = mix(vec3(1.0, 0.93, 0.80), vec3(0.9, 0.48, 0.24), st * 0.8);
        col += sunCol * (disc * mix(3.2, 0.5, st) + halo * mix(0.9, 0.25, st));
        // authentic bluish scattering ring around the sun (thin CO2 atmosphere)
        col = mix(col, vec3(0.52, 0.64, 0.88), pow(sd, 10.0) * 0.20 * (1.0 - st));
        // stars (faint at daytime zenith — visible thanks to thin atmosphere; hidden in storm)
        vec3 sp = floor(d * 240.0);
        float sr = hash13(sp);
        float tw = 0.55 + 0.45 * sin(uTime * 2.6 + sr * 140.0);
        float star = step(0.9988, sr) * tw * smoothstep(0.18, 0.6, h);
        col += vec3(0.95, 0.93, 1.0) * star * (0.42 - 0.4 * st);
        // high dusty veil
        col = mix(col, hor * 0.85, st * 0.35 * (1.0 - hh) + uDust * 0.06);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const skyGroup = new THREE.Group();
  skyGroup.name = 'skyGroup';
  scene.add(skyGroup);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  skyGroup.add(skyDome);

  // ---------------- Phobos & Deimos ----------------
  const moonMatP = new THREE.MeshBasicMaterial({ map: makeMoonTexture(256, 5, [158, 140, 122]), fog: false });
  const moonMatD = new THREE.MeshBasicMaterial({ map: makeMoonTexture(256, 9, [150, 136, 120]), fog: false });
  const phobos = new THREE.Mesh(new THREE.IcosahedronGeometry(8.5, 2), moonMatP);
  phobos.scale.set(1.15, 0.92, 1.0);
  phobos.position.set(210, 195, -230);
  skyGroup.add(phobos);
  const deimos = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 2), moonMatD);
  deimos.position.set(-230, 210, -240);
  skyGroup.add(deimos);

  // ---------------- sun light + hemisphere ----------------
  const sun = new THREE.DirectionalLight(0xffd6a8, 3.4);
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.castShadow = true;
  const sm = quality === 'low' ? 1024 : (quality === 'mid' ? 2048 : 2048);
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 300;
  const sc = 70;
  sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xdfc0a4, 0x5a3324, 1.1);
  scene.add(hemi);

  // ---------------- rocks (instanced) ----------------
  const rockCount = quality === 'low' ? 150 : 260;
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  {
    const p = rockGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.78 + 0.42 * fbm2(x * 1.7 + 4, z * 1.7 + y * 1.3 + 9, 5, 2);
      p.setXYZ(i, x * k, y * k * 0.82, z * k);
    }
    rockGeo.computeVertexNormals();
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true; rocks.receiveShadow = true;
  {
    let rnd = 1234567;
    const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < rockCount; i++) {
      let x, z, tries = 0;
      do {
        const a = rand() * Math.PI * 2;
        const rr = 34 + Math.pow(rand(), 0.7) * 112;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr; tries++;
      } while (tries < 8 && Math.hypot(x, z) < 34);
      const big = rand() > 0.86;
      const s = big ? 1.6 + rand() * 2.2 : 0.22 + rand() * rand() * 1.25;
      const y = heightAt(x, z);
      dummy.position.set(x, y + s * 0.28, z);
      dummy.rotation.set(rand() * 3.14, rand() * 6.28, rand() * 3.14);
      dummy.scale.set(s * (0.8 + rand() * 0.5), s * (0.6 + rand() * 0.5), s * (0.8 + rand() * 0.5));
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      const t = 0.55 + rand() * 0.5;
      col.setRGB(0.52 * t + 0.12, 0.33 * t + 0.08, 0.25 * t + 0.06);
      rocks.setColorAt(i, col);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  }
  group.add(rocks);

  // ---------------- drifting dust particles ----------------
  const DUST_N = quality === 'low' ? 700 : 1500;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST_N * 3);
  const dustSeed = new Float32Array(DUST_N);
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 90;
    dustPos[i * 3 + 1] = 0.2 + Math.pow(Math.random(), 1.5) * 16;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    dustSeed[i] = Math.random() * 1000;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: makeGlowTexture('rgba(255,220,180,1)', 'rgba(255,180,120,0)'),
    size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.55,
    depthWrite: false, color: 0xffd2a8, blending: THREE.NormalBlending
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.name = 'dust';
  scene.add(dust);

  // storm drives these smoothly
  const state = { storm: 0, stormTarget: 0, time: 0 };

  function update(dt, camera) {
    state.time += dt;
    state.storm += (state.stormTarget - state.storm) * Math.min(1, dt * 0.9);
    const st = state.storm;
    skyUniforms.uTime.value = state.time;
    skyUniforms.uStorm.value = st;
    skyGroup.position.copy(camera.position);
    // lights
    sun.intensity = 3.4 * (1 - st * 0.78);
    sun.color.setRGB(1.0, 0.84 - st * 0.22, 0.66 - st * 0.32);
    hemi.intensity = 1.15 * (1 - st * 0.45);
    hemi.color.setRGB(0.85 - st * 0.15, 0.66 - st * 0.26, 0.47 - st * 0.22);
    // sky dome follows camera
    phobos.rotation.y += dt * 0.03;
    deimos.rotation.y -= dt * 0.012;
    // dust motion (wrap around the camera)
    const cx = camera.position.x, cz = camera.position.z;
    const wx = (1.8 + st * 11.0) * dt, wz = (0.7 + st * 5.0) * dt;
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST_N; i++) {
      const o = i * 3;
      arr[o] += wx + Math.sin(state.time * 0.7 + dustSeed[i]) * 0.25 * dt;
      arr[o + 1] += Math.sin(state.time * 0.9 + dustSeed[i] * 1.7) * 0.35 * dt + (st > 0.05 ? (Math.random() - 0.3) * 0.5 * st * dt : 0);
      arr[o + 2] += wz;
      // wrap into 90m box around camera
      if (arr[o] - cx > 45) arr[o] -= 90; else if (arr[o] - cx < -45) arr[o] += 90;
      if (arr[o + 2] - cz > 45) arr[o + 2] -= 90; else if (arr[o + 2] - cz < -45) arr[o + 2] += 90;
      if (arr[o + 1] > 18) arr[o + 1] = 0.2; else if (arr[o + 1] < 0.05) arr[o + 1] = 16;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = 0.5 + st * 0.42;
    dustMat.size = 0.11 + st * 0.10;
    dustMat.color.setRGB(1.0, 0.82 - st * 0.22, 0.66 - st * 0.28);
    // fog is owned by main (fog color/density)
  }

  function setStormTarget(v) { state.stormTarget = v; }
  function getStorm() { return state.storm; }

  return { group, update, setStormTarget, getStorm, heightAt, sun, sunDir, hemi, skyGroup, state };
}
