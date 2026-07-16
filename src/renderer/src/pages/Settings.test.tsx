/**
 * Settings 组件测试 — 设置页
 *
 * @vitest-environment jsdom
 *
 * 注：Settings 有 592 行，包含导出、备份、恢复、分类管理弹窗。
 * 这里聚焦核心的"数据管理"区域和"关于"区域。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Settings from './Settings'

beforeEach(() => {
  vi.clearAllMocks()
})

// 包装组件：Settings 里用了 useNavigate，需要 Router
function renderSettings() {
  return render(
    <MemoryRouter>
      <Settings />
    </MemoryRouter>
  )
}

describe('设置页 (Settings)', () => {
  it('正常情况：页面渲染，关键区域都在', () => {
    renderSettings()

    // 数据管理区域
    expect(screen.getByText('💾 数据管理')).toBeTruthy()
    // 导出按钮
    expect(screen.getByText('导出CSV文件')).toBeTruthy()
    // 备份按钮
    expect(screen.getByText('创建备份')).toBeTruthy()
    // 分类管理
    expect(screen.getByText('📂 分类管理')).toBeTruthy()
    // 关于
    expect(screen.getByText('ℹ️ 关于')).toBeTruthy()
    // 版本号
    expect(screen.getByText('1.0.0')).toBeTruthy()
  })

  it('正常情况：点击导出按钮，调用导出 API', async () => {
    ;(window.electronAPI.exportCSV as ReturnType<typeof vi.fn>).mockResolvedValue('日期,一级分类,二级分类,金额,备注\n2026-07-16,餐饮,早餐,15.5,\n')

    renderSettings()

    // 清除 exportCSV 的调用记录（因为初始渲染可能没调用）
    vi.clearAllMocks()

    await userEvent.click(screen.getByText('导出CSV文件'))

    await waitFor(() => {
      expect(window.electronAPI.exportCSV).toHaveBeenCalled()
    })
  })

  it('正常情况：点击创建备份，调用备份 API', async () => {
    renderSettings()

    await userEvent.click(screen.getByText('创建备份'))

    await waitFor(() => {
      expect(window.electronAPI.backupDatabase).toHaveBeenCalled()
    })
  })

  it('正常情况：关于区域显示正确的应用信息', () => {
    renderSettings()

    expect(screen.getByText('黑马记账')).toBeTruthy()
    expect(screen.getByText('Electron + React + TypeScript')).toBeTruthy()
    expect(screen.getByText('SQLite（数据存储在本地，不联网）')).toBeTruthy()
  })
})
