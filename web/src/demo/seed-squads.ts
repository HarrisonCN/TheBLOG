/**
 * L84 / v1.84.0 游戏组队演示数据：游戏名、队伍和说明全部虚构；开始时间写成各自时区的钟点（有的已经过去，页面上显示「已结束」）；草稿不公开。
 */
import type { Item } from '@blog/core/squads-core';
import type { State } from './mock-squads';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({ slug: 'starfall-duo-night', title: '星落战场：周末双排夜', summary: '虚构示例：周六晚上找一位中段队友，轻松双排。', date: '2026-12-09', game: '星落战场', platform: 'pc', rank: 'mid', slots: 2, joined: 1, tz: 'Asia/Shanghai', startsAt: '2026-12-19T21:00', intro: '虚构的战术射击游戏。想找一位会报点、不甩锅的队友，打到十二点结束。', rules: '开局前说清楚位置；输了不互相指责；十二点准时收工。' }),
    mk({ slug: 'harbor-raid-squad', title: '港口突袭：四人固定车队', summary: '虚构示例：每周日欧洲时间晚上的四人合作副本。', date: '2026-12-08', game: '港口突袭', platform: 'console', rank: 'any', slots: 4, joined: 3, tz: 'Europe/Amsterdam', startsAt: '2026-12-20T20:00', intro: '虚构的合作闯关游戏。新手友好，会有人带路，需要能开语音。', rules: '语音只用来沟通战术；迟到超过十分钟就先开。' }),
    mk({ slug: 'pocket-garden-co-op', title: '口袋花园：互相串门的园友', summary: '虚构示例：手游里互相浇水、交换种子的小队。', date: '2026-12-07', game: '口袋花园', platform: 'mobile', rank: 'new', slots: 6, joined: 6, tz: 'America/New_York', startsAt: '2026-12-22T19:30', intro: '虚构的种田手游。已经满员，先放在这里，有人退出时再更新。' }),
    mk({ slug: 'orbit-rally-weekend', title: '轨道拉力赛：高段位车队', summary: '虚构示例：想冲段位的三人车队，需要稳定出勤。', date: '2026-12-06', game: '轨道拉力赛', platform: 'pc', rank: 'high', slots: 3, joined: 1, tz: 'Asia/Tokyo', startsAt: '2026-12-27T22:00', intro: '虚构的竞速游戏。每个周末固定两小时，请提前试跑。', rules: '不接受临时缺席；赛前十五分钟集合调整赛车。' }),
    mk({ slug: 'cloud-kitchen-party', title: '云端厨房：一起手忙脚乱', summary: '虚构示例：已经结束的聚会，留作往期参考。', date: '2026-11-20', game: '云端厨房', platform: 'console', rank: 'any', slots: 4, joined: 2, tz: 'America/Los_Angeles', startsAt: '2026-12-01T18:00', intro: '虚构的合作烹饪游戏。这场已经结束了。' }),
    mk({ slug: 'draft-squad', title: '草稿：还没发布的组队', summary: '草稿：不对外公开。', date: '2026-12-09', game: '草稿游戏', platform: 'pc', rank: 'any', slots: 2, joined: 1, tz: 'Asia/Shanghai', startsAt: '2027-01-02T20:00', intro: '草稿数据。', status: 'draft' }),
  ];
  return { items };
}
