// @vitest-environment happy-dom
/**
 * L97 / v1.97.0 探店笔记（按需加载脚本）：详情页「想去清单」加入 / 取消、读出排第几、清空；列表页标出想去的店。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { WISH_KEY, bind } from '../src/shopnotes-client';

const detail = (slug = 'b1') => `<div class="ck sn" data-shopnoteitem="${slug}"><section data-sn-want hidden><p data-sn-line></p><button type="button" data-sn-toggle aria-pressed="false">我想接力</button><button type="button" data-sn-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('shopnotes-client 详情', () => {
  it('绑定前想去区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-sn-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-sn-want]').hidden).toBe(false);
    expect($('[data-sn-line]').textContent).toBe('还没加入：想去就点「我想去」。');
    $('[data-sn-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WISH_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消想去」、读出排位；再点取消', () => {
    localStorage.setItem(WISH_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-sn-line]').textContent).toBe('你想去 1 家，这一家还没加入。');
    $('[data-sn-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WISH_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-sn-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-sn-toggle]').textContent).toBe('取消想去');
    expect($('[data-sn-line]').textContent).toBe('你想去 2 家，这一家排在你的第 2 位。');
    $('[data-sn-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WISH_KEY)!)).toEqual(['other']);
    expect($('[data-sn-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空想去清单', () => {
    localStorage.setItem(WISH_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-sn-clear]').click();
    expect(localStorage.getItem(WISH_KEY)).toBe('[]');
    expect($('[data-sn-line]').textContent).toContain('还没加入');
  });
});

describe('shopnotes-client 列表', () => {
  it('想去的店显示标签；其余保持隐藏', () => {
    localStorage.setItem(WISH_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-shopnotes><span data-sn-chip="one" hidden></span><span data-sn-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-sn-chip="one"]').hidden).toBe(false);
    expect($('[data-sn-chip="one"]').textContent).toBe('我想去');
    expect($('[data-sn-chip="two"]').hidden).toBe(true);
  });
});
