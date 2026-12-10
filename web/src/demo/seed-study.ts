/**
 * L86 / v1.86.0 线上自习室演示数据：房主、自习室和目标全部虚构；草稿不公开。
 */
import type { Item } from '@blog/core/study-core';
import type { State } from './mock-study';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({ slug: 'evening-reading', title: '晚间阅读室', summary: '虚构示例：每晚一起读一小时，只读纸质书。', date: '2026-12-09', host: '松子', subject: 'read', focus: 25, rest: 5, rounds: 3, when: '每晚 20:00–21:25（北京时间）', intro: '虚构的自习室。关掉手机通知，每轮读完在心里记一句话，不用交作业。', goals: ['读完一章', '记下一句喜欢的话'] }),
    mk({ slug: 'code-sprint', title: '周末编程冲刺', summary: '虚构示例：四轮 45 分钟，各写各的项目。', date: '2026-12-08', host: '北辰', subject: 'code', focus: 45, rest: 10, rounds: 4, when: '周六 14:00–18:20（北京时间）', intro: '虚构的自习室。每轮开始前在心里定一个小目标，结束时看有没有做完。', goals: ['修一个小问题', '写一段测试', '整理一次提交'] }),
    mk({ slug: 'morning-japanese', title: '早起日语二十分钟', summary: '虚构示例：短而固定的一轮，适合每天打卡。', date: '2026-12-07', host: '夏至', subject: 'lang', focus: 20, rest: 5, rounds: 1, when: '工作日 07:00–07:20（北京时间）', intro: '虚构的自习室。只有一轮，读五十音、听一段短对话就收工。', goals: ['读一遍五十音'] }),
    mk({ slug: 'exam-night', title: '备考夜自习', summary: '虚构示例：长一点的专注，中间一次大休息。', date: '2026-12-06', host: '云朵', subject: 'exam', focus: 50, rest: 10, rounds: 2, when: '周日 19:00–20:50（北京时间）', intro: '虚构的自习室。做真题或整理错题，结束前写下明天要补的一个知识点。' }),
    mk({ slug: 'draft-room', title: '草稿：还没开放的自习室', summary: '草稿：不对外公开。', date: '2026-12-09', host: '草稿', subject: 'write', focus: 25, rest: 5, rounds: 2, when: '待定', intro: '草稿数据。', status: 'draft' }),
  ];
  return { items };
}
