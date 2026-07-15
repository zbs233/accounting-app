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

// 分类颜色映射（给不同一级分类分配不同颜色）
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

/**
 * 账单页 — 查看所有消费记录、筛选、删除
 */
function Bills(): React.ReactElement {
  // 所有记录
  const [records, setRecords] = useState<ExpenseRecord[]>([])
  // 加载中
  const [loading, setLoading] = useState(true)
  // 筛选：月份（格式 YYYY-MM）
  const [filterMonth, setFilterMonth] = useState<string | undefined>(undefined)
  // 筛选：一级分类
  const [filterCategory, setFilterCategory] = useState<string | undefined>(undefined)
  // 可用的一级分类列表
  const [mainCategories, setMainCategories] = useState<string[]>([])
  // 可用的月份列表
  const [availableMonths, setAvailableMonths] = useState<Array<{ label: string; value: string }>>([])

  // 加载数据
  const loadData = useCallback(async (month?: string): Promise<void> => {
    setLoading(true)
    try {
      const data = await window.electronAPI.getExpenses(month)
      setRecords(data)

      // 从所有记录中提取可选月份（仅在无筛选时更新）
      if (!month) {
        const months = [...new Set(data.map(r => r.date.substring(0, 7)))]
          .sort((a, b) => b.localeCompare(a))
          .map(m => ({
            label: m.replace('-', '年') + '月',
            value: m
          }))
        setAvailableMonths(months)
      }

      // 提取分类列表
      const categories = await window.electronAPI.getCategories()
      setMainCategories([...new Set(categories.map(c => c.name))])
    } catch {
      message.error('加载账单失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData(filterMonth)
  }, [filterMonth, loadData])

  // 前端按分类筛选（如果有设置的话）
  const filteredRecords = useMemo(() => {
    if (!filterCategory) return records
    return records.filter(r => r.category_main === filterCategory)
  }, [records, filterCategory])

  // 删除记录
  const handleDelete = useCallback(async (id: number): Promise<void> => {
    try {
      await window.electronAPI.deleteExpense(id)
      message.success('已删除')
      // 从列表中移除
      setRecords(prev => prev.filter(r => r.id !== id))
    } catch {
      message.error('删除失败')
    }
  }, [])

  // 计算筛选后的总金额
  const totalAmount = useMemo(() =>
    filteredRecords.reduce((sum, r) => sum + r.amount, 0),
    [filteredRecords]
  )

  // 重置筛选
  const resetFilters = useCallback((): void => {
    setFilterMonth(undefined)
    setFilterCategory(undefined)
  }, [])

  return (
    <div>
      {/* 筛选区域 */}
      <div style={{
        display: 'flex',
        gap: 8,
        marginBottom: 16,
        flexWrap: 'wrap',
        alignItems: 'center'
      }}>
        <FilterOutlined style={{ color: '#999' }} />

        {/* 月份筛选 */}
        <Select
          style={{ minWidth: 130 }}
          placeholder="全部月份"
          value={filterMonth}
          onChange={setFilterMonth}
          allowClear
          options={availableMonths}
          size="small"
        />

        {/* 分类筛选 */}
        <Select
          style={{ minWidth: 110 }}
          placeholder="全部分类"
          value={filterCategory}
          onChange={setFilterCategory}
          allowClear
          size="small"
          options={mainCategories.map(name => ({ label: name, value: name }))}
        />

        {(filterMonth || filterCategory) && (
          <Button size="small" onClick={resetFilters}>重置</Button>
        )}
      </div>

      {/* 总金额提示 */}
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

      {/* 记录列表 */}
      <Spin spinning={loading}>
        {filteredRecords.length === 0 && !loading ? (
          <Empty description="还没有消费记录，快去记一笔吧" />
        ) : (
          <List
            dataSource={filteredRecords}
            renderItem={(item: ExpenseRecord) => (
              <div style={{
                background: '#fff',
                borderRadius: 8,
                padding: '12px 16px',
                marginBottom: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                {/* 左侧：分类和日期信息 */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ marginBottom: 4 }}>
                    <Tag color={CATEGORY_COLORS[item.category_main] || '#8c8c8c'}>
                      {item.category_main}
                    </Tag>
                    <Text style={{ color: '#666', fontSize: 13 }}>{item.category_sub}</Text>
                  </div>
                  <div>
                    <Text style={{ color: '#999', fontSize: 12 }}>
                      {item.date}
                    </Text>
                    {item.note && (
                      <Text style={{ color: '#bbb', fontSize: 12, marginLeft: 8 }}>
                        · {item.note}
                      </Text>
                    )}
                  </div>
                </div>

                {/* 右侧：金额和删除 */}
                <div style={{ textAlign: 'right', marginLeft: 12 }}>
                  <div style={{ marginBottom: 4 }}>
                    <Text strong style={{ fontSize: 16, color: '#f5222d' }}>
                      -¥{item.amount.toFixed(2)}
                    </Text>
                  </div>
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
