/**
 * L117 / v1.117.0 事故复盘演示数据：作者昵称、说明和示例代码全部虚构（通用写法，不出自任何真实项目）；草稿不公开。
 */
import type { Item, Piece } from '@blog/core/postmortems-core';
import type { State } from './mock-postmortems';

const mk = (o: Omit<Item, 'fictional' | 'status'> & { status?: Item['status'] }): Item => ({ fictional: true, status: 'published', ...o });
const p = (name: string, code: string, explain: string): Piece => ({ name, code, explain });

export function seed(_base = '/'): State {
  const items: Item[] = [
    mk({
      slug: 'cache-key-mixup', title: '缓存键写错，旧页面被读了一晚', summary: '虚构示例：一次发布改了缓存键，旧页面被多读了几个小时。', date: '2026-12-27', author: '松子',
      lang: 'user', category: 'deploy', level: 'major', tags: ['缓存', '发布'],
      intro: '虚构的复盘。发布时缓存键里漏了版本号，新旧两版页面共用一个键，读者看到的是旧页面。',
      caveat: '发布清单加一条「缓存键含版本号」，并在预发环境先看一遍页面。',
      pieces: [
        p('发现', '晚上九点，有读者反馈页面还是旧的', '问题是被人发现的，不是被监控发现的。'),
        p('止血', '手动清理缓存，十分钟后页面恢复', '清缓存是最快的止血手段。'),
        p('根因', '缓存键漏了版本号，新旧页面共用同一个键', '一个小疏忽，放大成了一整晚。'),
      ],
    }),
    mk({
      slug: 'disk-full-friday', title: '周五晚上磁盘满了', summary: '虚构示例：日志没有轮转，磁盘写满，写入暂停了一小时。', date: '2026-12-23', author: '云朵',
      lang: 'internal', category: 'capacity', level: 'minor', tags: ['磁盘', '日志'],
      intro: '虚构的复盘。日志一直在增长，没有设置轮转，磁盘在周五晚上被写满。',
      caveat: '加上日志轮转，并在磁盘用到八成时提醒。',
      pieces: [
        p('发现', '写入开始失败，报警在一小时后才响', '报警阈值设得太晚。'),
        p('处理', '删除旧日志，写入恢复', '清理之后才想起要设轮转。'),
      ],
    }),
    mk({
      slug: 'config-typo-weekend', title: '一个配置拼写错误', summary: '虚构示例：配置里一个字母写错，一项功能悄悄失效。', date: '2026-12-19', author: '北辰',
      lang: 'none', category: 'config', level: 'minor', tags: ['配置', '拼写'],
      intro: '虚构的复盘。配置项名字少打了一个字母，程序用了默认值，功能悄悄关掉了，但没有人受影响。',
      caveat: '给配置加校验，遇到不认识的名字就报错。',
      pieces: [
        p('发现', '例行检查时发现功能没有开启', '幸运地没有造成影响。'),
      ],
    }),
    mk({
      slug: 'draft-postmortems', title: '草稿：还没整理的复盘', summary: '草稿：不对外公开。', date: '2026-12-28', author: '草稿',
      lang: 'none', category: 'other', level: 'minor', tags: [], intro: '草稿。', caveat: '草稿。', status: 'draft',
      pieces: [p('草稿', '草稿', '草稿。')],
    }),
  ];
  return { items };
}
