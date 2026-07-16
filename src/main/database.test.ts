/**
 * database.ts 单元测试
 *
 * 测试方式：每个测试用例使用独立的临时数据库，
 * 这样互相不干扰，也不影响用户真实数据。
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

// ====== 第①步：Mock electron 模块 ======
// 用可变变量，每个测试可以切换到不同的临时目录
let currentTempDir = ''

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => currentTempDir),
  },
}))

// Mock 之后才能 import（因为 database.ts 顶层引用了 electron）
import {
  initDatabase,
  addExpense,
  getExpenses,
  deleteExpense,
  addCategory,
  getCategories,
  updateCategory,
  deleteCategory,
  getSubCategories,
  getMonthStats,
  getMonthTotal,
  getMonthlyTrend,
  exportToCSV,
  closeDatabase,
} from './database'

// 记录所有创建的临时目录，测试结束后统一清理
const allTempDirs: string[] = []

function createFreshDb() {
  // 先关闭旧数据库
  try { closeDatabase() } catch { /* 忽略 */ }

  // 创建新的临时目录
  const newDir = mkdtempSync(join(tmpdir(), 'heimajizhang-test-'))
  allTempDirs.push(newDir)
  currentTempDir = newDir

  // 初始化新数据库
  initDatabase()
}

// ====== 第②步：测试生命周期 ======

afterAll(() => {
  // 关闭连接
  try { closeDatabase() } catch { /* 忽略 */ }
  // 删除所有临时文件夹
  for (const dir of allTempDirs) {
    try { rmSync(dir, { recursive: true, force: true }) } catch { /* 忽略 */ }
  }
})

// 每个测试前创建全新的数据库
beforeEach(() => {
  createFreshDb()
})

// ====== 第③步：写测试用例 ======

// --- 消费记录相关 ---

describe('记账功能 (addExpense + getExpenses)', () => {
  it('正常情况：记一笔账，能查出来', () => {
    addExpense(15.5, '餐饮', '早餐', '2026-07-16', '豆浆油条')
    const list = getExpenses()
    expect(list.length).toBe(1)
    expect(list[0].amount).toBe(15.5)
    expect(list[0].category_main).toBe('餐饮')
    expect(list[0].category_sub).toBe('早餐')
    expect(list[0].date).toBe('2026-07-16')
    expect(list[0].note).toBe('豆浆油条')
  })

  it('正常情况：记多笔账，按日期倒序排列', () => {
    addExpense(10, '餐饮', '早餐', '2026-07-15', '')
    addExpense(20, '交通', '地铁', '2026-07-16', '')
    const list = getExpenses()
    expect(list.length).toBe(2)
    // 7月16日应该排在7月15日前面
    expect(list[0].date).toBe('2026-07-16')
    expect(list[1].date).toBe('2026-07-15')
  })

  it('正常情况：按月份筛选', () => {
    addExpense(10, '餐饮', '早餐', '2026-06-01', '')
    addExpense(20, '餐饮', '午餐', '2026-07-01', '')
    const july = getExpenses('2026-07')
    expect(july.length).toBe(1)
    expect(july[0].amount).toBe(20)
  })

  it('异常情况：备注为空也能正常保存', () => {
    addExpense(100, '购物', '日用品', '2026-07-16', '')
    const list = getExpenses()
    expect(list.length).toBe(1)
    expect(list[0].note).toBe('')
  })
})

describe('删除功能 (deleteExpense)', () => {
  it('正常情况：删除一条记录', () => {
    addExpense(50, '娱乐', '电影', '2026-07-16', '')
    const before = getExpenses()
    expect(before.length).toBe(1)
    deleteExpense(before[0].id)
    const after = getExpenses()
    expect(after.length).toBe(0)
  })

  it('异常情况：删除不存在的 ID 不报错', () => {
    expect(() => deleteExpense(99999)).not.toThrow()
  })
})

// --- 分类相关 ---

describe('分类功能 (addCategory + getCategories)', () => {
  it('正常情况：查询分类列表不为空（预设分类已写入）', () => {
    const cats = getCategories()
    // 预设分类有 64 条（10大类）
    expect(cats.length).toBeGreaterThan(50)
  })

  it('正常情况：新增自定义分类', () => {
    const result = addCategory('测试大类', '测试小类')
    expect(result.success).toBe(true)
    const cats = getCategories()
    const found = cats.find(c => c.name === '测试大类' && c.sub_name === '测试小类')
    expect(found).toBeTruthy()
    expect(found!.is_preset).toBe(0)
  })

  it('异常情况：重复添加相同分类返回失败', () => {
    addCategory('自定义', '重复测试')
    const result = addCategory('自定义', '重复测试')
    expect(result.success).toBe(false)
    expect(result.error).toBe('该分类已存在')
  })
})

describe('修改分类 (updateCategory)', () => {
  it('正常情况：修改自定义分类', () => {
    addCategory('旧名称', '旧子类')
    const cats = getCategories()
    const target = cats.find(c => c.name === '旧名称')
    expect(target).toBeTruthy()

    const result = updateCategory(target!.id, '新名称', '新子类')
    expect(result.success).toBe(true)

    const updated = getCategories()
    const found = updated.find(c => c.name === '新名称')
    expect(found).toBeTruthy()
  })

  it('异常情况：修改预设分类被拒绝', () => {
    const cats = getCategories()
    const preset = cats.find(c => c.is_preset === 1)
    expect(preset).toBeTruthy()

    const result = updateCategory(preset!.id, '改掉你', '改掉你')
    expect(result.success).toBe(false)
    expect(result.error).toBe('预设分类不能修改')
  })

  it('异常情况：修改不存在的 ID', () => {
    const result = updateCategory(99999, '不存在', '不存在')
    expect(result.success).toBe(false)
    expect(result.error).toBe('分类不存在')
  })
})

describe('删除分类 (deleteCategory)', () => {
  it('正常情况：删除自定义分类', () => {
    addCategory('待删除', '待删除子类')
    const cats = getCategories()
    const target = cats.find(c => c.name === '待删除')
    expect(target).toBeTruthy()

    const result = deleteCategory(target!.id)
    expect(result.success).toBe(true)
  })

  it('异常情况：删除预设分类被拒绝', () => {
    const cats = getCategories()
    const preset = cats.find(c => c.is_preset === 1)
    expect(preset).toBeTruthy()

    const result = deleteCategory(preset!.id)
    expect(result.success).toBe(false)
    expect(result.error).toBe('预设分类不能删除')
  })
})

describe('获取子分类 (getSubCategories)', () => {
  it('正常情况：获取餐饮下的所有二级分类', () => {
    const subs = getSubCategories('餐饮')
    expect(subs.length).toBeGreaterThan(0)
    expect(subs).toContain('早餐')
    expect(subs).toContain('午餐')
  })

  it('异常情况：不存在的分类返回空数组', () => {
    const subs = getSubCategories('不存在的分类XYZ')
    expect(subs).toEqual([])
  })
})

// --- 统计相关 ---

describe('统计功能 (getMonthStats + getMonthTotal + getMonthlyTrend)', () => {
  it('正常情况：月度分类统计', () => {
    addExpense(30, '餐饮', '午餐', '2026-07-01', '')
    addExpense(20, '餐饮', '早餐', '2026-07-02', '')
    addExpense(50, '交通', '地铁', '2026-07-03', '')

    const stats = getMonthStats('2026-07')
    expect(stats.length).toBeGreaterThanOrEqual(2)
    const food = stats.find(s => s.category_main === '餐饮')
    const transport = stats.find(s => s.category_main === '交通')
    expect(food!.total).toBe(50)
    expect(transport!.total).toBe(50)
  })

  it('正常情况：月度总消费金额', () => {
    addExpense(100, '购物', '日用品', '2026-07-10', '')
    addExpense(200, '购物', '数码产品', '2026-07-10', '')
    const total = getMonthTotal('2026-07')
    expect(total).toBe(300)
  })

  it('异常情况：查询没有数据的月份', () => {
    const total = getMonthTotal('2020-01')
    expect(total).toBe(0)
    const stats = getMonthStats('2020-01')
    expect(stats.length).toBe(0)
  })

  it('正常情况：月度消费趋势', () => {
    addExpense(100, '餐饮', '早餐', '2026-06-01', '')
    addExpense(200, '餐饮', '午餐', '2026-07-01', '')

    const trend = getMonthlyTrend(3)
    expect(trend.length).toBeGreaterThanOrEqual(2)
    const months = trend.map(t => t.month)
    expect(months[0]).toBe('2026-07')
  })
})

// --- 导出 ---

describe('导出功能 (exportToCSV)', () => {
  it('正常情况：导出 CSV 包含标题行和数据行', () => {
    addExpense(99, '餐饮', '外卖', '2026-07-16', '麻辣烫')
    const csv = exportToCSV()
    expect(csv).toContain('日期,一级分类,二级分类,金额,备注')
    expect(csv).toContain('2026-07-16')
    expect(csv).toContain('麻辣烫')
    expect(csv).toContain('99')
  })

  it('异常情况：没有数据时也能导出（至少包含标题行）', () => {
    const csv = exportToCSV()
    expect(csv).toBe('日期,一级分类,二级分类,金额,备注\n')
  })
})
