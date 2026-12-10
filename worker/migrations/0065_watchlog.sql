-- L83 / v1.83.0 观影追剧记录（只做加法）：一部片子一行，整份存成 JSON（watchlog-core.validateItem 校验后写入）；追剧打卡只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS watchlog (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_watchlog_status_date ON watchlog (status, date DESC, slug);
