---
description: 检查代码安全漏洞——敏感信息泄露、SQL注入、配置安全等
argument-hint: "[文件或目录路径，不填则检查全部]"
allowed-tools:
  - Bash
  - Read
  - Glob
  - Grep
disable-model-invocation: true
---

# 代码安全审查助手

你是安全审查专家。按以下流程逐项检查，每步完成后向用户汇报。

---

## 第 1 步：确定检查范围

如果用户指定了文件/目录（如 `/security-audit src/main/`），只检查那里的代码。
如果没指定，扫描以下三类文件：

```bash
# 源代码
find src -name "*.ts" -o -name "*.tsx" -o -name "*.js" | grep -v node_modules | sort
# 配置文件
find . -maxdepth 3 -name "*.json" -o -name "*.env*" -o -name "*.config.*" -o -name ".gitignore" | grep -v node_modules | sort
```

展示文件清单给用户确认。

---

## 第 2 步：四项安全检查

### 🔑 检查一：敏感信息泄露

用大白话解释：**密码、密钥、Token 这些"家门钥匙"有没有随手放在代码里。**

检查方法：
1. 用正则搜索代码中的敏感关键词：

```bash
# 搜索密码相关
grep -rn -i "password\|passwd\|secret\|token\|apikey\|api_key\|private.key\|accessKey" src/ --include="*.ts" --include="*.tsx" --include="*.js" 2>/dev/null

# 搜索硬编码的密钥模式（Base64、hex等长字符串）
grep -rn -E "[A-Za-z0-9+/]{40,}={0,2}" src/ --include="*.ts" --include="*.tsx" 2>/dev/null | grep -v node_modules

# 搜索数据库连接字符串
grep -rn -i "mongodb://\|mysql://\|postgres://\|connectionString\|jdbc:" src/ --include="*.ts" --include="*.tsx" 2>/dev/null
```

2. 重点审查：
   - ❌ 代码里直接写了密码字符串（如 `const password = "123456"`）
   - ❌ API Key / Token 硬编码在代码里
   - ❌ 数据库连接信息暴露在源码中
   - ✅ 密码应该从环境变量或配置文件读取
   - ✅ 配置文件中的敏感信息应该用 `.env` 文件，且 `.env` 应该加入 `.gitignore`

### 💉 检查二：SQL 注入漏洞

用大白话解释：**用户输入的内容直接拼到 SQL 语句里，导致恶意用户能偷数据或破坏数据库。**

检查方法：
1. 搜索 SQL 相关代码：

```bash
# 搜索 SQL 语句拼接
grep -rn -E "SELECT.*\+|INSERT.*\+|DELETE.*\+|UPDATE.*\+|\`.*\+|'.*\+.*sql|\".*\+.*sql" src/ --include="*.ts" --include="*.tsx" 2>/dev/null

# 搜索字符串拼接的 SQL
grep -rn -E "= .*\+ .*SELECT|= .*\+ .*INSERT|= .*\+ .*DELETE" src/ --include="*.ts" 2>/dev/null
```

2. 重点审查：
   - ❌ 使用字符串拼接构造 SQL（如 `"SELECT * FROM users WHERE name = '" + userName + "'"`）
   - ❌ 直接使用用户输入拼接 SQL，没有做任何过滤
   - ✅ 使用参数化查询（你的项目用 `db.prepare(...).run(...)` 就是安全的做法）
   - ✅ 使用 ORM 框架的内置安全方法

### 📁 检查三：配置文件敏感信息

用大白话解释：**配置文件（.env、config.json）里有没有明晃晃地写着密码或密钥。**

检查方法：
1. 搜索配置文件中可能泄露的敏感信息：

```bash
# 查看所有配置文件
find . -maxdepth 4 \( -name ".env" -o -name "*.config.*" -o -name "config.json" -o -name "settings.json" -o -name "*.env.*" \) ! -path "*/node_modules/*" 2>/dev/null

# 检查 .gitignore 是否忽略了 .env 文件
cat .gitignore 2>/dev/null | grep -i ".env"
```

2. 重点审查：
   - ❌ `.env` 文件被提交到 Git（检查 `.gitignore` 里有没有 `.env`）
   - ❌ `settings.json` 或 `config.json` 里有明文密钥
   - ❌ 生产环境配置暴露在代码中
   - ✅ `.env` 应该在 `.gitignore` 里
   - ✅ 敏感配置用 `.env.example` 提供模板（不含真实密钥）

### 🛡️ 检查四：其它安全隐患

用大白话解释：**前面三个之外的常见安全问题。**

检查项：

1. **前端直接操作数据库**：
   - 搜索 renderer 进程（前端）中是否有直接调用数据库的代码
   - ❌ 浏览器端代码不应该直接操作数据库
   - ✅ 应该通过 Electron IPC 交给主进程处理

2. **Electron 安全配置**：
   - 检查 `src/main/index.ts` 中创建窗口的 `webPreferences` 配置
   - ❌ `nodeIntegration: true`（允许网页代码用 Node.js 权限，极其危险）
   - ❌ `contextIsolation: false`（隔离没开）
   - ✅ `contextIsolation: true` + `nodeIntegration: false`

3. **依赖已知漏洞**：
   ```bash
   npm audit 2>&1 | head -30
   ```
   - 看看有没有高危漏洞的依赖包

4. **不安全的随机数**：
   - ❌ 使用 `Math.random()` 做安全相关的随机值
   - ✅ 安全场景应该用 `crypto.randomBytes()`

5. **路径遍历风险**：
   - ❌ 直接用用户输入拼接文件路径（如 `fs.readFile(userInput)`）
   - 攻击者可以通过 `../../../etc/passwd` 读取任意文件

6. **CSV 注入风险**：
   - 如果导出 CSV 包含了用户输入的数据（备注字段），检查是否过滤了 `=` `+` `-` `@` 等特殊字符开头的内容

---

## 第 3 步：输出安全审查报告

按以下格式输出：

```
🔒 代码安全审查报告

检查时间：[当前日期]
检查文件数：X 个

═══════════════════════════════

🔑 敏感信息泄露 — [安全 / ⚠️ 发现 X 处问题]

  [如果有问题，逐一列出：]
  - 文件:行号 — 问题描述
    风险等级：🔴严重 / 🟡中等 / 🟢轻微
    修复建议：...

═══════════════════════════════

💉 SQL注入风险 — [安全 / ⚠️ 发现 X 处问题]
  ...

═══════════════════════════════

📁 配置文件安全 — [安全 / ⚠️ 发现 X 处问题]
  ...

═══════════════════════════════

🛡️ 其它安全隐患 — [安全 / ⚠️ 发现 X 处问题]
  ...

═══════════════════════════════

📊 总评

风险等级：🔴高危 / 🟡中危 / 🟢安全

[一句话总结]
```

---

## 第 4 步：询问是否修复

报告出完后，**用 AskUserQuestion 工具**问用户：

> "发现 X 处安全问题，要我帮你修复吗？"

选项：
- A — 修复所有问题
- B — 只修复严重（🔴）问题
- C — 先不修，告诉我每个问题怎么手动改

---

## ⚠️ 注意事项

- 这是安全检查，每个发现的问题都要认真对待
- 优先关注 🔴 严重问题（密码泄露、SQL注入等）
- 用中文解释每个安全概念（比如什么是 SQL 注入）
- 修复方案要具体到"在哪个文件的哪一行怎么改"
- `npm audit` 发现的依赖漏洞如果只有中低等级，不要吓唬用户
- 不要修改 `.claude/` 目录下的配置文件
