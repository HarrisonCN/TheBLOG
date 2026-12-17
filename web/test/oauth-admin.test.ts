// 1.92 后台「已连接的 AI 应用（MCP）」：列表渲染（转义 / 撤销按钮 / 旧 Worker 不显示）+ 演示 mock + 安全记录文案。
import { describe, expect, it } from 'vitest';
import { DemoBackend, memoryKV } from '../src/demo/mock-api';
import { DEMO_PASSWORD } from '../src/demo/seed';
import { grantsHtml } from '../src/admin-security';
import { eventText, WARN } from '../src/security-labels';

const g = (o: Record<string, unknown> = {}) => ({ id: 7, clientName: 'Claude', clientKind: 'dcr' as const, redirectHost: 'claude.ai', scope: 'admin', scopeLabel: '站长（全部工具）', createdAt: 1_790_000_000, lastUsedAt: null, active: true, revokedAt: null, calls: 3, ...o });

describe('grantsHtml', () => {
  it('旧版 Worker（拿不到列表）→ 不显示这一块', () => {
    expect(grantsHtml(null)).toBe('');
  });
  it('有效授权带撤销按钮，名字转义，显示连接地址', () => {
    const h = grantsHtml({ grants: [g({ clientName: '<img src=x onerror=alert(1)>' }), g({ id: 8 })], endpoint: 'https://blog.example/mcp' });
    expect(h).not.toContain('<img');
    expect(h).toContain('&lt;img');
    expect(h).toContain('data-sec="oauth-revoke" data-id="7"');
    expect(h).toContain('data-sec="oauth-revoke-all"');
    expect(h).toContain('https://blog.example/mcp');
  });
  it('没有连接 / 已失效的放进折叠区', () => {
    expect(grantsHtml({ grants: [], endpoint: null })).toContain('还没有连接任何应用');
    const h = grantsHtml({ grants: [g({ active: false, revokedReason: 'refresh_reuse' })], endpoint: null });
    expect(h).toContain('最近断开的 1 个');
    expect(h).toContain('刷新令牌被重复使用');
    expect(h).not.toContain('data-sec="oauth-revoke"');
  });
});

describe('安全记录文案', () => {
  it('oauth 事件有中文说明；重放算警告', () => {
    expect(eventText({ kind: 'oauth_authorized', detail: 'Claude → claude.ai · admin' })).toBe('允许了一个 AI 应用连接（MCP）：Claude → claude.ai · admin');
    expect(eventText({ kind: 'oauth_revoked', detail: '' })).toBe('撤销了 AI 应用的连接');
    expect(WARN.has('oauth_token_reuse')).toBe(true);
  });
});

describe('演示 mock', () => {
  it('列出一条示例授权，撤销后消失', async () => {
    const api = new DemoBackend({ storage: memoryKV(), base: '/TheBLOG/', now: () => new Date('2026-12-17T08:00:00Z') });
    const csrf = { 'x-csrf-token': ((await api.handle('POST', '/api/auth/login', { password: DEMO_PASSWORD })).body as any).csrfToken };
    const l = (await api.handle('GET', '/api/admin/oauth/grants', undefined, csrf)).body as any;
    expect(l.demo).toBe(true);
    expect(l.grants).toHaveLength(1);
    expect(((await api.handle('DELETE', '/api/admin/oauth/grants/1', undefined, csrf)).body as any).revoked).toBe(true);
    expect(((await api.handle('GET', '/api/admin/oauth/grants', undefined, csrf)).body as any).grants).toHaveLength(0);
  });
});
