-- L119 / v1.119.0 论文共读（只做加法）：一条复盘一行，整份存成 JSON（papers-core.validateItem 校验后写入）；「共读单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS papers (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_papers_status_date ON papers (status, date DESC, slug);
