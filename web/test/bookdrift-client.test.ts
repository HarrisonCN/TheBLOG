// @vitest-environment happy-dom
/**
 * L96 / v1.96.0 图书漂流（按需加载脚本）：详情页「我想接力」加入 / 取消、读出排第几、清空；列表页标出想接力的书。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { WANT_KEY, bind } from '../src/bookdrift-client';

const detail = (slug = 'b1') => `<div class="ck dr" data-bookdriftitem="${slug}"><section data-dr-want hidden><p data-dr-line></p><button type="button" data-dr-toggle aria-pressed="false">我想接力</button><button type="button" data-dr-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('bookdrift-client 详情', () => {
  it('绑定前接力区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-dr-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-dr-want]').hidden).toBe(false);
    expect($('[data-dr-line]').textContent).toBe('还没加入：想接着读就点「我想接力」。');
    $('[data-dr-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消接力」、读出排位；再点取消', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-dr-line]').textContent).toBe('你想接力 1 本，这一本还没加入。');
    $('[data-dr-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-dr-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-dr-toggle]').textContent).toBe('取消接力');
    expect($('[data-dr-line]').textContent).toBe('你想接力 2 本，这一本排在你的第 2 位。');
    $('[data-dr-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['other']);
    expect($('[data-dr-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空接力单', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-dr-clear]').click();
    expect(localStorage.getItem(WANT_KEY)).toBe('[]');
    expect($('[data-dr-line]').textContent).toContain('还没加入');
  });
});

describe('bookdrift-client 列表', () => {
  it('想接力的书显示标签；其余保持隐藏', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-bookdrift><span data-dr-chip="one" hidden></span><span data-dr-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-dr-chip="one"]').hidden).toBe(false);
    expect($('[data-dr-chip="one"]').textContent).toBe('我想接力');
    expect($('[data-dr-chip="two"]').hidden).toBe(true);
  });
});
