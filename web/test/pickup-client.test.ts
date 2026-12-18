// @vitest-environment happy-dom
/**
 * L109 / v1.109.0 线下约局（按需加载脚本）：详情页「收藏」加入 / 取消、读出排第几、清空；列表页标出清单里的线下约局。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, bind } from '../src/pickup-client';

const detail = (slug = 'b1') => `<div class="ck pk" data-pickupitem="${slug}"><section data-pk-want hidden><p data-pk-line></p><button type="button" data-pk-toggle aria-pressed="false">收藏</button><button type="button" data-pk-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('pickup-client 详情', () => {
  it('绑定前「收藏」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-pk-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-pk-want]').hidden).toBe(false);
    expect($('[data-pk-line]').textContent).toBe('还没收藏：喜欢就点「收藏」。');
    $('[data-pk-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消收藏」、读出排位；再点取消', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-pk-line]').textContent).toBe('你的清单有 1 条，这一条还没收藏。');
    $('[data-pk-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-pk-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-pk-toggle]').textContent).toBe('取消收藏');
    expect($('[data-pk-line]').textContent).toBe('你的清单有 2 条，这一条排在第 2 位。');
    $('[data-pk-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other']);
    expect($('[data-pk-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空收藏清单', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-pk-clear]').click();
    expect(localStorage.getItem(SAVE_KEY)).toBe('[]');
    expect($('[data-pk-line]').textContent).toContain('还没收藏');
  });
});

describe('pickup-client 列表', () => {
  it('清单里的线下约局显示标签；其余保持隐藏', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-pickup><span data-pk-chip="one" hidden></span><span data-pk-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-pk-chip="one"]').hidden).toBe(false);
    expect($('[data-pk-chip="one"]').textContent).toBe('已收藏');
    expect($('[data-pk-chip="two"]').hidden).toBe(true);
  });
});
