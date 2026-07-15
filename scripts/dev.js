/**
 * 开发环境启动脚本
 *
 * 作用：清除 ELECTRON_RUN_AS_NODE 环境变量，然后启动 electron-vite
 *
 * 为什么要这样？因为你的电脑上全局设置了 ELECTRON_RUN_AS_NODE=1，
 * 这个变量会让 Electron 以"纯Node.js模式"运行，导致 APP 窗口无法正常显示。
 * 这个脚本在启动前强制清除它。
 */

// 删除会导致 Electron 行为异常的环境变量
delete process.env.ELECTRON_RUN_AS_NODE

// 启动 electron-vite 开发服务器
const { spawn } = require('child_process')
const path = require('path')

const electronVitePath = path.join(__dirname, '..', 'node_modules', '.bin', 'electron-vite')

const child = spawn(electronVitePath, ['dev'], {
  stdio: 'inherit',
  env: process.env, // 使用清理后的环境变量
  shell: true
})

child.on('close', (code) => {
  process.exit(code)
})
