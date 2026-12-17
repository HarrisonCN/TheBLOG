-- 1.92 MCP OAuth 2.1：Claude 等 MCP 客户端经「站长登录 + 同意页」换取访问令牌（只新增表，不改旧表）。
-- 旧的 Bearer 令牌（API_TOKEN_HASH、mcp_… 会员令牌）照常可用。
-- 回滚：DROP TABLE oauth_audit; DROP TABLE oauth_grants; DROP TABLE oauth_codes; DROP TABLE oauth_clients;

-- 客户端：动态注册（dcr）或客户端元数据文档（cimd，client_id 就是 https 地址，缓存 24 小时）
CREATE TABLE IF NOT EXISTS oauth_clients (
  client_id      TEXT PRIMARY KEY,
  kind           TEXT NOT NULL CHECK (kind IN ('dcr', 'cimd')),
  client_name    TEXT NOT NULL DEFAULT '',
  client_uri     TEXT NOT NULL DEFAULT '',
  redirect_uris  TEXT NOT NULL,            -- JSON 数组
  created_at     INTEGER NOT NULL,         -- unix 秒
  fetched_at     INTEGER,                  -- cimd：上次抓取元数据文档的时间
  last_used_at   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_oauth_clients_created ON oauth_clients (kind, created_at);

-- 授权码：只存哈希，2 分钟有效，只能兑换一次（重复兑换 → 吊销由它产生的授权）
CREATE TABLE IF NOT EXISTS oauth_codes (
  code_hash       TEXT PRIMARY KEY,
  client_id       TEXT NOT NULL,
  redirect_uri    TEXT NOT NULL,
  code_challenge  TEXT NOT NULL,
  scope           TEXT NOT NULL,
  resource        TEXT NOT NULL,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL,
  used_at         INTEGER,
  grant_id        INTEGER
);
CREATE INDEX IF NOT EXISTS idx_oauth_codes_expires ON oauth_codes (expires_at);

-- 授权：站长每点一次「允许」就是一条；当前的访问令牌 / 刷新令牌（都只存哈希）随刷新轮换
CREATE TABLE IF NOT EXISTS oauth_grants (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id           TEXT NOT NULL,
  client_name         TEXT NOT NULL DEFAULT '',
  redirect_host       TEXT NOT NULL DEFAULT '',
  scope               TEXT NOT NULL,
  resource            TEXT NOT NULL,
  access_hash         TEXT,
  access_expires_at   INTEGER,
  refresh_hash        TEXT,
  prev_refresh_hash   TEXT,
  refresh_expires_at  INTEGER,
  created_at          INTEGER NOT NULL,
  last_used_at        INTEGER,
  revoked_at          INTEGER,
  revoked_reason      TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_oauth_grants_access ON oauth_grants (access_hash);
CREATE UNIQUE INDEX IF NOT EXISTS idx_oauth_grants_refresh ON oauth_grants (refresh_hash);
CREATE INDEX IF NOT EXISTS idx_oauth_grants_prev ON oauth_grants (prev_refresh_hash);

-- 用 OAuth 令牌调用 MCP 工具的审计（授权撤销后保留：不加外键）
CREATE TABLE IF NOT EXISTS oauth_audit (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  grant_id    INTEGER NOT NULL,
  method      TEXT NOT NULL,
  tool        TEXT NOT NULL DEFAULT '',
  ok          INTEGER NOT NULL DEFAULT 1,
  code        TEXT NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_oauth_audit_grant ON oauth_audit (grant_id, id DESC);
