-- L87 / v1.87.0 趣味测验（只做加法）：一套测验一行，整份存成 JSON（quiz-core.validateItem 校验后写入）；作答与成绩只在读者本机，不进数据库
CREATE TABLE IF NOT EXISTS quiz (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_status_date ON quiz (status, date DESC, slug);
