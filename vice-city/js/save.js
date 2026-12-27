// VANTA v2 — complete autosave & continue (localStorage, visibilitychange/beforeunload, corrupt JSON recovery, new game reset)
const SAVE_KEY = 'vanta-v2-save';
const ALL_KEYS = [SAVE_KEY, 'vanta-v2-economy', 'vanta-v2-story', 'vanta-v2-missions', 'sunset-vice-quality', 'sunset-vice-character', 'sunset-vice-mute', 'sunset-vice-bgm'];

export function createSaveSystem({ state, systems, hooks }) {
  let loaded = false, recovered = false, saveTimer = null, dirty = true, lastReason = 'boot';
  let saveCount = 0, lastSavedAt = null, offlineElapsedSec = 0, initialLoad = null;
  let resetPending = false, resetting = false;
  let bound = false;

  function safeParse(text) {
    try {
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false };
      return { ok: true, value: obj };
    } catch (e) { return { ok: false }; }
  }

  function collectCore() {
    // main game state handled by main.js hooks
    return hooks.collectMain ? hooks.collectMain() : {};
  }
  function collectAll() {
    const core = collectCore();
    const sub = systems.collectSub ? systems.collectSub() : {};
    return { version: 2, savedAt: Date.now(), lastSavedAt: new Date().toISOString(), ...sub, ...core };
  }

  function saveNow(reason = 'manual') {
    if (resetting) return { ok: false, reason: 'resetting' };
    if (!state.bootReady) return { ok: false, reason: 'not_ready' };
    try {
      const data = collectAll();
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      // also write sub keys so independent reload of each module survives
      if (systems.persistSub) systems.persistSub();
      saveCount++; lastReason = reason; lastSavedAt = data.lastSavedAt; dirty = false;
      const st = document.getElementById('save-status');
      if (st) st.textContent = `💾 자동 저장됨 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} (${reason})`;
      return { ok: true, savedAt: data.lastSavedAt, bytes: JSON.stringify(data).length };
    } catch (e) {
      const st = document.getElementById('save-status');
      if (st) st.textContent = '⚠ 저장 공간 오류 — localStorage를 확인하세요';
      return { ok: false, reason: 'write_error', error: String(e && e.message || e) };
    }
  }
  function requestSave(reason = 'change') {
    dirty = true; lastReason = reason;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveTimer = null; saveNow(reason); }, 450);
  }

  function loadAndApply() {
    let raw = null, bad = false;
    try {
      const s = localStorage.getItem(SAVE_KEY);
      if (s) { const p = safeParse(s); if (p.ok) raw = p.value; else { bad = true; recovered = true; } }
      else {
        // fallback: try per-module keys from a previous partial session
        const eco = localStorage.getItem('vanta-v2-economy'), story = localStorage.getItem('vanta-v2-story'), mis = localStorage.getItem('vanta-v2-missions');
        if (eco || story || mis) {
          raw = { version: 2, savedAt: Date.now(), partial: true };
          if (eco) { const p = safeParse(eco); if (p.ok) raw.economy = p.value; }
          if (story) { const p = safeParse(story); if (p.ok) raw.story = p.value; }
          if (mis) { const p = safeParse(mis); if (p.ok) raw.missions = p.value; }
        }
      }
    } catch (e) { bad = true; recovered = true; }
    if (!raw) { loaded = true; initialLoad = { loaded: false, recovered: bad }; attachListeners(); return initialLoad; }
    try {
      // sanitize core defaults
      const core = {
        quality: ['low', 'medium', 'high', 'ultra'].includes(raw.quality) ? raw.quality : null,
        character: raw.character === 'male' ? 'male' : (raw.character === 'female' ? 'female' : null),
        muted: !!raw.muted, bgmOn: raw.bgmOn !== false,
        player: raw.player && Number.isFinite(Number(raw.player.x)) && Number.isFinite(Number(raw.player.z)) ? { x: Number(raw.player.x), z: Number(raw.player.z), yaw: Number(raw.player.yaw) || 0, character: raw.character } : null,
        driving: raw.driving && typeof raw.driving === 'object' ? { id: String(raw.driving.id || ''), type: raw.driving.type || 'supercar', x: Number(raw.driving.x) || 0, z: Number(raw.driving.z) || 0, yaw: Number(raw.driving.yaw) || 0, color: raw.driving.color ?? null, owned: !!raw.driving.owned } : null,
        cash: Number.isFinite(Number(raw.cash)) ? Math.max(0, Math.round(Number(raw.cash))) : null,
        paintIndex: Number.isFinite(Number(raw.paintIndex)) ? Number(raw.paintIndex) : null,
        cameraMode: Number.isFinite(Number(raw.cameraMode)) ? Math.max(0, Math.min(2, Number(raw.cameraMode))) : null,
        world: raw.world && typeof raw.world === 'object' ? raw.world : null,
        savedAt: Number(raw.savedAt) || Date.now(),
      };
      offlineElapsedSec = Math.max(0, Math.min(60 * 60 * 24 * 30, (Date.now() - core.savedAt) / 1000));
      // restore sub systems with corrupt recovery
      if (systems.restoreSub) { try { systems.restoreSub(raw); } catch (e) { recovered = true; } }
      // restore main core state
      if (hooks.applyMain) { try { hooks.applyMain(core, raw); } catch (e) { recovered = true; console.warn('save apply partial', e); } }
      // world clock continuation (real elapsed reflected by wall clock + offline advance bookkeeping)
      if (systems.worldSim) {
        if (core.world && core.world.preview && core.world.preview.active) {
          const p = core.world.preview;
          systems.worldSim.setPreview({ hour: p.hour ?? null, minute: p.minute ?? 0, weather: p.weather ?? null, season: p.season ?? null });
        } else systems.worldSim.returnToRealtime();
        systems.worldSim.advanceOffline(offlineElapsedSec);
      }
      loaded = true; recovered = bad || recovered;
      initialLoad = { loaded: true, recovered, offlineElapsedSec: +offlineElapsedSec.toFixed(1), savedAt: core.savedAt, partial: !!raw.partial };
    } catch (e) {
      recovered = true; loaded = true;
      initialLoad = { loaded: false, recovered: true, error: String(e && e.message || e) };
    }
    attachListeners();
    return initialLoad;
  }

  function attachListeners() {
    if (bound) return; bound = true;
    try {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow('visibilitychange'); });
      window.addEventListener('beforeunload', () => { saveNow('beforeunload'); });
      window.addEventListener('pagehide', () => { saveNow('pagehide'); });
    } catch (e) {}
    setInterval(() => { if (state.bootReady && (dirty || saveCount === 0)) saveNow(dirty ? lastReason : 'periodic'); }, 5000);
    const yes = document.getElementById('btn-reset-yes'), no = document.getElementById('btn-reset-no'), btn = document.getElementById('btn-reset-game'), confirmBox = document.getElementById('reset-confirm');
    if (btn) btn.addEventListener('click', () => { resetPending = true; if (confirmBox) confirmBox.classList.remove('hidden'); });
    if (no) no.addEventListener('click', () => { resetPending = false; if (confirmBox) confirmBox.classList.add('hidden'); });
    if (yes) yes.addEventListener('click', () => { resetGame(true); });
    const resetBox = document.getElementById('tab-settings');
    if (resetBox && !document.getElementById('reset-confirm')) {
      const d = document.createElement('div'); d.id = 'reset-confirm'; d.className = 'reset-confirm hidden';
      d.innerHTML = `<p>새 게임을 시작하면 위치·돈·미션·스토리·보유 차량/부동산·구매 내역이 모두 초기화됩니다.</p><div><button type="button" id="btn-reset-yes" class="btn-wide pink">초기화 확인</button><button type="button" id="btn-reset-no" class="btn-wide">취소</button></div>`;
      resetBox.appendChild(d);
      document.getElementById('btn-reset-yes').addEventListener('click', () => resetGame(true));
      document.getElementById('btn-reset-no').addEventListener('click', () => { resetPending = false; d.classList.add('hidden'); });
    }
  }

  function requestReset() { resetPending = true; const c = document.getElementById('reset-confirm'); if (c) c.classList.remove('hidden'); return { confirmShown: true }; }
  function cancelReset() { resetPending = false; const c = document.getElementById('reset-confirm'); if (c) c.classList.add('hidden'); return { confirmShown: false }; }
  function clearAllKeys() {
    try { for (const k of ALL_KEYS) localStorage.removeItem(k); } catch (e) {}
    return { cleared: ALL_KEYS.slice() };
  }
  function resetGame(force = false) {
    if (!force) return requestReset();
    resetting = true;
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    clearAllKeys();
    try { if (hooks.resetWorld) hooks.resetWorld(); else location.reload(); } catch (e) { try { location.reload(); } catch (e2) {} }
    return { ok: true, reloading: true };
  }
  function getSnapshot() {
    return {
      loaded, recovered, saveCount, lastSavedAt, lastReason, offlineElapsedSec: +offlineElapsedSec.toFixed(1),
      dirty, resetPending, initialLoad, saveKey: SAVE_KEY,
      hasSave: (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })(),
      saveBytes: (() => { try { return (localStorage.getItem(SAVE_KEY) || '').length; } catch (e) { return 0; } })(),
    };
  }
  function markReady() { dirty = true; }

  return { loadAndApply, saveNow, requestSave, requestReset, cancelReset, resetGame, clearAllKeys, getSnapshot, markReady, collectAll };
}
