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
 * 创建主窗口
 */
function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 420,
    height: 720,
    show: false,
    resizable: true,
    title: '黑马记账',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ====== 注册 IPC 通信接口 ======

function registerIpcHandlers(): void {
  // 获取所有分类
  ipcMain.handle('get-categories', () => {
    return getCategories()
  })

  // 获取二级小类
  ipcMain.handle('get-sub-categories', (_event, mainCategory: string) => {
    return getSubCategories(mainCategory)
  })

  // 添加分类
  ipcMain.handle('add-category', (_event, data: { name: string; subName: string }) => {
    return addCategory(data.name, data.subName)
  })

  // 更新分类
  ipcMain.handle('update-category', (_event, data: { id: number; name: string; subName: string }) => {
    return updateCategory(data.id, data.name, data.subName)
  })

  // 删除分类
  ipcMain.handle('delete-category', (_event, id: number) => {
    return deleteCategory(id)
  })

  // 添加消费记录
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

  // 获取消费记录列表
  ipcMain.handle('get-expenses', (_event, month?: string) => {
    return getExpenses(month)
  })

  // 删除消费记录
  ipcMain.handle('delete-expense', (_event, id: number) => {
    deleteExpense(id)
    return { success: true }
  })

  // 获取月度统计
  ipcMain.handle('get-month-stats', (_event, month: string) => {
    return {
      stats: getMonthStats(month),
      total: getMonthTotal(month),
      trend: getMonthlyTrend(6)
    }
  })

  // 导出CSV
  ipcMain.handle('export-csv', () => {
    return exportToCSV()
  })

  // 备份数据库
  ipcMain.handle('backup-database', () => {
    const srcPath = getDbPath()
    const destPath = srcPath + '.backup'
    copyFileSync(srcPath, destPath)
    return { success: true, path: destPath }
  })

  // 恢复数据库（从备份文件）
  ipcMain.handle('restore-database', () => {
    const srcPath = getDbPath()
    const backupPath = srcPath + '.backup'
    try {
      // 关闭数据库 → 替换文件 → 重新打开
      closeDatabase()
      copyFileSync(backupPath, srcPath)
      initDatabase()
      return { success: true }
    } catch {
      initDatabase()
      return { success: false, error: '备份文件不存在' }
    }
  })
}

// Electron 准备好后
app.whenReady().then(() => {
  // 初始化数据库
  initDatabase()
  // 注册IPC接口
  registerIpcHandlers()
  // 创建窗口
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  closeDatabase()
})
