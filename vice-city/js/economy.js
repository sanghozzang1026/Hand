// VANTA v2 — living & economy system (currency, 4 shops, inventory/log, outfits, 8 vehicles + paint, 4 properties + safehouse exploration)
import { VEHICLE_DEFS, VEHICLE_LIST, PAINTS } from './config.js';

const SAVE_KEY = 'vanta-v2-economy';

export const STORE_ITEMS = [
  { id: 'energy', name: '24/7 에너지 드링크', price: 25, icon: '🥤', desc: '밤샘 드라이브 필수품. 구매할 때마다 인벤토리에 쌓입니다.' },
  { id: 'snack', name: '선셋 스낵', price: 15, icon: '🍫', desc: '달콤한 초콜릿 바.' },
  { id: 'coffee', name: '마이애미 아이스 커피', price: 20, icon: '🧋', desc: '얼음 가득한 콜드브루.' },
  { id: 'umbrella', name: 'NOVA 우산 (한정)', price: 45, icon: '☂', unique: true, desc: '열대성 폭풍 대비. 한 개만 보유할 수 있습니다.' },
  { id: 'firstaid', name: '구급 키트 (한정)', price: 120, icon: '🩹', unique: true, desc: '응급 상황용. 한 개만 보유할 수 있습니다.' },
];

export const VEHICLE_PRICES = { sedan: 1200, suv: 1800, pickup: 2000, van: 2200, police: 3200, taxi: 2400, moto: 2800, supercar: 8000 };
export const PAINT_COST = 150;

export const OUTFITS = {
  female: [
    { id: 'default', name: 'NOIR LEATHER', kr: '기본 블랙 레더', price: 0, jacket: 0xffffff, inner: 0xffffff, trim: 0xffffff, desc: '오리지널 찰리 레더 바머 · 블랙 크롭 탱크' },
    { id: 'cyan_bomber', name: 'CYAN BOMBER', kr: '네온 시안 바머', price: 450, jacket: 0x11b6c8, inner: 0xf2f0ea, trim: 0x0a5662, desc: '선셋 해변 네온 시안 레더 + 화이트 이너' },
    { id: 'sunset_pink', name: 'SUNSET PINK', kr: '선셋 핑크', price: 520, jacket: 0xff3e8f, inner: 0x1b1c22, trim: 0x8a1048, desc: '노을빛 핫핑크 바머 + 블랙 탱크' },
    { id: 'ivory_white', name: 'IVORY WHITE', kr: '아이보리 화이트', price: 480, jacket: 0xf2e9da, inner: 0x26262e, trim: 0xb9ad9a, desc: '화이트 레더 + 차콜 이너' },
    { id: 'emerald', name: 'EMERALD', kr: '에메랄드', price: 600, jacket: 0x1fa56b, inner: 0x11151a, trim: 0x0d5e3c, desc: '딥 에메랄드 바머 + 블랙 탱크' },
    { id: 'violet', name: 'VIOLET HAZE', kr: '바이올렛 헤이즈', price: 620, jacket: 0x8a4dff, inner: 0xf2f0ea, trim: 0x452390, desc: '네온 바이올렛 레더 + 화이트 이너' },
  ],
  male: [
    { id: 'default', name: 'NOIR MA-1', kr: '기본 블랙 MA-1', price: 0, jacket: 0xffffff, inner: 0xffffff, trim: 0xffffff, desc: '오리지널 블랙 MA-1 · 헤더 그레이 후디' },
    { id: 'cobalt', name: 'COBALT MA-1', kr: '코발트 블루', price: 450, jacket: 0x1e63d8, inner: 0x9aa3b2, trim: 0x0f3477, desc: '코발트 블루 MA-1 + 그레이 후디' },
    { id: 'crimson', name: 'CRIMSON', kr: '크림슨 레드', price: 520, jacket: 0xc8243a, inner: 0x1b1c22, trim: 0x6b0f1d, desc: '크림슨 레드 바머 + 블랙 후디' },
    { id: 'sand', name: 'DESERT SAND', kr: '샌드 베이지', price: 480, jacket: 0xd3b98a, inner: 0x3a3b40, trim: 0x99825a, desc: '샌드 베이지 MA-1 + 차콜 후디' },
    { id: 'teal', name: 'TEAL STORM', kr: '틸 스톰', price: 600, jacket: 0x0fa39a, inner: 0xf2efe8, trim: 0x075f5a, desc: '틸 블루 MA-1 + 화이트 이너' },
    { id: 'royal', name: 'ROYAL VIOLET', kr: '로열 바이올렛', price: 620, jacket: 0x6f3be8, inner: 0x1b1c22, trim: 0x341a7a, desc: '로열 바이올렛 MA-1 + 블랙 후디' },
  ],
};

export const PROPERTIES = [
  { id: 'apartment', name: 'OCEAN PALMS APARTMENT', kr: '오션 팜스 아파트', price: 3500, locId: 'apartment', color: '#4fc3ff', icon: '🏙',
    photos: ['assets/locations/01-apartment.jpg', 'assets/locations/12-office.jpg', 'assets/locations/04-store-interior.jpg'],
    hotspots: ['오션뷰 발코니', '모던 거실', '통유리 침실'], desc: '해변 고층 아파트. 통유리 발코니에서 선셋과 바다를 한눈에 담을 수 있는 세이프하우스.' },
  { id: 'villa', name: 'COCONUT GROVE VILLA', kr: '코코넛 그로브 빌라', price: 7500, locId: 'villa', color: '#ffd166', icon: '🏡',
    photos: ['assets/locations/02-villa.jpg', 'assets/locations/05-restaurant.jpg', 'assets/locations/14-hotel.jpg'],
    hotspots: ['인피니티 풀', '2층 통유리 거실', '프라이빗 정원'], desc: '야자수 정원과 인피니티 풀이 있는 조용한 럭셔리 빌라. 도심 소음이 닿지 않는 개인 세이프하우스.' },
  { id: 'hotel', name: 'THE VANTA HOTEL SUITE', kr: '더 반타 호텔 스위트', price: 5200, locId: 'hotel', color: '#ff4f8f', icon: '🏨',
    photos: ['assets/locations/14-hotel.jpg', 'assets/locations/12-office.jpg', 'assets/locations/02-villa.jpg'],
    hotspots: ['루프탑 라운지', '스위트 침실', '파노라마 욕실'], desc: '더 반타 호텔 최상층 스위트. 도시의 네온과 해안선을 동시에 내려다보는 스위트룸.' },
  { id: 'office', name: 'VANTA ONE OFFICE TOWER', kr: '반타 원 오피스 타워', price: 9000, locId: 'office', color: '#8fd7ff', icon: '🏢',
    photos: ['assets/locations/12-office.jpg', 'assets/locations/09-bank.jpg', 'assets/locations/01-apartment.jpg'],
    hotspots: ['51층 집무실', '유리 중정', '스카이라인 회의실'], desc: '다운타운에서 가장 높은 VANTA ONE 오피스 타워의 최상층 집무실. 도시 전체가 내려다보인다.' },
];

function defaultEconomy() {
  return {
    inventory: [], purchases: [], ownedVehicles: ['supercar'], paintByVeh: { supercar: 0 },
    ownedProperties: [], activeProperty: null, spawnPoint: null,
    ownedOutfits: { female: ['default'], male: ['default'] },
    outfitByChar: { female: 'default', male: 'default' },
    saveRecovered: false,
  };
}

export function createEconomy({ state, hooks }) {
  const E = defaultEconomy();
  let activeShop = 'store';
  let uiBound = false;
  let safehouseId = null;
  let photoIdx = 0;

  function sanitize(raw) {
    const d = defaultEconomy();
    if (!raw || typeof raw !== 'object') { d.saveRecovered = true; return d; }
    try {
      if (Array.isArray(raw.inventory)) d.inventory = raw.inventory.filter((x) => x && typeof x.id === 'string' && Number.isFinite(Number(x.qty))).map((x) => ({ id: x.id, name: String(x.name || x.id), icon: String(x.icon || '📦'), qty: Math.max(1, Math.min(99, Math.round(Number(x.qty)))) }));
      if (Array.isArray(raw.purchases)) d.purchases = raw.purchases.filter((x) => x && typeof x === 'object').slice(-100).map((x) => ({ id: String(x.id || ''), itemId: String(x.itemId || ''), name: String(x.name || ''), price: Number(x.price) || 0, category: String(x.category || ''), at: String(x.at || '') }));
      if (Array.isArray(raw.ownedVehicles)) d.ownedVehicles = [...new Set(raw.ownedVehicles.filter((t) => VEHICLE_DEFS[t]))];
      if (!d.ownedVehicles.includes('supercar')) d.ownedVehicles.unshift('supercar');
      if (raw.paintByVeh && typeof raw.paintByVeh === 'object') for (const t of d.ownedVehicles) { const p = Number(raw.paintByVeh[t]); if (Number.isInteger(p) && p >= 0 && p < PAINTS.length) d.paintByVeh[t] = p; }
      for (const t of d.ownedVehicles) if (d.paintByVeh[t] === undefined) d.paintByVeh[t] = 0;
      if (Array.isArray(raw.ownedProperties)) d.ownedProperties = [...new Set(raw.ownedProperties.filter((id) => PROPERTIES.some((p) => p.id === id)))];
      if (raw.activeProperty && d.ownedProperties.includes(raw.activeProperty)) d.activeProperty = raw.activeProperty;
      if (raw.spawnPoint && Number.isFinite(Number(raw.spawnPoint.x)) && Number.isFinite(Number(raw.spawnPoint.z))) d.spawnPoint = { x: Number(raw.spawnPoint.x), z: Number(raw.spawnPoint.z), yaw: Number(raw.spawnPoint.yaw) || 0, property: raw.spawnPoint.property || null };
      if (raw.ownedOutfits && typeof raw.ownedOutfits === 'object') {
        for (const char of ['female', 'male']) {
          const arr = Array.isArray(raw.ownedOutfits[char]) ? raw.ownedOutfits[char].filter((id) => OUTFITS[char].some((o) => o.id === id)) : [];
          d.ownedOutfits[char] = [...new Set(['default', ...arr])];
        }
      }
      if (raw.outfitByChar && typeof raw.outfitByChar === 'object') for (const char of ['female', 'male']) if (d.ownedOutfits[char].includes(raw.outfitByChar[char])) d.outfitByChar[char] = raw.outfitByChar[char];
    } catch (e) { d.saveRecovered = true; }
    return d;
  }
  function load() {
    let raw = null, bad = false;
    try { const s = localStorage.getItem(SAVE_KEY); if (s) { try { raw = JSON.parse(s); } catch (e) { bad = true; } } } catch (e) { bad = true; }
    Object.assign(E, sanitize(raw));
    if (bad) E.saveRecovered = true;
  }
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, inventory: E.inventory, purchases: E.purchases, ownedVehicles: E.ownedVehicles, paintByVeh: E.paintByVeh, ownedProperties: E.ownedProperties, activeProperty: E.activeProperty, spawnPoint: E.spawnPoint, ownedOutfits: E.ownedOutfits, outfitByChar: E.outfitByChar })); } catch (e) {}
    if (hooks.save) hooks.save('economy');
  }
  function getSaveData() { return { version: 2, inventory: E.inventory.map((x) => ({ ...x })), purchases: E.purchases.slice(-100), ownedVehicles: E.ownedVehicles.slice(), paintByVeh: { ...E.paintByVeh }, ownedProperties: E.ownedProperties.slice(), activeProperty: E.activeProperty, spawnPoint: E.spawnPoint ? { ...E.spawnPoint } : null, ownedOutfits: { female: E.ownedOutfits.female.slice(), male: E.ownedOutfits.male.slice() }, outfitByChar: { ...E.outfitByChar } }; }
  function restoreSaveData(raw) {
    const clean = sanitize(raw);
    Object.assign(E, clean);
    // apply saved outfit to player characters immediately
    for (const char of ['female', 'male']) applyOutfitColors(char, E.outfitByChar[char] || 'default', true);
    renderUI();
  }

  function cash() { return state.cash; }
  function spend(amount) {
    if (state.cash < amount) {
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`💸 잔액 부족 — $${amount} 필요 (보유 $${Math.round(state.cash)})`, 'pink', 2600);
      if (hooks.audio && hooks.audio.missionFail) hooks.audio.missionFail();
      return false;
    }
    state.cash -= amount;
    if (hooks.ui && hooks.ui.setCash) hooks.ui.setCash(state.cash, true);
    if (hooks.updateGarageUI) hooks.updateGarageUI();
    return true;
  }
  function logPurchase(itemId, name, price, category) {
    E.purchases.push({ id: `pur-${Date.now()}-${Math.floor(Math.random() * 999)}`, itemId, name, price, category, at: new Date().toISOString() });
    if (E.purchases.length > 120) E.purchases = E.purchases.slice(-120);
  }
  function failToast(reason, extra = '') {
    if (reason === 'duplicate' && hooks.ui) hooks.ui.toast(`이미 보유 중입니다 — ${extra || ''} (중복 구매 차단)`, 'gold', 2400);
    if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick();
  }

  // ---------------- convenience store
  function buyItem(itemId) {
    const item = STORE_ITEMS.find((x) => x.id === itemId);
    if (!item) return { ok: false, reason: 'unknown_item' };
    const inv = E.inventory.find((x) => x.id === itemId);
    if (item.unique && inv && inv.qty > 0) { failToast('duplicate', item.name); return { ok: false, reason: 'duplicate', itemId }; }
    if (!spend(item.price)) return { ok: false, reason: 'insufficient', need: item.price, balance: state.cash };
    if (inv) inv.qty = Math.min(99, inv.qty + 1);
    else E.inventory.push({ id: item.id, name: item.name, icon: item.icon, qty: 1 });
    logPurchase(itemId, item.name, item.price, 'store');
    if (hooks.audio && hooks.audio.money) hooks.audio.money(50);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🛒 구매 완료: ${item.name} (-$${item.price})`, 'gold', 2200);
    save(); renderUI();
    return { ok: true, itemId, qty: inv ? inv.qty : 1, cash: state.cash };
  }

  // ---------------- clothing / outfits
  function outfitDef(char, id) { return (OUTFITS[char] || []).find((o) => o.id === id) || null; }
  function applyOutfitColors(char, outfitId, silent = false) {
    const def = outfitDef(char, outfitId) || OUTFITS[char][0];
    if (hooks.applyOutfitColors) hooks.applyOutfitColors(char, def);
    if (!silent && hooks.ui && hooks.ui.toast) hooks.ui.toast(`👕 의상 변경: ${char === 'female' ? '1. 여자' : '2. 남자'} · ${def.name} (${def.kr})`, 'gold', 2600);
    return def;
  }
  function buyOutfit(char, outfitId) {
    if (!OUTFITS[char]) return { ok: false, reason: 'unknown_character' };
    const def = outfitDef(char, outfitId); if (!def) return { ok: false, reason: 'unknown_outfit' };
    if (E.ownedOutfits[char].includes(outfitId)) { failToast('duplicate', def.name); return { ok: false, reason: 'duplicate', outfitId }; }
    if (!spend(def.price)) return { ok: false, reason: 'insufficient', need: def.price, balance: state.cash };
    E.ownedOutfits[char].push(outfitId);
    E.outfitByChar[char] = outfitId;
    logPurchase(`outfit:${char}:${outfitId}`, `${def.name} · ${def.kr}`, def.price, 'clothing');
    if (hooks.audio && hooks.audio.money) hooks.audio.money(200);
    applyOutfitColors(char, outfitId, true);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`👕 의상 구매 & 즉시 착용: ${def.name} (-$${def.price})`, 'gold', 2800);
    if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick();
    save(); renderUI();
    if (hooks.save) hooks.save('outfit');
    return { ok: true, char, outfitId, cash: state.cash };
  }
  function equipOutfit(char, outfitId) {
    if (!E.ownedOutfits[char]?.includes(outfitId)) return { ok: false, reason: 'not_owned' };
    E.outfitByChar[char] = outfitId;
    applyOutfitColors(char, outfitId);
    save(); renderUI();
    return { ok: true, char, outfitId };
  }

  // ---------------- vehicle dealership / garage
  function buyVehicle(type) {
    const def = VEHICLE_DEFS[type]; if (!def) return { ok: false, reason: 'unknown_vehicle' };
    if (E.ownedVehicles.includes(type)) { failToast('duplicate', def.name); return { ok: false, reason: 'duplicate', vehicle: type }; }
    const price = VEHICLE_PRICES[type] || 2000;
    if (!spend(price)) return { ok: false, reason: 'insufficient', need: price, balance: state.cash };
    E.ownedVehicles.push(type);
    E.paintByVeh[type] = 0;
    logPurchase(`veh:${type}`, `${def.name} · ${def.kr}`, price, 'vehicle');
    if (hooks.audio && hooks.audio.money) hooks.audio.money(500);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🚗 차량 구매 완료: ${def.name} — 차고에 영구 소유 (-$${price})`, 'gold', 3000);
    if (hooks.onVehicleBought) hooks.onVehicleBought(type);
    save(); renderUI();
    return { ok: true, vehicle: type, price, cash: state.cash };
  }
  function paintVehicle(type, paintIdx) {
    const def = VEHICLE_DEFS[type]; if (!def) return { ok: false, reason: 'unknown_vehicle' };
    if (!E.ownedVehicles.includes(type)) return { ok: false, reason: 'not_owned' };
    const idx = Number(paintIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= PAINTS.length) return { ok: false, reason: 'invalid_paint' };
    if ((E.paintByVeh[type] || 0) === idx) { failToast('duplicate', `이미 ${PAINTS[idx].name}`); return { ok: false, reason: 'duplicate', vehicle: type, paint: idx }; }
    if (!spend(PAINT_COST)) return { ok: false, reason: 'insufficient', need: PAINT_COST, balance: state.cash };
    E.paintByVeh[type] = idx;
    if (hooks.repaintVehicle) hooks.repaintVehicle(type, idx, PAINTS[idx].color);
    logPurchase(`paint:${type}:${idx}`, `${def.name} 도색 · ${PAINTS[idx].name}`, PAINT_COST, 'paint');
    if (hooks.audio && hooks.audio.money) hooks.audio.money(150);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🎨 ${def.name} 도색 완료 — ${PAINTS[idx].name} (-$${PAINT_COST})`, 'gold', 2600);
    save(); renderUI();
    return { ok: true, vehicle: type, paint: idx, cash: state.cash };
  }
  function syncPaint(type, paintIdx) { if (E.ownedVehicles.includes(type) && Number.isInteger(paintIdx) && PAINTS[paintIdx]) { E.paintByVeh[type] = paintIdx; save(); } }
  function summonVehicle(type) {
    if (!VEHICLE_DEFS[type]) return { ok: false, reason: 'unknown_vehicle' };
    if (!E.ownedVehicles.includes(type)) { if (hooks.ui) hooks.ui.toast('보유하지 않은 차량입니다. 딜러십에서 구매하세요', 'pink', 2200); return { ok: false, reason: 'not_owned' }; }
    const idx = E.paintByVeh[type] || 0;
    const res = hooks.summonOwned ? hooks.summonOwned(type, PAINTS[idx].color, PAINTS[idx].hex) : { ok: false, reason: 'no_hook' };
    if (res.ok) {
      if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🚗 소유 차량 호출: ${VEHICLE_DEFS[type].name} · ${PAINTS[idx].name}`, 'gold', 2600);
      if (hooks.audio && hooks.audio.money) hooks.audio.money(80);
    } else if (hooks.ui) hooks.ui.toast(res.reason === 'no_space' ? '주변에 차를 세울 공간이 없습니다' : '차량 호출 실패', 'pink', 2400);
    save(); renderUI();
    return res;
  }

  // ---------------- real estate / safehouse
  function propertyDef(id) { return PROPERTIES.find((p) => p.id === id) || null; }
  function propertySpot(prop) {
    if (hooks.getLandmarkSpot) { const sp = hooks.getLandmarkSpot(prop.locId); if (sp && Number.isFinite(sp.x)) return { x: sp.x, z: sp.z, yaw: sp.yaw ?? 0 }; }
    const fallbacks = { apartment: { x: -150, z: -54, yaw: 0 }, villa: { x: -90, z: 64, yaw: 0 }, hotel: { x: -30, z: -114, yaw: 0 }, office: { x: 98, z: -64, yaw: 0 } };
    return fallbacks[prop.id] || { x: 0, z: 0, yaw: 0 };
  }
  function buyProperty(id) {
    const prop = propertyDef(id); if (!prop) return { ok: false, reason: 'unknown_property' };
    if (E.ownedProperties.includes(id)) { failToast('duplicate', prop.name); return { ok: false, reason: 'duplicate', property: id }; }
    if (!spend(prop.price)) return { ok: false, reason: 'insufficient', need: prop.price, balance: state.cash };
    E.ownedProperties.push(id);
    E.activeProperty = id;
    const sp = propertySpot(prop);
    E.spawnPoint = { x: sp.x, z: sp.z, yaw: sp.yaw || 0, property: id };
    logPurchase(`prop:${id}`, `${prop.name} · ${prop.kr}`, prop.price, 'property');
    if (hooks.audio && hooks.audio.money) hooks.audio.money(2000);
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`🏠 부동산 구매 완료: ${prop.kr} — 리스폰 지점 지정됨 (-$${prop.price})`, 'gold', 3200);
    save(); renderUI();
    openSafehouse(id);
    return { ok: true, property: id, price: prop.price, spawnPoint: { ...E.spawnPoint }, cash: state.cash };
  }
  function setSpawn(id) {
    const prop = propertyDef(id); if (!prop) return { ok: false, reason: 'unknown_property' };
    if (!E.ownedProperties.includes(id)) return { ok: false, reason: 'not_owned' };
    const sp = propertySpot(prop);
    E.activeProperty = id; E.spawnPoint = { x: sp.x, z: sp.z, yaw: sp.yaw || 0, property: id };
    if (hooks.ui && hooks.ui.toast) hooks.ui.toast(`📍 리스폰/스폰 지점 지정: ${prop.kr}`, 'gold', 2400);
    save(); renderUI();
    return { ok: true, spawnPoint: { ...E.spawnPoint } };
  }
  function getSpawnPoint() { return E.spawnPoint ? { ...E.spawnPoint } : null; }

  function openSafehouse(id) {
    const prop = propertyDef(id); if (!prop || !E.ownedProperties.includes(id)) return { ok: false, reason: 'not_owned' };
    safehouseId = id; photoIdx = 0;
    const modal = document.getElementById('safehouse-modal');
    if (!modal) return { ok: false, reason: 'no_modal' };
    renderSafehouse();
    modal.classList.remove('hidden');
    if (hooks.onModalOpen) hooks.onModalOpen(true);
    return { ok: true, property: id };
  }
  function renderSafehouse() {
    const prop = propertyDef(safehouseId); if (!prop) return;
    const img = document.getElementById('sh-img');
    if (img) { img.src = prop.photos[photoIdx % prop.photos.length]; img.alt = prop.kr; }
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('sh-kicker', `SAFEHOUSE · ${prop.name}`);
    setTxt('sh-title', prop.kr);
    setTxt('sh-desc', prop.desc);
    setTxt('sh-photo-label', `PHOTO ${photoIdx + 1}/${prop.photos.length} · ${prop.hotspots[photoIdx % prop.hotspots.length]}`);
    const spots = document.getElementById('sh-hotspots');
    if (spots) spots.innerHTML = prop.hotspots.map((h, i) => `<button type="button" class="sh-hotspot ${i === photoIdx % prop.hotspots.length ? 'active' : ''}" data-shp="${i}" style="left:${[22, 54, 78][i % 3]}%;top:${[46, 62, 38][i % 3]}%">${h}</button>`).join('');
    const spBtn = document.getElementById('sh-spawn'); if (spBtn) spBtn.textContent = E.spawnPoint?.property === prop.id ? '📍 리스폰 지점으로 지정됨 ✓' : '📍 리스폰/스폰 지점으로 지정';
    const th = document.getElementById('sh-thumbs');
    if (th) th.innerHTML = prop.photos.map((p, i) => `<button type="button" class="sh-thumb ${i === photoIdx ? 'active' : ''}" data-shphoto="${i}"><img src="${p}" alt=""></button>`).join('');
    const modal = document.getElementById('safehouse-modal'); if (modal) modal.style.setProperty('--shc', prop.color);
  }
  function closeSafehouse() {
    const modal = document.getElementById('safehouse-modal'); if (modal) modal.classList.add('hidden');
    safehouseId = null;
    if (hooks.onModalOpen) hooks.onModalOpen(false);
  }
  function bindSafehouse() {
    const modal = document.getElementById('safehouse-modal'); if (!modal || modal.dataset.bound) return;
    modal.dataset.bound = '1';
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    on('sh-close', closeSafehouse); on('sh-close2', closeSafehouse); on('sh-backdrop', closeSafehouse);
    on('sh-next-photo', () => { const prop = propertyDef(safehouseId); if (prop) { photoIdx = (photoIdx + 1) % prop.photos.length; renderSafehouse(); } });
    on('sh-spawn', () => { if (safehouseId) setSpawn(safehouseId); renderSafehouse(); });
    on('sh-travel', () => { const id = safehouseId; const prop = propertyDef(id); closeSafehouse(); if (prop && hooks.travelToSpot) hooks.travelToSpot(prop.locId); });
    modal.addEventListener('click', (e) => {
      const b = e.target.closest('[data-shphoto],[data-shp]'); if (!b) return;
      if (b.dataset.shphoto !== undefined) { photoIdx = Number(b.dataset.shphoto); renderSafehouse(); }
      if (b.dataset.shp !== undefined) { photoIdx = Number(b.dataset.shp); renderSafehouse(); }
    });
  }

  // ---------------- UI (≡ 메뉴 → 💼 생활/상점)
  function bindUI() {
    if (uiBound) return;
    const root = document.getElementById('economy-tab-root');
    if (!root) return;
    root.addEventListener('click', (e) => {
      const sub = e.target.closest('button[data-ecat]');
      if (sub) { activeShop = sub.dataset.ecat; if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick(); renderUI(); return; }
      const b = e.target.closest('button[data-eact]'); if (!b) return;
      const act = b.dataset.eact, id = b.dataset.id;
      if (hooks.audio && hooks.audio.uiClick) hooks.audio.uiClick();
      if (act === 'buyItem') buyItem(id);
      else if (act === 'buyOutfit') buyOutfit(b.dataset.char, id);
      else if (act === 'equipOutfit') equipOutfit(b.dataset.char, id);
      else if (act === 'buyVehicle') buyVehicle(id);
      else if (act === 'summonVehicle') summonVehicle(id);
      else if (act === 'paintVehicle') paintVehicle(id, Number(b.dataset.paint));
      else if (act === 'buyProperty') buyProperty(id);
      else if (act === 'openSafehouse') openSafehouse(id);
      else if (act === 'setSpawn') setSpawn(id);
      else if (act === 'travelProperty') { const p = propertyDef(id); if (p && hooks.travelToSpot) hooks.travelToSpot(p.locId); }
    });
    uiBound = true;
  }
  function renderUI() {
    bindUI(); bindSafehouse();
    const root = document.getElementById('economy-tab-root'); if (!root) return;
    const subs = [
      ['store', '🛒 편의점'], ['clothing', '👕 의상 샵'], ['dealer', '🚗 딜러십'], ['realestate', '🏠 부동산'], ['inventory', '🎒 인벤토리'], ['log', '🧾 구매 내역'],
    ];
    const tabs = subs.map(([id, label]) => `<button type="button" class="eco-sub ${activeShop === id ? 'active' : ''}" data-ecat="${id}">${label}</button>`).join('');
    let body = '';
    if (activeShop === 'store') {
      body = `<div class="eco-shop-head"><b>24/7 CONVENIENCE</b><small>점원 Lucas Taylor · 상시 영업</small></div>` +
        `<div class="eco-grid">` + STORE_ITEMS.map((it) => {
          const owned = E.inventory.find((x) => x.id === it.id);
          const dupe = it.unique && owned && owned.qty > 0;
          return `<div class="eco-card ${dupe ? 'owned' : ''}"><div class="ec-top"><span class="ec-icon">${it.icon}</span><b>${it.name}</b><small>$${it.price}</small></div><p>${it.desc}</p><div class="ec-foot">${dupe ? `<span class="ec-owned">✔ 보유 중 ${owned.qty}개</span>` : `<button type="button" class="ec-btn" data-eact="buyItem" data-id="${it.id}">구매 $${it.price}</button>`}</div></div>`;
        }).join('') + `</div>`;
    } else if (activeShop === 'clothing') {
      body = `<div class="eco-shop-head"><b>SUNSET THREADS</b><small>1번 여자 / 2번 남자 의상 — 구매 즉시 3D 캐릭터에 반영 & 저장</small></div>` +
        ['female', 'male'].map((char) => `<h5 class="eco-h5">${char === 'female' ? '1. 여자 · WOLF-CUT LEATHER' : '2. 남자 · MA-1 BOMBER'} <small>현재: ${outfitDef(char, E.outfitByChar[char])?.kr}</small></h5><div class="eco-grid">` +
          OUTFITS[char].map((o) => {
            const owned = E.ownedOutfits[char].includes(o.id), equipped = E.outfitByChar[char] === o.id;
            const sw = '#' + [o.jacket, o.inner, o.trim].map((c) => (c === 0xffffff ? '2a2b33' : c.toString(16).padStart(6, '0'))).join(',');
            const bg = `linear-gradient(120deg, ${o.jacket === 0xffffff ? '#30313a' : '#' + o.jacket.toString(16).padStart(6, '0')} 0 46%, ${o.inner === 0xffffff ? '#3a3b42' : '#' + o.inner.toString(16).padStart(6, '0')} 46% 76%, ${o.trim === 0xffffff ? '#1a1b20' : '#' + o.trim.toString(16).padStart(6, '0')} 76% 100%)`;
            return `<div class="eco-card outfit ${equipped ? 'equipped' : ''}"><div class="ec-outfit-sw" style="background:${bg}"></div><div class="ec-top"><b>${o.name}</b><small>${o.price ? '$' + o.price : '기본'}</small></div><p>${o.kr} · ${o.desc}</p><div class="ec-foot">${equipped ? `<span class="ec-owned">✔ 착용 중</span>` : owned ? `<button type="button" class="ec-btn" data-eact="equipOutfit" data-char="${char}" data-id="${o.id}">착용</button>` : `<button type="button" class="ec-btn" data-eact="buyOutfit" data-char="${char}" data-id="${o.id}">구매 & 착용 $${o.price}</button>`}</div></div>`;
          }).join('') + `</div>`).join('');
    } else if (activeShop === 'dealer') {
      body = `<div class="eco-shop-head"><b>VICE MOTORS DEALERSHIP</b><small>차량 8종 구매 · 영구 소유 · 도색 저장 · 호출</small></div><div class="eco-grid">` +
        VEHICLE_LIST.map((t) => {
          const def = VEHICLE_DEFS[t], owned = E.ownedVehicles.includes(t), price = VEHICLE_PRICES[t] || 2000;
          const pIdx = E.paintByVeh[t] || 0;
          const sw = PAINTS.map((p, i) => `<button type="button" class="ec-sw ${i === pIdx ? 'active' : ''}" data-eact="paintVehicle" data-id="${t}" data-paint="${i}" title="${p.name} · $${PAINT_COST}" style="background:${p.hex}"></button>`).join('');
          const hex = '#' + (PAINTS[pIdx]?.color ?? def.defaultColor).toString(16).padStart(6, '0');
          return `<div class="eco-card veh ${owned ? 'owned' : ''}"><div class="ec-top"><span class="ec-dot" style="background:${hex}"></span><b>${def.name}</b><small>${owned ? '보유 중' : '$' + price}</small></div><p>${def.kr} · ${def.cls}</p>${owned ? `<div class="ec-swatches">${sw}</div><div class="ec-foot"><span class="ec-paint">도색: ${PAINTS[pIdx]?.name || ''} (변경 $${PAINT_COST})</span><button type="button" class="ec-btn" data-eact="summonVehicle" data-id="${t}">호출</button></div>` : `<div class="ec-foot"><span class="ec-owned">미보유</span><button type="button" class="ec-btn" data-eact="buyVehicle" data-id="${t}">구매 $${price}</button></div>`}</div>`;
        }).join('') + `</div>`;
    } else if (activeShop === 'realestate') {
      body = `<div class="eco-shop-head"><b>NOVA REAL ESTATE</b><small>부동산 4종 · 실제 사진 기반 내부 탐험(세이프하우스) · 리스폰/스폰 지정</small></div><div class="eco-grid">` +
        PROPERTIES.map((p) => {
          const owned = E.ownedProperties.includes(p.id), spawn = E.spawnPoint?.property === p.id;
          return `<div class="eco-card prop ${owned ? 'owned' : ''}"><div class="ec-prop-img"><img src="${p.photos[0]}" alt="${p.kr}" loading="lazy"><span>${p.icon}</span></div><div class="ec-top"><b>${p.kr}</b><small>${owned ? (spawn ? '📍 스폰 지정' : '보유 중') : '$' + p.price}</small></div><p>${p.name} · ${p.desc}</p><div class="ec-foot">${owned ? `<button type="button" class="ec-btn" data-eact="openSafehouse" data-id="${p.id}">내부 탐험</button><button type="button" class="ec-btn ghost" data-eact="setSpawn" data-id="${p.id}">스폰 지정</button><button type="button" class="ec-btn ghost" data-eact="travelProperty" data-id="${p.id}">이동</button>` : `<span class="ec-owned">미보유</span><button type="button" class="ec-btn" data-eact="buyProperty" data-id="${p.id}">구매 $${p.price}</button>`}</div></div>`;
        }).join('') + `</div>`;
    } else if (activeShop === 'inventory') {
      body = `<div class="eco-shop-head"><b>🎒 인벤토리</b><small>${E.inventory.length}종 · 보유 차량 ${E.ownedVehicles.length}/8 · 부동산 ${E.ownedProperties.length}/4</small></div>` +
        (E.inventory.length ? `<div class="eco-inv">` + E.inventory.map((x) => `<div class="inv-row"><span class="inv-ico">${x.icon}</span><b>${x.name}</b><q>×${x.qty}</q></div>`).join('') + `</div>` : '<p class="mm-empty">아직 구매한 아이템이 없습니다. 24/7 편의점에서 첫 아이템을 구매해 보세요.</p>') +
        `<h5 class="eco-h5">차량 & 부동산</h5><div class="eco-inv"><div class="inv-row"><span class="inv-ico">🚗</span><b>보유 차량</b><q>${E.ownedVehicles.map((t) => VEHICLE_DEFS[t]?.name || t).join(', ')}</q></div><div class="inv-row"><span class="inv-ico">🏠</span><b>보유 부동산</b><q>${E.ownedProperties.length ? E.ownedProperties.map((id) => propertyDef(id)?.kr || id).join(', ') : '없음'}</q></div><div class="inv-row"><span class="inv-ico">📍</span><b>리스폰 지점</b><q>${E.spawnPoint ? (propertyDef(E.spawnPoint.property)?.kr || `${E.spawnPoint.x}, ${E.spawnPoint.z}`) : '기본 (차고)'}</q></div></div>`;
    } else {
      const rows = E.purchases.slice().reverse().slice(0, 24);
      body = `<div class="eco-shop-head"><b>🧾 구매 내역 로그</b><small>총 ${E.purchases.length}건</small></div>` +
        (rows.length ? `<div class="eco-log">` + rows.map((r) => `<div class="log-row"><span class="log-cat">${({ store: '🛒', clothing: '👕', vehicle: '🚗', paint: '🎨', property: '🏠' })[r.category] || '•'}</span><b>${r.name}</b><small>-$${r.price}</small><time>${new Date(r.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</time></div>`).join('') + `</div>` : '<p class="mm-empty">구매 내역이 없습니다.</p>');
    }
    root.innerHTML = `<div class="eco-cash"><span>보유 현금</span><b>$${Math.round(state.cash).toLocaleString('en-US')}</b><small>미션 보상 · 경찰 회피 보너스와 자동 연동</small></div>
      <div class="eco-subtabs">${tabs}</div><div class="eco-body">${body}</div>`;
  }

  load();
  bindSafehouse();

  function getSnapshot() {
    return {
      cash: state.cash, inventory: E.inventory.map((x) => ({ ...x })), purchases: E.purchases.slice(-20),
      purchaseCount: E.purchases.length, ownedVehicles: E.ownedVehicles.slice(), paintByVeh: { ...E.paintByVeh },
      ownedProperties: E.ownedProperties.slice(), activeProperty: E.activeProperty, spawnPoint: E.spawnPoint ? { ...E.spawnPoint } : null,
      ownedOutfits: { female: E.ownedOutfits.female.slice(), male: E.ownedOutfits.male.slice() }, outfitByChar: { ...E.outfitByChar },
      shops: ['store', 'clothing', 'dealer', 'realestate'], catalog: { items: STORE_ITEMS.length, outfits: { female: OUTFITS.female.length, male: OUTFITS.male.length }, vehicles: VEHICLE_LIST.length, properties: PROPERTIES.length },
      safehouseOpen: !!safehouseId, safehouseId, saveRecovered: E.saveRecovered,
      activeShop,
    };
  }

  return {
    buyItem, buyOutfit, equipOutfit, buyVehicle, paintVehicle, syncPaint, summonVehicle, buyProperty, setSpawn, getSpawnPoint,
    openSafehouse, closeSafehouse, renderSafehouse, renderUI, getSaveData, restoreSaveData, getSnapshot,
    setShop: (s) => { activeShop = s; renderUI(); }, applyOutfitToChar: (char) => applyOutfitColors(char, E.outfitByChar[char] || 'default', true),
    get state() { return E; },
  };
}
