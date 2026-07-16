/**
 * 测试环境初始化文件
 * - 注入 @testing-library/jest-dom 的断言方法
 * - Mock window.electronAPI（因为测试环境没有 Electron）
 */

import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// 创建 mock 的 electronAPI
// 每个测试可以根据需要覆盖具体方法的返回值
const mockElectronAPI = {
  // 消费记录
  addExpense: vi.fn().mockResolvedValue(undefined),
  getExpenses: vi.fn().mockResolvedValue([]),
  deleteExpense: vi.fn().mockResolvedValue(undefined),

  // 分类
  getCategories: vi.fn().mockResolvedValue([
    { id: 1, name: '餐饮', sub_name: '早餐', is_preset: 1 },
    { id: 2, name: '餐饮', sub_name: '午餐', is_preset: 1 },
    { id: 3, name: '交通', sub_name: '地铁', is_preset: 1 },
  ]),
  getSubCategories: vi.fn().mockResolvedValue(['早餐', '午餐', '晚餐']),
  addCategory: vi.fn().mockResolvedValue({ success: true }),
  updateCategory: vi.fn().mockResolvedValue({ success: true }),
  deleteCategory: vi.fn().mockResolvedValue({ success: true }),

  // 统计
  getMonthStats: vi.fn().mockResolvedValue({ stats: [], total: 0, trend: [] }),

  // 数据管理
  exportCSV: vi.fn().mockResolvedValue('日期,一级分类,二级分类,金额,备注\n'),
  backupDatabase: vi.fn().mockResolvedValue({ success: true }),
  restoreDatabase: vi.fn().mockResolvedValue({ success: true }),
}

// 挂到 window 上（仅浏览器环境，Node 环境跳过）
if (typeof window !== 'undefined') {
  // mock electronAPI
  Object.defineProperty(window, 'electronAPI', {
    value: mockElectronAPI,
    writable: true,
  })

  // mock ResizeObserver（Ant Design 的 rc-resize-observer 需要）
  // 必须用 class，不能用箭头函数（React 内部会 new ResizeObserver()）
  class MockResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver

  // mock matchMedia（Ant Design 的 responsiveObserver 需要）
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}
