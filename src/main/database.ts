/**
 * 数据库管理模块
 *
 * 这个文件是黑马记账的数据核心，所有消费记录的存取都在这里。
 * 用的是 SQLite（一种轻量级数据库，就像一个 Excel 文件，不用装数据库服务器）。
 * 数据文件存在电脑的「用户数据目录」里（比如 C:\Users\你的用户名\AppData\...）。
 *
 * 主要功能：
 *   - 数据库初始化（建表、写入预设分类）
 *   - 消费记录的增删改查
 *   - 分类管理（增删改）
 *   - 月度统计（总金额、分类排行、趋势）
 *   - CSV 导出
 *   - 数据备份与恢复
 */

import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

// 数据库连接对象（模块级单例，整个应用共用同一个连接）
let db: Database.Database
// 数据库文件在电脑上的完整路径
let dbPath: string

/**
 * 预设分类名单
 *
 * 这些是 App 自带的分类，用户不能删除和修改。
 * 每个分类包含 [一级大类名称, 二级小类名称]。
 * 共 10 个大类、64 个小类。
 */
const PRESET_CATEGORIES: [string, string][] = [
  // 🍽️ 餐饮（8个）
  ['餐饮', '早餐'], ['餐饮', '午餐'], ['餐饮', '晚餐'], ['餐饮', '零食'],
  ['餐饮', '水果'], ['餐饮', '饮品'], ['餐饮', '聚餐'], ['餐饮', '外卖'],
  // 🚗 交通（8个）
  ['交通', '公交'], ['交通', '地铁'], ['交通', '出租车'], ['交通', '网约车'],
  ['交通', '火车'], ['交通', '飞机'], ['交通', '加油'], ['交通', '停车费'],
  // 🛒 购物（6个）
  ['购物', '日用品'], ['购物', '数码产品'], ['购物', '家电'], ['购物', '书籍'],
  ['购物', '宠物用品'], ['购物', '其他购物'],
  // 🏠 住房（7个）
  ['住房', '房租'], ['住房', '房贷'], ['住房', '物业费'], ['住房', '水电费'],
  ['住房', '燃气费'], ['住房', '维修'], ['住房', '家居用品'],
  // 🎮 娱乐（6个）
  ['娱乐', '电影'], ['娱乐', '游戏'], ['娱乐', '旅游'], ['娱乐', '运动'],
  ['娱乐', 'KTV'], ['娱乐', '其他娱乐'],
  // 💊 医疗（6个）
  ['医疗', '挂号'], ['医疗', '药品'], ['医疗', '检查费'], ['医疗', '住院'],
  ['医疗', '牙科'], ['医疗', '其他医疗'],
  // 📚 教育（5个）
  ['教育', '学费'], ['教育', '书籍'], ['教育', '培训'], ['教育', '考试费'],
  ['教育', '文具'],
  // 📱 通讯（3个）
  ['通讯', '话费'], ['通讯', '网费'], ['通讯', '快递'],
  // 👗 服饰（5个）
  ['服饰', '衣服'], ['服饰', '鞋子'], ['服饰', '包包'], ['服饰', '配饰'],
  ['服饰', '化妆品'],
  // 📦 其他（3个）
  ['其他', '人情往来'], ['其他', '宠物'], ['其他', '其他支出']
]

/**
 * 初始化数据库
 *
 * 这是整个数据层的第一步，必须在 Electron 窗口准备好之后调用。
 * 做的事情依次是：
 *   1. 确定数据库文件放在哪里（用户数据目录）
 *   2. 连接数据库（没有文件就自动创建）
 *   3. 开 WAL 模式（让读写更快）
 *   4. 建两张表：expenses（消费记录）和 categories（分类）
 *   5. 如果是新数据库，写入 64 个预设分类
 */
export function initDatabase(): void {
  // app.getPath('userData') 返回的路径类似：
  // Windows: C:\Users\用户名\AppData\Roaming\黑马记账
  // Mac: ~/Libary/Application Support/黑马记账
  dbPath = join(app.getPath('userData'), 'heimajizhang.db')

  // 连接数据库——就像打开一个 Excel 文件
  db = new Database(dbPath)

  // WAL 模式：Write-Ahead Logging 的缩写
  // 简单说：让"读"和"写"可以同时进行，互不阻塞，提升性能
  db.pragma('journal_mode = WAL')

  // ---- 建表：消费记录 ----
  // CREATE TABLE IF NOT EXISTS 的意思是"没有这张表就建，有就跳过"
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

  // ---- 建表：分类 ----
  // is_preset: 1=预设分类（不能删不能改）, 0=用户自己创建的
  // UNIQUE(name, sub_name) 保证同一个大类+小类组合不会重复
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sub_name TEXT NOT NULL,
      is_preset INTEGER DEFAULT 0,
      UNIQUE(name, sub_name)
    )
  `)

  // 兼容老版本数据库（老版本没有 is_preset 这一列）
  // try/catch：如果列已存在，ALTER TABLE 会报错，忽略就行
  try {
    db.exec('ALTER TABLE categories ADD COLUMN is_preset INTEGER DEFAULT 0')
  } catch {
    // 列已存在，什么都不用做
  }

  // 每次启动都刷新一下：确保列表里的预设分类标记为 is_preset=1
  // 这样做的好处：即使分类表已经有数据（老数据库迁移），也能正确标记
  const updatePreset = db.prepare(
    'UPDATE categories SET is_preset = 1 WHERE name = ? AND sub_name = ?'
  )
  for (const [name, sub] of PRESET_CATEGORIES) {
    updatePreset.run(name, sub)
  }

  // 如果分类表是空的，写入 64 个预设分类
  const count = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number }
  if (count.cnt === 0) {
    seedCategories()
  }
}

/**
 * 写入预设分类（只在首次启动时调用）
 *
 * 把 PRESET_CATEGORIES 里的 64 个分类一条条插入分类表，
 * 全部标记为 is_preset=1（预设，不可删除/修改）。
 */
function seedCategories(): void {
  // 预先编译好 SQL 语句（db.prepare），然后循环执行（run）
  // 预编译的好处：循环 64 次不用每次都重新解析 SQL，更快
  const insert = db.prepare('INSERT INTO categories (name, sub_name, is_preset) VALUES (?, ?, 1)')
  for (const [name, sub] of PRESET_CATEGORIES) {
    insert.run(name, sub)
  }
}

// ====== 消费记录：增删改查 ======

/**
 * 记一笔账
 *
 * 往数据库里新增一条消费记录。
 * 用的是参数化查询（? 占位符），能防止 SQL 注入攻击。
 *
 * @param amount       金额（元），如 15.5
 * @param categoryMain 一级分类，如 "餐饮"
 * @param categorySub  二级分类，如 "早餐"
 * @param date         消费日期，格式 YYYY-MM-DD
 * @param note         备注，可以为空字符串
 */
export function addExpense(amount: number, categoryMain: string, categorySub: string, date: string, note: string): void {
  // 五个 ? 分别对应 amount, categoryMain, categorySub, date, note
  db.prepare(
    'INSERT INTO expenses (amount, category_main, category_sub, date, note) VALUES (?, ?, ?, ?, ?)'
  ).run(amount, categoryMain, categorySub, date, note)
}

/**
 * 查消费记录
 *
 * 可以查全部，也可以按月份筛选。
 * 查询结果按日期从新到旧排列（今天的花销排在最上面）。
 *
 * @param month 可选，格式 YYYY-MM（如 "2026-07"），不传则返回全部记录
 * @returns 消费记录数组，每条包含 id/amount/category_main/category_sub/date/note/created_at
 */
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
    // strftime 是 SQLite 的日期格式化函数
    // '%Y-%m' 提取日期的年和月部分（如 "2026-07"）
    return db.prepare(
      "SELECT * FROM expenses WHERE strftime('%Y-%m', date) = ? ORDER BY date DESC, id DESC"
    ).all(month) as Array<any>
  }
  // 没有指定月份：查全部，新记录在上面
  return db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC').all() as Array<any>
}

/**
 * 删除一条消费记录
 *
 * 根据记录 ID 删除。ID 是数据库自动分配的唯一编号。
 * 如果 ID 不存在，什么都不会发生（不会报错）。
 *
 * @param id 消费记录的唯一编号
 */
export function deleteExpense(id: number): void {
  db.prepare('DELETE FROM expenses WHERE id = ?').run(id)
}

// ====== 分类管理 ======

/**
 * 获取所有分类
 *
 * 返回分类表里的全部数据，包括预设分类和用户自建的分类。
 * 按 id 从小到大排列（预设分类先插入，排在前面）。
 *
 * @returns 分类数组，每条包含 id / name（一级） / sub_name（二级） / is_preset（1=预设 0=自建）
 */
export function getCategories(): Array<{ id: number; name: string; sub_name: string; is_preset: number }> {
  return db.prepare('SELECT id, name, sub_name, is_preset FROM categories ORDER BY id').all() as Array<any>
}

/**
 * 添加用户自定义分类
 *
 * 用户可以在预设分类之外自己建分类。
 * 数据库有 UNIQUE 约束，重复插入会失败并返回错误信息。
 *
 * @param name    一级分类名称
 * @param subName 二级分类名称
 * @returns { success: true } 成功，或 { success: false, error: '该分类已存在' }
 */
export function addCategory(name: string, subName: string): { success: boolean; error?: string } {
  try {
    // is_preset=0 表示这是用户自建的，可以自由修改和删除
    db.prepare('INSERT INTO categories (name, sub_name, is_preset) VALUES (?, ?, 0)').run(name, subName)
    return { success: true }
  } catch {
    // UNIQUE 约束冲突 → 已存在相同的 大类+小类 组合
    return { success: false, error: '该分类已存在' }
  }
}

/**
 * 修改分类
 *
 * 只能修改用户自建的分类（is_preset=0），预设分类（is_preset=1）被保护。
 * 这样做是为了防止用户不小心改掉 App 自带的分类体系。
 *
 * 修改流程：
 *   1. 检查分类是否存在
 *   2. 检查是不是预设分类 → 是就拒绝
 *   3. 执行更新
 *
 * @param id      分类 ID
 * @param name    新的一级分类名称
 * @param subName 新的二级分类名称
 * @returns { success: true } 成功，或 { success: false, error: '原因' }
 */
export function updateCategory(id: number, name: string, subName: string): { success: boolean; error?: string } {
  // 先查一下这个分类存不存在、是不是预设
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
    // 更新后的 大类+小类 和已有分类冲突了
    return { success: false, error: '更新失败，分类名可能重复' }
  }
}

/**
 * 删除分类
 *
 * 同样只能删用户自建的，预设分类受保护。
 * 注意：删除分类不会影响已有账单——消费记录里存的是分类名字符串，
 * 不是分类 ID，所以删了分类，之前的账单记录还在。
 *
 * @param id 分类 ID
 * @returns { success: true } 成功，或 { success: false, error: '原因' }
 */
export function deleteCategory(id: number): { success: boolean; error?: string } {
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

/**
 * 根据一级分类查对应的二级小类列表
 *
 * 比如选"餐饮"→ 返回 ["早餐", "午餐", "晚餐", ...]
 * 记账页面选完大类后，二级菜单用这个数据填充。
 *
 * @param mainCategory 一级分类名称
 * @returns 二级小类名称的数组，如果分类不存在则返回空数组
 */
export function getSubCategories(mainCategory: string): string[] {
  const rows = db.prepare(
    'SELECT sub_name FROM categories WHERE name = ? ORDER BY id'
  ).all(mainCategory) as Array<{ sub_name: string }>
  // 从 { sub_name: "早餐" } 格式提取为纯字符串数组
  return rows.map(r => r.sub_name)
}

// ====== 统计功能 ======

/**
 * 月度分类消费统计
 *
 * 查某个月每个一级分类一共花了多少钱，按金额从高到低排列。
 * 统计页的饼图和排行榜用这个数据。
 *
 * @param month 月份，格式 YYYY-MM
 * @returns 数组：[{ category_main: '餐饮', total: 500 }, ...]
 */
export function getMonthStats(month: string): Array<{ category_main: string; total: number }> {
  return db.prepare(
    "SELECT category_main, SUM(amount) as total FROM expenses WHERE strftime('%Y-%m', date) = ? GROUP BY category_main ORDER BY total DESC"
  ).all(month) as Array<any>
}

/**
 * 某月消费总金额
 *
 * 把某个月的所有消费金额加起来，返回一个总数。
 * COALESCE 的作用：如果这个月没有任何记录，SUM 会返回 NULL，
 * COALESCE 把 NULL 变成 0，避免返回空。
 *
 * @param month 月份，格式 YYYY-MM
 * @returns 总消费金额（元），如 1523.5
 */
export function getMonthTotal(month: string): number {
  const row = db.prepare(
    "SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE strftime('%Y-%m', date) = ?"
  ).get(month) as { total: number }
  return row.total
}

/**
 * 近 N 个月的消费趋势
 *
 * 按月汇总消费总额，用于统计页的趋势柱状图。
 * 结果按月份从新到旧返回。
 *
 * @param months 要查最近几个月（如 6 表示近半年）
 * @returns 数组：[{ month: '2026-07', total: 1523.5 }, ...]
 */
export function getMonthlyTrend(months: number): Array<{ month: string; total: number }> {
  return db.prepare(
    "SELECT strftime('%Y-%m', date) as month, SUM(amount) as total FROM expenses GROUP BY month ORDER BY month DESC LIMIT ?"
  ).all(months) as Array<any>
}

// ====== 数据导出 ======

/**
 * 导出消费记录为 CSV 格式
 *
 * CSV 是一种通用表格格式，可以用 Excel、WPS、Numbers 打开。
 * 第一行是列名（日期,一级分类,二级分类,金额,备注），后面是数据。
 * 数据按日期从新到旧排列。
 *
 * @returns CSV 格式的字符串，可以直接写入 .csv 文件
 */
export function exportToCSV(): string {
  const rows = db.prepare(
    'SELECT date, category_main, category_sub, amount, note FROM expenses ORDER BY date DESC'
  ).all() as Array<any>

  // 拼 CSV：列名行 + 数据行
  let csv = '日期,一级分类,二级分类,金额,备注\n'
  for (const row of rows) {
    // 备注可能为空，用空字符串代替
    csv += `${row.date},${row.category_main},${row.category_sub},${row.amount},${row.note || ''}\n`
  }
  return csv
}

// ====== 工具函数 ======

/**
 * 获取数据库文件路径
 *
 * 返回数据库文件在电脑上的完整路径。
 * 备份功能用这个找到源文件。
 *
 * @returns 数据库文件的完整路径，如 "C:\Users\...\heimajizhang.db"
 */
export function getDbPath(): string {
  return dbPath
}

/**
 * 关闭数据库连接
 *
 * 程序退出前调用。释放数据库文件锁，让其他程序可以访问。
 * 如果不关，可能导致数据没写入磁盘（丢失最后几笔记录）。
 */
export function closeDatabase(): void {
  if (db) {
    db.close()
  }
}
