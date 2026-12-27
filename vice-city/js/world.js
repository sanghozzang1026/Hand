// SUNSET VICE — world / scene construction (sky, ocean, city, props)
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, QUALITY_PRESETS } from './config.js';
import { groundHeight } from './layout.js';
import {
  makeAsphaltTexture, makeSidewalkTexture, makePlankTexture, makeSandTexture, makeRoofTexture,
  makeGlowTexture, makeLightPoolTexture, makeFacadeTextures, makeSignTexture, makeGarageDoorTexture,
  makeUnderbodyTexture,
} from './textures.js';

// ---------------------------------------------------------------- Sky shader
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99999;
}
`;
const SKY_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uDay;
uniform float uOvercast;
uniform float uSeasonTint;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(13.1, 7.7); a *= 0.5; }
  return v;
}
void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -0.1, 1.0);
  // dusk / sunset palette (v1 signature look)
  vec3 dusk = mix(vec3(1.0, 0.52, 0.36), vec3(0.98, 0.31, 0.52), smoothstep(0.0, 0.13, h));
  dusk = mix(dusk, vec3(0.56, 0.19, 0.69), smoothstep(0.10, 0.35, h));
  dusk = mix(dusk, vec3(0.17, 0.09, 0.42), smoothstep(0.32, 0.64, h));
  dusk = mix(dusk, vec3(0.03, 0.025, 0.13), smoothstep(0.60, 0.97, h));
  // daytime Miami palette
  vec3 day = mix(vec3(0.64, 0.83, 0.96), vec3(0.33, 0.64, 0.93), smoothstep(0.0, 0.24, h));
  day = mix(day, vec3(0.12, 0.40, 0.82), smoothstep(0.22, 0.70, h));
  day = mix(day, vec3(0.045, 0.18, 0.52), smoothstep(0.68, 1.0, h));
  // nighttime palette
  vec3 night = mix(vec3(0.05, 0.06, 0.16), vec3(0.018, 0.028, 0.10), smoothstep(0.0, 0.3, h));
  night = mix(night, vec3(0.006, 0.010, 0.045), smoothstep(0.3, 0.95, h));
  float dayMix = smoothstep(0.38, 0.82, uDay);
  float duskMix = (1.0 - dayMix) * smoothstep(0.02, 0.40, uDay);
  vec3 col = mix(night, dusk, duskMix);
  col = mix(col, day, dayMix);
  // subtle seasonal warmth (subtropical: never snow)
  col = mix(col, col * vec3(1.04, 1.0, 0.94), uSeasonTint * 0.25 * dayMix);
  // overcast / storm desaturation
  vec3 gray = mix(vec3(0.055, 0.062, 0.085), vec3(0.42, 0.47, 0.54), dayMix);
  col = mix(col, gray, clamp(uOvercast * 0.86, 0.0, 0.9));
  vec3 sd = normalize(uSunDir);
  float s = max(dot(dir, sd), 0.0);
  float sunVis = (1.0 - uOvercast * 0.88) * smoothstep(-0.05, 0.10, sd.y);
  col += uSunColor * sunVis * (pow(s, 1400.0) * 4.6 + pow(s, 320.0) * 0.55 + pow(s, 24.0) * 0.26 + pow(s, 5.0) * 0.09);
  // moon disc at night
  float moonVis = (1.0 - dayMix) * (1.0 - duskMix) * (1.0 - uOvercast * 0.8) * smoothstep(-0.05, 0.12, sd.y);
  col += vec3(0.82, 0.88, 1.0) * moonVis * (pow(s, 1900.0) * 2.2 + pow(s, 260.0) * 0.28 + pow(s, 20.0) * 0.09);
  // clouds projected near horizon — heavier with overcast weather
  vec2 uv = dir.xz / (abs(dir.y) + 0.16);
  float c1 = fbm(uv * 1.25 + vec2(uTime * 0.004, 0.0));
  float c2 = fbm(uv * 3.1 + vec2(-uTime * 0.007, 1.7));
  float cloudThresh = mix(0.46, 0.16, clamp(uOvercast, 0.0, 1.0));
  float band = smoothstep(cloudThresh, cloudThresh + 0.28, c1 * 0.62 + c2 * 0.38);
  float mask = band * smoothstep(-0.01, 0.10, dir.y) * (1.0 - smoothstep(0.62, 0.96, dir.y));
  vec3 cloudCol = mix(mix(vec3(0.14, 0.07, 0.26), vec3(1.0, 0.47, 0.42), clamp(s * 1.7 + 0.22, 0.0, 1.0)), vec3(0.5, 0.54, 0.62) * (0.25 + dayMix * 0.8), clamp(uOvercast * 0.78, 0.0, 0.88));
  col = mix(col, cloudCol, mask * mix(0.72, 0.97, clamp(uOvercast, 0.0, 1.0)));
  col += uSunColor * mask * pow(s, 6.0) * 0.45 * sunVis;
  // high-altitude streaks
  float streak = smoothstep(0.58, 0.9, fbm(vec2(dir.x * 5.0 + uTime * 0.01, dir.z * 1.8))) * smoothstep(0.2, 0.4, dir.y) * (1.0 - smoothstep(0.55, 0.85, dir.y));
  col = mix(col, vec3(0.72, 0.38, 0.68), streak * 0.35 * (1.0 - uOvercast));
  // stars (night & clear-to-partly-cloudy only)
  vec2 sp = dir.xz / (dir.y + 0.45) * 210.0;
  float st = step(0.9975, hash(floor(sp))) * smoothstep(0.20, 0.62, dir.y);
  float starVis = (1.0 - clamp(uDay * 1.15, 0.0, 1.0)) * (1.0 - uOvercast * 0.88);
  col += vec3(0.92, 0.86, 1.0) * st * starVis * (0.55 + 0.45 * sin(uTime * 2.0 + hash(floor(sp)) * 20.0));
  // below horizon soft fill
  if (dir.y < 0.0) col = mix(col, mix(vec3(0.16, 0.08, 0.24), vec3(0.08, 0.11, 0.16), dayMix), smoothstep(0.0, -0.18, dir.y));
  gl_FragColor = vec4(col, 1.0);
}
`;

const WATER_VERT = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const WATER_FRAG = /* glsl */`
precision highp float;
varying vec3 vWorld;
uniform float uTime;
uniform float uDetail;
uniform float uWeather;
uniform float uStorm;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = vWorld.xz; // p.x = world X, p.y = world Z
  float shoreMix = smoothstep(-900.0, -280.0, p.x); // 0 far ocean, 1 at shore
  float waveAmp = 1.0 + uStorm * 1.15;
  float w1 = sin(p.x * 0.16 + p.y * 0.10 + uTime * 0.85 * (1.0 + uStorm * 0.5)) * 0.5 + 0.5;
  float w2 = sin(p.x * 0.48 - p.y * 0.31 + uTime * 1.55 * (1.0 + uStorm * 0.4)) * 0.5 + 0.5;
  float n = noise(p * 0.09 + vec2(uTime * 0.05, -uTime * 0.03));
  float ripple = sin(p.x * 1.35 + p.y * 2.55 + uTime * 2.2) * 0.5 + 0.5;
  vec3 farCol = vec3(0.27, 0.14, 0.42);
  vec3 midCol = vec3(0.075, 0.24, 0.42);
  vec3 shoreCol = vec3(0.045, 0.40, 0.47);
  vec3 col = mix(farCol, midCol, shoreMix);
  col = mix(col, shoreCol, shoreMix * shoreMix * 0.75);
  col *= mix(vec3(1.0), vec3(0.62, 0.68, 0.74), clamp(uWeather * 0.5, 0.0, 0.55));
  col += vec3(0.55, 0.34, 0.62) * waveAmp * (w1 * 0.15 + w2 * 0.08 + n * 0.10) * (0.35 + 0.65 * shoreMix);
  // horizon band reflects sunset
  float horiz = 1.0 - smoothstep(-1500.0, -320.0, p.x);
  col = mix(col, vec3(0.95, 0.46, 0.50), horiz * 0.42);
  // sun glitter path running from shore toward horizon near z≈0
  float width = 13.0 + abs(p.x + 300.0) * 0.16;
  float path = exp(-pow((p.y - 6.0) / width, 2.0));
  float glit = pow(max(0.0, sin(p.x * 1.05 + sin(p.y * 1.3 + uTime * 1.1) * 1.4 + uTime * 2.0)), 5.0) * (0.35 + 0.65 * ripple);
  float westness = 1.0 - smoothstep(-320.0, -286.0, p.x); // only west of shore
  col += vec3(1.0, 0.72, 0.40) * path * glit * 1.9 * westness * (0.6 + 0.4 * uDetail);
  col += vec3(1.0, 0.55, 0.38) * path * 0.22 * shoreMix * westness;
  // shoreline foam
  float edge = -275.2 + sin(p.y * 0.22 + uTime * 1.05) * 1.05 + sin(p.y * 0.79 - uTime * 0.65) * 0.42;
  float foam = smoothstep(2.5 + uStorm * 2.2, 0.0, abs(p.x - edge)) * (0.52 + 0.48 * sin(p.y * 0.9 + uTime * 1.7));
  float foam2 = smoothstep(1.2 + uStorm * 1.5, 0.0, abs(p.x - (edge + 3.4 + sin(p.y * 0.31 + uTime * 0.8) * 0.8))) * (0.35 + uStorm * 0.25);
  col = mix(col, vec3(0.98, 0.93, 0.94), clamp(foam + foam2, 0.0, 1.0) * 0.78);
  gl_FragColor = vec4(col, 1.0);
}
`;

function makeSkyMaterial(sunDir, time = 0) {
  const sd = new THREE.Vector3(...sunDir).normalize();
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    uniforms: {
      uTime: { value: time }, uSunDir: { value: sd },
      uSunColor: { value: new THREE.Color(1.0, 0.72, 0.38) },
      uDay: { value: 0.42 }, uOvercast: { value: 0.0 }, uSeasonTint: { value: 0.5 },
    },
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
  });
}

// --------------------------------------------------------------- Geometry helpers
function withUVScale(geo, w, h, d) {
  const uv = geo.attributes.uv, nor = geo.attributes.normal;
  const tileW = 17.6, tileH = 19.8;
  for (let i = 0; i < uv.count; i++) {
    const nx = nor.getX(i), ny = nor.getY(i);
    if (Math.abs(ny) > 0.5) {
      uv.setXY(i, uv.getX(i) * (w / 9.0), uv.getY(i) * (d / 9.0));
    } else {
      const faceW = Math.abs(nx) > 0.5 ? d : w;
      uv.setXY(i, uv.getX(i) * Math.max(0.42, faceW / tileW), uv.getY(i) * Math.max(0.42, h / tileH));
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function makeInstancedBoxes(items, material, { shadow = false, receive = false } = {}) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
  items.forEach((it, i) => {
    p.set(it.x, it.y, it.z);
    e.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ');
    q.setFromEuler(e);
    s.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (it.color !== undefined) { col.set(it.color); mesh.setColorAt(i, col); }
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = shadow; mesh.receiveShadow = receive; mesh.frustumCulled = false;
  return mesh;
}

function makePlaneTop(w, d, material, x, y, z) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

// Curved palm trunk (rings along a bend toward local +X)
function makePalmTrunkGeometry(height = 8.2, bend = 1.45, sides = 8, segs = 12) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const cx = bend * Math.pow(t, 1.7);
    const cy = height * t;
    const rad = 0.42 * (1 - 0.52 * t) + 0.18 * Math.pow(1 - t, 5);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      pos.push(cx + Math.cos(a) * rad, cy, Math.sin(a) * rad);
      uv.push(k / sides * 2, t * 5);
    }
  }
  const ring = sides + 1;
  for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) {
    const a = i * ring + k, b = a + 1, c = a + ring, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// One arching palm frond extending along local +Z; serrated edges + vertex colors
function makeFrondGeometry() {
  const segs = 12;
  const pos = [], col = [], idx = [];
  const cBase = new THREE.Color(0x14523b), cMid = new THREE.Color(0x2a9a58), cTip = new THREE.Color(0x9ed35e);
  const tmp = new THREE.Color();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * 3.85;
    const y = 0.62 * Math.sin(t * Math.PI * 0.62) - 1.45 * t * t;
    const taper = Math.pow(Math.sin(Math.min(1, t * 1.08) * Math.PI), 0.55) * (1 - 0.45 * t);
    const jag = (i % 2 === 0) ? 1.0 : 0.62;
    const w = (0.86 * taper + 0.03) * jag;
    pos.push(-w, y - 0.06 * jag, z, 0, y + 0.05, z, w, y - 0.06 * jag, z);
    if (t < 0.45) tmp.copy(cBase).lerp(cMid, t / 0.45);
    else tmp.copy(cMid).lerp(cTip, (t - 0.45) / 0.55);
    col.push(tmp.r, tmp.g, tmp.b, tmp.r * 1.15, tmp.g * 1.12, tmp.b, tmp.r, tmp.g, tmp.b);
    if (i < segs) {
      const base = i * 3, next = base + 3;
      idx.push(base, next, base + 1, base + 1, next, next + 1);
      idx.push(base + 1, next + 1, base + 2, base + 2, next + 1, next + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeBarkTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5c3b30'; g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 10) {
    g.fillStyle = 'rgba(30,16,14,0.55)'; g.fillRect(0, y, 64, 2.6);
    g.fillStyle = 'rgba(160,110,84,0.28)'; g.fillRect(0, y + 3, 64, 3);
  }
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(${30 + Math.random() * 20},${16 + Math.random() * 10},12,0.25)`;
    g.fillRect(Math.random() * 64, Math.random() * 128, 2, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ============================================================ createWorld
export function createWorld(renderer, scene, layout, qualityId = 'high') {
  const quality = QUALITY_PRESETS[qualityId] || QUALITY_PRESETS.high;
  const sunDir = new THREE.Vector3(...WORLD.SUN_DIR).normalize();
  const glowTex = makeGlowTexture();
  const poolTex = makeLightPoolTexture();
  const underTex = makeUnderbodyTexture();
  const asphaltTex = makeAsphaltTexture();
  const sidewalkTex = makeSidewalkTexture();
  const plankTex = makePlankTexture();
  const sandTex = makeSandTexture();
  const roofTex = makeRoofTexture();
  const facades = makeFacadeTextures();

  scene.background = new THREE.Color(0x2a1642);
  scene.fog = new THREE.FogExp2(0xd07898, quality.fogNear);

  // ---------- Environment map for metals & glass (PMREM from a tiny sunsetsky scene)
  let envRT = null;
  try {
    const envScene = new THREE.Scene();
    const envMat = makeSkyMaterial(WORLD.SUN_DIR, 0);
    envMat.side = THREE.BackSide;
    const envMesh = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), envMat);
    envScene.add(envMesh);
    // ground bounce
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(39, 24), new THREE.MeshBasicMaterial({ color: 0x3a2248, side: THREE.BackSide }));
    gnd.rotation.x = Math.PI / 2; gnd.position.y = -6; envScene.add(gnd);
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
    envMesh.geometry.dispose(); envMat.dispose(); gnd.geometry.dispose(); gnd.material.dispose();
  } catch (e) { /* environment reflections are an enhancement; continue without them */ }

  // ---------- Sky dome
  const skyMat = makeSkyMaterial(WORLD.SUN_DIR, 0);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);

  // ---------- Lights
  const hemi = new THREE.HemisphereLight(0xffc4ae, 0x34225c, 1.15);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffb072, 2.95);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  sunLight.shadow.camera.left = -62; sunLight.shadow.camera.right = 62;
  sunLight.shadow.camera.top = 62; sunLight.shadow.camera.bottom = -62;
  sunLight.shadow.camera.near = 20; sunLight.shadow.camera.far = 420;
  sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.45;
  scene.add(sunLight); scene.add(sunLight.target);
  const fill = new THREE.DirectionalLight(0x8a78ff, 0.68);
  fill.position.set(80, 60, 70);
  scene.add(fill);

  // ---------- Ocean
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    uniforms: { uTime: { value: 0 }, uDetail: { value: quality.water || 1 }, uWeather: { value: 0 }, uStorm: { value: 0 } },
    fog: false, toneMapped: false,
  });
  const waterGeo = new THREE.PlaneGeometry(3400, 3400, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(-900, -0.32, 0);
  scene.add(water);

  // ---------- City base asphalt
  const baseAsphalt = asphaltTex.clone(); baseAsphalt.needsUpdate = true; baseAsphalt.repeat.set(30, 24);
  const baseMat = new THREE.MeshStandardMaterial({ map: baseAsphalt, color: 0xd9d4ee, roughness: 0.9, metalness: 0.08, envMapIntensity: 0.4 });
  const roadBase = makePlaneTop(384, 324, baseMat, 0, 0, 0);
  scene.add(roadBase);

  // ---------- Slabs (sidewalk tops + curbs)
  const slabSideMat = new THREE.MeshStandardMaterial({ color: 0x9a94ad, roughness: 0.9, metalness: 0.05 });
  const sidewalkTop = sidewalkTex.clone(); sidewalkTop.needsUpdate = true; sidewalkTop.repeat.set(5.5, 5.5);
  const slabTopMat = new THREE.MeshStandardMaterial({ map: sidewalkTop, color: 0xf0eaff, roughness: 0.88, metalness: 0.05 });
  const slabGeo = new THREE.BoxGeometry(44, 0.15, 44);
  for (const b of layout.blocks) {
    const slab = new THREE.Mesh(slabGeo, [slabSideMat, slabSideMat, slabTopMat, slabSideMat, slabSideMat, slabSideMat]);
    slab.position.set(b.cx, 0.075, b.cz);
    slab.receiveShadow = true;
    scene.add(slab);
    // thin dark curb outline around the top for definition
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x4a4560, toneMapped: false });
    const eg = new THREE.BoxGeometry(44.3, 0.04, 44.3);
    const edge = new THREE.Mesh(eg, edgeMat);
    edge.position.set(b.cx, 0.02, b.cz);
    scene.add(edge);
    // (edge is a dark skirt at road level so the slab reads as a curb)
  }
  // outer perimeter sidewalks (north/south strips, east/west strips without overlaps)
  const outerTop = sidewalkTex.clone(); outerTop.needsUpdate = true; outerTop.repeat.set(1, 40);
  const outerTopMat = new THREE.MeshStandardMaterial({ map: outerTop, color: 0xe9e2f8, roughness: 0.9 });
  const outerNS = sidewalkTex.clone(); outerNS.needsUpdate = true; outerNS.repeat.set(48, 1);
  const outerNSMat = new THREE.MeshStandardMaterial({ map: outerNS, color: 0xe9e2f8, roughness: 0.9 });
  for (const z of [-160, 160]) {
    const strip = makePlaneTop(376, 4, outerNSMat, 0, 0.151, z); scene.add(strip);
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(376, 0.15, 4), slabSideMat); boxMesh.position.set(0, 0.075, z); scene.add(boxMesh);
  }
  for (const x of [-190, 190]) {
    const strip = makePlaneTop(4, 316, outerTopMat, x, 0.151, 0); scene.add(strip);
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 316), slabSideMat); boxMesh.position.set(x, 0.075, 0); scene.add(boxMesh);
  }

  // ---------- Boundary low walls (visual only; physics clamps at the same line)
  // East wall is intentionally left open: it is the gateway into the expanded DOWNTOWN DISTRICT (x 196..336).
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xbcb5cf, roughness: 0.8 });
  const wallNeon = [];
  for (const [x, z, sx, sz] of [[0, -162.3, 384, 0.4], [0, 162.3, 384, 0.4]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.85, sz), wallMat);
    m.position.set(x, 0.425, z); m.castShadow = false; m.receiveShadow = true; scene.add(m);
    if (sx > sz) wallNeon.push({ x, y: 0.9, z: z + (z > 0 ? -0.14 : 0.14), sx: sx, sy: 0.07, sz: 0.08, color: 0x27f4ff });
    else wallNeon.push({ x: x + (x > 0 ? -0.14 : 0.14), y: 0.9, z, sx: 0.08, sy: 0.07, sz: sz, color: 0xff4fa8 });
  }
  // boardwalk end rails
  for (const z of [-178.2, 178.2]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(20, 0.7, 0.28), wallMat);
    m.position.set(-202, 0.12 + 0.35, z); scene.add(m);
  }

  // ---------- Beach, boardwalk, pier ground
  const bw = WORLD.BOARDWALK;
  const boardwalkBox = new THREE.Mesh(new THREE.BoxGeometry(bw.x1 - bw.x0, bw.top, bw.z1 - bw.z0), new THREE.MeshStandardMaterial({ color: 0x4d2e26, roughness: 0.9 }));
  boardwalkBox.position.set((bw.x0 + bw.x1) / 2, bw.top / 2 - 0.001, 0);
  boardwalkBox.receiveShadow = true; scene.add(boardwalkBox);
  const plankTop = plankTex.clone(); plankTop.needsUpdate = true; plankTop.repeat.set(5, 89);
  const plankMat = new THREE.MeshStandardMaterial({ map: plankTop, color: 0xffe6d2, roughness: 0.82, metalness: 0.04 });
  scene.add(makePlaneTop(bw.x1 - bw.x0, bw.z1 - bw.z0, plankMat, (bw.x0 + bw.x1) / 2, bw.top + 0.004, 0));

  // sand
  const sandT = sandTex.clone(); sandT.needsUpdate = true; sandT.repeat.set(6.4, 38);
  const sandMat = new THREE.MeshStandardMaterial({ map: sandT, color: 0xffe4d8, roughness: 0.95, metalness: 0.0 });
  const sandMesh = makePlaneTop(64, 380, sandMat, -244, 0.012, 0);
  scene.add(sandMesh);
  // wet sand strip
  const wet = makePlaneTop(7, 380, new THREE.MeshBasicMaterial({ color: 0x9a5a72, transparent: true, opacity: 0.45, depthWrite: false }), -272.2, 0.02, 0);
  scene.add(wet);

  // pier (PIER 66)
  const pier = WORLD.PIER;
  const pierCenterX = (pier.x0 + pier.x1) / 2, pierLen = pier.x1 - pier.x0, pierW = pier.z1 - pier.z0;
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.28, pierW), new THREE.MeshStandardMaterial({ color: 0x4a2b26, roughness: 0.9 }));
  pierDeck.position.set(pierCenterX, pier.top - 0.14, 0); pierDeck.receiveShadow = true; pierDeck.castShadow = true; scene.add(pierDeck);
  const pierPlank = plankTex.clone(); pierPlank.needsUpdate = true; pierPlank.repeat.set(31, 2.4);
  scene.add(makePlaneTop(pierLen, pierW, new THREE.MeshStandardMaterial({ map: pierPlank, color: 0xffe3cf, roughness: 0.8 }), pierCenterX, pier.top + 0.004, 0));
  // pilings
  const pilingItems = [];
  for (let x = pier.x0 + 4; x <= pier.x1 - 2; x += 11) for (const z of [-3.95, 3.95]) pilingItems.push({ x, y: -0.4, z, sx: 0.55, sy: 1.8, sz: 0.55, color: 0x3a2320 });
  const pilingMesh = makeInstancedBoxes(pilingItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  scene.add(pilingMesh);
  // pier railings (posts + top rails)
  const railWood = new THREE.MeshStandardMaterial({ color: 0xf3e6dc, roughness: 0.7 });
  const railItems = [];
  for (let x = pier.x0 + 3; x <= pier.x1 - 1; x += 5.5) for (const z of [-4.36, 4.36]) railItems.push({ x, y: pier.top + 0.55, z, sx: 0.12, sy: 1.1, sz: 0.12 });
  scene.add(makeInstancedBoxes(railItems, railWood, { shadow: false }));
  for (const z of [-4.36, 4.36]) {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(pierLen - 1.5, 0.11, 0.16), railWood);
    topBar.position.set(pierCenterX, pier.top + 1.08, z); scene.add(topBar);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(pierLen - 1.5, 0.07, 0.1), railWood);
    midBar.position.set(pierCenterX, pier.top + 0.6, z); scene.add(midBar);
  }
  // pier kiosk
  const kiosk = new THREE.Group();
  const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 3.6), new THREE.MeshStandardMaterial({ color: 0x24365a, roughness: 0.55, metalness: 0.2 }));
  kioskBody.position.y = pier.top + 1.5; kioskBody.castShadow = true; kiosk.add(kioskBody);
  const kioskRoof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 1.5, 4), new THREE.MeshStandardMaterial({ color: 0xff5f9e, roughness: 0.5 }));
  kioskRoof.rotation.y = Math.PI / 4; kioskRoof.position.y = pier.top + 3.75; kiosk.add(kioskRoof);
  const kioskWin = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xffe0a6, toneMapped: false }));
  kioskWin.position.set(2.21, pier.top + 1.55, 0); kioskWin.rotation.y = Math.PI / 2; kiosk.add(kioskWin);
  const kioskSignTex = makeSignTexture('PIER 66', 0x27f4ff, { width: 512, height: 128, fontPx: 64 });
  const kioskSign = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), new THREE.MeshBasicMaterial({ map: kioskSignTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  kioskSign.position.set(2.26, pier.top + 2.72, 0); kioskSign.rotation.y = Math.PI / 2; kiosk.add(kioskSign);
  kiosk.position.set(-331.5, 0, 0); scene.add(kiosk);

  // ---------- Road markings (instanced)
  const planeXZ = new THREE.PlaneGeometry(1, 1); planeXZ.rotateX(-Math.PI / 2);
  const yellowItems = [], whiteItems = [];
  // center dashed lines
  for (let xi = 0; xi < WORLD.XS.length; xi++) {
    const x = WORLD.XS[xi];
    for (let z = -156; z <= 156; z += 5.6) {
      if (WORLD.ZS.some((zc) => Math.abs(z - zc) < 10.8)) continue;
      yellowItems.push({ x, y: WORLD.ROAD_MARK_Y, z, sx: 0.16, sy: 1, sz: 2.5 });
    }
  }
  for (let zj = 0; zj < WORLD.ZS.length; zj++) {
    const z = WORLD.ZS[zj];
    for (let x = -187; x <= 187; x += 5.6) {
      if (WORLD.XS.some((xc) => Math.abs(x - xc) < 10.8)) continue;
      yellowItems.push({ x, y: WORLD.ROAD_MARK_Y, z, sx: 2.5, sy: 1, sz: 0.16 });
    }
  }
  // crosswalks around each intersection
  for (const xc of WORLD.XS) for (const zc of WORLD.ZS) {
    // north & south legs: stripes run along z, spread across x
    for (const zOff of [-9.75, 9.75]) {
      for (let k = -4.5; k <= 4.5; k += 1.5) whiteItems.push({ x: xc + k, y: WORLD.ROAD_MARK_Y + 0.002, z: zc + zOff, sx: 0.62, sy: 1, sz: 2.15 });
    }
    // west & east legs: stripes run along x, spread across z
    for (const xOff of [-9.75, 9.75]) {
      for (let k = -4.5; k <= 4.5; k += 1.5) whiteItems.push({ x: xc + xOff, y: WORLD.ROAD_MARK_Y + 0.002, z: zc + k, sx: 2.15, sy: 1, sz: 0.62 });
    }
  }
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffcc66, toneMapped: false, transparent: true, opacity: 0.9 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf0e9f2, toneMapped: false, transparent: true, opacity: 0.86 });
  {
    const mesh = new THREE.InstancedMesh(planeXZ, yellowMat, yellowItems.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    yellowItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
  }
  {
    const mesh = new THREE.InstancedMesh(planeXZ, whiteMat, whiteItems.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    whiteItems.forEach((it, i) => { p.set(it.x, it.y, it.z); s.set(it.sx, it.sy, it.sz); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
  }

  // ---------- Garage lot (asphalt + bay lines)
  const gb = layout.blocks.find((b) => b.i === WORLD.GARAGE_BLOCK.i && b.j === WORLD.GARAGE_BLOCK.j);
  {
    const lotT = asphaltTex.clone(); lotT.needsUpdate = true; lotT.repeat.set(3.2, 3.2);
    const lotMat = new THREE.MeshStandardMaterial({ map: lotT, color: 0xc2c0d8, roughness: 0.9 });
    scene.add(makePlaneTop(36, 36, lotMat, (gb.interior.x0 + gb.interior.x1) / 2, 0.157, (gb.interior.z0 + gb.interior.z1) / 2));
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffd65c, toneMapped: false });
    const lineG = new THREE.BoxGeometry(1, 0.015, 1);
    const lineDefs = [
      { x: 14, y: 0.18, z: 6.5, sx: 0.14, sy: 1, sz: 15.2 },
      { x: 24, y: 0.18, z: 6.5, sx: 0.14, sy: 1, sz: 15.2 },
      { x: 32, y: 0.18, z: 6.5, sx: 0.14, sy: 1, sz: 15.2 },
      { x: 23, y: 0.18, z: -1.1, sx: 18, sy: 1, sz: 0.14 },
      { x: 23, y: 0.18, z: 14.1, sx: 18, sy: 1, sz: 0.14 },
      { x: 23, y: 0.18, z: 6.5, sx: 18, sy: 1, sz: 0.12 },
    ];
    for (const l of lineDefs) {
      const m = new THREE.Mesh(lineG, lineMat); m.position.set(l.x, l.y, l.z); m.scale.set(l.sx, l.sy, l.sz); scene.add(m);
    }
  }

  // ---------- Buildings
  const styleMats = {};
  const GLASSY = new Set(['glassTeal', 'glassPurple', 'glassBlue', 'glassRose', 'darkObsidian', 'midnightBlue']);
  for (const [id, t] of Object.entries(facades)) {
    styleMats[id] = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 1.15,
      roughness: GLASSY.has(id) ? 0.3 : 0.62, metalness: GLASSY.has(id) ? 0.55 : 0.12, envMapIntensity: 0.85,
    });
  }
  roofTex.repeat.set(1, 1);
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0xb9b6d0, roughness: 0.95, metalness: 0.1 });
  const neonItems = [];
  const roofDetailItems = [];
  const signMats = [];
  let signDraw = 0;

  for (const b of layout.buildings) {
    const styleId = b.isGarage ? 'darkObsidian' : (styleMats[b.style] ? b.style : 'glassTeal');
    const geo = withUVScale(new THREE.BoxGeometry(b.w, b.h, b.d), b.w, b.h, b.d);
    const mesh = new THREE.Mesh(geo, [styleMats[styleId], styleMats[styleId], roofMat, roofMat, styleMats[styleId], styleMats[styleId]]);
    mesh.position.set(b.x, b.baseY + b.h / 2, b.z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);

    // Roof detail blocks
    if (b.h > 12 && !b.isGarage) {
      const rw = Math.min(b.w * 0.36, 4.6), rd = Math.min(b.d * 0.32, 4.2), rh = 0.9 + ((signDraw * 37) % 10) / 10 * 1.4;
      roofDetailItems.push({ x: b.x + (b.w * 0.16), y: b.baseY + b.h + rh / 2, z: b.z - b.d * 0.12, sx: rw, sy: rh, sz: rd, color: 0x8b87a8 });
    }
    // Neon crown for towers / some hotels
    if (b.crown) {
      const y = b.baseY + b.h + 0.12;
      const t = 0.17;
      neonItems.push({ x: b.x, y, z: b.z - b.d / 2, sx: b.w + 0.25, sy: t, sz: t, color: b.neonColor });
      neonItems.push({ x: b.x, y, z: b.z + b.d / 2, sx: b.w + 0.25, sy: t, sz: t, color: b.neonColor });
      neonItems.push({ x: b.x - b.w / 2, y, z: b.z, sx: t, sy: t, sz: b.d + 0.25, color: b.neonColor });
      neonItems.push({ x: b.x + b.w / 2, y, z: b.z, sx: t, sy: t, sz: b.d + 0.25, color: b.neonColor });
    }
    // vertical neon fin on outward face (deco hotels & some towers)
    if (!b.isGarage && (b.crown || b.style.startsWith('deco') || b.style === 'pinkHotel') && b.face) {
      const color = b.neonColor;
      if (b.face === 'w' || b.face === 'e') {
        const fx = b.face === 'w' ? b.x - b.w / 2 - 0.02 : b.x + b.w / 2 + 0.02;
        neonItems.push({ x: fx, y: b.baseY + b.h / 2 + 0.5, z: b.z - b.d / 2 + 0.3, sx: 0.12, sy: b.h - 1.5, sz: 0.12, color });
      } else {
        const fz = b.face === 'n' ? b.z - b.d / 2 - 0.02 : b.z + b.d / 2 + 0.02;
        neonItems.push({ x: b.x + b.w / 2 - 0.3, y: b.baseY + b.h / 2 + 0.5, z: fz, sx: 0.12, sy: b.h - 1.5, sz: 0.12, color });
      }
    }
    // antenna
    if (b.antenna) {
      const ah = 4 + (signDraw % 4) * 1.3;
      roofDetailItems.push({ x: b.x - b.w * 0.18, y: b.baseY + b.h + ah / 2, z: b.z + b.d * 0.14, sx: 0.12, sy: ah, sz: 0.12, color: 0x9aa2c8 });
    }

    // Neon sign plane on outward face
    if (b.sign) {
      const color = b.neonColor;
      const sWidth = Math.min(b.signWidth || 8, b.w * 0.8);
      const sHeight = sWidth / 4.0;
      const tex = makeSignTexture(b.sign, color, { width: 512, height: 128, fontPx: b.sign.length > 9 ? 54 : 66 });
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      signMats.push(mat);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sWidth, sHeight), mat);
      let y = b.baseY + Math.max(4.8, b.h - sHeight * 0.85 - 0.7);
      if (b.isGarage) y = b.baseY + 6.2;
      if (b.face === 'w') { sign.position.set(b.x - b.w / 2 - 0.09, y, b.z); sign.rotation.y = -Math.PI / 2; }
      else if (b.face === 'e') { sign.position.set(b.x + b.w / 2 + 0.09, y, b.z); sign.rotation.y = Math.PI / 2; }
      else if (b.face === 'n') { sign.position.set(b.x, y, b.z - b.d / 2 - 0.09); sign.rotation.y = Math.PI; }
      else { sign.position.set(b.x, y, b.z + b.d / 2 + 0.09); sign.rotation.y = 0; }
      sign.renderOrder = 3;
      scene.add(sign);
    }
    if (b.isGarage) {
      const doorTex = makeGarageDoorTexture();
      const door = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.3), new THREE.MeshBasicMaterial({ map: doorTex, toneMapped: false }));
      door.position.set(b.x - b.w / 2 - 0.07, b.baseY + 2.2, b.z + 0.8); door.rotation.y = -Math.PI / 2;
      scene.add(door);
      // garage roof neon frame
      const y = b.baseY + b.h + 0.12;
      neonItems.push({ x: b.x, y, z: b.z - b.d / 2, sx: b.w + 0.3, sy: 0.2, sz: 0.2, color: 0x27f4ff });
      neonItems.push({ x: b.x, y, z: b.z + b.d / 2, sx: b.w + 0.3, sy: 0.2, sz: 0.2, color: 0x27f4ff });
      neonItems.push({ x: b.x - b.w / 2, y, z: b.z, sx: 0.2, sy: 0.2, sz: b.d + 0.3, color: 0xff4fa8 });
      neonItems.push({ x: b.x + b.w / 2, y, z: b.z, sx: 0.2, sy: 0.2, sz: b.d + 0.3, color: 0xff4fa8 });
    }
    signDraw++;
  }
  // boundary neon strips
  for (const n of wallNeon) neonItems.push(n);
  const neonMesh = makeInstancedBoxes(neonItems, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  scene.add(neonMesh);
  const roofDetails = makeInstancedBoxes(roofDetailItems, new THREE.MeshStandardMaterial({ color: 0x8c88a8, roughness: 0.85, metalness: 0.25 }), { shadow: false });
  scene.add(roofDetails);

  // ---------- Streetlights (instanced poles, arms, heads, pools, glow points)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262a40, roughness: 0.55, metalness: 0.65, envMapIntensity: 0.7 });
  const poleGeo = new THREE.CylinderGeometry(0.13, 0.2, 6.4, 8);
  const baseGeo = new THREE.CylinderGeometry(0.3, 0.38, 0.55, 8);
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 1);
  const headGeo = new THREE.BoxGeometry(0.62, 0.14, 0.3);
  const dirVec = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  const nLights = layout.streetlights.length;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, nLights);
  const bases = new THREE.InstancedMesh(baseGeo, poleMat, nLights);
  const arms = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ color: 0x262a40, roughness: 0.55, metalness: 0.65 }), nLights);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), nLights);
  const pools = new THREE.InstancedMesh(planeXZ.clone(), new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), nLights + layout.boardwalkLamps.length);
  const glowPositions = [], glowColors = [];
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p4 = new THREE.Vector3(), s4 = new THREE.Vector3(), c4 = new THREE.Color();
  layout.streetlights.forEach((L, i) => {
    const [dx, dz] = dirVec[L.dir];
    const baseY = L.baseY;
    p4.set(L.x, baseY + 3.2, L.z); q4.identity(); s4.set(1, 1, 1); m4.compose(p4, q4, s4); poles.setMatrixAt(i, m4);
    p4.set(L.x, baseY + 0.275, L.z); m4.compose(p4, q4, s4); bases.setMatrixAt(i, m4);
    const ry = Math.atan2(dx, dz);
    p4.set(L.x + dx * 1.25, baseY + 6.28, L.z + dz * 1.25); q4.setFromEuler(new THREE.Euler(0, ry, 0)); s4.set(1, 1, 2.55); m4.compose(p4, q4, s4); arms.setMatrixAt(i, m4);
    p4.set(L.x + dx * 2.4, baseY + 6.2, L.z + dz * 2.4); q4.identity(); s4.set(1, 1, 1); m4.compose(p4, q4, s4); heads.setMatrixAt(i, m4);
    c4.set(L.color); heads.setColorAt(i, c4);
    // ground light pool on the road
    p4.set(L.x + dx * 2.4, 0.045, L.z + dz * 2.4); q4.identity(); s4.set(11, 1, 11); m4.compose(p4, q4, s4); pools.setMatrixAt(i, m4); pools.setColorAt(i, c4);
    glowPositions.push(L.x + dx * 2.4, baseY + 6.12, L.z + dz * 2.4);
    glowColors.push(c4.r, c4.g, c4.b);
  });
  poles.instanceMatrix.needsUpdate = true; bases.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; pools.instanceMatrix.needsUpdate = true;
  heads.instanceColor.needsUpdate = true; pools.instanceColor.needsUpdate = true;
  poles.castShadow = false; poles.frustumCulled = false; bases.frustumCulled = false; arms.frustumCulled = false; heads.frustumCulled = false; pools.frustumCulled = false;
  pools.renderOrder = 2;
  scene.add(poles, bases, arms, heads, pools);

  // Boardwalk neon lamps (art-deco posts)
  const bwLamps = layout.boardwalkLamps;
  const bwPole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 4.4, 8), poleMat, bwLamps.length);
  const bwBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.4, 0.45, 8), poleMat, bwLamps.length);
  const bwBulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bwLamps.length);
  bwLamps.forEach((L, i) => {
    p4.set(L.x, L.baseY + 2.2, L.z); q4.identity(); s4.set(1, 1, 1); m4.compose(p4, q4, s4); bwPole.setMatrixAt(i, m4);
    p4.set(L.x, L.baseY + 0.225, L.z); m4.compose(p4, q4, s4); bwBase.setMatrixAt(i, m4);
    p4.set(L.x, L.baseY + 4.65, L.z); m4.compose(p4, q4, s4); bwBulb.setMatrixAt(i, m4);
    c4.set(L.color); bwBulb.setColorAt(i, c4);
    p4.set(L.x, L.baseY + 0.035, L.z); s4.set(7.5, 1, 7.5); m4.compose(p4, q4, s4);
    pools.setMatrixAt(nLights + i, m4); pools.setColorAt(nLights + i, c4);
    glowPositions.push(L.x, L.baseY + 4.65, L.z); glowColors.push(c4.r, c4.g, c4.b);
  });
  bwPole.instanceMatrix.needsUpdate = true; bwBase.instanceMatrix.needsUpdate = true; bwBulb.instanceMatrix.needsUpdate = true; bwBulb.instanceColor.needsUpdate = true;
  pools.instanceMatrix.needsUpdate = true; pools.instanceColor.needsUpdate = true;
  bwPole.frustumCulled = false; bwBase.frustumCulled = false; bwBulb.frustumCulled = false;
  scene.add(bwPole, bwBase, bwBulb);

  // Glow halo points
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPositions, 3));
  glowGeo.setAttribute('color', new THREE.Float32BufferAttribute(glowColors, 3));
  const glowMat = new THREE.PointsMaterial({
    map: glowTex, size: 5.6, sizeAttenuation: true, transparent: true, opacity: 0.78,
    blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false,
  });
  const glowPoints = new THREE.Points(glowGeo, glowMat);
  glowPoints.frustumCulled = false; glowPoints.renderOrder = 4;
  scene.add(glowPoints);

  // ---------- Palms (instanced trunks + fronds)
  const palmTrunkGeo = makePalmTrunkGeometry(8.2, 1.45, 8, 12);
  const barkTex = makeBarkTexture();
  const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0xc9a68f, roughness: 0.9, metalness: 0.02 });
  const trunkMesh = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, layout.palms.length);
  const frondGeo = makeFrondGeometry();
  const frondMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide, color: 0xd9ffd2 });
  // wind sway (weather / tropical storm) — vertex displacement driven by world.update
  frondMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.uniforms.uWind = { value: 0.25 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n  float wPh = uTime * 1.7 + instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.11;\n  float wS = smoothstep(0.1, 3.9, position.z);\n  transformed.x += sin(wPh + position.z * 0.6) * uWind * 0.36 * wS;\n  transformed.y += cos(wPh * 0.8 + position.z * 0.5) * uWind * 0.13 * wS;\n#endif');
    frondMat.userData.shader = shader;
  };
  frondMat.needsUpdate = true;
  const FRONDS_PER = 11;
  const frondMesh = new THREE.InstancedMesh(frondGeo, frondMat, layout.palms.length * FRONDS_PER);
  const dq = new THREE.Quaternion(), dq2 = new THREE.Quaternion(), eul = new THREE.Euler();
  let fi = 0;
  layout.palms.forEach((P, pi) => {
    const s = P.scale;
    const rotY = Math.PI + (((pi * 1.71) % 1) - 0.5) * 0.85; // lean toward the ocean with variation
    p4.set(P.x, P.baseY, P.z); eul.set(0, rotY, 0); q4.setFromEuler(eul); s4.set(s, s, s);
    m4.compose(p4, q4, s4); trunkMesh.setMatrixAt(pi, m4);
    // top of trunk in world coords
    const topLocal = new THREE.Vector3(1.45, 8.2, 0).multiplyScalar(s).applyEuler(eul);
    const top = new THREE.Vector3(P.x + topLocal.x, P.baseY + topLocal.y, P.z + topLocal.z);
    for (let k = 0; k < FRONDS_PER; k++) {
      const ang = rotY + k * (Math.PI * 2 / 6) + (k >= 6 ? Math.PI / 6 : 0);
      const layer = k < 5 ? 0 : (k < 9 ? 1 : 2);
      const tilt = layer === 0 ? -0.42 + (k % 2) * 0.12 : layer === 1 ? 0.02 + (k % 2) * 0.12 : 0.36 + (k % 2) * 0.1;
      const fScale = s * (layer === 0 ? 0.88 : layer === 1 ? 1.0 : 0.78) * (0.9 + ((pi * 3 + k * 5) % 10) * 0.02);
      p4.copy(top);
      eul.set(tilt, ang, 0, 'YXZ'); q4.setFromEuler(eul); s4.set(fScale, fScale, fScale);
      m4.compose(p4, q4, s4); frondMesh.setMatrixAt(fi++, m4);
    }
  });
  trunkMesh.instanceMatrix.needsUpdate = true; frondMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.castShadow = true; frondMesh.castShadow = true;
  trunkMesh.frustumCulled = false; frondMesh.frustumCulled = false;
  scene.add(trunkMesh, frondMesh);

  // ---------- Benches (instanced slats + frames)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb86c4c, roughness: 0.78, metalness: 0.02 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x2a2c40, roughness: 0.5, metalness: 0.7, envMapIntensity: 0.7 });
  const seatItems = [], backItems = [], frameItems = [];
  for (const B of layout.benches) {
    const y = B.baseY;
    // seat slats (4) along z, spread in x
    for (let s = 0; s < 4; s++) seatItems.push({ x: B.x - 0.19 + s * 0.128, y: y + 0.46, z: B.z, sx: 0.105, sy: 0.055, sz: 2.15 });
    // back slats (3) along z at east edge, leaning slightly
    for (let s = 0; s < 3; s++) backItems.push({ x: B.x + 0.275 + s * 0.02, y: y + 0.64 + s * 0.145, z: B.z, sx: 0.055, sy: 0.12, sz: 2.15, rz: -0.13 });
    // legs + back uprights at z ±0.92
    for (const dz of [-0.92, 0.92]) {
      frameItems.push({ x: B.x, y: y + 0.23, z: B.z + dz, sx: 0.5, sy: 0.46, sz: 0.07 });
      frameItems.push({ x: B.x + 0.3, y: y + 0.68, z: B.z + dz, sx: 0.07, sy: 0.62, sz: 0.07, rz: -0.13 });
      frameItems.push({ x: B.x - 0.05, y: y + 0.66, z: B.z + dz, sx: 0.56, sy: 0.055, sz: 0.07 });
    }
  }
  scene.add(makeInstancedBoxes(seatItems, woodMat, { shadow: false }), makeInstancedBoxes(backItems, woodMat, { shadow: false }), makeInstancedBoxes(frameItems, metalMat, { shadow: false }));

  // ---------- Lifeguard towers
  for (const T of layout.lifeguards) {
    const g = new THREE.Group();
    const bodyCol = T.color;
    const legMat = new THREE.MeshStandardMaterial({ color: 0xf0e6e0, roughness: 0.75 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.55 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0xfdf3ea, roughness: 0.6 });
    for (const sx of [-1.3, 1.3]) for (const sz of [-1.3, 1.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 0.22), legMat);
      leg.position.set(sx, 1.05, sz); leg.castShadow = true; g.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 3.6), legMat); deck.position.y = 2.15; deck.castShadow = true; g.add(deck);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.0, 2.7), cabinMat); cabin.position.set(0.15, 3.25, 0); cabin.castShadow = true; g.add(cabin);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.22, 2.76), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })); band.position.set(0.15, 2.95, 0); g.add(band);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.35, 4), roofM); roof.rotation.y = Math.PI / 4; roof.position.set(0.15, 4.9, 0); roof.castShadow = true; g.add(roof);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), new THREE.MeshBasicMaterial({ color: 0xffdf9c, toneMapped: false }));
    win.position.set(0.15, 3.4, -1.36); win.rotation.y = Math.PI; g.add(win);
    const win2 = win.clone(); win2.position.set(-1.21, 3.4, 0); win2.rotation.y = -Math.PI / 2; g.add(win2);
    // ramp toward boardwalk (east +x? beach is west, boardwalk east) — angled plank
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.1), legMat);
    ramp.position.set(2.4, 1.05, 0.9); ramp.rotation.z = -0.72; ramp.castShadow = true; g.add(ramp);
    // railings
    for (const z of [-1.75, 1.75]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 0.1), legMat); rail.position.set(0, 3.0, z); g.add(rail);
      for (let x = -1.7; x <= 1.7; x += 1.13) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), legMat); post.position.set(x, 2.62, z); g.add(post); }
    }
    g.position.set(T.x, 0.015, T.z);
    g.rotation.y = T.rot; // face ocean side (-x) with cabin window
    scene.add(g);
  }

  // ---------- Extra ocean/horizon dressing: a couple of distant boats? (skip — pure geometry)
  // Distant skyline silhouettes on the far horizon? Skyline is our own towers.

  // ---------- Title/menu pointer & quality state
  let currentQuality = qualityId;
  let envState = {
    skyDir: sunDir.clone(), skyColor: new THREE.Color(1.0, 0.72, 0.38), day: 0.42, overcast: 0.0, seasonTint: 0.5,
    sunIntensity: 2.95, sunColor: new THREE.Color(0xffb072), hemiSky: new THREE.Color(0xffc4ae), hemiGround: new THREE.Color(0x34225c),
    hemiIntensity: 1.15, fillIntensity: 0.68, fillColor: new THREE.Color(0x8a78ff), fogColor: new THREE.Color(0xd07898), fogDensity: quality.fogNear,
    wetness: 0.0, wind: 0.25, night: 0.0, waterWeather: 0.0, storm: 0.0, glowScale: 1.0, exposure: 1.16,
  };
  function applyQuality(qId) {
    const q = QUALITY_PRESETS[qId]; if (!q) return;
    currentQuality = q.id;
    envState.fogDensity = q.fogNear;
    scene.fog.density = envState.fogDensity;
    waterMat.uniforms.uDetail.value = q.water || 1;
    glowMat.opacity = 0.78 * q.glow * envState.glowScale;
    glowMat.size = 5.6;
    sunLight.castShadow = q.shadows;
    if (q.shadows) {
      if (sunLight.shadow.mapSize.x !== q.shadowSize) {
        sunLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      }
    }
    hemi.intensity = (q.id === 'low' ? 1.3 : 1.15) * envState.hemiIntensity;
    renderer.shadowMap.enabled = q.shadows;
    renderer.shadowMap.needsUpdate = true;
  }
  function applyEnv(next = {}) {
    Object.assign(envState, next);
    if (next.skyDir) envState.skyDir = next.skyDir.clone().normalize();
    if (next.sunColor) envState.sunColor = next.sunColor.clone();
    if (next.hemiSky) envState.hemiSky = next.hemiSky.clone();
    if (next.hemiGround) envState.hemiGround = next.hemiGround.clone();
    if (next.fillColor) envState.fillColor = next.fillColor.clone();
    if (next.fogColor) envState.fogColor = next.fogColor.clone();
    const q = QUALITY_PRESETS[currentQuality] || QUALITY_PRESETS.high;
    skyMat.uniforms.uSunDir.value.copy(envState.skyDir).normalize();
    skyMat.uniforms.uSunColor.value.copy(envState.skyColor);
    skyMat.uniforms.uDay.value = envState.day;
    skyMat.uniforms.uOvercast.value = envState.overcast;
    skyMat.uniforms.uSeasonTint.value = envState.seasonTint;
    sunLight.intensity = envState.sunIntensity;
    sunLight.color.copy(envState.sunColor);
    hemi.color.copy(envState.hemiSky);
    hemi.groundColor.copy(envState.hemiGround);
    hemi.intensity = (q.id === 'low' ? 1.3 : 1.15) * envState.hemiIntensity;
    fill.intensity = envState.fillIntensity;
    fill.color.copy(envState.fillColor);
    scene.fog.color.copy(envState.fogColor);
    scene.fog.density = envState.fogDensity;
    renderer.toneMappingExposure = envState.exposure;
    // wet asphalt reflections
    baseMat.roughness = 0.90 - envState.wetness * 0.72;
    baseMat.metalness = 0.08 + envState.wetness * 0.62;
    baseMat.color.setRGB(0.85 - envState.wetness * 0.14, 0.83 - envState.wetness * 0.12, 0.93 - envState.wetness * 0.10);
    baseMat.envMapIntensity = 0.4 + envState.wetness * 1.4;
    // window/neon glow at night & overcast
    const night = envState.night;
    for (const id in styleMats) {
      const m = styleMats[id];
      m.emissiveIntensity = 0.22 + night * 1.45 + envState.overcast * 0.12;
      m.envMapIntensity = (GLASSY.has(id) ? 0.85 : 0.35) + envState.wetness * 0.35;
    }
    waterMat.uniforms.uWeather.value = envState.waterWeather;
    waterMat.uniforms.uStorm.value = envState.storm;
    glowMat.opacity = 0.42 * q.glow * envState.glowScale + 0.48 * q.glow * envState.glowScale * night;
    if (frondMat.userData.shader) {
      frondMat.userData.shader.uniforms.uWind.value = envState.wind;
      frondMat.userData.shader.uniforms.uTime.value = 0;
    }
  }
  applyQuality(qualityId);
  applyEnv({});

  const focus = new THREE.Vector3();
  function update(dt, time, focusPos) {
    skyMat.uniforms.uTime.value = time;
    waterMat.uniforms.uTime.value = time;
    if (frondMat.userData.shader) {
      frondMat.userData.shader.uniforms.uTime.value = time;
      frondMat.userData.shader.uniforms.uWind.value = envState.wind;
    }
    if (focusPos) focus.copy(focusPos);
    const sd = envState.skyDir;
    sunLight.position.set(focus.x + sd.x * 170, Math.max(40, sd.y * 170 + 62), focus.z + sd.z * 170);
    sunLight.target.position.set(focus.x, 0, focus.z);
    sunLight.target.updateMatrixWorld();
    // subtle neon breathing on signs
    for (let i = 0; i < signMats.length; i++) signMats[i].color.setScalar(0.82 + 0.18 * Math.sin(time * 1.7 + i * 1.3));
  }

  return {
    sky, water, waterMat, sunLight, hemi, fill, glowPoints, glowTex, poolTex, underTex,
    styleMats, facades, roofMat, pavement: { asphaltTex, sidewalkTex }, baseMat, roadBase,
    signMats, neonMesh, applyQuality, applyEnv, update,
    get quality() { return currentQuality; },
    get envState() { return envState; },
    disposeEnv() { if (envRT) envRT.dispose(); },
  };
}
