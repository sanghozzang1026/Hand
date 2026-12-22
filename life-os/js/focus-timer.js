// LIFE OS · shared focus timer singleton (used by sidebar mini Pomodoro + Focus module)
import { store } from './store.js';
import { uid, toast, pad } from './util.js';

const KEY = 'lifeos.focusTimer.v1';
export const MODES = {
  pomodoro: { label: '포모도로', min: 25, kind: 'focus' },
  deep: { label: '딥 포커스', min: 50, kind: 'focus' },
  short: { label: '짧은 휴식', min: 5, kind: 'break' },
  break: { label: '긴 휴식', min: 10, kind: 'break' },
  custom: { label: '사용자 지정', min: 25, kind: 'focus' }
};

export function fmtSec(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function playChime() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC();
    [[523.25, 0], [659.25, 0.18], [783.99, 0.36]].forEach(([f, t]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.9);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 1);
    });
    setTimeout(() => { try { ctx.close(); } catch (e) { /* ignore */ } }, 1800);
  } catch (e) { /* audio not allowed */ }
}

class FocusTimer {
  constructor() {
    this.listeners = new Set(); this.interval = null;
    this.state = { mode: 'pomodoro', customMin: 25, remaining: 25 * 60, total: 25 * 60, running: false, endsAt: null, taskId: null, goal: '', completedCount: 0 };
    this.load();
    if (this.state.running) { this.resume(); }
  }
  load() {
    try { const raw = localStorage.getItem(KEY); if (raw) Object.assign(this.state, JSON.parse(raw)); } catch (e) { /* ignore */ }
    if (this.state.running && this.state.endsAt) {
      const left = Math.round((this.state.endsAt - Date.now()) / 1000);
      if (left <= 0) { this.state.remaining = 0; this._finish(false); } else this.state.remaining = left;
    }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* ignore */ } }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.save(); this.listeners.forEach(fn => { try { fn(this.state); } catch (e) { console.error(e); } }); }
  get modeInfo() { return MODES[this.state.mode] || MODES.pomodoro; }
  setMode(mode) {
    if (!MODES[mode]) return;
    this.stopInterval();
    const min = mode === 'custom' ? (this.state.customMin || 25) : MODES[mode].min;
    this.state.mode = mode; this.state.total = min * 60; this.state.remaining = min * 60; this.state.running = false; this.state.endsAt = null;
    this.emit();
  }
  setCustom(min) { const m = Math.max(1, Math.min(180, Math.round(min))); this.state.customMin = m; if (this.state.mode === 'custom' && !this.state.running) { this.state.total = m * 60; this.state.remaining = m * 60; } this.emit(); }
  start() {
    if (this.state.running) return;
    if (this.state.remaining <= 0) this.state.remaining = this.state.total;
    this.state.running = true; this.state.endsAt = Date.now() + this.state.remaining * 1000;
    this.resume(); this.emit();
  }
  resume() {
    this.stopInterval();
    this.interval = setInterval(() => this.tick(), 500);
    this.tick();
  }
  tick() {
    if (!this.state.running) return;
    const left = Math.max(0, Math.round((this.state.endsAt - Date.now()) / 1000));
    if (left !== this.state.remaining) { this.state.remaining = left; this.emit(); }
    if (left <= 0) this._finish(true);
  }
  pause() {
    if (!this.state.running) return;
    this.stopInterval();
    this.state.remaining = Math.max(0, Math.round((this.state.endsAt - Date.now()) / 1000));
    this.state.running = false; this.state.endsAt = null; this.emit();
  }
  reset() { this.stopInterval(); this.state.running = false; this.state.endsAt = null; this.state.remaining = this.state.total; this.emit(); }
  stopInterval() { if (this.interval) { clearInterval(this.interval); this.interval = null; } }
  _finish(natural) {
    this.stopInterval();
    const wasFocus = this.modeInfo.kind === 'focus';
    const durMin = Math.round(this.state.total / 60);
    this.state.running = false; this.state.endsAt = null; this.state.remaining = 0;
    if (natural && wasFocus && durMin >= 1) {
      const now = new Date().toISOString();
      store.data.focusSessions.unshift({ id: uid('fs_'), mode: this.state.mode, durationMin: durMin, goal: this.state.goal || '', taskId: this.state.taskId || null, startedAt: new Date(Date.now() - this.state.total * 1000).toISOString(), completedAt: now, createdAt: now });
      store.data.notifications.unshift({ id: uid('nt_'), title: '집중 세션 완료! 🎉', body: `${durMin}분 집중을 마쳤어요${this.state.goal ? ' · ' + this.state.goal : ''}`, at: now, read: false, module: 'focus' });
      store.mutate(() => {}, 'focus', `${durMin}분 집중 세션 완료`, 'focus');
      this.state.completedCount = (this.state.completedCount || 0) + 1;
    }
    if (natural) {
      if (store.settings.notify.sound) playChime();
      toast(wasFocus ? `집중 완료! ${durMin}분 세션을 기록했어요 🎉` : '휴식이 끝났어요!', 'success', 3500);
      if (store.settings.notify.browser && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('LIFE OS · 집중 타이머', { body: wasFocus ? `${durMin}분 집중 완료!` : '휴식 완료!' }); } catch (e) { /* ignore */ } }
    }
    this.emit();
  }
}
export const focusTimer = new FocusTimer();
