import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Typography } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'

const { Text, Title } = Typography

// 棋盘大小
// 窗口420px - Content内边距32px = 可用388px
// 棋盘边框6px + 20格×16px = 326px，留有62px安全余量
const BOARD_SIZE = 20
const CELL_SIZE = 16

// 方向定义
type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'

// 坐标类型
interface Point {
  x: number
  y: number
}

// 游戏状态
type GameState = 'idle' | 'playing' | 'over'

/** 生成随机食物位置（不能出现在蛇身上） */
function generateFood(snake: Point[]): Point {
  // 先随机采样，有上限防止极端情况长时间循环
  for (let attempt = 0; attempt < 500; attempt++) {
    const food = {
      x: Math.floor(Math.random() * BOARD_SIZE),
      y: Math.floor(Math.random() * BOARD_SIZE)
    }
    if (!snake.some(seg => seg.x === food.x && seg.y === food.y)) {
      return food
    }
  }
  // 随机未命中时的回退方案：遍历所有格子找空位
  for (let y = 0; y < BOARD_SIZE; y++) {
    for (let x = 0; x < BOARD_SIZE; x++) {
      if (!snake.some(seg => seg.x === x && seg.y === y)) {
        return { x, y }
      }
    }
  }
  // 棋盘已满（几乎不可能），返回无效位置由调用方处理
  return { x: -1, y: -1 }
}

/** 蛇的初始位置：中间偏左，长度3 */
function getInitialSnake(): Point[] {
  const mid = Math.floor(BOARD_SIZE / 2)
  return [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid }
  ]
}

/**
 * 贪吃蛇游戏页
 */
function SnakeGame(): React.ReactElement {
  const navigate = useNavigate()

  // 游戏状态
  const [gameState, setGameState] = useState<GameState>('idle')
  const [snake, setSnake] = useState<Point[]>(getInitialSnake)
  const [food, setFood] = useState<Point>(() => generateFood(getInitialSnake()))
  const [score, setScore] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  // 用 ref 保存方向，避免闭包陷阱（键盘事件里读到旧的 direction state）
  const directionRef = useRef<Direction>('RIGHT')
  const snakeRef = useRef<Point[]>(getInitialSnake())
  const foodRef = useRef<Point>(food)
  const scoreRef = useRef(0)
  const gameStateRef = useRef<GameState>('idle')
  const isPausedRef = useRef(false)

  /** 重置游戏 */
  const resetGame = useCallback(() => {
    const newSnake = getInitialSnake()
    const newFood = generateFood(newSnake)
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

  /** 开始游戏 */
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

  // 游戏主循环
  useEffect(() => {
    if (gameState !== 'playing') return

    // 速度：基础150ms，每吃5个加速10ms，最低60ms
    const speed = Math.max(60, 150 - Math.floor(score / 5) * 10)

    const tick = setInterval(() => {
      // 暂停状态，跳过本帧
      if (isPausedRef.current) return

      const dir = directionRef.current
      const currentSnake = snakeRef.current

      // 计算新头部
      const head = currentSnake[0]
      const newHead: Point = { ...head }
      switch (dir) {
        case 'UP': newHead.y -= 1; break
        case 'DOWN': newHead.y += 1; break
        case 'LEFT': newHead.x -= 1; break
        case 'RIGHT': newHead.x += 1; break
      }

      // 撞墙检测
      if (
        newHead.x < 0 || newHead.x >= BOARD_SIZE ||
        newHead.y < 0 || newHead.y >= BOARD_SIZE
      ) {
        gameOver()
        clearInterval(tick)
        return
      }

      // 撞自己检测
      if (currentSnake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        gameOver()
        clearInterval(tick)
        return
      }

      // 蛇移动：头部加入，尾部移除（除非吃到食物）
      const newSnake = [newHead, ...currentSnake]

      if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
        // 吃到食物：不删尾部，生成新食物，加分
        const newFood = generateFood(newSnake)
        foodRef.current = newFood
        scoreRef.current += 1
        setFood(newFood)
        setScore(scoreRef.current)
      } else {
        // 没吃到：移除尾部
        newSnake.pop()
      }

      snakeRef.current = newSnake
      setSnake(newSnake)
    }, speed)

    return () => clearInterval(tick)
  }, [gameState, score, gameOver])

  // 键盘事件
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      // 阻止方向键滚动页面
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault()
      }

      // 空格开始/重启
      if (e.key === ' ') {
        if (gameStateRef.current === 'idle' || gameStateRef.current === 'over') {
          startGame()
        }
        return
      }

      if (gameStateRef.current !== 'playing') return

      const currentDir = directionRef.current
      let newDir: Direction | null = null

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (currentDir !== 'DOWN') newDir = 'UP'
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
        directionRef.current = newDir
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [startGame])

  // 窗口失焦/切标签页时暂停游戏
  useEffect(() => {
    const handleVisibility = (): void => {
      if (document.hidden) {
        // 窗口隐藏，暂停游戏
        if (gameStateRef.current === 'playing') {
          isPausedRef.current = true
          setIsPaused(true)
        }
      } else {
        // 窗口恢复，如果游戏仍在进行则继续
        if (isPausedRef.current && gameStateRef.current === 'playing') {
          isPausedRef.current = false
          setIsPaused(false)
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  // 渲染棋盘
  const renderBoard = (): React.ReactElement => {
    const cells: React.ReactElement[] = []

    for (let y = 0; y < BOARD_SIZE; y++) {
      for (let x = 0; x < BOARD_SIZE; x++) {
        const isSnake = snake.some(seg => seg.x === x && seg.y === y)
        const isHead = snake[0]?.x === x && snake[0]?.y === y
        const isFood = food.x === x && food.y === y

        let bgColor = '#fff'
        if (isHead) bgColor = '#237804'      // 蛇头深绿
        else if (isSnake) bgColor = '#52c41a' // 蛇身浅绿
        else if (isFood) bgColor = '#ff4d4f'  // 食物红色

        // 棋盘格子交错底色
        if (!isSnake && !isFood) {
          bgColor = (x + y) % 2 === 0 ? '#f5f5f5' : '#e8e8e8'
        }

        cells.push(
          <div
            key={`${x}-${y}`}
            style={{
              width: CELL_SIZE,
              height: CELL_SIZE,
              backgroundColor: bgColor,
              borderRadius: isHead ? 4 : isFood ? 10 : 1,
              boxSizing: 'border-box',
              border: '1px solid #d9d9d9',
              transition: 'background-color 0.05s'
            }}
          />
        )
      }
    }

    return (
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${BOARD_SIZE}, ${CELL_SIZE}px)`,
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
      {/* 顶部栏 */}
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

      {/* 游戏区域 */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        marginBottom: 16,
        overflow: 'hidden',
        position: 'relative'
      }}>
        {renderBoard()}
        {/* 暂停遮罩 */}
        {isPaused && gameState === 'playing' && (
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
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

      {/* 状态提示 */}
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

      {gameState === 'playing' && (
        <Text type="secondary" style={{ fontSize: 12 }}>
          方向键 ↑↓←→ 或 WASD 控制 | 空格键也能开始/重来
        </Text>
      )}
    </div>
  )
}

export default SnakeGame
