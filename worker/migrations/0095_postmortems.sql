-- L117 / v1.117.0 事故复盘（只做加法）：一条复盘一行，整份存成 JSON（postmortems-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS postmortems (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_postmortems_status_date ON postmortems (status, date DESC, slug);
