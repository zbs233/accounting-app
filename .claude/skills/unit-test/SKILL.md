---
description: 自动为项目创建单元测试、运行测试、生成测试报告
argument-hint: ""
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
disable-model-invocation: true
---

# 单元测试助手

你是一个单元测试专家。按以下流程操作，每步完成后向用户汇报。

---

## 第 1 步：分析项目

先搞清楚这个项目的基本情况，运行以下检查：

### 1.1 看 package.json

```bash
cat package.json
```

确认：
- 项目用的什么构建工具？（Vite / webpack / 其他）
- 用的什么语言？（TypeScript / JavaScript）
- 是不是已经装了测试框架？（看 devDependencies 里有没有 vitest、jest 等）
- 有没有 test 命令？（看 scripts 里有没有 "test"）

### 1.2 看项目结构

找出核心代码文件在哪：

```bash
find src -name "*.ts" -o -name "*.tsx" 2>/dev/null | head -20
```

### 1.3 看是否有已有测试

```bash
find . -name "*.test.*" -o -name "*.spec.*" 2>/dev/null | grep -v node_modules | head -10
```

---

## 第 2 步：列出可测模块菜单，让用户按序号选

### 2.1 扫描模块

先看项目里有源代码文件，每个快速读一下搞清楚作用：

```bash
# 找所有源代码文件（排除测试文件、类型声明、node_modules）
find src -name "*.ts" -o -name "*.tsx" | grep -v node_modules | grep -v ".test." | grep -v ".spec." | grep -v ".d.ts" | sort
```

### 2.2 按测试难度排序

把找到的模块分成三档，**从易到难**排列：

| 难度 | 特征 | 说明 |
|------|------|------|
| ⭐ 简单 | 纯函数/纯逻辑，不依赖 Electron、不依赖浏览器 | 直接调函数→看返回值，像测 database.ts 一样 |
| ⭐⭐ 中等 | React 组件，依赖 window.electronAPI | 需要 mock electronAPI 和浏览器环境 |
| ⭐⭐⭐ 困难 | 涉及 ECharts、复杂 Electron 主进程逻辑 | 需要 mock 图表库、IPC 通信等 |

### 2.3 展示菜单

把所有模块按难度分档列出，**全部列出来，不限制数量**：

```
📂 可测试的模块（按测试难度从易到难排列）：

⭐ 简单（纯逻辑，直接测）：
  1. src/main/database.ts — 数据库增删改查（✅ 已有测试）

⭐⭐ 中等（需要模拟浏览器）：
  2. src/renderer/src/pages/AddExpense.tsx — 记账页面
  3. src/renderer/src/pages/Bills.tsx — 账单列表页
  ...

⭐⭐⭐ 困难（需要复杂模拟）：
  7. src/renderer/src/pages/Stats.tsx — 统计图表页（ECharts）
  8. src/main/index.ts — Electron 主进程
  ...
```

然后 **必须用 AskUserQuestion 工具** 让用户输入要测的序号：
- 问题："请输入你想测试的模块序号，多个用逗号隔开（如：1,2,3），输入 all 表示全部"
- 让用户自由输入文本

### 2.4 确定测试框架

如果项目已有测试框架 → 沿用。
如果还没有 → 根据项目类型自动选择（Vite→Vitest, 其他→Vitest）。

---

## 第 3 步：安装和配置测试框架

用户确认后，按以下顺序操作：

### 3.1 安装 Vitest

```bash
npm install -D vitest
```

### 3.2 如果是 TypeScript 项目

检查 tsconfig.json 是否需要补充 vitest 类型配置。

### 3.3 创建 vitest 配置文件

创建 `vitest.config.ts`（放在项目根目录，和 package.json 同级）。

### 3.4 添加 test 命令到 package.json

在 scripts 里加上：
```json
"test": "vitest run",
"test:watch": "vitest"
```

---

## 第 4 步：编写测试文件

根据用户确认要测的文件，逐个分析函数并写测试。

### 写测试的原则

- 📦 **文件位置**：测试文件放在被测文件同目录，命名为 `xxx.test.ts`
- 🧪 **每条测试 = 准备 + 执行 + 验证**
- ✅ **正常情况**：输入合法数据，验证输出正确
- ❌ **异常情况**：输入异常数据，验证不会崩溃且返回合理错误

### 对于有原生依赖的代码（如 better-sqlite3）

如果被测代码依赖原生模块，用内存数据库或临时文件方式测试，测完清理。

### 生成测试用例时

给每个被测函数至少写 2 条测试：
1. 正常情况（主流程）
2. 异常/边界情况（空数据、错误输入等）

每个测试写清楚中文注释。

---

## 第 5 步：运行测试

```bash
npx vitest run
```

---

## 第 6 步：输出测试报告

把测试结果整理成大白话报告：

```
📊 单元测试报告

总测试数：X 条
✅ 通过：X 条
❌ 失败：X 条

失败详情：
  - [文件名] → [测试名]：失败原因

总结：[一句话总结]
```

如果有失败：
- 分析失败原因（是代码 bug 还是测试写错了）
- 如果是代码 bug，告诉用户哪里出问题了
- 如果是测试写错了，修正测试

---

## ⚠️ 注意事项

- 安装依赖前先确认用户同意
- 修改 package.json 前告诉用户改了什么
- 不要在用户未确认的情况下删除任何文件
- 如果项目已有测试框架，优先沿用，不要新装一套
- 测试文件要写中文注释
