/**
 * L118 / v1.118.0 开源新手任务板演示数据：作者昵称、说明和示例代码全部虚构（通用写法，不出自任何真实项目）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/goodfirst-core';
import type { State } from './mock-goodfirst';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'fix-readme-typos', title: '修正 README 里的错别字', summary: '虚构示例：一份示例项目的说明文档有三处错别字，适合第一次提交。', date: '2026-12-27', author: '松子',
      lang: 'docs', category: 'typo', level: 'easy', tags: ['文档', '入门'],
      intro: '虚构的任务。示例项目的 README 里有几处错别字和一句不通顺的话，读起来容易误会。',
      caveat: '三处错别字都改对，并保持原有的标题层级不变。',
      pieces: [
        p('找到文件', '打开仓库根目录下的 README 文件', '先通读一遍，把可疑的地方标出来。'),
        p('修改', '把错别字改对，再读一遍整句话', '只改要改的，别顺手重排格式。'),
        p('提交', '写一句清楚的说明，说明改了什么', '好的提交说明，维护者一眼就懂。'),
      ],
    }),
    mk({
      slug: 'add-date-format-test', title: '给日期格式化函数补一条测试', summary: '虚构示例：函数已经能用，只缺一条跨年的边界测试。', date: '2026-12-23', author: '云朵',
      lang: 'web', category: 'test', level: 'medium', tags: ['测试', '日期'],
      intro: '虚构的任务。日期格式化函数在 12 月 31 日和 1 月 1 日的表现没有测试保护。',
      caveat: '新增的测试先在旧代码上通过，再确认删掉修复后会失败。',
      pieces: [
        p('读懂函数', '看一下函数的输入和输出各是什么', '先弄清楚它要做什么，再写测试。'),
        p('写测试', '给两个跨年的日期各写一条期望结果', '边界值最容易出问题。'),
      ],
    }),
    mk({
      slug: 'label-the-search-box', title: '给搜索框加上可读的标签', summary: '虚构示例：搜索框只有占位文字，读屏软件念不出它是干什么的。', date: '2026-12-19', author: '北辰',
      lang: 'web', category: 'a11y', level: 'easy', tags: ['无障碍', '表单'],
      intro: '虚构的任务。搜索框没有关联的标签，读屏软件只会念出「编辑框」。',
      caveat: '用无障碍检查工具扫一遍，不再报缺少标签。',
      pieces: [
        p('加标签', '给输入框添加一个与它关联的文字标签', '占位文字不能代替标签。'),
      ],
    }),
    mk({
      slug: 'draft-goodfirst', title: '草稿：还没整理的任务', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'tooling', category: 'other', level: 'easy', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
