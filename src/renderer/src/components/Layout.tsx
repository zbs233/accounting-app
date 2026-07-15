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

/** 底部导航栏配置 */
const NAV_ITEMS = [
  { key: '/', label: '记账', icon: <EditOutlined /> },
  { key: '/bills', label: '账单', icon: <UnorderedListOutlined /> },
  { key: '/stats', label: '统计', icon: <PieChartOutlined /> },
  { key: '/settings', label: '设置', icon: <SettingOutlined /> }
]

/**
 * 主布局组件：顶部标题 + 中间内容区 + 底部导航栏
 */
function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()

  // 获取当前路径，用于高亮导航
  const currentPath = location.pathname

  return (
    <AntLayout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      {/* 顶部标题栏 */}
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

      {/* 中间内容区 */}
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

      {/* 底部导航栏 */}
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
                color: active ? '#1677ff' : '#999',
                fontSize: 11
              }}
            >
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
