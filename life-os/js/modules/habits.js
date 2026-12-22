// LIFE OS · Habits (daily/weekday schedules, streaks with preserved history, monthly calendar, stats)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, startOfWeek, parseDate, daysBetween, monthDays, DOW_KR, openModal, confirmDialog } from '../util.js';
import { active, habitScheduled, habitDone, habitStreak, habitBestStreak, habitRate } from '../metrics.js';
import { progressBar, progressRing } from '../charts.js';

export const meta = { id: 'habits', title: '습관', icon: 'repeat', group: '루틴' };

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 월→일

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const T = todayStr(); const d = store.data; const hs = active(d.habits);
  const todayList = hs.filter(h => habitScheduled(h, T)); const todayDone = todayList.filter(h => habitDone(h, T)).length;
  const todayPct = todayList.length ? Math.round(todayDone / todayList.length * 100) : 0;
  const week = hs.map(h => habitRate(h, 7)); const weekPct = week.length ? Math.round(week.reduce((s, x) => s + x.pct, 0) / week.length) : 0;
  const best = hs.length ? Math.max(...hs.map(h => habitBestStreak(h))) : 0;

  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('repeat', 24)} 습관</h1><div class="page-sub">오늘 ${todayDone}/${todayList.length} 완료 · 연속 기록이 끊겨도 과거 기록은 그대로 보존돼요</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-new-habit>${icon('plus', 16)} 새 습관</button></div>
    </div>
    ${hs.length ? `<div class="grid grid-4 mb-16">
      <div class="kpi"><span class="kpi-label">${icon('check', 13)} 오늘 달성률</span><span class="kpi-value">${todayPct}%</span><span class="kpi-sub">${todayDone}/${todayList.length} 완료</span></div>
      <div class="kpi"><span class="kpi-label">${icon('calendar', 13)} 이번 주 달성률</span><span class="kpi-value">${weekPct}%</span><span class="kpi-sub">최근 7일 평균</span></div>
      <div class="kpi"><span class="kpi-label">${icon('flame', 13)} 최고 연속 기록</span><span class="kpi-value">${best}일</span><span class="kpi-sub">전체 습관 중</span></div>
      <div class="kpi"><span class="kpi-label">${icon('repeat', 13)} 등록된 습관</span><span class="kpi-value">${hs.length}개</span><span class="kpi-sub">오늘 예정 ${todayList.length}개</span></div>
    </div>
    <div class="grid grid-auto-lg">${hs.map(h => habitCard(h, T)).join('')}</div>` :
      `<div class="card"><div class="empty"><div class="empty-ic">${icon('repeat', 24)}</div><h4>아직 등록된 습관이 없어요</h4><p>데이터 없음 — 매일 또는 특정 요일에 반복할 습관을 추가하고 달성률·연속 기록을 쌓아 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-new-habit>${icon('plus', 14)} 새 습관</button></div></div></div>`}
  `;
  bind(root, ctx);
  if (intent?.openHabit) { const h = d.habits.find(x => x.id === intent.openHabit); if (h) openHabitModal(h.id, ctx); }
}

function freqText(h) {
  if (h.frequency?.type === 'daily') return '매일';
  const days = (h.frequency?.days || []).slice().sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));
  if (days.length === 5 && [1, 2, 3, 4, 5].every(x => days.includes(x))) return '평일 (월~금)';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return '주말';
  return days.map(x => DOW_KR[x]).join('·') + '요일';
}
function habitCard(h, T) {
  const schedToday = habitScheduled(h, T); const doneToday = habitDone(h, T);
  const rate = habitRate(h, 30); const streak = habitStreak(h); const best = habitBestStreak(h);
  const ws = startOfWeek(T); const weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  // month calendar
  const now = parseDate(T); const y = now.getFullYear(), m = now.getMonth(); const dim = monthDays(y, m); const firstDow = (new Date(y, m, 1).getDay() + 6) % 7;
  let cal = DAY_ORDER.map(x => `<div class="tiny muted" style="text-align:center">${DOW_KR[x]}</div>`).join('');
  for (let i = 0; i < firstDow; i++) cal += '<div class="hc empty"></div>';
  for (let day = 1; day <= dim; day++) { const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; const done = habitDone(h, ds); const sched = habitScheduled(h, ds); cal += `<div class="hc ${done ? 'done' : ''} ${ds === T ? 'today' : ''}" title="${ds}${done ? ' · 달성' : sched ? ' · 미달성' : ' · 예정 없음'}" style="${!sched && !done ? 'opacity:.35' : ''}">${day}</div>`; }
  return `<div class="card">
    <div class="row top between" style="gap:10px">
      <div class="grow"><h3 style="font-size:15.5px">${esc(h.name)}</h3><p class="sub small" style="margin-top:2px">${esc(h.description || '설명 없음')}</p>
        <div class="row wrap mt-8" style="gap:5px"><span class="tag blue">${icon('repeat', 10)} ${freqText(h)}</span>${h.target ? `<span class="tag">${icon('target', 10)} ${esc(h.target)}</span>` : ''}${h.reminder ? `<span class="tag">${icon('bell', 10)} ${esc(h.reminder)}</span>` : ''}</div>
      </div>
      <button class="btn ${doneToday ? 'btn-emerald' : schedToday ? 'btn-soft' : 'btn-ghost'} btn-sm" data-h-toggle="${h.id}" ${!schedToday && !doneToday ? 'title="오늘은 예정에 없는 요일이에요"' : ''}>${icon(doneToday ? 'check' : 'circle', 14)} ${doneToday ? '오늘 완료' : schedToday ? '오늘 체크' : '예정 없음'}</button>
    </div>
    <div class="row between mt-12"><span class="small muted">이번 주</span><div class="habit-grid">${weekDays.map(ds => { const sched = habitScheduled(h, ds); const done = habitDone(h, ds); return `<button class="hday ${done ? 'done' : sched ? 'sched' : ''} ${ds === T ? 'today' : ''} ${ds > T ? 'future' : ''}" data-h-day="${h.id}|${ds}" title="${ds} · ${done ? '달성' : '미달성'}">${done ? icon('check', 13) : DOW_KR[parseDate(ds).getDay()]}</button>`; }).join('')}</div></div>
    <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">${icon('flame', 10)} 현재 연속</div><b style="font-size:16px">${streak}일</b></div>
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">${icon('star', 10)} 최고 기록</div><b style="font-size:16px">${best}일</b></div>
      <div style="background:var(--card-2);border-radius:11px;padding:8px 10px"><div class="tiny muted">${icon('chart', 10)} 30일 달성률</div><b style="font-size:16px">${rate.pct}%</b></div>
    </div>
    <div class="mt-8">${progressBar(rate.pct, 'var(--emerald)', 5)}<div class="tiny muted mt-8">최근 30일 ${rate.done}/${rate.sched}회 달성</div></div>
    <details class="mt-12"><summary class="small muted" style="cursor:pointer">${icon('calendar', 12)} 이번 달 습관 달력 보기</summary><div class="habit-cal mt-8">${cal}</div></details>
    ${h.notes ? `<div class="small sub mt-12" style="background:var(--card-2);border-radius:10px;padding:8px 10px">${icon('note', 12)} ${esc(h.notes)}</div>` : ''}
    <div class="row between mt-12"><span class="small muted">${rate.sched ? '' : '이번 주 예정 없음'}</span><div class="row"><button class="icon-btn" data-edit-habit="${h.id}" title="수정">${icon('edit', 15)}</button><button class="icon-btn" data-del-habit="${h.id}" title="삭제">${icon('trash', 15)}</button></div></div>
  </div>`;
}

function toggleHabitDate(id, ds) {
  const d = store.data; const h = d.habits.find(x => x.id === id); const ex = d.habitLogs.find(l => l.habitId === id && l.date === ds);
  if (ex) d.habitLogs = d.habitLogs.filter(l => l !== ex); else d.habitLogs.push({ id: uid('hl'), habitId: id, date: ds, done: true, createdAt: new Date().toISOString() });
  store.mutate(() => {}, 'habit', ex ? `습관 체크 해제: ${h?.name || ''} (${ds})` : `습관 체크: ${h?.name || ''} (${ds})`, 'habits');
  if (!ex) toast('습관 체크 완료! 💪', 'success');
}

function bind(root, ctx) {
  root.onclick = async e => {
    if (e.target.closest('[data-new-habit]')) { openHabitModal(null, ctx); return; }
    const tg = e.target.closest('[data-h-toggle]'); if (tg) { toggleHabitDate(tg.dataset.hToggle, todayStr()); return; }
    const hd = e.target.closest('[data-h-day]'); if (hd) { const [id, ds] = hd.dataset.hDay.split('|'); if (ds > todayStr()) return toast('미래 날짜는 아직 체크할 수 없어요', 'info'); toggleHabitDate(id, ds); return; }
    const ed = e.target.closest('[data-edit-habit]'); if (ed) { openHabitModal(ed.dataset.editHabit, ctx); return; }
    const dl = e.target.closest('[data-del-habit]');
    if (dl) {
      const h = store.data.habits.find(x => x.id === dl.dataset.delHabit); if (!h) return;
      const ok = await confirmDialog('습관을 삭제할까요?', `"${esc(h.name)}"과(와) 연결된 달성 기록을 휴지통으로 보내요.`, { okText: '삭제', danger: true });
      if (ok) { store.softDelete('habits', h.id, h.name); store.data.habitLogs.forEach(l => { if (l.habitId === h.id) l.deletedAt = new Date().toISOString(); }); store.mutate(() => {}, 'habit', `습관 삭제: ${h.name}`, 'habits'); toast('습관을 휴지통으로 보냈어요', 'success'); }
    }
  };
}

export function openHabitModal(habitId, ctx) {
  const d = store.data; const existing = habitId ? d.habits.find(h => h.id === habitId) : null;
  const h = existing || { name: '', description: '', frequency: { type: 'daily', days: [0, 1, 2, 3, 4, 5, 6] }, target: '', notes: '', reminder: '' };
  let ftype = h.frequency?.type || 'daily'; let days = [...(h.frequency?.days || [1, 2, 3, 4, 5, 6, 0])];
  openModal({
    title: existing ? '습관 수정' : '새 습관', size: 'md',
    body: `<div class="col gap-12">
      <div class="field"><label>습관 이름 *</label><input class="input" data-h-name value="${esc(h.name)}" placeholder="예: 물 2L 마시기"></div>
      <div class="field"><label>설명</label><input class="input" data-h-desc value="${esc(h.description || '')}" placeholder="왜 이 습관을 만들고 싶나요?"></div>
      <div class="field"><label>반복</label><div class="row wrap"><label class="checkbox-row"><input type="radio" name="hfreq" value="daily" ${ftype === 'daily' ? 'checked' : ''}> 매일</label><label class="checkbox-row"><input type="radio" name="hfreq" value="weekly" ${ftype === 'weekly' ? 'checked' : ''}> 특정 요일</label></div></div>
      <div class="field ${ftype === 'daily' ? 'hidden' : ''}" data-h-days><label>요일 선택</label><div class="row wrap">${DAY_ORDER.map(x => `<label class="chip clickable" style="cursor:pointer"><input type="checkbox" data-h-day-box="${x}" ${days.includes(x) ? 'checked' : ''} style="width:13px;height:13px"> ${DOW_KR[x]}</label>`).join('')}</div></div>
      <div class="form-grid">
        <div class="field"><label>목표 (선택)</label><input class="input" data-h-target value="${esc(h.target || '')}" placeholder="예: 하루 2L"></div>
        <div class="field"><label>알림 시간 (선택)</label><input class="input" type="time" data-h-reminder value="${h.reminder || ''}"></div>
      </div>
      <div class="field"><label>습관 메모</label><textarea class="textarea" data-h-notes placeholder="팁이나 지키는 방법">${esc(h.notes || '')}</textarea></div>
      <div class="row between" style="margin-top:4px"><span></span><div class="row"><button class="btn btn-ghost" data-h-cancel>취소</button><button class="btn btn-primary" data-h-save>${icon('check', 15)} ${existing ? '수정 저장' : '습관 만들기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      el.querySelectorAll('input[name="hfreq"]').forEach(r => r.onchange = () => { ftype = r.value; q('[data-h-days]').classList.toggle('hidden', ftype === 'daily'); });
      q('[data-h-cancel]').onclick = close;
      q('[data-h-save]').onclick = () => {
        const name = q('[data-h-name]').value.trim(); if (!name) return toast('습관 이름을 입력해 주세요', 'warning');
        const sel = Array.from(el.querySelectorAll('[data-h-day-box]:checked')).map(x => +x.dataset.hDayBox);
        if (ftype === 'weekly' && !sel.length) return toast('요일을 하나 이상 선택해 주세요', 'warning');
        const freq = ftype === 'daily' ? { type: 'daily', days: [0, 1, 2, 3, 4, 5, 6] } : { type: 'weekly', days: sel };
        const payload = { name, description: q('[data-h-desc]').value.trim(), frequency: freq, target: q('[data-h-target]').value.trim(), reminder: q('[data-h-reminder]').value || '', notes: q('[data-h-notes]').value.trim(), updatedAt: new Date().toISOString() };
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'habit', `습관 수정: ${name}`, 'habits'); toast('습관을 수정했어요', 'success'); }
        else { d.habits.push({ id: uid('hab_'), ...payload, createdAt: new Date().toISOString() }); store.mutate(() => {}, 'habit', `습관 추가: ${name}`, 'habits'); toast('새 습관을 만들었어요', 'success'); }
        close(); ctx.refresh();
      };
      setTimeout(() => q('[data-h-name]').focus(), 30);
    }
  });
}
