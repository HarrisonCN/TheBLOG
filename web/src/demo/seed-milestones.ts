/**
 * L100 / v1.100.0 里程碑演示数据：主题、作者昵称、场景和内容全部虚构；草稿不公开。
 */
import type { Item, Step } from '@blog/core/milestones-core';
import type { State } from './mock-milestones';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, did: string, felt: string, plan: string): Step => ({ date, did, felt, plan });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'first-10k', title: '第一次跑完十公里', summary: '虚构示例：从喘着气走三公里，到一口气跑完十公里。', date: '2026-12-15', author: '松子',
      theme: '跑完十公里（虚构）', scene: '城市公园', category: 'health', scale: 'small', mood: 'proud',
      intro: '虚构的里程碑。把练了三个月的过程拆成几段，顺便记下想感谢的人。',
      thanks: '一起晨跑的邻居，每次都等我一会儿。',
      steps: [
        v('2026-11-02', '先跑一分钟走两分钟', '能连续跑三公里了', '每周只加一点。'),
        v('2026-11-02', '每周多跑一公里', '喘得没那么厉害', '周日休息不跑。'),
        v('2026-11-03', '跑完拉伸十分钟', '第二天腿不酸了', '睡前再拉伸一次。'),
      ],
    }),
    mk({
      slug: 'first-talk', title: '第一次在公司做分享', summary: '虚构示例：从紧张到把二十分钟讲完。', date: '2026-12-10', author: '云朵',
      theme: '第一次内部分享（虚构）', scene: '团队会议室', category: 'work', scale: 'medium', mood: 'tired',
      intro: '虚构的里程碑。从不敢举手到站上台，中间有人陪我练。',
      thanks: '帮我听了三遍彩排的同事。',
      steps: [
        v('2026-10-05', '把想讲的压缩成三页', '核心只剩一句话', '先讲给一个人听。'),
        v('2026-10-12', '对着同事彩排一遍', '时间超了五分钟', '问题那句最鼓掌，留着下次读。'),
        v('2026-11-09', '正式分享二十分钟', '讲完松了口气', '把问答记下来。'),
      ],
    }),
    mk({
      slug: 'first-class', title: '带完第一期读书小组', summary: '虚构示例：从担心冷场到小组按时聊完一本书。', date: '2026-12-06', author: '北辰',
      theme: '带读书小组（虚构）', scene: '线上小组', category: 'study', scale: 'medium', mood: 'relieved',
      intro: '虚构的里程碑。带了六周，有的周聊得很满，有的周很安静。',
      thanks: '每周帮忙记笔记的组员。',
      steps: [
        v('2026-10-12', '第一周只定读哪几章', '大家都按时到了', '每周留十分钟自由聊。'),
        v('2026-11-09', '每周结束发三行回顾', '组员说更愿意开口了', '下期提前一周选书。'),
      ],
    }),
    mk({
      slug: 'draft-mark', title: '草稿：还没写完的里程碑', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      theme: '草稿', scene: '草稿', category: 'other', scale: 'small', mood: 'tired', intro: '草稿。', thanks: '草稿。', status: 'draft',
      steps: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
