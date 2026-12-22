// LIFE OS · Reminders & Notification Center (in-app + opt-in browser Notification API)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, addMonths, fmtMD, relTimeLabel, openModal, confirmDialog, pad } from '../util.js';
import { active } from '../metrics.js';

export const meta = { id: 'reminders', title: '알림', icon: 'bell', group: '생활' };

const REPEAT_LABEL = { none: '반복 없음', daily: '매일', weekly: '매주', monthly: '매월' };
const REF_LABEL = { none: '연결 없음', event: '일정', task: '할 일', goal: '목표', habit: '습관', project: '프로젝트' };

function refTitle(r) {
  const d = store.data; const map = { event: 'events', task: 'tasks', goal: 'goals', habit: 'habits', project: 'projects' };
  if (!r.refType || r.refType === 'none' || !r.refId) return '';
  const coll = map[r.refType]; const item = (d[coll] || []).find(x => x.id === r.refId);
  return item ? (item.title || item.name || '') : '';
}
function fmtDT(dt) { if (!dt) return ''; return `${fmtMD(dt.slice(0, 10))} ${dt.slice(11, 16)}`; }

export function render(root, ctx) {
  const d = store.data; const now = new Date(); const nowStr = `${todayStr()}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const reminders = d.reminders.filter(r => !r.deletedAt).slice().sort((a, b) => (a.datetime || '').localeCompare(b.datetime || ''));
  const upcoming = reminders.filter(r => (r.datetime || '') >= nowStr); const past = reminders.filter(r => (r.datetime || '') < nowStr);
  const notifs = d.notifications.slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const unread = notifs.filter(n => !n.read).length;
  const perm = ('Notification' in window) ? Notification.permission : 'unsupported';

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('bell', 24)} 알림</h1><div class="page-sub">예정 알림 ${upcoming.length}개 · 지난 알림 ${past.length}개 · 안 읽은 알림 ${unread}개</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-rem-new>${icon('plus', 16)} 알림 추가</button></div>
    </div>
    <div class="grid grid-2">
      <div>
        <div class="card mb-16">
          <div class="card-head"><div class="card-title">${icon('bell', 16)} 예정된 알림 (${upcoming.length})</div></div>
          ${upcoming.length ? upcoming.map(r => reminderRow(r, nowStr)).join('') : `<div class="empty"><div class="empty-ic">${icon('bell', 22)}</div><h4>예정된 알림이 없어요</h4><p>데이터 없음 — 일정·할 일·목표·습관 알림이나 사용자 지정 알림을 추가해 보세요.</p><div class="row"><button class="btn btn-soft btn-sm" data-rem-new>${icon('plus', 14)} 알림 추가</button></div></div>`}
        </div>
        ${past.length ? `<div class="card mb-16"><div class="card-head"><div class="card-title">${icon('history', 16)} 지난 알림 (${past.length})</div></div>${past.slice(-10).reverse().map(r => reminderRow(r, nowStr, true)).join('')}</div>` : ''}
        <div class="card">
          <div class="card-head"><div class="card-title">${icon('settings', 16)} 브라우저 알림 설정</div></div>
          <div class="set-row"><div class="set-info"><b>브라우저 알림 (Notification API)</b><span>허용하면 LIFE OS가 열려 있을 때 브라우저 알림으로도 알려줘요. 권한 상태: <b>${perm === 'granted' ? '허용됨' : perm === 'denied' ? '차단됨' : perm === 'unsupported' ? '지원 안 함' : '아직 요청 안 함'}</b></span></div>
            <div class="row"><button class="btn btn-soft btn-sm" data-rem-perm ${perm === 'granted' || perm === 'unsupported' ? 'disabled' : ''}>${icon('bell', 14)} 알림 권한 허용</button><button class="btn btn-soft btn-sm" data-rem-test ${perm === 'granted' ? '' : 'disabled'}>${icon('sparkles', 14)} 테스트 알림</button></div></div>
          <div class="set-row"><div class="set-info"><b>알림 소리</b><span>집중 타이머 완료 시 부드러운 차임 소리를 재생해요</span></div><label class="checkbox-row"><input type="checkbox" data-rem-sound ${store.settings.notify.sound ? 'checked' : ''}> 소리 켜기</label></div>
          <div class="small muted mt-8">알림은 30초마다 확인하며, 시간이 되면 알림 센터에 자동으로 쌓여요. 반복 알림은 다음 주기로 자동 예약돼요.</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('inbox', 16)} 알림 센터 ${unread ? `<span class="badge urgent">${unread} 안 읽음</span>` : ''}</div><div class="row"><button class="btn btn-soft btn-sm" data-notif-readall ${unread ? '' : 'disabled'}>${icon('check', 13)} 모두 읽음</button><button class="btn btn-ghost btn-sm" data-notif-clear>읽은 알림 지우기</button></div></div>
        ${notifs.length ? notifs.slice(0, 40).map(n => `<div class="notif-item ${n.read ? '' : 'unread'}"><div class="row between"><b style="font-size:13px">${esc(n.title)}</b><span class="tiny muted nowrap">${relTimeLabel(n.at)}</span></div><div class="small sub" style="margin-top:2px">${esc(n.body || '')}</div><div class="row mt-8"><button class="btn btn-ghost btn-sm" data-notif-toggle="${n.id}">${n.read ? '안 읽음으로' : '읽음으로'}</button>${n.module ? `<button class="btn btn-ghost btn-sm" data-notif-go="${n.module}">열기 →</button>` : ''}<button class="icon-btn" data-notif-del="${n.id}" style="margin-left:auto;width:26px;height:26px" title="삭제">${icon('x', 13)}</button></div></div>`).join('') : `<div class="empty"><div class="empty-ic">${icon('inbox', 22)}</div><h4>알림 센터가 비어 있어요</h4><p>알림이 도착하면 여기에 표시돼요.</p></div>`}
      </div>
    </div>`;

  bind(root, ctx);
}
function reminderRow(r, nowStr, past = false) {
  const overdue = !past && (r.datetime || '') <= nowStr && !r.fired;
  const ref = refTitle(r);
  return `<div class="reminder-item ${r.read ? '' : 'unread'} ${overdue ? 'overdue' : ''}">
    <div class="row-icon ${overdue ? 'red' : r.read ? '' : 'blue'}">${icon(r.repeat && r.repeat !== 'none' ? 'repeat' : 'bell', 16)}</div>
    <div class="grow" style="min-width:0"><div class="row wrap" style="gap:6px"><b style="font-size:13px">${esc(r.title)}</b>${r.repeat && r.repeat !== 'none' ? `<span class="tag">${icon('repeat', 10)} ${REPEAT_LABEL[r.repeat]}</span>` : ''}${overdue ? '<span class="badge urgent">곧 울림</span>' : ''}${r.fired && !past ? '<span class="badge emerald">알림됨</span>' : ''}</div>
      <div class="small muted">${icon('clock', 11)} ${fmtDT(r.datetime)}${ref ? ` · ${REF_LABEL[r.refType]}: ${esc(ref)}` : ''}</div></div>
    <div class="row"><button class="icon-btn" data-rem-edit="${r.id}" title="수정">${icon('edit', 14)}</button><button class="icon-btn" data-rem-del="${r.id}" title="삭제">${icon('trash', 14)}</button></div>
  </div>`;
}

function bind(root, ctx) {
  root.onclick = async e => {
    const d = store.data;
    if (e.target.closest('[data-rem-new]')) { openReminderModal(null, ctx); return; }
    const ed = e.target.closest('[data-rem-edit]'); if (ed) { openReminderModal(ed.dataset.remEdit, ctx); return; }
    const dl = e.target.closest('[data-rem-del]');
    if (dl) { const r = d.reminders.find(x => x.id === dl.dataset.remDel); if (!r) return; const ok = await confirmDialog('알림을 삭제할까요?', `"${esc(r.title)}" 알림을 삭제해요.`, { okText: '삭제', danger: true }); if (ok) { r.deletedAt = new Date().toISOString(); store.mutate(() => {}, 'reminder', `알림 삭제: ${r.title}`, 'reminders'); toast('알림을 삭제했어요', 'success'); } return; }
    if (e.target.closest('[data-rem-perm]')) {
      try {
        const p = await Notification.requestPermission();
        store.settings.notify.browser = p === 'granted'; store.commit('settings');
        toast(p === 'granted' ? '브라우저 알림이 허용됐어요!' : p === 'denied' ? '브라우저 알림이 차단됐어요 — 브라우저 사이트 설정에서 변경할 수 있어요' : '알림 권한 요청이 닫혔어요', p === 'granted' ? 'success' : 'warning');
      } catch (err) { toast('이 브라우저에서는 알림 권한을 요청할 수 없어요', 'warning'); }
      return;
    }
    if (e.target.closest('[data-rem-test]')) {
      if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('LIFE OS 테스트 알림', { body: '알림이 정상적으로 작동해요! 🎉' }); } catch (err) { /* ignore */ } }
      d.notifications.unshift({ id: uid('nt_'), title: '테스트 알림', body: '알림 센터가 잘 작동하고 있어요 🎉', at: new Date().toISOString(), read: false, module: 'reminders' });
      store.mutate(() => {}, 'reminder', '테스트 알림 발송', 'reminders'); toast('테스트 알림을 보냈어요', 'success'); return;
    }
    if (e.target.closest('[data-notif-readall]')) { d.notifications.forEach(n => n.read = true); store.mutate(() => {}, 'reminder', '알림 모두 읽음', 'reminders'); return; }
    if (e.target.closest('[data-notif-clear]')) { d.notifications = d.notifications.filter(n => !n.read); store.mutate(() => {}, 'reminder', '읽은 알림 지우기', 'reminders'); toast('읽은 알림을 지웠어요', 'success'); return; }
    const nt = e.target.closest('[data-notif-toggle]'); if (nt) { const n = d.notifications.find(x => x.id === nt.dataset.notifToggle); if (n) { n.read = !n.read; store.mutate(() => {}, 'no-render:reminder', null, 'reminders'); ctx.refresh(); } return; }
    const nd = e.target.closest('[data-notif-del]'); if (nd) { d.notifications = d.notifications.filter(x => x.id !== nd.dataset.notifDel); store.mutate(() => {}, 'reminder', null, 'reminders'); return; }
    const ng = e.target.closest('[data-notif-go]'); if (ng) { ctx.navigate('#/' + ng.dataset.notifGo); return; }
  };
  const snd = root.querySelector('[data-rem-sound]'); if (snd) snd.onchange = () => { store.settings.notify.sound = snd.checked; store.commit('settings'); };
}

function openReminderModal(id, ctx) {
  const d = store.data; const existing = id ? d.reminders.find(r => r.id === id) : null;
  const now = new Date(); const defDT = `${todayStr()}T${pad(Math.min(23, now.getHours() + 1))}:00`;
  const r = existing || { title: '', datetime: defDT, repeat: 'none', refType: 'none', refId: null, read: false };
  const refOptions = (type) => { const map = { event: 'events', task: 'tasks', goal: 'goals', habit: 'habits', project: 'projects' }; return (d[map[type]] || []).filter(x => !x.deletedAt).map(x => `<option value="${x.id}" ${r.refId === x.id ? 'selected' : ''}>${esc(x.title || x.name || '')}</option>`).join(''); };
  openModal({
    title: existing ? '알림 수정' : '새 알림', size: 'md',
    body: `<div class="col gap-12">
      <div class="field"><label>알림 제목 *</label><input class="input" data-rm-title value="${esc(r.title)}" placeholder="예: 지구과학 보고서 마감 전 점검"></div>
      <div class="form-grid">
        <div class="field"><label>날짜 · 시간</label><input class="input" type="datetime-local" data-rm-dt value="${(r.datetime || defDT).slice(0, 16)}"></div>
        <div class="field"><label>반복</label><select class="select" data-rm-repeat>${Object.entries(REPEAT_LABEL).map(([v, l]) => `<option value="${v}" ${r.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>연결 대상</label><select class="select" data-rm-ref>${Object.entries(REF_LABEL).map(([v, l]) => `<option value="${v}" ${r.refType === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>연결 항목</label><select class="select" data-rm-refid ${r.refType === 'none' ? 'disabled' : ''}>${r.refType === 'none' ? '<option value="">먼저 연결 대상을 선택하세요</option>' : refOptions(r.refType)}</select></div>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-ghost" data-rm-cancel>취소</button><button class="btn btn-primary" data-rm-save>${icon('check', 15)} ${existing ? '수정 저장' : '알림 추가'}</button></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      q('[data-rm-ref]').onchange = () => { const tp = q('[data-rm-ref]').value; const sel = q('[data-rm-refid]'); if (tp === 'none') { sel.innerHTML = '<option value="">먼저 연결 대상을 선택하세요</option>'; sel.disabled = true; } else { sel.disabled = false; sel.innerHTML = refOptions(tp); } };
      q('[data-rm-cancel]').onclick = close;
      q('[data-rm-save]').onclick = () => {
        const title = q('[data-rm-title]').value.trim(); if (!title) return toast('제목을 입력해 주세요', 'warning');
        const dt = q('[data-rm-dt]').value; if (!dt) return toast('날짜와 시간을 선택해 주세요', 'warning');
        const payload = { title, datetime: dt.slice(0, 16), repeat: q('[data-rm-repeat]').value, refType: q('[data-rm-ref]').value, refId: q('[data-rm-ref]').value === 'none' ? null : (q('[data-rm-refid]').value || null), read: false, fired: false };
        if (existing) { Object.assign(existing, payload, { fired: false }); store.mutate(() => {}, 'reminder', `알림 수정: ${title}`, 'reminders'); toast('알림을 수정했어요', 'success'); }
        else { d.reminders.push({ id: uid('rm_'), ...payload, createdAt: new Date().toISOString() }); store.mutate(() => {}, 'reminder', `알림 추가: ${title}`, 'reminders'); toast('알림을 추가했어요', 'success'); }
        close(); ctx.refresh();
      };
      setTimeout(() => q('[data-rm-title]').focus(), 30);
    }
  });
}
