// @vitest-environment happy-dom
/**
 * L100 / v1.100.0 里程碑（按需加载脚本）：详情页「鼓掌」加入 / 取消、读出排第几、清空；列表页标出清单里的里程碑。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { CHEER_KEY, bind } from '../src/milestones-client';

const detail = (slug = 'b1') => `<div class="ck mw" data-milestoneitem="${slug}"><section data-mw-want hidden><p data-mw-line></p><button type="button" data-mw-toggle aria-pressed="false">鼓掌</button><button type="button" data-mw-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('milestones-client 详情', () => {
  it('绑定前「鼓掌」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-mw-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-mw-want]').hidden).toBe(false);
    expect($('[data-mw-line]').textContent).toBe('还没鼓掌：想为它喝彩就点「鼓掌」。');
    $('[data-mw-toggle]').click();
    expect(JSON.parse(localStorage.getItem(CHEER_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消鼓掌」、读出排位；再点取消', () => {
    localStorage.setItem(CHEER_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-mw-line]').textContent).toBe('你的清单有 1 条，这一条还没鼓掌。');
    $('[data-mw-toggle]').click();
    expect(JSON.parse(localStorage.getItem(CHEER_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-mw-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-mw-toggle]').textContent).toBe('取消鼓掌');
    expect($('[data-mw-line]').textContent).toBe('你的清单有 2 条，这一条排在第 2 位。');
    $('[data-mw-toggle]').click();
    expect(JSON.parse(localStorage.getItem(CHEER_KEY)!)).toEqual(['other']);
    expect($('[data-mw-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空鼓掌清单', () => {
    localStorage.setItem(CHEER_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-mw-clear]').click();
    expect(localStorage.getItem(CHEER_KEY)).toBe('[]');
    expect($('[data-mw-line]').textContent).toContain('还没鼓掌');
  });
});

describe('milestones-client 列表', () => {
  it('清单里的里程碑显示标签；其余保持隐藏', () => {
    localStorage.setItem(CHEER_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-milestones><span data-mw-chip="one" hidden></span><span data-mw-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-mw-chip="one"]').hidden).toBe(false);
    expect($('[data-mw-chip="one"]').textContent).toBe('已鼓掌');
    expect($('[data-mw-chip="two"]').hidden).toBe(true);
  });
});
