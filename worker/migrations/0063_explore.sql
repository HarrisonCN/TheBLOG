-- L80 / v1.80.0 社区导航（只做加法）：一条一行，正文整份存成 JSON（explore-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS explore (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_explore_status_date ON explore (status, date DESC, slug);
