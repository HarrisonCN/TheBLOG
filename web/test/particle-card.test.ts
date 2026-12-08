// @vitest-environment happy-dom
/**
 * L81 / v1.81.0 粒子成员卡片：
 * - halftone 采样纯函数：亮度 → 点半径（暗处点大、亮处点小；深色主题反相）、按网格取平均亮度与颜色；
 * - 动画状态机：idle → scatter → resolve → photo → dissolve → idle（进入 / 离开可在中途反向）；
 * - prefers-reduced-motion / 无 canvas：不做动画，直接显示静态照片；
 * - 成员 avatar 字段校验（站内图片路径或 https、alt 必填、尺寸范围）与列表卡片渲染（普通链接、照片带宽高、AI 生成的虚构头像说明）；
 * - 演示成员都有头像，图片文件存在且 ≤ 40 KB。
 */
import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as P from '../src/particle-card';
import { summarize, validateItem, type Item } from '@blog/core/profiles-core';
import { renderRoute } from '../src/render';
import { seed } from '../src/demo/seed-profiles';

const site = { settings: { siteTitle: 't', siteDescription: '', postsPerPage: 10 }, profile: {}, posts: [], total: 0, tags: [], categories: [] } as never;
const member = (over: Partial<Item> = {}): Item =>
  ({
    slug: 'test-x', title: '测试', summary: '摘要', fictional: true, date: '2026-11-06', status: 'published', name: '测试（虚构）', joined: '2025-03-14', bio: '简介', city: '某地（虚构）',
    stats: [{ posts: 1, answers: 1, accepted: 0, meetups: 0, streak: 0 }], links: [], ...over,
  }) as Item;
const av = { src: '/img/members/test-x.webp', alt: '测试的 AI 生成虚构头像', w: 360, h: 480 };

describe('halftone 采样', () => {
  it('亮度 → 点半径：暗处大、亮处小、单调、不超过半格；深色主题反相', () => {
    const c = 8;
    expect(P.dotRadius(0, c)).toBeCloseTo(c / 2 * P.MAX_FILL, 5);
    expect(P.dotRadius(1, c)).toBe(0);
    let prev = Infinity;
    for (let l = 0; l <= 1.0001; l += 0.1) {
      const r = P.dotRadius(l, c);
      expect(r).toBeLessThanOrEqual(prev);
      expect(r).toBeLessThanOrEqual(c / 2);
      prev = r;
    }
    expect(P.dotRadius(1, c, true)).toBeCloseTo(P.dotRadius(0, c), 5);
    expect(P.dotRadius(0, c, true)).toBe(0);
    expect(P.dotRadius(-1, c)).toBe(P.dotRadius(0, c));
    expect(P.dotRadius(2, c)).toBe(0);
  });
  it('luma 用 Rec.709 权重', () => {
    expect(P.luma(255, 255, 255)).toBeCloseTo(1, 5);
    expect(P.luma(0, 0, 0)).toBe(0);
    expect(P.luma(0, 255, 0)).toBeGreaterThan(P.luma(255, 0, 0));
  });
  it('按网格取平均亮度与颜色', () => {
    // 4×2 像素：左半黑、右半白；格子 2 → 2 个格子
    const w = 4, h = 2;
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = x < 2 ? 0 : 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    const g = P.sampleGrid({ data: d, width: w, height: h }, 2);
    expect(g.cols).toBe(2);
    expect(g.rows).toBe(1);
    expect(g.cells).toHaveLength(2);
    expect(g.cells[0]).toMatchObject({ x: 1, y: 1, l: 0, r: 0, g: 0, b: 0 });
    expect(g.cells[1]!.l).toBeCloseTo(1, 5);
    expect(g.cells[1]).toMatchObject({ r: 255, g: 255, b: 255 });
  });
  it('粒子种子是确定的（同一张卡片每次散开的方向相同）', () => {
    expect(P.seeded(3, 7)).toEqual(P.seeded(3, 7));
    const s = P.seeded(5, 1);
    expect(s.delay).toBeGreaterThanOrEqual(0);
    expect(s.delay).toBeLessThan(1);
    expect(Math.hypot(s.dx, s.dy)).toBeCloseTo(1, 5);
  });
});

describe('动画状态机', () => {
  it('idle → scatter → resolve → photo；离开 → dissolve → idle', () => {
    let s = P.initial();
    expect(P.phaseOf(s)).toBe('idle');
    s = P.onEvent(s, 'enter');
    s = P.advance(s, 50);
    expect(P.phaseOf(s)).toBe('scatter');
    s = P.advance(s, P.DURATION * 0.5);
    expect(P.phaseOf(s)).toBe('resolve');
    s = P.advance(s, P.DURATION);
    expect(s.p).toBe(1);
    expect(P.phaseOf(s)).toBe('photo');
    expect(P.isSettled(s)).toBe(true);
    s = P.onEvent(s, 'leave');
    s = P.advance(s, 50);
    expect(P.phaseOf(s)).toBe('dissolve');
    expect(P.isSettled(s)).toBe(false);
    s = P.advance(s, P.DURATION * 2);
    expect(s.p).toBe(0);
    expect(P.phaseOf(s)).toBe('idle');
  });
  it('中途反向从当前进度继续，不跳变；重复事件幂等', () => {
    let s = P.advance(P.onEvent(P.initial(), 'enter'), P.DURATION * 0.4);
    const mid = s.p;
    s = P.onEvent(s, 'leave');
    expect(s.p).toBe(mid);
    s = P.onEvent(P.onEvent(s, 'enter'), 'enter');
    expect(s.dir).toBe(1);
    expect(P.advance(P.initial(), 1000)).toEqual(P.initial());
  });
  it('每个粒子的局部进度带延迟，最终都到 1', () => {
    expect(P.local(0, 0.5)).toBe(0);
    expect(P.local(1, 0.9)).toBe(1);
    expect(P.local(0.5, 0)).toBeGreaterThan(P.local(0.5, 0.9));
  });
});

describe('触屏点按', () => {
  it('按下时还没显出照片 → 第一次点按只显出照片（即使随后的 focus 已开始过渡）；已显出 → 正常跳转', () => {
    expect(P.tapReveals(P.initial())).toBe(true);
    expect(P.tapReveals(P.advance(P.onEvent(P.initial(), 'leave'), 100))).toBe(true);
    const shown = P.advance(P.onEvent(P.initial(), 'enter'), P.DURATION);
    expect(P.tapReveals(shown)).toBe(false);
    expect(P.tapReveals(P.advance(P.onEvent(P.initial(), 'enter'), 100))).toBe(false);
  });
});

describe('reduced-motion 与降级', () => {
  it('reduced-motion 或没有 canvas 时不动画', () => {
    expect(P.shouldAnimate({ reducedMotion: true, canvas: true })).toBe(false);
    expect(P.shouldAnimate({ reducedMotion: false, canvas: false })).toBe(false);
    expect(P.shouldAnimate({ reducedMotion: false, canvas: true })).toBe(true);
  });
  it('bind：reduced-motion 下不加 canvas、不改卡片，照片保持可见', () => {
    document.body.innerHTML = `<ul><li class="ck-card"><a class="ck-card__a" href="/members/x/"><span class="mb-photo" data-pc><img src="/x.webp" alt="x" width="360" height="480"></span></a></li></ul>`;
    const n = P.bind(document.body, { reducedMotion: true });
    expect(n).toBe(0);
    expect(document.querySelector('canvas')).toBeNull();
    expect(document.querySelector('.mb-photo')!.classList.contains('is-pc')).toBe(false);
  });
});

describe('avatar 字段', () => {
  it('合法头像通过；缺省也通过', () => {
    expect(validateItem(member({ avatar: [av] } as never)).issues).toEqual([]);
    expect(validateItem(member()).issues).toEqual([]);
  });
  it('地址只能是站内 /img/ 图片或 https；alt 必填；尺寸范围；最多一张', () => {
    const p = (a: unknown) => validateItem(member({ avatar: a } as never)).issues.map((i) => i.path);
    expect(p([{ ...av, src: 'javascript:alert(1)' }])).toEqual(['avatar.0.src']);
    expect(p([{ ...av, src: 'http://example.com/a.webp' }])).toEqual(['avatar.0.src']);
    expect(p([{ ...av, src: '/img/../x.webp' }])).toEqual(['avatar.0.src']);
    expect(p([{ ...av, src: '/img/a" onerror="x.webp' }])).toEqual(['avatar.0.src']);
    expect(p([{ ...av, src: 'https://example.com/a.webp' }])).toEqual([]);
    expect(p([{ ...av, alt: '' }])).toEqual(['avatar.0.alt']);
    expect(p([{ ...av, w: 0 }])).toEqual(['avatar.0.w']);
    expect(p([{ ...av, h: 5000 }])).toEqual(['avatar.0.h']);
    expect(p([av, av])).toEqual(['avatar']);
  });
  it('摘要带上头像', () => {
    expect(summarize(member({ avatar: [av] } as never)).avatar).toEqual(av);
    expect(summarize(member()).avatar).toBeUndefined();
  });
});

describe('/members/ 列表卡片', () => {
  it('有头像：普通链接里放照片（宽高、懒加载、alt）、粒子标记、箭头；页面注明 AI 生成的虚构头像', () => {
    const l = renderRoute({ name: 'profiles' } as never, site, { profiles: [summarize(member({ avatar: [av] } as never))] } as never);
    expect(l.main).toMatch(/<a class="ck-card__a"[^>]*href="[^"]*\/members\/test-x\/"><span class="mb-photo" data-pc>/);
    expect(l.main).toContain('<img class="mb-photo__img" src="/img/members/test-x.webp" alt="测试的 AI 生成虚构头像" width="360" height="480" loading="lazy" decoding="async">');
    expect(l.main).toContain('class="mb-go" aria-hidden="true"');
    expect(l.main).toContain('AI 生成的虚构头像');
    expect(l.main).toContain('mb-cards--photo');
  });
  it('没有头像的成员仍是原来的文字卡片', () => {
    const l = renderRoute({ name: 'profiles' } as never, site, { profiles: [summarize(member())] } as never);
    expect(l.main).not.toContain('data-pc');
    expect(l.main).not.toContain('<img');
    expect(l.main).not.toContain('AI 生成的虚构头像');
  });
  it('alt 转义', () => {
    const l = renderRoute({ name: 'profiles' } as never, site, { profiles: [summarize(member({ avatar: [{ ...av, alt: '<b>x</b>' }] } as never))] } as never);
    expect(l.main).toContain('alt="&lt;b&gt;x&lt;/b&gt;"');
  });
});

describe('演示成员头像', () => {
  it('已发布的示例成员都有合法头像，文件存在且 ≤ 40 KB', () => {
    const items = seed('/').items.filter((x) => x.status === 'published');
    expect(items.length).toBeGreaterThanOrEqual(3);
    for (const it of items) {
      expect(validateItem(it).issues).toEqual([]);
      const a = (it as Item & { avatar?: (typeof av)[] }).avatar?.[0];
      expect(a, it.slug).toBeTruthy();
      expect(a!.alt).toContain('AI 生成');
      const f = join(__dirname, '../public', a!.src);
      expect(existsSync(f), f).toBe(true);
      expect(statSync(f).size).toBeLessThanOrEqual(40 * 1024);
    }
  });
});
