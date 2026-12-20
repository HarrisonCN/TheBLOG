/** 社区模块的 MCP 工具（好朋友 / 徽章 / 便利贴 / 收件箱 / 节日 / 项目 / 话题）。 */
import { z } from 'zod';
import type { ToolDef } from './mcp';
import * as c from './community';
import { BUILTIN_FESTIVALS } from '@blog/core/festival-core';
import { adminTopics, saveTopic } from './discovery';
import { HttpError } from './http';

const memberId = z.number().int().positive().describe('好朋友 ID');

export const COMMUNITY_TOOLS: ToolDef[] = [
  {
    name: 'list_members',
    title: '列出好朋友',
    description: '列出所有好朋友（含邮箱与徽章）。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env) => ({ members: await c.listMembers(env) }),
  },
  {
    name: 'grant_badge',
    title: '颁发徽章',
    description: '给好朋友颁发一枚徽章。编号全站唯一（自动转大写），每人最多 5 枚。style：pearlescent 珍珠 / brushed-metal 拉丝金属；design 可选：DIY 设计对象（texture/shape/fill/color/gradient/border/icon/label/effect/size，白名单校验）。',
    input: c.badgeGrantSchema.extend({ memberId }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: (env, { memberId: id, ...rest }) => c.grantBadge(env, id, rest),
  },
  {
    name: 'revoke_badge',
    title: '收回徽章',
    description: '按编号收回好朋友的一枚徽章。',
    input: z.object({ memberId, code: z.string().trim().min(1).max(24).regex(/^[A-Za-z0-9-]+$/).describe('徽章编号') }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    run: (env, a) => c.revokeBadge(env, a.memberId, a.code),
  },
  {
    name: 'list_sticky_notes',
    title: '列出便利贴',
    description: '列出所有便利贴（含被举报隐藏的），用于审核。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env) => c.listNotes(env, { all: true }),
  },
  {
    name: 'moderate_sticky_note',
    title: '审核便利贴',
    description: 'show 恢复显示（清零举报）/ hide 隐藏 / delete 删除。',
    input: c.noteModerateSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => (a.action === 'delete' ? `永久删除便利贴 #${a.id}？删除后不能恢复。` : null),
    run: (env, a) => c.moderateNote(env, a),
  },
  {
    name: 'list_inbox',
    title: '查看收件箱',
    description: '列出好朋友上传的文件和语音留言（元数据，不含内容）。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: (env) => c.listInbox(env),
  },
  {
    name: 'moderate_inbox',
    title: '处理收件箱',
    description: 'kind=files：approve / reject / delete；kind=voice：read / delete。',
    input: c.inboxActionSchema,
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    confirm: (a) => (a.action === 'delete' ? `永久删除收件箱里的${a.kind === 'voice' ? '语音留言' : '文件'} #${a.id}？删除后不能恢复。` : null),
    run: (env, a) => c.inboxAction(env, a),
  },
  {
    name: 'get_festivals',
    title: '查看节日',
    description: '列出站长自己写的节日（日期 MM-DD 每年 / YYYY-MM-DD 仅当年 / 农历 L月-日 / N月-第几个-星期几 / S节气 / E 美国选举日，持续天数，主题，卡片边框 frame，是否发节日勋章 badge）。内置节日日历另见 get_festival_calendar。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env) => ({ festivals: await c.getCommunity(env, 'festivals') }),
  },
  {
    name: 'set_festivals',
    title: '设置节日',
    description: '整体替换站长自己写的节日列表（最多 60 个；同 id 或同名会覆盖内置节日）。日期：MM-DD、YYYY-MM-DD、农历 L08-15（除夕写 L12-30）、N11-4-4（11 月第 4 个星期四，最后一个写 L）、S立春 / S清明 / S冬至、E（美国联邦选举日）。主题：lunar / xmas / halloween / fireworks；卡片边框 frame：xmas / lunar / moon / love / halloween / fireworks / winter / harvest / solemn / spring / civic（不填按主题）；kind=witness 只发见证者勋章；badge=false 时节日期间登录不发勋章。',
    input: z.object({ festivals: c.festivalsSchema }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    run: async (env, a) => ({ festivals: await c.setCommunity(env, 'festivals', a.festivals) }),
  },
  {
    name: 'get_festival_calendar',
    title: '查看内置节日日历',
    description: '内置节日日历的设置（builtin 是否启用、off 关掉的内置节日 id、electionDate 指定的选举日）和全部内置节日。',
    input: z.object({}),
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async (env) => ({ calendar: await c.getFestivalCalendar(env), builtins: BUILTIN_FESTIVALS }),
  },
  {
    name: 'set_festival_calendar',
    title: '设置内置节日日历',
    description: '整体替换内置节日日历设置：builtin=false 关掉整个内置日历；off 列出要关掉的内置节日 id；electionDate（YYYY-MM-DD）指定发「美国选举见证者」勋章的那一天，留空 = 每次美国联邦选举日。',
    input: z.object({ calendar: c.festivalCalendarSchema }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: async (env, a) => ({ calendar: await c.setFestivalCalendar(env, a.calendar) }),
  },
  {
    name: 'set_projects',
    title: '设置项目',
    description: '整体替换首页「我的项目」列表（最多 30 个）。',
    input: z.object({ items: c.projectsSchema }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    run: async (env, a) => ({ items: await c.setCommunity(env, 'projects', a.items) }),
  },
  {
    name: 'update_topic',
    title: '修改话题',
    description: '修改一个已有话题的名称、简介或排序（sort 越小越靠前，0–999；话题页、投稿时的话题选择和发现页都按它排）。只需传要改的字段；话题下的标签映射、作品和订阅都不变。不能新建或删除话题。',
    input: z.object({
      slug: z.string().min(2).max(32).describe('话题 slug（list_topics 返回）'),
      name: z.string().min(1).max(20).optional(),
      intro: z.string().max(200).optional(),
      sort: z.number().int().min(0).max(999).optional(),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run: async (env, a) => {
      const cur = (await adminTopics(env)).topics.find((t) => t.slug === a.slug);
      if (!cur) throw new HttpError(404, 'not_found', '没有这个话题');
      return saveTopic(env, { name: a.name ?? cur.name, intro: a.intro ?? cur.intro, sort: a.sort ?? cur.sort }, a.slug);
    },
  },
];
