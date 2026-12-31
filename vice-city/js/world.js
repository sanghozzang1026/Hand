// SUNSET VICE — world / scene construction (sky, ocean, city, props)
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, QUALITY_PRESETS } from './config.js';
import { groundHeight } from './layout.js';
import {
  makeAsphaltMaps, makeSidewalkMaps, makePlankMaps, makeSandTexture, makeRoofTexture,
  makeGlowTexture, makeLightPoolTexture, makeFacadeTextures, makeSignTexture, makeGarageDoorTexture,
  makeUnderbodyTexture, makeConeTexture, makeStreakTexture, makeCloudTexture, makeStorefrontTextures, applyVolumetricConeShader,
} from './textures.js?v=2.9.1';
import { createAtmosphere } from './atmosphere.js?v=2.9.1';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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
  // dusk / sunset palette (golden-hour signature look)
  vec3 dusk = mix(vec3(1.0, 0.50, 0.30), vec3(1.0, 0.30, 0.50), smoothstep(0.0, 0.12, h));
  dusk = mix(dusk, vec3(0.62, 0.19, 0.66), smoothstep(0.10, 0.34, h));
  dusk = mix(dusk, vec3(0.16, 0.09, 0.40), smoothstep(0.32, 0.64, h));
  dusk = mix(dusk, vec3(0.025, 0.02, 0.11), smoothstep(0.60, 0.97, h));
  // daytime Miami palette
  vec3 day = mix(vec3(0.72, 0.86, 0.97), vec3(0.36, 0.66, 0.94), smoothstep(0.0, 0.24, h));
  day = mix(day, vec3(0.13, 0.42, 0.84), smoothstep(0.22, 0.70, h));
  day = mix(day, vec3(0.045, 0.18, 0.52), smoothstep(0.68, 1.0, h));
  // nighttime palette
  vec3 night = mix(vec3(0.05, 0.06, 0.17), vec3(0.016, 0.026, 0.10), smoothstep(0.0, 0.3, h));
  night = mix(night, vec3(0.005, 0.009, 0.045), smoothstep(0.3, 0.95, h));
  float dayMix = smoothstep(0.38, 0.82, uDay);
  float duskMix = (1.0 - dayMix) * smoothstep(0.02, 0.40, uDay);
  vec3 col = mix(night, dusk, duskMix);
  col = mix(col, day, dayMix);
  // subtle seasonal warmth (subtropical: never snow)
  col = mix(col, col * vec3(1.04, 1.0, 0.94), uSeasonTint * 0.25 * dayMix);
  vec3 sd = normalize(uSunDir);
  float s = max(dot(dir, sd), 0.0);
  float sunVis = (1.0 - uOvercast * 0.88) * smoothstep(-0.05, 0.10, sd.y);
  // overcast / storm desaturation (applied before the glow layers so sun still punches haze)
  vec3 gray = mix(vec3(0.05, 0.058, 0.082), vec3(0.40, 0.45, 0.53), dayMix);
  col = mix(col, gray, clamp(uOvercast * 0.84, 0.0, 0.9));
  // atmospheric horizon band around the sun azimuth (golden hour scattering)
  float horizonBand = exp(-pow((h - 0.015) / 0.085, 2.0));
  float azGlow = pow(max(dot(normalize(vec2(dir.x, dir.z) + vec2(1e-4)), normalize(sd.xz + vec2(1e-4))), 0.0), 3.0);
  col += uSunColor * horizonBand * (0.10 + 0.42 * azGlow) * sunVis * (0.35 + 0.65 * (1.0 - dayMix));
  // sun disc + tight corona + wide golden haze
  col += uSunColor * sunVis * (pow(s, 1600.0) * 5.2 + pow(s, 300.0) * 0.62 + pow(s, 26.0) * 0.30 + pow(s, 5.0) * 0.11);
  // moon disc at night
  float moonVis = (1.0 - dayMix) * (1.0 - duskMix) * (1.0 - uOvercast * 0.8) * smoothstep(-0.05, 0.12, sd.y);
  col += vec3(0.82, 0.88, 1.0) * moonVis * (pow(s, 1900.0) * 2.4 + pow(s, 260.0) * 0.30 + pow(s, 20.0) * 0.09);
  // ---- billowy cumulus deck (domain-warped fbm, sunlit tops / shaded bellies)
  vec2 uv = dir.xz / (abs(dir.y) + 0.14);
  float ct = uTime * 0.006;
  vec2 warp = vec2(fbm(uv * 0.65 + vec2(ct, 0.0)), fbm(uv * 0.65 + vec2(5.2, 1.3 - ct)));
  float base = fbm(uv * 1.05 + warp * 0.85 + vec2(ct * 0.6, 0.0));
  float detail = fbm(uv * 3.2 + warp * 1.6 + vec2(-ct, 2.1));
  float billow = base * 0.68 + detail * 0.32;
  float cloudThresh = mix(0.50, 0.22, clamp(uOvercast, 0.0, 1.0));
  float band = smoothstep(cloudThresh, cloudThresh + 0.20, billow);
  float mask = band * smoothstep(-0.015, 0.07, dir.y) * (1.0 - smoothstep(0.58, 0.94, dir.y));
  float thick = smoothstep(cloudThresh, cloudThresh + 0.42, billow);
  vec3 cloudLit = mix(vec3(1.0, 0.73, 0.58), vec3(1.0, 0.98, 0.96), dayMix);
  cloudLit = mix(vec3(0.13, 0.14, 0.27), cloudLit, clamp(dayMix * 1.25 + duskMix * 0.55, 0.0, 1.0));
  vec3 cloudShade = cloudLit * 0.58 + vec3(0.06, 0.05, 0.12);
  vec3 cloudCol = mix(cloudLit, cloudShade, thick * 0.72);
  cloudCol += uSunColor * pow(s, 7.0) * 0.95 * sunVis; // silver lining near the sun
  cloudCol = mix(cloudCol, vec3(0.36, 0.39, 0.46) * (0.30 + 0.70 * dayMix), clamp(uOvercast * 0.82, 0.0, 0.86));
  float cloudAlpha = mask * mix(0.80, 0.98, clamp(uOvercast, 0.0, 1.0));
  col = mix(col, cloudCol, cloudAlpha);
  // high-altitude cirrus streaks
  float streak = smoothstep(0.56, 0.88, fbm(vec2(dir.x * 4.6 + uTime * 0.009, dir.z * 1.5 + 2.3))) * smoothstep(0.14, 0.34, dir.y) * (1.0 - smoothstep(0.55, 0.86, dir.y));
  vec3 cirrusCol = mix(vec3(1.0, 0.62, 0.66), vec3(0.96, 0.84, 0.94), dayMix);
  cirrusCol = mix(vec3(0.10, 0.12, 0.24), cirrusCol, clamp(dayMix * 1.2 + duskMix * 0.6, 0.0, 1.0));
  col = mix(col, cirrusCol, streak * 0.34 * (1.0 - uOvercast * 0.85));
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
uniform sampler2D uReflTex;
uniform mat4 uReflMatrix;
uniform float uReflStrength;
uniform float uReflDistort;
uniform float uReflReady;
uniform vec3 uReflTint;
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
  // ---- v2.7 planar reflection (ocean mirror RT): wave-normal distortion + fresnel blend ----
  float reflW = 0.0;
  if (uReflReady > 0.5 && uReflStrength > 0.01) {
    float tR = uTime;
    float dist = length(cameraPosition - vWorld);
    // distance LOD: high-frequency wavelets fade out far away so grazing grazing reflections don't alias into lace
    float f2 = exp(-dist * 0.0032), f3 = exp(-dist * 0.013), f4 = exp(-dist * 0.007);
    float c1 = cos(p.x * 0.16 + p.y * 0.10 + tR * 0.85 * (1.0 + uStorm * 0.5));
    float c2 = cos(p.x * 0.48 - p.y * 0.31 + tR * 1.55 * (1.0 + uStorm * 0.4));
    float c3 = cos(p.x * 1.35 + p.y * 2.55 + tR * 2.2);
    float c4 = cos(p.x * 0.31 + p.y * 0.47 + tR * 0.62);
    // analytic slope of the wave field (x,z) → perturbed water normal
    vec2 slope = vec2(c1 * 0.080 + c2 * 0.240 * f2 + c3 * 0.162 * f3 + c4 * 0.109 * f4,
                      c1 * 0.050 - c2 * 0.155 * f2 + c3 * 0.306 * f3 + c4 * 0.165 * f4) * waveAmp;
    vec3 Vw = normalize(cameraPosition - vWorld);
    // fresnel uses the SMOOTH surface normal plus a gentle wave modulation (prevents harsh banding at grazing angles)
    float ndvS = clamp(Vw.y, 0.0, 1.0);
    float waveMod = clamp(-(slope.x * Vw.x + slope.y * Vw.z) * 0.9, -0.22, 0.22);
    float fres = 0.04 + 0.96 * pow(1.0 - clamp(ndvS + waveMod * 0.07, 0.0, 1.0), 4.6);
    vec4 proj = uReflMatrix * vec4(vWorld, 1.0);
    vec2 ruv = proj.xy / max(proj.w, 1e-4);
    vec2 dUv = slope * (uReflDistort * 2.6 / max(8.0, dist * 0.085));
    // two-tap smear along the wave slope: ripples break the mirror image into soft wobbling bands
    vec3 refl = texture2D(uReflTex, clamp(ruv + dUv, 0.002, 0.998)).rgb * 0.68
              + texture2D(uReflTex, clamp(ruv + dUv * 2.2, 0.002, 0.998)).rgb * 0.32;
    // fade the reflection where the projected uv falls outside the mirror target
    vec2 edge = smoothstep(vec2(0.0), vec2(0.025), ruv) * (1.0 - smoothstep(vec2(0.975), vec2(1.0), ruv));
    refl *= edge.x * edge.y;
    // linear HDR RT → ACES-ish filmic + gamma so it sits in the same display space as the hand-authored sea colours
    refl = max(refl * uReflTint, 0.0);
    refl = (refl * (2.51 * refl + 0.03)) / (refl * (2.43 * refl + 0.59) + 0.14);
    refl = pow(clamp(refl, 0.0, 1.0), vec3(1.0 / 2.2));
    reflW = clamp(fres * uReflStrength, 0.0, 0.96) * edge.x * edge.y;
    col = mix(col, refl, reflW);
  }
  // horizon band reflects sunset (skip where the real reflection already paints the horizon)
  float horiz = 1.0 - smoothstep(-1500.0, -320.0, p.x);
  col = mix(col, vec3(0.95, 0.46, 0.50), horiz * 0.42 * (1.0 - reflW * 0.88));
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
export function createWorld(renderer, scene, layout, qualityId = 'high', camera = null) {
  const quality = QUALITY_PRESETS[qualityId] || QUALITY_PRESETS.high;
  const sunDir = new THREE.Vector3(...WORLD.SUN_DIR).normalize();
  const glowTex = makeGlowTexture();
  const poolTex = makeLightPoolTexture();
  const underTex = makeUnderbodyTexture();
  const asphaltMaps = makeAsphaltMaps();
  const asphaltTex = asphaltMaps.map, asphaltDetail = asphaltMaps.detail, asphaltDetailWet = asphaltMaps.detailWet;
  const sidewalkMaps = makeSidewalkMaps();
  const sidewalkTex = sidewalkMaps.map, sidewalkDetail = sidewalkMaps.detail;
  const plankMaps = makePlankMaps();
  const plankTex = plankMaps.map, plankDetail = plankMaps.detail;
  const sandTex = makeSandTexture();
  const roofTex = makeRoofTexture();
  const facades = makeFacadeTextures();
  const coneTex = makeConeTexture();
  const streakTex = makeStreakTexture();
  const storeTex = makeStorefrontTextures();
  const cloudTex = [makeCloudTexture(1), makeCloudTexture(2), makeCloudTexture(3)];

  scene.background = new THREE.Color(0x2a1642);
  scene.fog = new THREE.FogExp2(0xd07898, quality.fogNear);

  // ---------- Sky dome
  const skyMat = makeSkyMaterial(WORLD.SUN_DIR, 0);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);

  // ---------- Dynamic environment reflections (PMREM re-baked from the live sky, throttled)
  let envRT = null, pmrem = null, envDirty = true, lastEnvBakeMs = -1e9, envBakeCount = 0;
  let envBakedSig = '', envWantedSig = '';
  function envSignature() {
    const u = skyMat.uniforms;
    const q1 = (v) => Math.round(v * 20) / 20, q2 = (v) => Math.round(v * 40) / 40;
    return [q2(u.uSunDir.value.x), q2(u.uSunDir.value.y), q2(u.uSunDir.value.z), q2(u.uDay.value), q2(u.uOvercast.value), q1(u.uSeasonTint.value), q2(u.uSunColor.value.r), q2(u.uSunColor.value.g), q2(u.uSunColor.value.b)].join(',');
  }
  const envScene = new THREE.Scene();
  const envSkyMat = makeSkyMaterial(WORLD.SUN_DIR, 0);
  envSkyMat.side = THREE.BackSide; envSkyMat.depthWrite = false; envSkyMat.toneMapped = false;
  const envSkyMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), envSkyMat);
  envScene.add(envSkyMesh);
  const envGroundMat = new THREE.MeshBasicMaterial({ color: 0x241c38, side: THREE.DoubleSide });
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(49.5, 28), envGroundMat);
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -4.6; envScene.add(envGround);
  const envCityMat = new THREE.MeshBasicMaterial({ color: 0x5a2e66, side: THREE.BackSide });
  const envCity = new THREE.Mesh(new THREE.CylinderGeometry(47, 47, 6.0, 28, 1, true), envCityMat);
  envCity.position.y = 1.4; envScene.add(envCity);
  const _tmpColA = new THREE.Color(), _tmpColB = new THREE.Color();
  function bakeEnvMap() {
    try {
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      const su = skyMat.uniforms;
      envSkyMat.uniforms.uSunDir.value.copy(su.uSunDir.value);
      envSkyMat.uniforms.uSunColor.value.copy(su.uSunColor.value);
      envSkyMat.uniforms.uDay.value = su.uDay.value;
      envSkyMat.uniforms.uOvercast.value = su.uOvercast.value;
      envSkyMat.uniforms.uSeasonTint.value = su.uSeasonTint.value;
      envSkyMat.uniforms.uTime.value = su.uTime.value;
      // ground bounce follows hemisphere / sky colour; city glow ring follows the fog + neon at night
      envGroundMat.color.copy(envState.hemiGround).lerp(envState.skyColor, 0.10).multiplyScalar(0.62 + 0.18 * (1 - envState.night));
      envCityMat.color.copy(envState.fogColor).lerp(_tmpColA.setHex(0xff5fa8), 0.22 + envState.night * 0.30).multiplyScalar(0.5 + envState.night * 0.55);
      const rt = pmrem.fromScene(envScene, 0.035);
      if (envRT) envRT.dispose();
      envRT = rt; scene.environment = rt.texture;
      envBakeCount++; envDirty = false; envBakedSig = envSignature(); lastEnvBakeMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      return true;
    } catch (e) { envDirty = false; return false; }
  }

  // ---------- Lights (key sun + hemisphere + cool fill + sunset/night rim for silhouette contrast)
  const hemi = new THREE.HemisphereLight(0xffc4ae, 0x34225c, 1.15);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffb072, 2.95);
  sunLight.castShadow = true;
  // v2.7 shadow mapping: tight orthographic frustum that follows the player, high-res depth map per preset
  sunLight.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  const _shadowCfg = { half: quality.shadowHalf || 64 };
  function applyShadowFrustum(half) {
    _shadowCfg.half = half;
    const c = sunLight.shadow.camera;
    c.left = -half; c.right = half;
    c.top = half * 1.95; c.bottom = -half * 1.15; // headroom so low-sun tower shadows stay inside the map
    c.near = 36; c.far = 430;
    c.updateProjectionMatrix();
    sunLight.shadow.bias = -0.00035; sunLight.shadow.normalBias = 0.42; // no acne stripes, no peter-panning
  }
  applyShadowFrustum(_shadowCfg.half);
  scene.add(sunLight); scene.add(sunLight.target);
  const fill = new THREE.DirectionalLight(0x8a78ff, 0.68);
  fill.position.set(80, 60, 70);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xff7fc0, 0.0);
  scene.add(rim); scene.add(rim.target);

  // ---------- Ocean
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    uniforms: { uTime: { value: 0 }, uDetail: { value: quality.water || 1 }, uWeather: { value: 0 }, uStorm: { value: 0 },
      uReflTex: { value: null }, uReflMatrix: { value: new THREE.Matrix4() }, uReflStrength: { value: 0 }, uReflDistort: { value: 0.016 }, uReflReady: { value: 0 }, uReflTint: { value: new THREE.Color(1, 1, 1) } },
    fog: false, toneMapped: false,
  });
  const waterGeo = new THREE.PlaneGeometry(3400, 3400, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.set(-900, -0.32, 0);
  water.userData.mirrorSelf = true;
  scene.add(water);

  // ---------- v2.7 atmosphere: HDRI sky + planar reflections + sun god rays
  const atmo = createAtmosphere({ scene, renderer, camera, layout, qualityId, waterMat, sunDir });

  // ---------- City base asphalt (PBR: grain, cracks, tar patches, manholes + puddle roughness patches)
  const baseAsphalt = asphaltTex.clone(); baseAsphalt.needsUpdate = true; baseAsphalt.repeat.set(30, 24);
  const baseAsphaltDetail = asphaltDetail.clone(); baseAsphaltDetail.needsUpdate = true; baseAsphaltDetail.repeat.set(30, 24);
  const baseAsphaltWet = asphaltDetailWet.clone(); baseAsphaltWet.needsUpdate = true; baseAsphaltWet.repeat.set(30, 24);
  const baseMat = new THREE.MeshStandardMaterial({
    map: baseAsphalt, color: 0xd9d4ee, roughness: 1.0, metalness: 1.0,
    bumpMap: baseAsphaltDetail, bumpScale: 1.05, roughnessMap: baseAsphaltDetail, metalnessMap: baseAsphaltDetail,
    envMapIntensity: 0.42,
  });
  const roadBase = makePlaneTop(384, 324, baseMat, 0, 0, 0);
  scene.add(roadBase);

  // ---------- Slabs (sidewalk tops + curbs) — PBR tile texture with joints & per-tile roughness
  const slabSideMat = new THREE.MeshStandardMaterial({ color: 0x8a849e, roughness: 0.86, metalness: 0.05, envMapIntensity: 0.45 });
  function makeWalkMaterial(rx, ry) {
    const t = sidewalkTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    const d = sidewalkDetail.clone(); d.needsUpdate = true; d.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({
      map: t, color: 0xece6f6, roughness: 1.0, metalness: 1.0,
      bumpMap: d, bumpScale: 0.62, roughnessMap: d, metalnessMap: d, envMapIntensity: 0.55,
    });
  }
  const slabTopMat = makeWalkMaterial(5.5, 5.5);
  const walkMats = [slabTopMat];
  const slabGeo = new THREE.BoxGeometry(44, 0.15, 44);
  // curb highlight strip material (thin lighter lip on top of the curb edge)
  const curbLipMat = new THREE.MeshStandardMaterial({ color: 0xb9b3cf, roughness: 0.8, metalness: 0.04 });
  const curbLipGeo = new THREE.BoxGeometry(44.36, 0.035, 44.36);
  for (const b of layout.blocks) {
    const slab = new THREE.Mesh(slabGeo, [slabSideMat, slabSideMat, slabTopMat, slabSideMat, slabSideMat, slabSideMat]);
    slab.position.set(b.cx, 0.075, b.cz);
    slab.receiveShadow = true;
    scene.add(slab);
    // curb: dark skirt at road level + thin lighter lip so the slab reads as a raised stone curb
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x2c2840, toneMapped: false });
    const eg = new THREE.BoxGeometry(44.3, 0.04, 44.3);
    const edge = new THREE.Mesh(eg, edgeMat);
    edge.position.set(b.cx, 0.02, b.cz);
    scene.add(edge);
    const lip = new THREE.Mesh(curbLipGeo, curbLipMat);
    lip.position.set(b.cx, 0.148, b.cz);
    scene.add(lip);
  }
  // outer perimeter sidewalks (north/south strips, east/west strips without overlaps)
  const outerTopMat = makeWalkMaterial(1, 40);
  const outerNSMat = makeWalkMaterial(48, 1);
  walkMats.push(outerTopMat, outerNSMat);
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
  const plankTopDetail = plankDetail.clone(); plankTopDetail.needsUpdate = true; plankTopDetail.repeat.set(5, 89);
  const plankMat = new THREE.MeshStandardMaterial({
    map: plankTop, color: 0xffe6d2, roughness: 1.0, metalness: 1.0,
    bumpMap: plankTopDetail, bumpScale: 0.55, roughnessMap: plankTopDetail, metalnessMap: plankTopDetail, envMapIntensity: 0.85,
  });
  scene.add(makePlaneTop(bw.x1 - bw.x0, bw.z1 - bw.z0, plankMat, (bw.x0 + bw.x1) / 2, bw.top + 0.004, 0));

  // sand
  const sandT = sandTex.clone(); sandT.needsUpdate = true; sandT.repeat.set(6.4, 38);
  const sandMat = new THREE.MeshStandardMaterial({ map: sandT, color: 0xffe4d8, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.34, bumpMap: sandT, bumpScale: 0.18 });
  const sandMesh = makePlaneTop(64, 380, sandMat, -244, 0.012, 0);
  scene.add(sandMesh);
  // wet sand strip (glossy tide line)
  const wet = makePlaneTop(7, 380, new THREE.MeshStandardMaterial({ color: 0x9a5a72, roughness: 0.28, metalness: 0.25, envMapIntensity: 1.1, transparent: true, opacity: 0.55, depthWrite: false }), -272.2, 0.02, 0);
  scene.add(wet);

  // pier (PIER 66)
  const pier = WORLD.PIER;
  const pierCenterX = (pier.x0 + pier.x1) / 2, pierLen = pier.x1 - pier.x0, pierW = pier.z1 - pier.z0;
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.28, pierW), new THREE.MeshStandardMaterial({ color: 0x4a2b26, roughness: 0.9 }));
  pierDeck.position.set(pierCenterX, pier.top - 0.14, 0); pierDeck.receiveShadow = true; pierDeck.castShadow = true; scene.add(pierDeck);
  const pierPlank = plankTex.clone(); pierPlank.needsUpdate = true; pierPlank.repeat.set(31, 2.4);
  const pierPlankDetail = plankDetail.clone(); pierPlankDetail.needsUpdate = true; pierPlankDetail.repeat.set(31, 2.4);
  scene.add(makePlaneTop(pierLen, pierW, new THREE.MeshStandardMaterial({
    map: pierPlank, color: 0xffe3cf, roughness: 1.0, metalness: 1.0,
    bumpMap: pierPlankDetail, bumpScale: 0.5, roughnessMap: pierPlankDetail, metalnessMap: pierPlankDetail, envMapIntensity: 0.8,
  }), pierCenterX, pier.top + 0.004, 0));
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
    const lotD = asphaltDetail.clone(); lotD.needsUpdate = true; lotD.repeat.set(3.2, 3.2);
    const lotMat = new THREE.MeshStandardMaterial({ map: lotT, color: 0xc2c0d8, roughness: 1.0, metalness: 1.0, bumpMap: lotD, bumpScale: 0.8, roughnessMap: lotD, metalnessMap: lotD, envMapIntensity: 0.6 });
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

  // ---------- Buildings (PBR curtain-wall / deco / brick facades + parapets, beacons, storefronts)
  const styleMats = {};
  const GLASSY = new Set(['glassTeal', 'glassPurple', 'glassBlue', 'glassRose', 'darkObsidian', 'midnightBlue']);
  for (const [id, t] of Object.entries(facades)) {
    styleMats[id] = new THREE.MeshStandardMaterial({
      map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 1.0,
      bumpMap: t.detail, bumpScale: GLASSY.has(id) ? 0.55 : 0.5,
      roughnessMap: t.detail, roughness: 1.0, metalnessMap: t.detail, metalness: 1.0,
      envMapIntensity: GLASSY.has(id) ? 1.35 : 0.55,
    });
  }
  roofTex.repeat.set(1, 1);
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, color: 0xb9b6d0, roughness: 0.95, metalness: 0.1 });
  const neonItems = [];
  const roofDetailItems = [];
  const signMats = [];
  const storeItems = [], awningItems = [];
  const beaconPos = [], beaconCol = [];
  const neonGlowPos = [], neonGlowCol = [];
  const streakItems = [];
  const AWNING_COLORS = [0xd9435a, 0x2aa7a0, 0xf2a93b, 0x7e57c2, 0x2d7bd1];
  const bc4 = new THREE.Color();
  let signDraw = 0;

  for (const b of layout.buildings) {
    const styleId = b.isGarage ? 'darkObsidian' : (styleMats[b.style] ? b.style : 'glassTeal');
    const geo = withUVScale(new THREE.BoxGeometry(b.w, b.h, b.d), b.w, b.h, b.d);
    const mesh = new THREE.Mesh(geo, [styleMats[styleId], styleMats[styleId], roofMat, roofMat, styleMats[styleId], styleMats[styleId]]);
    mesh.position.set(b.x, b.baseY + b.h / 2, b.z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);

    // Roof detail blocks + rooftop parapet rim (reads as a real roofline from the street)
    if (b.h > 12 && !b.isGarage) {
      const rw = Math.min(b.w * 0.36, 4.6), rd = Math.min(b.d * 0.32, 4.2), rh = 0.9 + ((signDraw * 37) % 10) / 10 * 1.4;
      roofDetailItems.push({ x: b.x + (b.w * 0.16), y: b.baseY + b.h + rh / 2, z: b.z - b.d * 0.12, sx: rw, sy: rh, sz: rd, color: 0x8b87a8 });
    }
    if (!b.isGarage && b.h > 7) {
      const pt = 0.34, ph = 0.52, py = b.baseY + b.h + ph / 2;
      roofDetailItems.push({ x: b.x, y: py, z: b.z - b.d / 2 + pt / 2, sx: b.w + 0.08, sy: ph, sz: pt, color: 0x7c789e });
      roofDetailItems.push({ x: b.x, y: py, z: b.z + b.d / 2 - pt / 2, sx: b.w + 0.08, sy: ph, sz: pt, color: 0x7c789e });
      roofDetailItems.push({ x: b.x - b.w / 2 + pt / 2, y: py, z: b.z, sx: pt, sy: ph, sz: b.d - pt * 2, color: 0x6f6b92 });
      roofDetailItems.push({ x: b.x + b.w / 2 - pt / 2, y: py, z: b.z, sx: pt, sy: ph, sz: b.d - pt * 2, color: 0x6f6b92 });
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
      beaconPos.push(b.x - b.w * 0.18, b.baseY + b.h + ah + 0.18, b.z + b.d * 0.14);
      beaconCol.push(1.0, 0.16, 0.18);
    } else if (!b.isGarage && b.h > 20) {
      beaconPos.push(b.x + b.w * 0.22, b.baseY + b.h + 0.95, b.z - b.d * 0.2);
      beaconCol.push(1.0, 0.16, 0.18);
    }
    // neon halo points for crowns (glowing corners in the dark)
    if (b.crown) {
      const yc = b.baseY + b.h + 0.15;
      for (const [cx2, cz2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        neonGlowPos.push(b.x + cx2 * b.w / 2, yc, b.z + cz2 * b.d / 2);
        bc4.set(b.neonColor); neonGlowCol.push(bc4.r, bc4.g, bc4.b);
      }
    }

    // ground-floor storefront strip + awning (street-level life)
    if (!b.isGarage) {
      const face = b.face || ['w', 'e', 'n', 's'][signDraw % 4];
      const isWE = face === 'w' || face === 'e';
      const nx = face === 'w' ? -1 : face === 'e' ? 1 : 0;
      const nz = face === 'n' ? -1 : face === 's' ? 1 : 0;
      const ry = face === 'w' ? -Math.PI / 2 : face === 'e' ? Math.PI / 2 : face === 'n' ? Math.PI : 0;
      const fx = isWE ? b.x + nx * (b.w / 2 + 0.05) : b.x;
      const fz = isWE ? b.z : b.z + nz * (b.d / 2 + 0.05);
      const faceW = isWE ? b.d : b.w;
      const storeW = Math.max(3.5, faceW * 0.94);
      if (b.h > 6) {
        storeItems.push({ x: fx + nx * 0.01, y: b.baseY + 1.72, z: fz + nz * 0.01, sx: storeW, sy: 3.05, sz: 1, ry });
        if (signDraw % 3 !== 1) {
          awningItems.push({ x: fx + nx * 0.52, y: b.baseY + 3.52, z: fz + nz * 0.52, sx: isWE ? 0.95 : storeW * 0.97, sy: 0.13, sz: isWE ? storeW * 0.97 : 0.95, color: AWNING_COLORS[signDraw % AWNING_COLORS.length] });
        }
      }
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
      // neon halo glow behind the sign + wet-road reflection streak on the street
      neonGlowPos.push(sign.position.x + (b.face === 'w' ? -0.2 : b.face === 'e' ? 0.2 : 0), y, sign.position.z + (b.face === 'n' ? -0.2 : b.face === 's' ? 0.2 : 0));
      bc4.set(color); neonGlowCol.push(bc4.r, bc4.g, bc4.b);
      if (!b.isGarage) {
        const nX = b.face === 'w' ? -1 : b.face === 'e' ? 1 : 0;
        const nZ = b.face === 'n' ? -1 : b.face === 's' ? 1 : 0;
        const off = (b.face === 'w' || b.face === 'e' ? b.w : b.d) / 2 + 4.6;
        streakItems.push({ x: b.x + nX * off, y: 0.058, z: b.z + nZ * off, rot: Math.atan2(nX, nZ), sx: 2.5, sz: 10.5, color });
      }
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
  const roofDetails = makeInstancedBoxes(roofDetailItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.2, envMapIntensity: 0.6 }), { shadow: false });
  scene.add(roofDetails);

  // storefront strips (one instanced draw call) + awnings
  const storeMat = new THREE.MeshStandardMaterial({
    map: storeTex.map, emissiveMap: storeTex.emissive, emissive: 0xffffff, emissiveIntensity: 0.6,
    color: 0xffffff, roughness: 0.48, metalness: 0.12, envMapIntensity: 0.9,
  });
  let storeMesh = null;
  if (storeItems.length) {
    storeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), storeMat, storeItems.length);
    const mS = new THREE.Matrix4(), qS = new THREE.Quaternion(), eS = new THREE.Euler(), pS = new THREE.Vector3(), sS = new THREE.Vector3();
    storeItems.forEach((it, i) => {
      pS.set(it.x, it.y, it.z); eS.set(0, it.ry, 0); qS.setFromEuler(eS); sS.set(it.sx, it.sy, 1);
      mS.compose(pS, qS, sS); storeMesh.setMatrixAt(i, mS);
    });
    storeMesh.instanceMatrix.needsUpdate = true; storeMesh.frustumCulled = false;
    scene.add(storeMesh);
  }
  if (awningItems.length) {
    const awnMesh = makeInstancedBoxes(awningItems, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.06, envMapIntensity: 0.6 }), { shadow: false });
    scene.add(awnMesh);
  }
  // rooftop aviation beacons (blinking red)
  let beaconMat = null, beaconPoints = null;
  if (beaconPos.length) {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(beaconPos, 3));
    bg.setAttribute('color', new THREE.Float32BufferAttribute(beaconCol, 3));
    beaconMat = new THREE.PointsMaterial({ map: glowTex, size: 3.4, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false, fog: false });
    beaconPoints = new THREE.Points(bg, beaconMat); beaconPoints.frustumCulled = false; beaconPoints.renderOrder = 6;
    scene.add(beaconPoints);
  }
  // neon crown / sign halo points
  let neonGlowMat = null, neonGlowPoints = null;
  if (neonGlowPos.length) {
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(neonGlowPos, 3));
    ng.setAttribute('color', new THREE.Float32BufferAttribute(neonGlowCol, 3));
    neonGlowMat = new THREE.PointsMaterial({ map: glowTex, size: 11.5, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, toneMapped: false, fog: false });
    neonGlowPoints = new THREE.Points(ng, neonGlowMat); neonGlowPoints.frustumCulled = false; neonGlowPoints.renderOrder = 5;
    scene.add(neonGlowPoints);
  }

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
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffffff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  // volumetric additive light cones (soft aura at night / rain)
  const coneGeo = new THREE.CylinderGeometry(0.06, 1.0, 1.0, 12, 1, true);
  coneGeo.translate(0, -0.5, 0);
  // v2.6 volumetric pillar: additive alpha gradient + view-angle rim fade shader (soft silhouette edges)
  const coneMat = new THREE.MeshBasicMaterial({ map: coneTex, color: 0xffe7c0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  applyVolumetricConeShader(coneMat);
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, nLights + layout.boardwalkLamps.length);
  cones.visible = false;
  const pools = new THREE.InstancedMesh(planeXZ.clone(), poolMat, nLights + layout.boardwalkLamps.length);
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
    // volumetric cone hanging from the lamp head
    p4.set(L.x + dx * 2.4, baseY + 6.16, L.z + dz * 2.4); q4.identity(); s4.set(2.9, 6.05, 2.9); m4.compose(p4, q4, s4); cones.setMatrixAt(i, m4); cones.setColorAt(i, c4);
    // wet-road light streak reflection
    streakItems.push({ x: L.x + dx * 7.4, y: 0.056, z: L.z + dz * 7.4, rot: Math.atan2(dx, dz), sx: 1.9, sz: 9.8, color: L.color });
    glowPositions.push(L.x + dx * 2.4, baseY + 6.12, L.z + dz * 2.4);
    glowColors.push(c4.r, c4.g, c4.b);
  });
  poles.instanceMatrix.needsUpdate = true; bases.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true; pools.instanceMatrix.needsUpdate = true;
  heads.instanceColor.needsUpdate = true; pools.instanceColor.needsUpdate = true; cones.instanceMatrix.needsUpdate = true; if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
  poles.castShadow = true; poles.frustumCulled = false; // v2.7: ocean-drive lamp posts cast alongside downtown lamps bases.frustumCulled = false; arms.frustumCulled = false; heads.frustumCulled = false; pools.frustumCulled = false; cones.frustumCulled = false;
  pools.renderOrder = 2; cones.renderOrder = 4;
  scene.add(poles, bases, arms, heads, pools, cones);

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
    p4.set(L.x, L.baseY + 4.52, L.z); s4.set(1.5, 4.15, 1.5); m4.compose(p4, q4, s4); cones.setMatrixAt(nLights + i, m4); cones.setColorAt(nLights + i, c4);
    streakItems.push({ x: L.x - 4.2, y: 0.146, z: L.z, rot: Math.PI / 2, sx: 1.5, sz: 7.2, color: L.color });
    glowPositions.push(L.x, L.baseY + 4.65, L.z); glowColors.push(c4.r, c4.g, c4.b);
  });
  bwPole.instanceMatrix.needsUpdate = true; bwBase.instanceMatrix.needsUpdate = true; bwBulb.instanceMatrix.needsUpdate = true; bwBulb.instanceColor.needsUpdate = true;
  pools.instanceMatrix.needsUpdate = true; pools.instanceColor.needsUpdate = true; cones.instanceMatrix.needsUpdate = true; if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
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
  // wide soft bloom halo layer on top of the lamp points
  const glowHaloMat = glowMat.clone();
  glowHaloMat.size = 13.5; glowHaloMat.opacity = 0.18;
  const glowHalo = new THREE.Points(glowGeo, glowHaloMat);
  glowHalo.frustumCulled = false; glowHalo.renderOrder = 4;
  scene.add(glowHalo);

  // wet-road reflection streaks (streetlights + neon signs) — additive, wetness × night driven
  let streakMat = null, streaks = null;
  if (streakItems.length) {
    streakMat = new THREE.MeshBasicMaterial({ map: streakTex, color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    streaks = new THREE.InstancedMesh(planeXZ.clone(), streakMat, streakItems.length);
    const mI = new THREE.Matrix4(), qI = new THREE.Quaternion(), eI = new THREE.Euler(), pI = new THREE.Vector3(), sI = new THREE.Vector3(), cI = new THREE.Color();
    streakItems.forEach((it, i) => {
      pI.set(it.x, it.y, it.z); eI.set(0, it.rot, 0); qI.setFromEuler(eI); sI.set(it.sx, 1, it.sz);
      mI.compose(pI, qI, sI); streaks.setMatrixAt(i, mI); cI.set(it.color); streaks.setColorAt(i, cI);
    });
    streaks.instanceMatrix.needsUpdate = true; if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    streaks.frustumCulled = false; streaks.renderOrder = 3; streaks.visible = false;
    scene.add(streaks);
  }

  // sun/moon glow disc sprite + drifting cumulus cloud deck
  const sunSpriteMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffc07a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const sunSprite = new THREE.Sprite(sunSpriteMat);
  sunSprite.scale.set(240, 240, 1); sunSprite.renderOrder = -9; sunSprite.frustumCulled = false; scene.add(sunSprite);
  const cloudMats = cloudTex.map((tx) => new THREE.SpriteMaterial({ map: tx, color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, depthTest: true, toneMapped: false, fog: false }));
  const cloudGroup = new THREE.Group(); cloudGroup.name = 'cloudDeck'; scene.add(cloudGroup);
  {
    let cs = 4242; const crnd = () => { cs = (cs * 1664525 + 1013904223) >>> 0; return cs / 4294967296; };
    const CN = 16;
    for (let i = 0; i < CN; i++) {
      const sp = new THREE.Sprite(cloudMats[i % cloudMats.length]);
      const ang = (i / CN) * Math.PI * 2 + (crnd() - 0.5) * 0.55;
      const rad = 360 + crnd() * 250;
      const y = 95 + crnd() * 175;
      sp.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      const w = 150 + crnd() * 220;
      sp.scale.set(w, w * (0.36 + crnd() * 0.14), 1);
      sp.renderOrder = -9;
      cloudGroup.add(sp);
    }
  }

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
    atmo.setQuality(qId);
    sunLight.castShadow = q.shadows;
    applyShadowFrustum(q.shadowHalf || 64);
    if (sunLight.shadow.mapSize.x !== q.shadowSize) {
      // re-allocate the depth target for the new preset resolution immediately (never leave shadow.map null while
      // shadow-casting programs are active — three only re-creates the map when it is null)
      const sh = sunLight.shadow;
      if (sh.map) { sh.map.dispose(); sh.map = null; }
      sh.mapSize.set(q.shadowSize, q.shadowSize);
      sh.map = new THREE.WebGLRenderTarget(q.shadowSize, q.shadowSize, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      sh.map.texture.name = sunLight.name + '.shadowMap';
      sh.camera.updateProjectionMatrix();
    }
    hemi.intensity = (q.id === 'low' ? 1.3 : 1.15) * envState.hemiIntensity;
    renderer.shadowMap.enabled = q.shadows;
    renderer.shadowMap.needsUpdate = true;
    applyEnv({});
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
    const night = envState.night, wet = envState.wetness;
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
    // sunset / night rim light from the anti-sun side for silhouette pop
    _tmpColA.copy(envState.fogColor).lerp(envState.skyColor, 0.55);
    if (night > 0.55) _tmpColA.lerp(_tmpColB.setHex(0x6fa8ff), 0.55);
    rim.color.copy(_tmpColA);
    rim.intensity = (0.20 + 0.42 * (1 - night)) * (1 - envState.overcast * 0.35) + night * 0.20;
    scene.fog.color.copy(envState.fogColor);
    scene.fog.density = envState.fogDensity;
    renderer.toneMappingExposure = envState.exposure;
    // ---- wet asphalt PBR: dry grain map ↔ wet mirror-puddle variant swap (roughness .82 / puddle .05)
    const wetMap = wet > 0.08 ? baseAsphaltWet : baseAsphaltDetail;
    if (baseMat.roughnessMap !== wetMap) { baseMat.roughnessMap = wetMap; baseMat.metalnessMap = wetMap; baseMat.bumpMap = wetMap; }
    baseMat.roughness = 1.0 - wet * 0.62;
    baseMat.metalness = 0.03 + wet * 0.68;
    baseMat.color.setRGB(0.85 - wet * 0.16, 0.83 - wet * 0.14, 0.93 - wet * 0.12);
    baseMat.bumpScale = 1.05 + wet * 0.22; // HDRI env + stronger height detail → crisp cracks & grain
    baseMat.envMapIntensity = 0.42 + wet * 1.95 + night * 0.10;
    for (const wm of walkMats) {
      wm.roughness = 1.0 - wet * 0.38;
      wm.metalness = 1.0 + wet * 2.2;
      wm.bumpScale = 0.62 + wet * 0.16;
      wm.envMapIntensity = 0.55 + wet * 0.9 + night * 0.10;
    }
    // ---- facade window & neon glow
    for (const id in styleMats) {
      const m = styleMats[id];
      m.emissiveIntensity = 0.30 + night * 1.75 + envState.overcast * 0.10;
      m.envMapIntensity = (GLASSY.has(id) ? 1.42 : 0.48) + wet * 0.50 + night * 0.16;
    }
    if (storeMat) { storeMat.emissiveIntensity = 0.10 + night * 1.45 + envState.overcast * 0.05; storeMat.envMapIntensity = 0.95 + wet * 0.45; }
    // ---- glow family (lamps, cones, neon halo, ground pools, wet streaks, clouds, sun disc)
    glowMat.size = 6.4;
    const lampVis = night > 0.03 || wet > 0.03;
    glowMat.opacity = (0.10 + 0.62 * night + 0.08 * wet) * q.glow * envState.glowScale;
    glowHaloMat.opacity = (0.26 * night + 0.06 * wet) * q.glow * envState.glowScale;
    glowHaloMat.size = 13.5;
    glowHalo.visible = lampVis && glowHaloMat.opacity > 0.02;
    if (neonGlowMat) neonGlowMat.opacity = (0.16 + night * 0.62 + envState.overcast * 0.06) * q.glow;
    poolMat.opacity = (0.05 + 0.50 * night) * q.glow * (0.8 + wet * 0.35);
    // v2.7: rain/fog scatter tuning — softer warm sodium pillars that bloom with wet haze
    const fogScatW = clamp01(envState.overcast * (0.35 + night * 0.65));
    coneMat.opacity = Math.min(0.52, (night * 0.32 + wet * (0.06 + night * 0.10) + fogScatW * (0.05 + night * 0.06))) * q.glow * envState.glowScale;
    coneMat.color.setRGB(1.0, 0.905 - fogScatW * 0.075, 0.755 - fogScatW * 0.17);
    cones.visible = lampVis && coneMat.opacity > 0.008;
    if (streakMat) {
      streakMat.opacity = Math.min(0.85, wet * (0.20 + night * 0.62)) * q.glow;
      streaks.visible = wet > 0.03 && streakMat.opacity > 0.015;
    }
    const duskF = clamp01(1 - Math.abs(envState.day - 0.36) / 0.36);
    _tmpColA.setRGB(0.98, 0.97, 0.95).lerp(_tmpColB.setRGB(1.0, 0.60, 0.50), duskF);
    _tmpColA.lerp(_tmpColB.setRGB(0.11, 0.13, 0.27), clamp01(night * 0.92));
    _tmpColA.lerp(_tmpColB.setRGB(0.34, 0.37, 0.44), clamp01(envState.overcast * 0.80));
    for (const cm of cloudMats) {
      cm.color.copy(_tmpColA);
      cm.opacity = clamp01((0.26 + 0.56 * envState.day) * (1 - 0.2 * night) + envState.overcast * 0.14);
    }
    sunSpriteMat.color.copy(envState.skyColor);
    if (night > 0.55) sunSpriteMat.color.copy(_tmpColB.setHex(0xc8dcff));
    sunSpriteMat.opacity = clamp01((1 - envState.overcast * 0.9) * (0.30 + 0.55 * (1 - night)));
    sunSpriteMat.color.multiplyScalar(1.0);
    // grass / park / pond sheen
    waterMat.uniforms.uWeather.value = envState.waterWeather;
    waterMat.uniforms.uStorm.value = envState.storm;
    // ---- v2.7 HDRI sky / god rays / wet-road mirror state
    atmo.setEnv(envState);
    sky.visible = !atmo.hdri.active;
    if (cloudGroup) cloudGroup.visible = !atmo.hdri.active;
    if (sunSprite) sunSprite.visible = !atmo.hdri.active;
    if (frondMat.userData.shader) {
      frondMat.userData.shader.uniforms.uWind.value = envState.wind;
      frondMat.userData.shader.uniforms.uTime.value = 0;
    }
    // request a throttled env-map re-bake only when the sky actually moved (not every 450 ms)
    envWantedSig = envSignature();
    envDirty = !atmo.hdri.active && envWantedSig !== envBakedSig;
  }
  atmo.setOnReady(() => { try { applyEnv({}); } catch (e) {} });
  applyQuality(qualityId);
  applyEnv({});

  const focus = new THREE.Vector3();
  const _shUp = new THREE.Vector3(0, 1, 0), _shOff = new THREE.Vector3(), _shDir = new THREE.Vector3(), _shRight = new THREE.Vector3(), _shUpL = new THREE.Vector3(), _shSnap = new THREE.Vector3();
  function update(dt, time, focusPos) {
    skyMat.uniforms.uTime.value = time;
    waterMat.uniforms.uTime.value = time;
    if (frondMat.userData.shader) {
      frondMat.userData.shader.uniforms.uTime.value = time;
      frondMat.userData.shader.uniforms.uWind.value = envState.wind;
    }
    if (focusPos) focus.copy(focusPos);
    // dynamic PMREM environment map (throttled: only when the sky/weather state moved)
    if (envDirty && !atmo.hdri.active) {
      const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (lastEnvBakeMs < 0 || nowMs - lastEnvBakeMs > 650) bakeEnvMap();
    }
    // (applyQuality/applyEnv may have marked dirty; re-check the wanted signature)
    if (!envDirty && envWantedSig && envWantedSig !== envBakedSig) envDirty = true;
    const sd = envState.skyDir;
    // ---- v2.7 shadow frustum follows the player; snap the target to the shadow-map texel grid (no swimming/shimmer)
    const offX = sd.x * 170, offY = Math.max(40, sd.y * 170 + 62), offZ = sd.z * 170;
    _shOff.set(offX, offY, offZ);
    _shDir.copy(_shOff).normalize();
    _shRight.crossVectors(_shUp, _shDir);
    if (_shRight.lengthSq() < 1e-5) _shRight.set(1, 0, 0); else _shRight.normalize();
    _shUpL.crossVectors(_shDir, _shRight).normalize();
    const texel = (2 * _shadowCfg.half) / Math.max(1, sunLight.shadow.mapSize.x);
    const aR = Math.round(focus.dot(_shRight) / texel) * texel;
    const aU = Math.round(focus.dot(_shUpL) / texel) * texel;
    const aL = focus.dot(_shDir);
    _shSnap.set(0, 0, 0).addScaledVector(_shRight, aR).addScaledVector(_shUpL, aU).addScaledVector(_shDir, aL);
    sunLight.position.copy(_shSnap).add(_shOff);
    sunLight.target.position.copy(_shSnap);
    sunLight.target.updateMatrixWorld();
    rim.position.set(focus.x - sd.x * 150, 78, focus.z - sd.z * 150);
    rim.target.position.set(focus.x, 0, focus.z);
    rim.target.updateMatrixWorld();
    sunSprite.position.set(sd.x * 760, sd.y * 760, sd.z * 760);
    cloudGroup.rotation.y = time * 0.0038;
    if (beaconMat) {
      const blink = 0.5 + 0.5 * Math.sin(time * 2.6);
      beaconMat.opacity = 0.35 + 0.55 * (blink * blink);
      beaconMat.size = 2.8 + 1.1 * blink;
    }
    // subtle neon breathing on signs
    for (let i = 0; i < signMats.length; i++) signMats[i].color.setScalar(0.82 + 0.18 * Math.sin(time * 1.7 + i * 1.3));
    // v2.7 atmosphere: sun god-ray fan follows camera + sun, then mirror RTs render just before the main pass.
    // If the shadow map was just (re)allocated for a quality switch, let the main pass build it first.
    atmo.update(dt, time, camera);
    if (!(sunLight.castShadow && !sunLight.shadow.map)) atmo.renderReflections(camera);
  }

  return {
    sky, water, waterMat, sunLight, hemi, fill, rim, glowPoints, glowHalo, glowTex, poolTex, underTex,
    styleMats, facades, roofMat, pavement: { asphaltTex, sidewalkTex, asphaltDetail, sidewalkDetail }, baseMat, roadBase,
    signMats, neonMesh, cones, coneMat, poolMat, streaks, streakMat, storeMesh, storeMat, beaconPoints, neonGlowPoints,
    cloudGroup, sunSprite, bakeEnvMap, get envBakeCount() { return envBakeCount; },
    applyQuality, applyEnv, update,
    get quality() { return currentQuality; },
    get envState() { return envState; },
    atmosphere: atmo,
    get hdriActive() { return atmo.hdri.active; },
    get hdriInfo() { return atmo.getInfo(); },
    disposeEnv() { if (envRT) envRT.dispose(); if (pmrem) pmrem.dispose(); atmo.dispose(); },
  };
}
