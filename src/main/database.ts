import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

let db: Database.Database
let dbPath: string

// 预设分类名单（用于标记 is_preset=1，也用于迁移老数据）
const PRESET_CATEGORIES: [string, string][] = [
  // 🍽️ 餐饮
  ['餐饮', '早餐'], ['餐饮', '午餐'], ['餐饮', '晚餐'], ['餐饮', '零食'],
  ['餐饮', '水果'], ['餐饮', '饮品'], ['餐饮', '聚餐'], ['餐饮', '外卖'],
  // 🚗 交通
  ['交通', '公交'], ['交通', '地铁'], ['交通', '出租车'], ['交通', '网约车'],
  ['交通', '火车'], ['交通', '飞机'], ['交通', '加油'], ['交通', '停车费'],
  // 🛒 购物
  ['购物', '日用品'], ['购物', '数码产品'], ['购物', '家电'], ['购物', '书籍'],
  ['购物', '宠物用品'], ['购物', '其他购物'],
  // 🏠 住房
  ['住房', '房租'], ['住房', '房贷'], ['住房', '物业费'], ['住房', '水电费'],
  ['住房', '燃气费'], ['住房', '维修'], ['住房', '家居用品'],
  // 🎮 娱乐
  ['娱乐', '电影'], ['娱乐', '游戏'], ['娱乐', '旅游'], ['娱乐', '运动'],
  ['娱乐', 'KTV'], ['娱乐', '其他娱乐'],
  // 💊 医疗
  ['医疗', '挂号'], ['医疗', '药品'], ['医疗', '检查费'], ['医疗', '住院'],
  ['医疗', '牙科'], ['医疗', '其他医疗'],
  // 📚 教育
  ['教育', '学费'], ['教育', '书籍'], ['教育', '培训'], ['教育', '考试费'],
  ['教育', '文具'],
  // 📱 通讯
  ['通讯', '话费'], ['通讯', '网费'], ['通讯', '快递'],
  // 👗 服饰
  ['服饰', '衣服'], ['服饰', '鞋子'], ['服饰', '包包'], ['服饰', '配饰'],
  ['服饰', '化妆品'],
  // 📦 其他
  ['其他', '人情往来'], ['其他', '宠物'], ['其他', '其他支出']
]

/**
 * 初始化数据库：建表 + 写入默认分类数据
 */
export function initDatabase(): void {
  // 数据库文件保存在用户数据目录（在 app.whenReady() 之后才能获取）
  dbPath = join(app.getPath('userData'), 'heimajizhang.db')

  // 连接数据库（文件不存在会自动创建）
  db = new Database(dbPath)

  // 开启WAL模式，提高读写性能
  db.pragma('journal_mode = WAL')

  // 创建消费记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      category_main TEXT NOT NULL,
      category_sub TEXT NOT NULL,
      date TEXT NOT NULL,
      note TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    )
  `)

  // 创建分类表
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sub_name TEXT NOT NULL,
      is_preset INTEGER DEFAULT 0,
      UNIQUE(name, sub_name)
    )
  `)

  // 兼容老数据库：如果 is_preset 列不存在，添加它
  try {
    db.exec('ALTER TABLE categories ADD COLUMN is_preset INTEGER DEFAULT 0')
  } catch {
    // 列已存在，忽略
  }

  // 将预设分类标记为 is_preset=1（新老数据库都适用）
  const updatePreset = db.prepare(
    'UPDATE categories SET is_preset = 1 WHERE name = ? AND sub_name = ?'
  )
  for (const [name, sub] of PRESET_CATEGORIES) {
    updatePreset.run(name, sub)
  }

  // 如果分类表为空，写入默认10大类分类数据
  const count = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number }
  if (count.cnt === 0) {
    seedCategories()
  }
}

/**
 * 写入默认的10大类 + 二级小类（标记为预设）
 */
function seedCategories(): void {
  const insert = db.prepare('INSERT INTO categories (name, sub_name, is_preset) VALUES (?, ?, 1)')
  for (const [name, sub] of PRESET_CATEGORIES) {
    insert.run(name, sub)
  }
}

// ====== 数据库操作方法 ======

/** 添加一笔消费记录 */
export function addExpense(amount: number, categoryMain: string, categorySub: string, date: string, note: string): void {
  db.prepare(
    'INSERT INTO expenses (amount, category_main, category_sub, date, note) VALUES (?, ?, ?, ?, ?)'
  ).run(amount, categoryMain, categorySub, date, note)
}

/** 获取所有消费记录（可选按月份筛选） */
export function getExpenses(month?: string): Array<{
  id: number
  amount: number
  category_main: string
  category_sub: string
  date: string
  note: string
  created_at: string
}> {
  if (month) {
    return db.prepare(
      "SELECT * FROM expenses WHERE strftime('%Y-%m', date) = ? ORDER BY date DESC, id DESC"
    ).all(month) as Array<any>
  }
  return db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC').all() as Array<any>
}

/** 删除一条消费记录 */
export function deleteExpense(id: number): void {
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id)
}

/** 获取所有分类（一级大类 + 二级小类，含ID和是否预设标记） */
export function getCategories(): Array<{ id: number; name: string; sub_name: string; is_preset: number }> {
  return db.prepare('SELECT id, name, sub_name, is_preset FROM categories ORDER BY id').all() as Array<any>
}

/** 添加新分类（用户自建，is_preset=0） */
export function addCategory(name: string, subName: string): { success: boolean; error?: string } {
  try {
    db.prepare('INSERT INTO categories (name, sub_name, is_preset) VALUES (?, ?, 0)').run(name, subName)
    return { success: true }
  } catch {
    return { success: false, error: '该分类已存在' }
  }
}

/** 更新分类（预设分类不允许修改） */
export function updateCategory(id: number, name: string, subName: string): { success: boolean; error?: string } {
  // 检查是否为预设分类
  const row = db.prepare('SELECT is_preset FROM categories WHERE id = ?').get(id) as { is_preset: number } | undefined
  if (!row) {
    return { success: false, error: '分类不存在' }
  }
  if (row.is_preset === 1) {
    return { success: false, error: '预设分类不能修改' }
  }

  try {
    db.prepare('UPDATE categories SET name = ?, sub_name = ? WHERE id = ?').run(name, subName, id)
    return { success: true }
  } catch {
    return { success: false, error: '更新失败，分类名可能重复' }
  }
}

/** 删除分类（预设分类不允许删除，软处理：只删分类表记录） */
export function deleteCategory(id: number): { success: boolean; error?: string } {
  // 检查是否为预设分类
  const row = db.prepare('SELECT is_preset FROM categories WHERE id = ?').get(id) as { is_preset: number } | undefined
  if (!row) {
    return { success: false, error: '分类不存在' }
  }
  if (row.is_preset === 1) {
    return { success: false, error: '预设分类不能删除' }
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(id)
  return { success: true }
}

/** 按一级分类获取对应的二级小类列表 */
export function getSubCategories(mainCategory: string): string[] {
  const rows = db.prepare(
    'SELECT sub_name FROM categories WHERE name = ? ORDER BY id'
  ).all(mainCategory) as Array<{ sub_name: string }>
  return rows.map(r => r.sub_name)
}

/** 获取统计信息：某月各一级分类的消费总和 */
export function getMonthStats(month: string): Array<{ category_main: string; total: number }> {
  return db.prepare(
    "SELECT category_main, SUM(amount) as total FROM expenses WHERE strftime('%Y-%m', date) = ? GROUP BY category_main ORDER BY total DESC"
  ).all(month) as Array<any>
}

/** 获取某月总消费金额 */
export function getMonthTotal(month: string): number {
  const row = db.prepare(
    "SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE strftime('%Y-%m', date) = ?"
  ).get(month) as { total: number }
  return row.total
}

/** 获取近N个月的月度消费趋势 */
export function getMonthlyTrend(months: number): Array<{ month: string; total: number }> {
  return db.prepare(
    "SELECT strftime('%Y-%m', date) as month, SUM(amount) as total FROM expenses GROUP BY month ORDER BY month DESC LIMIT ?"
  ).all(months) as Array<any>
}

/** 导出所有数据为CSV格式字符串 */
export function exportToCSV(): string {
  const rows = db.prepare('SELECT date, category_main, category_sub, amount, note FROM expenses ORDER BY date DESC').all() as Array<any>
  let csv = '日期,一级分类,二级分类,金额,备注\n'
  for (const row of rows) {
    csv += `${row.date},${row.category_main},${row.category_sub},${row.amount},${row.note || ''}\n`
  }
  return csv
}

/** 获取数据库文件路径（用于备份） */
export function getDbPath(): string {
  return dbPath
}

/** 关闭数据库连接 */
export function closeDatabase(): void {
  if (db) {
    db.close()
  }
}
