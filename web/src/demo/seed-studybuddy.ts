/**
 * L101 / v1.101.0 搭子帖演示数据：主题、作者昵称、场合和内容全部虚构；草稿不公开。
 */
import type { Item, Step } from '@blog/core/studybuddy-core';
import type { State } from './mock-studybuddy';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const v = (date: string, did: string, gain: string, plan: string): Step => ({ date, did, gain, plan });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'exam-buddy', title: '找个一起备考的搭子', summary: '虚构示例：每周两晚线上共读，一起准备同一场考试。', date: '2026-12-15', author: '松子',
      subject: '资格考试备考（虚构）', place: '线上自习室', category: 'exam', pace: 'relaxed', mode: 'quiet',
      intro: '虚构的搭子帖。想找个节奏相近的人互相督促，顺便写下我能带给搭子的。',
      offer: '整理好的错题表，愿意共享。',
      steps: [
        v('2026-11-02', '先对齐每周的学习计划', '两个人都不再拖到周末', '下次带上错题表。'),
        v('2026-11-02', '共读一章并互相提问', '发现自己漏了两个知识点', '周日留作复盘。'),
        v('2026-11-03', '做一套模拟题', '时间分配心里有数了', '把错题再过一遍。'),
      ],
    }),
    mk({
      slug: 'code-buddy', title: '找个练编程的搭子', summary: '虚构示例：每周一次结对做小练习。', date: '2026-12-10', author: '云朵',
      subject: '编程入门练习（虚构）', place: '线上语音', category: 'code', pace: 'steady', mode: 'quiz',
      intro: '虚构的搭子帖。自学总是卡在同一处，想找个人边做边聊。',
      offer: '会把卡住的地方讲清楚。',
      steps: [
        v('2026-10-05', '约定每周做一个小练习', '目标缩小到一件事', '先从最简单的开始。'),
        v('2026-10-12', '结对写一个小程序', '第一版跑起来了', '把报错信息记下来。'),
        v('2026-11-09', '结对复盘', '各自说说卡点', '下次换人带着做。'),
      ],
    }),
    mk({
      slug: 'lang-buddy', title: '找个练口语的搭子', summary: '虚构示例：每周通一次语音，只说目标语言。', date: '2026-12-06', author: '北辰',
      subject: '日语口语练习（虚构）', place: '语音通话', category: 'lang', pace: 'steady', mode: 'chat',
      intro: '虚构的搭子帖。想找个人每周固定练一次，说错也不尴尬。',
      offer: '准备好话题卡片，每次换一个。',
      steps: [
        v('2026-10-12', '先定好每周一个话题', '两个人都准时上线', '话题提前一天发给对方。'),
        v('2026-11-09', '通话后互发三句纠错', '比一个人练更敢开口', '下次试试角色扮演。'),
      ],
    }),
    mk({
      slug: 'draft-pact', title: '草稿：还没写完的搭子帖', summary: '草稿：不对外公开。', date: '2026-12-16', author: '草稿',
      subject: '草稿', place: '草稿', category: 'other', pace: 'relaxed', mode: 'quiz', intro: '草稿。', offer: '草稿。', status: 'draft',
      steps: [v('2026-12-16', '草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
