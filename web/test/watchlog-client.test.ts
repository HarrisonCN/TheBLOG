// @vitest-environment happy-dom
/**
 * L83 / v1.83.0 观影追剧记录（按需加载脚本）：详情页集数打卡格与进度、电影「我看过了」、列表页进度；
 * 已看集数只存在 localStorage（键 ck:watchlog:<slug>），读出时按总集数过滤。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bind, KEY, read } from '../src/watchlog-client';

const series = (total = 5) =>
  `<div class="ck wl" data-watchitem="lantern" data-total="${total}" data-kind="series"><ol class="wl-eps" data-wl-eps hidden></ol><p data-wl-progress role="status"></p></div>`;
const movie = `<div class="ck wl" data-watchitem="moon" data-total="1" data-kind="movie"><button type="button" data-wl-seen aria-pressed="false" hidden>我看过了</button><p data-wl-progress role="status"></p></div>`;
const list = `<div class="ck wl" data-watchlog><ul class="ck-cards"><li class="ck-card" data-slug="lantern"><a><span data-wl-prog data-total="5" data-kind="series"></span></a></li><li class="ck-card" data-slug="moon"><a><span data-wl-prog data-total="1" data-kind="movie"></span></a></li><li class="ck-card" data-slug="none"><a><span data-wl-prog data-total="3" data-kind="series"></span></a></li></ul></div>`;
const eps = () => [...document.querySelectorAll<HTMLButtonElement>('[data-wl-eps] button')];

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('watchlog-client', () => {
  it('剧集详情：生成 N 个集数按钮并显示；点一下打卡、再点取消，进度文字跟着变，并存进 localStorage', () => {
    document.body.innerHTML = series();
    bind(document);
    expect(document.querySelector<HTMLElement>('[data-wl-eps]')!.hidden).toBe(false);
    expect(eps().length).toBe(5);
    expect(document.querySelector('[data-wl-progress]')!.textContent).toBe('已看 0 / 5 集 · 0% · 下一集第 1 集');
    eps()[0]!.click();
    eps()[1]!.click();
    expect(eps()[1]!.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-wl-progress]')!.textContent).toBe('已看 2 / 5 集 · 40% · 下一集第 3 集');
    expect(JSON.parse(localStorage.getItem(KEY('lantern'))!)).toEqual([1, 2]);
    eps()[1]!.click();
    expect(JSON.parse(localStorage.getItem(KEY('lantern'))!)).toEqual([1]);
    eps()[0]!.click();
    expect(localStorage.getItem(KEY('lantern'))).toBeNull();
  });
  it('读出时丢掉不合法的值；坏 JSON 当空', () => {
    localStorage.setItem(KEY('lantern'), JSON.stringify([2, 2, 9, 0, 'x', 1]));
    expect(read('lantern', 5)).toEqual([1, 2]);
    localStorage.setItem(KEY('lantern'), '{bad');
    expect(read('lantern', 5)).toEqual([]);
    localStorage.setItem(KEY('lantern'), JSON.stringify([1, 2, 3]));
    document.body.innerHTML = series();
    bind(document);
    expect(eps().filter((b) => b.getAttribute('aria-pressed') === 'true').length).toBe(3);
  });
  it('电影详情：按钮显示，点一下变成已看过并记住，再点取消', () => {
    document.body.innerHTML = movie;
    bind(document);
    const b = document.querySelector<HTMLButtonElement>('[data-wl-seen]')!;
    expect(b.hidden).toBe(false);
    expect(document.querySelector('[data-wl-progress]')!.textContent).toBe('还没看');
    b.click();
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-wl-progress]')!.textContent).toBe('已看过');
    expect(localStorage.getItem(KEY('moon'))).toBe('[1]');
    b.click();
    expect(localStorage.getItem(KEY('moon'))).toBeNull();
  });
  it('列表页：有记录的片子显示进度，没有记录的留空', () => {
    localStorage.setItem(KEY('lantern'), '[1,2,3]');
    localStorage.setItem(KEY('moon'), '[1]');
    document.body.innerHTML = list;
    bind(document);
    const t = [...document.querySelectorAll('[data-wl-prog]')].map((x) => x.textContent);
    expect(t).toEqual(['已看 3 / 5 集 · 60% · 下一集第 4 集', '已看过', '']);
  });
  it('重复 bind 不会重复生成按钮', () => {
    document.body.innerHTML = series();
    bind(document);
    bind(document);
    expect(eps().length).toBe(5);
  });
});
