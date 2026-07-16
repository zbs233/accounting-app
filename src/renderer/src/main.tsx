/**
 * React 启动入口
 *
 * 这是整个前端代码的"点火开关"。
 * 做的事很简单：找到 HTML 里的 <div id="root">，把整个 App 塞进去。
 *
 * React.StrictMode 是什么？
 *   开发模式下的"体检仪"，它会在开发时故意把组件渲染两遍，
 *   帮你发现潜在的问题（比如副作用没有正确清理）。
 *   只在开发模式生效，打包后不会多渲染。
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

// document.getElementById('root') 对应 index.html 里的 <div id="root"></div>
// 整个 React 应用都渲染在这个 div 里面
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
