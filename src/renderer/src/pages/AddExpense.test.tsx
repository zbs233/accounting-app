/**
 * AddExpense 组件测试 — 记账页面
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AddExpense from './AddExpense'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('记账页 (AddExpense)', () => {
  it('正常情况：页面渲染成功，关键元素都在', async () => {
    render(<AddExpense />)

    // 金额输入框（InputNumber 是真正的 input，可以用 placeholder）
    expect(screen.getByPlaceholderText('请输入消费金额')).toBeTruthy()
    // 分类选择（Ant Design Select 的 placeholder 是 div，用文本查）
    expect(screen.getByText('选择一级分类')).toBeTruthy()
    // 保存按钮
    expect(screen.getByText('记一笔')).toBeTruthy()
    // 加载了分类
    await waitFor(() => {
      expect(window.electronAPI.getCategories).toHaveBeenCalled()
    })
  })

  it('异常情况：金额为空时点保存，不调用 API', async () => {
    render(<AddExpense />)

    await userEvent.click(screen.getByText('记一笔'))
    // 没有调用 addExpense（被前端校验拦住了）
    expect(window.electronAPI.addExpense).not.toHaveBeenCalled()
  })

  it('正常情况：页面加载时自动获取分类列表', async () => {
    render(<AddExpense />)

    // 等分类加载完
    await waitFor(() => {
      expect(window.electronAPI.getCategories).toHaveBeenCalled()
    })
  })
})
