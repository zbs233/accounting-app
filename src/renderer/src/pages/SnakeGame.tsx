/**
 * 贪吃蛇小游戏 🐍
 *
 * 经典贪吃蛇游戏的 React 实现，从设置页的"休闲小游戏"入口进入。
 *
 * 游戏规则：
 *   - 方向键 ↑↓←→ 或 WASD 控制蛇的移动方向
 *   - 吃到红色食物 +1 分，蛇变长一节
 *   - 撞墙或撞到自己 → 游戏结束
 *   - 空格键：开始游戏 / 重新开始
 *   - 切到别的窗口自动暂停，切回来继续
 *
 * 技术要点：
 *   为什么用 ref 不用 state 存游戏状态？
 *     React 的 state 更新是异步的，在 setInterval 循环里读不到最新值。
 *     所以方向、蛇位置、分数这些"实时数据"用 useRef 存，
 *     只在需要重新渲染界面时才调 setState。
 *
 *   比喻：ref 是白板上直接写数字，state 是发通知"数字变啦大家刷新一下"。
 *     游戏循环每秒跑 6-10 次，每次发通知（setState）太慢了，
 *     所以用 ref 直接读最新值，只在必要时刷新画面。
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Typography } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'

const { Text, Title } = Typography

// 棋盘大小（20×20 格）
const BOARD_SIZE = 20
// 每格的像素大小
const CELL_SIZE = 16

// 移动方向
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'

// 棋盘坐标（x 是列，y 是行）
interface Point {
  x: number
  y: number
}

// 游戏状态机：空闲 → 玩ing → 结束
type GameState = 'idle' | 'playing' | 'over'

/**
 * 在棋盘上随机生成一个食物
 *
 * 食物不能落在蛇身上（不然蛇一出生就吃到了）。
 * 先用快速随机采样的方式（最多试 500 次），
 * 如果运气太差没找到空位，就老老实实遍历整个棋盘。
 *
 * @param snake 蛇的当前身体（所有格子的数组）
 * @returns 食物的坐标
 */
function generateFood(snake: Point[]): Point {
  // 方案 A：随机采样，大多数情况下几毫秒就找到空位
  for (let attempt = 0; attempt < 500; attempt++) {
    const food = {
      x: Math.floor(Math.random() * BOARD_SIZE),
      y: Math.floor(Math.random() * BOARD_SIZE)
    }
    // some 检查：食物坐标和蛇的每一节都不重叠
    if (!snake.some(seg => seg.x === food.x && seg.y === food.y)) {
      return food
    }
  }
  // 方案 B：兜底方案——从头到尾扫棋盘找空位
  // 只在蛇几乎占满棋盘时才触发（蛇大约 400 节时）
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (!snake.some(seg => seg.x === x && seg.y === y)) {
        return { x, y }
      }
    }
  }
  // 棋盘完全满了（不太可能：20×20=400，蛇得有400节）
  return { x: -1, y: -1 }
}

/**
 * 蛇的初始位置：棋盘中间偏左，水平向右排列，长度 3
 *
 * 比如棋盘 20×20，中间是 (10, 10)，蛇头在中间，身体往左延伸。
 * 蛇头在最右边 → 初始方向是 RIGHT → 开局就往右走。
 */
function getInitialSnake(): Point[] {
  const mid = Math.floor(BOARD_SIZE / 2)
  return [
    { x: mid, y: mid },        // 蛇头
    { x: mid - 1, y: mid },    // 身体第 2 节
    { x: mid - 2, y: mid }     // 蛇尾
  ]
}

function SnakeGame(): React.ReactElement {
  const navigate = useNavigate()

  // ---- state：触发界面刷新 ----
  const [gameState, setGameState] = useState<GameState>('idle')
  const [snake, setSnake] = useState<Point[]>(getInitialSnake)
  const [food, setFood] = useState<Point>(() => generateFood(getInitialSnake()))
  const [score, setScore] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // ---- ref：游戏循环里直接读写，不走 React 渲染流程 ----
  // 为什么用 ref？React 的 setState 是异步的。
  // 游戏循环每 ~100ms 跑一帧，如果用 setState 存方向，
  // 键盘事件改了方向但 state 还没更新，蛇就飞错地方了。
  // ref 是同步读写的，改了就生效。
  const directionRef = useRef<Direction>('RIGHT')     // 当前移动方向
  const snakeRef = useRef<Point[]>(getInitialSnake())  // 蛇的实时位置
  const foodRef = useRef<Point>(food)                   // 食物的实时位置
  const scoreRef = useRef(0)                            // 实时分数
  const gameStateRef = useRef<GameState>('idle')        // 实时游戏状态
  const isPausedRef = useRef(false)                     // 实时暂停状态

  /** 重置游戏：回到初始状态，但不开局 */
  const resetGame = useCallback(() => {
    const newSnake = getInitialSnake()
    const newFood = generateFood(newSnake)
    // 同时更新 state（触发渲染）和 ref（游戏循环读到最新值）
    setSnake(newSnake)
    setFood(newFood)
    setScore(0)
    setGameState('idle')
    directionRef.current = 'RIGHT'
    isPausedRef.current = false
    snakeRef.current = newSnake
    foodRef.current = newFood
    scoreRef.current = 0
    gameStateRef.current = 'idle'
  }, [])

  /** 开始/重新开始游戏 */
  const startGame = useCallback(() => {
    resetGame()
    setGameState('playing')
    gameStateRef.current = 'playing'
  }, [resetGame])

  /** 游戏结束 */
  const gameOver = useCallback(() => {
    setGameState('over')
    gameStateRef.current = 'over'
  }, [])

  // ====== 游戏主循环 ======
  // useEffect 监听 gameState 变化：gameState 变成 'playing' → 启动定时器 → 每帧移动蛇
  useEffect(() => {
    if (gameState !== 'playing') return  // 非游戏状态不跑循环

    // 速度：基础 150ms 一帧，每吃 5 个加速 10ms，最快 60ms 一帧
    // 也就是：刚开始 150ms（每秒 6.7 步）→ 吃多了到 60ms（每秒 16.7 步）
    const speed = Math.max(60, 150 - Math.floor(score / 5) * 10)

    // setInterval：每隔 speed 毫秒跑一次游戏逻辑
    const tick = setInterval(() => {
      // 暂停状态跳过本帧（蛇原地不动，食物也不消失）
      if (isPausedRef.current) return

      const dir = directionRef.current
      const currentSnake = snakeRef.current

      // ① 计算蛇头的新位置
      const head = currentSnake[0]
      const newHead: Point = { ...head }
      switch (dir) {
        case 'UP': newHead.y -= 1; break
        case 'DOWN': newHead.y += 1; break
        case 'LEFT': newHead.x -= 1; break
        case 'RIGHT': newHead.x += 1; break
      }

      // ② 撞墙检测：坐标超出 0~BOARD_SIZE-1
      if (
        newHead.x < 0 || newHead.x >= BOARD_SIZE ||
        newHead.y < 0 || newHead.y >= BOARD_SIZE
      ) {
        gameOver()
        clearInterval(tick)
        return
      }

      // ③ 撞自己检测：新头部和身体任意一节重叠
      if (currentSnake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        gameOver()
        clearInterval(tick)
        return
      }

      // ④ 移动蛇：头部插入新位置
      const newSnake = [newHead, ...currentSnake]

      // ⑤ 检测是否吃到食物
      if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
        // 吃到了 → 不删尾部（蛇变长一节）→ 生成新食物 → 加分
        const newFood = generateFood(newSnake)
        foodRef.current = newFood
        scoreRef.current += 1
        setFood(newFood)       // 触发重新渲染（食物位置变了）
        setScore(scoreRef.current)
      } else {
        // 没吃到 → 删尾部（蛇保持原长度，只是移动了）
        newSnake.pop()
      }

      // ⑥ 更新 ref 和 state
      snakeRef.current = newSnake
      setSnake(newSnake)       // 触发重新渲染（蛇的位置变了）
    }, speed)

    // 清理函数：游戏结束或组件卸载时停掉定时器
    return () => clearInterval(tick)
  }, [gameState, score, gameOver])

  // ====== 键盘事件 ======
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      // 阻止方向键的默认行为（防止页面跟着滚动）
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault()
      }

      // 空格键：开始 / 重来
      if (e.key === ' ') {
        if (gameStateRef.current === 'idle' || gameStateRef.current === 'over') {
          startGame()
        }
        return
      }

      // 非游戏状态忽略方向键
      if (gameStateRef.current !== 'playing') return

      const currentDir = directionRef.current
      let newDir: Direction | null = null

      // 方向键 / WASD 映射
      // 同时防止反向移动（比如正在往右走，不能立刻往左，否则蛇会咬到自己）
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (currentDir !== 'DOWN') newDir = 'UP'     // 不能反向：往上走时不能立刻往下
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          if (currentDir !== 'UP') newDir = 'DOWN'
          break
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (currentDir !== 'RIGHT') newDir = 'LEFT'
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (currentDir !== 'LEFT') newDir = 'RIGHT'
          break
      }

      if (newDir) {
        directionRef.current = newDir  // 直接改 ref，同步生效
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [startGame])

  // ====== 窗口失焦自动暂停 ======
  // 用户切到别的窗口/标签页时暂停游戏，回来继续
  useEffect(() => {
    const handleVisibility = (): void => {
      if (document.hidden) {
        // 窗口被隐藏了 → 暂停
        if (gameStateRef.current === 'playing') {
          isPausedRef.current = true
          setIsPaused(true)
        }
      } else {
        // 窗口恢复了 → 继续（但游戏状态可能已经变了，所以要检查）
        if (isPausedRef.current && gameStateRef.current === 'playing') {
          isPausedRef.current = false
          setIsPaused(false)
        }
      }
    }

    // visibilitychange 事件：当标签页切换时触发
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  // ====== 渲染棋盘 ======
  // 用 CSS Grid 画 20×20 的格子
  // 蛇头深绿，蛇身浅绿，食物红色，空地灰白交替
  const renderBoard = (): React.ReactElement => {
    const cells: React.ReactElement[] = []

    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const isSnake = snake.some(seg => seg.x === x && seg.y === y)
        const isHead = snake[0]?.x === x && snake[0]?.y === y
        const isFood = food.x === x && food.y === y

        // 根据格子内容决定颜色
        let bgColor = '#fff'
        if (isHead) bgColor = '#237804'       // 蛇头：深绿色
        else if (isSnake) bgColor = '#52c41a'  // 蛇身：浅绿色
        else if (isFood) bgColor = '#ff4d4f'   // 食物：红色圆点

        // 空地用交错灰白色模拟棋盘格
        if (!isSnake && !isFood) {
          bgColor = (x + y) % 2 === 0 ? '#f5f5f5' : '#e8e8e8'  // 白灰交替
        }

        cells.push(
          <div
            key={`${x}-${y}`}
            style={{
              width: CELL_SIZE,
              height: CELL_SIZE,
              backgroundColor: bgColor,
              borderRadius: isHead ? 4 : isFood ? 10 : 1,  // 蛇头方角，食物圆的，空地略方
              boxSizing: 'border-box',
              border: '1px solid #d9d9d9',
              transition: 'background-color 0.05s'  // 颜色变化有丝滑过渡
            }}
          />
        )
      }
    }

    return (
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${BOARD_SIZE}, ${CELL_SIZE}px)`,  // 20 列，每列 16px
        border: '3px solid #333',
        borderRadius: 4,
        overflow: 'hidden',
        lineHeight: 1
      }}>
        {cells}
      </div>
    )
  }

  return (
    <div>
      {/* ── 顶部栏：返回 + 标题 + 分数 ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16
      }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/settings')}
        >
          返回
        </Button>
        <Text strong style={{ fontSize: 18, color: '#333' }}>
          🐍 贪吃蛇
        </Text>
        <Text strong style={{ fontSize: 16, color: '#1677ff' }}>
          得分：{score}
        </Text>
      </div>

      {/* ── 游戏区域：棋盘 + 暂停遮罩 ── */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        marginBottom: 16,
        overflow: 'hidden',
        position: 'relative'  // 给绝对定位的遮罩做锚点
      }}>
        {renderBoard()}

        {/* 暂停遮罩：半透明黑色覆盖，提示"已暂停" */}
        {isPaused && gameState === 'playing' && (
          <div style={{
            position: 'absolute',
            inset: 0,                          // 铺满父容器
            background: 'rgba(0,0,0,0.5)',     // 半透明黑
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 4
          }}>
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: 'bold' }}>
              ⏸️ 已暂停
            </Text>
            <Text style={{ color: '#ddd', fontSize: 13, marginTop: 4 }}>
              窗口已切出，回到本页自动继续
            </Text>
          </div>
        )}
      </div>

      {/* ── 状态提示 ── */}
      {/* 三种状态对应三段不同的提示文字 */}

      {/* 空闲：还没开始 */}
      {gameState === 'idle' && (
        <div>
          <Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
            方向键控制蛇移动，吃到红色食物得分
          </Text>
          <Button type="primary" size="large" onClick={startGame}>
            开始游戏
          </Button>
        </div>
      )}

      {/* 结束：显示得分 + 再来一局 */}
      {gameState === 'over' && (
        <div>
          <Title level={4} style={{ color: '#ff4d4f' }}>
            游戏结束！最终得分：{score}
          </Title>
          <Button type="primary" size="large" onClick={startGame}>
            再来一局
          </Button>
        </div>
      )}

      {/* 进行中：显示操作提示 */}
      {gameState === 'playing' && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          方向键 ↑↓←→ 或 WASD 控制 | 空格键也能开始/重来
        </Text>
      )}
    </div>
  )
}

export default SnakeGame
