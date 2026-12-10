/**
 * L86 / v1.86.0 线上自习室（按需加载）：详情页番茄钟（按开始时刻推算，不依赖每秒累加，切到别的标签页回来也准）、
 * 今日目标勾选（localStorage 键 ck:study:goals:<slug>）、本机专注记录（键 ck:study:log）；列表页显示今日 / 近 7 天 / 连续天数。没有网络请求。
 */
import { addFocus, clock, minutesLabel, parseLog, phases, streak, tickAt, weekTotal, type Log } from '@blog/core/study-core';
import { store } from './ck-store';

export const LOG_KEY = 'ck:study:log';
export const GOALS_KEY = (slug: string): string => `ck:study:goals:${slug}`;
/** 本机日期 YYYY-MM-DD */
export const dayOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const readLog = (): Log => parseLog(store.get(LOG_KEY));
const num = (v: string | undefined, d: number): number => (v && /^\d+$/.test(v) ? Number(v) : d);

function bindGoals(box: HTMLElement, slug: string): void {
  const boxes = [...box.querySelectorAll<HTMLInputElement>('[data-st-goal]')];
  if (!boxes.length) return;
  let done: number[] = [];
  try {
    const v: unknown = JSON.parse(store.get(GOALS_KEY(slug)) ?? '[]');
    if (Array.isArray(v)) done = v.filter((n): n is number => Number.isInteger(n));
  } catch {
    done = [];
  }
  for (const b of boxes) {
    const i = Number(b.dataset.stGoal);
    b.checked = done.includes(i);
    b.disabled = false;
    b.addEventListener('change', () => {
      const now = boxes.filter((x) => x.checked).map((x) => Number(x.dataset.stGoal));
      store.set(GOALS_KEY(slug), now.length ? JSON.stringify(now) : null);
    });
  }
  const note = box.querySelector<HTMLElement>('[data-st-goal-note]');
  if (note) note.hidden = false;
}

function bindTimer(box: HTMLElement, now: () => number): void {
  const t = box.querySelector<HTMLElement>('[data-st-timer]');
  const start = t?.querySelector<HTMLButtonElement>('[data-st-start]');
  const reset = t?.querySelector<HTMLButtonElement>('[data-st-reset]');
  const clockEl = t?.querySelector<HTMLElement>('[data-st-clock]');
  const phaseEl = t?.querySelector<HTMLElement>('[data-st-phase]');
  const today = t?.querySelector<HTMLElement>('[data-st-today]');
  if (!t || !start || !reset || !clockEl || !phaseEl) return;
  const list = phases({ focus: num(t.dataset.focus, 25), rest: num(t.dataset.rest, 5), rounds: num(t.dataset.rounds, 1) });
  const first = list[0]!.len;
  let startedAt: number | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let banked = 0;
  const showToday = (): void => {
    if (today) today.textContent = `你今天在本机专注了 ${minutesLabel(readLog()[dayOf(new Date(now()))] ?? 0)}。`;
  };
  const bank = (minutes: number): void => {
    const add = minutes - banked;
    if (add <= 0) return;
    banked = minutes;
    store.set(LOG_KEY, JSON.stringify(addFocus(readLog(), dayOf(new Date(now())), add)));
  };
  const stop = (): void => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };
  const paint = (): void => {
    if (startedAt === null) return;
    const k = tickAt(list, (now() - startedAt) / 1000);
    bank(k.focused);
    showToday();
    if (k.done) {
      stop();
      startedAt = null;
      start.textContent = '再来一场';
      start.setAttribute('aria-pressed', 'false');
      phaseEl.textContent = '这一场结束了，辛苦！';
      clockEl.textContent = clock(0);
      return;
    }
    phaseEl.textContent = `第 ${k.phase!.round} 轮 · ${k.phase!.kind === 'focus' ? '专注' : '休息'}`;
    clockEl.textContent = clock(k.left);
  };
  start.addEventListener('click', () => {
    if (startedAt === null) {
      startedAt = now();
      banked = 0;
      start.textContent = '放弃这一场';
      start.setAttribute('aria-pressed', 'true');
      timer = setInterval(paint, 1000);
      paint();
    } else {
      stop();
      startedAt = null;
      start.textContent = '开始';
      start.setAttribute('aria-pressed', 'false');
      phaseEl.textContent = '已停下，已专注的分钟已记在本机';
      clockEl.textContent = clock(first);
    }
  });
  reset.addEventListener('click', () => {
    stop();
    startedAt = null;
    start.textContent = '开始';
    start.setAttribute('aria-pressed', 'false');
    phaseEl.textContent = '准备开始';
    clockEl.textContent = clock(first);
  });
  t.hidden = false;
  showToday();
}

function bindBoard(el: HTMLElement, now: () => number): void {
  const log = readLog();
  const day = dayOf(new Date(now()));
  const total = Object.keys(log).length;
  if (!total) return;
  el.hidden = false;
  el.textContent = `你今天专注了 ${minutesLabel(log[day] ?? 0)} · 近 7 天 ${minutesLabel(weekTotal(log, day))} · 连续 ${streak(log, day)} 天（只存在你的浏览器里）`;
}

export function bind(root: ParentNode, now: () => number = Date.now): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-study], [data-studyroom]')) {
    if (box.dataset.bound) continue;
    box.dataset.bound = '1';
    if (box.dataset.studyroom !== undefined) {
      bindGoals(box, box.dataset.studyroom);
      bindTimer(box, now);
    } else {
      const b = box.querySelector<HTMLElement>('[data-st-board]');
      if (b) bindBoard(b, now);
    }
  }
}
