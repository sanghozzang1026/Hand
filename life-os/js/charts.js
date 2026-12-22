// LIFE OS · dependency-free SVG charts (all colors use theme CSS variables)
import { esc } from './util.js';

export const PALETTE = ['#10B981', '#2563EB', '#F97316', '#8B5CF6', '#EC4899', '#14B8A6', '#F59E0B', '#6366F1', '#EF4444', '#64748B'];

export function barChart({ labels = [], values = [], height = 150, color = '#10B981', highlight = -1, valueFmt = v => v, max = null, unit = '' }) {
  const w = 320, h = height, padB = 24, padT = 14, padX = 6;
  const n = Math.max(values.length, 1);
  const maxV = max != null ? max : Math.max(1, ...values);
  const slot = (w - padX * 2) / n, bw = Math.min(26, slot * 0.58);
  let bars = '', grid = '';
  for (let g = 1; g <= 2; g++) {
    const y = padT + (h - padT - padB) * (1 - g / 2);
    grid += `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="var(--border)" stroke-dasharray="2 4" stroke-width="1"/>`;
  }
  values.forEach((v, i) => {
    const bh = Math.max(v > 0 ? 4 : 0, (h - padT - padB) * (v / maxV));
    const x = padX + slot * i + (slot - bw) / 2, y = h - padB - bh;
    bars += `<g class="chart-bar"><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(5, bw / 2).toFixed(1)}" fill="${highlight === i ? 'var(--orange)' : color}"><title>${esc(labels[i] ?? '')}: ${esc(valueFmt(v))}${esc(unit)}</title></rect></g>`;
    bars += `<text x="${(x + bw / 2).toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="9.5" fill="var(--text-3)">${esc(labels[i] ?? '')}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${grid}${bars}</svg>`;
}

export function groupedBarChart({ labels = [], series = [], height = 170 }) {
  const w = 340, h = height, padB = 24, padT = 12, padX = 8;
  const n = Math.max(labels.length, 1);
  const maxV = Math.max(1, ...series.flatMap(s => s.values));
  const slot = (w - padX * 2) / n, bw = Math.min(11, slot / (series.length + 1));
  let out = '';
  for (let g = 1; g <= 2; g++) { const y = padT + (h - padT - padB) * (1 - g / 2); out += `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="var(--border)" stroke-dasharray="2 4"/>`; }
  labels.forEach((lab, i) => {
    const cx = padX + slot * i + slot / 2;
    series.forEach((s, si) => {
      const v = s.values[i] || 0;
      const bh = Math.max(v > 0 ? 3 : 0, (h - padT - padB) * (v / maxV));
      const x = cx - (series.length * bw) / 2 + si * bw, y = h - padB - bh;
      out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 1.5).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${s.color}"><title>${esc(lab)} · ${esc(s.name)}: ${Math.round(v).toLocaleString('ko-KR')}</title></rect>`;
    });
    out += `<text x="${cx.toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="9.5" fill="var(--text-3)">${esc(lab)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${out}</svg>`;
}

export function lineChart({ labels = [], series = [], height = 160, area = true, yFmt = v => Math.round(v) }) {
  const w = 340, h = height, padB = 22, padT = 14, padL = 26, padR = 10;
  const n = Math.max(labels.length, 1);
  const maxV = Math.max(1, ...series.flatMap(s => s.values));
  const stepX = n > 1 ? (w - padL - padR) / (n - 1) : 0;
  const px = i => padL + stepX * i, py = v => padT + (h - padT - padB) * (1 - v / maxV);
  let out = '';
  for (let g = 0; g <= 2; g++) {
    const y = padT + (h - padT - padB) * (1 - g / 2);
    out += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="2 4" stroke-width="1"/>`;
    out += `<text x="${padL - 5}" y="${y + 3}" text-anchor="end" font-size="8.5" fill="var(--text-3)">${esc(yFmt(maxV * g / 2))}</text>`;
  }
  series.forEach((s, si) => {
    const pts = s.values.map((v, i) => [px(i), py(v)]);
    if (!pts.length) return;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    if (area && si === 0) {
      out += `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)},${h - padB} L${pts[0][0].toFixed(1)},${h - padB} Z" fill="${s.color}" opacity="0.10"/>`;
    }
    out += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" stroke-linecap="round" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => { out += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${s.dot === false ? 0 : 2.6}" fill="var(--card)" stroke="${s.color}" stroke-width="1.8"><title>${esc(labels[i] ?? '')} · ${esc(s.name || '')}: ${esc(yFmt(s.values[i]))}</title></circle>`; });
  });
  labels.forEach((l, i) => {
    if (n > 12 && i % 2 !== 0) return;
    out += `<text x="${px(i).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="8.5" fill="var(--text-3)">${esc(l)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${out}</svg>`;
}

export function sparkline({ values = [], width = 200, height = 56, color = '#10B981', smooth = true }) {
  const n = values.length;
  if (!n) return `<svg class="spark" viewBox="0 0 ${width} ${height}"></svg>`;
  const maxV = Math.max(1, ...values), minV = Math.min(0, ...values);
  const stepX = n > 1 ? (width - 8) / (n - 1) : 0;
  const pts = values.map((v, i) => [4 + stepX * i, height - 6 - (height - 14) * ((v - minV) / (maxV - minV || 1))]);
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < n; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (smooth) { const cx = (x0 + x1) / 2; d += ` C${cx.toFixed(1)},${y0.toFixed(1)} ${cx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }
    else d += ` L${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  const area = `${d} L${pts[n - 1][0].toFixed(1)},${height - 4} L${pts[0][0].toFixed(1)},${height - 4} Z`;
  const gid = 'sg' + Math.random().toString(36).slice(2, 7);
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity="0.28"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/><circle cx="${pts[n - 1][0].toFixed(1)}" cy="${pts[n - 1][1].toFixed(1)}" r="3" fill="${color}"/></svg>`;
}

export function donutChart({ items = [], size = 150, thickness = 20, center = '', centerSub = '' }) {
  const total = items.reduce((s, x) => s + Math.max(0, x.value || 0), 0);
  const r = size / 2 - thickness / 2 - 2, cx = size / 2, cy = size / 2, C = 2 * Math.PI * r;
  if (!total) return `<div class="donut-empty"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${thickness}"/></svg><div class="donut-center"><b>0</b><span>데이터 없음</span></div></div>`;
  let off = 0, segs = '';
  items.forEach((it, i) => {
    const v = Math.max(0, it.value || 0); if (!v) return;
    const len = C * v / total;
    segs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${it.color || PALETTE[i % PALETTE.length]}" stroke-width="${thickness}" stroke-dasharray="${(len - 2).toFixed(2)} ${(C - len + 2).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" stroke-linecap="round" transform="rotate(-90 ${cx} ${cy})"><title>${esc(it.label)}: ${Math.round(v).toLocaleString('ko-KR')} (${Math.round(v / total * 100)}%)</title></circle>`;
    off += len;
  });
  return `<div class="donut" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${segs}</svg><div class="donut-center"><b>${esc(center || Math.round(total).toLocaleString('ko-KR'))}</b><span>${esc(centerSub)}</span></div></div>`;
}

export function progressRing(pct, { size = 56, stroke = 6, color = '#10B981', label = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct || 0));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><b>${label || Math.round(p) + '%'}</b></div>`;
}

export function progressBar(pct, color = '#10B981', h = 7) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return `<div class="pbar" style="height:${h}px"><i style="width:${p}%;background:${color}"></i></div>`;
}

// Dribbble "Peak Hours" style grid: rows = 7 days, cols = 24 hours
export function peakHoursGrid(matrix, { rows = ['월', '화', '수', '목', '금', '토', '일'], color = '#10B981' } = {}) {
  const maxV = Math.max(1, ...matrix.flat());
  let cells = '';
  matrix.forEach((row, r) => row.forEach((v, c) => {
    const a = v === 0 ? 0 : 0.18 + 0.82 * (v / maxV);
    cells += `<rect x="${c * 13}" y="${r * 13}" width="10.5" height="10.5" rx="2.6" fill="${v === 0 ? 'var(--grid-empty)' : color}" opacity="${v === 0 ? 1 : a.toFixed(2)}"><title>${rows[r]}요일 ${c}시: ${v}</title></rect>`;
  }));
  let labels = '';
  [0, 6, 12, 18].forEach(h => { labels += `<text x="${h * 13}" y="${7 * 13 + 10}" font-size="8" fill="var(--text-3)">${h}시</text>`; });
  return `<div class="peak-wrap"><div class="peak-labels">${rows.map(r => `<span>${r}</span>`).join('')}</div><svg viewBox="0 0 ${24 * 13} ${7 * 13 + 14}" preserveAspectRatio="xMidYMid meet" class="peak-svg">${cells}${labels}</svg></div>`;
}

// GitHub-style calendar heatmap for daily counts
export function calendarHeatmap(map, { weeks = 16, endDate, color = '#10B981', onDayClick = false } = {}) {
  const end = endDate ? new Date(endDate + 'T00:00:00') : new Date();
  end.setHours(0, 0, 0, 0);
  const dow = (end.getDay() + 6) % 7;
  const start = new Date(end); start.setDate(end.getDate() - dow - (weeks - 1) * 7);
  const maxV = Math.max(1, ...Object.values(map));
  const cell = 13, gap = 3.2;
  let cells = '';
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
      if (dt > end) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const v = map[key] || 0;
      const a = v === 0 ? 1 : 0.2 + 0.8 * (v / maxV);
      cells += `<rect x="${w * (cell + gap)}" y="${d * (cell + gap)}" width="${cell}" height="${cell}" rx="3" fill="${v === 0 ? 'var(--grid-empty)' : color}" opacity="${a.toFixed(2)}"${onDayClick ? ` data-hm-day="${key}" class="hm-day"` : ''}><title>${key}: ${v}</title></rect>`;
    }
  }
  const months = [];
  for (let w = 0; w < weeks; w++) {
    const dt = new Date(start); dt.setDate(start.getDate() + w * 7);
    if (dt.getDate() <= 7) months.push(`<text x="${w * (cell + gap)}" y="-4" font-size="8.5" fill="var(--text-3)">${dt.getMonth() + 1}월</text>`);
  }
  const dowLabels = ['월', '수', '금'].map((l, i) => `<text x="-16" y="${(i * 2) * (cell + gap) + 10}" font-size="8" fill="var(--text-3)">${l}</text>`).join('');
  return `<svg class="calheat" viewBox="-18 -14 ${weeks * (cell + gap) + 20} ${7 * (cell + gap) + 18}" preserveAspectRatio="xMidYMid meet" role="img">${months.join('')}${dowLabels}${cells}</svg>`;
}
