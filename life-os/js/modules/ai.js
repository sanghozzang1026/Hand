// LIFE OS · AI Assistant module (full-page chat + capabilities + mode info)
import { store } from '../store.js';
import { esc, icon, toast, confirmDialog } from '../util.js';
import { mountAIChat, aiModeBadgeHTML } from '../ai-chat.js';
import { aiModeLabel } from '../ai.js';

export const meta = { id: 'ai', title: 'AI 비서', icon: 'bot', group: '인사이트', wide: true };

const CAPS = [
  ['sparkles', '자연어 명령', '"내일 오후 3시 수학 공부 일정 추가해줘", "오늘 지출 5500원 떡볶이" — 실행 전에 항상 확인 카드를 보여줘요.'],
  ['chart', '내 데이터 분석', '오늘 요약, 밀린 할 일, 이번 주 분석, 이번 달 소비, 우선순위, 목표 계획, 프로젝트 현황을 실제 기록으로 답해요.'],
  ['calculator', '수학 · 단위 계산', '방정식(2x+5=17), 공학 계산(sin, sqrt, ^), 단위 변환(5 km → m, 화씨 → 섭씨)을 즉시 풀어요.'],
  ['book', '내장 지식 + 위키백과', '지구과학·물리·우주·역사·코딩 내장 지식에 더해, 모르는 질문은 위키백과를 실시간 조회해 자세히 설명해요.'],
  ['note', '문서 요약 · 검색', '라이브러리의 텍스트 문서를 요약하고, 메모·파일·기록 검색을 도와줘요.'],
  ['lock', '안전한 실행', '데이터를 바꾸거나 삭제하기 전에는 반드시 실행/취소 확인을 받아요.']
];

export function render(root, ctx) {
  const mode = aiModeLabel();
  const external = /연결됨/.test(mode);
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('bot', 24)} AI 비서</h1><div class="page-sub">LIFE OS 안의 똑똑한 개인 비서 — API 키 없이도 바로 쓸 수 있어요</div></div>
      <div class="page-actions">${aiModeBadgeHTML()}<button class="btn btn-soft btn-sm" data-ai-clear>${icon('trash', 14)} 대화 비우기</button></div>
    </div>
    <div class="ai-full">
      <section class="ai-panel">
        <div class="ai-dock-head"><div class="bot-orb">${icon('bot', 18)}</div><div class="grow"><b style="font-size:14px">LIFE OS AI</b><div class="small muted">${esc(mode)}</div></div><button class="btn btn-soft btn-sm" data-go="settings">${icon('settings', 14)} AI 설정</button></div>
        <div id="aiChatMount" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>
      </section>
      <aside>
        <div class="ai-side-card">
          <h4>${icon('sparkles', 12)} 할 수 있는 일</h4>
          ${CAPS.map(([ic, t, d]) => `<div class="ai-cap">${icon(ic, 16)}<div><b style="color:var(--text);font-size:12.5px">${t}</b><div>${d}</div></div></div>`).join('')}
        </div>
        <div class="ai-side-card">
          <h4>${icon('bot', 12)} 현재 모드</h4>
          <div style="font-size:12.5px;line-height:1.6"><b>${esc(mode)}</b><br>${external ? '설정에서 입력한 내 API 키로 연결돼 있어요. 키는 이 브라우저에만 저장돼요.' : 'API 키 없이 <b>로컬 데이터 분석 + 내장 지식 + 위키백과 실시간 검색</b>으로 동작해요. 원하면 설정에서 본인 AI API 키를 연결할 수 있어요(브라우저에만 저장).'}</div>
        </div>
        <div class="ai-side-card">
          <h4>${icon('command', 12)} 예시 명령</h4>
          <div class="col gap-4">${['내일 오후 3시 수학 공부 일정 추가해줘', '할 일 추가: 방탈출 드라이아이스 주문', '오늘 지출 5500원 떡볶이', '메모 추가: 사야 할 것들', '이번 주 분석', '지구 공전 속도가 뭐야?', '2x+5=17', '5 km를 m로'].map(s => `<button class="chip clickable" style="justify-content:flex-start;white-space:normal;text-align:left" data-ai-example="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        </div>
      </aside>
    </div>`;
  const mount = document.getElementById('aiChatMount');
  let chat = null;
  if (mount) chat = mountAIChat(mount, { onNavigate: (h, i) => ctx.navigate(h, i) });
  root.querySelector('[data-go="settings"]').onclick = () => ctx.navigate('#/settings');
  root.querySelector('[data-ai-clear]').onclick = async () => {
    if (!store.data.chat.length) return toast('대화가 이미 비어 있어요', 'info');
    const ok = await confirmDialog('대화를 모두 비울까요?', 'AI 비서와 나눈 대화 기록이 삭제돼요.', { okText: '비우기', danger: true });
    if (ok) { store.data.chat = []; store.commit('no-render:chat'); window.dispatchEvent(new Event('lifeos:chat')); toast('대화를 비웠어요', 'success'); }
  };
  root.querySelectorAll('[data-ai-example]').forEach(b => b.onclick = () => {
    const ta = mount?.querySelector('[data-chat-input]'); if (ta) { ta.value = b.dataset.aiExample; }
    mount?.querySelector('[data-chat-send]')?.click();
  });
}
