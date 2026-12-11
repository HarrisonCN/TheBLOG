// @vitest-environment happy-dom
/**
 * L89 / v1.89.0 新人引导（按需加载脚本）：详情页勾选步骤、进度文字与进度条、剩余时间、取消、重新开始；列表页显示完成进度。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { DONE_KEY, bind } from '../src/welcome-client';

const detail = () =>
  `<div class="ck wl" data-welcomeitem="g1" data-total="3"><div data-wl-prog hidden><p data-wl-line></p><progress data-wl-bar max="100" value="0"></progress><button type="button" data-wl-clear>重新开始</button></div><ol>` +
  [3, 4, 5].map((m, i) => `<li data-wl-step="${i}" data-min="${m}"><label class="wl-check" hidden><input type="checkbox" data-wl-box="${i}"></label></li>`).join('') +
  `</ol></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const tick = (i: number) => {
  const b = $<HTMLInputElement>(`[data-wl-box="${i}"]`);
  b.checked = !b.checked;
  b.dispatchEvent(new Event('change', { bubbles: true }));
};

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('welcome-client 详情', () => {
  it('绑定前进度区和勾选框隐藏；绑定后显示，初始 0 步；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-wl-prog]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-wl-prog]').hidden).toBe(false);
    expect($('.wl-check').hidden).toBe(false);
    expect($('[data-wl-line]').textContent).toBe('已完成 0 / 3 步，还要约 12 分钟');
    expect($<HTMLProgressElement>('[data-wl-bar]').value).toBe(0);
  });
  it('勾选：记在本机、进度文字与进度条、剩余时间；再点取消', () => {
    document.body.innerHTML = detail();
    bind(document);
    tick(1);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ g1: [1] });
    expect($('[data-wl-line]').textContent).toBe('已完成 1 / 3 步，还要约 8 分钟');
    expect($<HTMLProgressElement>('[data-wl-bar]').value).toBe(33);
    expect($('[data-wl-step="1"]').classList.contains('is-done')).toBe(true);
    tick(1);
    expect(localStorage.getItem(DONE_KEY)).toBe('{}');
    expect($('[data-wl-step="1"]').classList.contains('is-done')).toBe(false);
  });
  it('全部完成给欢迎；重新开始清掉进度', () => {
    document.body.innerHTML = detail();
    bind(document);
    tick(0);
    tick(1);
    tick(2);
    expect($('[data-wl-line]').textContent).toBe('全部完成，欢迎加入！');
    expect($<HTMLProgressElement>('[data-wl-bar]').value).toBe(100);
    $('[data-wl-clear]').click();
    expect(localStorage.getItem(DONE_KEY)).toBe('{}');
    expect($('[data-wl-line]').textContent).toContain('已完成 0 / 3 步');
    expect($<HTMLInputElement>('[data-wl-box="0"]').checked).toBe(false);
  });
  it('已有本机进度时，打开页面就勾好', () => {
    localStorage.setItem(DONE_KEY, JSON.stringify({ g1: [0, 2], other: [1] }));
    document.body.innerHTML = detail();
    bind(document);
    expect($<HTMLInputElement>('[data-wl-box="0"]').checked).toBe(true);
    expect($<HTMLInputElement>('[data-wl-box="1"]').checked).toBe(false);
    expect($('[data-wl-line]').textContent).toBe('已完成 2 / 3 步，还要约 4 分钟');
    tick(1);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual({ g1: [0, 1, 2], other: [1] });
  });
});

describe('welcome-client 列表', () => {
  it('卡片上显示完成进度；没开始的保持隐藏', () => {
    localStorage.setItem(DONE_KEY, JSON.stringify({ one: [0, 1], two: [0, 1, 2, 3, 4] }));
    document.body.innerHTML = `<div data-welcome><span data-wl-chip="one" data-total="5" hidden></span><span data-wl-chip="two" data-total="5" hidden></span><span data-wl-chip="three" data-total="4" hidden></span></div>`;
    bind(document);
    expect($('[data-wl-chip="one"]').textContent).toBe('已完成 2/5');
    expect($('[data-wl-chip="two"]').textContent).toBe('已完成 5/5');
    expect($('[data-wl-chip="three"]').hidden).toBe(true);
  });
});
