/**
 * L114 / v1.114.0 代码片段演示数据：作者昵称、说明和示例代码全部虚构（通用写法，不出自任何真实项目）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/snippets-core';
import type { State } from './mock-snippets';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'git-undo-commit', title: 'Git：撤回上一次提交', summary: '虚构示例：提交早了、说明写错了、误删了提交，三种情况各一行命令。', date: '2026-12-27', author: '松子',
      lang: 'bash', category: 'git', level: 'handy', tags: ['git', '撤回'],
      intro: '虚构的片段。每次手滑都要去搜一遍，干脆存在这里。',
      caveat: '已经推到远程的提交别用 reset 改写，先和一起写代码的人说一声。',
      pieces: [
        p('撤回提交，改动留在暂存区', 'git reset --soft HEAD~1', '提交没了，文件里的改动还在，改好再提交一次。'),
        p('只改上一次提交的说明', 'git commit --amend -m "新的提交说明"', '只适合还没推送的提交。'),
        p('找回误删的提交', 'git reflog\ngit switch -c rescue <提交号>', '在 reflog 里找到那次提交，开一个新分支把它接住。'),
      ],
    }),
    mk({
      slug: 'ts-debounce', title: 'TypeScript 防抖函数', summary: '虚构示例：输入框停下来再发请求，十来行就够用。', date: '2026-12-24', author: '云朵',
      lang: 'ts', category: 'web', level: 'basic', tags: ['防抖', '输入框'],
      intro: '虚构的片段。搜索框每敲一个字就发请求太浪费，停顿一下再发。',
      caveat: '页面卸载前如果还有没触发的调用，会直接丢掉。',
      pieces: [
        p(
          '防抖函数',
          'export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms = 200) {\n  let t: ReturnType<typeof setTimeout> | null = null;\n  return (...args: A) => {\n    if (t !== null) clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n}',
          '每次调用都把上一次的计时器清掉，只有停下 ms 毫秒后才真的执行。',
        ),
        p('用在输入框上', "const onInput = debounce((q: string) => search(q), 300);\ninput.addEventListener('input', () => onInput(input.value));", 'search 换成你自己的请求函数。'),
      ],
    }),
    mk({
      slug: 'sql-monthly-count', title: 'SQLite 按月统计条数', summary: '虚构示例：一条 SQL 看每个月发了多少篇，日期存成文本也能用。', date: '2026-12-20', author: '北辰',
      lang: 'sql', category: 'data', level: 'handy', tags: ['sqlite', '统计'],
      intro: '虚构的片段。做年度回顾时想看每个月写了多少，表名和字段都是示例。',
      caveat: '日期必须是 YYYY-MM-DD 开头的文本，否则 substr 截出来的月份不对。',
      pieces: [
        p('按月计数', "SELECT substr(date, 1, 7) AS month, COUNT(*) AS n\nFROM posts\nWHERE status = 'published'\nGROUP BY month\nORDER BY month DESC;", '取日期前 7 位当月份，再分组计数。'),
      ],
    }),
    mk({
      slug: 'draft-snippet', title: '草稿：还没整理的片段', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'text', category: 'other', level: 'basic', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
