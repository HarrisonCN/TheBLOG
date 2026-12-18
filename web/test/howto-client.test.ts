// @vitest-environment happy-dom
/**
 * L99 / v1.99.0 经验帖（按需加载脚本）：详情页「有用」加入 / 取消、读出排第几、清空；列表页标出清单里的经验帖。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, bind } from '../src/howto-client';

const detail = (slug = 'b1') => `<div class="ck ht" data-howtoitem="${slug}"><section data-ht-want hidden><p data-ht-line></p><button type="button" data-ht-toggle aria-pressed="false">有用</button><button type="button" data-ht-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('howto-client 详情', () => {
  it('绑定前「有用」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-ht-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-ht-want]').hidden).toBe(false);
    expect($('[data-ht-line]').textContent).toBe('还没加入：觉得有用就点「有用」。');
    $('[data-ht-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消有用」、读出排位；再点取消', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-ht-line]').textContent).toBe('你的清单有 1 篇，这一篇还没加入。');
    $('[data-ht-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-ht-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-ht-toggle]').textContent).toBe('取消有用');
    expect($('[data-ht-line]').textContent).toBe('你的清单有 2 篇，这一篇排在第 2 位。');
    $('[data-ht-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other']);
    expect($('[data-ht-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空有用清单', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-ht-clear]').click();
    expect(localStorage.getItem(SAVE_KEY)).toBe('[]');
    expect($('[data-ht-line]').textContent).toContain('还没加入');
  });
});

describe('howto-client 列表', () => {
  it('清单里的经验帖显示标签；其余保持隐藏', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-howto><span data-ht-chip="one" hidden></span><span data-ht-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-ht-chip="one"]').hidden).toBe(false);
    expect($('[data-ht-chip="one"]').textContent).toBe('已加入');
    expect($('[data-ht-chip="two"]').hidden).toBe(true);
  });
});
