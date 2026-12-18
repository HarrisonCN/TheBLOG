/**
 * L109 / v1.109.0 线下约局演示数据：玩什么、作者昵称、区域和内容全部虚构；草稿不公开。
 */
import type { Item, Meet } from '@blog/core/pickup-core';
import type { State } from './mock-pickup';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, play: string, bring: string, felt: string): Meet => ({ date, play, bring, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'pickup-board', title: '周末桌游小聚', summary: '虚构示例：一首写周末桌游小聚，物品怎么落到句子里。', date: '2026-12-15', author: '松子',
      activity: '卡坦岛桌游（虚构）', area: '校园周边', category: 'board', rhythm: 'once', seats: 'open',
      intro: '虚构的约局。把每一场玩什么、带什么、结束得怎么样都写下来。',
      fit: '适合想认识新朋友的人。',
      meets: [
        v('2026-11-02', '第一场：卡坦岛（虚构）', '带一盒骰子', '新手先讲五分钟规则。'),
        v('2026-11-02', '第二场：换新手局（虚构）', '带零食', '输赢不重要，大家都有得玩。'),
        v('2026-11-03', '第三场：收尾聊天（虚构）', '回顾', '散场前约好下一次。'),
      ],
    }),
    mk({
      slug: 'pickup-run', title: '滨江夜跑五公里', summary: '虚构示例：一次夜跑约局，集合点、配速和补给怎么安排。', date: '2026-12-10', author: '云朵',
      activity: '夜跑五公里（虚构）', area: '滨江步道', category: 'sport', rhythm: 'monthly', seats: 'full',
      intro: '虚构的约局。想找人一起慢跑，不拼速度。',
      fit: '适合想养成跑步习惯的人。',
      meets: [
        v('2026-10-05', '第一次集合（虚构）', '带水', '先热身五分钟再出发。'),
        v('2026-10-12', '配速练习（虚构）', '带头灯', '边跑边能说话的速度刚好。'),
        v('2026-11-09', '补给与拉伸（虚构）', '沟通', '结束后一起拉伸，约下周。'),
      ],
    }),
    mk({
      slug: 'pickup-food', title: '周日早午餐小聚', summary: '虚构示例：一首周日早午餐小聚，十七音怎么取舍。', date: '2026-12-06', author: '北辰',
      activity: '早午餐（虚构）', area: '校园周边', category: 'food', rhythm: 'once', seats: 'few',
      intro: '虚构的约局。第一次组饭局，想记下安排。',
      fit: '适合想找人一起吃饭聊天的人。',
      meets: [
        v('2026-10-12', '订位与分摊（虚构）', '带现金或手机', '先说好各付各的。'),
        v('2026-11-09', '到场与点单（虚构）', '带自己的杯子', '点单时留意忌口。'),
      ],
    }),
    mk({
      slug: 'draft-game', title: '草稿：还没整理的约局', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      activity: '草稿', area: '草稿', category: 'other', rhythm: 'once', seats: 'full', intro: '草稿。', fit: '草稿。', status: 'draft',
      meets: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
