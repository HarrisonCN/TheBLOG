/**
 * 1.60：parseRoute 需要的 slug 正则。各 *-core.ts 里有同样的定义（web 与 worker 逐字相同），这里单独放一份，
 * 让 render.ts 不必为了一个正则把整个 core 模块打进首屏。test/route-views.test.ts 校验两边逐一相同。
 */
import type { ViewKey } from './route-views';

/** 大多数内容栏目：小写字母数字与连字符，1–60 个字符，不以连字符开头结尾。 */
export const ITEM_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
/** 杂志、视频与声音、展厅：1–40 个字符。 */
export const SHORT_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
/** 照片日历：YYYY-MM。 */
export const MONTH_SLUG_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export const ROUTE_SLUG = {
  magazine: SHORT_SLUG_RE,
  av: SHORT_SLUG_RE,
  hall: SHORT_SLUG_RE,
  glossary: ITEM_SLUG_RE,
  retouch: ITEM_SLUG_RE,
  checklist: ITEM_SLUG_RE,
  calendar: MONTH_SLUG_RE,
  course: ITEM_SLUG_RE,
  critique: ITEM_SLUG_RE,
  walk: ITEM_SLUG_RE,
  color: ITEM_SLUG_RE,
  interview: ITEM_SLUG_RE,
  challenge: ITEM_SLUG_RE,
  film: ITEM_SLUG_RE,
  composition: ITEM_SLUG_RE,
  call: ITEM_SLUG_RE,
  behind: ITEM_SLUG_RE,
  portfolio: ITEM_SLUG_RE,
  circles: ITEM_SLUG_RE,
  qa: ITEM_SLUG_RE,
  polls: ITEM_SLUG_RE,
  activity: ITEM_SLUG_RE,
  relay: ITEM_SLUG_RE,
  meetups: ITEM_SLUG_RE,
  bookclub: ITEM_SLUG_RE,
  threads: ITEM_SLUG_RE,
  profiles: ITEM_SLUG_RE,
  weekly: ITEM_SLUG_RE,
  bookmarks: ITEM_SLUG_RE,
  treehole: ITEM_SLUG_RE,
  swap: ITEM_SLUG_RE,
  life: ITEM_SLUG_RE,
  guidelines: ITEM_SLUG_RE,
  habits: ITEM_SLUG_RE,
  wiki: ITEM_SLUG_RE,
  local: ITEM_SLUG_RE,
  prompts: ITEM_SLUG_RE,
  lists: ITEM_SLUG_RE,
  capsule: ITEM_SLUG_RE,
  explore: ITEM_SLUG_RE,
  penpals: ITEM_SLUG_RE,
  watchlog: ITEM_SLUG_RE,
  squads: ITEM_SLUG_RE,
  wishes: ITEM_SLUG_RE,
  study: ITEM_SLUG_RE,
  quiz: ITEM_SLUG_RE,
  debate: ITEM_SLUG_RE,
  welcome: ITEM_SLUG_RE,
  year: ITEM_SLUG_RE,
  bookdrift: ITEM_SLUG_RE,
  shopnotes: ITEM_SLUG_RE,
  retro: ITEM_SLUG_RE,
  howto: ITEM_SLUG_RE,
  milestones: ITEM_SLUG_RE,
  studybuddy: ITEM_SLUG_RE,
  playlists: ITEM_SLUG_RE,
  trips: ITEM_SLUG_RE,
  fitness: ITEM_SLUG_RE,
  pets: ITEM_SLUG_RE,
  poems: ITEM_SLUG_RE,
  volunteer: ITEM_SLUG_RE,
  careers: ITEM_SLUG_RE,
  pickup: ITEM_SLUG_RE,
  snippets: ITEM_SLUG_RE,
} satisfies Record<ViewKey, RegExp>;
