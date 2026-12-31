import { useCallback, useEffect, useRef, useState } from 'react'
import { useKeyboardShortcut } from '../../lib/useKeyboardShortcut'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  advanceState,
  changeDirection,
  createInitialState,
  isOppositeDirection,
  type Direction,
  type SnakeState,
} from './gameLogic'

const GRID_WIDTH = 20
const GRID_HEIGHT = 20

type SpeedKey = 'chill' | 'classic' | 'turbo'

const SPEED_MS: Record<SpeedKey, number> = {
  chill: 160,
  classic: 120,
  turbo: 80,
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export function SnakeGame() {
  const [state, setState] = useState<SnakeState>(() =>
    createInitialState(GRID_WIDTH, GRID_HEIGHT),
  )
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useLocalStorage<SpeedKey>('snake-speed', 'classic')
  const [highScore, setHighScore] = useLocalStorage('snake-high-score', 0)
  const { play } = useSound()
  const prevScoreRef = useRef(0)
  const prevGameOverRef = useRef(false)
  const directionQueue = useRef<Direction[]>([])
  const currentDirectionRef = useRef<Direction>(state.direction)
  const boardRef = useRef<HTMLDivElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    currentDirectionRef.current = state.direction
  }, [state.direction])

  const enqueueDirection = useCallback((dir: Direction) => {
    const queue = directionQueue.current
    if (queue.length >= 2) return
    const referenceDir = queue.length > 0 ? queue[queue.length - 1] : currentDirectionRef.current
    if (referenceDir === dir || isOppositeDirection(referenceDir, dir)) return
    queue.push(dir)
  }, [])

  const restart = useCallback(() => {
    const fresh = createInitialState(GRID_WIDTH, GRID_HEIGHT)
    setState(fresh)
    setPaused(false)
    directionQueue.current = []
    currentDirectionRef.current = fresh.direction
  }, [])

  useKeyboardShortcut('r', restart)

  // Game tick — pop at most ONE direction per tick to prevent rapid U-turn suicide
  useEffect(() => {
    if (state.gameOver || paused) return

    const id = setInterval(() => {
      setState((prev) => {
        let current = prev
        if (directionQueue.current.length > 0) {
          const dir = directionQueue.current.shift()!
          current = changeDirection(current, dir)
        }
        return advanceState(current)
      })
    }, SPEED_MS[speed])

    return () => clearInterval(id)
  }, [state.gameOver, paused, speed])

  // Track high score & sound cues
  useEffect(() => {
    if (state.score > highScore) {
      setHighScore(state.score)
    }
    if (state.score > prevScoreRef.current) {
      play('pop')
    }
    prevScoreRef.current = state.score
  }, [state.score, highScore, setHighScore, play])

  useEffect(() => {
    if (state.gameOver && !prevGameOverRef.current) {
      play(state.won ? 'success' : 'fail')
    }
    prevGameOverRef.current = state.gameOver
  }, [state.gameOver, state.won, play])

  // Keyboard input
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return

      const map: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        W: 'up',
        s: 'down',
        S: 'down',
        a: 'left',
        A: 'left',
        d: 'right',
        D: 'right',
      }

      if (e.key === ' ') {
        e.preventDefault()
        if (!state.gameOver) {
          setPaused((p) => !p)
        }
        return
      }

      const dir = map[e.key]
      if (dir) {
        e.preventDefault()
        enqueueDirection(dir)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.gameOver, enqueueDirection])

  // Swipe support
  function handleTouchStart(e: React.TouchEvent) {
    const touch = e.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!touchStart.current) return
    const touch = e.changedTouches[0]
    const dx = touch.clientX - touchStart.current.x
    const dy = touch.clientY - touchStart.current.y
    touchStart.current = null

    const absDx = Math.abs(dx)
    const absDy = Math.abs(dy)
    const threshold = 24

    if (absDx < threshold && absDy < threshold) return

    if (absDx > absDy) {
      enqueueDirection(dx > 0 ? 'right' : 'left')
    } else {
      enqueueDirection(dy > 0 ? 'down' : 'up')
    }
  }

  // Build cell lookup
  const snakeSet = new Map<string, 'head' | 'body'>()
  state.snake.forEach((p, i) => {
    snakeSet.set(`${p.x},${p.y}`, i === 0 ? 'head' : 'body')
  })
  const foodKey = state.won ? '' : `${state.food.x},${state.food.y}`

  const cells: React.JSX.Element[] = []
  for (let y = 0; y < GRID_HEIGHT; y++) {
    for (let x = 0; x < GRID_WIDTH; x++) {
      const key = `${x},${y}`
      let className = 'snake-cell'
      const part = snakeSet.get(key)
      if (part === 'head') className = 'snake-cell snake-head'
      else if (part === 'body') className = 'snake-cell snake-body'
      else if (key === foodKey) className = 'snake-cell snake-food'
      cells.push(<div key={key} className={className} />)
    }
  }

  const statusText = state.won
    ? 'Board cleared — you win!'
    : state.gameOver
      ? 'Game over'
      : paused
        ? 'Paused'
        : ''

  return (
    <div className="snake-layout">
      <div className="snake-main">
        <div className="snake-score-row">
          <div className="stat-card">
            <span className="stat-label">Score</span>
            <span className="stat-value">{state.score}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Best</span>
            <span className="stat-value">{highScore}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Length</span>
            <span className="stat-value">{state.snake.length}</span>
          </div>
        </div>

        <div className="mode-switch" role="group" aria-label="Snake speed">
          {(['chill', 'classic', 'turbo'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              className={speed === tier ? 'segment-button active' : 'segment-button'}
              onClick={() => setSpeed(tier)}
            >
              {tier[0].toUpperCase() + tier.slice(1)}
            </button>
          ))}
        </div>

        <div
          className="snake-board"
          ref={boardRef}
          style={{
            gridTemplateColumns: `repeat(${GRID_WIDTH}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_HEIGHT}, 1fr)`,
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {cells}
        </div>

        {statusText && (
          <p className="status-banner" role="status" aria-live="polite">
            {statusText}
          </p>
        )}

        <div className="snake-dpad" aria-label="Directional controls">
          <div />
          <button
            type="button"
            className="btn"
            aria-label="Move up"
            onClick={() => enqueueDirection('up')}
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            className="btn"
            aria-label="Move left"
            onClick={() => enqueueDirection('left')}
          >
            ◀
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Move down"
            onClick={() => enqueueDirection('down')}
          >
            ▼
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Move right"
            onClick={() => enqueueDirection('right')}
          >
            ▶
          </button>
        </div>

        <div className="action-row">
          {!state.gameOver && (
            <button type="button" className="btn" onClick={() => setPaused((p) => !p)}>
              {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button type="button" className="primary-button" onClick={restart}>
            New game
          </button>
        </div>
      </div>

      <div className="details-grid">
        <article className="game-detail">
          <strong>How to play</strong>
          <ul className="rule-list">
            <li>Steer the snake with arrow keys, WASD, swipe, or the touch pad.</li>
            <li>Eat the red food to grow longer and increase your score.</li>
            <li>Avoid hitting the walls or your own tail — either ends the game.</li>
            <li>Press Space to pause and resume.</li>
          </ul>
        </article>

        <article className="game-detail">
          <strong>Tips</strong>
          <ul className="rule-list">
            <li>Rapid 2-key turns are buffered one step per tick so tight U-turns stay safe.</li>
            <li>Hug the edges early so you have open space in the center later.</li>
            <li>Switch between Chill, Classic, and Turbo speeds to match your pace.</li>
            <li>Press R to restart at any time.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}
