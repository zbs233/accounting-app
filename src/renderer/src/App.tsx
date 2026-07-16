/**
 * App 根组件 — 整个应用的"交通枢纽"
 *
 * 这个组件负责两件事：
 *   1. 路由配置：决定访问什么路径显示什么页面
 *   2. 全局配置：设置 Ant Design 为中文
 *
 * 路由说明：
 *   用的是 HashRouter（URL 以 # 开头，如 http://...#/bills）。
 *   为什么要用 Hash 路由？因为 Electron 加载的是本地 HTML 文件（file://），
 *   传统路由（BrowserRouter）在 file 协议下不工作，Hash 路由不受影响。
 *
 * 页面结构（由 AppLayout 提供顶部标题 + 底部导航）：
 *   /          → AddExpense  记账页（首页）
 *   /bills     → Bills       账单列表
 *   /stats     → Stats       统计图表
 *   /settings  → Settings    设置
 *   /snake     → SnakeGame   贪吃蛇（从设置页跳转过来）
 */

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

function App() {
  return (
    // ConfigProvider：给 Ant Design 组件设中文（日期选择器、空状态提示等）
    <ConfigProvider locale={zhCN}>
      {/* HashRouter：用 URL 的 # 号后面部分做路由 */}
      <HashRouter>
        <Routes>
          {/* AppLayout 是外层壳（标题栏+导航栏），子页面渲染在 <Outlet /> 位置 */}
          <Route path="/" element={<AppLayout />}>
            {/* index：默认子页面 = 首页 = 记账页 */}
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
