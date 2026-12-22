// LIFE OS · All-in-One Calculator (standard, scientific, unit converter, saved history) — also available as quick modal
import { store } from '../store.js';
import { esc, icon, toast, openModal } from '../util.js';
import { evaluateMath, formatNumber, convertUnits } from '../expr.js';

export const meta = { id: 'calculator', title: '계산기', icon: 'calculator', group: '인사이트' };

const CONV = [
  { id: 'LEN', label: '길이', units: [['mm', '밀리미터'], ['cm', '센티미터'], ['m', '미터'], ['km', '킬로미터'], ['in', '인치'], ['ft', '피트'], ['mi', '마일']] },
  { id: 'WT', label: '무게', units: [['mg', '밀리그램'], ['g', '그램'], ['kg', '킬로그램'], ['t', '톤'], ['lb', '파운드'], ['oz', '온스']] },
  { id: 'TEMP', label: '온도', units: [['C', '섭씨 °C'], ['F', '화씨 °F'], ['K', '켈빈 K']] },
  { id: 'TIME', label: '시간', units: [['s', '초'], ['min', '분'], ['h', '시간'], ['day', '일'], ['week', '주']] },
  { id: 'DATA', label: '데이터', units: [['b', '바이트'], ['kb', 'KB'], ['mb', 'MB'], ['gb', 'GB'], ['tb', 'TB']] },
  { id: 'SPEED', label: '속도', units: [['m/s', 'm/s'], ['km/h', 'km/h'], ['mph', 'mph']] },
  { id: 'AREA', label: '넓이', units: [['m2', '제곱미터'], ['km2', '제곱킬로미터'], ['평', '평'], ['ha', '헥타르']] },
  { id: 'VOL', label: '부피', units: [['ml', 'mL'], ['l', 'L'], ['gal', '갤런']] }
];

const STD_KEYS = [
  ['C', 'clear', 'danger'], ['⌫', 'bs', ''], ['%', 'insert', 'op'], ['÷', 'insert', 'op'],
  ['7', 'insert', ''], ['8', 'insert', ''], ['9', 'insert', ''], ['×', 'insert', 'op'],
  ['4', 'insert', ''], ['5', 'insert', ''], ['6', 'insert', ''], ['−', 'insert', 'op'],
  ['1', 'insert', ''], ['2', 'insert', ''], ['3', 'insert', ''], ['+', 'insert', 'op'],
  ['±', 'neg', 'op'], ['0', 'insert', ''], ['.', 'insert', ''], ['=', 'eq', 'eq']
];
const SCI_KEYS = [
  ['sin', 'sin(', 'fn'], ['cos', 'cos(', 'fn'], ['tan', 'tan(', 'fn'], ['(', '(', 'op'], [')', ')', 'op'],
  ['log', 'log(', 'fn'], ['ln', 'ln(', 'fn'], ['√', 'sqrt(', 'fn'], ['x²', '^2', 'fn'], ['xʸ', '^', 'fn'],
  ['π', 'pi', 'fn'], ['e', 'e', 'fn'], ['%', '%', 'op'], ['n!', '!', 'fn'], ['⌫', 'bs', ''],
  ['7', 'insert', ''], ['8', 'insert', ''], ['9', 'insert', ''], ['÷', 'insert', 'op'], ['C', 'clear', 'danger'],
  ['4', 'insert', ''], ['5', 'insert', ''], ['6', 'insert', ''], ['×', 'insert', 'op'], ['ANS', 'ans', 'fn'],
  ['1', 'insert', ''], ['2', 'insert', ''], ['3', 'insert', ''], ['−', 'insert', 'op'], ['±', 'neg', 'op'],
  ['0', 'insert', ''], ['.', 'insert', ''], ['=', 'eq', 'eq'], ['+', 'insert', 'op'], ['10ˣ', '10^(', 'fn']
];
const DISPLAY_MAP = { '÷': '/', '×': '*', '−': '-' };

export function render(root, ctx) {
  root.innerHTML = `
    <div class="page-head">
      <div><h1>${icon('calculator', 24)} 계산기</h1><div class="page-sub">일반 · 공학용(삼각함수는 도 단위) · 단위 변환 · 히스토리 저장</div></div>
    </div>
    <div style="max-width:560px"><div id="calcModuleMount"></div></div>`;
  mountCalculator(root.querySelector('#calcModuleMount'), { modal: false });
}

export function openCalculatorModal(tab = 'calc') {
  openModal({
    title: '계산기', size: 'md',
    body: `<div id="calcModalMount"></div>`,
    onMount(el) { mountCalculator(el.querySelector('#calcModalMount'), { modal: true, initialTab: tab }); }
  });
}

function mountCalculator(container, opts = {}) {
  const state = {
    tab: opts.initialTab === 'conv' ? 'conv' : 'calc', // calc | conv
    mode: 'std', // std | sci
    expr: '', result: '', error: '', evaluated: false,
    convCat: 'LEN', convFrom: 'm', convTo: 'km', convValue: '1'
  };
  function hist() { if (!store.settings.calc) store.settings.calc = { history: [] }; if (!store.settings.calc.history) store.settings.calc.history = []; return store.settings.calc.history; }

  function draw() {
    const convDef = CONV.find(c => c.id === state.convCat) || CONV[0];
    container.innerHTML = `
      <div class="card calc-box ${opts.modal ? 'flat' : ''}" style="${opts.modal ? 'border:0;box-shadow:none;padding:0' : ''}">
        <div class="calc-mode-row">
          <div class="segmented"><button data-calc-tab="calc" class="${state.tab === 'calc' ? 'active' : ''}">계산</button><button data-calc-tab="conv" class="${state.tab === 'conv' ? 'active' : ''}">단위 변환</button></div>
          ${state.tab === 'calc' ? `<div class="segmented"><button data-calc-mode="std" class="${state.mode === 'std' ? 'active' : ''}">일반</button><button data-calc-mode="sci" class="${state.mode === 'sci' ? 'active' : ''}">공학용</button></div>` : ''}
        </div>
        ${state.tab === 'calc' ? `
          <div class="calc-screen">
            <div class="calc-expr" data-calc-expr>${esc((state.expr || '0').replace(/\*/g, '×').replace(/\//g, '÷').replace(/sqrt\(/g, '√(')).replace(/</g, '&lt;')}</div>
            <div class="calc-result" data-calc-result style="${state.error ? 'color:var(--red);font-size:16px' : ''}">${esc(state.error || state.result || '')}</div>
          </div>
          <div class="calc-keys ${state.mode === 'sci' ? 'sci' : ''}" data-calc-keys>
            ${(state.mode === 'sci' ? SCI_KEYS : STD_KEYS).map(([label, action, cls]) => {
              let act = action, val = label;
              if (['insert', 'clear', 'bs', 'neg', 'eq', 'ans'].includes(action)) { act = action; val = DISPLAY_MAP[label] || label; }
              else { act = 'insert'; val = action; }
              return `<button class="ck ${cls}" data-ck="${act}" data-val="${esc(val)}" data-key="${esc(label)}">${esc(label)}</button>`;
            }).join('')}
          </div>
          <div class="small muted mt-8">${state.mode === 'sci' ? '삼각함수(sin·cos·tan)는 <b>도(°)</b> 단위예요. 예: sin(30) = 0.5' : '공학용 모드에서 sin·cos·log·√·xʸ·π·괄호를 쓸 수 있어요'}</div>
        ` : `
          <div class="conv-grid">
            <div class="field"><label>종류</label><select class="select" data-conv-cat>${CONV.map(c => `<option value="${c.id}" ${c.id === state.convCat ? 'selected' : ''}>${c.label}</option>`).join('')}</select></div>
            <div class="field"><label>값</label><input class="input" type="number" data-conv-value value="${esc(state.convValue)}" step="any"></div>
            <div class="field"><label>변환</label><div class="row"><select class="select" data-conv-from>${convDef.units.map(([u, l]) => `<option value="${u}" ${u === state.convFrom ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="icon-btn bordered" data-conv-swap title="바꾸기">${icon('swap', 15)}</button><select class="select" data-conv-to>${convDef.units.map(([u, l]) => `<option value="${u}" ${u === state.convTo ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
          </div>
          ${convResultHTML(convDef)}
        `}
      </div>
      ${state.tab === 'calc' ? `<div class="card ${opts.modal ? 'flat' : ''}" style="margin-top:14px;${opts.modal ? 'border:0;box-shadow:none;padding:0' : ''}">
        <div class="card-head"><div class="card-title">${icon('history', 15)} 계산 히스토리 (${hist().length})</div><button class="btn btn-ghost btn-sm" data-calc-clear-hist>전체 지우기</button></div>
        ${hist().length ? `<div style="max-height:${opts.modal ? '120px' : '260px'};overflow-y:auto">${hist().slice(0, 30).map((h, i) => `<div class="hist-item" data-hist-idx="${i}"><span class="hi-expr ellipsis">${esc(h.expr)} =</span><b>${esc(h.result)}</b></div>`).join('')}</div>` : `<div class="small muted">아직 계산 기록이 없어요 — "="를 누르면 여기에 저장돼요.</div>`}
      </div>` : ''}`;
  }
  function convResultHTML(convDef) {
    const v = parseFloat(state.convValue);
    if (state.convValue === '' || isNaN(v)) return `<div class="conv-result"><b>—</b><span>값을 입력하세요</span></div>`;
    const r = convertUnits(v, state.convFrom, state.convTo);
    const fmtU = u => (convDef.units.find(x => x[0] === u) || [u, u])[1];
    if (!r.ok) return `<div class="conv-result"><b style="color:var(--red);font-size:16px">${esc(r.error)}</b></div>`;
    return `<div class="conv-result"><b data-conv-result>${formatNumber(r.value)} ${esc(state.convTo === 'C' ? '°C' : state.convTo === 'F' ? '°F' : state.convTo)}</b><span>${formatNumber(v)} ${esc(fmtU(state.convFrom))} = ${formatNumber(r.value)} ${esc(fmtU(state.convTo))}</span></div>`;
  }

  function press(act, val) {
    if (state.tab !== 'calc') return;
    const display = s => s; // expr stored using ascii operators
    if (act === 'clear') { state.expr = ''; state.result = ''; state.error = ''; state.evaluated = false; draw(); return; }
    if (act === 'bs') { if (state.evaluated) { state.expr = ''; state.result = ''; state.evaluated = false; } else state.expr = state.expr.slice(0, -1); state.error = ''; draw(); return; }
    if (act === 'eq') {
      if (!state.expr.trim()) return;
      const ev = evaluateMath(state.expr);
      if (!ev.ok) { state.error = ev.error || '계산 오류'; state.result = ''; draw(); return; }
      const resStr = formatNumber(ev.value).replace(/,/g, '');
      state.result = formatNumber(ev.value); state.error = ''; state.evaluated = true;
      const h = hist(); h.unshift({ expr: state.expr, result: formatNumber(ev.value), at: new Date().toISOString() }); if (h.length > 60) h.length = 60;
      store.commit('no-render:calc'); draw(); return;
    }
    if (act === 'ans') { const h = hist(); if (!h.length) { state.error = '이전 계산 결과가 없어요'; draw(); return; } state.error = ''; if (state.evaluated) { state.expr = ''; state.evaluated = false; } state.expr += h[0].result.replace(/,/g, ''); draw(); return; }
    if (act === 'neg') {
      if (!state.expr) { state.expr = '-'; draw(); return; }
      const m = state.expr.match(/(-?\d*\.?\d+)$/);
      if (m) { const num = m[1]; state.expr = state.expr.slice(0, m.index) + (num.startsWith('-') ? num.slice(1) : '-' + num); }
      else state.expr += '-';
      draw(); return;
    }
    // insert
    state.error = '';
    if (state.evaluated) { if (/^[0-9.(]/.test(val) || /^(sin|cos|tan|log|ln|sqrt|pi|e|10\()/.test(val)) state.expr = ''; state.evaluated = false; }
    state.expr += val;
    draw();
  }

  container.onclick = e => {
    const tab = e.target.closest('[data-calc-tab]'); if (tab) { state.tab = tab.dataset.calcTab; draw(); return; }
    const md = e.target.closest('[data-calc-mode]'); if (md) { state.mode = md.dataset.calcMode; draw(); return; }
    const k = e.target.closest('[data-ck]'); if (k) { press(k.dataset.ck, k.dataset.val); return; }
    if (e.target.closest('[data-calc-clear-hist]')) { store.settings.calc.history = []; store.commit('no-render:calc'); draw(); toast('계산 히스토리를 지웠어요', 'success'); return; }
    const hi = e.target.closest('[data-hist-idx]'); if (hi) { const h = hist()[+hi.dataset.histIdx]; if (h) { state.tab = 'calc'; state.expr = h.expr; state.evaluated = false; state.error = ''; draw(); } return; }
    const sw = e.target.closest('[data-conv-swap]'); if (sw) { [state.convFrom, state.convTo] = [state.convTo, state.convFrom]; draw(); return; }
  };
  container.onchange = e => {
    const t = e.target;
    if (t.matches('[data-conv-cat]')) { state.convCat = t.value; const c = CONV.find(x => x.id === state.convCat); state.convFrom = c.units[0][0]; state.convTo = c.units[1][0]; draw(); }
    if (t.matches('[data-conv-from]')) { state.convFrom = t.value; draw(); }
    if (t.matches('[data-conv-to]')) { state.convTo = t.value; draw(); }
  };
  container.oninput = e => {
    const t = e.target;
    if (t.matches('[data-conv-value]')) {
      state.convValue = t.value;
      const convDef = CONV.find(c => c.id === state.convCat);
      const box = container.querySelector('.conv-result'); const parent = box?.parentElement;
      if (parent) { const tmp = document.createElement('div'); tmp.innerHTML = convResultHTML(convDef); parent.replaceChild(tmp.firstElementChild, box); }
    }
  };
  draw();
}
