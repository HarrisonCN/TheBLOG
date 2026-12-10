// @vitest-environment happy-dom
/**
 * L82 / v1.82.0 笔友信（按需加载脚本）：列表页按我的兴趣重新排序并标出共同兴趣（只存在 localStorage，键 ck:penpals:mine，
 * 只保留页面上出现过的兴趣）；详情页显示还要几天送达。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bind, MINE_KEY } from '../src/penpals-client';

const card = (slug: string, interests: string[]) =>
  `<li class="ck-card" data-slug="${slug}" data-interests="${interests.join('|')}"><a class="ck-card__a" href="/penpals/${slug}/"><span class="ck-card__title">${slug}</span><span data-pp-score></span></a></li>`;
const list = () =>
  `<div class="ck pp" data-penpals><fieldset class="pp-match" data-pp-match hidden><legend>按我的兴趣配对</legend></fieldset>
<ul class="ck-cards">${card('a', ['做饭'])}${card('b', ['读书', '手写'])}${card('c', ['手写'])}</ul>
<ul class="ck-cards">${card('d', ['天文'])}${card('e', ['读书'])}</ul></div>`;
const order = () => [...document.querySelectorAll('ul.ck-cards')].map((ul) => [...ul.querySelectorAll<HTMLElement>('.ck-card')].map((c) => c.dataset.slug).join(''));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('penpals-client', () => {
  it('列表页：显示兴趣按钮（出现多的在前）；没选兴趣时原顺序、不标分数', () => {
    document.body.innerHTML = list();
    bind(document);
    const fs = document.querySelector<HTMLElement>('[data-pp-match]')!;
    expect(fs.hidden).toBe(false);
    expect([...fs.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['读书', '手写', '做饭', '天文']);
    expect(order()).toEqual(['abc', 'de']);
    expect(document.querySelector('[data-pp-score]')!.textContent).toBe('');
  });
  it('点选兴趣：每组按共同兴趣重新排序，标出共同兴趣，存进本机；再点取消', () => {
    document.body.innerHTML = list();
    bind(document);
    const btn = (t: string) => [...document.querySelectorAll<HTMLButtonElement>('[data-pp-match] button')].find((b) => b.textContent === t)!;
    btn('手写').click();
    btn('读书').click();
    expect(btn('读书').getAttribute('aria-pressed')).toBe('true');
    expect(order()).toEqual(['bca', 'ed']);
    expect(document.querySelector('[data-slug="b"] [data-pp-score]')!.textContent).toBe('共同兴趣 2 个');
    expect(document.querySelector('[data-slug="a"] [data-pp-score]')!.textContent).toBe('没有共同兴趣');
    expect(JSON.parse(localStorage.getItem(MINE_KEY)!)).toEqual(['手写', '读书']);
    btn('手写').click();
    btn('读书').click();
    expect(localStorage.getItem(MINE_KEY)).toBeNull();
    expect(order()).toEqual(['bca', 'ed']);
  });
  it('读回本机兴趣：坏数据和页面上没有的兴趣被丢掉；只绑定一次', () => {
    localStorage.setItem(MINE_KEY, JSON.stringify(['天文', '不存在', 3]));
    document.body.innerHTML = list();
    bind(document);
    bind(document);
    expect(document.querySelectorAll('[data-pp-match] button').length).toBe(4);
    expect(order()).toEqual(['abc', 'de']);
    expect(document.querySelector('[data-slug="d"] [data-pp-score]')!.textContent).toBe('共同兴趣 1 个');
    localStorage.setItem(MINE_KEY, '{bad');
    document.body.innerHTML = list();
    bind(document);
    expect(document.querySelectorAll('[data-pp-match] button[aria-pressed="true"]').length).toBe(0);
  });
  it('详情页：在途时显示还要几天送达；已送达提示重新加载', () => {
    document.body.innerHTML = `<div class="ck pp" data-penletter="x" data-date="2099-01-01" data-km="1800"><p data-pp-tools hidden><span data-pp-left></span></p></div>`;
    bind(document);
    expect(document.querySelector<HTMLElement>('[data-pp-tools]')!.hidden).toBe(false);
    expect(document.querySelector('[data-pp-left]')!.textContent).toMatch(/^还要 \d+ 天送达。$/);
    document.body.innerHTML = `<div class="ck pp" data-penletter="y" data-date="2020-01-01" data-km="10"><p data-pp-tools hidden><span data-pp-left></span></p></div>`;
    bind(document);
    expect(document.querySelector('[data-pp-left]')!.textContent).toContain('已经送到了');
  });
});
