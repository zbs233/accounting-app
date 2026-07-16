# 记账app

个人日常消费记账桌面应用，支持 Windows 10+ 和 macOS 12+。

## ✨ 功能

- **记账**：金额输入 + 分类选择（10大一级分类、60+二级小类）+ 日期 + 备注
- **账单**：记录列表浏览、按月份和分类筛选、删除记录
- **统计**：饼图看支出分布、柱状图看月度趋势、消费排行榜
- **分类管理**：支持自定义增删改分类，预设分类已内置
- **数据管理**：CSV 导出、数据库备份、从备份恢复

## 🛠 技术栈

| 技术 | 用途 |
|------|------|
| Electron 28 | 桌面框架（把网页打包成桌面应用） |
| React 19 + TypeScript | 前端界面 |
| Ant Design 6 | UI 组件库（按钮、表格、弹窗等） |
| SQLite (better-sqlite3) | 本地数据库（数据存电脑上，不联网） |
| ECharts 6 | 图表（饼图、柱状图） |
| dayjs | 日期处理 |

## 🚀 运行和打包

### 安装依赖

```bash
npm install
npx @electron/rebuild   # 编译 native 模块
```

### 启动开发模式

```bash
npm run dev
```

### 打包安装包

```bash
# Windows
npm run package:win

# Mac（需在 Mac 电脑上运行）
npm run package:mac
```

打包输出在 `release/` 目录。

## ⚠️ 注意事项

- 如果电脑设置了全局环境变量 `ELECTRON_RUN_AS_NODE=1`，会导致 Electron 窗口无法正常显示。项目已内置启动脚本自动处理此问题，直接用 `npm run dev` 即可。
- `better-sqlite3` 是原生模块，每次 `npm install` 后需要运行 `npx @electron/rebuild` 重新编译。

## 📁 项目结构

```
记账app/
├── src/
│   ├── main/          # Electron 主进程（窗口、IPC、数据库）
│   ├── preload/       # 预加载脚本（安全桥接）
│   └── renderer/      # 前端页面
│       └── src/
│           ├── pages/      # 4个页面：记账、账单、统计、设置
│           └── components/ # 公共组件（布局等）
├── scripts/           # 启动脚本
├── release/           # 打包输出
├── package.json       # 项目配置
└── CLAUDE.md          # 项目文档
```

## 📄 开源协议

MIT License
