/**
 * 统计页 — 月度消费数据可视化
 *
 * 用图表展示花钱情况，包含三大块：
 *   1. 顶部：本月总消费金额（大字显示）
 *   2. 排行：花钱最多的 TOP5 分类
 *   3. 饼图：各分类占总消费的比例（环形图）
 *   4. 柱状图：近 6 个月消费趋势（升了还是降了）
 *
 * 技术栈：ECharts（一个 JavaScript 图表库，echarts-for-react 是它的 React 包装版）
 *
 * 数据流：
 *   用户选月份 → 调 getMonthStats(月份) → 获取 stats+total+trend → 渲染图表和排行
 */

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

/**
 * 分类颜色映射 — 给饼图的每个扇区分配颜色
 * 跟 Bills.tsx 里的颜色表保持一致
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

function Stats(): React.ReactElement {
  // ---- 状态 ----
  const [loading, setLoading] = useState(true)                   // 加载中
  const [stats, setStats] = useState<Array<{ category_main: string; total: number }>>([]) // 各分类消费金额
  const [total, setTotal] = useState(0)                          // 当月总消费
  const [trend, setTrend] = useState<Array<{ month: string; total: number }>>([])        // 近6月趋势
  const [availableMonths, setAvailableMonths] = useState<Array<{ label: string; value: string }>>([]) // 可选月份
  const [selectedMonth, setSelectedMonth] = useState<string>(dayjs().format('YYYY-MM'))  // 当前月份

  // ---- 生成近 12 个月的可选月份列表 ----
  // 只在组件挂载时运行一次（依赖数组为空）
  useEffect(() => {
    const months: Array<{ label: string; value: string }> = []
    // 从本月开始，往前推 11 个月，共 12 个可选月份
    for (let i = 0; i < 12; i++) {
      const m = dayjs().subtract(i, 'month')  // 本月、上个月、上上个月...
      months.push({
        label: m.format('YYYY年M月'),      // 显示 "2026年7月"
        value: m.format('YYYY-MM')          // 传值 "2026-07"
      })
    }
    setAvailableMonths(months)
  }, [])

  // ---- 加载统计数据 ----
  const loadStats = useCallback(async (month: string): Promise<void> => {
    setLoading(true)
    try {
      const data = await window.electronAPI.getMonthStats(month)
      // 后端一次返回三项数据，前端分别存到三个 state
      setStats(data.stats)   // 各分类金额（饼图+排行用）
      setTotal(data.total)   // 总金额（大字显示用）
      setTrend(data.trend)   // 趋势数据（柱状图用）
    } catch {
      // 忽略错误——没数据就不显示图表
    } finally {
      setLoading(false)
    }
  }, [])

  // 月份切换时重新加载
  useEffect(() => {
    loadStats(selectedMonth)
  }, [selectedMonth, loadStats])

  // ====== ECharts 饼图配置 ======
  // ECharts 的配置对象就是一个 JS 对象，包含标题、提示框、图例、数据等
  // 不需要懂每一行，只要知道改颜色和文字改这里就行
  const pieOption = {
    title: {
      text: '消费分类占比',
      left: 'center',
      textStyle: { fontSize: 14 }
    },
    // tooltip：鼠标悬停时显示的气泡提示框
    tooltip: {
      trigger: 'item' as const,
      formatter: (params: { name: string; value: number; percent: number }) =>
        `${params.name}<br/>¥${params.value.toFixed(2)} (${params.percent}%)`
    },
    // legend：图例，放在底部，可以滚动
    legend: {
      bottom: 0,
      type: 'scroll' as const
    },
    series: [
      {
        name: '消费',
        type: 'pie',
        // radius: ['35%', '65%'] 表示环形图（内半径35%，外半径65%）
        // 改成 ['0%', '75%'] 就是实心饼图
        radius: ['35%', '65%'],
        center: ['50%', '45%'],  // 圆心位置
        // 只显示花了钱的分类（total > 0），没花钱的分类不显示在饼图上
        data: stats
          .filter(s => s.total > 0)
          .map(s => ({
            name: s.category_main,
            value: Number(s.total.toFixed(2))
          })),
        // 饼图扇区上的标签：分类名 + 百分比
        label: {
          formatter: (params: { name: string; percent: number }) =>
            `${params.name}\n${params.percent}%`
        },
        // 每个扇区的颜色，按分类一一对应
        color: stats.map(s => CATEGORY_COLORS[s.category_main] || '#8c8c8c')
      }
    ]
  }

  // ====== ECharts 柱状图配置 ======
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
    // x 轴：月份（如 "2026年07月"）
    xAxis: {
      type: 'category' as const,
      // trend 数据是新→旧，reverse() 反转为旧→新，这样柱状图从左到右是时间顺序
      data: trend.map(t => t.month.replace('-', '年') + '月').reverse(),
      axisLabel: { fontSize: 11 }
    },
    // y 轴：金额
    yAxis: {
      type: 'value' as const,
      axisLabel: {
        formatter: (value: number) => '¥' + value
      }
    },
    series: [
      {
        type: 'bar',          // 柱状图
        data: trend.map(t => Number(t.total.toFixed(2))).reverse(),
        itemStyle: {
          color: '#1677ff',                     // 柱子颜色：蓝色
          borderRadius: [6, 6, 0, 0]            // 柱子顶部圆角
        },
        barMaxWidth: 40       // 柱子最多 40px 宽（数据少时不会太肥）
      }
    ],
    // grid：图表和容器边缘的距离（上下左右留白）
    grid: {
      left: '10%',
      right: '5%',
      top: 40,
      bottom: 30
    }
  }

  // ====== 排行榜：花钱最多的 TOP5 ======
  // 步骤：过滤掉没花钱的分类 → 按金额从高到低排序 → 取前 5 名
  const ranking = [...stats]
    .filter(s => s.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  return (
    <div>
      {/* ── 月份选择器 ── */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Select
          value={selectedMonth}
          onChange={setSelectedMonth}
          options={availableMonths}
          style={{ width: 140 }}
        />
      </div>

      <Spin spinning={loading}>

        {/* ── 本月总消费 ── */}
        <Card style={{ marginBottom: 12, textAlign: 'center' }}>
          <Text type="secondary">本月消费总额</Text>
          <div>
            <Text style={{ fontSize: 36, fontWeight: 700, color: '#f5222d' }}>
              ¥{total.toFixed(2)}
            </Text>
          </div>
        </Card>

        {/* 没数据时显示空状态 */}
        {stats.length === 0 && !loading ? (
          <Empty description="暂无消费记录" style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* ── 花钱排行榜 TOP5 ── */}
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
                      // 最后一名不加分隔线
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
                        // 前 3 名金色背景，其余灰色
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

            {/* ── 饼图：各分类占比 ── */}
            <Card style={{ marginBottom: 12 }}>
              <ReactECharts option={pieOption} style={{ height: 320 }} />
            </Card>

            {/* ── 柱状图：近 6 月趋势 ── */}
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
