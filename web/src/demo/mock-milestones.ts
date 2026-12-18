/**
 * L100 / v1.100.0 里程碑（演示 mock，与 Worker 同形状）：
 * GET /api/milestones（已发布里程碑摘要，键 marks）· GET /api/milestones/:slug（草稿 404）· GET /api/admin/milestones（含草稿）· GET / PUT / DELETE /api/admin/milestones/:slug（校验后写入）。
 * 示例主题和昵称全部是虚构的演示数据。
 */
import { isPublic, sortItems, summarize, validateItem, type Item } from '@blog/core/milestones-core';
import { SocialError } from './mock-social';

export interface State {
  items: Item[];
}
interface Host {
  state(): State;
  commit(mutate: (s: State) => void): void;
}
interface Res {
  status: number;
  body: unknown;
}
const notFound = () => new SocialError(404, 'not_found', '内容不存在');
const bad = (issues: { path: string; message: string }[]) => new SocialError(400, 'validation_error', '参数校验失败', issues);
const SLUG_PATH = /^\/milestones\/([a-z0-9-]{1,60})$/;

export class Mock {
  constructor(private h: Host) {}

  routePublic(m: string, path: string): Res | null {
    if (m !== 'GET') return null;
    if (path === '/api/milestones') return { status: 200, body: { marks: sortItems(this.h.state().items.filter(isPublic)).map(summarize) } };
    const mt = /^\/api\/milestones\/([^/]+)$/.exec(path);
    if (mt) {
      const it = this.h.state().items.find((x) => x.slug === mt[1] && isPublic(x));
      if (!it) throw notFound();
      return { status: 200, body: { mark: it } };
    }
    if (path.startsWith('/api/milestones/')) throw notFound();
    return null;
  }

  routeAdmin(m: string, sub: string, body: unknown): Res | null {
    if (sub === '/milestones' && m === 'GET') return { status: 200, body: { marks: sortItems(this.h.state().items).map(summarize) } };
    const mt = SLUG_PATH.exec(sub);
    if (!mt) return null;
    const slug = mt[1]!;
    if (m === 'GET') {
      const it = this.h.state().items.find((x) => x.slug === slug);
      if (!it) throw notFound();
      return { status: 200, body: { mark: it } };
    }
    if (m === 'PUT') {
      const r = validateItem(body, this.h.state().items.filter((x) => x.slug !== slug).map((x) => x.slug));
      if (!r.item) throw bad(r.issues);
      if (r.item.slug !== slug) throw bad([{ path: 'slug', message: '地址与网址不一致' }]);
      this.h.commit((s) => {
        s.items = [...s.items.filter((x) => x.slug !== slug), r.item!];
      });
      return { status: 200, body: { mark: r.item } };
    }
    if (m === 'DELETE') {
      if (!this.h.state().items.some((x) => x.slug === slug)) throw notFound();
      this.h.commit((s) => {
        s.items = s.items.filter((x) => x.slug !== slug);
      });
      return { status: 200, body: { ok: true } };
    }
    return null;
  }
}
