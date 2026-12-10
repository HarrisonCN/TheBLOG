/**
 * L85 / v1.85.0 心愿墙演示数据：昵称、心愿和结果全部虚构；有的已实现并晒了结果，有的还在等人帮忙；草稿不公开。
 */
import type { Item } from '@blog/core/wishes-core';
import type { State } from './mock-wishes';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({ slug: 'wish-bike-bell', title: '想要一个会唱歌的自行车铃', summary: '虚构示例：想有人教我把旧铃铛改成三个音。', date: '2026-12-09', nick: '小满', category: 'make', size: 'small', granted: false, intro: '虚构的小愿望。我有一个旧的自行车铃，想让它按一下发出三个不同的音，不知道从哪里下手。' }),
    mk({ slug: 'wish-pasta-sauce', title: '求一份不会翻车的番茄面酱做法', summary: '虚构示例：已经有人写了一份五步做法。', date: '2026-12-08', nick: '阿栗', category: 'life', size: 'tiny', granted: true, intro: '虚构的小愿望。每次做番茄面酱都太酸，想要一份固定步骤。', result: '按五步做了一次，不酸了，配了一点点糖。晒一张空盘子的照片给你们看。', helper: '松子' }),
    mk({ slug: 'wish-chess-opening', title: '想找人陪我复盘一盘棋', summary: '虚构示例：新手的第一盘完整对局，想听听哪里走偏了。', date: '2026-12-07', nick: '云朵', category: 'fun', size: 'small', granted: false, intro: '虚构的小愿望。刚学会规则，下了人生第一盘完整的棋，想有人陪着看一遍。' }),
    mk({ slug: 'wish-study-plan', title: '帮我排一份两周的日语入门计划', summary: '虚构示例：已经有人排好并回来晒了进度。', date: '2026-12-06', nick: '夏至', category: 'learn', size: 'big', granted: true, intro: '虚构的小愿望。每天只有二十分钟，想学会读五十音。', result: '照着计划走了十天，已经能读出路牌上的假名了，下一步试着读菜单。', helper: '北辰' }),
    mk({ slug: 'draft-wish', title: '草稿：还没发布的心愿', summary: '草稿：不对外公开。', date: '2026-12-09', nick: '草稿', category: 'life', size: 'tiny', granted: false, intro: '草稿数据。', status: 'draft' }),
  ];
  return { items };
}
