import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  createInitialState,
  placeStone,
  pass,
  getGroup,
  calculateScoreWithDeadStones,
  BOARD_SIZE,
  type GoState,
  type StoneColor,
  type Cell,
  type Position,
} from './gameLogic'
import { getBestMove, type Difficulty } from './goAi'
import type { GoWorkerResponse } from './goWorker'

type GameMode = 'local' | 'computer'
type Phase = 'playing' | 'scoring' | 'finished'

type Scoreboard = {
  black: number
  white: number
}

const defaultScores: Scoreboard = { black: 0, white: 0 }

const modeLabels: Record<GameMode, string> = {
  local: 'Two players',
  computer: 'Vs computer',
}

const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

// Standard Go coordinates skip 'I'
const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J']
const ROW_LABELS = ['9', '8', '7', '6', '5', '4', '3', '2', '1']

const PADDING = 38
const CELL_SIZE = 40
const SVG_SIZE = CELL_SIZE * (BOARD_SIZE - 1) + PADDING * 2

const HOSHI_POINTS: [number, number][] = [
  [2, 2],
  [2, 6],
  [4, 4],
  [6, 2],
  [6, 6],
]

function coordLabel(row: number, col: number): string {
  return `${COL_LABELS[col]}${ROW_LABELS[row]}`
}

export function GoGame() {
  const [mode, setMode] = useLocalStorage<GameMode>('go-mode', 'local')
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>('go-difficulty', 'medium')
  const [playerColor, setPlayerColor] = useLocalStorage<StoneColor>('go-player-color', 'black')
  const [scores, setScores] = useLocalStorage<Scoreboard>('go-scores', defaultScores)

  const [gameState, setGameState] = useState<GoState>(() => createInitialState())
  const [history, setHistory] = useState<GoState[]>([])
  const [phase, setPhase] = useState<Phase>('playing')
  const [deadKeys, setDeadKeys] = useState<Set<string>>(() => new Set())
  const [resignedBy, setResignedBy] = useState<StoneColor | null>(null)

  const { play } = useSound()
  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)

  const aiColor: StoneColor = playerColor === 'black' ? 'white' : 'black'
  const isAiTurn = mode === 'computer' && phase === 'playing' && gameState.turn === aiColor

  const deadPositions = useMemo<Position[]>(() => {
    const out: Position[] = []
    deadKeys.forEach((key) => {
      const [r, c] = key.split(',').map(Number)
      out.push([r, c])
    })
    return out
  }, [deadKeys])

  const scorePreview = useMemo(() => {
    if (phase === 'playing' || resignedBy !== null) return null
    return calculateScoreWithDeadStones(gameState.board, deadPositions)
  }, [gameState.board, deadPositions, phase, resignedBy])

  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1]
      : null

  const recordResult = useCallback(
    (winner: StoneColor) => {
      setScores((s) => ({
        ...s,
        [winner]: s[winner] + 1,
      }))
    },
    [setScores],
  )

  const applyAiMove = useCallback(
    (move: Position | 'pass') => {
      setHistory((h) => [...h, gameState])
      if (move === 'pass') {
        const next = pass(gameState)
        setGameState(next)
        play('click')
        if (next.gameOver) {
          setPhase('scoring')
          setDeadKeys(new Set())
        }
        return
      }
      const next = placeStone(gameState, move)
      if (next) {
        const captured =
          next.captures[gameState.turn] > gameState.captures[gameState.turn]
        setGameState(next)
        play(captured ? 'pop' : 'move')
      } else {
        const passed = pass(gameState)
        setGameState(passed)
        play('click')
        if (passed.gameOver) {
          setPhase('scoring')
          setDeadKeys(new Set())
        }
      }
    },
    [gameState, play],
  )

  const applyAiMoveRef = useRef(applyAiMove)
  useEffect(() => {
    applyAiMoveRef.current = applyAiMove
  }, [applyAiMove])

  // Persistent MCTS Web Worker
  useEffect(() => {
    if (typeof Worker === 'undefined') return
    const worker = new Worker(new URL('./goWorker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (event: MessageEvent<GoWorkerResponse>) => {
      const { id, move } = event.data
      if (id !== requestIdRef.current) return
      applyAiMoveRef.current(move)
    }
    workerRef.current = worker

    return () => {
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  // Trigger AI move off main thread
  useEffect(() => {
    if (!isAiTurn) return

    const reqId = ++requestIdRef.current
    const timer = window.setTimeout(() => {
      if (reqId !== requestIdRef.current) return
      if (workerRef.current) {
        workerRef.current.postMessage({ id: reqId, state: gameState, difficulty })
      } else {
        const move = getBestMove(gameState, difficulty)
        if (reqId === requestIdRef.current) {
          applyAiMoveRef.current(move)
        }
      }
    }, 180)

    return () => {
      window.clearTimeout(timer)
    }
  }, [gameState, difficulty, isAiTurn])

  function handleIntersectionClick(row: number, col: number) {
    if (phase === 'scoring') {
      if (gameState.board[row][col] === null) return
      const group = getGroup(gameState.board, [row, col])
      const key0 = `${row},${col}`
      const markingDead = !deadKeys.has(key0)
      setDeadKeys((prev) => {
        const next = new Set(prev)
        for (const [gr, gc] of group) {
          const k = `${gr},${gc}`
          if (markingDead) next.add(k)
          else next.delete(k)
        }
        return next
      })
      play('click')
      return
    }

    if (phase !== 'playing' || isAiTurn) return

    const next = placeStone(gameState, [row, col])
    if (next) {
      const captured = next.captures[gameState.turn] > gameState.captures[gameState.turn]
      setHistory((h) => [...h, gameState])
      setGameState(next)
      play(captured ? 'pop' : 'move')
    }
  }

  function handlePass() {
    if (phase !== 'playing' || isAiTurn) return
    setHistory((h) => [...h, gameState])
    const next = pass(gameState)
    setGameState(next)
    play('click')
    if (next.gameOver) {
      setPhase('scoring')
      setDeadKeys(new Set())
    }
  }

  function handleConfirmScore() {
    if (phase !== 'scoring' || !scorePreview) return
    const winner: StoneColor = scorePreview.black > scorePreview.white ? 'black' : 'white'
    recordResult(winner)
    setPhase('finished')
    if (mode === 'computer' && winner !== playerColor) {
      play('fail')
    } else {
      play('success')
    }
  }

  function handleResumePlay() {
    if (phase !== 'scoring') return
    setDeadKeys(new Set())
    setGameState((s) => ({ ...s, consecutivePasses: 0, gameOver: false }))
    setPhase('playing')
    play('click')
  }

  function handleResign() {
    if (phase === 'finished') return
    requestIdRef.current++
    const loser = gameState.turn
    const winner: StoneColor = loser === 'black' ? 'white' : 'black'
    recordResult(winner)
    setResignedBy(loser)
    setPhase('finished')
    setGameState((s) => ({ ...s, gameOver: true }))
    play(mode === 'computer' && winner !== playerColor ? 'fail' : 'success')
  }

  function handleUndo() {
    if (history.length === 0 || phase === 'finished') return
    requestIdRef.current++
    const steps = mode === 'computer' && gameState.turn === playerColor && history.length >= 2 ? 2 : 1
    const idx = Math.max(0, history.length - steps)
    setGameState(history[idx])
    setHistory(history.slice(0, idx))
    setPhase('playing')
    setDeadKeys(new Set())
    play('click')
  }

  function handleModeChange(nextMode: GameMode) {
    if (nextMode === mode) return
    requestIdRef.current++
    setMode(nextMode)
    setScores(defaultScores)
    setGameState(createInitialState())
    setHistory([])
    setPhase('playing')
    setDeadKeys(new Set())
    setResignedBy(null)
  }

  function handlePlayerColorChange(nextColor: StoneColor) {
    if (nextColor === playerColor) return
    requestIdRef.current++
    setPlayerColor(nextColor)
    setGameState(createInitialState())
    setHistory([])
    setPhase('playing')
    setDeadKeys(new Set())
    setResignedBy(null)
  }

  function handleNewGame() {
    requestIdRef.current++
    setGameState(createInitialState())
    setHistory([])
    setPhase('playing')
    setDeadKeys(new Set())
    setResignedBy(null)
  }

  function handleResetScores() {
    setScores(defaultScores)
    handleNewGame()
  }

  const statusMessage =
    phase === 'finished'
      ? resignedBy
        ? `${resignedBy === 'black' ? 'White' : 'Black'} wins by resignation.`
        : scorePreview
          ? scorePreview.black > scorePreview.white
            ? `Black wins ${scorePreview.black} to ${scorePreview.white}.`
            : `White wins ${scorePreview.white} to ${scorePreview.black}.`
          : 'Game over.'
      : phase === 'scoring' && scorePreview
        ? `Mark dead stones, then confirm. Preview: Black ${scorePreview.black} — White ${scorePreview.white}`
        : isAiTurn
          ? 'Computer is thinking...'
          : `${gameState.turn === 'black' ? 'Black' : 'White'} to move.${gameState.consecutivePasses === 1 ? ' (Opponent passed)' : ''}`

  function toSvgX(col: number) {
    return PADDING + col * CELL_SIZE
  }

  function toSvgY(row: number) {
    return PADDING + row * CELL_SIZE
  }

  function renderCoordinates() {
    const labels: React.JSX.Element[] = []
    for (let c = 0; c < BOARD_SIZE; c++) {
      labels.push(
        <text
          key={`col-top-${c}`}
          x={toSvgX(c)}
          y={16}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#4a3818"
        >
          {COL_LABELS[c]}
        </text>,
      )
      labels.push(
        <text
          key={`col-bot-${c}`}
          x={toSvgX(c)}
          y={SVG_SIZE - 8}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#4a3818"
        >
          {COL_LABELS[c]}
        </text>,
      )
    }
    for (let r = 0; r < BOARD_SIZE; r++) {
      labels.push(
        <text
          key={`row-left-${r}`}
          x={14}
          y={toSvgY(r) + 4}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#4a3818"
        >
          {ROW_LABELS[r]}
        </text>,
      )
      labels.push(
        <text
          key={`row-right-${r}`}
          x={SVG_SIZE - 14}
          y={toSvgY(r) + 4}
          textAnchor="middle"
          fontSize="11"
          fontWeight="600"
          fill="#4a3818"
        >
          {ROW_LABELS[r]}
        </text>,
      )
    }
    return labels
  }

  function renderGridLines() {
    const lines: React.JSX.Element[] = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      lines.push(
        <line
          key={`h-${r}`}
          x1={toSvgX(0)}
          y1={toSvgY(r)}
          x2={toSvgX(BOARD_SIZE - 1)}
          y2={toSvgY(r)}
          stroke="#333"
          strokeWidth={0.9}
        />,
      )
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      lines.push(
        <line
          key={`v-${c}`}
          x1={toSvgX(c)}
          y1={toSvgY(0)}
          x2={toSvgX(c)}
          y2={toSvgY(BOARD_SIZE - 1)}
          stroke="#333"
          strokeWidth={0.9}
        />,
      )
    }
    return lines
  }

  function renderHoshi() {
    return HOSHI_POINTS.map(([r, c]) => (
      <circle key={`hoshi-${r}-${c}`} cx={toSvgX(c)} cy={toSvgY(r)} r={3.2} fill="#333" />
    ))
  }

  function renderStones() {
    const stones: React.JSX.Element[] = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = gameState.board[r][c]
        if (!cell) continue

        const cx = toSvgX(c)
        const cy = toSvgY(r)
        const isBlack = cell === 'black'
        const isDead = deadKeys.has(`${r},${c}`)

        stones.push(
          <g
            key={`stone-${r}-${c}`}
            style={{ cursor: phase === 'scoring' ? 'pointer' : 'default' }}
            role={phase === 'scoring' ? 'button' : undefined}
            tabIndex={phase === 'scoring' ? 0 : undefined}
            aria-label={
              phase === 'scoring'
                ? `Toggle ${cell} group at ${coordLabel(r, c)} as ${isDead ? 'alive' : 'dead'}`
                : undefined
            }
            onClick={phase === 'scoring' ? () => handleIntersectionClick(r, c) : undefined}
            onKeyDown={
              phase === 'scoring'
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleIntersectionClick(r, c)
                    }
                  }
                : undefined
            }
          >
            <circle
              cx={cx}
              cy={cy}
              r={CELL_SIZE * 0.44}
              fill={isBlack ? '#111' : '#f4f4f4'}
              stroke={isBlack ? '#333' : '#999'}
              strokeWidth={1.2}
              opacity={isDead ? 0.38 : 1}
            />
            {isDead && (
              <>
                <line x1={cx - 7} y1={cy - 7} x2={cx + 7} y2={cy + 7} stroke="#d93829" strokeWidth={2.4} />
                <line x1={cx + 7} y1={cy - 7} x2={cx - 7} y2={cy + 7} stroke="#d93829" strokeWidth={2.4} />
              </>
            )}
            {!isDead && lastMove && lastMove[0] === r && lastMove[1] === c && (
              <circle cx={cx} cy={cy} r={4} fill={isBlack ? '#eee' : '#333'} />
            )}
          </g>,
        )
      }
    }
    return stones
  }

  function renderTerritory() {
    if (!scorePreview) return null
    const markers: React.JSX.Element[] = []
    const size = CELL_SIZE * 0.2

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const owner: Cell = scorePreview.territory[r][c]
        if (!owner) continue

        markers.push(
          <rect
            key={`territory-${r}-${c}`}
            x={toSvgX(c) - size}
            y={toSvgY(r) - size}
            width={size * 2}
            height={size * 2}
            fill={owner === 'black' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.75)'}
            stroke={owner === 'black' ? 'none' : 'rgba(0,0,0,0.25)'}
            rx={2}
          />,
        )
      }
    }
    return markers
  }

  function renderClickTargets() {
    if (phase !== 'playing' || isAiTurn) return null
    const targets: React.JSX.Element[] = []

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (gameState.board[r][c] !== null) continue
        const label = coordLabel(r, c)
        targets.push(
          <circle
            key={`click-${r}-${c}`}
            className="go-click-target"
            cx={toSvgX(c)}
            cy={toSvgY(r)}
            r={CELL_SIZE * 0.44}
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label={`Place ${gameState.turn} stone at ${label}`}
            onClick={() => handleIntersectionClick(r, c)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleIntersectionClick(r, c)
              }
            }}
          />,
        )
      }
    }
    return targets
  }

  return (
    <article className="game-preview-card playable-card go-game">
      <div className="play-header">
        <div>
          <span className="eyebrow">Playable now</span>
          <h2>Classic Go on a 9x9 board with area scoring.</h2>
          <p>
            Play locally or challenge the off-thread MCTS computer with positional superko and dead-stone scoring.
          </p>
        </div>
        <div className="mode-switch" role="tablist" aria-label="Game mode">
          {Object.entries(modeLabels).map(([value, label]) => (
            <button
              key={value}
              className={value === mode ? 'segment-button active' : 'segment-button'}
              onClick={() => handleModeChange(value as GameMode)}
              role="tab"
              aria-selected={value === mode}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="go-layout">
        <div className="go-main">
          {mode === 'computer' && (
            <div className="action-row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
              <div className="mode-switch difficulty-switch" role="tablist" aria-label="Difficulty">
                {Object.entries(difficultyLabels).map(([value, label]) => (
                  <button
                    key={value}
                    className={value === difficulty ? 'segment-button active' : 'segment-button'}
                    onClick={() => setDifficulty(value as Difficulty)}
                    role="tab"
                    aria-selected={value === difficulty}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mode-switch" role="tablist" aria-label="Play as">
                {(['black', 'white'] as StoneColor[]).map((c) => (
                  <button
                    key={c}
                    className={c === playerColor ? 'segment-button active' : 'segment-button'}
                    onClick={() => handlePlayerColorChange(c)}
                    role="tab"
                    aria-selected={c === playerColor}
                    type="button"
                  >
                    Play {c === 'black' ? 'Black' : 'White'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="score-grid">
            <article className="score-card">
              <span className="score-label">
                {mode === 'computer'
                  ? playerColor === 'black'
                    ? 'You (Black)'
                    : 'Computer (Black)'
                  : 'Black wins'}
              </span>
              <strong>{scores.black}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Captures (B / W)</span>
              <strong>{gameState.captures.black} / {gameState.captures.white}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">
                {mode === 'computer'
                  ? playerColor === 'white'
                    ? 'You (White)'
                    : 'Computer (White)'
                  : 'White wins'}
              </span>
              <strong>{scores.white}</strong>
            </article>
          </div>

          <div className="status-panel" aria-live="polite">
            <strong>{statusMessage}</strong>
            <span>
              {phase === 'scoring'
                ? 'Click any dead stone group to remove it from the score preview, then confirm.'
                : mode === 'computer'
                  ? `You play as ${playerColor === 'black' ? 'Black' : 'White'}. Black moves first.`
                  : 'Take turns on the same device. Black moves first.'}
            </span>
          </div>

          <div className="go-board-container">
            <svg
              className="go-board-svg"
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              aria-label="9 by 9 Go board"
              role="group"
            >
              <rect width={SVG_SIZE} height={SVG_SIZE} fill="#dcb35c" rx={6} />
              {renderCoordinates()}
              {renderGridLines()}
              {renderHoshi()}
              {renderTerritory()}
              {renderStones()}
              {renderClickTargets()}
            </svg>
          </div>

          <div className="action-row">
            {phase === 'finished' ? (
              <button className="primary-button" onClick={handleNewGame} type="button">
                New game
              </button>
            ) : phase === 'scoring' ? (
              <>
                <button className="primary-button" onClick={handleConfirmScore} type="button">
                  Confirm score
                </button>
                <button className="ghost-button" onClick={handleResumePlay} type="button">
                  Resume play
                </button>
              </>
            ) : (
              <>
                <button
                  className="primary-button"
                  onClick={handlePass}
                  disabled={isAiTurn}
                  type="button"
                >
                  Pass
                </button>
                <button
                  className="ghost-button"
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  type="button"
                >
                  Undo
                </button>
                <button
                  className="ghost-button"
                  onClick={handleResign}
                  disabled={isAiTurn}
                  type="button"
                >
                  Resign
                </button>
              </>
            )}
            <button className="ghost-button" onClick={handleResetScores} type="button">
              Reset scores
            </button>
          </div>
        </div>

        <aside className="go-side">
          <article className="game-detail">
            <strong>How to play</strong>
            <ul className="rule-list">
              <li>Click an empty intersection (or focus with Tab and press Enter) to place a stone.</li>
              <li>Surround opponent groups with zero liberties to capture them.</li>
              <li>Positional superko forbids repeating any previous board state.</li>
              <li>Two consecutive passes enter the dead-stone scoring phase.</li>
            </ul>
          </article>

          <article className="game-detail">
            <strong>Chinese area scoring</strong>
            <ul className="rule-list">
              <li>Score equals your live stones on the board plus empty intersections you surround.</li>
              <li>Captures are shown for reference; under Chinese area rules they are already reflected in stones remaining on the board.</li>
              <li>White receives 6.5 points of komi for moving second.</li>
            </ul>
          </article>
        </aside>
      </div>
    </article>
  )
}
