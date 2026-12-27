// SUNSET VICE — mission beacons, checkpoint rings, garage/drop & target markers
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, MISSION_DEFS } from './config.js';
import { makeSignTexture } from './textures.js';

function makeBeacon({ x, z, y = 0, color, label, poolTex, scale = 1 }) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const col = new THREE.Color(color);
  const ringMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const ring2Mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.12, 8, 44), ringMat); r1.rotation.x = Math.PI / 2; r1.position.y = 0.16; group.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.05, 6, 36), ring2Mat); r2.rotation.x = Math.PI / 2; r2.position.y = 0.18; group.add(r2);
  // rotating dashed outer ticks (six small boxes)
  const ticks = new THREE.Group(); group.add(ticks);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.12), ringMat);
    tick.position.set(Math.cos(a) * 3.15, 0.14, Math.sin(a) * 3.15); tick.rotation.y = -a; ticks.add(tick);
  }
  // ground glow
  const glowMat = new THREE.MeshBasicMaterial({ map: poolTex, color, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), glowMat); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.055; glow.renderOrder = 2; group.add(glow);
  // light beams
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.9, 11.5, 20, 1, true), beamMat); beam.position.y = 5.75; group.add(beam);
  const beam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.55, 11.5, 14, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam2.position.y = 5.75; group.add(beam2);
  // floating diamond icon
  const icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  icon.position.y = 4.0; group.add(icon);
  const iconGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: poolTex, color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  iconGlow.scale.set(2.6, 2.6, 1); iconGlow.position.y = 4.0; group.add(iconGlow);
  // label
  let labelSprite = null;
  if (label) {
    const tex = makeSignTexture(label, color, { width: 512, height: 128, fontPx: label.length > 8 ? 46 : 60 });
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    labelSprite = new THREE.Sprite(mat);
    labelSprite.scale.set(6.8, 1.7, 1); labelSprite.position.y = 5.65; group.add(labelSprite);
  }
  group.scale.setScalar(scale);
  return { group, r1, r2, ticks, glow, glowMat, beam, beam2, beamMat, icon, iconGlow, labelSprite, color, baseY: y, x, z };
}

function makeCheckpoint(def, poolTex) {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  const mainMat = new THREE.MeshBasicMaterial({ color: 0x27f4ff, toneMapped: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x27f4ff, toneMapped: false, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.17, 10, 56), mainMat);
  ring.position.y = 3.65; group.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.07, 8, 48), glowMat);
  ring2.position.y = 3.65; group.add(ring2);
  // inner vertical glow lines (left/right pillars of light)
  for (const sx of [1, -1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6.2, 0.12), mainMat);
    bar.position.set(sx * 3.95, 3.2, 0); group.add(bar);
  }
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), new THREE.MeshBasicMaterial({ color: 0x27f4ff, toneMapped: false }));
  cone.rotation.x = Math.PI; cone.position.y = 7.6; group.add(cone);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: poolTex, color: 0x27f4ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.06; group.add(ground);
  group.rotation.y = def.axis === 'x' ? Math.PI / 2 : 0;
  group.visible = false;
  group.userData = { mainMat, glowMat, cone, ring, ring2, groundMat: ground.material, coneMat: cone.material };
  return { group, mainMat, glowMat, coneMat: cone.material, groundMat: ground.material, def };
}

export function createMarkerSystem(scene, assets) {
  const root = new THREE.Group(); root.name = 'markers'; scene.add(root);
  const poolTex = assets.poolTex;
  const beacons = {};
  const labels = { race: 'RACE', survive: 'SURVIVE', recover: 'RECOVER' };
  for (const m of Object.values(MISSION_DEFS)) {
    const b = makeBeacon({ x: m.marker.x, z: m.marker.z, y: 0.02, color: m.color, label: labels[m.id] || m.id.toUpperCase(), poolTex, scale: 1.0 });
    root.add(b.group);
    beacons[m.id] = b;
  }
  const dropBeacon = makeBeacon({ x: WORLD.GARAGE_DROP.x, z: WORLD.GARAGE_DROP.z, y: 0.15, color: 0x5dffb0, label: 'GARAGE', poolTex, scale: 0.78 });
  root.add(dropBeacon.group);
  const targetBeacon = makeBeacon({ x: 0, z: 0, y: 0, color: 0xffd84d, label: 'TARGET', poolTex, scale: 0.86 });
  targetBeacon.group.visible = false;
  root.add(targetBeacon.group);
  const checkpoints = MISSION_DEFS.race.checkpoints.map((cp) => {
    const c = makeCheckpoint(cp, poolTex);
    root.add(c.group);
    return c;
  });
  let activeMission = null;
  let dropEmphasis = false;
  let targetVisible = false;

  function refreshVisibility() {
    for (const id of Object.keys(beacons)) beacons[id].group.visible = activeMission === null || activeMission !== id;
    if (activeMission === 'recover') {
      dropBeacon.group.visible = true;
      targetBeacon.group.visible = targetVisible;
    } else {
      dropBeacon.group.visible = true;
      targetBeacon.group.visible = false;
    }
  }
  refreshVisibility();

  function setActiveMission(id) {
    activeMission = id;
    if (id !== 'race') for (const c of checkpoints) c.group.visible = false;
    refreshVisibility();
  }
  function setDropEmphasis(on) { dropEmphasis = on; refreshVisibility(); }
  function setTargetVisible(on, pos) {
    targetVisible = on;
    if (on && pos) { targetBeacon.group.position.set(pos.x, pos.y ?? 0.15, pos.z); }
    refreshVisibility();
  }
  function moveTarget(pos) { targetBeacon.group.position.set(pos.x, pos.y ?? 0.15, pos.z); }

  function update(dt, time) {
    const anim = (b, speed = 1) => {
      if (!b.group.visible) return;
      b.ticks.rotation.y += dt * 0.55 * speed;
      b.icon.rotation.y += dt * 1.3 * speed;
      b.icon.position.y = 4.0 + Math.sin(time * 2.1) * 0.18;
      b.iconGlow.position.y = b.icon.position.y;
      b.r2.rotation.z = 0; // horizontal ring static; ticks spin instead
      b.glowMat.opacity = 0.48 + 0.16 * Math.sin(time * 2.4);
      b.beamMat.opacity = 0.085 + 0.03 * Math.sin(time * 1.9);
      if (b.labelSprite) b.labelSprite.position.y = 5.65 + Math.sin(time * 1.6) * 0.08;
    };
    for (const id of Object.keys(beacons)) anim(beacons[id], 1);
    anim(dropBeacon, dropEmphasis ? 1.6 : 0.7);
    anim(targetBeacon, 1.5);
    for (const c of checkpoints) {
      if (!c.group.visible) continue;
      const pulse = 1 + 0.025 * Math.sin(time * 4.2);
      c.group.scale.setScalar(pulse);
      c.coneMat.color.copy(c.mainMat.color);
      const cone = c.group.children[3];
      if (cone) cone.position.y = 7.6 + Math.sin(time * 3.1) * 0.25;
    }
  }

  return {
    root, beacons, dropBeacon, targetBeacon, checkpoints,
    setActiveMission, setDropEmphasis, setTargetVisible, moveTarget, refreshVisibility, update,
    get activeMission() { return activeMission; },
  };
}
