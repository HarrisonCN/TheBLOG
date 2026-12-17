# MCP OAuth 2.1（1.92）

Claude（网页、桌面、手机、Cowork）的**自定义连接器**只填一个服务器地址，不能填 `Authorization` 头。它按
[MCP 授权规范](https://modelcontextprotocol.io/specification/draft/basic/authorization) 走 OAuth。1.92 起，博客
Worker 自己就是授权服务器，`/mcp` 同时接受三种令牌：

| 令牌 | 来源 | 权限 |
|---|---|---|
| 站长 API 令牌 | `API_TOKEN_HASH` 环境变量（老方式，照常可用） | 全部 |
| 会员令牌 `mcp_…` | 会员在「开放接口」页自己创建（L20） | 只读 / 作者 / 审核员 |
| **OAuth 访问令牌 `oat_…`** | 站长在授权页同意后发给 Claude 等应用 | 只读 / 审核员 / 站长，授权时选 |

## 流程

1. 客户端不带令牌请求 `/mcp` → `401`，`WWW-Authenticate: Bearer resource_metadata="https://<域名>/.well-known/oauth-protected-resource/mcp", scope="admin"`。
2. 受保护资源元数据（RFC 9728）指向授权服务器（就是 `https://<域名>`）；授权服务器元数据在
   `/.well-known/oauth-authorization-server`（RFC 8414）。
3. 客户端注册：动态注册 `POST /api/oauth/register`（RFC 7591，Claude 网页用），或客户端元数据文档
   （CIMD：`client_id` 本身是 https 地址，Claude Code 用；缓存 24 小时，不跟随跳转、不访问内网）。
4. 浏览器打开授权页 `GET /api/oauth/authorize`（必须 PKCE S256，`resource` 只能是本站 `/mcp`）。
5. 站长在授权页输入**后台密码**，开了二次验证还要**验证码 / 恢复码**，选择权限，点「允许连接」。
6. 带 `code`、`state`、`iss`（RFC 9207）跳回应用；应用到 `POST /api/oauth/token` 用授权码 + `code_verifier` 换令牌。
7. 访问令牌 1 小时；刷新令牌 30 天没用就失效，每次刷新都轮换。

## 安全设计

- **只有站长能授权**：授权页自己要密码（和后台登录共用按 IP 的失败计数：15 分钟 5 次）和二次验证（共用防重放、限流）。
  不依赖后台 Cookie。
- **防开放重定向**：`client_id` 不认识或回调地址对不上时只显示错误页，绝不跳转。回调只允许 https（非内网），
  以及 RFC 8252 的本机回环 http（`localhost` / `127.0.0.1` / `[::1]`，端口不限，给 Claude Code 用；授权页会警告）。
- **防篡改**：授权页的参数在打开时校验，签名（HMAC，10 分钟）后放进隐藏字段，提交时只认签名过的参数；权限只能降不能升。
- 授权页：`frame-ancestors 'none'`、`form-action` 只允许本站和回调站、`no-store`；显示应用名（动态注册的名字是自报的，
  页面会说明）和「完成后返回」的主机。
- **令牌**：只存 SHA-256；绑定资源 `https://<域名>/mcp`（受众不对不认）；授权码 2 分钟、只能用一次，
  重复兑换或旧刷新令牌再出现 → 整条授权吊销并记安全事件 `oauth_token_reuse`。
- OAuth 令牌只能用在 `/mcp`，不能当后台会话或 `/api/admin` 令牌。
- **审计**：授权、拒绝、撤销、重放写进后台安全记录；每次工具调用写 `oauth_audit`（180 天）。
- **撤销**：后台「二次验证」页 →「已连接的 AI 应用（MCP）」，可逐个或全部撤销；应用也可以调用
  `POST /api/oauth/revoke`（RFC 7009）自己断开。
- 服务端说明（`instructions`）会提醒经 OAuth 接入的 AI：发布 / 撤回文章、删除内容、发消息、改设置前，先征得站长同意。

## 权限（scope）

| scope | 说明 |
|---|---|
| `read-public` | 只读公开内容 |
| `moderator` | 社区审核 |
| `admin` | 站长（全部工具），**默认**：连接 Claude 是为了写文章、管网站，这些工具都要站长权限；授权页可以降级 |

`offline_access` 会被接受（并忽略）：刷新令牌总是会发。会员级「作者」权限需要会员身份，OAuth 授权页只给站长用，所以不提供。

## 部署

- 迁移 `0074_oauth.sql` 只新增 4 张表；旧前端 / 旧 Worker 都不受影响。
- `wrangler.jsonc` 新增路由 `<域名>/.well-known/oauth-*`（元数据必须在根路径）。
- 不需要新的密钥：签名用现有的 `JWT_SECRET`，密码用现有的 `ADMIN_PASSWORD_HASH`。
- 回滚：撤销所有授权，删掉路由即可；表可以留着（见迁移文件里的回滚语句）。
