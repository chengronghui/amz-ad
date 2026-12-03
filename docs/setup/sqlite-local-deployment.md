# SQLite 本机部署记录

- 日期：2026-12-01
- 目标目录：`D:\server`
- 运行方式：Windows PowerShell 前台进程（不是 Windows 服务）
- 监听地址：`127.0.0.1:3000`，仅本机访问
- `D:\server` ACL 仅授予当前用户、Administrators、SYSTEM；`.env`、首登凭据、数据库及备份不对其他普通账户开放
- 数据库：SQLite 文件 `D:\server\data\amz-ad.sqlite`
- 页面：React/Vite 构建产物，由 Fastify 同源服务
- 外部接口：Ads API、SP-API、领星 ERP、西柚、sorftime、LLM、对象存储全部使用 mock adapter

## SQLite 安装

- SQLite CLI 版本：3.50.4
- 安装目录：`D:\tools\sqlite`
- 用户 PATH 已加入 `D:\tools\sqlite`
- Node 运行时通过 Node 24 的内置 `node:sqlite` 访问数据库，不依赖原生 npm 驱动。
- SQLite 迁移由保留的 PostgreSQL Drizzle SQL 转换生成，位置：`drizzle-sqlite/0000_initial.sql`；39 张表可由 SQLite CLI 成功建表。

## 部署结构

```text
D:\server\
  .env                 本机运行配置
  first-login.txt      首次登录用户名和随机密码（妥善保管）
  app\
    dist\             编译后的 API 和页面
    drizzle-sqlite\    SQLite 初始化迁移
    node_modules\      生产依赖
    package.json
    pnpm-lock.yaml
  data\amz-ad.sqlite   SQLite 数据库
  logs\                前台启动日志
  backups\             SQLite 备份文件
  scripts\start.ps1    前台启动
  scripts\stop.ps1     前台停止脚本
  scripts\backup.ps1   SQLite 在线备份
```

## 启动与停止

```powershell
# 在 PowerShell 中启动，窗口保持运行
& 'D:\server\scripts\start.ps1'

# 浏览器访问
http://127.0.0.1:3000

# 也可在第二个 PowerShell 中停止
& 'D:\server\scripts\stop.ps1'
```

首次启动会自动应用 SQLite 迁移、创建默认管理员、载入原型 mock 数据，并初始化规则候选。随机首登密码仅在 ACL 受限的 `D:\server\first-login.txt` 保存；请先复制到密码管理器，再删除该文件。当前阶段尚未提供页面内密码轮换功能。

## 数据备份

```powershell
& 'D:\server\scripts\backup.ps1'
```

脚本使用 SQLite CLI 的 `.backup` 命令，可在 WAL 模式运行时创建一致性备份。

## 验证记录

| 检查 | 结果 |
|---|---|
| SQLite CLI `sqlite3 --version` | 3.50.4 |
| Node `node:sqlite` | SQLite 3.53.3 |
| SQLite schema 创建 | 39 张表成功 |
| 单元测试 | 162 项通过（16 个文件） |
| 集成测试 | 6 项通过，全部使用临时 SQLite + mock |
| `pnpm typecheck` | 通过 |
| 前后端生产构建 | 通过 |
| 部署 `/health` | HTTP 200 |
| 部署首页 `/` | HTTP 200，标题与静态资源已验证 |
| 部署登录 API | 用户名密码登录、会话及 `/api/auth/me` 均成功 |
| 部署总览/提案 API | 总览数据、12 条待审原型提案可读 |
| SQLite 数据 | 1 用户、16 条 change_orders、19 条 mock 搜索词明细、39 个业务表 + 迁移表 |
| 监听地址 | 127.0.0.1:3000 |
| 备份 | `D:\server\backups\amz-ad-20261201-091037.sqlite` 已生成 |
| ACL | `D:\server` 限制为当前用户、Administrators、SYSTEM |

## PostgreSQL 切换说明

PostgreSQL Drizzle schema 与 `drizzle/` 迁移保留；当前工作台数据仓储运行在 SQLite。切换 PostgreSQL 前，需要为 `WorkspaceService` 实现 PostgreSQL repository，并为 PG 部署路径补集成验证；不会把 SQLite 文件直接转换成 PostgreSQL 文件。
