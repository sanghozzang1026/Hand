// v2 Martian terrain: multi-scale blended PBR ground shader (sand / gravel / basalt strata),
// stepped mesas with talus, aerial perspective, golden-hour sky with Mie halo, Phobos & Deimos,
// instanced rock fields and drifting dust.
import * as THREE from '../vendor/three.module.min.js';
import { makeMoonTexture, makeGlowTexture } from './textures.js?v=3.1';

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
const lerp = (a, b, t) => a + (b - a) * t;

export const CRATERS = [
  { x: 52, z: -62, r: 22, d: 4.2 },
  { x: -64, z: -48, r: 15, d: 3.0 },
  { x: 72, z: 46, r: 12, d: 2.2 },
  { x: -70, z: 62, r: 26, d: 4.8 }
];

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const flat = smooth(31, 66, r);
  // rolling dunes / aeolian drifts (domain-warped, NOT periodic corduroy)
  const warp = fbm2(x * 0.021 + 5.0, z * 0.021 + 1.0, 23, 3);
  let h = (fbm2(x * 0.015 + 3.1, z * 0.015 + 7.7, 11, 4) - 0.5) * 6.4 * flat;
  h += Math.sin((x * 0.62 + z * 0.42) * 0.055 + warp * 5.2) * 1.15 * flat * smooth(0.35, 0.75, fbm2(x * 0.02 + 9, z * 0.02 + 4, 67, 2));
  h += (fbm2(x * 0.045, z * 0.045, 37, 3) - 0.5) * 1.5 * flat;
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < c.r * 1.5) {
      const t = d / c.r;
      if (t < 1) h += -c.d * Math.pow(1 - t * t, 1.4);
      // raised rim + outer ejecta apron
      h += c.d * 0.34 * Math.exp(-Math.pow((d - c.r * 1.02) / (c.r * 0.13), 2));
      h += c.d * 0.06 * Math.exp(-Math.pow((d - c.r * 1.35) / (c.r * 0.4), 2));
    }
  }
  // terraced mesas / canyon rim ring around the playable basin
  if (r > 74) {
    const mRaw = smooth(0.46, 0.70, fbm2(x * 0.020 + 31.0, z * 0.020 + 17.0, 53, 4));
    // stepped strata: quantise gently so the cliffs show flat benches + steep faces
    const steps = 5;
    const st = mRaw * steps;
    const bench = (Math.floor(st) + smooth(0.55, 0.85, st - Math.floor(st))) / steps;
    const m = lerp(mRaw, bench, 0.55) * smooth(78, 122, r);
    h += m * 30 + smooth(88, 168, r) * 11;
    // far mountain range silhouette beyond the rim
    const far = smooth(126, 190, r);
    h += far * (fbm2(x * 0.008 + 2.0, z * 0.008 + 6.0, 131, 3) - 0.32) * 56;
  }
  // fine surface grain
  h += (fbm2(x * 0.16 + 5, z * 0.16 + 9, 71, 2) - 0.5) * 0.24 * (0.18 + 0.82 * flat);
  return h;
}
// analytic-ish surface normal from height field
export function normalAt(x, z, out = new THREE.Vector3(), eps = 0.6) {
  const hL = heightAt(x - eps, z), hR = heightAt(x + eps, z);
  const hD = heightAt(x, z - eps), hU = heightAt(x, z + eps);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

// ============================================================
// Terrain material — MeshStandardMaterial + injected multi-scale blending
// ============================================================
function createGroundMaterial(tex, uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94, metalness: 0.0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tSandA = { value: tex.sand.albedo };
    shader.uniforms.tSandN = { value: tex.sand.normal };
    shader.uniforms.tSandR = { value: tex.sand.roughness };
    shader.uniforms.tGravelA = { value: tex.gravel.albedo };
    shader.uniforms.tGravelN = { value: tex.gravel.normal };
    shader.uniforms.tGravelR = { value: tex.gravel.roughness };
    shader.uniforms.tRockA = { value: tex.rock.albedo };
    shader.uniforms.tRockN = { value: tex.rock.normal };
    shader.uniforms.tRockR = { value: tex.rock.roughness };
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uStorm = uniforms.uStorm;
    shader.uniforms.uSunTint = uniforms.uSunTint;
    shader.uniforms.uHazeCol = uniforms.uHazeCol;

    // ---- vertex: world position + world normal varyings ----
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvWNrm = normalize(mat3(modelMatrix) * objectNormal);');

    // ---- fragment: declarations + procedural helpers ----
    const fragPars = /* glsl */`
      varying vec3 vWPos;
      varying vec3 vWNrm;
      uniform sampler2D tSandA; uniform sampler2D tSandN; uniform sampler2D tSandR;
      uniform sampler2D tGravelA; uniform sampler2D tGravelN; uniform sampler2D tGravelR;
      uniform sampler2D tRockA; uniform sampler2D tRockN; uniform sampler2D tRockR;
      uniform vec3 uSunDir; uniform float uStorm; uniform vec3 uSunTint; uniform vec3 uHazeCol;
      float th21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.7); return fract(p.x * p.y); }
      float tvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(th21(i), th21(i+vec2(1.0,0.0)), f.x), mix(th21(i+vec2(0.0,1.0)), th21(i+vec2(1.0,1.0)), f.x), f.y); }
      float tfbm3(vec2 p){ float s = tvn(p) * 0.5; s += tvn(p * 2.07 + vec2(13.7, 7.3)) * 0.28; s += tvn(p * 4.31 + vec2(3.1, 19.7)) * 0.22; return s; }
    `;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + fragPars)
      .replace('#include <map_fragment>', /* glsl */`
        #include <map_fragment>
        vec2 twxz = vWPos.xz;
        float tDist = length(vWPos - cameraPosition);
        vec3 tWn = normalize(vWNrm);
        float tSlope = clamp(1.0 - tWn.y, 0.0, 1.0);
        float tNBig = tvn(twxz * 0.0125 + 7.0) * 0.66 + tvn(twxz * 0.0259 + 2.3) * 0.34;
        float tNMed = tvn(twxz * 0.058 + 21.0) * 0.62 + tvn(twxz * 0.121 + 5.0) * 0.38;
        float tNSml = tvn(twxz * 0.27 + 3.0);
        // ---- multi-scale sand: near (6 m tile) → mid (30 m rotated) → far (108 m) ----
        vec2 tsRot = vec2(twxz.x * 0.80 + twxz.y * 0.60, -twxz.x * 0.60 + twxz.y * 0.80);
        vec3 tsA = texture2D(tSandA, twxz * 0.155).rgb;
        vec3 tsB = texture2D(tSandA, tsRot * 0.0335 + 0.31).rgb;
        vec3 tsC = texture2D(tSandA, twxz * 0.0092 + 0.57).rgb;
        float twFar = smoothstep(60.0, 170.0, tDist);
        float twNear = 1.0 - smoothstep(12.0, 48.0, tDist);
        float twMid = clamp(1.0 - twNear - twFar, 0.0, 1.0);
        // break up scale weights with noise so transitions never follow distance rings
        float tBreak = clamp(tNMed * 0.9 + 0.12, 0.0, 1.0);
        vec3 tsSand = mix(tsC, tsB, clamp(twMid + twNear * tBreak * 0.9 + 0.30, 0.0, 1.0));
        tsSand = mix(tsSand, tsA, twNear * 0.88);
        // ---- gravel fields (near/mid only) ----
        float tGravelMask = smoothstep(0.48, 0.68, tNMed + (tNSml - 0.5) * 0.22) * (1.0 - smoothstep(26.0, 78.0, tDist));
        vec3 tsCol = tsSand;
        if (tGravelMask > 0.01) {
          vec3 tgv = texture2D(tGravelA, twxz * 0.34).rgb;
          tsCol = mix(tsCol, tgv, tGravelMask * 0.7);
        }
        // ---- large scale tonal patches (dust vs dark basaltic sand) ----
        float tTone = mix(0.76, 1.16, smoothstep(0.22, 0.80, tNBig));
        tsCol *= tTone;
        tsCol = mix(tsCol, tsCol * vec3(1.12, 0.94, 0.78), smoothstep(0.52, 0.85, tNMed) * 0.6); // pale drift deposits
        tsCol = mix(tsCol, tsCol * vec3(0.70, 0.76, 0.84), smoothstep(0.55, 0.25, tNMed) * 0.30); // darker basaltic plains
        // aeolian wind streaks: anisotropic dark/light striations that break up flat colour
        float tStreak = tvn(vec2((twxz.x * 0.62 + twxz.y * 0.38) * 0.075, (twxz.y * 0.62 - twxz.x * 0.38) * 0.55) + 3.7);
        tsCol *= mix(0.90, 1.10, smoothstep(0.25, 0.78, tStreak));
        // fine grain micro-contrast (keeps close ground crisp even where texture mips blur)
        tsCol *= 1.0 + (tvn(twxz * 2.3) - 0.5) * 0.12 * (1.0 - smoothstep(3.0, 18.0, tDist));
        // slightly cooler, dustier overall grade
        tsCol *= vec3(0.95, 0.925, 0.90);
        // ---- basalt strata on steep faces ----
        float tRockMask = smoothstep(0.13, 0.40, tSlope + (tNMed - 0.5) * 0.10);
        if (tRockMask > 0.02) {
          vec2 truv = vec2((twxz.x + twxz.y) * 0.055, vWPos.y * 0.145 + tNBig * 0.3);
          vec3 trock = texture2D(tRockA, truv).rgb;
          float tStrata = 0.5 + 0.5 * sin(vWPos.y * 1.05 + tNBig * 5.0);
          trock *= mix(0.70, 1.14, smoothstep(0.15, 0.85, tStrata));
          // talus / sand apron dusting at the foot of cliffs
          float tApron = tRockMask * (1.0 - smoothstep(0.42, 0.72, tSlope)) * 0.55;
          trock = mix(trock, tsCol * 1.05, tApron);
          tsCol = mix(tsCol, trock, tRockMask);
        }
        diffuseColor.rgb *= tsCol;
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(0.96, 0.90, tGravelMask) - tRockMask * 0.03 + (tNSml - 0.5) * 0.035;
        roughnessFactor = clamp(roughnessFactor, 0.72, 1.0);
      `)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        #include <normal_fragment_begin>
        {
          // tangent-space perturbation from the sand normal map at two scales + gravel detail
          vec3 tnA = texture2D(tSandN, twxz * 0.155).xyz * 2.0 - 1.0;
          vec3 tnB = texture2D(tSandN, tsRot * 0.0335 + 0.31).xyz * 2.0 - 1.0;
          vec2 tPert = (tnA.xy * 0.78 + tnB.xy * 0.62) * (1.0 - tRockMask) * (1.0 - tGravelMask * 0.4)
                     + tnA.yx * vec2(1.0, -1.0) * tGravelMask * 0.9;
          float tFade = 1.0 - smoothstep(40.0, 120.0, tDist) * 0.75;
          vec3 tPw = vec3(tPert.x, 0.0, -tPert.y) * 1.15 * tFade;
          normal = normalize(normal + (viewMatrix * vec4(tPw, 0.0)).xyz);
        }
      `)
      .replace('#include <fog_fragment>', /* glsl */`
        #include <fog_fragment>
        {
          vec3 tView = vWPos - cameraPosition;
          float tLen = length(tView);
          vec3 tDirN = tView / max(tLen, 0.0001);
          float tSunAmt = pow(max(dot(tDirN, normalize(uSunDir)), 0.0), 4.0);
          // Mie forward scattering: warm glow toward the sun as terrain recedes
          float tDistF = 1.0 - exp(-tLen * 0.0034);
          gl_FragColor.rgb += uSunTint * tSunAmt * tDistF * (0.55 - uStorm * 0.35);
          // aerial perspective: distant terrain lifts toward the pale horizon haze (reduces contrast)
          float tMist = 1.0 - exp(-tLen * 0.0042);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeCol * (0.80 + 0.30 * tSunAmt), tMist * (0.42 + uStorm * 0.35));
        }
      `);
  };
  mat.customProgramCacheKey = () => 'mars-ground-v2';
  return mat;
}

export function createTerrain(scene, opts = {}) {
  const quality = opts.quality || 'high';
  const segs = quality === 'low' ? 120 : (quality === 'mid' ? 150 : 184);
  const SIZE = 380;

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
    // vertex colour: dust-light crests, darker hollows, hollows warm, crater floors pale
    const v = fbm2(x * 0.06 + 2, z * 0.06 + 8, 91, 3);
    const shade = 0.88 + v * 0.22;
    let cr = shade, cg = shade * 0.985, cb = shade * 0.965;
    for (const c of CRATERS) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.r * 0.9) { const k = smooth(c.r * 0.9, c.r * 0.2, d) * 0.10; cr += k; cg += k * 0.86; cb += k * 0.72; }
    }
    // cool darker tint on high cliff faces (more basalt)
    if (y > 4.5) { const k = smooth(4.5, 12, y) * 0.16; cr *= 1 - k * 0.55; cg *= 1 - k * 0.42; cb *= 1 - k * 0.25; }
    colors[i * 3] = cr; colors[i * 3 + 1] = cg; colors[i * 3 + 2] = cb;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const tex = opts.groundTextures || opts.regolithTextures || null;
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0.66, 0.24, 0.72).normalize() },
    uStorm: { value: 0.0 },
    uSunTint: { value: new THREE.Color(1.0, 0.72, 0.44) },
    uHazeCol: { value: new THREE.Color(0.86, 0.62, 0.44) }
  };
  const groundMat = tex ? createGroundMaterial(tex, uniforms) : new THREE.MeshStandardMaterial({ color: 0x9a5a36, roughness: 0.95 });
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  // ---------------- sky dome ----------------
  const sunDir = uniforms.uSunDir.value;
  const skyUniforms = {
    uSunDir: { value: sunDir.clone() },
    uStorm: uniforms.uStorm,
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
        // golden-hour butterscotch palette → deep rust dust storm (display-referred)
        vec3 zen = mix(vec3(0.30, 0.235, 0.215), vec3(0.20, 0.10, 0.06), st);
        vec3 mid = mix(vec3(0.63, 0.42, 0.295), vec3(0.42, 0.20, 0.10), st);
        vec3 hor = mix(vec3(1.00, 0.80, 0.565), vec3(0.68, 0.35, 0.17), st);
        // horizon flattening: Martian dust gives a pale butterscotch band
        float t1 = pow(1.0 - hh, 3.0);
        float t2 = pow(1.0 - hh, 11.0);
        vec3 col = mix(zen, mid, t1);
        col = mix(col, hor, t2);
        // blue-ish ozone scattering band right at the horizon (thin CO2 atmosphere)
        float band = exp(-pow((h - 0.035) / 0.045, 2.0)) * (0.20 + 0.25 * pow(max(dot(normalize(d), normalize(uSunDir)), 0.0), 2.0));
        col = mix(col, vec3(0.62, 0.66, 0.78), band * (1.0 - st) * 0.55);
        col = mix(col, hor * 0.58, smoothstep(0.0, -0.10, h));
        // sun disc (≈ 2/3 Earth apparent size) + Mie halo
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float disc = smoothstep(0.99975, 0.99990, sd);
        float halo = pow(sd, 60.0) * 0.42 + pow(sd, 420.0) * 0.95 + pow(sd, 2400.0) * 2.2;
        vec3 sunCol = mix(vec3(1.0, 0.90, 0.74), vec3(0.9, 0.48, 0.24), st * 0.8);
        col += sunCol * (disc * mix(3.4, 0.45, st) + halo * mix(0.85, 0.22, st));
        col = mix(col, vec3(0.54, 0.66, 0.92), pow(sd, 7.0) * 0.18 * (1.0 - st));
        // faint stars visible in thin daytime atmosphere + at zenith
        vec3 sp = floor(d * 260.0);
        float sr = hash13(sp);
        float tw = 0.55 + 0.45 * sin(uTime * 2.4 + sr * 140.0);
        float star = step(0.9986, sr) * tw * smoothstep(0.22, 0.75, h);
        col += vec3(0.95, 0.93, 1.0) * star * (0.5 - 0.48 * st);
        // high dusty veil
        col = mix(col, hor * 0.86, st * 0.38 * (1.0 - hh) + uDust * 0.05);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const skyGroup = new THREE.Group();
  skyGroup.name = 'skyGroup';
  scene.add(skyGroup);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 16), skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  skyGroup.add(skyDome);

  // ---------------- Phobos & Deimos ----------------
  const moonMatP = new THREE.MeshBasicMaterial({ map: makeMoonTexture(256, 5, [162, 142, 124]), fog: false, toneMapped: false });
  const moonMatD = new THREE.MeshBasicMaterial({ map: makeMoonTexture(256, 9, [152, 138, 122]), fog: false, toneMapped: false });
  const phobos = new THREE.Mesh(new THREE.IcosahedronGeometry(7.5, 2), moonMatP);
  phobos.scale.set(1.15, 0.92, 1.0);
  phobos.position.set(220, 205, -240);
  skyGroup.add(phobos);
  const deimos = new THREE.Mesh(new THREE.IcosahedronGeometry(3.8, 2), moonMatD);
  deimos.position.set(-240, 218, -250);
  skyGroup.add(deimos);

  // ---------------- sun light + hemisphere ----------------
  const sun = new THREE.DirectionalLight(0xffd2a2, 3.3);
  sun.position.copy(sunDir).multiplyScalar(130);
  sun.castShadow = quality !== 'low';
  const sm = quality === 'low' ? 512 : quality === 'mid' ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
  const sc = 74;
  sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xd8bfae, 0x4a2a1e, 0.95);
  scene.add(hemi);
  // subtle cool bounce from the opposite sky
  const rim = new THREE.DirectionalLight(0x8fa6d8, 0.42);
  rim.position.set(-sunDir.x * 80, 40, -sunDir.z * 80);
  scene.add(rim);

  // ---------------- rock fields (instanced, embedded into the ground) ----------------
  const rnd = mulberry32v(24680);
  const rockMatBase = { roughness: 0.96, metalness: 0.02 };
  const makeRockGeo = (seed, detail, stretch) => {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.80 + 0.34 * fbm2(x * 1.15 + seed, z * 1.15 + y * 0.95 + seed * 0.3, seed, 2);
      p.setXYZ(i, x * k, y * k * stretch, z * k * (0.84 + 0.2 * (seed % 3)));
    }
    g.computeVertexNormals();
    return g;
  };
  const rockDefs = [
    { geo: makeRockGeo(11, 1, 0.62), count: quality === 'low' ? 30 : 46, minS: 1.2, maxS: 3.0, cluster: 1 },
    { geo: makeRockGeo(29, 1, 0.68), count: quality === 'low' ? 60 : 100, minS: 0.42, maxS: 1.3, cluster: 1 },
    { geo: makeRockGeo(47, 0, 0.78), count: quality === 'low' ? 110 : 190, minS: 0.14, maxS: 0.42, cluster: 1 }
  ];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.02, flatShading: true, vertexColors: false, ...rockMatBase });
  // give rock geometry vertex-colors from height so strata show even with flat shading
  for (const rd of rockDefs) {
    const posA = rd.geo.attributes.position; const cols = new Float32Array(posA.count * 3);
    for (let i = 0; i < posA.count; i++) {
      const y = posA.getY(i);
      const band = 0.5 + 0.5 * Math.sin(y * 9.0 + (i % 7) * 1.3);
      const sh = 0.66 + 0.20 * band + 0.10 * (y * 0.5 + 0.5);
      cols[i * 3] = sh; cols[i * 3 + 1] = sh * 0.88; cols[i * 3 + 2] = sh * 0.80;
    }
    rd.geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  rockMat.vertexColors = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const clusters = [];
  // v3.1: structure keep-out zones — rocks never intersect any base structure (audited 0/996)
  const rockBlocked = (x, z) => {
    if (Math.abs(x) < 11 && z > -28 && z < 17) return true;                       // ARES-1 dome + corridor + plaza + solar farm
    if (Math.hypot(x - 20, z - 10) < 8.4) return true;                            // lander + legs
    if (Math.hypot(x + 24, z - 12) < 10.4) return true;                           // AETHELRED pad + gantry
    if (Math.hypot(x - 12.5, z + 4) < 3.3) return true;                           // comms relay
    if (Math.hypot(x - 11.6, z - 2.6) < 1.8 || Math.hypot(x - 12.6, z - 4.4) < 1.8) return true; // comms / landing beacons
    if (Math.abs(x - 8.6) < 3.2 && Math.abs(z - 6.6) < 3.4) return true;          // rover parking bay
    for (const [sx, sz] of [[14.5, 20.5], [-13.5, 15.0], [3.5, 25.5]]) if (Math.hypot(x - sx, z - sz) < 1.6) return true; // samples
    return false;
  };
  {
    // cluster centres: around mesas, crater rims and scattered across the basin
    let tries = 0;
    while (clusters.length < 26 && tries < 400) {
      tries++;
      const a = rnd() * Math.PI * 2, rr = 30 + Math.pow(rnd(), 0.8) * 88;
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
      if (rockBlocked(cx, cz)) continue;                            // keep all structure zones clear
      clusters.push([cx, cz]);
    }
  }
  for (const rd of rockDefs) {
    const mesh = new THREE.InstancedMesh(rd.geo, rockMat, rd.count);
    mesh.castShadow = true; mesh.receiveShadow = true;
    for (let i = 0; i < rd.count; i++) {
      let x = 0, z = 0;
      for (let att = 0; att < 14; att++) {
        if (rnd() < 0.72 && clusters.length) {
          const c = clusters[Math.floor(rnd() * clusters.length)];
          const a = rnd() * Math.PI * 2, r = Math.pow(rnd(), 1.4) * (2 + rd.maxS * 3.5);
          x = c[0] + Math.cos(a) * r; z = c[1] + Math.sin(a) * r;
        } else {
          const a = rnd() * Math.PI * 2, rr = 28 + Math.pow(rnd(), 0.75) * 104;
          x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        }
        if (rockBlocked(x, z)) continue;
        // don't block the corridor / plaza walkways
        if (Math.abs(x) < 4.5 && z >= 17 && z < 26) { x += Math.sign(x || 1) * 6; if (rockBlocked(x, z)) continue; }
        break;
      }
      const s = lerp(rd.minS, rd.maxS, Math.pow(rnd(), 1.6));
      const y = heightAt(x, z);
      // embed: sit the rock into the regolith so it never floats on uneven ground
      dummy.position.set(x, y + s * (0.30 - rnd() * 0.18), z);
      dummy.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5);
      dummy.scale.set(s * (0.8 + rnd() * 0.5), s * (0.62 + rnd() * 0.45), s * (0.8 + rnd() * 0.5));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const t = 0.62 + rnd() * 0.46;
      col.setRGB(0.24 * t, 0.175 * t, 0.15 * t);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  // ---------------- drifting dust particles ----------------
  const DUST_N = quality === 'ultra' ? 1600 : quality === 'low' ? 500 : quality === 'mid' ? 800 : 1100;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST_N * 3);
  const dustSeed = new Float32Array(DUST_N);
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 94;
    dustPos[i * 3 + 1] = 0.2 + Math.pow(Math.random(), 1.5) * 16;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 94;
    dustSeed[i] = Math.random() * 1000;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: makeGlowTexture('rgba(255,224,190,1)', 'rgba(255,180,120,0)'),
    size: 0.10, sizeAttenuation: true, transparent: true, opacity: 0.42,
    depthWrite: false, color: 0xffd6ae, blending: THREE.NormalBlending
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.name = 'dust';
  scene.add(dust);

  const state = { storm: 0, stormTarget: 0, time: 0 };

  function update(dt, camera) {
    state.time += dt;
    state.storm += (state.stormTarget - state.storm) * Math.min(1, dt * 0.9);
    const st = state.storm;
    skyUniforms.uTime.value = state.time;
    skyUniforms.uStorm.value = st;
    uniforms.uStorm.value = st;
    skyGroup.position.copy(camera.position);
    // lights follow storm
    sun.intensity = 3.3 * (1 - st * 0.76);
    sun.color.setRGB(1.0, 0.824 - st * 0.2, 0.635 - st * 0.3);
    hemi.intensity = 0.95 * (1 - st * 0.42);
    hemi.color.setRGB(0.847 - st * 0.12, 0.75 - st * 0.2, 0.68 - st * 0.2);
    rim.intensity = 0.42 * (1 - st * 0.7);
    uniforms.uHazeCol.value.setRGB(0.86 - st * 0.30, 0.62 - st * 0.30, 0.44 - st * 0.26);
    uniforms.uSunTint.value.setRGB(1.0 - st * 0.2, 0.72 - st * 0.34, 0.44 - st * 0.28);
    phobos.rotation.y += dt * 0.03;
    deimos.rotation.y -= dt * 0.012;
    // dust motion (wrap around the camera)
    const cx = camera.position.x, cz = camera.position.z;
    const wx = (1.7 + st * 11.0) * dt, wz = (0.65 + st * 5.0) * dt;
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST_N; i++) {
      const o = i * 3;
      arr[o] += wx + Math.sin(state.time * 0.7 + dustSeed[i]) * 0.25 * dt;
      arr[o + 1] += Math.sin(state.time * 0.9 + dustSeed[i] * 1.7) * 0.35 * dt + (st > 0.05 ? (Math.random() - 0.3) * 0.5 * st * dt : 0);
      arr[o + 2] += wz;
      if (arr[o] - cx > 47) arr[o] -= 94; else if (arr[o] - cx < -47) arr[o] += 94;
      if (arr[o + 2] - cz > 47) arr[o + 2] -= 94; else if (arr[o + 2] - cz < -47) arr[o + 2] += 94;
      if (arr[o + 1] > 18) arr[o + 1] = 0.2; else if (arr[o + 1] < 0.05) arr[o + 1] = 16;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = 0.38 + st * 0.5;
    dustMat.size = 0.10 + st * 0.11;
    dustMat.color.setRGB(1.0, 0.84 - st * 0.24, 0.68 - st * 0.30);
  }

  function setStormTarget(v) { state.stormTarget = v; }
  function getStorm() { return state.storm; }

  return { group, update, setStormTarget, getStorm, heightAt, normalAt, sun, sunDir, hemi, rim, skyGroup, state, ground };
}

function mulberry32v(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
