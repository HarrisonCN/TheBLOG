/**
 * L97 / v1.97.0 探店笔记（演示 mock，与 Worker 同形状）：
 * GET /api/shopnotes（已发布探店笔记摘要，键 places）· GET /api/shopnotes/:slug（草稿 404）· GET /api/admin/shopnotes（含草稿）· GET / PUT / DELETE /api/admin/shopnotes/:slug（校验后写入）。
 * 示例店名和昵称全部是虚构的演示数据。
 */
import { isPublic, sortItems, summarize, validateItem, type Item } from '@blog/core/shopnotes-core';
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
const SLUG_PATH = /^\/shopnotes\/([a-z0-9-]{1,60})$/;

export class Mock {
  constructor(private h: Host) {}

  routePublic(m: string, path: string): Res | null {
    if (m !== 'GET') return null;
    if (path === '/api/shopnotes') return { status: 200, body: { places: sortItems(this.h.state().items.filter(isPublic)).map(summarize) } };
    const mt = /^\/api\/shopnotes\/([^/]+)$/.exec(path);
    if (mt) {
      const it = this.h.state().items.find((x) => x.slug === mt[1] && isPublic(x));
      if (!it) throw notFound();
      return { status: 200, body: { place: it } };
    }
    if (path.startsWith('/api/shopnotes/')) throw notFound();
    return null;
  }

  routeAdmin(m: string, sub: string, body: unknown): Res | null {
    if (sub === '/shopnotes' && m === 'GET') return { status: 200, body: { places: sortItems(this.h.state().items).map(summarize) } };
    const mt = SLUG_PATH.exec(sub);
    if (!mt) return null;
    const slug = mt[1]!;
    if (m === 'GET') {
      const it = this.h.state().items.find((x) => x.slug === slug);
      if (!it) throw notFound();
      return { status: 200, body: { place: it } };
    }
    if (m === 'PUT') {
      const r = validateItem(body, this.h.state().items.filter((x) => x.slug !== slug).map((x) => x.slug));
      if (!r.item) throw bad(r.issues);
      if (r.item.slug !== slug) throw bad([{ path: 'slug', message: '地址与网址不一致' }]);
      this.h.commit((s) => {
        s.items = [...s.items.filter((x) => x.slug !== slug), r.item!];
      });
      return { status: 200, body: { place: r.item } };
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
