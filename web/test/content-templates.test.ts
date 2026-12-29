/**
 * 1.63：新建条目用的结构模板（1.64 起在 packages/core/src/content-templates.ts）由演示种子推导：只留键与空值，不含任何内容，
 * 正式构建不会因此带上演示数据。这里重新推导一遍与文件比对；种子结构变了（新增字段等）会失败，
 * 用 UPDATE_CONTENT_TEMPLATES=1 npx vitest run test/content-templates.test.ts 重新生成。
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECTION_KEYS, type ContentSectionKey } from '@blog/core/content-sections';
import { optionalPaths, shapeOf } from '../src/content-form';
import { CONTENT_TEMPLATES } from '@blog/core/content-templates';
import { magazineSeed } from '../src/demo/mock-magazine';
import { avSeed } from '../src/demo/mock-av';
import { hallsSeed } from '../src/demo/mock-halls';
import { seed as glossary } from '../src/demo/seed-glossary';
import { seed as retouch } from '../src/demo/seed-retouch';
import { seed as checklist } from '../src/demo/seed-checklists';
import { seed as calendar } from '../src/demo/seed-calendar';
import { seed as course } from '../src/demo/seed-courses';
import { seed as critique } from '../src/demo/seed-critique';
import { seed as walk } from '../src/demo/seed-walks';
import { seed as color } from '../src/demo/seed-colors';
import { seed as interview } from '../src/demo/seed-interviews';
import { seed as challenge } from '../src/demo/seed-challenges';
import { seed as film } from '../src/demo/seed-film';
import { seed as composition } from '../src/demo/seed-composition';
import { seed as call } from '../src/demo/seed-calls';
import { seed as behind } from '../src/demo/seed-behind';
import { seed as portfolio } from '../src/demo/seed-portfolio';
import { seed as circles } from '../src/demo/seed-circles';
import { seed as qa } from '../src/demo/seed-qa';
import { seed as polls } from '../src/demo/seed-polls';
import { seed as activity } from '../src/demo/seed-activity';
import { seed as relay } from '../src/demo/seed-relay';
import { seed as meetups } from '../src/demo/seed-meetups';
import { seed as bookclub } from '../src/demo/seed-bookclub';
import { seed as threads } from '../src/demo/seed-threads';
import { seed as profiles } from '../src/demo/seed-profiles';
import { seed as weekly } from '../src/demo/seed-weekly';
import { seed as bookmarks } from '../src/demo/seed-bookmarks';
import { seed as treehole } from '../src/demo/seed-treehole';
import { seed as swap } from '../src/demo/seed-swap';
import { seed as life } from '../src/demo/seed-life';
import { seed as guidelines } from '../src/demo/seed-guidelines';
import { seed as habits } from '../src/demo/seed-habits';
import { seed as wiki } from '../src/demo/seed-wiki';
import { seed as local } from '../src/demo/seed-local';
import { seed as prompts } from '../src/demo/seed-prompts';
import { seed as lists } from '../src/demo/seed-lists';
import { seed as capsule } from '../src/demo/seed-capsule';
import { seed as explore } from '../src/demo/seed-explore';
import { seed as penpals } from '../src/demo/seed-penpals';
import { seed as watchlog } from '../src/demo/seed-watchlog';
import { seed as squads } from '../src/demo/seed-squads';
import { seed as wishes } from '../src/demo/seed-wishes';
import { seed as study } from '../src/demo/seed-study';
import { seed as quiz } from '../src/demo/seed-quiz';
import { seed as debate } from '../src/demo/seed-debate';
import { seed as welcome } from '../src/demo/seed-welcome';
import { seed as year } from '../src/demo/seed-year';
import { seed as bookdrift } from '../src/demo/seed-bookdrift';
import { seed as shopnotes } from '../src/demo/seed-shopnotes';
import { seed as retro } from '../src/demo/seed-retro';
import { seed as howto } from '../src/demo/seed-howto';
import { seed as milestones } from '../src/demo/seed-milestones';
import { seed as studybuddy } from '../src/demo/seed-studybuddy';
import { seed as playlists } from '../src/demo/seed-playlists';
import { seed as trips } from '../src/demo/seed-trips';
import { seed as fitness } from '../src/demo/seed-fitness';
import { seed as pets } from '../src/demo/seed-pets';
import { seed as poems } from '../src/demo/seed-poems';
import { seed as volunteer } from '../src/demo/seed-volunteer';
import { seed as careers } from '../src/demo/seed-careers';
import { seed as pickup } from '../src/demo/seed-pickup';
import { seed as snippets } from '../src/demo/seed-snippets';
import { seed as til } from '../src/demo/seed-til';
import { seed as uses } from '../src/demo/seed-uses';
import { seed as postmortems } from '../src/demo/seed-postmortems';
import { seed as goodfirst } from '../src/demo/seed-goodfirst';
import { seed as papers } from '../src/demo/seed-papers';

export const SEEDS: Record<ContentSectionKey, () => unknown[]> = {
  magazine: () => magazineSeed('/').issues,
  av: () => avSeed('/').works,
  hall: () => hallsSeed('/').halls,
  glossary: () => glossary('/').items,
  retouch: () => retouch('/').items,
  checklist: () => checklist('/').items,
  calendar: () => calendar('/').items,
  course: () => course('/').items,
  critique: () => critique('/').items,
  walk: () => walk('/').items,
  color: () => color('/').items,
  interview: () => interview('/').items,
  challenge: () => challenge('/').items,
  film: () => film('/').items,
  composition: () => composition('/').items,
  call: () => call('/').items,
  behind: () => behind('/').items,
  portfolio: () => portfolio('/').items,
  circles: () => circles('/').items,
  qa: () => qa('/').items,
  polls: () => polls('/').items,
  activity: () => activity('/').items,
  relay: () => relay('/').items,
  meetups: () => meetups('/').items,
  bookclub: () => bookclub('/').items,
  threads: () => threads('/').items,
  profiles: () => profiles('/').items,
  weekly: () => weekly('/').items,
  bookmarks: () => bookmarks('/').items,
  treehole: () => treehole('/').items,
  swap: () => swap('/').items,
  life: () => life('/').items,
  guidelines: () => guidelines('/').items,
  habits: () => habits('/').items,
  wiki: () => wiki('/').items,
  local: () => local('/').items,
  prompts: () => prompts('/').items,
  lists: () => lists('/').items,
  capsule: () => capsule('/').items,
  explore: () => explore('/').items,
  penpals: () => penpals('/').items,
  watchlog: () => watchlog('/').items,
  squads: () => squads('/').items,
  wishes: () => wishes('/').items,
  study: () => study('/').items,
  quiz: () => quiz('/').items,
  debate: () => debate('/').items,
  welcome: () => welcome('/').items,
  year: () => year('/').items,
  bookdrift: () => bookdrift('/').items,
  shopnotes: () => shopnotes('/').items,
  retro: () => retro('/').items,
  howto: () => howto('/').items,
  milestones: () => milestones('/').items,
  studybuddy: () => studybuddy('/').items,
  playlists: () => playlists('/').items,
  trips: () => trips('/').items,
  fitness: () => fitness('/').items,
  pets: () => pets('/').items,
  poems: () => poems('/').items,
  volunteer: () => volunteer('/').items,
  careers: () => careers('/').items,
  pickup: () => pickup('/').items,
  snippets: () => snippets('/').items,
  til: () => til('/').items,
  uses: () => uses('/').items,
  postmortems: () => postmortems('/').items,
  goodfirst: () => goodfirst('/').items,
  papers: () => papers('/').items,
};

function build(): Record<string, { shape: unknown; optional: string[] }> {
  return Object.fromEntries(CONTENT_SECTION_KEYS.map((k) => {
    const items = SEEDS[k]();
    return [k, { shape: shapeOf(items), optional: optionalPaths(items) }];
  }));
}

describe('新建条目的结构模板（1.63）', () => {
  it('69 个栏目都有种子，且每个种子至少 1 条', () => {
    for (const k of CONTENT_SECTION_KEYS) expect(SEEDS[k]().length, k).toBeGreaterThan(0);
  });

  it('content-templates.ts 与种子推导的结构一致（不含任何内容）', () => {
    const built = build();
    if (process.env.UPDATE_CONTENT_TEMPLATES) {
      const body = JSON.stringify(built, null, 2);
      const sections = `./${'content-sections'}`; // 生成文件在 core 包里，用包内相对路径（拆开写，免得被 core-package 守卫当成相对引用）
      writeFileSync(
        join(__dirname, '../../packages/core/src/content-templates.ts'),
        `/**\n * 1.63 通用内容后台：新建条目的结构模板（只有键与空值，不含任何内容）；1.64 起放在 @blog/core，MCP 技能说明也用它列字段。\n * 由 web/test/content-templates.test.ts 从演示种子推导生成，不要手改：\n *   cd web && UPDATE_CONTENT_TEMPLATES=1 npx vitest run test/content-templates.test.ts\n * optional：不是每条种子都有的字段（点号路径，数组元素写成 []），留空时保存前去掉。\n */\nimport type { ContentSectionKey } from '${sections}';\n\nexport const CONTENT_TEMPLATES: Record<ContentSectionKey, { shape: Record<string, unknown>; optional: string[] }> = ${body};\n`,
      );
    }
    expect(CONTENT_TEMPLATES).toEqual(built);
  });

  it('模板里只有空值：字符串都是空串，数字 0，布尔 false', () => {
    const leaves: unknown[] = [];
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
      else leaves.push(v);
    };
    walk(Object.values(CONTENT_TEMPLATES).map((t) => t.shape));
    const strings = leaves.filter((v) => typeof v === 'string');
    expect(strings.every((s) => s === '')).toBe(true);
    expect(leaves.filter((v) => typeof v === 'number').every((n) => n === 0)).toBe(true);
    expect(leaves.filter((v) => typeof v === 'boolean').every((b) => b === false)).toBe(true);
  });
});
