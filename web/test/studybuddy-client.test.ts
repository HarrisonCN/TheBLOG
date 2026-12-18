// @vitest-environment happy-dom
/**
 * L101 / v1.101.0 搭子帖（按需加载脚本）：详情页「想约」加入 / 取消、读出排第几、清空；列表页标出清单里的搭子帖。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { WANT_KEY, bind } from '../src/studybuddy-client';

const detail = (slug = 'b1') => `<div class="ck sb" data-studybuddyitem="${slug}"><section data-sb-want hidden><p data-sb-line></p><button type="button" data-sb-toggle aria-pressed="false">想约</button><button type="button" data-sb-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('studybuddy-client 详情', () => {
  it('绑定前「想约」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-sb-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-sb-want]').hidden).toBe(false);
    expect($('[data-sb-line]').textContent).toBe('还没想约：想一起学就点「想约」。');
    $('[data-sb-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消想约」、读出排位；再点取消', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-sb-line]').textContent).toBe('你的清单有 1 条，这一条还没想约。');
    $('[data-sb-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-sb-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-sb-toggle]').textContent).toBe('取消想约');
    expect($('[data-sb-line]').textContent).toBe('你的清单有 2 条，这一条排在第 2 位。');
    $('[data-sb-toggle]').click();
    expect(JSON.parse(localStorage.getItem(WANT_KEY)!)).toEqual(['other']);
    expect($('[data-sb-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空想约清单', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-sb-clear]').click();
    expect(localStorage.getItem(WANT_KEY)).toBe('[]');
    expect($('[data-sb-line]').textContent).toContain('还没想约');
  });
});

describe('studybuddy-client 列表', () => {
  it('清单里的搭子帖显示标签；其余保持隐藏', () => {
    localStorage.setItem(WANT_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-studybuddy><span data-sb-chip="one" hidden></span><span data-sb-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-sb-chip="one"]').hidden).toBe(false);
    expect($('[data-sb-chip="one"]').textContent).toBe('已想约');
    expect($('[data-sb-chip="two"]').hidden).toBe(true);
  });
});
