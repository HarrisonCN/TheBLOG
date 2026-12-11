// @vitest-environment happy-dom
/**
 * L90 / v1.90.0 年度回顾（按需加载脚本）：详情页点「我也在」、读出与进度条、取消、清除标记；列表页显示标记数。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { DONE_KEY, bind } from '../src/year-client';

const detail = () =>
  `<div class="ck yr" data-yearitem="g1" data-total="3"><div data-yr-prog hidden><p data-yr-line></p><progress data-yr-bar max="100" value="0"></progress><button type="button" data-yr-clear>清除标记</button></div><ol>` +
  [3, 4, 5].map((_m, i) => `<li data-yr-highlight="${i}"><label class="yr-check" hidden><input type="checkbox" data-yr-box="${i}"></label></li>`).join('') +
  `</ol></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const tick = (i: number) => {
  const b = $<HTMLInputElement>(`[data-yr-box="${i}"]`);
  b.checked = !b.checked;
  b.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('year-client 详情', () => {
  it('绑定前进度区和勾选框隐藏；绑定后显示，初始 0 步；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-yr-prog]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-yr-prog]').hidden).toBe(false);
    expect($('.yr-check').hidden).toBe(false);
    expect($('[data-yr-line]').textContent).toBe('还没标记：哪些大事你也在场？');
    expect($<HTMLProgressElement>('[data-yr-bar]').value).toBe(0);
  });
  it('标记：记在本机、读出与进度条；再点取消', () => {
    document.body.innerHTML = detail();
    bind(document);
    tick(1);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ g1: [1] });
    expect($('[data-yr-line]').textContent).toBe('你在其中的 1 / 3 件');
    expect($<HTMLProgressElement>('[data-yr-bar]').value).toBe(33);
    expect($('[data-yr-highlight="1"]').classList.contains('is-done')).toBe(true);
    tick(1);
    expect(localStorage.getItem(DONE_KEY)).toBe('{}');
    expect($('[data-yr-highlight="1"]').classList.contains('is-done')).toBe(false);
  });
  it('全部标记给感谢；清除标记', () => {
    document.body.innerHTML = detail();
    bind(document);
    tick(0);
    tick(1);
    tick(2);
    expect($('[data-yr-line]').textContent).toBe('这一年的每一件你都在，谢谢一路同行！');
    expect($<HTMLProgressElement>('[data-yr-bar]').value).toBe(100);
    $('[data-yr-clear]').click();
    expect(localStorage.getItem(DONE_KEY)).toBe('{}');
    expect($('[data-yr-line]').textContent).toContain('还没标记');
    expect($<HTMLInputElement>('[data-yr-box="0"]').checked).toBe(false);
  });
  it('已有本机标记时，打开页面就勾好', () => {
    localStorage.setItem(DONE_KEY, JSON.stringify({ g1: [0, 2], other: [1] }));
    document.body.innerHTML = detail();
    bind(document);
    expect($<HTMLInputElement>('[data-yr-box="0"]').checked).toBe(true);
    expect($<HTMLInputElement>('[data-yr-box="1"]').checked).toBe(false);
    expect($('[data-yr-line]').textContent).toBe('你在其中的 2 / 3 件');
    tick(1);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ g1: [0, 1, 2], other: [1] });
  });
});

describe('year-client 列表', () => {
  it('卡片上显示标记数；没标记的保持隐藏', () => {
    localStorage.setItem(DONE_KEY, JSON.stringify({ one: [0, 1], two: [0, 1, 2, 3, 4] }));
    document.body.innerHTML = `<div data-year><span data-yr-chip="one" data-total="5" hidden></span><span data-yr-chip="two" data-total="5" hidden></span><span data-yr-chip="three" data-total="4" hidden></span></div>`;
    bind(document);
    expect($('[data-yr-chip="one"]').textContent).toBe('我在 2/5');
    expect($('[data-yr-chip="two"]').textContent).toBe('我在 5/5');
    expect($('[data-yr-chip="three"]').hidden).toBe(true);
  });
});
