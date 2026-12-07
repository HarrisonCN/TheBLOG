-- L77 / v1.77.0 每日一问（只做加法）：一条一行，正文整份存成 JSON（prompts-core.validateItem 校验后写入）
CREATE TABLE IF NOT EXISTS prompts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_prompts_status_date ON prompts (status, date DESC, slug);
