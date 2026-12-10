/**
 * L82 / v1.82.0 笔友信（演示 mock，与 Worker 同形状）：
 * GET /api/penpals（公开信箱已发布摘要）· GET /api/penpals/:slug（在途不给正文；私信 404）· GET /api/admin/penpals（含草稿与私信）· GET / PUT / DELETE /api/admin/penpals/:slug（校验后写入）。
 * 示例笔名、地名和信的内容全部是虚构的演示数据。
 */
import { isPublic, publicItem, sortItems, summarize, validateItem, type Item } from '@blog/core/penpals-core';
import { SocialError } from './mock-social';

export interface State {
  items: Item[];
}
interface Host {
  state(): State;
  commit(mutate: (s: State) => void): void;
  now(): number;
}
interface Res {
  status: number;
  body: unknown;
}
const notFound = () => new SocialError(404, 'not_found', '内容不存在');
const bad = (issues: { path: string; message: string }[]) => new SocialError(400, 'validation_error', '参数校验失败', issues);
const SLUG_PATH = /^\/penpals\/([a-z0-9-]{1,60})$/;

export class Mock {
  constructor(private h: Host) {}

  routePublic(m: string, path: string): Res | null {
    if (m !== 'GET') return null;
    if (path === '/api/penpals') return { status: 200, body: { letters: sortItems(this.h.state().items.filter(isPublic)).map((x) => summarize(x, this.h.now())) } };
    const mt = /^\/api\/penpals\/([^/]+)$/.exec(path);
    if (mt) {
      const it = this.h.state().items.find((x) => x.slug === mt[1] && isPublic(x));
      if (!it) throw notFound();
      return { status: 200, body: { letter: publicItem(it, this.h.now()) } };
    }
    if (path.startsWith('/api/penpals/')) throw notFound();
    return null;
  }

  routeAdmin(m: string, sub: string, body: unknown): Res | null {
    if (sub === '/penpals' && m === 'GET') return { status: 200, body: { letters: sortItems(this.h.state().items).map((x) => ({ ...summarize(x, this.h.now()), box: x.box })) } };
    const mt = SLUG_PATH.exec(sub);
    if (!mt) return null;
    const slug = mt[1]!;
    if (m === 'GET') {
      const it = this.h.state().items.find((x) => x.slug === slug);
      if (!it) throw notFound();
      return { status: 200, body: { letter: it } };
    }
    if (m === 'PUT') {
      const r = validateItem(body, this.h.state().items.filter((x) => x.slug !== slug).map((x) => x.slug));
      if (!r.item) throw bad(r.issues);
      if (r.item.slug !== slug) throw bad([{ path: 'slug', message: '地址与网址不一致' }]);
      this.h.commit((s) => {
        s.items = [...s.items.filter((x) => x.slug !== slug), r.item!];
      });
      return { status: 200, body: { letter: r.item } };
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
