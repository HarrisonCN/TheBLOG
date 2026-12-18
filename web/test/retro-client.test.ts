// @vitest-environment happy-dom
/**
 * L98 / v1.98.0 每周复盘（按需加载脚本）：详情页「收藏」加入 / 取消、读出排第几、清空；列表页标出收藏的复盘册。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { FOLLOW_KEY, bind } from '../src/retro-client';

const detail = (slug = 'b1') => `<div class="ck rt" data-retroitem="${slug}"><section data-rt-want hidden><p data-rt-line></p><button type="button" data-rt-toggle aria-pressed="false">收藏</button><button type="button" data-rt-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('retro-client 详情', () => {
  it('绑定前收藏区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-rt-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-rt-want]').hidden).toBe(false);
    expect($('[data-rt-line]').textContent).toBe('还没收藏：想参考就点「收藏」。');
    $('[data-rt-toggle]').click();
    expect(JSON.parse(localStorage.getItem(FOLLOW_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消收藏」、读出排位；再点取消', () => {
    localStorage.setItem(FOLLOW_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-rt-line]').textContent).toBe('你收藏了 1 本，这一本还没收藏。');
    $('[data-rt-toggle]').click();
    expect(JSON.parse(localStorage.getItem(FOLLOW_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-rt-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-rt-toggle]').textContent).toBe('取消收藏');
    expect($('[data-rt-line]').textContent).toBe('你收藏了 2 本，这一本排在你的第 2 位。');
    $('[data-rt-toggle]').click();
    expect(JSON.parse(localStorage.getItem(FOLLOW_KEY)!)).toEqual(['other']);
    expect($('[data-rt-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空复盘收藏', () => {
    localStorage.setItem(FOLLOW_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-rt-clear]').click();
    expect(localStorage.getItem(FOLLOW_KEY)).toBe('[]');
    expect($('[data-rt-line]').textContent).toContain('还没收藏');
  });
});

describe('retro-client 列表', () => {
  it('收藏的复盘册显示标签；其余保持隐藏', () => {
    localStorage.setItem(FOLLOW_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-retro><span data-rt-chip="one" hidden></span><span data-rt-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-rt-chip="one"]').hidden).toBe(false);
    expect($('[data-rt-chip="one"]').textContent).toBe('已收藏');
    expect($('[data-rt-chip="two"]').hidden).toBe(true);
  });
});
