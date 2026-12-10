// @vitest-environment happy-dom
/**
 * L85 / v1.85.0 心愿墙（按需加载脚本）：详情页「我来帮忙」认领只存 localStorage；列表页「只看待实现」与「你已认领」标记。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bind, KEY } from '../src/wishes-client';

const detail = () =>
  '<div class="ck wi" data-wishitem="w1" data-granted="0"><button type="button" data-wi-claim aria-pressed="false" hidden>我来帮忙</button><p data-wi-claimed hidden></p></div>';
const card = (slug: string, state: 'open' | 'granted') =>
  `<li class="ck-card" data-slug="${slug}"><span data-wi-state data-state="${state}">${state === 'open' ? '待实现' : '已实现'}</span></li>`;
const list = (...c: string[]) => `<div class="ck wi" data-wishes><label data-wi-filter hidden><input type="checkbox" data-wi-open></label><ul class="ck-cards">${c.join('')}</ul></div>`;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('wishes-client', () => {
  it('详情：「我来帮忙」点一下记住并提示，再点取消；重复 bind 只绑一次', () => {
    document.body.innerHTML = detail();
    bind(document);
    bind(document);
    const b = document.querySelector<HTMLButtonElement>('[data-wi-claim]')!;
    const note = document.querySelector<HTMLElement>('[data-wi-claimed]')!;
    expect(b.hidden).toBe(false);
    expect(note.hidden).toBe(true);
    b.click();
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(b.textContent).toBe('已认领（再点取消）');
    expect(note.hidden).toBe(false);
    expect(localStorage.getItem(KEY('w1'))).toBe('1');
    b.click();
    expect(localStorage.getItem(KEY('w1'))).toBeNull();
    expect(b.textContent).toBe('我来帮忙');
    expect(note.hidden).toBe(true);
  });
  it('详情：之前认领过，打开就是已认领', () => {
    localStorage.setItem(KEY('w1'), '1');
    document.body.innerHTML = detail();
    bind(document);
    expect(document.querySelector('[data-wi-claim]')!.getAttribute('aria-pressed')).toBe('true');
  });
  it('列表：认领过的待实现心愿标「你已认领」；「只看待实现」隐藏已实现的卡片，取消后恢复', () => {
    localStorage.setItem(KEY('a'), '1');
    localStorage.setItem(KEY('c'), '1');
    document.body.innerHTML = list(card('a', 'open'), card('b', 'granted'), card('c', 'granted'));
    bind(document);
    expect([...document.querySelectorAll('[data-wi-state]')].map((x) => x.textContent)).toEqual(['待实现 · 你已认领', '已实现', '已实现']);
    expect(document.querySelector<HTMLElement>('[data-wi-filter]')!.hidden).toBe(false);
    const cb = document.querySelector<HTMLInputElement>('[data-wi-open]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event('change'));
    expect([...document.querySelectorAll<HTMLElement>('.ck-card')].map((c) => c.hidden)).toEqual([false, true, true]);
    cb.checked = false;
    cb.dispatchEvent(new Event('change'));
    expect([...document.querySelectorAll<HTMLElement>('.ck-card')].map((c) => c.hidden)).toEqual([false, false, false]);
  });
});
