import { contextBridge, ipcRenderer } from 'electron'

/**
 * 通过 contextBridge 安全地向网页暴露后端功能
 * 网页中通过 window.electronAPI 调用这些方法
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // 平台信息
  platform: process.platform,

  // ====== 分类相关 ======
  /** 获取所有分类 */
  getCategories: (): Promise<Array<{ id: number; name: string; sub_name: string; is_preset: number }>> =>
    ipcRenderer.invoke('get-categories'),

  /** 获取某个一级分类下的所有二级小类 */
  getSubCategories: (mainCategory: string): Promise<string[]> =>
    ipcRenderer.invoke('get-sub-categories', mainCategory),

  /** 添加新分类 */
  addCategory: (data: { name: string; subName: string }): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('add-category', data),

  /** 更新分类 */
  updateCategory: (data: { id: number; name: string; subName: string }): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('update-category', data),

  /** 删除分类 */
  deleteCategory: (id: number): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('delete-category', id),

  // ====== 消费记录相关 ======
  /** 添加一笔消费 */
  addExpense: (data: {
    amount: number
    categoryMain: string
    categorySub: string
    date: string
    note: string
  }): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('add-expense', data),

  /** 获取消费记录列表，可传月份筛选（格式 YYYY-MM） */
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

  /** 删除一条消费记录 */
  deleteExpense: (id: number): Promise<{ success: boolean }> =>
    ipcRenderer.invoke('delete-expense', id),

  // ====== 统计相关 ======
  /** 获取某月统计数据 */
  getMonthStats: (month: string): Promise<{
    stats: Array<{ category_main: string; total: number }>
    total: number
    trend: Array<{ month: string; total: number }>
  }> =>
    ipcRenderer.invoke('get-month-stats', month),

  // ====== 数据管理 ======
  /** 导出CSV */
  exportCSV: (): Promise<string> =>
    ipcRenderer.invoke('export-csv'),

  /** 备份数据库 */
  backupDatabase: (): Promise<{ success: boolean; path: string }> =>
    ipcRenderer.invoke('backup-database'),

  /** 恢复数据库 */
  restoreDatabase: (): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('restore-database')
})
