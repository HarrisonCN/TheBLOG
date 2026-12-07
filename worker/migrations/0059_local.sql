-- L76 / v1.76.0 同城与校园（只做加法）：一条一行，正文整份存成 JSON（local-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS local (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_local_status_date ON local (status, date DESC, slug);
