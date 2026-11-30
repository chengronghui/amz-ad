# GitHub 提交过程记录（amz-ad）

- **记录时间**：2026-11-30 12:57（UTC+08:00）
- **远程仓库**：https://github.com/chengronghui/amz-ad.git
- **本地目录**：`D:\opencode-projects\amz`
- **目标分支**：`main`
- **最终结果**：推送成功，远程 `main` = `355f2e3`

---

## 1. 环境准备

| 项 | 值 |
|---|---|
| 操作系统 | Windows |
| Git | 2.56.1.windows.1（当前用户安装） |
| Git 路径 | `C:\Users\cheng.ronghui\AppData\Local\Programs\Git\cmd\git.exe` |
| 提交身份 | `reggie <ronghui_cheng@yeah.net>` |
| GitHub 认证 | Git Credential Manager，账号 `chengronghui` |
| 凭据管理器 | `C:\Users\cheng.ronghui\AppData\Local\Programs\Git\ucrt64\bin\git-credential-manager.exe` |

> 说明：系统 PATH 在新终端中已包含 Git；本次自动化命令使用完整路径，避免旧会话 PATH 未刷新。

---

## 2. 提交前检查

### 2.1 目录内容

```
.git/
.gitignore
docs/sa/prd.md
docs/sa/rules.md
docs/sa/data-model.md
origin-req/*.html      （20 个原始需求 HTML）
prototype/index.html
```

- 总大小约 3.69 MB。
- `.git` 已存在，但**尚无任何提交**，分支为 `master`。

### 2.2 敏感信息扫描

扫描规则：

- `ghp_*`、`github_pat_*`
- `AKIA*`（AWS Access Key）
- `sk-*`
- `-----BEGIN ... PRIVATE KEY-----`
- `password = "..."`、`secret = "..."`

结果：`NO_SECRET_PATTERNS_FOUND`，未发现密钥/令牌/私钥。

### 2.3 远程仓库检查

```
git ls-remote https://github.com/chengronghui/amz-ad.git
```

结果：远程 `main` 已存在一个初始提交 `7cb3540`，内容仅 `README.md`：

```markdown
# amz-ad
亚马逊电商广告管理
```

结论：远程不是空仓库，不能直接强推；需要合并历史。

---

## 3. 本地初始化与首次提交

### 3.1 新建 `.gitignore`

忽略系统文件、IDE 配置、环境变量、证书、日志与临时目录；保留 `.env.example`。

### 3.2 切换分支并提交

```powershell
git config core.quotepath false
git symbolic-ref HEAD refs/heads/main
git add -A
git commit -m "docs: add Amazon ads assistant PRD, rules and data model"
```

结果：

```
[main (root-commit) ae0b640] docs: add Amazon ads assistant PRD, rules and data model
26 files changed, 14783 insertions(+)
```

说明：Git 提示 `LF will be replaced by CRLF`，这是 Windows 默认 `core.autocrlf=true` 的正常行为，不影响内容。

---

## 4. 合并远程历史

```powershell
git remote add origin https://github.com/chengronghui/amz-ad.git
git fetch origin main
git merge origin/main --allow-unrelated-histories -m "chore: merge remote initial README"
```

结果：

```
Merge made by the 'ort' strategy.
README.md | 2 ++
1 file changed, 2 insertions(+)
```

合并后历史：

```
*   355f2e3 (HEAD -> main) chore: merge remote initial README
|\
| * 7cb3540 (origin/main) Initial commit
* ae0b640 docs: add Amazon ads assistant PRD, rules and data model
```

---

## 5. GitHub 认证与推送

### 5.1 认证

首次推送时无缓存凭据，报错：

```
fatal: could not read Username for 'https://github.com': terminal prompts disabled
```

使用 Git Credential Manager 登录：

```powershell
$env:Path = "C:\Users\cheng.ronghui\AppData\Local\Programs\Git\cmd;C:\Users\cheng.ronghui\AppData\Local\Programs\Git\ucrt64\bin;$env:Path"
git-credential-manager github login
git-credential-manager github list
```

结果：账号 `chengronghui` 登录成功。

### 5.2 推送

```powershell
git push -u origin main
```

结果：

```
branch 'main' set up to track 'origin/main'.
To https://github.com/chengronghui/amz-ad.git
   7cb3540..355f2e3  main -> main
```

退出码：`0`。

---

## 6. 最终状态

```powershell
git status --short --branch
# ## main...origin/main

git ls-remote origin refs/heads/main
# 355f2e3c3125b6c55eadd40036d80c1ac076f9e2  refs/heads/main
```

| 项 | 值 |
|---|---|
| 本地分支 | `main` |
| 远程分支 | `origin/main` |
| 远程 HEAD | `355f2e3` |
| 工作区 | 干净 |
| 首次内容提交 | `ae0b640` |
| 合并提交 | `355f2e3` |
| 记录文档提交 | 见 `git log` 最新一条 |

---

## 7. 命令速查

```powershell
# 查看状态
git status
git log --oneline --graph --decorate

# 提交后续修改
git add -A
git commit -m "说明"
git push

# 查看远程
git remote -v
git ls-remote origin

# 重新登录 GitHub
git-credential-manager github login
git-credential-manager github list
```

---

## 8. 备注

1. 远程初始 `README.md` 已保留，未被覆盖。
2. 本地与远程历史通过 `--allow-unrelated-histories` 合并，未使用强制推送。
3. 本次未提交任何密钥、令牌、`.env` 或证书文件。
4. 若后续新增敏感配置，确认已加入 `.gitignore` 再提交。
