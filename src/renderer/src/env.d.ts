/// <reference types="vite/client" />

/**
 * 全局类型声明
 */

// 消费记录类型
interface ExpenseRecord {
  id: number
  amount: number
  category_main: string
  category_sub: string
  date: string
  note: string
  created_at: string
}

// 分类类型
interface CategoryItem {
  id: number
  name: string
  sub_name: string
  is_preset: number
}

// 月度统计类型
interface MonthStats {
  stats: Array<{ category_main: string; total: number }>
  total: number
  trend: Array<{ month: string; total: number }>
}

// Electron 暴露给网页的 API
interface ElectronAPI {
  platform: string
  getCategories: () => Promise<CategoryItem[]>
  getSubCategories: (mainCategory: string) => Promise<string[]>
  addCategory: (data: { name: string; subName: string }) => Promise<{ success: boolean; error?: string }>
  updateCategory: (data: { id: number; name: string; subName: string }) => Promise<{ success: boolean; error?: string }>
  deleteCategory: (id: number) => Promise<{ success: boolean; error?: string }>
  addExpense: (data: {
    amount: number
    categoryMain: string
    categorySub: string
    date: string
    note: string
  }) => Promise<{ success: boolean }>
  getExpenses: (month?: string) => Promise<ExpenseRecord[]>
  deleteExpense: (id: number) => Promise<{ success: boolean }>
  getMonthStats: (month: string) => Promise<MonthStats>
  exportCSV: () => Promise<string>
  backupDatabase: () => Promise<{ success: boolean; path: string }>
  restoreDatabase: () => Promise<{ success: boolean; error?: string }>
}

interface Window {
  electronAPI: ElectronAPI
}
