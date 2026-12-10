// @vitest-environment happy-dom
/**
 * L86 / v1.86.0 线上自习室（按需加载脚本）：详情页番茄钟（按开始时刻推算）、今日目标勾选、本机专注记录；列表页本机统计。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOALS_KEY, LOG_KEY, bind, dayOf } from '../src/study-client';

const detail = (focus = 25, rest = 5, rounds = 2) =>
  `<div class="ck st" data-studyroom="r1"><ul><li><input type="checkbox" data-st-goal="0" disabled></li><li><input type="checkbox" data-st-goal="1" disabled></li></ul><p data-st-goal-note hidden></p>` +
  `<section data-st-timer data-focus="${focus}" data-rest="${rest}" data-rounds="${rounds}" hidden><p data-st-phase>准备开始</p><p data-st-clock>${focus}:00</p><button data-st-start aria-pressed="false">开始</button><button data-st-reset>重来</button><p data-st-today></p></section></div>`;
const T0 = new Date(2026, 11, 10, 20, 0, 0).getTime();
let t = T0;
const now = () => t;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  vi.useFakeTimers();
  t = T0;
  localStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => vi.useRealTimers());
const advance = (sec: number) => {
  t += sec * 1000;
  vi.advanceTimersByTime(sec * 1000);
};

describe('study-client 详情', () => {
  it('番茄钟默认隐藏，绑定后显示；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-st-timer]').hidden).toBe(true);
    bind(document, now);
    bind(document, now);
    expect($('[data-st-timer]').hidden).toBe(false);
    expect($('[data-st-today]').textContent).toBe('你今天在本机专注了 0 分钟。');
  });
  it('开始后倒计时、专注与休息切换、整场结束；专注分钟记在本机', () => {
    document.body.innerHTML = detail(15, 5, 2);
    bind(document, now);
    $('[data-st-start]').click();
    expect($('[data-st-phase]').textContent).toBe('第 1 轮 · 专注');
    expect($('[data-st-clock]').textContent).toBe('15:00');
    expect($('[data-st-start]').getAttribute('aria-pressed')).toBe('true');
    advance(120);
    expect($('[data-st-clock]').textContent).toBe('13:00');
    expect(JSON.parse(localStorage.getItem(LOG_KEY)!)[dayOf(new Date(T0))]).toBe(2);
    advance(15 * 60 - 120);
    expect($('[data-st-phase]').textContent).toBe('第 1 轮 · 休息');
    expect(JSON.parse(localStorage.getItem(LOG_KEY)!)[dayOf(new Date(T0))]).toBe(15);
    advance(5 * 60 + 15 * 60);
    expect($('[data-st-phase]').textContent).toBe('这一场结束了，辛苦！');
    expect($('[data-st-start]').textContent).toBe('再来一场');
    expect(JSON.parse(localStorage.getItem(LOG_KEY)!)[dayOf(new Date(T0))]).toBe(30);
    expect($('[data-st-today]').textContent).toBe('你今天在本机专注了 30 分钟。');
  });
  it('中途放弃：已专注的整分钟保留，不会重复记；重来恢复初始', () => {
    document.body.innerHTML = detail(25, 5, 1);
    bind(document, now);
    $('[data-st-start]').click();
    advance(185);
    $('[data-st-start]').click();
    expect($('[data-st-start]').textContent).toBe('开始');
    expect(JSON.parse(localStorage.getItem(LOG_KEY)!)[dayOf(new Date(T0))]).toBe(3);
    advance(600);
    expect(JSON.parse(localStorage.getItem(LOG_KEY)!)[dayOf(new Date(T0))]).toBe(3);
    $('[data-st-reset]').click();
    expect($('[data-st-phase]').textContent).toBe('准备开始');
    expect($('[data-st-clock]').textContent).toBe('25:00');
  });
  it('目标：打开时按记录勾选，勾选与取消写回本机', () => {
    localStorage.setItem(GOALS_KEY('r1'), '[1]');
    document.body.innerHTML = detail();
    bind(document, now);
    const [a, b] = [...document.querySelectorAll<HTMLInputElement>('[data-st-goal]')];
    expect(a!.disabled).toBe(false);
    expect(a!.checked).toBe(false);
    expect(b!.checked).toBe(true);
    expect($('[data-st-goal-note]').hidden).toBe(false);
    a!.checked = true;
    a!.dispatchEvent(new Event('change'));
    expect(JSON.parse(localStorage.getItem(GOALS_KEY('r1'))!)).toEqual([0, 1]);
    a!.checked = false;
    b!.checked = false;
    a!.dispatchEvent(new Event('change'));
    expect(localStorage.getItem(GOALS_KEY('r1'))).toBeNull();
  });
  it('目标记录是坏数据时当作没勾', () => {
    localStorage.setItem(GOALS_KEY('r1'), 'oops');
    document.body.innerHTML = detail();
    bind(document, now);
    expect([...document.querySelectorAll<HTMLInputElement>('[data-st-goal]')].map((x) => x.checked)).toEqual([false, false]);
  });
});

describe('study-client 列表', () => {
  const list = '<div class="ck st" data-study><p data-st-board hidden></p></div>';
  it('没有记录时统计保持隐藏', () => {
    document.body.innerHTML = list;
    bind(document, now);
    expect($('[data-st-board]').hidden).toBe(true);
  });
  it('有记录：今日、近 7 天、连续天数', () => {
    localStorage.setItem(LOG_KEY, JSON.stringify({ '2026-12-10': 50, '2026-12-09': 25, '2026-12-01': 90 }));
    document.body.innerHTML = list;
    bind(document, now);
    expect($('[data-st-board]').hidden).toBe(false);
    expect($('[data-st-board]').textContent).toBe('你今天专注了 50 分钟 · 近 7 天 1 小时 15 分 · 连续 2 天（只存在你的浏览器里）');
  });
});
