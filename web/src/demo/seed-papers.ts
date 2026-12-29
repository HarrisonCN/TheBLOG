/**
 * L119 / v1.119.0 论文共读演示数据：论文标题、发起人昵称、段落摘要和批注全部虚构（不出自任何真实论文或文章）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/papers-core';
import type { State } from './mock-papers';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'consensus-in-plain-words', title: '用大白话读一份共识协议的论文', summary: '虚构示例：一篇讲「几台机器怎么达成一致」的论文，分三段共读，每段配一条批注。', date: '2026-12-27', author: '松子',
      lang: 'systems', category: 'survey', level: 'medium', tags: ['分布式', '共识'],
      intro: '虚构的共读条目。论文本身不存在，这里只演示「分段 + 批注」的读法：先读问题，再读做法，最后读代价。',
      caveat: '先读摘要和结论再读正文；遇到公式先跳过，读完全文再回头。',
      pieces: [
        p('问题', '多台机器各自记账，断网后账本对不上，该听谁的？', '先把问题说成一句人话，再往下读。'),
        p('做法', '让多数派先点头，再写入；少数派落后了就补课。', '重点是「多数」二字：为什么不是全部？'),
        p('代价', '每次写入多一轮往返；网络抖动时会短暂拒绝写入。', '讨论：你的场景能接受这种拒绝吗？'),
      ],
    }),
    mk({
      slug: 'two-ways-to-expire-a-cache', title: '缓存失效的两种做法', summary: '虚构示例：一篇方法精读，对比「到点过期」和「改了就删」，两段共读。', date: '2026-12-23', author: '云朵',
      lang: 'data', category: 'method', level: 'medium', tags: ['缓存', '一致性'],
      intro: '虚构的共读条目。文中的两种做法各有取舍，共读时建议各举一个自己遇到过的例子。',
      caveat: '边读边记：哪些数据可以短暂过期，哪些不行。',
      pieces: [
        p('到点过期', '给每条缓存设一个存活时间，到点自动作废。', '简单，但过期前读到的可能是旧的。'),
        p('改了就删', '数据一改，就主动把对应的缓存删掉。', '更新鲜，但漏删一处就会出错。'),
      ],
    }),
    mk({
      slug: 'rerun-a-small-benchmark', title: '复现一个小型页面性能测试', summary: '虚构示例：照着一篇经验谈在自己的机器上重测一遍，记下哪里对不上。', date: '2026-12-19', author: '北辰',
      lang: 'web', category: 'replicate', level: 'easy', tags: ['性能', '复现'],
      intro: '虚构的共读条目。重点不是跑出同样的数字，而是写清楚你的环境和差异。',
      caveat: '至少跑三次取中位数，并写下浏览器与设备。',
      pieces: [
        p('照做一遍', '按文中的步骤，在自己的环境里测量加载时间。', '把每一步的结果原样记下来。'),
      ],
    }),
    mk({
      slug: 'draft-papers', title: '草稿：还没整理的共读条目', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'security', category: 'other', level: 'easy', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
