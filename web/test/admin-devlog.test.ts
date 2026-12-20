// L112 后台「自动开发日志」面板：渲染（转义 / 审稿与生成按钮 / 只允许 GitHub 链接 / 旧 Worker）+ 演示 mock。
import { describe, expect, it } from 'vitest';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';
import { devlogHtml, type DevlogReleaseView, type DevlogStatusView } from '../src/admin-devlog';

const rel = (o: Partial<DevlogReleaseView> = {}): DevlogReleaseView => ({ repo: 'HarrisonCN/Motionary', tag: 'v18.7.0', name: '', url: 'https://github.com/HarrisonCN/Motionary/releases/tag/v18.7.0', publishedAt: '2026-12-21T08:00:00Z', status: 'drafted', statusLabel: '已生成草稿', slug: 'devlog-motionary-18-7-0', post: 'draft', mode: 'template', error: '', ...o });
const st = (o: Partial<DevlogStatusView> = {}): DevlogStatusView => ({ sources: [{ repo: 'HarrisonCN/Motionary', project: 'Motionary', enabled: true, baselineAt: '2026-12-20T00:00:00Z', lastCheckedAt: '2026-12-21T09:00:00Z', lastOkAt: '2026-12-21T09:00:00Z', lastError: '' }], releases: [rel()], pending: 1, ai: false, intervalMinutes: 60, ...o });

describe('devlogHtml', () => {
  it('旧版 Worker → 提示需要 1.112', () => {
    expect(devlogHtml(null)).toContain('1.112');
  });
  it('待审草稿：数量、审稿按钮（交给文章编辑器）、说明不会自动发布', () => {
    const h = devlogHtml(st());
    expect(h).toContain('有 <b>1</b> 篇开发日志草稿等你审');
    expect(h).toContain('data-act="edit" data-slug="devlog-motionary-18-7-0"');
    expect(h).toContain('不会自动发布');
    expect(h).not.toContain('data-act="publish"');
  });
  it('上线前的版本 / 草稿被删 → 生成草稿按钮；已发布只显示状态', () => {
    const h = devlogHtml(st({ releases: [rel({ tag: 'v18.6.0', status: 'baseline', statusLabel: '上线前就有，没生成', slug: null, post: null }), rel({ tag: 'v18.5.0', post: 'deleted' }), rel({ tag: 'v18.4.0', post: 'published' })], pending: 0 }));
    expect(h).toContain('data-dl="draft" data-repo="HarrisonCN/Motionary" data-tag="v18.6.0"');
    expect(h).toContain('data-tag="v18.5.0"');
    expect(h).toContain('草稿已删除');
    expect(h).toContain('已发布');
    expect(h).toContain('现在没有待审的开发日志草稿');
  });
  it('转义；只给 GitHub 链接；仓库错误显示出来', () => {
    const h = devlogHtml(st({ releases: [rel({ tag: '<img src=x onerror=1>', url: 'javascript:alert(1)' })], sources: [{ repo: 'a/b', project: '<b>x</b>', enabled: false, baselineAt: null, lastCheckedAt: null, lastOkAt: null, lastError: 'GitHub 限流了' }] }));
    expect(h).not.toContain('<img');
    expect(h).not.toContain('javascript:');
    expect(h).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(h).toContain('已停用');
    expect(h).toContain('还没检查过');
    expect(h).toContain('GitHub 限流了');
  });
  it('配了 AI / 没配 AI 的说明不同', () => {
    expect(devlogHtml(st({ ai: true }))).toContain('AI 写成中文');
    expect(devlogHtml(st())).toContain('没配 AI');
  });
});

describe('演示 mock', () => {
  it('状态、现在检查、生成草稿都能回答', async () => {
    const api = new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date('2026-12-20T08:00:00Z') });
    const csrf = { 'x-csrf-token': ((await api.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    const s = (await api.handle('GET', '/api/admin/devlog', undefined, csrf)).body as any;
    expect(s.demo).toBe(true);
    expect(s.sources.map((x: any) => x.project)).toEqual(['Motionary', 'Sigilrail']);
    expect(devlogHtml(s)).toContain('演示站');
    expect(((await api.handle('POST', '/api/admin/devlog/sync', {}, csrf)).body as any).sources).toHaveLength(2);
    expect(((await api.handle('POST', '/api/admin/devlog/draft', { repo: 'HarrisonCN/Motionary', tag: 'v18.6.0' }, csrf)).body as any).existing).toBe(true);
  });
});
