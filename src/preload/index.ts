/**
 * Preload 脚本 — 网页和主进程之间的"安全桥梁"
 *
 * 这个文件在网页加载之前运行，它的作用就像一扇"安检门"：
 *   网页（渲染进程）不能直接调用 Node.js 和 Electron 的功能，
 *   必须通过这扇门，只能调用门里列出的那些方法。
 *
 * contextBridge（上下文桥梁）做了什么？
 *   把主进程暴露的 IPC 接口包装成 window.electronAPI 对象，
 *   网页里通过 window.electronAPI.xxx() 的方式调用。
 *   这样设计的好处：就算网页被 XSS 攻击，攻击者也只能调用
 *   这几十个列出来的方法，碰不到文件系统和数据库。
 *
 * 架构示意：
 *   网页调用 window.electronAPI.addExpense(data)
 *     → preload 转发：ipcRenderer.invoke('add-expense', data)
 *       → 主进程 ipcMain.handle('add-expense', ...) 处理
 *         → 调用 database.addExpense() 写入 SQLite
 *           → 返回结果给网页
 */

import { contextBridge, ipcRenderer } from 'electron'

// exposeInMainWorld：把方法"挂"到网页的 window 对象上
// 网页里就能用 window.electronAPI.xxx() 调用
contextBridge.exposeInMainWorld('electronAPI', {
  // 当前操作系统平台（'win32' = Windows, 'darwin' = Mac）
  platform: process.platform,

  // ====== 分类相关 ======

  /** 获取所有分类（预设 + 用户自定义） */
  getCategories: (): Promise<Array<{ id: number; name: string; sub_name: string; is_preset: number }>> =>
    ipcRenderer.invoke('get-categories'),

  /** 根据一级分类获取二级小类列表，如 getSubCategories('餐饮') → ['早餐','午餐',...] */
  getSubCategories: (mainCategory: string): Promise<string[]> =>
    ipcRenderer.invoke('get-sub-categories', mainCategory),

  /** 添加用户自定义分类 */
  addCategory: (data: { name: string; subName: string }): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('add-category', data),

  /** 修改分类（预设分类不能改） */
  updateCategory: (data: { id: number; name: string; subName: string }): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('update-category', data),

  /** 删除分类（预设分类不能删） */
  deleteCategory: (id: number): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('delete-category', id),

  // ====== 消费记录相关 ======

  /** 记一笔账 */
  addExpense: (data: {
    amount: number
    categoryMain: string
    categorySub: string
    date: string
    note: string
  }): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('add-expense', data),

  /** 查消费记录列表，不传 month 返回全部，传了按月份筛选（格式 YYYY-MM） */
  getExpenses: (month?: string): Promise<Array<{
    id: number
    amount: number
    category_main: string
    category_sub: string
    date: string
    note: string
    created_at: string
  }>> =>
    ipcRenderer.invoke('get-expenses', month),

  /** 删除一条消费记录，传入记录 ID */
  deleteExpense: (id: number): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('delete-expense', id),

  // ====== 统计相关 ======

  /** 获取某月的统计数据：分类排行 + 总金额 + 近 6 个月趋势 */
  getMonthStats: (month: string): Promise<{
    stats: Array<{ category_main: string; total: number }>
    total: number
    trend: Array<{ month: string; total: number }>
  }> =>
    ipcRenderer.invoke('get-month-stats', month),

  // ====== 数据管理 ======

  /** 导出所有消费记录为 CSV 文本 */
  exportCSV: (): Promise<string> =>
    ipcRenderer.invoke('export-csv'),

  /** 备份数据库（复制一份数据库文件） */
  backupDatabase: (): Promise<{ success: boolean; path: string }> =>
    ipcRenderer.invoke('backup-database'),

  /** 从备份恢复数据库（会覆盖当前数据） */
  restoreDatabase: (): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('restore-database')
})
