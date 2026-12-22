// LIFE OS · AI chat mount (shared by right-side AI dock and full AI Assistant module)
import { store } from './store.js';
import { uid, esc, icon, toast } from './util.js';
import { askAI, executeCommand, renderRich, summarizeText, aiModeLabel, studyPlanFor } from './ai.js';
import { idbGet } from './idb.js';
import { fmtWon, todayStr } from './util.js';

const SUGGESTIONS = [
  '오늘 요약', '밀린 할 일', '이번 주 분석', '이번 달 소비', '우선순위 알려줘',
  '지구 공전 속도가 뭐야?', '상대성이론 설명해줘', '2x+5=17', '5 km를 m로', '100화씨는 섭씨로'
];
const CARD_TITLES = { task: '할 일 등록', tasks_bulk: '할 일 여러 개 등록', event: '일정 등록', transaction: '거래 기록', note: '메모 저장', habit_check: '습관 체크', delete: '삭제 확인' };

function newMsg(role, text, extra = {}) { return { id: uid('msg_'), role, text, time: new Date().toISOString(), ...extra }; }

export function mountAIChat(container, opts = {}) {
  const { compact = false, onNavigate = () => {} } = opts;
  container.innerHTML = `<div class="ai-chat">
    <div class="ai-chat-scroll" data-chat-scroll></div>
    <div class="chat-suggest" data-chat-suggest></div>
    <div class="chat-input-row">
      <textarea class="textarea" data-chat-input rows="1" placeholder="무엇이든 물어보세요 — 명령, 계산, 지식 질문…"></textarea>
      <button class="chat-send" data-chat-send aria-label="보내기">${icon('arrowUp', 18)}</button>
    </div>
  </div>`;
  const scroll = container.querySelector('[data-chat-scroll]');
  const input = container.querySelector('[data-chat-input]');
  const sendBtn = container.querySelector('[data-chat-send]');
  const suggestBox = container.querySelector('[data-chat-suggest]');
  let busy = false;

  function cardTitle(kind) { return CARD_TITLES[kind] || '확인'; }
  function renderMessages() {
    const chat = store.data.chat;
    if (!chat.length) {
      scroll.innerHTML = `<div class="chat-welcome">
        <div class="cw-orb">${icon('bot', 24)}</div>
        <h3>안녕, 나는 LIFE OS AI 비서야 ✨</h3>
        <p>내 LIFE OS 데이터 분석, 자연어 등록(실행 전 확인 카드), 수학·단위 계산, 내장 지식, 위키백과 실시간 검색까지 도와줘. 무엇이든 물어봐!</p>
        <div class="row wrap">${['오늘 요약', '이번 주 분석', '지구 공전 속도가 뭐야?', '내일 오후 3시 수학 공부 일정 추가해줘'].map(s => `<button class="chip clickable" data-suggest="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      </div>`;
      return;
    }
    scroll.innerHTML = chat.map(m => {
      if (m.role === 'user') return `<div class="chat-msg user"><div class="chat-bubble">${esc(m.text)}</div></div>`;
      let inner = renderRich(m.text || '');
      if (m.source) inner += `<div><a class="chat-source" href="${esc(m.source.url || '#')}" ${m.source.url ? 'target="_blank" rel="noopener"' : 'style="pointer-events:none"'}">${icon('link', 13)} ${esc(m.source.title)}</a></div>`;
      if (m.thumb) inner += `<img class="chat-thumb" src="${esc(m.thumb)}" alt="" loading="lazy">`;
      if (m.followUps?.length) inner += `<div class="row wrap mt-8">${m.followUps.map(f => `<button class="chip clickable" data-follow="${esc(f)}">${esc(f)}</button>`).join('')}</div>`;
      if (m.card) {
        const c = m.card;
        inner += `<div class="chat-card ${c.status === 'done' ? 'done' : c.status === 'cancelled' ? 'cancelled' : ''}">
          <div class="cc-title">${icon(c.status === 'done' ? 'check' : c.status === 'cancelled' ? 'x' : 'sparkles', 12)} ${cardTitle(c.kind)}${c.status === 'done' ? ' · 완료' : c.status === 'cancelled' ? ' · 취소됨' : ''}</div>
          <div class="cc-summary">${esc(c.summary)}</div>
          ${c.status === 'pending' ? `<div class="row"><button class="btn btn-primary btn-sm" data-card-act="run" data-msg="${m.id}">${icon('check', 14)} 실행</button><button class="btn btn-ghost btn-sm" data-card-act="cancel" data-msg="${m.id}">취소</button></div>` : (c.result ? `<div class="small sub">${renderRich(c.result)}</div>` : '')}
        </div>`;
      }
      return `<div class="chat-msg ai"><div class="chat-avatar">${icon('bot', 15)}</div><div class="chat-bubble">${inner}</div></div>`;
    }).join('') + (busy ? `<div class="chat-msg ai"><div class="chat-avatar">${icon('bot', 15)}</div><div class="chat-bubble"><span class="typing-dots"><i></i><i></i><i></i></span></div></div>` : '');
    requestAnimationFrame(() => { scroll.scrollTop = scroll.scrollHeight; });
  }
  function renderSuggest() {
    suggestBox.innerHTML = SUGGESTIONS.map(s => `<button data-suggest="${esc(s)}">${esc(s)}</button>`).join('');
    suggestBox.classList.toggle('hidden', store.data.chat.length === 0);
  }
  function sync() { renderMessages(); renderSuggest(); }

  function pushMsg(msg) {
    store.data.chat.push(msg);
    if (store.data.chat.length > 140) store.data.chat.splice(0, store.data.chat.length - 140);
    store.commit('no-render:chat');
    window.dispatchEvent(new Event('lifeos:chat'));
  }

  async function send(textRaw) {
    const text = (textRaw ?? input.value).trim();
    if (!text || busy) return;
    input.value = ''; autoGrow();
    busy = true;
    pushMsg(newMsg('user', text));
    try { if (!store.data.searchHistory) store.data.searchHistory = []; } catch (e) { /* ignore */ }
    let res;
    try { res = await askAI(text); } catch (e) { console.error(e); res = { text: '처리 중 문제가 생겼어: ' + (e.message || '알 수 없는 오류') }; }
    busy = false;
    if (!res) { sync(); return; }
    // special: document summary
    if (res.kind === 'summarize') {
      const reply = await handleSummarize(res);
      pushMsg(reply); return;
    }
    if (res.kind === 'global_search') {
      pushMsg(newMsg('ai', `"${res.q}" 전체 검색 결과를 열어 줄게 🔍`));
      onNavigate('#/search', { q: res.q });
      return;
    }
    pushMsg(newMsg('ai', res.text, { source: res.source || null, thumb: res.thumb || null, card: res.card || null, followUps: null }));
  }
  async function handleSummarize(res) {
    const summarizeFile = async f => {
      try {
        const blob = await idbGet('files', f.id);
        if (!blob) return { text: `파일 데이터를 찾지 못했어 (IndexedDB에 없음): ${f.name}` };
        if (!/^(text\/|application\/json|application\/csv)/i.test(blob.type || f.type || '')) return { text: `**${f.name}** 은(는) 텍스트 문서가 아니라서 본문 요약을 지원하지 않아. (PDF·이미지는 미리보기만 지원)` };
        const txt = await blob.text();
        const summary = summarizeText(txt, 5);
        return { text: `### 📄 「${f.name}」 요약\n${summary}\n\n원본 글자 수: ${txt.length.toLocaleString()}자`, source: { title: `라이브러리 파일 · ${f.name}`, url: null } };
      } catch (e) { return { text: `파일을 읽지 못했어: ${e.message}` }; }
    };
    if (res.file) return newMsg('ai', (await summarizeFile(res.file)).text);
    if (res.files?.length) {
      const f = res.files[0];
      const r = await summarizeFile(f);
      return newMsg('ai', `요약할 문서를 찾았어 — **${f.name}**를 요약해 줄게.\n\n${r.text}`, { followUps: res.files.length > 1 ? res.files.slice(1, 4).map(x => `"${x.name}" 요약`) : null });
    }
    return newMsg('ai', '라이브러리에 요약할 수 있는 텍스트 문서(TXT·CSV·JSON)가 없어. PDF는 현재 미리보기만 지원하고, 텍스트 파일을 업로드하면 5문장으로 핵심을 요약해 줄게!');
  }

  scroll.addEventListener('click', async e => {
    const s = e.target.closest('[data-suggest]'); if (s) { send(s.dataset.suggest); return; }
    const f = e.target.closest('[data-follow]'); if (f) { const t = f.dataset.follow; if (t.startsWith('"')) { send(t); } else send(t); return; }
    const act = e.target.closest('[data-card-act]');
    if (act) {
      const msg = store.data.chat.find(m => m.id === act.dataset.msg); if (!msg || !msg.card || msg.card.status !== 'pending') return;
      if (act.dataset.cardAct === 'cancel') {
        msg.card.status = 'cancelled'; pushMsg(newMsg('ai', '좋아, 취소했어. 아무것도 바뀌지 않았어.'));
        return;
      }
      try {
        const out = executeCommand(msg.card.kind, msg.card.data);
        msg.card.status = 'done'; msg.card.result = out.text;
        pushMsg(newMsg('ai', out.text));
        if (out.route) toast('저장 완료! 해당 모듈에서 확인할 수 있어요', 'success');
      } catch (err) { pushMsg(newMsg('ai', '실행 중 오류가 났어: ' + (err.message || err))); }
    }
  });
  sendBtn.addEventListener('click', () => send());
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  function autoGrow() { input.style.height = 'auto'; input.style.height = Math.min(120, Math.max(40, input.scrollHeight)) + 'px'; }
  input.addEventListener('input', autoGrow);
  const onSync = () => sync();
  window.addEventListener('lifeos:chat', onSync);

  sync();
  return { refresh: sync, focus: () => input.focus(), destroy: () => window.removeEventListener('lifeos:chat', onSync) };
}

export function aiModeBadgeHTML() {
  const external = /연결됨/.test(aiModeLabel());
  return `<span class="chat-mode ${external ? 'ext' : ''}">${esc(aiModeLabel())}</span>`;
}
