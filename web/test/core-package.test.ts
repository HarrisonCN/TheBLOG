/**
 * 1.61：web 与 worker 共用的纯函数核心只有一份——packages/core（@blog/core）。
 * 以前 50 个文件在 web/src 与 worker/src 各存一份，靠 47 处「逐字相同」断言守着；现在守住的是：
 * - web/src、worker/src 里不再出现与 packages/core/src 同名的副本；
 * - web、worker（含测试与演示 mock）只通过 @blog/core/<模块> 引用这些文件，不再写相对路径；
 * - packages/core 只引用包内文件（不引第三方包、不跳出包目录），保持零依赖、两边都能跑；
 * - @blog/core 的版本与根 package.json 一致（scripts/changelog.mjs --check 也查）。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const CORE = join(ROOT, 'packages/core/src');

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : tsFiles(p);
    return /\.(ts|mjs)$/.test(d.name) ? [p] : [];
  });
}

const coreModules = readdirSync(CORE)
  .filter((f) => f.endsWith('.ts'))
  .map((f) => f.replace(/\.ts$/, ''));

describe('共享核心包 @blog/core（1.61）', () => {
  it("packages/core/src 有全部共用模块（1.61 的 50 个 + 1.63 的 content-sections + 1.64 的 content-templates、mcp-app-preview + 1.65 的 ai-policy、ai-files、content-labels + 1.66 的 content-credentials、c2pa-read + 1.67 的 profiles-core + 1.68 的 weekly-core + 1.69 的 bookmarks-core + 1.70 的 treehole-core + 1.71 的 swap-core + 1.72 的 life-core + 1.73 的 guidelines-core + 1.74 的 habits-core + 1.75 的 wiki-core + 1.76 的 local-core + 1.77 的 prompts-core + 1.78 的 lists-core + 1.79 的 capsule-core + 1.80 的 explore-core + 1.82 的 penpals-core + 1.83 的 watchlog-core + 1.84 的 squads-core + 1.85 的 wishes-core + 1.86 的 study-core + 1.87 的 quiz-core + 1.88 的 debate-core + 1.89 的 welcome-core + 1.90 的 year-core + 1.91 的 festival-core + 1.96 的 bookdrift-core + 1.97 的 shopnotes-core + 1.98 的 retro-core + 1.99 的 howto-core + 1.100 的 milestones-core + 1.101 的 studybuddy-core + 1.102 的 playlists-core + 1.103 的 trips-core + 1.104 的 fitness-core + 1.105 的 pets-core + 1.106 的 poems-core + 1.107 的 volunteer-core + 1.108 的 careers-core + 1.109 的 pickup-core + 1.110 的 foryou-core + 1.112 的 devlog-core + 1.114 的 snippets-core + 1.115 的 til-core + 1.116 的 uses-core + 1.117 的 postmortems-core + 1.118 的 goodfirst-core + 1.119 的 papers-core）", () => {
    expect(coreModules.length).toBe(106); // 1.119 papers-core；1.118 goodfirst-core；1.117 postmortems-core；1.116 uses-core；1.115 til-core；1.114 snippets-core；1.112 devlog-core（自动开发日志草稿）；首屏瘦身 music-keys（OPEN_KEY）、text-stats（textStats / splitChunks）；1.110 foryou-core；1.109 pickup-core；1.108 careers-core；1.107 volunteer-core；1.106 poems-core；1.105 pets-core；1.104 fitness-core；1.103 trips-core；1.102 playlists-core；1.101 studybuddy-core；1.100 milestones-core；1.99 howto-core；1.98 retro-core；1.97 shopnotes-core；1.96 bookdrift-core；1.91 festival-core（节日日历与农历换算）；1.90 year-core；1.89 welcome-core；1.88 debate-core；1.87 quiz-core；1.86 study-core；1.85 wishes-core；1.84 squads-core；1.83 watchlog-core；1.82 penpals-core；1.80 explore-core；1.79 capsule-core；1.78 lists-core；1.77 prompts-core；1.76 local-core；1.75 wiki-core；1.74 habits-core；1.73 guidelines-core；1.72 life-core；1.71 swap-core；1.70 treehole-core；1.69 bookmarks-core；1.68 weekly-core；1.67 profiles-core（成员主页与成就）；1.63 content-sections；1.64 content-templates（从 web 移来，MCP 技能说明也用）、mcp-app-preview（MCP Apps 视图）；1.65 ai-policy（设置类型与默认值）、ai-files（robots / llms.txt / Markdown 副本）、content-labels（字段中文名，从 content-form 移来）；1.66 content-credentials（内容凭证摘要的校验与说明）、c2pa-read（上传时的嗅探与 manifest 摘要，按需加载）
    for (const m of ['content-kit', 'glossary-core', 'security-core', 'exif', 'note-style', 'badge-design']) expect(coreModules).toContain(m);
  });

  it('web/src、worker/src 里没有与 packages/core 同名的副本', () => {
    const dupes = ['web/src', 'worker/src']
      .flatMap((d) => tsFiles(join(ROOT, d)))
      .filter((f) => coreModules.includes(f.split('/').pop()!.replace(/\.ts$/, '')))
      .map((f) => relative(ROOT, f));
    expect(dupes).toEqual([]);
  });

  it('web、worker（源码、测试、演示 mock、脚本）只通过 @blog/core/<模块> 引用这些文件', () => {
    const alt = coreModules.map((m) => m.replace(/[-]/g, '\\-')).join('|');
    const rel = new RegExp(`(?:from\\s+|import\\s*\\(\\s*|import\\s+)['"\`]\\.{1,2}/(?:[\\w.-]+/)*(?:${alt})(?:\\.ts|\\.js)?['"\`]`);
    const bad = ['web/src', 'web/test', 'web/scripts', 'worker/src', 'worker/test', 'scripts']
      .flatMap((d) => tsFiles(join(ROOT, d)))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (rel.test(l) ? [`${relative(ROOT, f)}:${i + 1}`] : [])));
    expect(bad).toEqual([]);
  });

  it('packages/core 只引用包内文件（零依赖，不跳出包目录）', () => {
    const bad = tsFiles(CORE).flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]!).filter((s) => !/^\.\/[\w.-]+$/.test(s)).map((s) => `${relative(ROOT, f)}: ${s}`),
    );
    expect(bad).toEqual([]);
  });

  it('@blog/core 的版本与根 package.json 一致', () => {
    const v = (p: string) => (JSON.parse(readFileSync(join(ROOT, p), 'utf8')) as { version: string }).version;
    expect(v('packages/core/package.json')).toBe(v('package.json'));
  });
});
