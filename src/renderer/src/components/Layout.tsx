/**
 * 主布局组件 — 应用的"外壳"
 *
 * 所有页面都嵌套在这个布局里，提供统一的：
 *   - 顶部标题栏（固定在顶部，显示"🐴 黑马记账"）
 *   - 中间内容区（由 <Outlet /> 渲染子页面）
 *   - 底部导航栏（4 个 Tab：记账/账单/统计/设置）
 *
 * 工作方式：
 *   App.tsx 的路由配置把每个页面嵌套在 AppLayout 下，
 *   子组件通过 <Outlet /> 渲染（React Router 会自动把子组件插到这个位置）。
 *
 * 类比：这个组件就像手机壳，每个页面是手机屏幕内容。
 *       壳子（标题+导航）不变，屏幕内容（页面）切换。
 */

import React from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout as AntLayout } from 'antd'
import {
  EditOutlined,
  UnorderedListOutlined,
  PieChartOutlined,
  SettingOutlined
} from '@ant-design/icons'

const { Content, Footer } = AntLayout

/**
 * 底部导航栏配置
 * key：路由路径（跟 App.tsx 里配的路由一致）
 * label：Tab 上显示的中文文字
 * icon：Tab 上的图标
 */
const NAV_ITEMS = [
  { key: '/', label: '记账', icon: <EditOutlined /> },
  { key: '/bills', label: '账单', icon: <UnorderedListOutlined /> },
  { key: '/stats', label: '统计', icon: <PieChartOutlined /> },
  { key: '/settings', label: '设置', icon: <SettingOutlined /> }
]

function AppLayout() {
  // useNavigate：编程式导航，点击 Tab 时用它跳转页面
  const navigate = useNavigate()
  // useLocation：获取当前 URL 路径，用来高亮当前选中的 Tab
  const location = useLocation()
  const currentPath = location.pathname

  return (
    <AntLayout style={{ minHeight: '100vh', background: '#f5f5f5' }}>

      {/* ── 顶部标题栏 ── */}
      {/* sticky: 固定在顶部，内容滚动时标题栏不动 */}
      <div style={{
        background: '#fff',
        padding: '12px 16px',
        textAlign: 'center',
        borderBottom: '1px solid #f0f0f0',
        fontSize: 16,
        fontWeight: 600,
        color: '#333',
        position: 'sticky',
        top: 0,
        zIndex: 10
      }}>
        🐴 黑马记账
      </div>

      {/* ── 中间内容区 ── */}
      {/* <Outlet /> 是 React Router 的"占位符"，
          路由匹配到的子页面就渲染在这个位置 */}
      {/* paddingBottom: 72px 是为了给底部导航栏留空，防止内容被遮住 */}
      {/* maxWidth: 420 限制最大宽度，模拟手机屏幕 */}
      <Content style={{
        padding: '16px',
        paddingBottom: '72px',
        overflowY: 'auto',
        maxWidth: 420,
        margin: '0 auto',
        width: '100%'
      }}>
        <Outlet />
      </Content>

      {/* ── 底部导航栏 ── */}
      {/* fixed: 固定在底部，始终可见 */}
      {/* 4 个 Tab 等宽排列（flex: 1 + justifyContent: space-around） */}
      <Footer style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 0,
        background: '#fff',
        borderTop: '1px solid #f0f0f0',
        zIndex: 10,
        display: 'flex',
        justifyContent: 'space-around'
      }}>
        {/* 遍历 4 个导航项，当前选中的高亮为蓝色 */}
        {NAV_ITEMS.map(item => {
          const active = currentPath === item.key
          return (
            <div
              key={item.key}
              onClick={() => navigate(item.key)}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px 0',
                cursor: 'pointer',
                color: active ? '#1677ff' : '#999',  // 选中蓝色，未选灰色
                fontSize: 11
              }}
            >
              {/* 图标大一点（20px），文字小一点（11px） */}
              <div style={{ fontSize: 20, marginBottom: 2 }}>{item.icon}</div>
              <span>{item.label}</span>
            </div>
          )
        })}
      </Footer>
    </AntLayout>
  )
}

export default AppLayout
