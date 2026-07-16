/**
 * 账单页 — 查看、筛选、删除消费记录
 *
 * 用户在这里看所有的消费记录，可以：
 *   1. 按月份筛选（只看某个月的花销）
 *   2. 按分类筛选（只看某个大类的花销，如只看"餐饮"）
 *   3. 看到当前筛选条件下的总金额
 *   4. 删除某一条记录（弹窗确认）
 *
 * 数据流：
 *   页面加载 → 调 getExpenses() 获取全部记录 → 展示列表
 *   用户选月份 → 调 getExpenses(月份) → 只查那个月的数据 → 更新列表
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  List,
  Select,
  Tag,
  Popconfirm,
  Button,
  message,
  Empty,
  Spin,
  Typography,
  Space
} from 'antd'
import { DeleteOutlined, FilterOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'

const { Text, Title } = Typography

/**
 * 分类颜色映射 — 给不同一级大类分配不同的 Tag 颜色
 *
 * 颜色的作用：让用户在列表里一眼区分不同分类。
 * 比如餐饮是红色（警示花钱最多的地方），交通是蓝色。
 *
 * 注：这个颜色表在 Stats.tsx 里也有一份一样的，未来应该提取为共享常量。
 */
const CATEGORY_COLORS: Record<string, string> = {
  '餐饮': '#f5222d',
  '交通': '#1677ff',
  '购物': '#722ed1',
  '住房': '#fa8c16',
  '娱乐': '#eb2f96',
  '医疗': '#52c41a',
  '教育': '#13c2c2',
  '通讯': '#2f54eb',
  '服饰': '#fa541c',
  '其他': '#8c8c8c'
}

function Bills(): React.ReactElement {
  // ---- 数据状态 ----
  const [records, setRecords] = useState<ExpenseRecord[]>([])                      // 所有消费记录
  const [loading, setLoading] = useState(true)                                     // 加载中
  const [filterMonth, setFilterMonth] = useState<string | undefined>(undefined)     // 月份筛选值（YYYY-MM）
  const [filterCategory, setFilterCategory] = useState<string | undefined>(undefined) // 分类筛选值
  const [mainCategories, setMainCategories] = useState<string[]>([])               // 可用分类列表（筛选用）
  const [availableMonths, setAvailableMonths] = useState<Array<{ label: string; value: string }>>([]) // 可用月份列表

  // ---- 加载数据 ----
  // useCallback 缓存这个函数，避免每次渲染都重建
  const loadData = useCallback(async (month?: string): Promise<void> => {
    setLoading(true)
    try {
      // 调后端 API 查记录
      const data = await window.electronAPI.getExpenses(month)
      setRecords(data)

      // 只在没有月份筛选时更新可选月份列表
      // 为什么？因为按月份筛选时 data 只有那个月的数据，不能用来生成全部月份
      if (!month) {
        // 从所有记录的日期中提取不重复的年月，从新到旧排列
        // date.substring(0, 7) 把 "2026-07-16" 切成 "2026-07"
        const months = [...new Set(data.map(r => r.date.substring(0, 7)))]
          .sort((a, b) => b.localeCompare(a))  // 倒序：最新月份在最上面
          .map(m => ({
            label: m.replace('-', '年') + '月',  // "2026-07" → "2026年07月"
            value: m
          }))
        setAvailableMonths(months)
      }

      // 获取分类列表（用于分类筛选下拉框）
      const categories = await window.electronAPI.getCategories()
      // 提取不重复的一级分类名称
      setMainCategories([...new Set(categories.map(c => c.name))])
    } catch {
      message.error('加载账单失败')
    } finally {
      setLoading(false)  // 无论成功失败，都关了 loading 动画
    }
  }, [])

  // 月份筛选变化时自动重新加载数据
  useEffect(() => {
    loadData(filterMonth)
  }, [filterMonth, loadData])

  // ---- 前端按分类筛选 ----
  // 为什么分类筛选在前端做？因为后端 getExpenses 只支持按月份筛选。
  // 如果用户同时选了月份和分类：先用月份从后端拿到一批数据，再在前端按分类过滤。
  const filteredRecords = useMemo(() => {
    if (!filterCategory) return records
    return records.filter(r => r.category_main === filterCategory)
  }, [records, filterCategory])

  // ---- 删除一条记录 ----
  const handleDelete = useCallback(async (id: number): Promise<void> => {
    try {
      await window.electronAPI.deleteExpense(id)
      message.success('已删除')
      // 直接从本地列表里移除，不用重新请求（省一次网络请求）
      setRecords(prev => prev.filter(r => r.id !== id))
    } catch {
      message.error('删除失败')
    }
  }, [])

  // ---- 计算当前筛选结果的消费总额 ----
  // useMemo：只在 filteredRecords 变化时重新计算，不浪费性能
  const totalAmount = useMemo(() =>
    filteredRecords.reduce((sum, r) => sum + r.amount, 0),
    [filteredRecords]
  )

  // ---- 重置筛选条件 ----
  const resetFilters = useCallback((): void => {
    setFilterMonth(undefined)
    setFilterCategory(undefined)
  }, [])

  return (
    <div>
      {/* ── 筛选区域 ── */}
      <div style={{
        display: 'flex',
        gap: 8,
        marginBottom: 16,
        flexWrap: 'wrap',
        alignItems: 'center'
      }}>
        <FilterOutlined style={{ color: '#999' }} />

        {/* 月份筛选下拉框 */}
        <Select
          style={{ minWidth: 130 }}
          placeholder="全部月份"
          value={filterMonth}
          onChange={setFilterMonth}
          allowClear          // 可以点 × 清除选择
          options={availableMonths}
          size="small"
        />

        {/* 分类筛选下拉框 */}
        <Select
          style={{ minWidth: 110 }}
          placeholder="全部分类"
          value={filterCategory}
          onChange={setFilterCategory}
          allowClear
          size="small"
          options={mainCategories.map(name => ({ label: name, value: name }))}
        />

        {/* 有任何筛选条件时显示"重置"按钮 */}
        {(filterMonth || filterCategory) && (
          <Button size="small" onClick={resetFilters}>重置</Button>
        )}
      </div>

      {/* ── 总金额提示栏 ── */}
      {/* 有记录才显示，没记录时这个栏不占地方 */}
      {filteredRecords.length > 0 && (
        <div style={{
          textAlign: 'center',
          marginBottom: 12,
          padding: '8px 0',
          background: '#fff',
          borderRadius: 8
        }}>
          <Text type="secondary">
            {filterMonth ? filterMonth.replace('-', '年') + '月 · ' : ''}
            {filterCategory ? filterCategory + ' · ' : ''}
            共 {filteredRecords.length} 笔，合计{' '}
          </Text>
          <Text strong style={{ fontSize: 16, color: '#f5222d' }}>
            ¥{totalAmount.toFixed(2)}
          </Text>
        </div>
      )}

      {/* ── 消费记录列表 ── */}
      {/* Spin：加载中时显示转圈动画 */}
      <Spin spinning={loading}>
        {/* 没数据且加载完了 → 显示空状态 */}
        {filteredRecords.length === 0 && !loading ? (
          <Empty description="还没有消费记录，快去记一笔吧" />
        ) : (
          <List
            dataSource={filteredRecords}
            renderItem={(item: ExpenseRecord) => (
              /* 每条记录 = 一张卡片 */
              <div style={{
                background: '#fff',
                borderRadius: 8,
                padding: '12px 16px',
                marginBottom: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                {/* 左侧：分类标签 + 日期 + 备注 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ marginBottom: 4 }}>
                    {/* Tag 组件：带颜色的小标签 */}
                    <Tag color={CATEGORY_COLORS[item.category_main] || '#8c8c8c'}>
                      {item.category_main}
                    </Tag>
                    <Text style={{ color: '#666', fontSize: 13 }}>{item.category_sub}</Text>
                  </div>
                  <div>
                    <Text style={{ color: '#999', fontSize: 12 }}>
                      {item.date}
                    </Text>
                    {/* 有备注才显示备注，用 · 分隔 */}
                    {item.note && (
                      <Text style={{ color: '#bbb', fontSize: 12, marginLeft: 8 }}>
                        · {item.note}
                      </Text>
                    )}
                  </div>
                </div>

                {/* 右侧：金额 + 删除按钮 */}
                <div style={{ textAlign: 'right', marginLeft: 12 }}>
                  <div style={{ marginBottom: 4 }}>
                    {/* -¥ 表示支出，红色醒目 */}
                    <Text strong style={{ fontSize: 16, color: '#f5222d' }}>
                      -¥{item.amount.toFixed(2)}
                    </Text>
                  </div>
                  {/* Popconfirm：点删除先弹确认框，防止误删 */}
                  <Popconfirm
                    title="确定删除这条记录吗？"
                    onConfirm={() => handleDelete(item.id)}
                    okText="删除"
                    cancelText="取消"
                  >
                    <Button
                      type="text"
                      danger
                      size="small"
                      icon={<DeleteOutlined />}
                    />
                  </Popconfirm>
                </div>
              </div>
            )}
          />
        )}
      </Spin>
    </div>
  )
}

export default Bills
