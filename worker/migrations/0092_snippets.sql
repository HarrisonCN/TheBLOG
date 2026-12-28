-- L114 / v1.114.0 代码片段（只做加法）：一份片段一行，整份存成 JSON（snippets-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS snippets (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_snippets_status_date ON snippets (status, date DESC, slug);
