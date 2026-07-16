import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    // 开启全局 API（describe、it、expect 不用 import）
    globals: true,
    // 根据文件位置自动选择环境
    environmentMatchGlobs: [
      ['src/renderer/**', 'jsdom'],  // 页面组件 → 模拟浏览器
      ['src/main/**', 'node'],       // 数据库/主进程 → Node 环境
      ['src/preload/**', 'node'],
    ],
    // 测试文件匹配规则（支持 ts 和 tsx）
    include: ['src/**/*.test.{ts,tsx}'],
    // 测试环境初始化文件
    setupFiles: ['./src/test-setup.ts'],
  },
  resolve: {
    alias: {
      // 跟项目 tsconfig 保持一致
      '@': resolve(__dirname, 'src/renderer'),
    },
  },
})
