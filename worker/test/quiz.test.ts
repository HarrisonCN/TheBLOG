// L87 趣味测验：Worker 与前端共用 quiz-core 与 content-kit；GET /api/quiz(/:slug) 只给已发布（发布日期倒序），摘要有题数没有题目、详情有题目；
// 草稿只有后台；站长 PUT / DELETE /api/admin/quiz/:slug（字段表校验 + 答案序号在选项内 + 地址一致）。
// D1 迁移 0069_quiz.sql 由 miniflare 执行；正式库迁移 = SKIPPED-verifiable。
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { call, disposeEnv, login, setupEnv } from './helpers';
import type { Env } from '../src/env';

let env: Env;
let admin: { cookie: string; csrf: string };
beforeAll(async () => {
  env = await setupEnv({});
  admin = await login(env, '10.87.0.1');
});
afterAll(async () => {
  await disposeEnv();
});

const mk = (slug: string, date: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: '日常小测',
  summary: '简介 & <b>',
  fictional: true,
  date,
  status: 'published',
  author: '松子',
  topic: 'science',
  intro: '两道题。',
  questions: [
    { q: '水沸腾大约几度？', options: ['50', '100'], answer: 1, why: '约 100 度。' },
    { q: '第二题', options: ['甲', '乙', '丙'], answer: 0, why: '因为甲。' },
  ],
  ...over,
});
const J = async (r: Response) => (await r.json()) as any;
const put = (slug: string, body: unknown, auth = true) => call(env, `/api/admin/quiz/${slug}`, { method: 'PUT', body, ...(auth ? { cookie: admin.cookie, csrf: admin.csrf } : {}) });

describe('/api/quiz', () => {
  it('空库：列表为空，详情 404', async () => {
    expect((await J(await call(env, '/api/quiz'))).quizzes).toEqual([]);
    expect((await call(env, '/api/quiz/nope')).status).toBe(404);
  });
  it('站长写入：匿名 401、不带 CSRF 403、未标虚构 400、答案越界 400、重复选项 400、地址不一致 400', async () => {
    expect((await put('s-a', mk('s-a', '2020-01-01'), false)).status).toBe(401);
    expect((await call(env, '/api/admin/quiz/s-a', { method: 'PUT', body: mk('s-a', '2020-01-01'), cookie: admin.cookie })).status).toBe(403);
    const r = await put('s-a', mk('s-a', '2020-01-01', { fictional: false }));
    expect(r.status).toBe(400);
    expect(JSON.stringify(await J(r))).toContain('fictional');
    const r2 = await put('s-a', mk('s-a', '2020-01-01', { questions: [{ q: 'x', options: ['a', 'b'], answer: 2, why: 'y' }] }));
    expect(r2.status).toBe(400);
    expect(JSON.stringify(await J(r2))).toContain('questions.0.answer');
    const r3 = await put('s-a', mk('s-a', '2020-01-01', { questions: [{ q: 'x', options: ['a', 'a', 'b'], answer: 1, why: 'y' }] }));
    expect(r3.status).toBe(400);
    expect(JSON.stringify(await J(r3))).toContain('questions.0.options');
    expect((await put('s-a', mk('s-b', '2020-01-01'))).status).toBe(400);
  });
  it('公开接口：已发布的摘要有题数没有题目、详情有；草稿只有后台', async () => {
    expect((await put('s-one', mk('s-one', '2020-01-01'))).status).toBe(200);
    expect((await put('s-two', mk('s-two', '2020-02-01', { topic: 'tech' }))).status).toBe(200);
    expect((await put('s-draft', mk('s-draft', '2020-03-01', { status: 'draft' }))).status).toBe(200);
    const l = await J(await call(env, '/api/quiz'));
    expect(l.quizzes.map((x: any) => `${x.slug}:${x.topic}:${x.count}`)).toEqual(['s-two:tech:2', 's-one:science:2']);
    expect(JSON.stringify(l)).not.toContain('水沸腾');
    const one = await J(await call(env, '/api/quiz/s-one'));
    expect(one.quiz).toMatchObject({ fictional: true, summary: '简介 & <b>' });
    expect(one.quiz.questions).toHaveLength(2);
    expect((await call(env, '/api/quiz/s-draft')).status).toBe(404);
    const a = await J(await call(env, '/api/admin/quiz', { cookie: admin.cookie }));
    expect(a.quizzes.map((x: any) => `${x.slug}:${x.status}`)).toEqual(['s-draft:draft', 's-two:published', 's-one:published']);
    expect((await J(await call(env, '/api/admin/quiz/s-draft', { cookie: admin.cookie }))).quiz.slug).toBe('s-draft');
  });
  it('删除', async () => {
    expect((await call(env, '/api/admin/quiz/s-one', { method: 'DELETE', cookie: admin.cookie, csrf: admin.csrf })).status).toBe(200);
    expect((await call(env, '/api/quiz/s-one')).status).toBe(404);
  });
});
