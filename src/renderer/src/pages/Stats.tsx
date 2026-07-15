import { useState, useEffect, useCallback } from 'react'
import {
  Card,
  Select,
  Spin,
  Empty,
  Typography
} from 'antd'
import ReactECharts from 'echarts-for-react'
import dayjs from 'dayjs'

const { Text } = Typography

// 分类颜色映射（和账单页保持一致）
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
 * 统计页 — 月度消费图表展示
 */
function Stats(): React.ReactElement {
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<Array<{ category_main: string; total: number }>>([])
  const [total, setTotal] = useState(0)
  const [trend, setTrend] = useState<Array<{ month: string; total: number }>>([])
  // 可选的月份列表（近12个月）
  const [availableMonths, setAvailableMonths] = useState<Array<{ label: string; value: string }>>([])
  // 当前选中的月份
  const [selectedMonth, setSelectedMonth] = useState<string>(dayjs().format('YYYY-MM'))

  // 生成近12个月的可选月份列表
  useEffect(() => {
    const months: Array<{ label: string; value: string }> = []
    for (let i = 0; i < 12; i++) {
      const m = dayjs().subtract(i, 'month')
      months.push({
        label: m.format('YYYY年M月'),
        value: m.format('YYYY-MM')
      })
    }
    setAvailableMonths(months)
  }, [])

  // 加载统计数据
  const loadStats = useCallback(async (month: string): Promise<void> => {
    setLoading(true)
    try {
      const data = await window.electronAPI.getMonthStats(month)
      setStats(data.stats)
      setTotal(data.total)
      setTrend(data.trend)
    } catch {
      // 忽略错误
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStats(selectedMonth)
  }, [selectedMonth, loadStats])

  // ====== 饼图配置（本月各分类占比） ======
  const pieOption = {
    title: {
      text: '消费分类占比',
      left: 'center',
      textStyle: { fontSize: 14 }
    },
    tooltip: {
      trigger: 'item' as const,
      formatter: (params: { name: string; value: number; percent: number }) =>
        `${params.name}<br/>¥${params.value.toFixed(2)} (${params.percent}%)`
    },
    legend: {
      bottom: 0,
      type: 'scroll' as const
    },
    series: [
      {
        name: '消费',
        type: 'pie',
        radius: ['35%', '65%'],
        center: ['50%', '45%'],
        data: stats
          .filter(s => s.total > 0)
          .map(s => ({
            name: s.category_main,
            value: Number(s.total.toFixed(2))
          })),
        label: {
          formatter: (params: { name: string; percent: number }) =>
            `${params.name}\n${params.percent}%`
        },
        color: stats.map(s => CATEGORY_COLORS[s.category_main] || '#8c8c8c')
      }
    ]
  }

  // ====== 柱状图配置（近6月趋势） ======
  const barOption = {
    title: {
      text: '月度消费趋势（近6个月）',
      left: 'center',
      textStyle: { fontSize: 14 }
    },
    tooltip: {
      trigger: 'axis' as const,
      formatter: (params: Array<{ name: string; value: number }>) => {
        const p = params[0]
        return `${p.name.replace('-', '年')}月<br/>总消费: ¥${p.value.toFixed(2)}`
      }
    },
    xAxis: {
      type: 'category' as const,
      data: trend.map(t => t.month.replace('-', '年') + '月').reverse(),
      axisLabel: { fontSize: 11 }
    },
    yAxis: {
      type: 'value' as const,
      axisLabel: {
        formatter: (value: number) => '¥' + value
      }
    },
    series: [
      {
        type: 'bar',
        data: trend.map(t => Number(t.total.toFixed(2))).reverse(),
        itemStyle: {
          color: '#1677ff',
          borderRadius: [6, 6, 0, 0]
        },
        barMaxWidth: 40
      }
    ],
    grid: {
      left: '10%',
      right: '5%',
      top: 40,
      bottom: 30
    }
  }

  // ====== 排行榜数据 ======
  const ranking = [...stats]
    .filter(s => s.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  return (
    <div>
      {/* 月份选择 */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Select
          value={selectedMonth}
          onChange={setSelectedMonth}
          options={availableMonths}
          style={{ width: 140 }}
        />
      </div>

      <Spin spinning={loading}>
        {/* 本月总消费 */}
        <Card style={{ marginBottom: 12, textAlign: 'center' }}>
          <Text type="secondary">本月消费总额</Text>
          <div>
            <Text style={{ fontSize: 36, fontWeight: 700, color: '#f5222d' }}>
              ¥{total.toFixed(2)}
            </Text>
          </div>
        </Card>

        {stats.length === 0 && !loading ? (
          <Empty description="暂无消费记录" style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* 消费排行榜 */}
            {ranking.length > 0 && (
              <Card title="🔥 花钱排行榜 TOP5" size="small" style={{ marginBottom: 12 }}>
                {ranking.map((item, i) => (
                  <div
                    key={item.category_main}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 0',
                      borderBottom: i < ranking.length - 1 ? '1px solid #f5f5f5' : 'none'
                    }}
                  >
                    <div>
                      <Text style={{
                        display: 'inline-block',
                        width: 24,
                        height: 24,
                        lineHeight: '24px',
                        textAlign: 'center',
                        borderRadius: '50%',
                        background: i < 3 ? '#ffd700' : '#f0f0f0',
                        color: i < 3 ? '#333' : '#999',
                        marginRight: 8,
                        fontWeight: 600,
                        fontSize: 12
                      }}>
                        {i + 1}
                      </Text>
                      <Text>{item.category_main}</Text>
                    </div>
                    <Text strong>¥{item.total.toFixed(2)}</Text>
                  </div>
                ))}
              </Card>
            )}

            {/* 饼图 */}
            <Card style={{ marginBottom: 12 }}>
              <ReactECharts option={pieOption} style={{ height: 320 }} />
            </Card>

            {/* 趋势柱状图 */}
            {trend.length > 0 && (
              <Card style={{ marginBottom: 12 }}>
                <ReactECharts option={barOption} style={{ height: 280 }} />
              </Card>
            )}
          </>
        )}
      </Spin>
    </div>
  )
}

export default Stats
