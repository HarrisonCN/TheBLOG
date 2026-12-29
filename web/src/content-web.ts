/**
 * 1.63 通用内容后台：26 个内容栏目在前端的登记表（文件名不能与 @blog/core/content-sections 同名，见 core-package.test.ts）。
 * 栏目元数据（名称、站长接口、返回字段名）来自 @blog/core/content-sections（与 worker / MCP 同一份）；
 * 这里补上前端需要的：详情页路由（预览用懒加载视图渲染）、校验函数（与 worker 同一份 core，按需加载）、
 * content-kit 字段表（1.51 起的 8 个栏目，后台按它生成更精确的表单）。全部按需 import，不进后台首屏。
 */
import { CONTENT_SECTIONS, type ContentSectionKey } from '@blog/core/content-sections';
import type { Schema } from '@blog/core/content-kit';
import type { Route } from './render';

export interface ContentIssue {
  path: string;
  message: string;
}
export type ContentItem = Record<string, unknown>;
export type Validator = (input: unknown, known: string[]) => { item?: ContentItem; issues: ContentIssue[] };

type StdCore = { validateItem: (input: unknown, known?: string[]) => { item?: unknown; issues: ContentIssue[] } };
const std = (load: () => Promise<unknown>) => async (): Promise<Validator> => {
  const m = (await load()) as StdCore;
  return (input, known) => {
    const r = m.validateItem(input, known);
    return { item: r.item as ContentItem | undefined, issues: r.issues };
  };
};
const withSchema = (load: () => Promise<unknown>) => async (): Promise<Schema> => ((await load()) as { SCHEMA: Schema }).SCHEMA;

export interface ContentSectionWeb {
  /** 详情页路由名（预览：await loadRouteView → renderRoute） */
  detail: Route['name'];
  validator: () => Promise<Validator>;
  schema?: () => Promise<Schema>;
}

const core = {
  glossary: () => import('@blog/core/glossary-core'),
  retouch: () => import('@blog/core/retouch-core'),
  checklist: () => import('@blog/core/checklist-core'),
  calendar: () => import('@blog/core/calendar-core'),
  course: () => import('@blog/core/course-core'),
  critique: () => import('@blog/core/critique-core'),
  walk: () => import('@blog/core/walk-core'),
  color: () => import('@blog/core/color-core'),
  interview: () => import('@blog/core/interview-core'),
  challenge: () => import('@blog/core/challenge-core'),
  film: () => import('@blog/core/film-core'),
  composition: () => import('@blog/core/composition-core'),
  call: () => import('@blog/core/call-core'),
  behind: () => import('@blog/core/behind-core'),
  portfolio: () => import('@blog/core/portfolio-core'),
  circles: () => import('@blog/core/circles-core'),
  qa: () => import('@blog/core/qa-core'),
  polls: () => import('@blog/core/polls-core'),
  activity: () => import('@blog/core/activity-core'),
  relay: () => import('@blog/core/relay-core'),
  meetups: () => import('@blog/core/meetups-core'),
  bookclub: () => import('@blog/core/bookclub-core'),
  threads: () => import('@blog/core/threads-core'),
  profiles: () => import('@blog/core/profiles-core'),
  weekly: () => import('@blog/core/weekly-core'),
  bookmarks: () => import('@blog/core/bookmarks-core'),
  treehole: () => import('@blog/core/treehole-core'),
  swap: () => import('@blog/core/swap-core'),
  life: () => import('@blog/core/life-core'),
  guidelines: () => import('@blog/core/guidelines-core'),
  habits: () => import('@blog/core/habits-core'),
  wiki: () => import('@blog/core/wiki-core'),
  local: () => import('@blog/core/local-core'),
  prompts: () => import('@blog/core/prompts-core'),
  lists: () => import('@blog/core/lists-core'),
  capsule: () => import('@blog/core/capsule-core'),
  explore: () => import('@blog/core/explore-core'),
  penpals: () => import('@blog/core/penpals-core'),
  watchlog: () => import('@blog/core/watchlog-core'),
  squads: () => import('@blog/core/squads-core'),
  wishes: () => import('@blog/core/wishes-core'),
  study: () => import('@blog/core/study-core'),
  quiz: () => import('@blog/core/quiz-core'),
  debate: () => import('@blog/core/debate-core'),
  welcome: () => import('@blog/core/welcome-core'),
  year: () => import('@blog/core/year-core'),
  bookdrift: () => import('@blog/core/bookdrift-core'),
  shopnotes: () => import('@blog/core/shopnotes-core'),
  retro: () => import('@blog/core/retro-core'),
  howto: () => import('@blog/core/howto-core'),
  milestones: () => import('@blog/core/milestones-core'),
  studybuddy: () => import('@blog/core/studybuddy-core'),
  playlists: () => import('@blog/core/playlists-core'),
  trips: () => import('@blog/core/trips-core'),
  fitness: () => import('@blog/core/fitness-core'),
  pets: () => import('@blog/core/pets-core'),
  poems: () => import('@blog/core/poems-core'),
  volunteer: () => import('@blog/core/volunteer-core'),
  careers: () => import('@blog/core/careers-core'),
  pickup: () => import('@blog/core/pickup-core'),
  snippets: () => import('@blog/core/snippets-core'),
  til: () => import('@blog/core/til-core'),
  uses: () => import('@blog/core/uses-core'),
  postmortems: () => import('@blog/core/postmortems-core'),
  goodfirst: () => import('@blog/core/goodfirst-core'),
  papers: () => import('@blog/core/papers-core'),
};

export const CONTENT_WEB: Record<ContentSectionKey, ContentSectionWeb> = {
  magazine: {
    detail: 'issue',
    validator: async () => {
      const { validateIssue } = await import('@blog/core/magazine-core');
      return (input) => {
        const r = validateIssue(input);
        return { item: (r.issue ?? undefined) as ContentItem | undefined, issues: r.issues };
      };
    },
  },
  av: {
    detail: 'av',
    validator: async () => {
      const { validateAvWork } = await import('@blog/core/media-core');
      return (input) => {
        const r = validateAvWork(input);
        return { item: (r.work ?? undefined) as ContentItem | undefined, issues: r.issues };
      };
    },
  },
  hall: {
    detail: 'hall',
    validator: async () => {
      const { validateHall } = await import('@blog/core/gallery-core');
      return (input) => {
        const r = validateHall(input);
        return { item: (r.hall ?? undefined) as ContentItem | undefined, issues: r.issues };
      };
    },
  },
  glossary: { detail: 'term', validator: std(core.glossary) },
  retouch: { detail: 'retouchcase', validator: std(core.retouch) },
  checklist: { detail: 'checklist', validator: std(core.checklist) },
  calendar: { detail: 'calendarmonth', validator: std(core.calendar) },
  course: { detail: 'course', validator: std(core.course) },
  critique: { detail: 'critiquework', validator: std(core.critique) },
  walk: { detail: 'walk', validator: std(core.walk) },
  color: { detail: 'colorstudy', validator: std(core.color) },
  interview: { detail: 'interview', validator: std(core.interview) },
  challenge: { detail: 'challenge', validator: std(core.challenge) },
  film: { detail: 'filmroll', validator: std(core.film) },
  composition: { detail: 'compositionstudy', validator: std(core.composition) },
  call: { detail: 'call', validator: std(core.call) },
  behind: { detail: 'behindwork', validator: std(core.behind) },
  portfolio: { detail: 'portfolioset', validator: std(core.portfolio) },
  circles: { detail: 'circle', validator: std(core.circles), schema: withSchema(core.circles) },
  qa: { detail: 'question', validator: std(core.qa), schema: withSchema(core.qa) },
  polls: { detail: 'poll', validator: std(core.polls), schema: withSchema(core.polls) },
  activity: { detail: 'stream', validator: std(core.activity), schema: withSchema(core.activity) },
  relay: { detail: 'relaystory', validator: std(core.relay), schema: withSchema(core.relay) },
  meetups: { detail: 'meetup', validator: std(core.meetups), schema: withSchema(core.meetups) },
  bookclub: { detail: 'clubbook', validator: std(core.bookclub), schema: withSchema(core.bookclub) },
  threads: { detail: 'thread', validator: std(core.threads), schema: withSchema(core.threads) },
  profiles: { detail: 'memberprofile', validator: std(core.profiles), schema: withSchema(core.profiles) },
  weekly: { detail: 'weeklyissue', validator: std(core.weekly), schema: withSchema(core.weekly) },
  bookmarks: { detail: 'bookmark', validator: std(core.bookmarks), schema: withSchema(core.bookmarks) },
  treehole: { detail: 'treenote', validator: std(core.treehole), schema: withSchema(core.treehole) },
  swap: { detail: 'swapitem', validator: std(core.swap), schema: withSchema(core.swap) },
  life: { detail: 'lifepost', validator: std(core.life), schema: withSchema(core.life) },
  guidelines: { detail: 'guideline', validator: std(core.guidelines), schema: withSchema(core.guidelines) },
  habits: { detail: 'habit', validator: std(core.habits), schema: withSchema(core.habits) },
  wiki: { detail: 'wikientry', validator: std(core.wiki), schema: withSchema(core.wiki) },
  local: { detail: 'localboard', validator: std(core.local), schema: withSchema(core.local) },
  prompts: { detail: 'dailyprompt', validator: std(core.prompts), schema: withSchema(core.prompts) },
  lists: { detail: 'reclist', validator: std(core.lists), schema: withSchema(core.lists) },
  capsule: { detail: 'capsuleletter', validator: std(core.capsule), schema: withSchema(core.capsule) },
  explore: { detail: 'exploreroute', validator: std(core.explore), schema: withSchema(core.explore) },
  penpals: { detail: 'penletter', validator: std(core.penpals), schema: withSchema(core.penpals) },
  watchlog: { detail: 'watchitem', validator: std(core.watchlog), schema: withSchema(core.watchlog) },
  squads: { detail: 'squaditem', validator: std(core.squads), schema: withSchema(core.squads) },
  wishes: { detail: 'wishitem', validator: std(core.wishes), schema: withSchema(core.wishes) },
  study: { detail: 'studyroom', validator: std(core.study), schema: withSchema(core.study) },
  quiz: { detail: 'quizset', validator: std(core.quiz), schema: withSchema(core.quiz) },
  debate: { detail: 'debateitem', validator: std(core.debate), schema: withSchema(core.debate) },
  welcome: { detail: 'welcomeitem', validator: std(core.welcome), schema: withSchema(core.welcome) },
  year: { detail: 'yearitem', validator: std(core.year), schema: withSchema(core.year) },
  bookdrift: { detail: 'bookdriftitem', validator: std(core.bookdrift), schema: withSchema(core.bookdrift) },
  shopnotes: { detail: 'shopnoteitem', validator: std(core.shopnotes), schema: withSchema(core.shopnotes) },
  retro: { detail: 'retroitem', validator: std(core.retro), schema: withSchema(core.retro) },
  howto: { detail: 'howtoitem', validator: std(core.howto), schema: withSchema(core.howto) },
  milestones: { detail: 'milestoneitem', validator: std(core.milestones), schema: withSchema(core.milestones) },
  studybuddy: { detail: 'studybuddyitem', validator: std(core.studybuddy), schema: withSchema(core.studybuddy) },
  playlists: { detail: 'playlistsitem', validator: std(core.playlists), schema: withSchema(core.playlists) },
  trips: { detail: 'tripsitem', validator: std(core.trips), schema: withSchema(core.trips) },
  fitness: { detail: 'fitnessitem', validator: std(core.fitness), schema: withSchema(core.fitness) },
  pets: { detail: 'petsitem', validator: std(core.pets), schema: withSchema(core.pets) },
  poems: { detail: 'poemsitem', validator: std(core.poems), schema: withSchema(core.poems) },
  volunteer: { detail: 'volunteeritem', validator: std(core.volunteer), schema: withSchema(core.volunteer) },
  careers: { detail: 'careersitem', validator: std(core.careers), schema: withSchema(core.careers) },
  pickup: { detail: 'pickupitem', validator: std(core.pickup), schema: withSchema(core.pickup) },
  snippets: { detail: 'snippetitem', validator: std(core.snippets), schema: withSchema(core.snippets) },
  til: { detail: 'tilitem', validator: std(core.til), schema: withSchema(core.til) },
  uses: { detail: 'usesitem', validator: std(core.uses), schema: withSchema(core.uses) },
  postmortems: { detail: 'postmortemsitem', validator: std(core.postmortems), schema: withSchema(core.postmortems) },
  goodfirst: { detail: 'goodfirstitem', validator: std(core.goodfirst), schema: withSchema(core.goodfirst) },
  papers: { detail: 'papersitem', validator: std(core.papers), schema: withSchema(core.papers) },
};

export { CONTENT_SECTIONS, type ContentSectionKey };
