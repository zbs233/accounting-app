/**
 * Bills 组件测试 — 账单列表页
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import Bills from './Bills'

// 模拟账单数据
const mockRecords = [
  { id: 1, amount: 15.5, category_main: '餐饮', category_sub: '早餐', date: '2026-07-16', note: '豆浆油条', created_at: '' },
  { id: 2, amount: 5, category_main: '交通', category_sub: '地铁', date: '2026-07-15', note: '', created_at: '' },
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(window.electronAPI.getExpenses).mockResolvedValue(mockRecords)
})

describe('账单页 (Bills)', () => {
  it('正常情况：页面渲染，加载并显示记录', async () => {
    render(<Bills />)

    // 加载完成后显示记录（备注在 Ant Design 中渲染为 "· 豆浆油条"，用正则匹配）
    await waitFor(() => {
      expect(screen.getByText(/豆浆油条/)).toBeTruthy()
    })

    // 总金额正确显示
    expect(screen.getByText('¥20.50')).toBeTruthy()
  })

  it('异常情况：数据为空时显示空状态提示', async () => {
    vi.mocked(window.electronAPI.getExpenses).mockResolvedValue([])

    render(<Bills />)

    await waitFor(() => {
      expect(screen.getByText('还没有消费记录，快去记一笔吧')).toBeTruthy()
    })
  })

  it('正常情况：显示分类标签和金额', async () => {
    render(<Bills />)

    await waitFor(() => {
      // 金额带负号
      expect(screen.getByText('-¥15.50')).toBeTruthy()
      expect(screen.getByText('-¥5.00')).toBeTruthy()
    })

    // 分类标签
    expect(screen.getByText('餐饮')).toBeTruthy()
    expect(screen.getByText('交通')).toBeTruthy()
    // 子分类
    expect(screen.getByText('早餐')).toBeTruthy()
    expect(screen.getByText('地铁')).toBeTruthy()
  })
})
