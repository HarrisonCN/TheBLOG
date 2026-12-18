/**
 * L107 / v1.107.0 志愿与公益演示数据：事由、作者昵称、地点和内容全部虚构；草稿不公开。
 */
import type { Item, Shift } from '@blog/core/volunteer-core';
import type { State } from './mock-volunteer';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, task: string, skill: string, felt: string): Shift => ({ date, task, skill, felt });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'river-cleanup', title: '社区河岸清洁日', summary: '虚构示例：一首写社区河岸清洁日，技能怎么落到句子里。', date: '2026-12-15', author: '松子',
      cause: '河岸清洁（虚构）', place: '社区河岸', category: 'community', pace: 'light', bring: 'supplied',
      intro: '虚构的志愿记录。把每个班次做的事和用到的技能都写下来。',
      fit: '适合刚想试试志愿活动的人。',
      shifts: [
        v('2026-11-02', '集合与分组（虚构）', '沟通', '先把安全说明听完。'),
        v('2026-11-02', '沿岸捡拾（虚构）', '分类', '手套和夹子要戴好。'),
        v('2026-11-03', '称重登记（虚构）', '记录', '数字要两个人核对。'),
      ],
    }),
    mk({
      slug: 'elder-visit', title: '社区长者陪伴探访', summary: '虚构示例：一次长者陪伴志愿，探访的节奏怎么安排。', date: '2026-12-10', author: '云朵',
      cause: '长者陪伴（虚构）', place: '社区活动室', category: 'elder', pace: 'busy', bring: 'mixed',
      intro: '虚构的志愿记录。想陪长者聊聊天。',
      fit: '适合想做陪伴类志愿的人。',
      shifts: [
        v('2026-10-05', '陪着喝茶（虚构）', '倾听', '别急着给建议。'),
        v('2026-10-12', '读报聊天（虚构）', '朗读', '声音放慢一点。'),
        v('2026-11-09', '一起做手工（虚构）', '耐心', '结束前约好下次。'),
      ],
    }),
    mk({
      slug: 'shelter-walk', title: '流浪动物收容站放狗', summary: '虚构示例：一首流浪动物收容站放狗，十七音怎么取舍。', date: '2026-12-06', author: '北辰',
      cause: '收容站（虚构）', place: '城郊收容站', category: 'green', pace: 'light', bring: 'self',
      intro: '虚构的志愿记录。刚开始做动物志愿，想记下分工。',
      fit: '适合喜欢动物又能早起的人。',
      shifts: [
        v('2026-10-12', '早班喂食（虚构）', '清洁', '先洗手再进笼区。'),
        v('2026-11-09', '放狗散步（虚构）', '牵引', '牵绳要缠在手上。'),
      ],
    }),
    mk({
      slug: 'draft-gig', title: '草稿：还没整理的志愿记录', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      cause: '草稿', place: '草稿', category: 'other', pace: 'light', bring: 'mixed', intro: '草稿。', fit: '草稿。', status: 'draft',
      shifts: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
