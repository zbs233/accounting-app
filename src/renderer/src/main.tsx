import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

// React 入口：挂载到 HTML 中的 #root 元素
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
