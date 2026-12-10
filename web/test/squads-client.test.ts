// @vitest-environment happy-dom
/**
 * L84 / v1.84.0 游戏组队（按需加载脚本）：详情页本地时间与状态、「我感兴趣」只存 localStorage；列表页状态与「只看招募中」。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bind, KEY, paint } from '../src/squads-client';

const detail = (at: string, slots = 4, joined = 2) =>
  `<div class="ck sq" data-squaditem="s1" data-sq-at="${at}" data-slots="${slots}" data-joined="${joined}"><p data-sq-local hidden></p><p data-sq-state role="status"></p><button type="button" data-sq-like aria-pressed="false" hidden>我感兴趣</button></div>`;
const card = (slug: string, at: string, slots: number, joined: number) =>
  `<li class="ck-card" data-slug="${slug}"><span data-sq-state data-sq-at="${at}" data-slots="${slots}" data-joined="${joined}"></span></li>`;
const list = (...c: string[]) => `<div class="ck sq" data-squads><label data-sq-filter hidden><input type="checkbox" data-sq-open></label><ul class="ck-cards">${c.join('')}</ul></div>`;
const NOW = Date.UTC(2026, 11, 10, 12);
const at = (h: number) => new Date(NOW + h * 3600000).toISOString();

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe('squads-client', () => {
  it('paint：招募中带剩余时间；满员；已结束；坏数据给空', () => {
    const el = document.createElement('span');
    el.dataset.sqAt = at(50);
    el.dataset.slots = '4';
    el.dataset.joined = '2';
    expect(paint(el, NOW)).toBe('open');
    expect(el.textContent).toBe('招募中 · 还差 2 人 · 2 天 2 小时后开始');
    el.dataset.joined = '4';
    expect(paint(el, NOW)).toBe('full');
    expect(el.textContent).toBe('已满员 · 2 天 2 小时后开始');
    el.dataset.sqAt = at(-1);
    expect(paint(el, NOW)).toBe('closed');
    expect(el.textContent).toBe('已结束');
    el.dataset.sqAt = 'x';
    expect(paint(el, NOW)).toBe('');
  });
  it('详情：显示读者本地时间和状态；「我感兴趣」点一下记住，再点取消；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail(at(5));
    bind(document);
    bind(document);
    const local = document.querySelector<HTMLElement>('[data-sq-local]')!;
    expect(local.hidden).toBe(false);
    expect(local.textContent).toMatch(/^你的本地时间：\d+月\d+日 \d{2}:\d{2}（.+）$/);
    expect(document.querySelector('[data-sq-state]')!.textContent).toBe('招募中 · 还差 2 人 · 5 小时后开始');
    const b = document.querySelector<HTMLButtonElement>('[data-sq-like]')!;
    expect(b.hidden).toBe(false);
    b.click();
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(KEY('s1'))).toBe('1');
    b.click();
    expect(localStorage.getItem(KEY('s1'))).toBeNull();
    expect(b.textContent).toBe('我感兴趣');
  });
  it('列表：每个帖子显示状态；「只看招募中」隐藏已满员和已结束的卡片，取消后恢复', () => {
    document.body.innerHTML = list(card('a', at(5), 4, 2), card('b', at(5), 3, 3), card('c', at(-2), 4, 1));
    bind(document);
    const texts = [...document.querySelectorAll('[data-sq-state]')].map((x) => x.textContent);
    expect(texts).toEqual(['招募中 · 还差 2 人 · 5 小时后开始', '已满员 · 5 小时后开始', '已结束']);
    const f = document.querySelector<HTMLElement>('[data-sq-filter]')!;
    expect(f.hidden).toBe(false);
    const cb = document.querySelector<HTMLInputElement>('[data-sq-open]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));
    expect([...document.querySelectorAll<HTMLElement>('.ck-card')].map((c) => c.hidden)).toEqual([false, true, true]);
    cb.checked = false;
    cb.dispatchEvent(new Event('change'));
    expect([...document.querySelectorAll<HTMLElement>('.ck-card')].map((c) => c.hidden)).toEqual([false, false, false]);
  });
});
