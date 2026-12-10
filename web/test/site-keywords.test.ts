// L84 / v1.84.0：⌘K 关键词从首屏的 site-map 搬到懒加载的 site-keywords，释放首屏 JS 预算。
import { describe, expect, it } from 'vitest';
import { paletteEntries, SITE_SECTIONS, type Audience } from '../src/site-map';
import { KEYWORDS } from '../src/site-keywords';

const ADMIN: Audience = { signedIn: true, admin: true } as Audience;

describe('site-keywords（⌘K 关键词懒加载）', () => {
  it('site-map 的条目不再内联 keywords（首屏不带）', () => {
    for (const s of SITE_SECTIONS) for (const en of s.entries) expect((en as { keywords?: string }).keywords, `${s.id}/${en.id}`).toBeUndefined();
  });
  it('每个有页面地址的条目在 KEYWORDS 里都有关键词，且没有多余的键', () => {
    const ids = new Set<string>();
    for (const s of SITE_SECTIONS) for (const en of s.entries) if (en.href && en.listed !== false) ids.add(en.id);
    for (const id of ids) expect(KEYWORDS[id]?.length ?? 0, id).toBeGreaterThan(0);
    const all = new Set(SITE_SECTIONS.flatMap((s) => s.entries.map((e) => e.id)));
    for (const k of Object.keys(KEYWORDS)) expect(all.has(k), k).toBe(true);
  });
  it('paletteEntries 传入 KEYWORDS 时带上关键词，不传时只有路径词', () => {
    const withKw = paletteEntries(ADMIN, KEYWORDS);
    const plain = paletteEntries(ADMIN);
    const a = withKw.find((x) => x.id === 'watchlog')!;
    const b = plain.find((x) => x.id === 'watchlog')!;
    expect(a.keywords).toContain('追剧');
    expect(b.keywords).not.toContain('追剧');
    expect(b.keywords).toContain('watchlog');
  });
});
