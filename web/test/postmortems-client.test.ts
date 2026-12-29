// @vitest-environment happy-dom
/**
 * L117 / v1.117.0 事故复盘（按需加载脚本）：每段「复制」（剪贴板可用写入、不可用时选中代码并提示）；
 * 详情页「收藏」加入 / 取消、读出排第几、清空；列表页标出清单里的片段。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_KEY, bind } from '../src/postmortems-client';

const detail = (slug = 'b1') =>
  `<div class="ck cx" data-postmortemsitem="${slug}"><p data-cx-status role="status"></p><ol><li class="cx-piece"><h3>时区别混</h3><button type="button" data-cx-copy="0" hidden>收藏</button><pre><code>存储时用 UTC，显示时再转本地</code></pre></li></ol><section data-cx-want hidden><p data-cx-line></p><button type="button" data-cx-toggle aria-pressed="false">收藏</button><button type="button" data-cx-clear>清空</button></section></div>`;
const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('postmortems-client 复制', () => {
  it('绑定后「复制」按钮显示；点了写进剪贴板并读出', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    document.body.innerHTML = detail();
    expect($('[data-cx-copy]').hidden).toBe(true);
    bind(document);
    expect($('[data-cx-copy]').hidden).toBe(false);
    $('[data-cx-copy]').click();
    await tick();
    expect(writeText).toHaveBeenCalledWith('存储时用 UTC，显示时再转本地');
    expect($('[data-cx-status]').textContent).toBe('已收藏「时区别混」，16 字。');
    expect($('[data-cx-copy]').textContent).toBe('已收藏');
  });
  it('剪贴板不可用：提示手动复制', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => Promise.reject(new Error('denied'))) }, configurable: true });
    document.body.innerHTML = detail();
    bind(document);
    $('[data-cx-copy]').click();
    await tick();
    await tick();
    expect($('[data-cx-status]').textContent).toContain('请按 Ctrl+C');
    expect($('[data-cx-copy]').textContent).toBe('收藏');
  });
});

describe('postmortems-client 收藏', () => {
  it('绑定前「收藏」区隐藏；绑定后显示读出；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    expect($('[data-cx-want]').hidden).toBe(true);
    bind(document);
    bind(document);
    expect($('[data-cx-want]').hidden).toBe(false);
    expect($('[data-cx-line]').textContent).toBe('收藏本还空着：想留着就点「收藏」。');
    $('[data-cx-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['b1']);
  });
  it('加入后按钮变「取消收藏」、读出排位；再点取消', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['other']));
    document.body.innerHTML = detail();
    bind(document);
    expect($('[data-cx-line]').textContent).toBe('收藏本里有 1 条，这一条还没摘。');
    $('[data-cx-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other', 'b1']);
    expect($('[data-cx-toggle]').getAttribute('aria-pressed')).toBe('true');
    expect($('[data-cx-toggle]').textContent).toBe('取消收藏');
    expect($('[data-cx-line]').textContent).toBe('收藏本里有 2 条，这一条排在第 2 位。');
    $('[data-cx-toggle]').click();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!)).toEqual(['other']);
    expect($('[data-cx-toggle]').getAttribute('aria-pressed')).toBe('false');
  });
  it('清空收藏清单', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['b1', 'x']));
    document.body.innerHTML = detail();
    bind(document);
    $('[data-cx-clear]').click();
    expect(localStorage.getItem(SAVE_KEY)).toBe('[]');
    expect($('[data-cx-line]').textContent).toContain('收藏本还空着');
  });
});

describe('postmortems-client 列表', () => {
  it('清单里的片段显示标签；其余保持隐藏', () => {
    localStorage.setItem(SAVE_KEY, JSON.stringify(['one']));
    document.body.innerHTML = `<div data-postmortems><span data-cx-chip="one" hidden></span><span data-cx-chip="two" hidden></span></div>`;
    bind(document);
    expect($('[data-cx-chip="one"]').hidden).toBe(false);
    expect($('[data-cx-chip="one"]').textContent).toBe('已收藏');
    expect($('[data-cx-chip="two"]').hidden).toBe(true);
  });
});
