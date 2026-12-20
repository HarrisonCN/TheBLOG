// L112 自动开发日志：发布说明解析与草稿生成（@blog/core/devlog-core，worker 定时任务与后台面板共用）。
import { describe, expect, it } from 'vitest';
import {
  acceptAiBody,
  buildDevlog,
  codenameOf,
  componentsIn,
  DEVLOG_DEFAULT_SOURCES,
  devlogSlug,
  isStable,
  normalizeRelease,
  notesFacts,
  parseNotes,
  pickNew,
  previousStable,
  sectionTitleZh,
  versionOf,
  withAiBody,
  zhDate,
  type DevlogRelease,
} from '@blog/core/devlog-core';

const MO = DEVLOG_DEFAULT_SOURCES[0]!;
const SR = DEVLOG_DEFAULT_SOURCES[1]!;
const r = (tag: string, at: string, o: Partial<DevlogRelease> = {}): DevlogRelease => ({ id: 1, tag, name: '', body: '', url: `https://github.com/x/y/releases/tag/${tag}`, publishedAt: at, prerelease: false, draft: false, ...o });

// 和 Motionary 自动生成的发布说明同一个格式（内容是缩写的示例）
const MO_BODY = `Release: builds on 18.5.0 (#256). New widgets only, nothing breaking: no existing component changes behaviour.

### Added
- Field kit: twelve outdoor instruments: \`<mo-compass>\` (bearing slider), \`<mo-barometer>\` (950–1050 hPa)
  and \`<mo-kite>\` (spinbutton).
- Built on the 18 helpers: every pressable part uses \`pressFeel()\`.

### Tests
- \`test/field-kit-18-6.test.ts\`: the arithmetic.

### Size
- Each instrument is its own entry.`;

describe('版本与 slug', () => {
  it('v 前缀去掉；slug 只有小写字母数字和连字符，最长 80', () => {
    expect(versionOf('v18.6.0')).toBe('18.6.0');
    expect(versionOf('release-2')).toBe('release-2');
    expect(devlogSlug('motionary', 'v18.6.0')).toBe('devlog-motionary-18-6-0');
    expect(devlogSlug('Sigil Rail', 'V1.0.0+Build.7')).toBe('devlog-sigil-rail-1-0-0-build-7');
    const long = devlogSlug('p', `v${'1.'.repeat(60)}0`);
    expect(long.length).toBeLessThanOrEqual(80);
    expect(long).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
  it('只认正式版：草稿、预发布、rc / beta 标签都不算', () => {
    expect(isStable(r('v1.0.0', '2026-01-01'))).toBe(true);
    expect(isStable(r('v1.0.0', '2026-01-01', { prerelease: true }))).toBe(false);
    expect(isStable(r('v1.0.0', '2026-01-01', { draft: true }))).toBe(false);
    expect(isStable(r('v18.0.0-rc.4', '2026-01-01'))).toBe(false);
    expect(isStable(r('v2.0.0-beta', '2026-01-01'))).toBe(false);
  });
  it('normalizeRelease：缺 tag_name 的丢掉；CRLF 统一', () => {
    expect(normalizeRelease({ name: 'x' })).toBeNull();
    expect(normalizeRelease({ id: 9, tag_name: 'v1', body: 'a\r\nb', html_url: 'u', published_at: 't', prerelease: true })).toEqual({ id: 9, tag: 'v1', name: '', body: 'a\nb', url: 'u', publishedAt: 't', prerelease: true, draft: false });
  });
});

describe('挑新版本 / 上一版', () => {
  const all = [r('v1.2.0', '2026-12-08'), r('v1.0.0', '2026-12-01'), r('v1.2.0-rc.1', '2026-12-06', { prerelease: true }), r('v1.1.0', '2026-12-05'), r('v1.3.0', '2026-12-19')];
  it('pickNew：没处理过的正式版，从旧到新，限量', () => {
    expect(pickNew(all, new Set(['v1.0.0', 'v1.1.0'])).map((x) => x.tag)).toEqual(['v1.2.0', 'v1.3.0']);
    expect(pickNew(all, new Set(), 2).map((x) => x.tag)).toEqual(['v1.0.0', 'v1.1.0']);
  });
  it('previousStable：跳过预发布', () => {
    expect(previousStable(all, all[0]!)?.tag).toBe('v1.1.0');
    expect(previousStable(all, all[1]!)).toBeNull();
  });
});

describe('发布说明解析', () => {
  it('开头段落 + 小节；列表续行并到上一项；小节名译成中文', () => {
    const p = parseNotes(MO_BODY);
    expect(p.lead).toEqual(['Release: builds on 18.5.0 (#256). New widgets only, nothing breaking: no existing component changes behaviour.']);
    expect(p.sections.map((s) => s.zh)).toEqual(['新增', '测试', '体积']);
    expect(p.sections[0]!.items[0]).toContain('and `<mo-kite>` (spinbutton).');
    expect(sectionTitleZh('Bug fixes')).toBe('修复');
    expect(sectionTitleZh('**Changed**')).toBe('改动');
    expect(sectionTitleZh('Migration notes')).toBe('Migration notes');
  });
  it('没有小节标题时，顶层列表归到「更新」；代码块里的 # 不当标题', () => {
    const p = parseNotes('Staging candidate.\n\n- One\n- Two\n\n```\n# not a heading\n```');
    expect(p.lead).toEqual(['Staging candidate.']);
    expect(p.sections).toEqual([{ title: 'Changes', zh: '更新', items: ['One', 'Two'], text: [] }]);
  });
  it('事实：组件名、有没有不兼容改动、只在 GitHub 发布', () => {
    const f = notesFacts(parseNotes(MO_BODY));
    expect(f).toMatchObject({ breaking: false, noBreaking: true, components: ['mo-compass', 'mo-barometer', 'mo-kite'], added: 2 });
    expect(notesFacts(parseNotes('### Breaking\n- Renamed `x`.')).breaking).toBe(true);
    expect(notesFacts(parseNotes('GitHub-only stable release by maintainer exception.')).githubOnly).toBe(true);
    expect(notesFacts(parseNotes('Just a release.'))).toMatchObject({ breaking: false, noBreaking: false, githubOnly: false });
    expect(componentsIn('<usa-card> and <mo-x> and <mo-x> and <div>')).toEqual(['usa-card', 'mo-x']);
  });
  it('代号：「项目 版本 — 代号」或「项目 版本: 代号」', () => {
    expect(codenameOf('Motionary 18.6.0 — Field kit', 'Motionary', 'v18.6.0')).toBe('Field kit');
    expect(codenameOf('Sigilrail v18.0.0-rc.4 — Independently witnessed execution', 'Sigilrail', 'v18.0.0-rc.4')).toBe('Independently witnessed execution');
    expect(codenameOf('Sigilrail 18.1.0', 'Sigilrail', 'v18.1.0')).toBe('');
    expect(codenameOf('', 'X', 'v1')).toBe('');
  });
  it('日期按上海时间', () => {
    expect(zhDate('2026-12-17T13:18:10Z')).toBe('2026 年 12 月 17 日');
    expect(zhDate('2026-12-31T20:00:00Z')).toBe('2027 年 1 月 1 日');
    expect(zhDate('nope')).toBe('');
  });
});

describe('生成草稿', () => {
  const cur = r('v18.6.0', '2026-12-17T13:18:10Z', { name: 'Motionary 18.6.0 — Field kit', body: MO_BODY, url: 'https://github.com/HarrisonCN/Motionary/releases/tag/v18.6.0' });
  const prev = r('v18.5.0', '2026-12-13T13:58:34Z');
  it('标题、摘要、标签、分类、系列', () => {
    const d = buildDevlog(MO, cur, prev);
    expect(d).toMatchObject({ slug: 'devlog-motionary-18-6-0', title: 'Motionary 18.6.0：Field kit', category: '开发日志', series: '开发日志', tags: MO.tags });
    expect(d.summary).toBe('Motionary 18.6.0「Field kit」在 2026 年 12 月 17 日发布：新增 3 个组件，没有不兼容改动。');
  });
  it('正文：中文开头、组件列表、小节、链接（对比上一版）', () => {
    const md = buildDevlog(MO, cur, prev).contentMd;
    expect(md.startsWith('Motionary 18.6.0 在 2026 年 12 月 17 日发布，接在 18.5.0 之后。这一版的名字叫「Field kit」。没有不兼容的改动')).toBe(true);
    expect(md).toContain('这次新加了 3 个组件：`<mo-compass>`、`<mo-barometer>`、`<mo-kite>`。');
    expect(md).toContain('## 这一版改了什么\n\n### 新增');
    expect(md.indexOf('### 新增')).toBeLessThan(md.indexOf('### 测试'));
    expect(md).toContain('> Release: builds on 18.5.0');
    expect(md).toContain('(https://github.com/HarrisonCN/Motionary/compare/v18.5.0...v18.6.0)');
    expect(md.endsWith('- 仓库：[HarrisonCN/Motionary](https://github.com/HarrisonCN/Motionary)')).toBe(true);
  });
  it('没有代号、没有小节、没有上一版也能生成', () => {
    const d = buildDevlog(SR, r('v18.1.0', '2026-12-07T02:44:09Z', { name: 'Sigilrail 18.1.0', body: 'GitHub-only stable release.\n\nIncludes optional cost attribution.' }), null);
    expect(d.title).toBe('Sigilrail 18.1.0 发布');
    expect(d.summary).toBe('Sigilrail 18.1.0 在 2026 年 12 月 7 日发布。');
    expect(d.contentMd).toContain('这一版只在 GitHub 上发布。');
    expect(d.contentMd).not.toContain('比改了什么');
    expect(buildDevlog(SR, r('v1', ''), null).contentMd).toContain('发布说明是空的');
  });
});

describe('AI 正文', () => {
  const zh = '这一版加了一个新的小组件，修了一个问题。'.repeat(10);
  it('要有足够中文；去掉代码围栏和一级标题；拒绝脚本', () => {
    expect(acceptAiBody('too short')).toBeNull();
    expect(acceptAiBody('a'.repeat(500))).toBeNull();
    expect(acceptAiBody(`${zh}<script>x</script>`)).toBeNull();
    expect(acceptAiBody(`${zh}[x](javascript:alert(1))`)).toBeNull();
    expect(acceptAiBody(`\`\`\`markdown\n# 标题\n\n${zh}\n\`\`\``)).toBe(zh);
  });
  it('withAiBody：正文换成 AI 写的，链接段照样加', () => {
    const d = withAiBody(MO, r('v1.0.0', '2026-12-01T00:00:00Z'), null, zh);
    expect(d.contentMd.startsWith(zh)).toBe(true);
    expect(d.contentMd).toContain('## 链接');
    expect(d.title).toBe('Motionary 1.0.0 发布');
  });
});
