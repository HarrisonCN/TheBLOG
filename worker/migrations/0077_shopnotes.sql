-- L97 / v1.97.0 探店笔记（只做加法）：一篇探店笔记一行，整份存成 JSON（shopnotes-core.validateItem 校验后写入）；「想去清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS shopnotes (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shopnotes_status_date ON shopnotes (status, date DESC, slug);
