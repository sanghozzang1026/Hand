// LIFE OS · People (manual contacts, relationships, birthdays/anniversaries, linked notes, last contact, private indicator)
import { store } from '../store.js';
import { esc, icon, toast, uid, todayStr, addDays, parseDate, fmtMD, openModal, confirmDialog } from '../util.js';
import { active } from '../metrics.js';

export const meta = { id: 'people', title: '인물', icon: 'users', group: '생활' };

const RELATIONS = ['가족', '친구', '학교', '선생님', '온라인', '기타'];
let filter = 'all';
let search = '';
let revealed = new Set();

function relClass(rel) { return rel === '가족' ? 'family' : rel === '친구' ? 'friend' : rel === '선생님' ? 'teacher' : rel === '학교' ? 'teacher' : 'other'; }
function daysToBirthday(b) { if (!b) return null; const d = parseDate(b); const T = new Date(); let n = new Date(T.getFullYear(), d.getMonth(), d.getDate()); if (n < new Date(T.getFullYear(), T.getMonth(), T.getDate())) n = new Date(T.getFullYear() + 1, d.getMonth(), d.getDate()); return Math.round((n - new Date(T.getFullYear(), T.getMonth(), T.getDate())) / 86400000); }

export function render(root, ctx) {
  const intent = ctx.takeIntent && ctx.takeIntent();
  const d = store.data; const all = active(d.contacts);
  const rels = [...new Set(all.map(c => c.relation).filter(Boolean))];
  let list = all.filter(c => {
    if (filter !== 'all' && c.relation !== filter) return false;
    if (search) { const q = search.toLowerCase(); return ((c.name || '') + ' ' + (c.description || '') + ' ' + (c.relation || '') + ' ' + (c.tags || []).join(' ')).toLowerCase().includes(q); }
    return true;
  });
  list = list.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('users', 24)} 인물</h1><div class="page-sub">소중한 사람 ${all.length}명 · 연락처 데이터는 비공개로 이 브라우저에만 저장돼요 🔒</div></div>
      <div class="page-actions"><button class="btn btn-primary" data-people-new>${icon('plus', 16)} 새 인물</button></div>
    </div>
    <div class="row wrap between mb-16" style="gap:8px">
      <div class="row wrap"><button class="chip clickable ${filter === 'all' ? 'active' : ''}" data-pfilter="all">전체 <span style="opacity:.7">${all.length}</span></button>${rels.map(r => `<button class="chip clickable ${filter === r ? 'active' : ''}" data-pfilter="${esc(r)}">${esc(r)} <span style="opacity:.7">${all.filter(c => c.relation === r).length}</span></button>`).join('')}</div>
      <input class="input input-sm" data-people-search placeholder="이름 · 설명 · 태그 검색" value="${esc(search)}" style="width:220px">
    </div>
    ${list.length ? `<div class="grid grid-auto">${list.map(c => {
      const bd = daysToBirthday(c.birthday); const notes = (c.noteIds || []).map(id => d.notes.find(n => n.id === id && !n.deletedAt)).filter(Boolean);
      const hidden = c.private && !revealed.has(c.id);
      return `<div class="card contact-card" data-contact-card="${c.id}">
        <div class="row top" style="gap:10px"><div class="contact-avatar ${relClass(c.relation)}">${esc((c.name || '?').slice(0, 1))}</div><div class="grow" style="min-width:0"><div class="row wrap" style="gap:6px"><b style="font-size:14.5px">${esc(c.name)}</b><span class="tag">${esc(c.relation || '기타')}</span>${c.private ? `<span class="tag">${icon('lock', 10)} 비공개</span>` : ''}</div><div class="small muted" style="margin-top:2px">${c.description && !hidden ? esc(c.description) : c.private && hidden ? '비공개 정보 — 클릭해서 보기' : '설명 없음'}</div></div></div>
        <div class="row wrap" style="gap:6px">${c.birthday ? `<span class="tag ${bd != null && bd <= 14 ? 'orange' : ''}">${icon('calendar', 10)} 생일 ${fmtMD(c.birthday)}${bd != null && bd <= 30 ? ` (D-${bd})` : ''}</span>` : ''}${c.anniversary ? `<span class="tag">${icon('sparkles', 10)} 기념일 ${fmtMD(c.anniversary)}</span>` : ''}${c.lastContact ? `<span class="tag">${icon('clock', 10)} 최근 연락 ${fmtMD(c.lastContact)}</span>` : ''}</div>
        ${hidden ? '' : notes.length ? `<div class="row wrap" style="gap:4px">${notes.slice(0, 3).map(n => `<span class="tag violet" style="cursor:pointer" data-open-note="${n.id}">${icon('note', 10)} ${esc(n.title)}</span>`).join('')}</div>` : ''}
        <div class="row between" style="margin-top:2px"><div class="row">${c.private ? `<button class="btn btn-soft btn-sm" data-reveal="${c.id}">${icon('eye', 13)} ${revealed.has(c.id) ? '숨기기' : '보기'}</button>` : ''}<button class="btn btn-soft btn-sm" data-contact-today="${c.id}">${icon('check', 13)} 오늘 연락함</button></div><div class="row"><button class="icon-btn" data-edit-contact="${c.id}" title="수정">${icon('edit', 15)}</button><button class="icon-btn" data-del-contact="${c.id}" title="삭제">${icon('trash', 15)}</button></div></div>
      </div>`;
    }).join('')}</div>` : `<div class="card"><div class="empty"><div class="empty-ic">${icon('users', 24)}</div><h4>${search || filter !== 'all' ? '조건에 맞는 인물이 없어요' : '아직 등록된 인물이 없어요'}</h4><p>데이터 없음 — 가족·친구·선생님을 등록하고 생일과 마지막 연락일을 기록해 보세요.</p><div class="row"><button class="btn btn-primary btn-sm" data-people-new>${icon('plus', 14)} 새 인물</button></div></div></div>`}`;
  bind(root, ctx);
  if (intent?.openContact) { const c = d.contacts.find(x => x.id === intent.openContact); if (c) openContactModal(c.id, ctx); }
}

function bind(root, ctx) {
  root.onclick = async e => {
    const fl = e.target.closest('[data-pfilter]'); if (fl) { filter = fl.dataset.pfilter; ctx.refresh(); return; }
    if (e.target.closest('[data-people-new]')) { openContactModal(null, ctx); return; }
    const rv = e.target.closest('[data-reveal]'); if (rv) { const id = rv.dataset.reveal; revealed.has(id) ? revealed.delete(id) : revealed.add(id); ctx.refresh(); return; }
    const ot = e.target.closest('[data-contact-today]');
    if (ot) { const c = store.data.contacts.find(x => x.id === ot.dataset.contactToday); if (c) { c.lastContact = todayStr(); store.mutate(() => {}, 'contact', `연락 기록: ${c.name}`, 'people'); toast(`${c.name}님과 오늘 연락했어요!`, 'success'); } return; }
    const on = e.target.closest('[data-open-note]'); if (on) { ctx.navigate('#/notes', { openNote: on.dataset.openNote }); return; }
    const ed = e.target.closest('[data-edit-contact]'); if (ed) { openContactModal(ed.dataset.editContact, ctx); return; }
    const cc = e.target.closest('[data-contact-card]'); if (cc && !e.target.closest('button')) { openContactModal(cc.dataset.contactCard, ctx); return; }
    const dl = e.target.closest('[data-del-contact]');
    if (dl) { const c = store.data.contacts.find(x => x.id === dl.dataset.delContact); if (!c) return; const ok = await confirmDialog('인물을 삭제할까요?', `"${esc(c.name)}" 연락처를 휴지통으로 보내요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('contacts', c.id, c.name); store.commit('contact'); toast('휴지통으로 보냈어요', 'success'); } return; }
  };
  const sf = root.querySelector('[data-people-search]');
  if (sf) { let t = null; sf.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { search = sf.value.trim(); const pos = sf.selectionStart; ctx.refresh(); const n = document.querySelector('[data-people-search]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } } }, 250); }); }
}

function openContactModal(id, ctx) {
  const d = store.data; const existing = id ? d.contacts.find(c => c.id === id) : null;
  const c = existing || { name: '', relation: '친구', description: '', birthday: '', anniversary: '', lastContact: '', private: false, tags: [], noteIds: [] };
  const notes = active(d.notes);
  openModal({
    title: existing ? '인물 상세 · 수정' : '새 인물', size: 'lg',
    body: `<div class="col gap-12">
      <div class="form-grid">
        <div class="field"><label>이름 *</label><input class="input" data-c-name value="${esc(c.name)}" placeholder="예: 민준"></div>
        <div class="field"><label>관계</label><select class="select" data-c-rel>${RELATIONS.map(r => `<option ${c.relation === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
        <div class="field full"><label>설명</label><input class="input" data-c-desc value="${esc(c.description || '')}" placeholder="어떤 사람인지 한 줄 메모"></div>
        <div class="field"><label>생일</label><input class="input" type="date" data-c-bday value="${c.birthday || ''}"></div>
        <div class="field"><label>기념일</label><input class="input" type="date" data-c-anniv value="${c.anniversary || ''}"></div>
        <div class="field"><label>마지막 연락 날짜</label><input class="input" type="date" data-c-last value="${c.lastContact || ''}"></div>
        <div class="field"><label>태그 (쉼표로 구분)</label><input class="input" data-c-tags value="${esc((c.tags || []).join(', '))}" placeholder="예: 학교, 방탈출"></div>
      </div>
      <div class="field"><label>관련 메모</label>${notes.length ? `<div class="row wrap" style="max-height:120px;overflow-y:auto">${notes.slice(0, 30).map(n => `<label class="chip clickable" style="cursor:pointer"><input type="checkbox" data-c-note="${n.id}" ${(c.noteIds || []).includes(n.id) ? 'checked' : ''} style="width:13px;height:13px"> ${esc(n.title || '제목 없음')}</label>`).join('')}</div>` : '<div class="small muted">노트가 없어요</div>'}</div>
      <label class="checkbox-row"><input type="checkbox" data-c-private ${c.private ? 'checked' : ''}> 비공개 인물로 표시 (목록에서 설명을 가려요)</label>
      <div class="row between" style="margin-top:4px">${existing ? `<button class="btn btn-danger btn-sm" data-c-del>${icon('trash', 14)} 삭제</button>` : '<span></span>'}<div class="row"><button class="btn btn-ghost" data-c-cancel>취소</button><button class="btn btn-primary" data-c-save>${icon('check', 15)} ${existing ? '수정 저장' : '등록하기'}</button></div></div>
    </div>`,
    onMount(el, close) {
      const q = s => el.querySelector(s);
      q('[data-c-cancel]').onclick = close;
      q('[data-c-save]').onclick = () => {
        const name = q('[data-c-name]').value.trim(); if (!name) return toast('이름을 입력해 주세요', 'warning');
        const payload = { name, relation: q('[data-c-rel]').value, description: q('[data-c-desc]').value.trim(), birthday: q('[data-c-bday]').value || '', anniversary: q('[data-c-anniv]').value || '', lastContact: q('[data-c-last]').value || '', private: q('[data-c-private]').checked, tags: q('[data-c-tags]').value.split(',').map(s => s.trim()).filter(Boolean), noteIds: Array.from(el.querySelectorAll('[data-c-note]:checked')).map(x => x.dataset.cNote), updatedAt: new Date().toISOString() };
        if (existing) { Object.assign(existing, payload); store.mutate(() => {}, 'contact', `인물 수정: ${name}`, 'people'); toast('저장했어요', 'success'); }
        else { d.contacts.push({ id: uid('ct_'), ...payload, createdAt: new Date().toISOString() }); store.mutate(() => {}, 'contact', `인물 추가: ${name}`, 'people'); toast('인물을 등록했어요', 'success'); }
        close(); ctx.refresh();
      };
      const del = q('[data-c-del]');
      if (del) del.onclick = async () => { const ok = await confirmDialog('인물을 삭제할까요?', `"${esc(existing.name)}" 연락처를 휴지통으로 보내요.`, { okText: '삭제', danger: true }); if (ok) { store.softDelete('contacts', existing.id, existing.name); store.commit('contact'); close(); ctx.refresh(); toast('휴지통으로 보냈어요', 'success'); } };
      setTimeout(() => q('[data-c-name]').focus(), 30);
    }
  });
}
