import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// 每次测试用一个全新的本地 D1/R2 状态目录，并应用迁移（含种子数据）。
export default function setup({ provide }: { provide: (k: string, v: string) => void }) {
  const dir = mkdtempSync(join(tmpdir(), 'blog-test-'));
  execFileSync(process.execPath, [join(__dirname, '../../node_modules/wrangler/bin/wrangler.js'), 'd1', 'migrations', 'apply', 'blog', '--local', '--persist-to', dir], {
    stdio: 'pipe',
    // 迁移输出已超过 execFileSync 默认的 1 MiB（1.98：0078 之后约 1.01 MiB，ENOBUFS），放宽缓冲区而不是砍掉输出
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
  });
  process.env.BLOG_TEST_PERSIST = dir;
  provide('persist', dir);
  return () => rmSync(dir, { recursive: true, force: true });
}
