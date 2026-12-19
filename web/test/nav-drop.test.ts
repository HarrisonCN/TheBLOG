/**
 * 顶部导航下拉：条目多的排成多列 + Motionary 18 的展开动效（纯 CSS，不加首屏 JS）。
 * - 超过 9 项的下拉排成 2–4 列（社区 46 项 → 4 列），条目顺序与注册表一致（按列从上往下）；
 * - 每一项带 --d 进场延迟：同一列从上往下变大、有 ±12% 的确定性错落，且有上限；
 * - 键盘 / 读屏：仍是 role="menu" + menuitem，多列外面包的一层是 role="none"；
 * - 减少动态效果 / 站点动效关闭时没有过渡；字标的标语不会压到栏目上。
 */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { navbar, setBasePath } from '../src/render';
import { listedEntries, SITE_SECTIONS } from '../src/site-map';
import { MENU_ROWS, menuCols, menuDelay, navMenus } from '../src/site-map-view';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, type SiteData } from '../src/types';

beforeEach(() => setBasePath('/'));

const css = readFileSync(new URL('../src/ia.css', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const menuOf = (html: string, id: string): string => {
  const s = SITE_SECTIONS.find((x) => x.id === id)!;
  const start = html.indexOf(`aria-label="${s.title}"`);
  expect(start, id).toBeGreaterThan(0);
  return html.slice(html.lastIndexOf('<div class="menu menu', start), html.indexOf('</div></div>', start));
};

describe('下拉列数', () => {
  it('9 项以内一列，再多按每列约 12 项排成 2–4 列', () => {
    expect(menuCols(1)).toBe(1);
    expect(menuCols(9)).toBe(1);
    expect(menuCols(10)).toBe(2);
    expect(menuCols(24)).toBe(2);
    expect(menuCols(25)).toBe(3);
    expect(menuCols(46)).toBe(4);
    expect(menuCols(200)).toBe(4);
    expect(MENU_ROWS).toBe(12);
  });
  it('社区下拉排成 4 列，条目全在、顺序不变，外层 role="none"', () => {
    const html = navMenus(-1);
    const m = menuOf(html, 'community');
    expect(m).toContain('class="menu menu--group menu--wide"');
    expect(m).toContain('data-cols="4"');
    expect(m).toContain('<div class="menu__cols" role="none">');
    const items = listedEntries(SITE_SECTIONS.find((x) => x.id === 'community')!);
    const pos = items.map((en) => m.indexOf(`data-entry="${en.id}"`));
    for (const p of pos) expect(p).toBeGreaterThan(0);
    expect([...pos].sort((a, b) => a - b)).toEqual(pos);
    expect((m.match(/role="menuitem"/g) ?? []).length).toBe(items.length + 1); // + 社区首页
  });
  it('短的下拉保持一列，不加多列外层', () => {
    for (const s of SITE_SECTIONS) {
      const n = listedEntries(s).length;
      if (!n || n > 9) continue;
      const m = menuOf(navMenus(-1), s.id);
      expect(m, s.id).not.toContain('menu--wide');
      expect(m, s.id).not.toContain('menu__cols');
    }
  });
  it('整条导航里每个下拉条目都带进场延迟', () => {
    const html = navbar({ settings: DEFAULT_SETTINGS, profile: DEFAULT_PROFILE, posts: [], total: 0, tags: [], categories: [] } satisfies SiteData, { name: 'home', page: 1 });
    const tags = [...html.matchAll(/<(?:a|button)[^>]*role="menuitem"[^>]*>/g)].map((x) => x[0]);
    expect(tags.length).toBeGreaterThan(40);
    for (const t of tags) expect(t).toMatch(/style="--d:\d+ms"/);
  });
});

describe('进场延迟：Motionary 18 的错落', () => {
  it('同一列从上往下变大，间隔在 16ms ±12% 之内，最多算到第 10 行', () => {
    const rows = 12;
    let prev = menuDelay(0, rows);
    expect(prev).toBe(30);
    for (let i = 1; i <= 10; i++) {
      const d = menuDelay(i, rows);
      expect(d - prev).toBeGreaterThanOrEqual(13);
      expect(d - prev).toBeLessThanOrEqual(19);
      prev = d;
    }
    expect(menuDelay(11, rows)).toBe(menuDelay(10, rows));
  });
  it('间隔不全一样（不是节拍器），每次渲染结果相同', () => {
    const gaps = Array.from({ length: 10 }, (_, i) => menuDelay(i + 1, 12) - menuDelay(i, 12));
    expect(new Set(gaps).size).toBeGreaterThan(2);
    expect(Array.from({ length: 46 }, (_, i) => menuDelay(i, 12))).toEqual(Array.from({ length: 46 }, (_, i) => menuDelay(i, 12)));
  });
  it('往右每一列整体晚一点，最长不超过 0.4 秒', () => {
    expect(menuDelay(12, 12)).toBeGreaterThan(menuDelay(0, 12));
    expect(menuDelay(36, 12)).toBeGreaterThan(menuDelay(24, 12));
    for (let i = 0; i < 46; i++) expect(menuDelay(i, 12)).toBeLessThan(400);
  });
});

describe('样式', () => {
  it('展开落在 spring.alive 上，条目用 --d 错落', () => {
    expect(css).toMatch(/--mo-alive:\s*linear\(0,/);
    expect(css).toMatch(/clip-path 0\.6s var\(--mo-alive\)/);
    expect(css).toMatch(/var\(--d, 0ms\)/);
  });
  it('减少动态效果和站点动效关闭时没有过渡', () => {
    const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.menu__drop \{[^}]*transition: none !important/);
    expect(reduced).toMatch(/:root\[data-motion="off"\] \.menu__drop \{[^}]*transition: none !important/);
    expect(reduced).toMatch(/:root\[data-motion="off"\] \.menu__drop :is\(\.menu__item, \.menu__all\) \{[^}]*opacity: 1/);
  });
  it('多列在 1280 以下最多 3 列', () => {
    expect(css).toMatch(/@media \(max-width: 1279px\) \{ \.menu__drop\[data-cols="4"\] > \.menu__cols \{ --c: 3; \} \}/);
  });
  it('字标的标语在自己那一行里省略，不再和栏目重叠', () => {
    expect(styles).toMatch(/\.brand \{ display: flex; flex-direction: column;/);
    expect(styles).toMatch(/\.brand__tag \{[^}]*-webkit-line-clamp: 1;[^}]*overflow: hidden;/);
    expect(styles).not.toMatch(/\.brand \{[^}]*min-width: 0; color/);
  });
});
