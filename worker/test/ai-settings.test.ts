/**
 * 1.65：站点设置里的 AI 爬虫策略（ai：train / answer / llmsTxt）——默认值、旧数据补齐、部分更新、校验，
 * REST 与 MCP update_settings 走同一份逻辑；公开的 /api/settings 带上它（预渲染据此写 robots.txt / llms.txt）。
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN_PASSWORD, call, disposeEnv, setupEnv, tool } from './helpers';
import type { Env } from '../src/env';
import { getSettings } from '../src/service';

let env: Env;
beforeAll(async () => {
  env = await setupEnv();
});
afterAll(async () => {
  await tool(env, 'update_settings', { ai: { train: false, answer: true, llmsTxt: true } }).catch(() => undefined);
  await disposeEnv();
});

async function login() {
  const r = await call(env, '/api/auth/login', { body: { password: ADMIN_PASSWORD } });
  const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0]!;
  const { csrfToken } = (await r.json()) as { csrfToken: string };
  return { cookie, csrf: csrfToken };
}

describe('AI 爬虫策略设置', () => {
  it('默认：不允许训练、允许问答、生成 llms.txt；公开的 /api/settings 带上它', async () => {
    const pub = (await (await call(env, '/api/settings')).json()) as any;
    expect(pub.ai).toEqual({ train: false, answer: true, llmsTxt: true });
  });

  it('旧数据：存的设置里没有 ai、或 ai 只有部分键，读出来都补上默认值', async () => {
    await getSettings(env); // 确保有默认行
    const row = await env.DB.prepare('SELECT data FROM settings WHERE id = 1').first<{ data: string }>();
    const base = row ? JSON.parse(row.data) : {};
    const put = (data: unknown) => env.DB.prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data').bind(JSON.stringify(data)).run();
    const { ai: _drop, ...noAi } = base;
    await put(noAi);
    expect((await getSettings(env)).ai).toEqual({ train: false, answer: true, llmsTxt: true });
    await put({ ...noAi, ai: { train: true } });
    expect((await getSettings(env)).ai).toEqual({ train: true, answer: true, llmsTxt: true });
    await put({ ...noAi, ai: { train: false, answer: true, llmsTxt: true } });
  });

  it('REST：部分更新只改给出的键，其他设置不变；类型不对 400', async () => {
    const { cookie, csrf } = await login();
    const before = (await getSettings(env)).siteTitle;
    const r = await call(env, '/api/admin/settings', { method: 'PUT', cookie, csrf, body: { ai: { train: true } } });
    expect(r.status).toBe(200);
    const s = (await r.json()) as any;
    expect(s.ai).toEqual({ train: true, answer: true, llmsTxt: true });
    expect(s.siteTitle).toBe(before);
    expect((await call(env, '/api/admin/settings', { method: 'PUT', cookie, csrf, body: { ai: { answer: 'no' } } })).status).toBe(400);
  });

  it('MCP update_settings / get_settings 读写同一份', async () => {
    const r = await tool(env, 'update_settings', { ai: { answer: false, llmsTxt: false } });
    expect(r.isError).toBe(false);
    expect(r.structuredContent.ai).toEqual({ train: true, answer: false, llmsTxt: false });
    expect((await tool(env, 'get_settings')).structuredContent.ai).toEqual({ train: true, answer: false, llmsTxt: false });
  });
});
