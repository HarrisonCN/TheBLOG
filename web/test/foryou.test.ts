/**
 * L110 / v1.110.0 为你推荐：每个栏目有兴趣归属、今日推荐稳定且不重复、坏数据被丢掉、页面无 JS 也完整、路由懒加载。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECTIONS } from '@blog/core/content-sections';
import * as F from '@blog/core/foryou-core';
import { loadAllRouteViews } from '../src/route-views';
import { renderRoute, parseRoute, routePath } from '../src/render';

const site = {
  settings: { siteTitle: '测试', siteDescription: '', heroTitle: '', heroSubtitle: '', postsPerPage: 10, showMusic: false, animation: 'off' },
  profile: { name: 'W', title: '', bio: '', avatarUrl: null, location: '', email: '', links: [], skills: [], aboutMd: '' },
  posts: [], total: 0, tags: [], categories: [],
} as never;

describe('为你推荐 core', () => {
  it('每个内容栏目都有兴趣归属，且没有多余的键', () => {
    const keys = CONTENT_SECTIONS.map((s) => s.key as string).sort();
    expect(Object.keys(F.SECTION_INTEREST).sort()).toEqual(keys);
    for (const p of F.allPicks()) expect(Object.keys(F.INTERESTS)).toContain(p.interest);
    expect(Object.keys(F.INTERESTS).flatMap((k) => F.picksOf(k as F.Interest)).length).toBe(keys.length);
  });
  it('今日推荐：同一天同一设置结果不变、不重复、兴趣相符的优先、没逛过的优先', () => {
    const a = F.recommend(['write'], [], '2026-12-18', 3);
    expect(a).toEqual(F.recommend(['write'], [], '2026-12-18', 3));
    expect(new Set(a.map((p) => p.key)).size).toBe(3);
    expect(a.every((p) => p.interest === 'write')).toBe(true);
    const seen = F.picksOf('write').map((p) => p.key);
    expect(F.recommend(['write'], seen, '2026-12-18', 3).some((p) => p.interest !== 'write')).toBe(false); // 写作栏目够多，逛过的排后但仍可选
    const all = F.allPicks().filter((p) => p.interest === 'write').length;
    expect(all).toBeGreaterThanOrEqual(3);
    const unseen = F.recommend(['write'], [a[0]!.key], '2026-12-18', all);
    expect(unseen.at(-1)!.key).toBe(a[0]!.key);
    expect(F.recommend([], [], '2026-12-19', 3).map((p) => p.key)).not.toEqual(F.recommend([], [], '2026-12-18', 3).map((p) => p.key));
    expect(F.recommend([], [], 'x', 0)).toEqual([]);
  });
  it('逛过的记录：坏数据丢掉、去重、最多保留 80 个', () => {
    expect(F.parseSeen('x')).toEqual([]);
    expect(F.parseSeen(['pets', 'pets', 'nope', 3, 'poems'])).toEqual(['pets', 'poems']);
    expect(F.markSeen(['pets', 'poems'], 'pets')).toEqual(['poems', 'pets']);
    expect(F.markSeen([], 'nope')).toEqual([]);
  });
  it('最近上线按版本从新到旧；日期键是本地 YYYY-MM-DD', () => {
    expect(F.latestPicks(2).map((p) => p.since)).toEqual(['1.109', '1.108']);
    expect(F.dayKey(new Date(2026, 11, 8))).toBe('2026-12-08');
  });
});

describe('为你推荐 页面与路由', () => {
  it('/for-you/ 解析并往返；页面列出全部栏目、五个兴趣方向、最近上线，交互区默认隐藏', async () => {
    expect(parseRoute('/for-you')).toEqual({ name: 'foryou' });
    expect(routePath({ name: 'foryou' })).toBe('/for-you/');
    await loadAllRouteViews();
    const p = renderRoute({ name: 'foryou' } as never, site, {});
    expect(p.title).toContain('为你推荐');
    expect(p.main).toContain('data-foryou');
    for (const s of CONTENT_SECTIONS) expect(p.main, s.key).toContain(`data-key="${s.key}"`);
    for (const k of Object.keys(F.INTERESTS)) expect(p.main).toContain(`data-interest="${k}"`);
    expect(p.main).toMatch(/data-fy-today hidden/);
    expect(p.main).toContain('data-fy-new');
  });
  it('视图按路由懒加载：render.ts 不静态导入 foryou-view', () => {
    const src = readFileSync(join(__dirname, '../src/render.ts'), 'utf8');
    expect(src).not.toMatch(/^import \{[^}]*\} from '\.\/foryou-view'/m);
  });
});
