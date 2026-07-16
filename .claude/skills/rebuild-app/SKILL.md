---
description: 重新打包黑马记账为 Windows 安装程序（.exe）
argument-hint: ""
allowed-tools:
  - Bash
disable-model-invocation: true
---

# 重新打包黑马记账应用

请执行以下步骤：

## 1. 开始打包

在项目根目录运行：

```bash
npm run package:win
```

> 这个命令会先编译代码（electron-vite build），再用 electron-builder 打包成 Windows 安装程序。

## 2. 等待打包完成

- 打包过程需要 **几分钟**，请耐心等待
- 控制台会显示 electron-builder 的打包进度
- 打包完成后，安装包会生成在 `release/` 目录

## 3. 完成后告知用户

打包成功后，告诉我：
- 安装包文件名和大小
- 保存在哪个目录
- 上次打包的大小是 103MB，可以对比一下变化

## 4. 如果打包失败

常见问题：
- better-sqlite3 未编译：先运行 `npx @electron/rebuild`
- 网络问题下载 Electron 失败：检查镜像源配置
