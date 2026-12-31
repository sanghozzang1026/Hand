// VANTA v2.7 — Atmosphere & Light upgrade
//  1) Real HDRI sky (Poly Haven CC0 1K .hdr → RGBELoader → PMREM environment, GameClock day/sunset/night blend, procedural fallback)
//  2) Real planar reflections (ocean water + wet road/puddles) via mirrored virtual camera + oblique clip plane + custom GLSL
//  3) Volumetric light: sun god-ray shafts (AdditiveBlending · depthWrite:false · fog:false · rim-fade) for day/sunset
import * as THREE from '../vendor/three.module.min.js';
import { RGBELoader } from '../vendor/RGBELoader.js';
import { makeAsphaltMaps } from './textures.js?v=2.9.1';
import { STRIP_BOUNDS, STRIP_ROAD } from './buildings_strip_data.js';
import { DOWNTOWN_BOUNDS } from './downtown_data.js';

// CC0 Poly Haven 1K HDRIs (day / sunset / night). sunAz/sunElev were measured from the decoded .hdr files
// (equirect brightest-region centroid) so the HDRI can be rotated to line up with the game's SolarSystem sun.
export const HDRI_DEFS = {
  day:    { file: 'sunflowers_puresky_1k.hdr',          sunAz: 127.1, sunElev: 45.0, maxLum: 5.0, envGain: 0.62, exposure: 0.86, sat: 1.34, tint: [0.90, 1.00, 1.14], horizonGlow: 0.05, compress: 0.30, warm: [1.10, 0.98, 0.84], warmAmt: 0.30 },
  sunset: { file: 'industrial_sunset_puresky_1k.hdr',   sunAz: 128.9, sunElev: 1.3,  maxLum: 4.0, envGain: 0.42, exposure: 1.00, sat: 1.48, tint: [1.12, 0.84, 0.84], horizonGlow: 0.36, compress: 0.62, warm: [1.62, 0.60, 0.33], warmAmt: 0.86 },
  night:  { file: 'kloppenheim_02_1k.hdr',              sunAz: 125.6, sunElev: 12.4, maxLum: 3.0, envGain: 0.20, exposure: 0.74, sat: 1.00, tint: [0.78, 0.88, 1.16], horizonGlow: 0.04, compress: 0.25, warm: [1.00, 1.00, 1.00], warmAmt: 0.00 },
};
const PHASES = ['day', 'sunset', 'night'];

// mirror render-target resolution per quality preset (LOW: ocean 256 / road off, MED 512, HIGH 768, ULTRA 1024)
export const MIRROR_QUALITY = {
  low:    { ocean: 256, road: 0,    godrays: 0.0 },
  medium: { ocean: 512, road: 512,  godrays: 0.72 },
  high:   { ocean: 768, road: 768,  godrays: 1.0 },
  ultra:  { ocean: 1024, road: 1024, godrays: 1.18 },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const srgb = (r, g, b) => new THREE.Color().setRGB(r, g, b).convertSRGBToLinear();

const HDRI_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99999;
}
`;
const HDRI_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
uniform sampler2D uDay, uDusk, uNight;
uniform float uWDay, uWDusk, uWNight;
uniform float uRotDay, uRotDusk, uRotNight;
uniform float uExposure, uSat, uOvercast, uHorizonGlow, uCompress, uWarmAmt, uDuskGrade;
uniform vec3 uOvercastCol, uFogColor, uTint, uWarm;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunVis;
const float PI = 3.141592653589793;
vec2 equirect(vec3 d, float rot) {
  float c = cos(rot), s = sin(rot);
  vec3 r = vec3(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
  return vec2(atan(r.z, r.x) * (0.5 / PI) + 0.5, asin(clamp(r.y, -1.0, 1.0)) * (1.0 / PI) + 0.5);
}
void main() {
  vec3 dir = normalize(vDir);
  vec3 col = vec3(0.0);
  col += texture2D(uDay,    equirect(dir, uRotDay)).rgb    * uWDay;
  col += texture2D(uDusk,   equirect(dir, uRotDusk)).rgb   * uWDusk;
  col += texture2D(uNight,  equirect(dir, uRotNight)).rgb  * uWNight;
  col *= uExposure;
  // soft shoulder before grading: keeps the HDRI sun / lit clouds from blowing out to pure white
  float mx = max(col.r, max(col.g, col.b));
  col = col / (1.0 + uCompress * mx);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col *= uTint;
  // golden-hour highlight grade: pulls the hot cloud/sun region toward amber-gold on sunset
  float hi = smoothstep(0.08, 0.85, l);
  col = mix(col, col * uWarm, uWarmAmt * hi);
  // Miami sunset re-grade: keeps the HDRI's cloud structure + sun luminance but recolors it along the
  // signature golden-hour palette (amber horizon → hot pink → violet → deep indigo zenith)
  if (uDuskGrade > 0.001) {
    float hh = clamp(dir.y, -0.05, 1.0);
    vec3 dg = mix(vec3(1.10, 0.30, 0.10), vec3(0.95, 0.12, 0.30), smoothstep(0.0, 0.14, hh));
    dg = mix(dg, vec3(0.42, 0.07, 0.46), smoothstep(0.12, 0.36, hh));
    dg = mix(dg, vec3(0.08, 0.035, 0.24), smoothstep(0.34, 0.70, hh));
    float lum2 = min(l, 2.4);
    vec3 graded = dg * (0.30 + 1.15 * lum2);
    // keep a bit of the HDRI's own hue so the clouds don't look flat
    graded = mix(graded, graded * (0.65 + 0.7 * col / max(l, 1e-3)), 0.35);
    col = mix(col, graded, uDuskGrade);
  }
  // golden-hour horizon band: warm scattering low above the horizon on the sunset/dawn side
  float bandY = exp(-abs(dir.y - 0.02) * 7.0);
  float sunSide = 0.35 + 0.65 * pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z) + 1e-4), normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4)), 0.0), 2.0);
  col += vec3(1.0, 0.34, 0.20) * uHorizonGlow * bandY * sunSide;
  // storm / overcast: pull the clear HDRI toward a heavy cloud deck grey
  float oc = clamp(uOvercast * 0.86, 0.0, 0.94);
  vec3 ocCol = uOvercastCol * (0.55 + 1.35 * clamp(l, 0.0, 1.0));
  col = mix(col, ocCol, oc);
  // HDRI sun glow aligned with the game's SolarSystem sun direction (soft bloom on the HDR hot spot)
  vec3 sd = normalize(uSunDir);
  float s = max(dot(dir, sd), 0.0);
  col += uSunColor * uSunVis * (pow(s, 220.0) * 0.55 + pow(s, 18.0) * 0.07);
  // melt the HDRI ground seam into the scene fog below the horizon
  col = mix(col, uFogColor, smoothstep(0.018, -0.075, dir.y));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const GODRAY_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const GODRAY_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime, uIntensity;
uniform vec3 uColor;
float hash(float n) { return fract(sin(n) * 43758.5453123); }
float noise1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  // layered angular streaks (slow shimmer) — sun shafts radiating from the sun disc
  float n1 = noise1(a * 2.3 + uTime * 0.013);
  float n2 = noise1(a * 5.1 - uTime * 0.021 + 11.3);
  float n3 = noise1(a * 10.7 + 3.7 + uTime * 0.009);
  float field = n1 * 0.55 + n2 * 0.30 + n3 * 0.15;
  float streak = pow(smoothstep(0.43, 0.80, field), 1.5);
  // per-shaft rim fade: each shaft melts into its angular neighbours (no hard edges)
  float rim = smoothstep(0.0, 0.55, field);
  // radial envelope: keep the sun core from whiting out (inner), fade outwards + quad edge
  float inner = smoothstep(0.04, 0.24, r);
  float outer = exp(-r * 1.20) * (1.0 - smoothstep(0.72, 1.0, r));
  // shafts reach further into the sky above the sun than toward the horizon
  float skyward = mix(0.22, 1.0, smoothstep(-0.55, 0.16, p.y));
  float glow = 0.09 * exp(-r * 5.2) * smoothstep(0.02, 0.24, r);
  float alpha = (streak * rim * inner * outer * skyward * 2.1 + glow) * uIntensity;
  alpha *= 1.0 - smoothstep(0.84, 1.0, r);
  if (alpha < 0.001) discard;
  gl_FragColor = vec4(uColor * alpha, alpha);
}
`;

const ROAD_VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const ROAD_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uReflTex;
uniform sampler2D uWetTex;
uniform mat4 uReflMatrix;
uniform vec2 uRepeat;
uniform float uWet, uTime, uNight, uStrength, uReady, uWetSheen;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  // same wet-variant roughness map as the PBR asphalt: g = roughness, b = metalness (puddles ≈ 0.05 rough)
  vec3 det = texture2D(uWetTex, vUv * uRepeat).rgb;
  float rough = det.g;
  float puddle = smoothstep(0.36, 0.13, rough);
  // soaked wet film covers the whole road (stronger where the asphalt is smoother); puddles are full mirrors
  float sheen = (0.46 + 0.32 * (1.0 - rough)) * (1.0 - puddle);
  vec4 proj = uReflMatrix * vec4(vWorld, 1.0);
  vec2 ruv = proj.xy / max(proj.w, 1e-4);
  vec2 rip = vec2(sin(vWorld.x * 2.7 + vWorld.z * 1.3 + uTime * 1.9), cos(vWorld.z * 2.3 - vWorld.x * 0.9 - uTime * 1.5)) * 0.0012 * puddle;
  vec2 uv = clamp(ruv + rip, 0.002, 0.998);
  vec3 refl = texture2D(uReflTex, uv).rgb;
  vec3 V = normalize(cameraPosition - vWorld);
  // grazing-angle fresnel — mirrors are strongest when the road is seen at a shallow angle
  // wet asphalt behaves like a dark mirror even at medium view angles (water film) — strong at grazing, softer looking down
  float fres = 0.12 + 0.88 * pow(1.0 - clamp(V.y, 0.0, 1.0), 2.1);
  float mask = puddle * 1.0 + sheen * uWetSheen;
  float a = clamp(uWet * mask * mix(0.60, 1.0, fres) * uStrength, 0.0, 0.95) * uReady;
  if (a < 0.004) discard;
  // wet asphalt soaks up a little of the reflection and shifts it cool/blue-black
  gl_FragColor = vec4(refl * uTint, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createAtmosphere({ scene, renderer, camera, layout, qualityId = 'high', waterMat, sunDir }) {
  // ------------------------------------------------------------------ state
  const hdri = {
    status: 'procedural', active: false, texCount: 0, envMapCount: 0, loaded: { day: false, sunset: false, night: false },
    failed: { day: false, sunset: false, night: false }, errors: [], activePhase: null,
    weights: { day: 0, sunset: 0, night: 0 }, source: 'cc0-polyhaven-1k', files: Object.fromEntries(PHASES.map((p) => [p, HDRI_DEFS[p].file])),
  };
  let onReadyCb = null;
  let currentQuality = qualityId;
  let qCfg = MIRROR_QUALITY[qualityId] || MIRROR_QUALITY.high;

  // ------------------------------------------------------------------ HDRI dome
  const dummy = new THREE.DataTexture(new Float32Array([0, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  dummy.minFilter = THREE.NearestFilter; dummy.magFilter = THREE.NearestFilter; dummy.needsUpdate = true;
  const domeUniforms = {
    uDay: { value: dummy }, uDusk: { value: dummy }, uNight: { value: dummy },
    uWDay: { value: 0 }, uWDusk: { value: 0 }, uWNight: { value: 0 },
    uRotDay: { value: 0 }, uRotDusk: { value: 0 }, uRotNight: { value: 0 },
    uExposure: { value: 1.0 }, uSat: { value: 1.0 }, uOvercast: { value: 0 }, uHorizonGlow: { value: 0 }, uCompress: { value: 0.3 }, uWarmAmt: { value: 0 },
    uWarm: { value: new THREE.Color(1, 1, 1) }, uDuskGrade: { value: 0 },
    uOvercastCol: { value: new THREE.Color(0.2, 0.22, 0.26) }, uFogColor: { value: new THREE.Color(0.5, 0.35, 0.5) },
    uTint: { value: new THREE.Color(1, 1, 1) }, uSunDir: { value: new THREE.Vector3(-0.9, 0.15, 0.1) },
    uSunColor: { value: new THREE.Color(1.0, 0.72, 0.4) }, uSunVis: { value: 0 },
  };
  const domeMat = new THREE.ShaderMaterial({
    vertexShader: HDRI_VERT, fragmentShader: HDRI_FRAG, uniforms: domeUniforms,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: true,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), domeMat);
  dome.name = 'hdriSkyDome'; dome.renderOrder = -10; dome.frustumCulled = false; dome.visible = false;
  dome.userData.noReflect = false;
  scene.add(dome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRTs = { day: null, sunset: null, night: null };
  const envMaps = { day: null, sunset: null, night: null };
  let envAppliedKey = '';

  function checkAllLoaded() {
    const done = PHASES.every((p) => hdri.loaded[p] || hdri.failed[p]);
    if (!done) return;
    hdri.texCount = PHASES.filter((p) => hdri.loaded[p]).length;
    hdri.envMapCount = PHASES.filter((p) => envMaps[p]).length;
    if (hdri.texCount > 0) { hdri.status = 'ready'; hdri.active = true; }
    else { hdri.status = 'fallback'; hdri.active = false; }
    if (onReadyCb) { try { onReadyCb(hdri); } catch (e) { console.warn('hdri onReady error', e); } }
  }

  // clamp extreme HDR values (the raw sun/moon discs reach 10^3..10^5) — keeps PMREM env maps from blowing out
  // wet-asphalt / glass reflections while the sky dome still gets its sun glow from the shader grade
  function clampHDR(tex, maxLum) {
    try {
      const data = tex.image && tex.image.data;
      if (!data || tex.type !== THREE.HalfFloatType || !THREE.DataUtils) return 0;
      const fh = THREE.DataUtils.fromHalfFloat, th = THREE.DataUtils.toHalfFloat;
      let clamped = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = fh(data[i]), g = fh(data[i + 1]), b = fh(data[i + 2]);
        const l = r * 0.2126 + g * 0.7152 + b * 0.0722;
        if (l > maxLum) {
          const k = maxLum / l;
          data[i] = th(r * k); data[i + 1] = th(g * k); data[i + 2] = th(b * k);
          clamped++;
        }
      }
      tex.needsUpdate = true;
      return clamped;
    } catch (e) { return 0; }
  }

  // PMREM source = a gain-scaled copy of the clamped HDR so env lighting strength per phase can be tuned
  // independently from the sky dome (night HDRI is ~10x brighter than the old procedural night sky)
  function scaledEnvTexture(tex, gain) {
    const img = tex.image;
    const src = img.data, dst = new Uint16Array(src.length);
    const fh = THREE.DataUtils.fromHalfFloat, th = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < src.length; i += 4) {
      dst[i] = th(fh(src[i]) * gain); dst[i + 1] = th(fh(src[i + 1]) * gain); dst[i + 2] = th(fh(src[i + 2]) * gain); dst[i + 3] = src[i + 3];
    }
    const t = new THREE.DataTexture(dst, img.width, img.height, THREE.RGBAFormat, THREE.HalfFloatType);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.LinearSRGBColorSpace;
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  function loadPhase(phase) {
    const def = HDRI_DEFS[phase];
    let url;
    try { url = new URL('../assets/hdri/' + def.file, import.meta.url).href; } catch (e) { url = 'assets/hdri/' + def.file; }
    try {
      const loader = new RGBELoader();
      loader.setDataType(THREE.HalfFloatType);
      loader.load(url, (tex) => {
        try {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          tex.colorSpace = THREE.LinearSRGBColorSpace;
          tex.needsUpdate = true;
          hdri.clamped = hdri.clamped || {};
          hdri.clamped[phase] = clampHDR(tex, def.maxLum);
          domeUniforms[{ day: 'uDay', sunset: 'uDusk', night: 'uNight' }[phase]].value = tex;
          let rt;
          try {
            const envTex = scaledEnvTexture(tex, def.envGain);
            rt = pmrem.fromEquirectangular(envTex);
            envTex.dispose();
          } catch (e) {
            rt = pmrem.fromEquirectangular(tex);
          }
          envRTs[phase] = rt; envMaps[phase] = rt.texture;
          hdri.loaded[phase] = true;
        } catch (e) {
          hdri.failed[phase] = true; hdri.errors.push(phase + ': ' + (e && e.message ? e.message : String(e)));
        }
        checkAllLoaded();
      }, undefined, (err) => {
        hdri.failed[phase] = true;
        hdri.errors.push(phase + ': ' + (err && err.message ? err.message : 'load error'));
        checkAllLoaded();
      });
    } catch (e) {
      hdri.failed[phase] = true; hdri.errors.push(phase + ': ' + (e && e.message ? e.message : String(e)));
      checkAllLoaded();
    }
  }
  PHASES.forEach(loadPhase);

  // ------------------------------------------------------------------ God rays (sun shafts billboard fan)
  const godUniforms = { uTime: { value: 0 }, uIntensity: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.72, 0.42) } };
  const godMat = new THREE.ShaderMaterial({
    vertexShader: GODRAY_VERT, fragmentShader: GODRAY_FRAG, uniforms: godUniforms,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const godRays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), godMat);
  godRays.name = 'sunGodRays'; godRays.frustumCulled = false; godRays.renderOrder = 6; godRays.visible = false;
  godRays.userData.noReflect = true;
  scene.add(godRays);
  const godState = { visible: false, intensity: 0, quality: qCfg.godrays, distance: 520, size: 980 };

  // ------------------------------------------------------------------ Planar reflections
  const gl = renderer.getContext();
  const hdrTarget = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  const rtType = hdrTarget ? THREE.HalfFloatType : THREE.UnsignedByteType;

  function makeRT(size) {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      type: rtType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: true, stencilBuffer: false, generateMipmaps: false,
    });
    rt.texture.colorSpace = THREE.NoColorSpace;
    rt.texture.wrapS = THREE.ClampToEdgeWrapping; rt.texture.wrapT = THREE.ClampToEdgeWrapping;
    return rt;
  }

  const virtualCamera = new THREE.PerspectiveCamera();
  const _n = new THREE.Vector3(0, 1, 0);
  const _p = new THREE.Vector3(), _camPos = new THREE.Vector3(), _view = new THREE.Vector3(), _look = new THREE.Vector3(), _target = new THREE.Vector3();
  const _rot = new THREE.Matrix4(), _plane = new THREE.Plane(), _clip = new THREE.Vector4(), _qv = new THREE.Vector4();
  const _texMat = new THREE.Matrix4();
  const _bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  function updateVirtualCamera(cam, planeY, clipBias) {
    _p.set(0, planeY, 0);
    _camPos.setFromMatrixPosition(cam.matrixWorld);
    _view.subVectors(_p, _camPos);
    if (_view.dot(_n) > -1e-4) return false; // camera at/below the mirror plane
    _view.reflect(_n).negate().add(_p);
    _rot.extractRotation(cam.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(_camPos);
    _target.subVectors(_p, _look).reflect(_n).negate().add(_p);
    virtualCamera.position.copy(_view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n);
    virtualCamera.lookAt(_target);
    virtualCamera.near = cam.near; virtualCamera.far = cam.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(cam.projectionMatrix);
    // oblique near-plane clipping so nothing below the mirror plane leaks into the reflection
    _plane.setFromNormalAndCoplanarPoint(_n, _p).applyMatrix4(virtualCamera.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const e = virtualCamera.projectionMatrix.elements;
    _qv.x = (Math.sign(_clip.x) + e[8]) / e[0];
    _qv.y = (Math.sign(_clip.y) + e[9]) / e[5];
    _qv.z = -1.0;
    _qv.w = (1.0 + e[10]) / e[14];
    _clip.multiplyScalar(2.0 / _clip.dot(_qv));
    e[2] = _clip.x; e[6] = _clip.y; e[10] = _clip.z + 1.0 - clipBias; e[14] = _clip.w;
    virtualCamera.projectionMatrixInverse.copy(virtualCamera.projectionMatrix).invert();
    // texture matrix MUST use the oblique-modified projection (matches THREE.Reflector: the clip alters proj.w)
    _texMat.copy(_bias).multiply(virtualCamera.projectionMatrix).multiply(virtualCamera.matrixWorldInverse);
    return true;
  }

  // ---- ocean mirror (the existing water ShaderMaterial samples this RT)
  const OCEAN_Y = -0.32;
  let oceanRT = null, oceanSize = 0;
  const oceanStats = { updates: 0, ready: false };
  function ensureOceanRT(size) {
    if (size === oceanSize && (size === 0) === (oceanRT === null)) return;
    if (oceanRT) { oceanRT.dispose(); oceanRT = null; oceanStats.ready = false; }
    oceanSize = size;
    if (size > 0) oceanRT = makeRT(size);
    if (waterMat) { waterMat.uniforms.uReflTex.value = oceanRT ? oceanRT.texture : null; waterMat.uniforms.uReflReady.value = 0; }
  }

  // ---- wet road / puddle mirrors (3 overlays: city base road + downtown boulevard + park avenue)
  const roadGroup = new THREE.Group(); roadGroup.name = 'wetRoadMirrors'; roadGroup.visible = false;
  scene.add(roadGroup);
  const wetBase = makeAsphaltMaps().detailWet;
  const roadMats = [];
  function makeRoadMat(repeatX, repeatY, strength) {
    const tex = wetBase.clone(); tex.needsUpdate = true; tex.repeat.set(1, 1); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const u = {
      uReflTex: { value: null }, uWetTex: { value: tex }, uReflMatrix: { value: new THREE.Matrix4() },
      uRepeat: { value: new THREE.Vector2(repeatX, repeatY) }, uWet: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 },
      uStrength: { value: strength }, uReady: { value: 0 }, uWetSheen: { value: 0.52 }, uTint: { value: new THREE.Color(0.90, 0.93, 1.0) },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: ROAD_VERT, fragmentShader: ROAD_FRAG, uniforms: u,
      transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: true, side: THREE.FrontSide,
      blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    roadMats.push(mat);
    return mat;
  }
  function addRoadOverlay(w, d, x, y, z, repeatX, repeatY, strength) {
    const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, makeRoadMat(repeatX, repeatY, strength));
    m.position.set(x, y, z); m.renderOrder = 1; m.userData.mirrorSelf = true; m.frustumCulled = false;
    roadGroup.add(m);
    return m;
  }
  { // city base road: 384 × 324 at y = 0 (same plane/uv as world.js baseMat, repeat 30 × 24)
    addRoadOverlay(384, 324, 0, 0.016, 0, 30, 24, 1.0);
    // downtown VANTA boulevard (224 m ... x 192.6..334, z ±6.5) and PARK AVENUE (x 262 ± 5.5, z ±144)
    const B = DOWNTOWN_BOUNDS, gw = B.xMax - B.xMin, gd = B.zMax - B.zMin;
    addRoadOverlay(gw, 13, (B.xMin + B.xMax) / 2, B.slabY + 0.021, 0, 11, 1.4, 1.0);
    addRoadOverlay(11, gd, 262, B.slabY + 0.025, 0, 1.1, 22, 1.0);
    // v2.8 architecture strip boulevard (x 334..694, z ±7) — wet planar reflection along the 12-building row
    addRoadOverlay(STRIP_BOUNDS.xMax - STRIP_BOUNDS.xMin, STRIP_ROAD.halfWidth * 2, (STRIP_BOUNDS.xMin + STRIP_BOUNDS.xMax) / 2, STRIP_BOUNDS.slabY + 0.021, STRIP_ROAD.z, 18, 1.4, 1.0);
  }
  let roadRT = null, roadSize = 0;
  const roadStats = { updates: 0, ready: false };
  function ensureRoadRT(size) {
    if (size === roadSize && (size === 0) === (roadRT === null)) return;
    if (roadRT) { roadRT.dispose(); roadRT = null; roadStats.ready = false; }
    roadSize = size;
    if (size > 0) roadRT = makeRT(size);
    for (const m of roadMats) { m.uniforms.uReflTex.value = roadRT ? roadRT.texture : null; m.uniforms.uReady.value = 0; }
  }
  const ROAD_Y = 0.02;

  ensureOceanRT(qCfg.ocean);
  ensureRoadRT(qCfg.road);

  // ---- hide list for reflection passes (mirror surfaces, rain, light overlays marked noReflect)
  let frameNo = 0;
  const _hidden = [];
  function renderMirrorPass(rt, planeY, clipBias, uniforms, stats) {
    if (!rt) return false;
    camera.updateMatrixWorld();
    if (!updateVirtualCamera(camera, planeY, clipBias)) return false;
    const prevTarget = renderer.getRenderTarget();
    const shadowAuto = renderer.shadowMap.autoUpdate, shadowNeeds = renderer.shadowMap.needsUpdate;
    // hide every mirror surface + noReflect overlay so no mirror is ever reflected inside another mirror
    _hidden.length = 0;
    scene.traverse((o) => {
      if (o.visible && (o.userData.mirrorSelf || o.userData.noReflect)) { o.visible = false; _hidden.push(o); }
    });
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    try {
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, virtualCamera);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = shadowAuto; renderer.shadowMap.needsUpdate = shadowNeeds;
      for (const o of _hidden) o.visible = true;
    }
    for (const u of uniforms) { u.uReflMatrix.value.copy(_texMat); if (u.uReflReady) u.uReflReady.value = 1; if (u.uReady) u.uReady.value = 1; }
    stats.updates++; stats.ready = true;
    return true;
  }

  // ------------------------------------------------------------------ env handling
  let lastEnv = null;
  let wetNow = 0, nightNow = 0, roadPlanarActive = false;

  function setEnv(env) {
    lastEnv = env;
    const day = env.day ?? 0, night = env.night ?? 0, overcast = env.overcast ?? 0;
    nightNow = night; wetNow = env.wetness ?? 0;

    // ---- HDRI phase weights from GameClock (day / sunset / night)
    const wNight0 = sstep(0.34, 0.82, night); // keep golden-hour sunrise/sunset (night≈0.1-0.3) on the sunset HDRI, not the night one
    const wDay0 = sstep(0.50, 0.90, day) * (1 - wNight0);
    let wDusk0 = Math.max(0, 1 - wNight0 - wDay0);
    let wDay = wDay0, wDusk = wDusk0, wNight = wNight0;
    const has = hdri.loaded;
    if (!has.day) { wDusk += wDay; wDay = 0; }
    if (!has.sunset) { if (wDay >= wNight) wDay += wDusk; else wNight += wDusk; wDusk = 0; }
    if (!has.night) { wDusk += wNight; wNight = 0; }
    const total = wDay + wDusk + wNight;
    if (total > 1e-4) { wDay /= total; wDusk /= total; wNight /= total; } else { wDay = 0; wDusk = 0; wNight = 0; }
    hdri.weights = { day: +wDay.toFixed(3), sunset: +wDusk.toFixed(3), night: +wNight.toFixed(3) };
    const ready = hdri.texCount > 0 && total > 1e-4;
    const prevActive = hdri.active;
    hdri.active = ready; hdri.status = ready ? 'ready' : (hdri.failed.day && hdri.failed.sunset && hdri.failed.night ? 'fallback' : (PHASES.every((p) => has[p] || hdri.failed[p]) ? 'fallback' : 'loading'));
    let phase = 'day';
    if (wNight >= wDay && wNight >= wDusk) phase = 'night'; else if (wDusk >= wDay) phase = 'sunset';
    if (!has[phase]) phase = has.day ? 'day' : has.sunset ? 'sunset' : 'night';
    hdri.activePhase = hdri.active ? phase : null;

    // ---- sun azimuth for HDRI alignment
    const sd = env.skyDir || new THREE.Vector3(-0.92, 0.135, 0.12);
    const azG = Math.atan2(sd.x, -sd.z) * 180 / Math.PI; // game azimuth (0 = N/-Z, clockwise)
    const rotOf = (p) => (azG - HDRI_DEFS[p].sunAz) * Math.PI / 180;
    domeUniforms.uWDay.value = wDay; domeUniforms.uWDusk.value = wDusk; domeUniforms.uWNight.value = wNight;
    domeUniforms.uRotDay.value = rotOf('day'); domeUniforms.uRotDusk.value = rotOf('sunset'); domeUniforms.uRotNight.value = rotOf('night');
    domeUniforms.uExposure.value = (wDay * HDRI_DEFS.day.exposure + wDusk * HDRI_DEFS.sunset.exposure + wNight * HDRI_DEFS.night.exposure) * (1 - overcast * 0.28);
    domeUniforms.uSat.value = wDay * HDRI_DEFS.day.sat + wDusk * HDRI_DEFS.sunset.sat + wNight * HDRI_DEFS.night.sat;
    domeUniforms.uHorizonGlow.value = (wDay * HDRI_DEFS.day.horizonGlow + wDusk * HDRI_DEFS.sunset.horizonGlow + wNight * HDRI_DEFS.night.horizonGlow) * (1 - overcast * 0.7);
    domeUniforms.uCompress.value = wDay * HDRI_DEFS.day.compress + wDusk * HDRI_DEFS.sunset.compress + wNight * HDRI_DEFS.night.compress;
    domeUniforms.uDuskGrade.value = wDusk * 0.80 * (1 - overcast * 0.55);
    domeUniforms.uWarmAmt.value = wDay * HDRI_DEFS.day.warmAmt + wDusk * HDRI_DEFS.sunset.warmAmt + wNight * HDRI_DEFS.night.warmAmt;
    domeUniforms.uWarm.value.setRGB(
      wDay * HDRI_DEFS.day.warm[0] + wDusk * HDRI_DEFS.sunset.warm[0] + wNight * HDRI_DEFS.night.warm[0],
      wDay * HDRI_DEFS.day.warm[1] + wDusk * HDRI_DEFS.sunset.warm[1] + wNight * HDRI_DEFS.night.warm[1],
      wDay * HDRI_DEFS.day.warm[2] + wDusk * HDRI_DEFS.sunset.warm[2] + wNight * HDRI_DEFS.night.warm[2],
    );
    domeUniforms.uTint.value.setRGB(
      wDay * HDRI_DEFS.day.tint[0] + wDusk * HDRI_DEFS.sunset.tint[0] + wNight * HDRI_DEFS.night.tint[0],
      wDay * HDRI_DEFS.day.tint[1] + wDusk * HDRI_DEFS.sunset.tint[1] + wNight * HDRI_DEFS.night.tint[1],
      wDay * HDRI_DEFS.day.tint[2] + wDusk * HDRI_DEFS.sunset.tint[2] + wNight * HDRI_DEFS.night.tint[2],
    );
    domeUniforms.uOvercast.value = overcast;
    const ocDay = srgb(0.40, 0.44, 0.52), ocDusk = srgb(0.34, 0.27, 0.33), ocNight = srgb(0.030, 0.040, 0.075);
    domeUniforms.uOvercastCol.value.setRGB(
      ocDay.r * wDay + ocDusk.r * wDusk + ocNight.r * wNight,
      ocDay.g * wDay + ocDusk.g * wDusk + ocNight.g * wNight,
      ocDay.b * wDay + ocDusk.b * wDusk + ocNight.b * wNight,
    );
    if (env.fogColor) domeUniforms.uFogColor.value.copy(env.fogColor);
    domeUniforms.uSunDir.value.copy(sd).normalize();
    if (env.skyColor) domeUniforms.uSunColor.value.copy(env.skyColor).multiplyScalar(0.8);
    domeUniforms.uSunVis.value = (1 - overcast * 0.92) * sstep(-0.06, 0.06, sd.y);
    dome.visible = hdri.active && wDay + wDusk + wNight > 0.001;

    // scene.environment: HDRI PMREM map for the active phase (procedural PMREM stays as fallback)
    if (hdri.active && envMaps[phase]) {
      if (envAppliedKey !== 'hdri:' + phase || scene.environment !== envMaps[phase]) { scene.environment = envMaps[phase]; envAppliedKey = 'hdri:' + phase; }
    }

    // ---- god rays intensity
    let gi = 0;
    if (qCfg.godrays > 0 && hdri.active) {
      const sunUp = sstep(-0.10, 0.045, sd.y);            // sun above/near horizon
      const dayStrength = wDay * 0.55, duskStrength = wDusk * 0.95;
      gi = (dayStrength + duskStrength) * sunUp * (1 - overcast * 0.88) * qCfg.godrays * (1 - sstep(0.55, 0.95, night));
    } else if (qCfg.godrays > 0 && !hdri.active && hdri.status !== 'loading') {
      const sunUp = sstep(-0.10, 0.045, sd.y);
      gi = (wDay * 0.5 + wDusk * 0.9) * sunUp * (1 - overcast * 0.88) * qCfg.godrays;
    }
    godState.intensity = gi;
    godState.visible = gi > 0.02;
    godRays.visible = godState.visible;
    godUniforms.uIntensity.value = gi;
    const cDay = new THREE.Color(1.0, 0.88, 0.70), cDusk = env.skyColor ? _tmpC.copy(env.skyColor).lerp(new THREE.Color(1.0, 0.62, 0.36), 0.5) : new THREE.Color(1.0, 0.62, 0.36);
    godUniforms.uColor.value.copy(cDay).multiplyScalar(wDay).add(_tmpC2.copy(cDusk).multiplyScalar(wDusk)).add(_tmpC2b.setRGB(0.6, 0.7, 1.0).multiplyScalar(wNight));

    // ---- wet road mirrors
    roadPlanarActive = roadSize > 0 && wetNow > 0.08;
    roadGroup.visible = roadPlanarActive;
    for (const m of roadMats) {
      m.uniforms.uWet.value = wetNow; m.uniforms.uNight.value = nightNow;
      // night scenes are dim in linear HDR, so the wet mirror gets a stronger gain at night (lamps/neon/windows pop)
      m.uniforms.uTint.value.setRGB(1.05 + nightNow * 4.20, 1.05 + nightNow * 3.80, 1.08 + nightNow * 3.40);
      m.uniforms.uStrength.value = 1.0 + nightNow * 0.12;
    }

    // ocean reflection tint follows time of day (dusk warms slightly)
    if (waterMat) {
      const wt = waterMat.uniforms.uReflTint ? waterMat.uniforms.uReflTint.value : null;
      if (wt) wt.setRGB(0.94 + wDusk * 0.08, 0.97 - wDusk * 0.03, 1.04 - wDusk * 0.06);
      waterMat.uniforms.uReflDistort.value = 0.016 + (env.storm || 0) * 0.014;
    }
    // if HDRI stopped being active, hand the environment back to the procedural PMREM
    if (!hdri.active && prevActive) envAppliedKey = '';
    return { active: hdri.active, phase: hdri.activePhase };
  }
  const _tmpC = new THREE.Color(), _tmpC2 = new THREE.Color(), _tmpC2b = new THREE.Color();

  function setQuality(qId) {
    qCfg = MIRROR_QUALITY[qId] || MIRROR_QUALITY.high;
    currentQuality = qId;
    godState.quality = qCfg.godrays;
    ensureOceanRT(qCfg.ocean);
    ensureRoadRT(qCfg.road);
    if (roadSize === 0) { roadGroup.visible = false; roadPlanarActive = false; }
    if (lastEnv) setEnv(lastEnv);
  }

  function update(dt, time, cam) {
    frameNo++;
    godUniforms.uTime.value = time;
    for (const m of roadMats) m.uniforms.uTime.value = time;
    // keep the HDRI PMREM environment bound (the procedural bake never runs while HDRI is active)
    if (hdri.active && hdri.activePhase && envMaps[hdri.activePhase] && scene.environment !== envMaps[hdri.activePhase]) {
      scene.environment = envMaps[hdri.activePhase];
    }
    if (godRays.visible) {
      const sd = lastEnv ? lastEnv.skyDir : sunDir;
      const c = cam || camera;
      godRays.quaternion.copy(c.quaternion);
      godRays.position.copy(c.position).addScaledVector(sd, godState.distance);
      godRays.scale.set(godState.size, godState.size, 1);
    }
    if (waterMat) waterMat.uniforms.uReflStrength.value = waterMat.uniforms.uReflReady.value > 0 ? 1.0 : 0.0;
  }

  // render the mirror RTs just before the main render (called from world.update)
  function renderReflections(cam) {
    if (!cam) return;
    camera.updateMatrixWorld();
    // ocean (west of the city) — full rate near the coast, throttled deep inland
    if (oceanRT) {
      if (cam.position.x < 80 || (frameNo % 5) === 0) {
        renderMirrorPass(oceanRT, OCEAN_Y, 0.003, waterMat ? [waterMat.uniforms] : [], oceanStats);
      }
    }
    if (roadRT && roadPlanarActive) {
      renderMirrorPass(roadRT, ROAD_Y, 0.003, roadMats.map((m) => m.uniforms), roadStats);
    }
  }

  function getInfo() {
    return {
      hdri: {
        status: hdri.status, active: hdri.active, loaded: { ...hdri.loaded }, failed: { ...hdri.failed }, errors: hdri.errors.slice(0, 4),
        texCount: hdri.texCount, envMapCount: hdri.envMapCount, activePhase: hdri.activePhase, weights: { ...hdri.weights },
        files: { ...hdri.files }, source: hdri.source,
        domeVisible: dome.visible,
        sceneEnvironmentHDRI: !!(hdri.active && hdri.activePhase && scene.environment === envMaps[hdri.activePhase]),
      },
      mirrors: {
        ocean: { enabled: !!oceanRT, size: oceanSize, updates: oceanStats.updates, ready: oceanStats.ready, planeY: OCEAN_Y },
        road: { enabled: !!roadRT, size: roadSize, updates: roadStats.updates, ready: roadStats.ready, planeY: ROAD_Y, active: roadPlanarActive, wet: wetNow, overlays: roadMats.length },
        rtType: hdrTarget ? 'HalfFloatType' : 'UnsignedByteType',
      },
      godrays: { visible: godRays.visible, intensity: +godState.intensity.toFixed(3), quality: qCfg.godrays },
      quality: currentQuality,
    };
  }

  return {
    hdri, dome, domeMat, godRays, godMat, roadGroup, virtualCamera, envMaps, envRTs,
    setEnv, setQuality, update, renderReflections, getInfo,
    roadPlanarActive: () => roadPlanarActive,
    getRTs: () => ({ ocean: oceanRT, road: roadRT }),
    debugState() {
      const uvAt = (x, y, z) => { const v = new THREE.Vector4(x, y, z, 1).applyMatrix4(_texMat); return [+(v.x / v.w).toFixed(3), +(v.y / v.w).toFixed(3), +v.w.toFixed(2)]; };
      return { vcam: virtualCamera.position.toArray().map((v) => +v.toFixed(2)), cam: camera.position.toArray().map((v) => +v.toFixed(2)), uv: { near: uvAt(206, 0.171, 0), mid: uvAt(200, 0.171, 0), far: uvAt(193, 0.171, 0), side: uvAt(206, 0.171, 5) }, texMat: _texMat.elements.map((v) => +v.toFixed(3)) };
    },
    setOnReady(cb) { onReadyCb = cb; if (hdri.status !== 'loading' && PHASES.every((p) => hdri.loaded[p] || hdri.failed[p])) cb(hdri); },
    markEnvStale() { envAppliedKey = ''; },
    dispose() { if (oceanRT) oceanRT.dispose(); if (roadRT) roadRT.dispose(); pmrem.dispose(); },
  };
}
