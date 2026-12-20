-- L112 自动开发日志（只做加法）：关注的 GitHub 仓库 + 每个 Release 的处理记录（去重：一个版本只生成一次草稿）。
-- 旧代码不读这两张表，照常运行；回滚时可以保留。
CREATE TABLE IF NOT EXISTS devlog_sources (
  repo TEXT PRIMARY KEY,                 -- GitHub owner/name
  project TEXT NOT NULL,                 -- 文章里的项目名
  slug_prefix TEXT NOT NULL,             -- 草稿 slug：devlog-<prefix>-<版本>
  tags TEXT NOT NULL DEFAULT '[]',       -- 草稿标签（JSON 数组）
  enabled INTEGER NOT NULL DEFAULT 1,
  etag TEXT NOT NULL DEFAULT '',         -- 上次 releases 列表的 ETag（条件请求）
  baseline_at TEXT,                      -- 第一次检查的时间：那之前已有的版本只记录、不生成草稿
  last_checked_at TEXT,
  last_ok_at TEXT,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS devlog_releases (
  repo TEXT NOT NULL,
  tag TEXT NOT NULL,
  release_id INTEGER,
  name TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  status TEXT NOT NULL,                  -- baseline | drafted | exists | failed
  post_slug TEXT,                        -- 生成的草稿（posts.slug）
  mode TEXT NOT NULL DEFAULT '',         -- template | ai
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (repo, tag)
);
CREATE INDEX IF NOT EXISTS idx_devlog_releases_published ON devlog_releases (published_at DESC);
INSERT OR IGNORE INTO devlog_sources (repo, project, slug_prefix, tags, created_at) VALUES
  ('HarrisonCN/Motionary', 'Motionary', 'motionary', '["Motionary","动效","开源","版本更新"]', '2026-12-20T00:00:00.000Z'),
  ('HarrisonCN/sigilrail', 'Sigilrail', 'sigilrail', '["Sigilrail","MCP","AI 安全","版本更新"]', '2026-12-20T00:00:01.000Z');
