---
description: 启动黑马记账应用（开发模式），打开 Electron 窗口
argument-hint: ""
allowed-tools:
  - Bash
disable-model-invocation: true
---

# 启动黑马记账应用

请执行以下步骤启动应用：

## 1. 启动应用

在项目根目录运行：

```bash
npm run dev
```

> 这个命令会自动调用 `scripts/dev.js`，它会先清除 `ELECTRON_RUN_AS_NODE` 环境变量，然后再启动 Electron 开发服务器。

## 2. 等待启动

- 启动需要几秒钟，控制台会显示 electron-vite 的构建进度
- 构建完成后，会自动弹出「黑马记账」的桌面窗口

## 3. 如果启动失败

检查以下几点：
- 是否已经运行过 `npm install` 安装依赖
- better-sqlite3 是否需要重新编译（运行 `npx @electron/rebuild`）
- 是否有其他 Electron 进程占用端口
