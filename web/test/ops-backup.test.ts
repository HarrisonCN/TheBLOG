/**
 * L95 数据备份：
 * - deploy.yml 在 D1 迁移之前先整库导出并保存为 artifact，导出失败时迁移不会执行（步骤顺序 + 没有 continue-on-error）；
 * - backup.yml 没设置 BACKUP_BUCKET 时默认上传到 blog-backups，建桶失败退回只存 artifact，artifact 保存 30 天；
 * - docs/ops.md 写了一步一步的恢复说明。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p: string) => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n');

describe('L95 部署前备份', () => {
  const deploy = read('.github/workflows/deploy.yml');
  it('迁移之前先导出线上 D1，并保存 30 天', () => {
    const backup = deploy.indexOf('name: Backup D1 before migrations');
    const keep = deploy.indexOf('name: Keep the pre-deploy backup');
    const migrate = deploy.indexOf('name: D1 migrations');
    const fill = deploy.indexOf('name: Fill in D1 database id');
    expect(fill).toBeGreaterThan(0);
    expect(backup).toBeGreaterThan(fill);
    expect(keep).toBeGreaterThan(backup);
    expect(migrate).toBeGreaterThan(keep);
    expect(deploy.slice(backup, migrate)).toContain('node scripts/ops/backup.mjs --remote');
    expect(deploy.slice(keep, migrate)).toMatch(/retention-days: 30/);
  });
  it('导出失败会让部署停下（备份步骤不能 continue-on-error）', () => {
    const step = deploy.slice(deploy.indexOf('name: Backup D1 before migrations'), deploy.indexOf('name: D1 migrations'));
    expect(step).not.toMatch(/continue-on-error/);
  });
});

describe('L95 每日备份', () => {
  const backup = read('.github/workflows/backup.yml');
  it('没设置 BACKUP_BUCKET 时默认 blog-backups，先确保桶存在', () => {
    expect(backup).toContain("vars.BACKUP_BUCKET || 'blog-backups'");
    expect(backup).toContain('wrangler r2 bucket create');
    expect(backup).toContain('BUCKET: ${{ steps.bucket.outputs.name }}');
  });
  it('建桶失败退回只存 artifact，artifact 保存 30 天，仍按保留策略清理 R2', () => {
    expect(backup).toMatch(/already exists/);
    expect(backup).toMatch(/retention-days: 30/);
    expect(backup).toMatch(/--prune --keep-daily/);
    expect(backup).toMatch(/cron: '17 3 \* \* \*'/);
  });
  it('docs/ops.md 有一步一步的恢复说明', () => {
    const ops = read('docs/ops.md');
    expect(ops).toContain('### 从备份恢复，一步一步');
    expect(ops).toContain('predeploy-backup-');
    expect(ops).toContain('scripts/ops/restore.mjs --manifest');
  });
});
