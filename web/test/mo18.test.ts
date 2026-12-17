// @vitest-environment happy-dom
// 1.92 · Motionary 18 全站点缀（mo18.ts）：纯函数与「动效关闭时什么都不加」
import { afterEach, describe, expect, it } from 'vitest';
import { dailyCounts, enhance, glassNotify, heatStart, monthlyCounts, MO_TAGS, motionOn, parseStat } from '../src/mo18';
import type { SiteData } from '../src/types';

describe('parseStat：个人卡数字 → 滚动数字表的参数', () => {
  it('整数、小数、千分位和单位', () => {
    expect(parseStat('15')).toEqual({ value: 15, decimals: 0, suffix: '' });
    expect(parseStat('1.2k')).toEqual({ value: 1.2, decimals: 1, suffix: 'k' });
    expect(parseStat(' 3,400 ')).toEqual({ value: 3400, decimals: 0, suffix: '' });
    expect(parseStat('2.5万')).toEqual({ value: 2.5, decimals: 1, suffix: '万' });
  });
  it('读不懂的保持原文字', () => {
    expect(parseStat('—')).toBeNull();
    expect(parseStat('约 12')).toBeNull();
    expect(parseStat('')).toBeNull();
  });
});

describe('写作热力图', () => {
  it('heatStart 退到周一，覆盖 26 周', () => {
    const end = new Date(2026, 11, 17); // 周四
    const s = heatStart(end, 26);
    expect(s.getDay()).toBe(1);
    const days = Math.round((end.getTime() - s.getTime()) / 86400000) + 1;
    expect(days).toBeGreaterThanOrEqual(26 * 7);
    expect(days).toBeLessThan(27 * 7);
  });
  it('dailyCounts 按本地日期计数，范围外和坏日期忽略', () => {
    const start = new Date(2026, 11, 1);
    const end = new Date(2026, 11, 7);
    const v = dailyCounts(['2026-12-01T10:00:00', '2026-12-01T20:00:00', '2026-12-07T09:00:00', '2026-11-30T12:00:00', 'oops'], start, end);
    expect(v).toEqual([2, 0, 0, 0, 0, 0, 1]);
  });
});

describe('monthlyCounts：动效橱窗刻度表的近 7 个月', () => {
  it('最早的月份在前，跨年标签正确', () => {
    const m = monthlyCounts(['2026-12-02T08:00:00', '2026-12-09T08:00:00', '2026-06-15T08:00:00', '2026-05-31T08:00:00', '2027-01-01T08:00:00'], new Date(2026, 11, 17), 7);
    expect(m.labels).toEqual(['6月', '7月', '8月', '9月', '10月', '11月', '12月']);
    expect(m.counts).toEqual([1, 0, 0, 0, 0, 0, 2]);
  });
});

describe('动效关闭 / 减少动态效果', () => {
  afterEach(() => {
    delete document.documentElement.dataset.motion;
    delete document.documentElement.dataset.page;
    document.body.innerHTML = '';
  });
  it('data-motion="off" 时一个组件都不加，提示退回原来的样式', async () => {
    document.documentElement.dataset.motion = 'off';
    document.documentElement.dataset.page = 'home';
    document.body.innerHTML = `<div id="rt"><a class="btn slide__cta" href="/p/a">阅读全文</a><div class="pc__stats"><div><b>15</b></div></div><section class="side-card js-daily"></section></div><footer class="footer"><figure class="footer__quote"></figure></footer>`;
    expect(motionOn()).toBe(false);
    enhance(document.getElementById('rt')!, { posts: [], total: 0 } as unknown as SiteData);
    expect(document.body.innerHTML).not.toMatch(/<mo-/);
    expect(await glassNotify('已保存', 'success', 2000)).toBe(false);
  });
  it('只用 mo-* 新名字，覆盖放置方案里的组件', () => {
    expect(MO_TAGS.every((t) => t.startsWith('mo-'))).toBe(true);
    expect(MO_TAGS).toEqual(expect.arrayContaining(['mo-glass-button', 'mo-glass-toaster', 'mo-agent-run', 'mo-celebrate', 'mo-heatmap', 'mo-tag-cloud', 'mo-bunny-state']));
  });
});
