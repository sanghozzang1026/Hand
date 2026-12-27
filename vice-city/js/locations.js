// SUNSET VICE — 14 modern glass architecture landmarks (exterior facades + interiors) mapped onto city buildings
import * as THREE from '../vendor/three.module.min.js';

export const LOCATIONS = [
  { id: 'apartment', num: '01', file: 'assets/locations/01-apartment.jpg', name: 'OCEAN PALMS APARTMENT', kr: '오션 팜스 아파트', cat: 'APARTMENT', color: 0x4fc3ff,
    desc: '모던 콘크리트 프레임과 통유리 발코니가 겹겹이 오르는 해변가 고층 아파트. 선셋 라이트가 유리벽에 그대로 반사된다.', target: { x: -150, z: -58 } },
  { id: 'villa', num: '02', file: 'assets/locations/02-villa.jpg', name: 'COCONUT GROVE VILLA', kr: '코코넛 그로브 빌라', cat: 'LUXURY VILLA', color: 0xffd166,
    desc: '야자수 정원과 인피니티 풀, 2층 통유리 거실을 갖춘 조용한 고급 주택. 도심 소음이 닿지 않는 프라이빗 빌라.', target: { x: -90, z: 60 } },
  { id: 'store', num: '03', file: 'assets/locations/03-store.jpg', name: '24/7 CONVENIENCE', kr: '24/7 편의점', cat: 'CONVENIENCE STORE', color: 0x42d6a4, pair: 'store', cast: 'lucas', target: { x: 39, z: 40 },
    desc: '밤늦게까지 불이 켜진 통유리 편의점. 점원 루카스 테일러가 카운터 뒤에서 손님을 맞는다.' },
  { id: 'store-interior', num: '04', file: 'assets/locations/04-store-interior.jpg', name: '24/7 CONVENIENCE · INTERIOR', kr: '24/7 편의점 내부', cat: 'CONVENIENCE STORE · INTERIOR', color: 0x42d6a4, pair: 'store', cast: 'lucas', target: { x: 39, z: 40 },
    desc: '진열대 가득 음료와 스낵, 냉장고 불빛으로 가득한 24/7 편의점 내부. "Anything else?" — Lucas Taylor.' },
  { id: 'restaurant', num: '05', file: 'assets/locations/05-restaurant.jpg', name: 'MIRAMAR RESTAURANT', kr: '미라마 레스토랑', cat: 'RESTAURANT · INTERIOR', color: 0xff8a4c, target: { x: 30, z: -60 },
    desc: '따뜻한 펜던트 조명과 오픈 키친이 어우러진 모던 다이닝. 창밖으로 다운타운 스카이라인이 내려다보인다.' },
  { id: 'gas', num: '06', file: 'assets/locations/06-gas-station.jpg', name: 'SUNSET FUEL', kr: '선셋 주유소', cat: 'GAS STATION', color: 0xff5f5f, target: { x: -28, z: 112 },
    desc: '유리 캐노피와 LED 조명 아래 24시간 운영되는 주유소. 해변 도로로 나가기 전 연료를 채우는 곳.', targetHint: true },
  { id: 'police', num: '07', file: 'assets/locations/07-police.jpg', name: 'VCPD 9TH PRECINCT', kr: 'VCPD 9번 경찰서', cat: 'POLICE STATION', color: 0x4f8dff, cast: 'ryan', target: { x: 77, z: -51 },
    desc: '통유리 로비와 파란 경광등이 감도는 경찰서. 경찰관 라이언 데이비스가 순찰차 옆에서 "Stop right there!"를 외친다.' },
  { id: 'hospital', num: '08', file: 'assets/locations/08-hospital.jpg', name: 'BAYFRONT MEDICAL CENTER', kr: '베이프론트 병원', cat: 'HOSPITAL', color: 0x5fe6ff, target: { x: -30, z: 60 },
    desc: '흰 콘크리트와 통유리 커튼월로 지어진 대형 종합병원. 응급실 입구의 청록색 사인이 길 끝에서도 빛난다.' },
  { id: 'bank', num: '09', file: 'assets/locations/09-bank.jpg', name: 'ATLANTIC TRUST BANK', kr: '애틀랜틱 트러스트 은행', cat: 'BANK', color: 0xffd166, target: { x: 90, z: 10 },
    desc: '거대한 유리 중정과 석재 기둥이 인상적인 다운타운 은행 본점. 로비의 황금빛 조명이 밤에도 환하다.' },
  { id: 'autoshop', num: '10', file: 'assets/locations/10-auto-shop.jpg', name: 'VICE CUSTOM AUTO SHOP', kr: '바이스 커스텀 정비소', cat: 'AUTO SHOP', color: 0xff7a2a, garage: true, target: { x: 17, z: -14 },
    desc: '유리 쇼룸과 정비 베이가 나란히 붙은 커스텀 정비소. 차량 도색과 8종 차량 호출을 바로 이용할 수 있다.' },
  { id: 'parking', num: '11', file: 'assets/locations/11-parking.jpg', name: 'MULTI-LEVEL PARKING', kr: '다층 주차장', cat: 'PARKING GARAGE', color: 0x9b7bff, target: { x: -150, z: 58 },
    desc: '나선형 램프와 유리 엘리베이터 타워가 세워진 다층 주차 빌딩. 옥상에서 바다와 스카이라인이 한눈에 들어온다.', pair: 'parking' },
  { id: 'office', num: '12', file: 'assets/locations/12-office.jpg', name: 'VANTA ONE OFFICE TOWER', kr: '반타 원 오피스 타워', cat: 'OFFICE TOWER', color: 0x8fd7ff, target: { x: 98, z: -68 },
    desc: '다운타운에서 가장 높은 통유리 오피스 타워. 선셋 하늘 너머로 실루엣과 창문 불빛이 선명하게 드러난다.' },
  { id: 'subway', num: '13', file: 'assets/locations/13-subway.jpg', name: 'OCEAN DRIVE STATION', kr: '오션 드라이브 지하철역', cat: 'SUBWAY STATION', color: 0x27f4ff, target: { x: -90, z: -118 },
    desc: '유리 지붕과 강철 아치가 펼쳐진 모던 지하철역. 계단을 내려가면 도시 전역으로 향하는 전동차가 기다린다.' },
  { id: 'hotel', num: '14', file: 'assets/locations/14-hotel.jpg', name: 'THE VANTA HOTEL', kr: '더 반타 호텔', cat: 'HOTEL', color: 0xff4f8f, target: { x: -30, z: -118 },
    desc: '해변과 다운타운 사이에 솟은 랜드마크 호텔. 통유리 로비와 루프탑 바에서 도시의 불빛을 감상할 수 있다.' },
];

const _v = new THREE.Vector3();
function makeSignTexture(name, sub, colorHex) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,10,16,0.92)'; g.fillRect(0, 0, 1024, 160);
  const col = '#' + colorHex.toString(16).padStart(6, '0');
  g.fillStyle = col; g.fillRect(0, 0, 14, 160); g.fillRect(1010, 0, 14, 160);
  g.font = '900 58px "Arial Black", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#f6f8ff';
  g.fillText(name.length > 22 ? name.slice(0, 22) + '…' : name, 42, 66, 940);
  g.font = '700 24px "Courier New", monospace'; g.fillStyle = col;
  g.fillText(sub, 44, 122, 936);
  // glass highlight
  const grd = g.createLinearGradient(0, 0, 1024, 160); grd.addColorStop(0, 'rgba(255,255,255,0.12)'); grd.addColorStop(0.35, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 160);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function pointFree(layout, x, z, margin = 0.62) {
  if (x < -189 || x > 189 || Math.abs(z) > 159) return false;
  for (const c of layout.colliders) {
    if (Math.abs(c.x - x) > 16 || Math.abs(c.z - z) > 16) continue;
    let d;
    if (c.shape === 'circle') d = Math.hypot(x - c.x, z - c.z) - c.r;
    else {
      const cos = Math.cos(c.rot || 0), sin = Math.sin(c.rot || 0), wx = x - c.x, wz = z - c.z;
      const lx = wx * cos - wz * sin, lz = wx * sin + wz * cos;
      const ox = Math.max(Math.abs(lx) - c.hw, 0), oz = Math.max(Math.abs(lz) - c.hd, 0);
      d = Math.hypot(ox, oz);
    }
    if (d < margin) return false;
  }
  return true;
}

export function buildLandmarkSystem({ scene, layout, castById }) {
  const loader = new THREE.TextureLoader();
  const group = new THREE.Group(); group.name = 'landmarks'; scene.add(group);
  const runtime = new Map();
  const faceNormals = [
    { key: 'w', nx: -1, nz: 0, yaw: -Math.PI / 2 },
    { key: 'e', nx: 1, nz: 0, yaw: Math.PI / 2 },
    { key: 'n', nx: 0, nz: -1, yaw: Math.PI },
    { key: 's', nx: 0, nz: 1, yaw: 0 },
  ];
  const markers = [];
  for (const loc of LOCATIONS) {
    const pairKey = loc.pair || loc.id;
    if (runtime.has(pairKey)) continue;
    // nearest building to the desired target
    let best = null, bd = Infinity, face = null;
    if (loc.id === 'autoshop') {
      // Auto Shop mounts directly on SUNSET GARAGE's north wall (keeps its roll-up door + GARAGE sign on the west face)
      best = { id: 'garage', x: 40.75, z: -5, w: 13.5, d: 14, h: 7.5, block: [3, 2] };
      face = faceNormals.find((f) => f.key === 'n');
    } else {
      for (const b of layout.buildings) {
        if (b.id === 'garage' || b.kind === 'garage') continue; // keep SUNSET GARAGE's custom facade intact
        const d = Math.hypot(b.x - loc.target.x, b.z - loc.target.z) + (b.h < 14 ? 8 : 0);
        if (d < bd) { bd = d; best = b; }
      }
      if (!best) continue;
      const block = layout.blocks[best.block[0] * 5 + best.block[1]] || layout.blocks.find((bb) => bb.i === best.block[0] && bb.j === best.block[1]);
      // pick the face closest to a street, preferring faces without an existing neon sign
      face = faceNormals[0]; let fs = Infinity;
      for (const fn of faceNormals) {
        let distToEdge;
        if (fn.key === 'w') distToEdge = best.x - (block ? block.x0 : best.x - 20);
        else if (fn.key === 'e') distToEdge = (block ? block.x1 : best.x + 20) - best.x;
        else if (fn.key === 'n') distToEdge = best.z - (block ? block.z0 : best.z - 20);
        else distToEdge = (block ? block.z1 : best.z + 20) - best.z;
        const half = (fn.key === 'w' || fn.key === 'e') ? best.w / 2 : best.d / 2;
        const score = (distToEdge - half) + (best.face === fn.key ? 10 : 0);
        if (score < fs) { fs = score; face = fn; }
      }
    }
    const block = layout.blocks[best.block[0] * 5 + best.block[1]] || layout.blocks.find((bb) => bb.i === best.block[0] && bb.j === best.block[1]);
    const halfAlong = (face.key === 'w' || face.key === 'e') ? best.w / 2 : best.d / 2; // depth along normal
    const halfWide = (face.key === 'w' || face.key === 'e') ? best.d / 2 : best.w / 2;
    const fx = best.x + face.nx * (halfAlong + 0.06), fz = best.z + face.nz * (halfAlong + 0.06);
    const W = Math.min(halfWide * 2 * 0.82, 13.5);
    const H = loc.id === 'autoshop' ? 6.2 : Math.min(Math.max(7.5, best.h * 0.72), 17.5);
    const baseY = 0.15 + 0.45;
    const panelY = baseY + H / 2;
    // pedestrian spot in front of the facade (free of colliders/props)
    const tx = -face.nz, tz = face.nx; // tangent along the facade
    let spot = null;
    const offsets = [0, 1.3, -1.3, 2.6, -2.6, 3.9, -3.9, 5.2, -5.2];
    const dists = [3.25, 2.8, 2.35, 3.8];
    outer: for (const dd of dists) {
      for (const off of offsets) {
        const sx = fx + face.nx * dd + tx * off, sz = fz + face.nz * dd + tz * off;
        if (pointFree(layout, sx, sz, 0.62)) { spot = { x: sx, z: sz }; break outer; }
      }
    }
    if (!spot) spot = { x: fx + face.nx * 3.25, z: fz + face.nz * 3.25 };

    // ----- facade group (local +Z points out of the wall)
    const g = new THREE.Group(); g.position.set(fx, 0, fz); g.rotation.y = face.yaw; group.add(g);
    const concrete = new THREE.MeshStandardMaterial({ color: 0x737a84, roughness: 0.82, metalness: 0.08 });
    const darkFrame = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.35, metalness: 0.65 });
    const glassTrim = new THREE.MeshStandardMaterial({ color: 0x5d8fb8, roughness: 0.12, metalness: 0.85, envMapIntensity: 1.3 });
    const photoMat = new THREE.MeshBasicMaterial({ color: 0x3a4654, toneMapped: false });
    loader.load(loc.file, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; photoMat.map = tex; photoMat.color.setHex(0xffffff); photoMat.needsUpdate = true; });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(W, H), photoMat);
    photo.position.set(0, panelY, 0.10); g.add(photo);
    // modern concrete + glass curtain-wall frame
    const fw = 0.34;
    const addBox = (mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.castShadow = false; g.add(m); return m; };
    addBox(concrete, 0, panelY + H / 2 + fw / 2, 0.16, W + fw * 2 + 0.5, fw + 0.12, 0.42);
    addBox(concrete, 0, panelY - H / 2 - fw / 2, 0.16, W + fw * 2 + 0.5, fw + 0.12, 0.46);
    addBox(concrete, -W / 2 - fw / 2, panelY, 0.16, fw + 0.12, H + 0.2, 0.42);
    addBox(concrete, W / 2 + fw / 2, panelY, 0.16, fw + 0.12, H + 0.2, 0.42);
    // mullions & glass fins
    for (let i = 1; i < 4; i++) addBox(darkFrame, -W / 2 + (W * i) / 4, panelY, 0.14, 0.07, H - 0.1, 0.16);
    for (const sx of [1, -1]) {
      addBox(glassTrim, sx * (W / 2 + 0.55), panelY + 0.4, 0.28, 0.16, H * 0.82, 0.55);
      addBox(darkFrame, sx * (W / 2 + 0.72), panelY, 0.3, 0.07, H * 0.9, 0.5);
    }
    // glass canopy over the entrance
    addBox(darkFrame, 0, baseY + 0.32, 1.1, W * 0.62, 0.10, 2.0);
    addBox(glassTrim, 0, baseY + 0.38, 1.15, W * 0.58, 0.045, 1.84);
    // sign plaque
    const signMat = new THREE.MeshBasicMaterial({ map: makeSignTexture(loc.name, `${loc.num} · ${loc.cat} · ${loc.kr}`, loc.color), toneMapped: false });
    const signW = Math.min(W * 0.7, 8.2), signH = signW / 6.4, signY = panelY + H / 2 + fw + signH / 2 + 0.16;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
    sign.position.set(0, signY, 0.42); g.add(sign);
    addBox(darkFrame, 0, signY, 0.35, signW + 0.14, signH + 0.14, 0.14);

    // ground marker ring + beacon at the sidewalk spot
    const ringMat = new THREE.MeshBasicMaterial({ color: loc.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.95, 40), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(spot.x, 0.17, spot.z); ring.renderOrder = 3; group.add(ring);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ color: loc.color, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false }));
    inner.rotation.x = -Math.PI / 2; inner.position.set(spot.x, 0.165, spot.z); inner.renderOrder = 2; group.add(inner);
    const beaconMat = new THREE.MeshBasicMaterial({ color: loc.color, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.30, 2.4, 12, 1, true), beaconMat);
    beacon.position.set(spot.x, 1.36, spot.z); beacon.renderOrder = 4; group.add(beacon);
    markers.push({ ring, ringMat, inner, beacon, beaconMat, phase: markers.length * 0.7 });
    runtime.set(pairKey, { loc, building: best, face, fx, fz, faceYaw: face.yaw, W, H, panelY, spot, group: g, photoMat });
  }
  // entries resolved (store-interior shares the store facade spot)
  const entries = LOCATIONS.map((loc) => {
    const rt = runtime.get(loc.pair || loc.id) || runtime.get(loc.id);
    return { loc, rt, spot: rt ? rt.spot : { x: loc.target.x, z: loc.target.z } };
  });
  function update(time) {
    for (const m of markers) {
      const p = 0.5 + 0.5 * Math.sin(time * 2.4 + m.phase);
      m.ringMat.opacity = 0.55 + 0.4 * p;
      const sc = 1 + 0.06 * p; m.ring.scale.set(sc, sc, 1);
      m.beaconMat.opacity = 0.12 + 0.16 * p;
    }
  }
  function nearest(px, pz, maxDist = 3.6) {
    let best = null, bd = maxDist;
    for (const e of entries) {
      const d = Math.hypot(e.spot.x - px, e.spot.z - pz);
      if (d < bd) { bd = d; best = e; }
    }
    return best ? { entry: best, dist: bd } : null;
  }
  return { entries, byId: (id) => entries.find((e) => e.loc.id === id) || null, update, nearest, group };
}
