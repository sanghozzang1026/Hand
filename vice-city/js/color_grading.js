// VANTA v2.8 — time-of-day / weather COLOR GRADING (lightweight, 3D canvas only)
// ---------------------------------------------------------------------------------------------
// Keeps ACESFilmicToneMapping (renderer) and layers a GPU-composited CSS grade ON TOP OF THE WEBGL CANVAS ONLY:
//   · canvas CSS filter  → contrast · saturation · brightness
//   · #grade-tint        → split toning (mix-blend-mode: soft-light)  highlight tint on top, shadow tint at bottom
//                          day: cool blue shadows + warm gold highlights · sunset: peach highlights + magenta-purple shadows
//                          night: deep-navy shadows + cyan/pink highlights · rain: cooler + slightly desaturated
//   · #grade-vignette    → soft cinematic vignette
// HUD / title / drawer live in separate DOM layers above (z-index 10/20/40) so text is never blurred or tinted.
// LOW preset: overlays are disabled (display:none, no canvas filter) → only the renderer's toneMappingExposure,
// zero extra post-processing passes or render targets on mobile.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (a, b, t) => [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];

// grading looks (per phase)
const LOOKS = {
  day:    { contrast: 1.065, saturation: 1.11, brightness: 1.005, hi: [255, 236, 198], hiA: 0.22, lo: [92, 146, 255], loA: 0.20, vig: 0.55 },
  sunset: { contrast: 1.085, saturation: 1.17, brightness: 1.000, hi: [255, 178, 124], hiA: 0.36, lo: [124, 62, 168], loA: 0.28, vig: 0.64 },
  night:  { contrast: 1.105, saturation: 1.07, brightness: 1.020, hi: [86, 224, 255], hiA: 0.24, lo: [10, 22, 74], loA: 0.36, vig: 0.80 },
};

export function createColorGrading({ canvas, app }) {
  const host = app || (canvas && canvas.parentElement);
  let tint = null, vig = null;
  if (host && typeof document !== 'undefined') {
    tint = document.createElement('div'); tint.id = 'grade-tint'; tint.setAttribute('aria-hidden', 'true');
    tint.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2;mix-blend-mode:soft-light;opacity:0;will-change:opacity,background;';
    vig = document.createElement('div'); vig.id = 'grade-vignette'; vig.setAttribute('aria-hidden', 'true');
    vig.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;will-change:opacity;' +
      'background:radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 44%, rgba(6,8,30,0.44) 100%);';
    host.appendChild(tint); host.appendChild(vig);
  }
  const state = {
    enabled: true, quality: 'high', phase: 'day',
    weights: { day: 1, sunset: 0, night: 0 },
    contrast: 1, saturation: 1, brightness: 1,
    highlights: 'rgb(255,236,198)', shadows: 'rgb(92,146,255)', hlAlpha: 0, shAlpha: 0,
    vignette: 0, canvasFilter: 'none', tintOpacity: 0, wetness: 0, night: 0,
    layers: ['canvas-css-filter', 'split-tone-soft-light', 'vignette'],
  };
  let last = { filter: '', bg: '', vig: '', op: '' };

  function setQuality(q) {
    state.quality = q || 'high';
    state.enabled = state.quality !== 'low';
    if (!state.enabled) {
      if (canvas) { canvas.style.filter = ''; }
      if (tint) { tint.style.opacity = '0'; tint.style.display = 'none'; }
      if (vig) { vig.style.display = 'none'; }
      state.canvasFilter = 'none'; state.tintOpacity = 0; state.vignette = 0; state.phase = 'off-low';
      last = { filter: '', bg: '', vig: '', op: '' };
    } else {
      if (tint) tint.style.display = '';
      if (vig) vig.style.display = '';
      last = { filter: '', bg: '', vig: '', op: '' };
    }
  }

  // env: world.envState { night, day, wetness, overcast } — called from tickV2 every frame
  function apply(env, quality) {
    if (quality && quality !== state.quality) setQuality(quality);
    if (!state.enabled) return state;
    const night = clamp01(env && env.night || 0);
    const day = clamp01(env && env.day != null ? env.day : 1 - night);
    const wet = clamp01(env && env.wetness || 0), overcast = clamp01(env && env.overcast || 0);
    state.night = night; state.wetness = wet;
    // phase weights (mirrors the HDRI sky blend so grading and sky agree)
    const wNight = sstep(0.34, 0.82, night);
    let wDay = sstep(0.52, 0.88, day) * (1 - wNight);
    let wSunset = clamp01(1 - wNight - wDay);
    state.weights = { day: +wDay.toFixed(3), sunset: +wSunset.toFixed(3), night: +wNight.toFixed(3) };
    state.phase = wNight >= 0.5 ? 'night' : (wSunset >= wDay ? 'sunset' : 'day');
    const D = LOOKS.day, S = LOOKS.sunset, N = LOOKS.night;
    let contrast = D.contrast * wDay + S.contrast * wSunset + N.contrast * wNight;
    let saturation = D.saturation * wDay + S.saturation * wSunset + N.saturation * wNight;
    let brightness = D.brightness * wDay + S.brightness * wSunset + N.brightness * wNight;
    const hi = rgb(D.hi, S.hi, wSunset / Math.max(1e-6, wDay + wSunset));
    let hiMix = rgb(hi, N.hi, wNight);
    const lo = rgb(D.lo, S.lo, wSunset / Math.max(1e-6, wDay + wSunset));
    let loMix = rgb(lo, N.lo, wNight);
    let hiA = D.hiA * wDay + S.hiA * wSunset + N.hiA * wNight;
    let loA = D.loA * wDay + S.loA * wSunset + N.loA * wNight;
    let vigO = D.vig * wDay + S.vig * wSunset + N.vig * wNight;
    // rain / thunderstorm: cooler, a touch desaturated, slightly deeper contrast + vignette
    if (wet > 0.05) {
      saturation *= 1 - 0.14 * wet;
      contrast *= 1 + 0.03 * wet;
      hiMix = rgb(hiMix, [150, 210, 255], 0.55 * wet);
      loMix = rgb(loMix, [16, 30, 78], 0.5 * wet);
      hiA *= 1 - 0.28 * wet;
      vigO = Math.min(1, vigO + 0.08 * wet);
    }
    if (overcast > 0.3) saturation *= 1 - 0.05 * overcast;
    contrast = Math.round(contrast * 1000) / 1000; saturation = Math.round(saturation * 1000) / 1000; brightness = Math.round(brightness * 1000) / 1000;
    hiA = Math.round(hiA * 100) / 100; loA = Math.round(loA * 100) / 100; vigO = Math.round(vigO * 100) / 100;
    const filter = `contrast(${contrast}) saturate(${saturation}) brightness(${brightness})`;
    const bg = `linear-gradient(180deg, rgba(${hiMix[0]},${hiMix[1]},${hiMix[2]},${hiA}) 0%, rgba(${hiMix[0]},${hiMix[1]},${hiMix[2]},0) 38%, rgba(${loMix[0]},${loMix[1]},${loMix[2]},0) 60%, rgba(${loMix[0]},${loMix[1]},${loMix[2]},${loA}) 100%)`;
    const vigS = String(vigO);
    if (canvas && filter !== last.filter) { canvas.style.filter = filter; last.filter = filter; }
    if (tint) {
      if (bg !== last.bg) { tint.style.background = bg; last.bg = bg; }
      if (last.op !== '1') { tint.style.opacity = '1'; last.op = '1'; }
    }
    if (vig && vigS !== last.vig) { vig.style.opacity = vigS; last.vig = vigS; }
    state.contrast = contrast; state.saturation = saturation; state.brightness = brightness;
    state.highlights = `rgb(${hiMix[0]},${hiMix[1]},${hiMix[2]})`; state.shadows = `rgb(${loMix[0]},${loMix[1]},${loMix[2]})`;
    state.hlAlpha = hiA; state.shAlpha = loA; state.vignette = vigO; state.canvasFilter = filter; state.tintOpacity = 1;
    return state;
  }

  function getState() { return { ...state, weights: { ...state.weights } }; }

  return { apply, setQuality, getState, get enabled() { return state.enabled; }, elements: { tint, vig } };
}
