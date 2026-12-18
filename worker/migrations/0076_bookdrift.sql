-- L96 / v1.96.0 图书漂流（只做加法）：一本漂流书一行，整份存成 JSON（bookdrift-core.validateItem 校验后写入）；「我想接力」只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS bookdrift (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookdrift_status_date ON bookdrift (status, date DESC, slug);
