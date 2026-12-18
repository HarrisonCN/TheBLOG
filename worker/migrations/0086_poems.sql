-- L106 / v1.106.0 诗歌角（只做加法）：一首诗一行，整份存成 JSON（poems-core.validateItem 校验后写入）；「收藏清单」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS poems (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_poems_status_date ON poems (status, date DESC, slug);
