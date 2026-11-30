/**
 * 1.66：影集照片的内容凭证摘要（cr）——Worker 用与前端同一份 core 校验（essay-core → content-credentials），
 * 经 MCP / REST 写入后原样读回；坏的摘要被拒，问题路径是 essay.photos.N.cr.*。
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { disposeEnv, setupEnv, tool } from './helpers';
import type { Env } from '../src/env';

let env: Env;
beforeAll(async () => {
  env = await setupEnv();
});
afterAll(async () => {
  await tool(env, 'delete_post', { slug: 'cr-essay' }).catch(() => undefined);
  await disposeEnv();
});

const cr = { state: 'valid', issuer: 'C2PA Test Signing Cert', signedAt: '2024-08-06T21:53:37.000Z', app: 'make_test_images 0.33.1', actions: ['opened', 'color_adjustments'], ai: 'none', location: false, checkedAt: '2026-11-30T10:00:00.000Z' };
const photo = { src: 'https://img.example/a.jpg', alt: '海边', caption: '', credit: '', width: 1200, height: 800, exif: { camera: '', lens: '', focal: '', aperture: '', shutter: '', iso: '', date: '' }, notes: null };

describe('影集照片的内容凭证', () => {
  it('MCP create_post 写入带 cr 的影集，get_post 原样读回；不带 cr 的照片没有这个字段', async () => {
    const r = await tool(env, 'create_post', { title: '带凭证的影集', slug: 'cr-essay', kind: 'essay', essay: { layout: 'single', photos: [{ ...photo, cr }, photo] } });
    expect(r.isError, r.content[0]?.text).toBe(false);
    const got = (await tool(env, 'get_post', { slug: 'cr-essay' })).structuredContent;
    expect(got.essay.photos[0].cr).toEqual(cr);
    expect('cr' in got.essay.photos[1]).toBe(false);
  });

  it('坏的摘要被拒：问题路径指到 cr 的字段；原来的影集不变', async () => {
    const r = await tool(env, 'update_post', { slug: 'cr-essay', essay: { layout: 'single', photos: [{ ...photo, cr: { ...cr, state: 'great', issuer: '<script>' } }] } });
    expect(r.isError).toBe(true);
    expect(r.content[0]!.text).toContain('photos.0.cr.state');
    expect(r.content[0]!.text).toContain('photos.0.cr.issuer');
    expect((await tool(env, 'get_post', { slug: 'cr-essay' })).structuredContent.essay.photos[0].cr).toEqual(cr);
  });
});
