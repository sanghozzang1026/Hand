/* ESCAPE OPS — 🗂 통합 운영 로그 + ROOM_STATE 단일 상태 저장
 *
 * - 모든 기기(관제실 · 스태프 · 폰 · TV)가 같은 모양의 운영 로그를 쓰고 읽는다.
 * - 로그 항목은 { id, actor, text, category, ts, time } 이고 category 는
 *   'effect' | 'staff' | 'system' | 'panic' 네 가지다.
 * - 저장은 기기별 localStorage(ESCAPE_OPS_STATE_<ROOM>)에 하고, 실시간은 브로커로 주고받는다.
 * - mergeAndSaveLog 는 id 기준 중복 제거 + 최신순 정렬 + 최대 100개라서
 *   여러 기기가 동시에 기록해도 서로 덮어쓰지 않는다.
 */
(function (global) {
  'use strict';

  const MAX_LOG = 100;
  const STORAGE_PREFIX = 'ESCAPE_OPS_STATE_';

  // 카테고리별 색 배지 (요구 색상 고정)
  const CATS = {
    panic:  { label: 'PANIC',  color: '#dc2626' },
    effect: { label: 'EFFECT', color: '#9333ea' },
    system: { label: 'SYSTEM', color: '#2563eb' },
    staff:  { label: 'STAFF',  color: '#27272a' },
    normal: { label: 'STAFF',  color: '#27272a' }
  };

  function normCat(c) {
    const k = String(c || '').toLowerCase();
    if (k === 'normal' || k === 'staff' || k === 'chat') return 'staff';
    if (k === 'panic') return 'panic';
    if (k === 'effect' || k === 'fx') return 'effect';
    if (k === 'system' || k === 'sys') return 'system';
    return 'staff';
  }

  function catColor(c) { return (CATS[normCat(c)] || CATS.staff).color; }
  function catLabel(c) { return (CATS[normCat(c)] || CATS.staff).label; }

  // ROOM-1026 → ESCAPE_OPS_STATE_ROOM_1026
  function storageKey(room) {
    const tail = String(room || 'ROOM')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return STORAGE_PREFIX + (tail || 'ROOM');
  }

  function hhmm(ts) {
    const d = new Date(ts || Date.now());
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  function defaultState(room) {
    return {
      room: String(room || ''),
      rev: 0,
      updatedAt: 0,
      timer: { durationSec: 600, isRunning: false, endTime: 0, remainingMs: 600000 },
      currentZone: 1,
      zoneDone: [false, false, false, false, false, false],
      waitPeople: 0,
      waitTeams: 0,
      foundClues: {},
      checklist: [false, false, false, false],
      chatLogs: [],
      approvedIds: [],
      // 🚪 승인된 스태프 목록 [{ staffId, nick, at }] + 해제/거절된 기기 목록
      approvedStaff: [],
      revokedIds: [],
      migrated: false
    };
  }

  function read(room) {
    const base = defaultState(room);
    let raw = null;
    try { raw = localStorage.getItem(storageKey(room)); } catch (e) { raw = null; }
    if (!raw) return base;
    let obj = null;
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
    if (!obj || typeof obj !== 'object') return base;

    const out = Object.assign(base, obj);
    out.timer = Object.assign(base.timer, obj.timer || {});
    out.zoneDone = Array.isArray(obj.zoneDone) && obj.zoneDone.length ? obj.zoneDone.slice(0, 6) : base.zoneDone;
    out.checklist = Array.isArray(obj.checklist) ? obj.checklist.slice(0, 4) : base.checklist;
    out.foundClues = (obj.foundClues && typeof obj.foundClues === 'object') ? obj.foundClues : {};
    out.approvedIds = Array.isArray(obj.approvedIds) ? obj.approvedIds.slice(0, 50) : [];
    out.approvedStaff = normalizeApprovedStaff(obj.approvedStaff);
    out.revokedIds = Array.isArray(obj.revokedIds) ? obj.revokedIds.filter((x) => typeof x === 'string').slice(-50) : [];
    out.chatLogs = Array.isArray(obj.chatLogs) ? obj.chatLogs.filter((e) => e && e.id).map(normalize) : [];
    out.chatLogs.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (out.chatLogs.length > MAX_LOG) out.chatLogs = out.chatLogs.slice(0, MAX_LOG);
    return out;
  }

  function write(room, state) {
    const next = Object.assign(defaultState(room), state || {});
    next.room = String(room || next.room || '');
    next.rev = (Number(next.rev) || 0) + 1;
    next.updatedAt = Date.now();
    if (next.chatLogs && next.chatLogs.length > MAX_LOG) next.chatLogs = next.chatLogs.slice(0, MAX_LOG);
    try { localStorage.setItem(storageKey(room), JSON.stringify(next)); } catch (e) { /* 저장 공간 부족 등은 무시 */ }
    return next;
  }

  // 일부 필드만 안전하게 덮어쓴다 (로그/승인 목록을 지우지 않음)
  function patch(room, part) {
    const state = read(room);
    if (!part || typeof part !== 'object') return state;
    Object.keys(part).forEach((k) => {
      if (k === 'chatLogs') {
        mergeAndSaveLog(room, part.chatLogs);
        return;
      }
      if (k === 'timer' && part.timer && typeof part.timer === 'object') {
        state.timer = Object.assign({}, state.timer, part.timer);
      } else if (k === 'approvedIds' && Array.isArray(part.approvedIds)) {
        const set = {};
        state.approvedIds.concat(part.approvedIds).forEach((id) => { if (id) set[id] = true; });
        state.approvedIds = Object.keys(set);
      } else if (k === 'approvedStaff') {
        const byId = {};
        approvedStaffOf(state).forEach((e) => { byId[e.staffId] = e; });
        normalizeApprovedStaff(part.approvedStaff).forEach((e) => { byId[e.staffId] = e; });
        state.approvedStaff = Object.keys(byId).map((id) => byId[id]).slice(-50);
      } else if (k === 'revokedIds' && Array.isArray(part.revokedIds)) {
        const set = {};
        (state.revokedIds || []).concat(part.revokedIds).forEach((id) => { if (id) set[id] = true; });
        state.revokedIds = Object.keys(set).slice(-50);
      } else {
        state[k] = part[k];
      }
    });
    return write(room, state);
  }

  /* ---------------- 🚪 승인된 스태프 (approvedStaff) ---------------- */

  // [{ staffId, nick, at }] — 같은 staffId 는 하나만, 형식이 깨진 항목은 버린다
  function normalizeApprovedStaff(list) {
    const out = [];
    const seen = {};
    (Array.isArray(list) ? list : []).forEach((e) => {
      if (!e || typeof e !== 'object') return;
      const staffId = String(e.staffId || '');
      if (!staffId || seen[staffId]) return;
      seen[staffId] = true;
      out.push({ staffId: staffId, nick: String(e.nick || '').slice(0, 24), at: Number(e.at) || 0 });
    });
    return out.slice(-50);
  }

  function approvedStaffOf(state) {
    return normalizeApprovedStaff(state && state.approvedStaff);
  }

  // 스태프 승인 — approvedIds 와 approvedStaff 양쪽에 기록하고 해제 목록에서 뺀다
  function approveStaff(room, entry) {
    const staffId = String((entry && entry.staffId) || '');
    const state = read(room);
    if (!staffId) return state;
    const now = Number(entry.at) || Date.now();
    const nick = String(entry.nick || '').slice(0, 24);
    if (state.approvedIds.indexOf(staffId) < 0) state.approvedIds.push(staffId);
    state.approvedIds = state.approvedIds.slice(-50);
    state.approvedStaff = approvedStaffOf(state).filter((e) => e.staffId !== staffId)
      .concat([{ staffId: staffId, nick: nick, at: now }]).slice(-50);
    state.revokedIds = (state.revokedIds || []).filter((x) => x !== staffId);
    return write(room, state);
  }

  // 스태프 승인 해제 — 승인 목록에서 빼고 해제 기록을 남긴다 (같은 기기 재승인은 관리자가 직접)
  function revokeStaff(room, staffId) {
    const sid = String(staffId || '');
    const state = read(room);
    if (!sid) return state;
    state.approvedIds = state.approvedIds.filter((x) => x !== sid);
    state.approvedStaff = approvedStaffOf(state).filter((e) => e.staffId !== sid);
    state.revokedIds = (state.revokedIds || []).filter((x) => x !== sid).concat([sid]).slice(-50);
    return write(room, state);
  }

  // 이 기기(또는 닉네임)가 이미 승인되어 있는지 — 관제실 자동 재입장 판정에 쓴다
  function approvedFor(state, staffId, nick) {
    const sid = String(staffId || '');
    const nm = String(nick || '').trim();
    const revoked = Array.isArray(state && state.revokedIds) ? state.revokedIds : [];
    if (sid && (state.approvedIds || []).indexOf(sid) >= 0 && revoked.indexOf(sid) < 0) {
      return { via: 'id', entry: approvedStaffOf(state).filter((e) => e.staffId === sid)[0] || null };
    }
    if (!nm) return null;
    const list = approvedStaffOf(state).filter((e) => e.nick && e.nick === nm && revoked.indexOf(e.staffId) < 0);
    if (!list.length) return null;
    return { via: 'nick', entry: list.sort((a, b) => (b.at || 0) - (a.at || 0))[0] };
  }

  /* ---------------- 🗂 운영 로그 ---------------- */

  function normalize(entry) {
    const ts = Number(entry && entry.ts) || Date.now();
    return {
      id: String((entry && entry.id) || ('L' + ts.toString(36) + Math.random().toString(36).slice(2, 6))),
      actor: String((entry && (entry.actor || entry.from)) || '시스템').slice(0, 24),
      text: String((entry && (entry.text != null ? entry.text : entry.msg)) || '').slice(0, 220),
      category: normCat(entry && entry.category),
      ts: ts,
      time: (entry && entry.time) || hhmm(ts)
    };
  }

  // id 기준 중복 제거 · 최신순 · 최대 100개 → 안전 병합 저장
  function mergeAndSaveLog(room, items) {
    const state = read(room);
    const seen = {};
    state.chatLogs.forEach((e) => { if (e && e.id) seen[e.id] = true; });
    let added = 0;
    (Array.isArray(items) ? items : [items]).forEach((raw) => {
      if (!raw) return;
      const e = normalize(raw);
      if (!e.text) return;
      if (seen[e.id]) return;
      seen[e.id] = true;
      state.chatLogs.push(e);
      added++;
    });
    state.chatLogs.sort((a, b) => (b.ts || 0) - (a.ts || 0) || String(b.id).localeCompare(String(a.id)));
    if (state.chatLogs.length > MAX_LOG) state.chatLogs = state.chatLogs.slice(0, MAX_LOG);
    if (added) write(room, state);
    return { added: added, total: state.chatLogs.length, list: state.chatLogs.slice() };
  }

  function recordOpsLog(room, entry) {
    const e = normalize(entry);
    if (!e.text) return null;
    mergeAndSaveLog(room, [e]);
    return e;
  }

  const listeners = [];
  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); return fn; }
  function notify(room) {
    listeners.forEach((fn) => { try { fn(room); } catch (e) { /* 무시 */ } });
  }

  // 기록 + (연결되어 있으면) 실시간 브로드캐스트. 같은 id 는 받는 쪽에서 중복 저장되지 않는다.
  function emit(room, entry) {
    const e = recordOpsLog(room, entry);
    if (!e) return null;
    const b = global.EO && global.EO.Bus;
    if (b && b.connected && typeof b.pub === 'function') {
      try { b.pub('s', { k: 'ops_log', entry: e }); } catch (err) { /* 무시 */ }
    }
    notify(room);
    return e;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function itemHTML(e) {
    const cat = normCat(e.category);
    return '<li class="ops-log-item cat-' + cat + '" data-cat="' + cat + '" data-ops-id="' + esc(e.id) + '" data-ts="' + e.ts + '">' +
      '<span class="ops-badge" data-cat="' + cat + '" style="background:' + catColor(cat) + '">' + catLabel(cat) + '</span>' +
      '<time>' + esc(e.time || hhmm(e.ts)) + '</time>' +
      '<span class="ops-actor">' + esc(e.actor || '') + '</span>' +
      '<span class="ops-text">' + esc(e.text || '') + '</span>' +
    '</li>';
  }

  // target: 선택자 문자열 또는 엘리먼트. opts: { limit, empty, countEl }
  function renderOpsLogs(target, room, opts) {
    opts = opts || {};
    const el = typeof target === 'string'
      ? ((global.EO && global.EO.$) ? global.EO.$(target) : document.querySelector(target))
      : target;
    if (!el) return 0;
    const limit = Math.max(1, Number(opts.limit) || MAX_LOG);
    const list = read(room).chatLogs.slice(0, limit);
    if (!list.length) {
      el.innerHTML = '<li class="ops-empty">' + esc(opts.empty || '아직 기록이 없어요') + '</li>';
    } else {
      el.innerHTML = list.map(itemHTML).join('');
    }
    if (typeof opts.countEl === 'string') {
      const c = (global.EO && global.EO.$) ? global.EO.$(opts.countEl) : document.querySelector(opts.countEl);
      if (c) c.textContent = String(list.length);
    }
    return list.length;
  }

  /* ---------------- ⏱ 타임스탬프 타이머 ---------------- */

  function timerRemain(state, now) {
    const t = (state && state.timer) || {};
    if (t.isRunning && t.endTime) return Math.max(0, Number(t.endTime) - (now || Date.now()));
    return Math.max(0, Number(t.remainingMs) || 0);
  }

  // 관제실이 타이머를 바꿀 때마다 ROOM_STATE 에도 즉시 반영
  function setTimer(room, t) {
    const cur = read(room).timer || {};
    const next = Object.assign({}, cur, t || {});
    if (typeof next.remainingMs !== 'number') next.remainingMs = timerRemain({ timer: cur });
    patch(room, { timer: next });
    return next;
  }

  /* ---------------- 기존 대화방 로그 → 통합 로그 승격 ---------------- */

  function migrateChat(room) {
    const state = read(room);
    if (state.migrated) return 0;
    let items = [];
    try {
      const raw = localStorage.getItem('eo_chat_' + room);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) items = list;
    } catch (e) { items = []; }
    let added = 0;
    if (items.length) {
      const converted = items.map((c) => ({
        id: 'mig-' + (c && c.id ? c.id : Math.random().toString(36).slice(2)),
        actor: (c && c.from) || '기록',
        text: c && c.kind === 'voice'
          ? '음성 무전 · ' + (Math.round(((c.dur || 0)) / 100) / 10) + '초'
          : ((c && (c.text || c.kind)) || '기록'),
        category: c && c.kind === 'panic' && !c.text ? 'panic' : 'staff',
        ts: (c && c.at) || Date.now()
      }));
      added = mergeAndSaveLog(room, converted).added;
    }
    patch(room, { migrated: true });
    return added;
  }

  function clearRoom(room) {
    try { localStorage.removeItem(storageKey(room)); } catch (e) { /* 무시 */ }
  }

  global.EO = global.EO || {};
  global.EO.OpsLog = {
    MAX_LOG: MAX_LOG,
    STORAGE_PREFIX: STORAGE_PREFIX,
    CATS: CATS,
    storageKey: storageKey,
    color: catColor,
    label: catLabel,
    normCat: normCat,
    hhmm: hhmm,
    defaultState: defaultState,
    read: read,
    write: write,
    patch: patch,
    normalize: normalize,
    mergeAndSaveLog: mergeAndSaveLog,
    recordOpsLog: recordOpsLog,
    emit: emit,
    onChange: onChange,
    notify: notify,
    renderOpsLogs: renderOpsLogs,
    approvedStaffOf: approvedStaffOf,
    approveStaff: approveStaff,
    revokeStaff: revokeStaff,
    approvedFor: approvedFor,
    timerRemain: timerRemain,
    setTimer: setTimer,
    migrateChat: migrateChat,
    clearRoom: clearRoom
  };
})(window);
