import React from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import AppLayout from './components/Layout'
import AddExpense from './pages/AddExpense'
import Bills from './pages/Bills'
import Stats from './pages/Stats'
import Settings from './pages/Settings'
import SnakeGame from './pages/SnakeGame'

/**
 * 主APP入口
 * HashRouter：Electron 环境下使用 hash 路由（兼容文件协议）
 * ConfigProvider：设置 Ant Design 为中文
 */
function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<AddExpense />} />
            <Route path="bills" element={<Bills />} />
            <Route path="stats" element={<Stats />} />
            <Route path="settings" element={<Settings />} />
            <Route path="snake" element={<SnakeGame />} />
          </Route>
        </Routes>
      </HashRouter>
    </ConfigProvider>
  )
}

export default App
