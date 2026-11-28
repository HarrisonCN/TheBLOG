/** 1.60：内容栏目视图按路由懒加载；单测里一次加载全部视图，现有用例照旧同步调用 renderRoute。 */
import { loadAllRouteViews } from '../src/route-views';

await loadAllRouteViews();
