import { useCallback, useEffect, useReducer, useRef } from 'react'
import { useKeyboardShortcut } from '../../lib/useKeyboardShortcut'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  PIECE_COLORS,
  createInitialTetrisState,
  getGhostY,
  spawnPiece,
  tetrisReducer,
  type PieceType,
} from './gameLogic'

const COLOR_CLASSES = [
  '',
  'piece-i',
  'piece-o',
  'piece-t',
  'piece-s',
  'piece-z',
  'piece-j',
  'piece-l',
]

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function MiniPiecePreview({ type }: { type: PieceType | null }) {
  if (!type) {
    return <span className="meta-note">Empty</span>
  }
  const shape = spawnPiece(type).shape
  const size = shape.length
  const colorClass = COLOR_CLASSES[PIECE_COLORS[type]]
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${size}, 20px)`,
        gap: '2px',
        marginTop: '6px',
      }}
    >
      {shape.flatMap((row, y) =>
        row.map((val, x) => (
          <div
            key={`${x}-${y}`}
            className={val ? `tetris-cell ${colorClass}` : 'tetris-cell'}
          />
        )),
      )}
    </div>
  )
}

export function TetrisGame() {
  const [state, dispatch] = useReducer(
    (s: ReturnType<typeof createInitialTetrisState>, a: Parameters<typeof tetrisReducer>[1]) =>
      tetrisReducer(s, a),
    undefined,
    () => createInitialTetrisState(),
  )
  const [highScore, setHighScore] = useLocalStorage('tetris-high-score', 0)
  const { play } = useSound()
  const prevLinesRef = useRef(0)
  const prevGameOverRef = useRef(false)

  const level = Math.floor(state.lines / 10)
  const speed = Math.max(100, 800 - level * 70)

  const restart = useCallback(() => {
    dispatch({ type: 'RESTART' })
  }, [])

  useKeyboardShortcut('r', restart)

  // Track high score & audio cues
  useEffect(() => {
    if (state.score > highScore) {
      setHighScore(state.score)
    }
  }, [state.score, highScore, setHighScore])

  useEffect(() => {
    if (state.lines > prevLinesRef.current) {
      play(state.lastCleared >= 4 ? 'levelup' : 'success')
    }
    prevLinesRef.current = state.lines
  }, [state.lines, state.lastCleared, play])

  useEffect(() => {
    if (state.gameOver && !prevGameOverRef.current) {
      play('fail')
    }
    prevGameOverRef.current = state.gameOver
  }, [state.gameOver, play])

  // Gravity tick — pure atomic dispatch, zero stale board races
  useEffect(() => {
    if (state.gameOver || state.paused) return
    const id = window.setInterval(() => {
      dispatch({ type: 'TICK' })
    }, speed)
    return () => window.clearInterval(id)
  }, [state.gameOver, state.paused, speed])

  // Keyboard input
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return
      if (state.gameOver) return

      if (e.key === ' ') {
        e.preventDefault()
        dispatch({ type: 'TOGGLE_PAUSE' })
        return
      }

      if (state.paused) return

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          dispatch({ type: 'MOVE', dx: -1, dy: 0 })
          break
        case 'ArrowRight':
          e.preventDefault()
          dispatch({ type: 'MOVE', dx: 1, dy: 0 })
          break
        case 'ArrowDown':
          e.preventDefault()
          dispatch({ type: 'MOVE', dx: 0, dy: 1 })
          break
        case 'ArrowUp':
        case 'z':
        case 'Z':
          e.preventDefault()
          dispatch({ type: 'ROTATE' })
          break
        case 'x':
        case 'X':
          e.preventDefault()
          dispatch({ type: 'HARD_DROP' })
          break
        case 'c':
        case 'C':
        case 'Shift':
          e.preventDefault()
          dispatch({ type: 'HOLD' })
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.gameOver, state.paused])

  // Build rendered board with ghost and current piece
  const ghostY = getGhostY(state.board, state.piece)
  const displayBoard = state.board.map((row) => [...row])

  if (!state.gameOver) {
    for (let row = 0; row < state.piece.shape.length; row++) {
      for (let col = 0; col < state.piece.shape[row].length; col++) {
        if (state.piece.shape[row][col]) {
          const bx = state.piece.x + col
          const by = ghostY + row
          if (
            by >= 0 &&
            by < BOARD_HEIGHT &&
            bx >= 0 &&
            bx < BOARD_WIDTH &&
            displayBoard[by][bx] === 0
          ) {
            displayBoard[by][bx] = -1
          }
        }
      }
    }
    const pieceColor = PIECE_COLORS[state.piece.type]
    for (let row = 0; row < state.piece.shape.length; row++) {
      for (let col = 0; col < state.piece.shape[row].length; col++) {
        if (state.piece.shape[row][col]) {
          const bx = state.piece.x + col
          const by = state.piece.y + row
          if (by >= 0 && by < BOARD_HEIGHT && bx >= 0 && bx < BOARD_WIDTH) {
            displayBoard[by][bx] = pieceColor
          }
        }
      }
    }
  }

  const cells: React.JSX.Element[] = []
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const val = displayBoard[y][x]
      let className = 'tetris-cell'
      if (val === -1) className = 'tetris-cell piece-ghost'
      else if (val > 0) className = `tetris-cell ${COLOR_CLASSES[val]}`
      cells.push(<div key={`${x},${y}`} className={className} />)
    }
  }

  const statusText = state.gameOver ? 'Game over' : state.paused ? 'Paused' : ''

  return (
    <div className="tetris-layout">
      <div className="tetris-main">
        <div className="tetris-board">{cells}</div>

        {statusText && (
          <p className="status-banner" role="status" aria-live="polite">
            {statusText}
          </p>
        )}

        <div className="tetris-touch-bar" aria-label="Touch controls">
          <button
            type="button"
            className="btn"
            aria-label="Move left"
            disabled={state.gameOver || state.paused}
            onClick={() => dispatch({ type: 'MOVE', dx: -1, dy: 0 })}
          >
            ◀
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Rotate piece"
            disabled={state.gameOver || state.paused}
            onClick={() => dispatch({ type: 'ROTATE' })}
          >
            ↻
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Move right"
            disabled={state.gameOver || state.paused}
            onClick={() => dispatch({ type: 'MOVE', dx: 1, dy: 0 })}
          >
            ▶
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Soft drop"
            disabled={state.gameOver || state.paused}
            onClick={() => dispatch({ type: 'MOVE', dx: 0, dy: 1 })}
          >
            ▼
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Hard drop"
            disabled={state.gameOver || state.paused}
            onClick={() => dispatch({ type: 'HARD_DROP' })}
          >
            ⤓ Drop
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Hold piece"
            disabled={state.gameOver || state.paused || state.holdUsed}
            onClick={() => dispatch({ type: 'HOLD' })}
          >
            Hold
          </button>
        </div>

        <div className="action-row">
          {!state.gameOver && (
            <button
              type="button"
              className="btn"
              onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
            >
              {state.paused ? 'Resume' : 'Pause'}
            </button>
          )}
          <button type="button" className="primary-button" onClick={restart}>
            New game
          </button>
        </div>
      </div>

      <div className="tetris-side">
        <div className="stat-card">
          <span className="stat-label">Score</span>
          <span className="stat-value">{state.score}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Lines</span>
          <span className="stat-value">{state.lines}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Level</span>
          <span className="stat-value">{level}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Best</span>
          <span className="stat-value">{highScore}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Hold (C)</span>
          <MiniPiecePreview type={state.held} />
        </div>
        <div className="stat-card">
          <span className="stat-label">Next</span>
          <div style={{ display: 'grid', gap: '10px' }}>
            {state.queue.slice(0, 3).map((t, idx) => (
              <MiniPiecePreview key={`${t}-${idx}`} type={t} />
            ))}
          </div>
        </div>
      </div>

      <div className="details-grid">
        <article className="game-detail">
          <strong>How to play</strong>
          <ul className="rule-list">
            <li>Move falling pieces with Left/Right arrows and soft-drop with Down.</li>
            <li>Rotate with Up or Z (with wall &amp; floor kicks). Hard-drop with X.</li>
            <li>Stash a piece for later with C or Shift (once per drop).</li>
            <li>Use the on-screen touch bar on mobile devices.</li>
          </ul>
        </article>

        <article className="game-detail">
          <strong>Tips</strong>
          <ul className="rule-list">
            <li>Pieces use a 7-bag randomizer so you never wait long for an I-piece.</li>
            <li>Keep the board flat and save your Hold slot for emergency line clears.</li>
            <li>Speed increases every 10 lines. Clearing four lines at once scores the most.</li>
            <li>Press Space to pause and R to restart.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}
