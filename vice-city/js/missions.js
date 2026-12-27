// VANTA v2 — event-driven mission system (accept / progress / objectives / success / fail / rewards / cancel / retry / UI / localStorage)
import * as THREE from '../vendor/three.module.min.js';
import { MISSIONS, MISSION_LIST, MAIN_MISSIONS, MAIN_CHAIN_ORDER, MISSION_TYPES } from './missions_data.js';
import { groundHeight } from './layout.js';

const SAVE_KEY = 'vanta-v2-missions';

function defaultData() {
  return { completed: {}, chapters: {}, records: [], choices: {}, failed: null, current: null, lastCancelled: null, saveRecovered: false };
}

export function createMissionSystem({ scene, state, hooks }) {
  const data = defaultData();
  const root = new THREE.Group(); root.name = 'missionSystem'; scene.add(root);
  // start markers for main missions
  const startRings = {};
  const colorByIndex = [0x27f4ff, 0xff4f8f, 0xffb347, 0x4f8dff, 0xb06bff];
  MAIN_MISSIONS.forEach((m, i) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: colorByIndex[i], transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.72, 40), mat);
    ring.rotation.x = -Math.PI / 2;
    const y = groundHeight(m.startingLocation.x, m.startingLocation.z) + 0.04;
    ring.position.set(m.startingLocation.x, y, m.startingLocation.z);
    g.add(ring);
    const beamMat = new THREE.MeshBasicMaterial({ color: colorByIndex[i], transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.50, 3.0, 12, 1, true), beamMat);
    beam.position.set(m.startingLocation.x, y + 1.55, m.startingLocation.z); g.add(beam);
    g.visible = true; root.add(g); startRings[m.id] = { group: g, ring, beam, mat, beamMat, phase: i * 0.7 };
  });
  const activeGroup = new THREE.Group(); activeGroup.visible = false; root.add(activeGroup);
  const activeMat = new THREE.MeshBasicMaterial({ color: 0x27f4ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const activeRing = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.6, 48), activeMat);
  activeRing.rotation.x = -Math.PI / 2; activeGroup.add(activeRing);
  const activeBeamMat = new THREE.MeshBasicMaterial({ color: 0x27f4ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const activeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.9, 5.2, 14, 1, true), activeBeamMat);
  activeGroup.add(activeBeam);

  let collectibles = []; // { x,z, mesh, collected, objectiveId, name }
  let uiBound = false;
  let uiRefs = {};
  let lastHudText = '';

  function safeParse(raw) {
    try {
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, value: null };
      return { ok: true, value: obj };
    } catch (e) { return { ok: false, value: null }; }
  }
  function sanitize(raw) {
    const d = defaultData();
    if (!raw || typeof raw !== 'object') { d.saveRecovered = true; return d; }
    try {
      if (raw.completed && typeof raw.completed === 'object') for (const k of Object.keys(MISSIONS)) if (raw.completed[k] === true) d.completed[k] = true;
      if (raw.chapters && typeof raw.chapters === 'object') for (const k in raw.chapters) if (Number.isFinite(Number(raw.chapters[k]))) d.chapters[k] = Number(raw.chapters[k]);
      if (Array.isArray(raw.records)) d.records = raw.records.filter((r) => r && typeof r === 'object').slice(-80);
      if (raw.choices && typeof raw.choices === 'object') d.choices = { ...raw.choices };
      if (raw.failed && MISSIONS[raw.failed.id]) d.failed = { id: raw.failed.id, reason: String(raw.failed.reason || '') };
      if (raw.current && MISSIONS[raw.current.id]) {
        const def = MISSIONS[raw.current.id];
        const idx = Math.max(0, Math.min(def.objectives.length - 1, Number(raw.current.objectiveIndex) || 0));
        d.current = {
          id: def.id, objectiveIndex: idx, status: 'active',
          objectiveStates: def.objectives.map((o, i) => i < idx ? 'done' : (i === idx ? 'active' : 'pending')),
          collected: Array.isArray(raw.current.collected) ? raw.current.collected.slice() : [],
          surviveT: Math.max(0, Number(raw.current.surviveT) || 0),
          timeLeft: Number.isFinite(Number(raw.current.timeLeft)) ? Math.max(1, Number(raw.current.timeLeft)) : (def.failureConditions?.timeLimit || 600),
          startedAt: Number(raw.current.startedAt) || Date.now(), chaseStarted: false, choice: null,
        };
      }
    } catch (e) { d.saveRecovered = true; }
    return d;
  }
  function load() {
    let raw = null, recovered = false;
    try { const s = localStorage.getItem(SAVE_KEY); if (s) { const p = safeParse(s); if (p.ok) raw = p.value; else recovered = true; } } catch (e) { recovered = true; }
    const clean = sanitize(raw);
    Object.assign(data, clean);
    if (recovered) data.saveRecovered = true;
  }
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, completed: data.completed, chapters: data.chapters, records: data.records, choices: data.choices, failed: data.failed, current: data.current ? { id: data.current.id, objectiveIndex: data.current.objectiveIndex, collected: data.current.collected, surviveT: data.current.surviveT, timeLeft: data.current.timeLeft, startedAt: data.current.startedAt } : null }));
    } catch (e) {}
    if (hooks.save) hooks.save('missions');
  }
  function getSaveData() { return { version: 2, completed: { ...data.completed }, chapters: { ...data.chapters }, records: data.records.slice(-80), choices: { ...data.choices }, failed: data.failed ? { ...data.failed } : null, current: data.current ? { id: data.current.id, objectiveIndex: data.current.objectiveIndex, collected: data.current.collected.slice(), surviveT: data.current.surviveT, timeLeft: data.current.timeLeft, startedAt: data.current.startedAt } : null }; }
  function restoreSaveData(raw) {
    const clean = sanitize(raw);
    Object.assign(data, clean);
    // rebuild world objects for a restored active mission
    if (data.current) {
      const def = MISSIONS[data.current.id], obj = def.objectives[data.current.objectiveIndex];
      activeGroup.visible = true; updateActiveRing();
      if (obj && obj.type === 'collect') spawnCollectibles(obj);
      if (obj && obj.type === 'survive' && data.current.surviveT < obj.duration) { data.current.chaseStarted = true; if (hooks.startChase) hooks.startChase(obj.chaseLevel || 2); }
    } else { activeGroup.visible = false; }
    renderUI();
  }

  function isUnlocked(def) {
    if (!def || def.type !== 'MAIN') return true;
    const pos = MAIN_CHAIN_ORDER.indexOf(def.id);
    if (pos <= 0) return true;
    return !!data.completed[MAIN_CHAIN_ORDER[pos - 1]];
  }
  function currentDef() { return data.current ? MISSIONS[data.current.id] : null; }

  function clearCollectibles() { for (const c of collectibles) { if (c.mesh) { root.remove(c.mesh); c.mesh.geometry.dispose?.(); c.mesh.material.dispose?.(); } } collectibles = []; }
  function spawnCollectibles(obj) {
    clearCollectibles();
    if (!obj || !obj.points) return;
    for (const p of obj.points) {
      const g = new THREE.OctahedronGeometry(0.48, 0);
      const mat = new THREE.MeshStandardMaterial({ color: 0x27f4ff, emissive: 0x27f4ff, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.6 });
      const mesh = new THREE.Mesh(g, mat);
      const y = groundHeight(p.x, p.z) + 1.15;
      mesh.position.set(p.x, y, p.z);
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 28), new THREE.MeshBasicMaterial({ color: 0x27f4ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = -1.0; mesh.add(halo);
      root.add(mesh);
      collectibles.push({ x: p.x, z: p.z, name: p.name, mesh, objectiveId: obj.id, collected: data.current && data.current.collected.includes(p.name) });
      if (data.current && data.current.collected.includes(p.name)) mesh.visible = false;
    }
  }
  function updateActiveRing() {
    const def = currentDef(); if (!def) { activeGroup.visible = false; return; }
    const o = def.objectives[data.current.objectiveIndex];
    let t = o && o.target ? o.target : null;
    if (!t && o && Array.isArray(o.points)) t = o.points.find((p) => !data.current.collected.includes(p.name)) || o.points[0];
    if (!t) t = def.startingLocation;
    const px = t.x, pz = t.z, y = groundHeight(px, pz) + 0.05;
    activeGroup.position.set(px, y, pz);
    activeGroup.visible = true;
  }

  function showDialogue(def, line) {
    if (!line) return;
    if (hooks.showCast) hooks.showCast(line.speaker, line.speaker === 'ryan' || line.speaker === 'bradley' || line.speaker === 'victor' ? 'right' : 'left', { duration: 3600 });
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`💬 ${line.text}`, '', 3600);
    if (hooks.audio && hooks.audio.dialogBlip) hooks.audio.dialogBlip();
  }

  function activateObjective() {
    const def = currentDef(); if (!def) return;
    const cur = data.current; const o = def.objectives[cur.objectiveIndex];
    if (!o) return;
    cur.objectiveStates[cur.objectiveIndex] = 'active';
    clearCollectibles();
    if (o.type === 'collect') spawnCollectibles(o);
    if (o.type === 'survive') {
      cur.chaseStarted = true; cur.surviveT = 0;
      if (hooks.startChase) hooks.startChase(o.chaseLevel || 2, o.duration);
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🚨 경찰 추격 시작! ${o.duration}초 동안 버티세요`, 'pink', 3200);
    }
    if (o.type === 'talk') {
      const line = def.dialogue?.find((l) => l.speaker === o.npc) || def.dialogue?.[0];
      showDialogue(def, line || { speaker: o.npc, text: o.text });
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`💡 가까이 가서 E(대화) — ${o.text}`, '', 2600);
    }
    updateActiveRing();
    save();
    renderUI();
  }

  function completeObjective() {
    const def = currentDef(); if (!def || !data.current) return;
    const cur = data.current;
    cur.objectiveStates[cur.objectiveIndex] = 'done';
    if (hooks.ui && hooks.ui.objectiveDone) hooks.audio?.money?.(120);
    if (cur.objectiveIndex + 1 < def.objectives.length) {
      cur.objectiveIndex++;
      activateObjective();
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`✔ 목표 완료 — ${def.objectives[cur.objectiveIndex].text}`, '', 2200);
    } else {
      completeMission();
    }
  }

  function completeMission() {
    const def = currentDef(); if (!def || !data.current) return;
    const cur = data.current;
    data.completed[def.id] = true;
    if (def.chapter) data.chapters[def.chapter] = true;
    data.records.push({ id: def.id, name: def.name, result: 'success', at: new Date().toISOString(), cash: def.rewards?.cash || 0 });
    if (cur.choice) data.choices[def.id] = cur.choice;
    const rewards = def.rewards || {};
    if (rewards.cash && hooks.addCash) hooks.addCash(rewards.cash, 'mission:' + def.id);
    if (rewards.affinity && hooks.addAffinity) for (const [k, v] of Object.entries(rewards.affinity)) hooks.addAffinity(k, v);
    // stop any chase
    if (hooks.stopChase) hooks.stopChase();
    clearCollectibles();
    data.current = null; data.failed = null;
    activeGroup.visible = false;
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`✅ 미션 완료: ${def.name} · +$${rewards.cash || 0}`, 'green', 4300);
    const npc = def.startingNpc; if (hooks.showCast && npc) hooks.showCast(npc, 'left', { duration: 3400 });
    if (hooks.audio && hooks.audio.missionSuccess) hooks.audio.missionSuccess();
    if (def.id === 'M5_FINAL') { const ch = data.choices.M5_FINAL; const opt = def.objectives.find((o) => o.type === 'choice')?.options.find((x) => x.id === ch); if (opt?.ending && hooks.onEndingChoice) hooks.onEndingChoice(opt.ending); }
    if (def.chapter && hooks.onMissionChapterComplete) hooks.onMissionChapterComplete(def.chapter, def.id);
    if (hooks.ui && hooks.ui.hideObjective && !state.mission) hooks.ui.hideObjective();
    save(); renderUI();
  }

  function accept(id, opts = {}) {
    const def = MISSIONS[id];
    if (!def) return { ok: false, reason: 'unknown_mission' };
    if (data.current) return { ok: false, reason: 'mission_already_active', active: data.current.id };
    if (!isUnlocked(def) && !opts.force) {
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast('🔒 이전 메인 챕터를 먼저 완료해야 합니다', 'pink', 2200);
      return { ok: false, reason: 'locked' };
    }
    data.failed = null;
    data.current = {
      id: def.id, objectiveIndex: 0, status: 'active',
      objectiveStates: def.objectives.map((_, i) => i === 0 ? 'active' : 'pending'),
      collected: [], surviveT: 0, timeLeft: def.failureConditions?.timeLimit || 600,
      startedAt: Date.now(), chaseStarted: false, choice: null,
    };
    if (hooks.audio && hooks.audio.missionStart) hooks.audio.missionStart();
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`📜 미션 수락: ${def.name}`, 'gold', 2800);
    const line = def.dialogue?.[0]; if (line) showDialogue(def, line);
    if (hooks.showCast && def.startingNpc) hooks.showCast(def.startingNpc, 'left', { duration: 3200 });
    activateObjective();
    save(); renderUI();
    return { ok: true, active: data.current.id, objective: def.objectives[0].id };
  }

  function fail(reason = '미션 실패') {
    if (!data.current) return { ok: false };
    const def = currentDef();
    data.failed = { id: data.current.id, reason };
    data.records.push({ id: def.id, name: def.name, result: 'fail', at: new Date().toISOString(), reason });
    if (hooks.stopChase) hooks.stopChase();
    clearCollectibles(); activeGroup.visible = false;
    data.current = null;
    if (hooks.audio && hooks.audio.missionFail) hooks.audio.missionFail();
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`❌ 미션 실패: ${def.name} — ${reason}`, 'pink', 3800);
    if (hooks.ui && hooks.ui.hideObjective && !state.mission) hooks.ui.hideObjective();
    save(); renderUI();
    return { ok: true, failed: def.id, reason };
  }
  function cancel() {
    if (!data.current) return { ok: false, reason: 'no_active_mission' };
    const def = currentDef();
    if (hooks.stopChase) hooks.stopChase();
    clearCollectibles(); activeGroup.visible = false;
    data.current = null; data.lastCancelled = def.id;
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`↩ 미션 취소: ${def.name}`, '', 2400);
    if (hooks.ui && hooks.ui.hideObjective && !state.mission) hooks.ui.hideObjective();
    save(); renderUI();
    return { ok: true, cancelled: def.id };
  }
  function retry() {
    const id = data.failed?.id || data.lastCancelled;
    if (!id || !MISSIONS[id]) return { ok: false, reason: 'nothing_to_retry' };
    data.failed = null;
    return accept(id, { force: true });
  }

  function choose(optionId) {
    if (!data.current) return { ok: false, reason: 'no_active_mission' };
    const def = currentDef(); const o = def.objectives[data.current.objectiveIndex];
    if (!o || o.type !== 'choice') return { ok: false, reason: 'not_choice_objective' };
    const opt = o.options.find((x) => x.id === optionId);
    if (!opt) return { ok: false, reason: 'invalid_option' };
    data.current.choice = optionId;
    data.choices[def.id] = optionId;
    if (opt.affinity && hooks.addAffinity) for (const [k, v] of Object.entries(opt.affinity)) hooks.addAffinity(k, v);
    if (opt.ending && hooks.onEndingChoice) hooks.onEndingChoice(opt.ending);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`⚖ 선택: ${opt.text}`, 'gold', 3200);
    if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick();
    completeObjective();
    return { ok: true, chosen: optionId };
  }

  function tryInteract(ctx) {
    if (!ctx || ctx.kind !== 'mission_action') return false;
    if (ctx.action === 'accept') { accept(ctx.missionId); return true; }
    if (ctx.action === 'talk') {
      if (!data.current) return false;
      const def = currentDef(); const o = def.objectives[data.current.objectiveIndex];
      if (!o || o.type !== 'talk') return false;
      if (hooks.showCast && o.npc) hooks.showCast(o.npc, 'left', { duration: 3200 });
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`💬 ${o.line || o.text}`, '', 3200);
      if (hooks.audio && hooks.audio.dialogBlip) hooks.audio.dialogBlip();
      completeObjective();
      return true;
    }
    return false;
  }

  function getContext(px, pz, driving) {
    if (data.current) {
      const def = currentDef(); const o = def.objectives[data.current.objectiveIndex];
      if (o && o.type === 'talk' && !driving) {
        const d = Math.hypot(px - o.target.x, pz - o.target.z);
        if (d <= (o.radius || 6)) return { kind: 'mission_action', action: 'talk', missionId: def.id, text: `대화 · ${o.text}`, touch: '대화' };
      }
      return null;
    }
    // available mission starting spots nearby (main missions + side)
    let best = null, bd = 5.0;
    for (const def of MISSION_LIST) {
      if (def.type === 'MAIN' && data.completed[def.id]) continue;
      if (!isUnlocked(def)) continue;
      const sl = def.startingLocation; const d = Math.hypot(px - sl.x, pz - sl.z);
      if (d < Math.min(bd, sl.radius || 5)) { bd = d; best = def; }
    }
    if (best) return { kind: 'mission_action', action: 'accept', missionId: best.id, text: `미션 수락 · ${best.name}`, touch: '수락' };
    return null;
  }

  function update(dt) {
    // pulse start rings & active ring
    const t = state.worldTime || 0;
    for (const id in startRings) {
      const r = startRings[id]; const def = MISSIONS[id];
      const show = !data.completed[id] && !data.current && isUnlocked(def) && state.mode === 'play';
      r.group.visible = show;
      if (show) {
        const p = 0.5 + 0.5 * Math.sin(t * 2.2 + r.phase);
        r.mat.opacity = 0.35 + 0.45 * p; r.beamMat.opacity = 0.08 + 0.14 * p;
        const sc = 1 + 0.05 * p; r.ring.scale.set(sc, sc, 1);
      }
    }
    if (activeGroup.visible) {
      const p = 0.5 + 0.5 * Math.sin(t * 3.0);
      activeMat.opacity = 0.5 + 0.4 * p; activeBeamMat.opacity = 0.1 + 0.2 * p;
      activeRing.rotation.z = t * 0.5;
      for (const c of collectibles) if (c.mesh && !c.collected) { c.mesh.rotation.y = t * 1.5; c.mesh.position.y = groundHeight(c.x, c.z) + 1.15 + Math.sin(t * 2.4 + c.x) * 0.12; }
    }
    if (!data.current) return;
    const def = currentDef(); const cur = data.current;
    if (!def) { data.current = null; return; }
    // failure time limit
    cur.timeLeft -= dt;
    if (cur.timeLeft <= 0) { fail('제한 시간 초과'); return; }
    const px = state.driving ? state.driving.x : state.player.x;
    const pz = state.driving ? state.driving.z : state.player.z;
    const o = def.objectives[cur.objectiveIndex];
    if (!o) return;
    let hudVal = '';
    let warn = false;
    if (o.type === 'reach') {
      const d = Math.hypot(px - o.target.x, pz - o.target.z);
      hudVal = `${Math.max(0, Math.round(d))}m`;
      if (d <= o.radius) { completeObjective(); return; }
    } else if (o.type === 'drive') {
      const d = Math.hypot(px - o.target.x, pz - o.target.z);
      hudVal = state.driving ? `${Math.max(0, Math.round(d))}m` : '차량 탑승 필요';
      warn = !state.driving;
      if (state.driving && d <= o.radius) { completeObjective(); return; }
    } else if (o.type === 'collect') {
      for (const c of collectibles) {
        if (c.collected || c.objectiveId !== o.id) continue;
        if (Math.hypot(px - c.x, pz - c.z) <= (o.radius || 3.4)) {
          c.collected = true; if (c.mesh) c.mesh.visible = false;
          if (!cur.collected.includes(c.name)) cur.collected.push(c.name);
          if (hooks.audio && hooks.audio.money) hooks.audio.money(100);
          if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`📦 수집: ${c.name} (${cur.collected.length}/${o.count})`, 'gold', 2200);
          updateActiveRing(); save();
          if (cur.collected.length >= (o.count || o.points.length)) { completeObjective(); return; }
        }
      }
      hudVal = `${cur.collected.length}/${o.count || o.points.length}`;
    } else if (o.type === 'survive') {
      if (!cur.chaseStarted && hooks.startChase) { cur.chaseStarted = true; hooks.startChase(o.chaseLevel || 2, o.duration); }
      if (state.wanted >= 1) cur.surviveT += dt;
      const remain = Math.max(0, (o.duration || 10) - cur.surviveT);
      hudVal = `★${state.wanted} · ${remain.toFixed(1)}s`;
      warn = state.wanted < 1;
      if (cur.surviveT >= (o.duration || 10)) { if (hooks.stopChase) hooks.stopChase(); completeObjective(); return; }
    } else if (o.type === 'talk') {
      const d = Math.hypot(px - o.target.x, pz - o.target.z);
      hudVal = d <= (o.radius || 6) ? 'E 대화' : `${Math.round(d)}m`;
    } else if (o.type === 'choice') {
      hudVal = '선택 대기';
    }
    const text = `${def.name.replace('CHAPTER ', 'CH')} — ${o.text} · ${hudVal || '진행'}`;
    if (hooks.ui && hooks.ui.setObjective) {
      if (text !== lastHudText || forceHud) { lastHudText = text; hooks.ui.setObjective(`${def.name.replace('CHAPTER ', 'CH')} — ${o.text}`, hudVal || '진행', warn); forceHud = false; }
    }
    if (hooks.ui && hooks.ui.setMissionHud) hooks.ui.setMissionHud(def.name, o.text, hudVal, warn);
  }
  let forceHud = true;

  // ---------------- UI rendering (≡ 메뉴 → 📜 미션)
  function bindUI() {
    if (uiBound) return;
    const mainRoot = document.getElementById('mission-main-list');
    const sideRoot = document.getElementById('mission-side-list');
    const actRoot = document.getElementById('mission-active-card');
    const recRoot = document.getElementById('mission-records');
    uiRefs = { mainRoot, sideRoot, actRoot, recRoot };
    const onClick = (e) => {
      const b = e.target.closest('button[data-mact]'); if (!b) return;
      const act = b.dataset.mact, id = b.dataset.mid, opt = b.dataset.opt;
      if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick();
      if (act === 'accept') accept(id);
      else if (act === 'cancel') cancel();
      else if (act === 'retry') retry();
      else if (act === 'choice') choose(opt);
      else if (act === 'talk') { if (data.current) { const def = currentDef(); const o = def.objectives[data.current.objectiveIndex]; if (o?.type === 'talk') completeObjective(); } }
    };
    for (const el of [mainRoot, sideRoot, actRoot, recRoot]) if (el) el.addEventListener('click', onClick);
    uiBound = true;
  }
  function missionCard(def, { compact = false } = {}) {
    const done = !!data.completed[def.id], active = data.current && data.current.id === def.id, locked = !isUnlocked(def);
    const t = MISSION_TYPES[def.type] || MISSION_TYPES.MAIN;
    const status = active ? '진행 중' : done ? '완료' : locked ? '잠김' : (def.type === 'MAIN' ? '수락 가능' : '가능');
    let btns = '';
    if (active) {
      btns = `<button type="button" class="mm-btn" data-mact="cancel" data-mid="${def.id}">취소</button>`;
    } else if (done) {
      btns = `<button type="button" class="mm-btn ghost" data-mact="accept" data-mid="${def.id}">다시 도전</button>`;
    } else if (locked) {
      btns = `<span class="mm-lock">🔒 이전 챕터 완료 필요</span>`;
    } else {
      btns = `<button type="button" class="mm-btn primary" data-mact="accept" data-mid="${def.id}">수락</button>`;
    }
    const objSummary = def.objectives.map((o) => `<li>${o.text}</li>`).join('');
    return `<div class="main-mission-card ${active ? 'active' : ''} ${done ? 'done' : ''}" style="--mt:${t.color}">
      <div class="mm-top"><span class="mm-type">${t.icon} ${def.type}${def.chapter ? ' · CH.' + def.chapter : ''}</span><span class="mm-status">${status}</span></div>
      <b class="mm-name">${def.name}</b>
      <p class="mm-desc">${def.description}</p>
      ${compact ? '' : `<ul class="mm-objs">${objSummary}</ul>`}
      <div class="mm-foot"><span class="mm-reward">+$${def.rewards?.cash || 0}</span>${btns}</div>
    </div>`;
  }
  function renderUI() {
    bindUI();
    if (uiRefs.mainRoot) uiRefs.mainRoot.innerHTML = MAIN_MISSIONS.map((m) => missionCard(m, { compact: false })).join('');
    if (uiRefs.sideRoot) uiRefs.sideRoot.innerHTML = MISSION_LIST.filter((m) => m.type !== 'MAIN').map((m) => missionCard(m, { compact: true })).join('');
    if (uiRefs.actRoot) {
      if (data.current) {
        const def = currentDef(); const cur = data.current; const o = def.objectives[cur.objectiveIndex];
        const steps = def.objectives.map((ob, i) => `<li class="${cur.objectiveStates[i]}">${i < cur.objectiveIndex ? '✔' : i === cur.objectiveIndex ? '▶' : '○'} ${ob.text}</li>`).join('');
        const choices = o && o.type === 'choice' ? `<div class="mm-choices">${o.options.map((op) => `<button type="button" class="mm-choice" data-mact="choice" data-mid="${def.id}" data-opt="${op.id}">${op.text}</button>`).join('')}</div>` : '';
        const talkBtn = o && o.type === 'talk' ? `<button type="button" class="mm-btn primary" data-mact="talk" data-mid="${def.id}">💬 대화 진행</button>` : '';
        uiRefs.actRoot.innerHTML = `<div class="mm-active-head"><span>● ACTIVE MISSION</span><b>${def.name}</b><small>남은 시간 ${Math.max(0, Math.round(cur.timeLeft))}s</small></div>
          <ul class="mm-steps">${steps}</ul>${choices}${talkBtn}
          <div class="mm-active-actions"><button type="button" class="mm-btn" data-mact="cancel" data-mid="${def.id}">미션 취소</button></div>`;
      } else if (data.failed) {
        const def = MISSIONS[data.failed.id];
        uiRefs.actRoot.innerHTML = `<div class="mm-active-head failed"><span>● MISSION FAILED</span><b>${def?.name || data.failed.id}</b><small>${data.failed.reason || ''}</small></div>
          <button type="button" class="mm-btn primary" data-mact="retry">재시도</button>`;
      } else {
        uiRefs.actRoot.innerHTML = `<p class="mm-empty">진행 중인 메인 미션이 없습니다. 위 카드에서 수락하거나, 도시의 시작 마커/인물에게 다가가 E를 누르세요.</p>`;
      }
    }
    if (uiRefs.recRoot) {
      const recs = data.records.slice(-6).reverse();
      uiRefs.recRoot.innerHTML = recs.length ? recs.map((r) => `<div class="mm-rec ${r.result}"><b>${r.id}</b><span>${r.result === 'success' ? '완료' : '실패'}</span><small>${r.cash ? '+' + r.cash + ' · ' : ''}${r.reason || ''}</small></div>`).join('') : '<p class="mm-empty">아직 미션 기록이 없습니다.</p>';
    }
  }

  // ---------------- load state and restore
  load();
  // initial saved current: rebuild objects after load
  if (data.current) {
    const def = currentDef(); const o = def.objectives[data.current.objectiveIndex];
    activeGroup.visible = true; updateActiveRing();
    if (o?.type === 'collect') spawnCollectibles(o);
  }
  renderUI();

  function getSnapshot() {
    const def = currentDef();
    return {
      active: data.current ? { id: data.current.id, name: def.name, objectiveIndex: data.current.objectiveIndex, objective: def.objectives[data.current.objectiveIndex]?.id, objectiveStates: data.current.objectiveStates.slice(), collected: data.current.collected.slice(), surviveT: +(data.current.surviveT || 0).toFixed(1), timeLeft: +Math.max(0, data.current.timeLeft).toFixed(1), choice: data.current.choice } : null,
      completed: { ...data.completed }, chapters: { ...data.chapters }, choices: { ...data.choices },
      failed: data.failed ? { ...data.failed } : null, records: data.records.slice(-10), types: Object.keys(MISSION_TYPES),
      mainCount: MAIN_MISSIONS.length, sideCount: MISSION_LIST.length - MAIN_MISSIONS.length, totalCount: MISSION_LIST.length,
      requiredFields: ['id', 'name', 'description', 'startingNpc', 'startingLocation', 'objectives', 'completionConditions', 'failureConditions', 'rewards', 'nextMissionId'],
      fieldCompleteness: MISSION_LIST.every((m) => ['id', 'name', 'description', 'startingNpc', 'startingLocation', 'objectives', 'completionConditions', 'failureConditions', 'rewards', 'nextMissionId'].every((f) => m[f] !== undefined)),
      saveRecovered: data.saveRecovered,
    };
  }
  function unlockAll() { for (const id of MAIN_CHAIN_ORDER) data.completed[id] = true; save(); renderUI(); return getSnapshot(); }
  function resetAll() { Object.assign(data, defaultData()); clearCollectibles(); activeGroup.visible = false; save(); renderUI(); return getSnapshot(); }

  return {
    accept, fail, cancel, retry, choose, tryInteract, getContext, update, getSaveData, restoreSaveData, getSnapshot, unlockAll, resetAll, renderUI,
    completeObjective, isUnlocked, list: MISSION_LIST, types: MISSION_TYPES,
    get current() { return data.current; }, get currentDef() { return currentDef(); }, get data() { return data; },
    ui: uiRefs,
  };
}
