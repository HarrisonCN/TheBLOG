-- L75 / v1.75.0 社区维基（只做加法）：一条一行，正文整份存成 JSON（wiki-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS wiki (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wiki_status_date ON wiki (status, date DESC, slug);
