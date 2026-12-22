// LIFE OS · safe math expression parser + equation solver + unit converter (no eval)

const FUNCS = {
  sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180),
  asin: x => Math.asin(x) * 180 / Math.PI, acos: x => Math.acos(x) * 180 / Math.PI, atan: x => Math.atan(x) * 180 / Math.PI,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, log: Math.log10, log10: Math.log10, ln: Math.log, exp: Math.exp,
  round: Math.round, floor: Math.floor, ceil: Math.ceil, sign: Math.sign, deg: x => x, rad: x => x * 180 / Math.PI
};
const CONSTS = { pi: Math.PI, 'π': Math.PI, e: Math.E, tau: Math.PI * 2 };

function tokenize(src) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/\s+/g, '');
  const tokens = []; let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const num = parseFloat(s.slice(i, j)); if (isNaN(num)) throw new Error('숫자를 읽을 수 없어요');
      tokens.push({ t: 'num', v: num }); i = j; continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i; while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
      tokens.push({ t: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue;
    }
    if ('+-*/^%!(),'.includes(ch)) { tokens.push({ t: ch }); i++; continue; }
    throw new Error(`알 수 없는 문자: ${ch}`);
  }
  // implicit multiplication: 2pi, 2(3), )(, )2
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k], prev = out[out.length - 1];
    if (prev && ((prev.t === 'num' && (cur.t === 'id' || cur.t === '(')) || (prev.t === ')' && (cur.t === 'num' || cur.t === 'id' || cur.t === '(')) || (prev.t === 'id' && !(cur.t === '(' && FUNCS[prev.v])) && (cur.t === 'num' || cur.t === 'id'))) {
      // keep function call id( ... ) without inserting * ; handled by checking FUNCS below
      if (prev.t === 'id' && FUNCS[prev.v] && cur.t === '(') { out.push(cur); continue; }
      out.push({ t: '*' });
    }
    out.push(cur);
  }
  return out;
}

export function evaluateMath(src) {
  try {
    const raw = String(src).trim();
    if (!raw) return { ok: false, error: '식이 비어 있어요' };
    const tokens = tokenize(raw);
    let pos = 0;
    const peek = () => tokens[pos];
    const eat = t => { if (tokens[pos] && tokens[pos].t === t) { pos++; return true; } return false; };

    function parseExpr() {
      let v = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) { const op = tokens[pos++].t; const r = parseTerm(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function parseTerm() {
      let v = parseUnary();
      while (peek() && (peek().t === '*' || peek().t === '/' || peek().t === '%')) {
        const op = tokens[pos++].t; const r = parseUnary();
        if (op === '*') v *= r; else if (op === '/') v /= r; else v %= r;
      }
      return v;
    }
    function parseUnary() {
      if (eat('-')) return -parseUnary();
      if (eat('+')) return parseUnary();
      return parsePower();
    }
    function parsePower() {
      const base = parsePostfix();
      if (eat('^')) { const exp = parseUnary(); return Math.pow(base, exp); }
      return base;
    }
    function parsePostfix() {
      let v = parsePrimary();
      while (peek() && (peek().t === '!' || peek().t === '%')) {
        const t = tokens[pos++].t;
        if (t === '!') { if (v < 0 || v > 170 || !Number.isInteger(v)) throw new Error('팩토리얼은 0~170 사이 정수만 지원해요'); let f = 1; for (let k = 2; k <= v; k++) f *= k; v = f; }
        else v = v / 100; // postfix percent
      }
      return v;
    }
    function parsePrimary() {
      const tk = peek();
      if (!tk) throw new Error('식이 끝나지 않았어요');
      if (tk.t === 'num') { pos++; return tk.v; }
      if (tk.t === '(') { pos++; const v = parseExpr(); if (!eat(')')) throw new Error('괄호가 닫히지 않았어요'); return v; }
      if (tk.t === 'id') {
        pos++;
        if (FUNCS[tk.v]) {
          if (!eat('(')) throw new Error(`${tk.v} 뒤에 괄호가 필요해요`);
          const a = parseExpr(); if (!eat(')')) throw new Error('괄호가 닫히지 않았어요');
          return FUNCS[tk.v](a);
        }
        if (tk.v in CONSTS) return CONSTS[tk.v];
        throw new Error(`알 수 없는 기호: ${tk.v}`);
      }
      throw new Error('식을 해석할 수 없어요');
    }
    const value = parseExpr();
    if (pos < tokens.length) throw new Error('식 뒤에 남는 부분이 있어요');
    if (!isFinite(value)) return { ok: false, error: '0으로 나누기 등 계산할 수 없는 식이에요' };
    return { ok: true, value };
  } catch (e) { return { ok: false, error: e.message || '계산 오류' }; }
}

export function formatNumber(v, digits = 6) {
  if (Number.isInteger(v)) return v.toLocaleString('ko-KR');
  const r = Math.round(v * 1e10) / 1e10;
  return Math.abs(r) < 1e-9 ? '0' : Number(r.toPrecision(10)).toLocaleString('ko-KR', { maximumFractionDigits: digits });
}

// Solve simple linear equation in x: e.g. "2x + 3 = 7" → x = 2
export function solveEquation(src) {
  try {
    const parts = src.split('=');
    if (parts.length !== 2) return null;
    const [lhs, rhs] = parts.map(s => s.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/'));
    const v = s => s.replace(/\bx\b/gi, 'x');
    // evaluate as linear: f(x) = lhs - rhs = a*x + b
    const fAt = x => {
      const e1 = evaluateMath(v(lhs).replace(/x/gi, `(${x})`)), e2 = evaluateMath(v(rhs).replace(/x/gi, `(${x})`));
      if (!e1.ok || !e2.ok) return NaN; return e1.value - e2.value;
    };
    const b = fAt(0), a = fAt(1) - b;
    if (isNaN(a) || isNaN(b)) return null;
    if (Math.abs(a) < 1e-12) return Math.abs(b) < 1e-9 ? { infinite: true } : { none: true };
    return { x: -b / a };
  } catch (e) { return null; }
}

// ---------- units ----------
const LEN = { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, 해리: 1852, '광년': 9.4607e15, au: 1.496e11 };
const WT = { mg: 1e-6, g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.0283495, 돈: 0.00375, 근: 0.6 };
const TIME = { s: 1, 초: 1, min: 60, 분: 60, h: 3600, 시간: 3600, day: 86400, 일: 86400, week: 604800, 주: 604800, month: 2629800, 개월: 2629800, year: 31557600, 년: 31557600 };
const DATA = { b: 1, byte: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 };
const SPEED = { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, 'km/s': 1000, kn: 0.514444 };
const AREA = { 'm2': 1, 'km2': 1e6, 'cm2': 1e-4, '평': 3.3058, ha: 10000, 'acre': 4046.86 };
const VOL = { ml: 0.001, l: 1, 'm3': 1000, '컵': 0.24, gal: 3.78541 };
const ALIASES = [
  [/^(mm|밀리미터|밀리)$/i, 'mm', LEN], [/^(cm|센티미터|센치)$/i, 'cm', LEN], [/^(km|킬로미터|킬로)$/i, 'km', LEN], [/^(m|미터)$/i, 'm', LEN],
  [/^(in|inch|인치)$/i, 'in', LEN], [/^(ft|feet|피트)$/i, 'ft', LEN], [/^(mi|mile|마일)$/i, 'mi', LEN], [/^(광년)$/i, '광년', LEN],
  [/^(mg|밀리그램)$/i, 'mg', WT], [/^(g|그램)$/i, 'g', WT], [/^(kg|킬로그램|키로|킬로)$/i, 'kg', WT], [/^(t|ton|톤)$/i, 't', WT], [/^(lb|파운드)$/i, 'lb', WT], [/^(oz|온스)$/i, 'oz', WT],
  [/^(s|sec|초)$/i, 's', TIME], [/^(min|분)$/i, 'min', TIME], [/^(h|hr|hour|시간)$/i, 'h', TIME], [/^(day|일)$/i, 'day', TIME], [/^(week|주)$/i, 'week', TIME], [/^(month|개월|달)$/i, 'month', TIME], [/^(year|년)$/i, 'year', TIME],
  [/^(b|byte|바이트)$/i, 'b', DATA], [/^(kb|킬로바이트)$/i, 'kb', DATA], [/^(mb|메가바이트)$/i, 'mb', DATA], [/^(gb|기가바이트)$/i, 'gb', DATA], [/^(tb|테라바이트)$/i, 'tb', DATA],
  [/^(m\/s|초속\s?미터)$/i, 'm/s', SPEED], [/^(km\/h|시속\s?킬로미터|kph)$/i, 'km/h', SPEED], [/^(mph)$/i, 'mph', SPEED], [/^(km\/s)$/i, 'km/s', SPEED],
  [/^(m2|㎡|제곱미터)$/i, 'm2', AREA], [/^(km2|㎢|제곱킬로미터)$/i, 'km2', AREA], [/^(평)$/i, '평', AREA], [/^(ha|헥타르)$/i, 'ha', AREA],
  [/^(ml|밀리리터)$/i, 'ml', VOL], [/^(l|리터)$/i, 'l', VOL], [/^(gal|갤런)$/i, 'gal', VOL]
];
const TABLE_NAMES = new Map();
function tableName(t) { if (!TABLE_NAMES.size) { TABLE_NAMES.set(LEN, 'LEN'); TABLE_NAMES.set(WT, 'WT'); TABLE_NAMES.set(TIME, 'TIME'); TABLE_NAMES.set(DATA, 'DATA'); TABLE_NAMES.set(SPEED, 'SPEED'); TABLE_NAMES.set(AREA, 'AREA'); TABLE_NAMES.set(VOL, 'VOL'); } return TABLE_NAMES.get(t) || 'LEN'; }
export function lookupUnit(u) {
  const s = String(u).trim();
  if (/^(°?c|섭씨|℃)$/i.test(s)) return { unit: 'C', table: 'TEMP' };
  if (/^(°?f|화씨|℉)$/i.test(s)) return { unit: 'F', table: 'TEMP' };
  if (/^(k|켈빈)$/i.test(s)) return { unit: 'K', table: 'TEMP' };
  for (const [re, unit, table] of ALIASES) if (re.test(s)) return { unit, table: tableName(table) };
  return null;
}
export function convertUnits(value, from, to) {
  const a = lookupUnit(from), b = lookupUnit(to);
  if (!a || !b) return { ok: false, error: `단위를 찾을 수 없어요 (${!a ? from : to})` };
  if (a.table !== b.table) return { ok: false, error: '서로 다른 종류의 단위는 변환할 수 없어요' };
  if (a.table === 'TEMP') {
    let c = a.unit === 'C' ? value : a.unit === 'F' ? (value - 32) * 5 / 9 : value - 273.15;
    const out = b.unit === 'C' ? c : b.unit === 'F' ? c * 9 / 5 + 32 : c + 273.15;
    return { ok: true, value: out };
  }
  const table = { LEN, WT: WT, TIME, DATA, SPEED, AREA, VOL }[a.table];
  return { ok: true, value: value * table[a.unit] / table[b.unit] };
}

// detect conversion expression in natural text: "5 km를 m로", "10킬로그램 -> 파운드", "화씨 100도는 섭씨로"
export function parseUnitQuery(text) {
  const t = String(text).trim();
  const numM = t.match(/(-?\d+(?:\.\d+)?)/);
  if (!numM) return null;
  const value = parseFloat(numM[1]);
  const rest = t.replace(numM[0], ' ');
  const tokens = rest.split(/\s+|->|→|=>|,|에서|변환|바꿔줘?|바꿔|몇|얼마|\?|？/).map(s => s.trim()).filter(Boolean);
  const found = [];
  for (const tok of tokens) {
    const clean = tok.replace(/(로|으로|를|을|은|는|이|가|에서|에)$/g, '').trim();
    const lu = lookupUnit(clean) || lookupUnit(tok);
    if (!lu) continue;
    if (found.some(f => f.unit === lu.unit && f.table === lu.table)) continue;
    found.push({ ...lu, raw: clean });
    if (found.length === 2) break;
  }
  if (found.length < 2) return null;
  const r = convertUnits(value, found[0].unit, found[1].unit);
  if (!r.ok) return null;
  return { value, from: found[0].raw, to: found[1].raw, out: r.value };
}
export const UNIT_TABLES = { LEN, WT, TIME, DATA, SPEED, AREA, VOL };
