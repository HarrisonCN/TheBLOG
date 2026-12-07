-- L78 / v1.78.0 推荐清单（只做加法）：一条一行，正文整份存成 JSON（lists-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS lists (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lists_status_date ON lists (status, date DESC, slug);
