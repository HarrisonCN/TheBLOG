// @vitest-environment happy-dom
/**
 * L107 / v1.107.0 志愿与公益（按需加载脚本）：详情页「收藏」加入 / 取消、读出排第几、清空；列表页标出清单里的志愿与公益。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_KEY, bind } from '../src/volunteer-client';

const detail = (slug = 'b1') => `<div class="ck vl" data-volunteeritem="${slug}"><section data-vl-want hidden><p data-vl-line></p><button type="button" data-vl-toggle aria-pressed="false">收藏</button><button type="button" data-vl-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('volunteer-client 详情', () => {
  it('绑定前「收藏」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-vl-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-vl-want]').hidden).toBe(false);
    expect($('[data-vl-line]').textContent).toBe('还没收藏：喜欢就点「收藏」。');
    $('[data-vl-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消收藏」、读出排位；再点取消', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-vl-line]').textContent).toBe('你的清单有 1 条，这一条还没收藏。');
    $('[data-vl-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-vl-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-vl-toggle]').textContent).toBe('取消收藏');
    expect($('[data-vl-line]').textContent).toBe('你的清单有 2 条，这一条排在第 2 位。');
    $('[data-vl-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other']);
    expect($('[data-vl-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空收藏清单', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-vl-clear]').click();
    expect(localStorage.getItem(SAVE_KEY)).toBe('[]');
    expect($('[data-vl-line]').textContent).toContain('还没收藏');
  });
});

describe('volunteer-client 列表', () => {
  it('清单里的志愿与公益显示标签；其余保持隐藏', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-volunteer><span data-vl-chip="one" hidden></span><span data-vl-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-vl-chip="one"]').hidden).toBe(false);
    expect($('[data-vl-chip="one"]').textContent).toBe('已收藏');
    expect($('[data-vl-chip="two"]').hidden).toBe(true);
  });
});
