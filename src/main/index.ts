/**
 * Electron 主进程入口
 *
 * 这个文件是 Electron App 的"大管家"，负责：
 *   1. 创建桌面窗口（决定窗口大小、标题等）
 *   2. 注册 IPC 通信接口（让网页能调用数据库操作）
 *   3. 管理 App 生命周期（启动、退出等）
 *
 * IPC 是什么？
 *   全称 Inter-Process Communication（进程间通信）。
 *   简单说：网页（渲染进程）不能直接操作数据库（主进程），
 *   需要通过"传纸条"的方式——网页发请求，主进程处理后回结果。
 *   这样设计是为了安全：网页就算被攻击，也碰不到数据库。
 *
 * 架构示意：
 *   网页（渲染进程）  ──IPC 请求──►  主进程  ──调用──►  database.ts  ──操作──►  SQLite
 *   （界面层，不安全）              （安全层）            （数据层）            （数据库文件）
 */

import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import {
  initDatabase,
  addExpense,
  getExpenses,
  deleteExpense,
  getCategories,
  getSubCategories,
  addCategory,
  updateCategory,
  deleteCategory,
  getMonthStats,
  getMonthTotal,
  getMonthlyTrend,
  exportToCSV,
  getDbPath,
  closeDatabase
} from './database'
import { copyFileSync } from 'fs'

/**
 * 创建桌面窗口
 *
 * 设置窗口为 420x720 像素（模拟手机屏幕比例），
 * 启动时先隐藏，等内容渲染完再显示（避免白屏闪烁）。
 *
 * sandbox: false 的原因：
 *   preload 脚本需要加载 better-sqlite3（原生 C++ 模块），
 *   沙箱模式下无法加载原生模块，所以这里关了沙箱。
 *   作为补偿，通过 contextBridge 严格限制了网页能调用哪些 API。
 */
function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 420,
    height: 720,
    show: false,           // 先不显示，等 ready-to-show 再显示
    resizable: true,       // 允许用户调整窗口大小
    title: '黑马记账',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),  // preload 脚本路径
      sandbox: false       // 关闭沙箱（原因见上面注释）
    }
  })

  // 内容渲染完成后才显示窗口（防止白屏一闪而过）
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // 网页里有人点外链时，用系统默认浏览器打开
  // 不让 Electron 内部打开（防止网页跳转到奇怪的地方）
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // 开发模式：连 Vite 开发服务器（localhost:5173）
  // 生产模式：加载打包后的 HTML 文件
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/**
 * 注册 IPC 通信接口
 *
 * IPC（进程间通信）的工作方式就像打电话：
 *   网页这边拨号（ipcRenderer.invoke）
 *   → 主进程这边接听（ipcMain.handle）
 *   → 处理完了回电话（return 结果）
 *
 * 每个 handle 注册一个"电话线路"，网页通过线路名称找到对应的处理函数。
 * 比如网页调用 window.electronAPI.addExpense(data)
 *   → 实际是 ipcRenderer.invoke('add-expense', data)
 *   → 主进程 ipcMain.handle('add-expense', ...) 接到请求
 *   → 调用 database.addExpense() 写入数据
 *   → 返回 { success: true }
 */
function registerIpcHandlers(): void {
  // ---- 分类相关 ----

  /** 获取所有分类列表（一级+二级） */
  ipcMain.handle('get-categories', () => {
    return getCategories()
  })

  /** 获取某个一级分类下的所有二级小类，如选择"餐饮"→ 返回早餐、午餐... */
  ipcMain.handle('get-sub-categories', (_event, mainCategory: string) => {
    return getSubCategories(mainCategory)
  })

  /** 添加用户自定义分类 */
  ipcMain.handle('add-category', (_event, data: { name: string; subName: string }) => {
    return addCategory(data.name, data.subName)
  })

  /** 修改分类（预设分类会被拒绝） */
  ipcMain.handle('update-category', (_event, data: { id: number; name: string; subName: string }) => {
    return updateCategory(data.id, data.name, data.subName)
  })

  /** 删除分类（预设分类会被拒绝） */
  ipcMain.handle('delete-category', (_event, id: number) => {
    return deleteCategory(id)
  })

  // ---- 消费记录相关 ----

  /** 记一笔账 */
  ipcMain.handle('add-expense', (_event, data: {
    amount: number
    categoryMain: string
    categorySub: string
    date: string
    note: string
  }) => {
    addExpense(data.amount, data.categoryMain, data.categorySub, data.date, data.note)
    return { success: true }
  })

  /** 查消费记录，可以指定月份筛选 */
  ipcMain.handle('get-expenses', (_event, month?: string) => {
    return getExpenses(month)
  })

  /** 删除一条消费记录（根据 ID） */
  ipcMain.handle('delete-expense', (_event, id: number) => {
    deleteExpense(id)
    return { success: true }
  })

  // ---- 统计相关 ----

  /** 获取月度统计：分类排行 + 总金额 + 近 6 个月趋势 */
  ipcMain.handle('get-month-stats', (_event, month: string) => {
    return {
      stats: getMonthStats(month),    // 各分类的消费金额，从高到低
      total: getMonthTotal(month),    // 当月总消费
      trend: getMonthlyTrend(6)       // 近 6 个月的消费趋势
    }
  })

  // ---- 数据管理 ----

  /** 导出所有消费记录为 CSV 文件 */
  ipcMain.handle('export-csv', () => {
    return exportToCSV()
  })

  /** 备份数据库：复制一份数据库文件，加上 .backup 后缀 */
  ipcMain.handle('backup-database', () => {
    const srcPath = getDbPath()
    const destPath = srcPath + '.backup'
    copyFileSync(srcPath, destPath)
    return { success: true, path: destPath }
  })

  /** 恢复数据库：用备份文件覆盖当前数据库 */
  ipcMain.handle('restore-database', () => {
    const srcPath = getDbPath()
    const backupPath = srcPath + '.backup'
    try {
      // 恢复流程：关库 → 覆盖文件 → 重新打开
      // 必须先关库，否则文件被锁定，无法覆盖
      closeDatabase()
      copyFileSync(backupPath, srcPath)
      initDatabase()      // 重新打开数据库
      return { success: true }
    } catch {
      // 备份文件不存在或损坏，重新打开当前数据库
      initDatabase()
      return { success: false, error: '备份文件不存在' }
    }
  })
}

// ====== App 生命周期 ======

// Electron 框架初始化完成后
app.whenReady().then(() => {
  // 这三步有先后顺序：先有数据库，再注册接口，最后创建窗口
  initDatabase()         // 1. 初始化数据库（建表 + 写入预设分类）
  registerIpcHandlers()  // 2. 注册 IPC 接口（让网页能调用数据库操作）
  createWindow()         // 3. 创建桌面窗口

  // Mac 系统特殊处理：用户点了 Dock 图标但没有窗口时，重新创建一个
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

// 所有窗口都关了 → 退出 App（Mac 除外，Mac 习惯不退出）
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// App 即将退出 → 关数据库（确保数据写入磁盘，不丢失）
app.on('before-quit', () => {
  closeDatabase()
})
