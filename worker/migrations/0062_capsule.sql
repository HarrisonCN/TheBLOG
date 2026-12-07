-- L79 / v1.79.0 时间胶囊（只做加法）：一条一行，正文整份存成 JSON（capsule-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS capsule (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_capsule_status_date ON capsule (status, date DESC, slug);
