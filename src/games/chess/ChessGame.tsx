import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  createInitialState,
  getLegalMoves,
  applyMove,
  getGameResult,
  isInCheck,
  formatMoveNotation,
  formatPgn,
  type Color,
  type GameState,
  type Move,
  type PieceType,
  type Position,
  type Piece,
} from './gameLogic'
import { getBestMove, type Difficulty } from './chessAi'
import type { ChessWorkerResponse } from './chessWorker'

type GameMode = 'local' | 'computer'

type Scoreboard = {
  white: number
  black: number
  draws: number
}

const defaultScores: Scoreboard = { white: 0, black: 0, draws: 0 }

const modeLabels: Record<GameMode, string> = {
  local: 'Two players',
  computer: 'Vs computer',
}

const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

const PIECE_UNICODE: Record<Color, Record<PieceType, string>> = {
  white: { king: '\u2654', queen: '\u2655', rook: '\u2656', bishop: '\u2657', knight: '\u2658', pawn: '\u2659' },
  black: { king: '\u265A', queen: '\u265B', rook: '\u265C', bishop: '\u265D', knight: '\u265E', pawn: '\u265F' },
}

const PIECE_SORT_ORDER: Record<PieceType, number> = {
  queen: 0,
  rook: 1,
  bishop: 2,
  knight: 3,
  pawn: 4,
  king: 5,
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

function getCapturedFromHistory(moveHistory: Move[]): Record<Color, Piece[]> {
  const captured: Record<Color, Piece[]> = { white: [], black: [] }
  for (const move of moveHistory) {
    if (move.captured) {
      captured[move.captured.color].push(move.captured)
    }
  }
  captured.white.sort((a, b) => PIECE_SORT_ORDER[a.type] - PIECE_SORT_ORDER[b.type])
  captured.black.sort((a, b) => PIECE_SORT_ORDER[a.type] - PIECE_SORT_ORDER[b.type])
  return captured
}

interface ChessSession {
  current: GameState
  previousStates: GameState[]
  notations: string[]
}

function createSession(): ChessSession {
  return {
    current: createInitialState(),
    previousStates: [],
    notations: [],
  }
}

export function ChessGame() {
  const [mode, setMode] = useLocalStorage<GameMode>('chess-mode', 'local')
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>('chess-difficulty', 'medium')
  const [playerColor, setPlayerColor] = useLocalStorage<Color>('chess-player-color', 'white')
  const [scores, setScores] = useLocalStorage<Scoreboard>('chess-scores', defaultScores)
  const [session, setSession] = useState<ChessSession>(() => createSession())
  const [selectedSquare, setSelectedSquare] = useState<Position | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Position; to: Position } | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [copiedPgn, setCopiedPgn] = useState(false)

  const { play } = useSound()
  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)

  const gameState = session.current
  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1]
      : null

  const result = useMemo(() => getGameResult(gameState), [gameState])
  const inCheck = useMemo(() => isInCheck(gameState.board, gameState.turn), [gameState])
  const isRoundOver = result !== null
  const aiColor: Color = playerColor === 'white' ? 'black' : 'white'
  const isAiThinking =
    mode === 'computer' && gameState.turn === aiColor && !isRoundOver && !pendingPromotion

  const effectiveFlipped = mode === 'computer' ? (playerColor === 'black' ? !flipped : flipped) : flipped

  const legalMoves = useMemo(() => {
    if (!selectedSquare || isRoundOver || isAiThinking) return []
    return getLegalMoves(gameState, selectedSquare)
  }, [gameState, selectedSquare, isRoundOver, isAiThinking])

  const capturedPieces = useMemo(
    () => getCapturedFromHistory(gameState.moveHistory),
    [gameState.moveHistory],
  )

  const recordResult = useCallback(
    (gameResult: NonNullable<typeof result>) => {
      setScores((s) => {
        if (gameResult.type === 'checkmate') {
          return { ...s, [gameResult.winner]: s[gameResult.winner] + 1 }
        }
        return { ...s, draws: s.draws + 1 }
      })
    },
    [setScores],
  )

  const makeMove = useCallback(
    (move: Move) => {
      const notation = formatMoveNotation(gameState, move)
      const newState = applyMove(gameState, move)
      const recorded = newState.moveHistory[newState.moveHistory.length - 1]

      setSession((prev) => ({
        current: newState,
        previousStates: [...prev.previousStates, prev.current],
        notations: [...prev.notations, notation],
      }))
      setSelectedSquare(null)
      setCopiedPgn(false)

      const gameResult = getGameResult(newState)
      if (gameResult) {
        recordResult(gameResult)
        if (gameResult.type === 'checkmate') {
          if (mode === 'computer' && gameResult.winner !== playerColor) {
            play('fail')
          } else {
            play('success')
          }
        } else {
          play('click')
        }
      } else if (isInCheck(newState.board, newState.turn)) {
        play('hit')
      } else if (recorded?.captured || move.promotion || move.castle) {
        play('pop')
      } else {
        play('move')
      }
    },
    [gameState, mode, playerColor, play, recordResult],
  )

  const makeMoveRef = useRef(makeMove)
  useEffect(() => {
    makeMoveRef.current = makeMove
  }, [makeMove])

  // Persistent Web Worker lifecycle
  useEffect(() => {
    if (typeof Worker === 'undefined') return
    const worker = new Worker(new URL('./chessWorker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (event: MessageEvent<ChessWorkerResponse>) => {
      const { id, move } = event.data
      if (id !== requestIdRef.current) return
      if (move) {
        makeMoveRef.current(move)
      }
    }
    workerRef.current = worker

    return () => {
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  // AI move trigger (runs off main thread via Worker)
  useEffect(() => {
    if (!isAiThinking) return

    const reqId = ++requestIdRef.current
    const timer = window.setTimeout(() => {
      if (reqId !== requestIdRef.current) return
      if (workerRef.current) {
        workerRef.current.postMessage({ id: reqId, state: gameState, difficulty })
      } else {
        const move = getBestMove(gameState, difficulty)
        if (move && reqId === requestIdRef.current) {
          makeMoveRef.current(move)
        }
      }
    }, 180)

    return () => {
      window.clearTimeout(timer)
    }
  }, [gameState, difficulty, isAiThinking])

  function handleSquareClick(row: number, col: number) {
    if (isRoundOver || isAiThinking || pendingPromotion) return

    const clickedPiece = gameState.board[row][col]

    if (selectedSquare) {
      const move = legalMoves.find(
        (m) => m.to[0] === row && m.to[1] === col,
      )

      if (move) {
        const promoMoves = legalMoves.filter(
          (m) => m.to[0] === row && m.to[1] === col && m.promotion,
        )
        if (promoMoves.length > 0) {
          setPendingPromotion({ from: selectedSquare, to: [row, col] })
          return
        }
        makeMove(move)
        return
      }

      if (clickedPiece && clickedPiece.color === gameState.turn) {
        setSelectedSquare([row, col])
        return
      }

      setSelectedSquare(null)
      return
    }

    if (clickedPiece && clickedPiece.color === gameState.turn) {
      setSelectedSquare([row, col])
    }
  }

  function handlePromotion(pieceType: PieceType) {
    if (!pendingPromotion) return
    const move: Move = {
      from: pendingPromotion.from,
      to: pendingPromotion.to,
      promotion: pieceType,
    }
    setPendingPromotion(null)
    makeMove(move)
  }

  function handleUndo() {
    if (session.previousStates.length === 0) return
    requestIdRef.current++
    setPendingPromotion(null)
    setSelectedSquare(null)
    play('click')

    setSession((prev) => {
      // In vs-computer mode when it's the player's turn, step back 2 plies (AI + player)
      const steps =
        mode === 'computer' && prev.current.turn === playerColor && prev.previousStates.length >= 2
          ? 2
          : 1
      const targetIndex = Math.max(0, prev.previousStates.length - steps)
      return {
        current: prev.previousStates[targetIndex],
        previousStates: prev.previousStates.slice(0, targetIndex),
        notations: prev.notations.slice(0, targetIndex),
      }
    })
  }

  function handleModeChange(nextMode: GameMode) {
    if (nextMode === mode) return
    requestIdRef.current++
    setMode(nextMode)
    setScores(defaultScores)
    setSession(createSession())
    setSelectedSquare(null)
    setPendingPromotion(null)
    setFlipped(false)
  }

  function handlePlayerColorChange(nextColor: Color) {
    if (nextColor === playerColor) return
    requestIdRef.current++
    setPlayerColor(nextColor)
    setSession(createSession())
    setSelectedSquare(null)
    setPendingPromotion(null)
    setFlipped(false)
  }

  function handleNewGame() {
    requestIdRef.current++
    setSession(createSession())
    setSelectedSquare(null)
    setPendingPromotion(null)
    setCopiedPgn(false)
  }

  function handleResetScores() {
    setScores(defaultScores)
    handleNewGame()
  }

  async function handleCopyPgn() {
    const pgn = formatPgn(session.notations, result)
    if (!pgn) return
    try {
      await navigator.clipboard.writeText(pgn)
      setCopiedPgn(true)
      play('click')
    } catch {
      setCopiedPgn(false)
    }
  }

  const statusMessage = result
    ? result.type === 'checkmate'
      ? `Checkmate! ${result.winner === 'white' ? 'White' : 'Black'} wins.`
      : result.type === 'stalemate'
        ? 'Stalemate. The game is a draw.'
        : result.type === 'fifty_move'
          ? 'Draw by 50-move rule.'
          : result.type === 'threefold_repetition'
            ? 'Draw by threefold repetition.'
            : 'Draw by insufficient material.'
    : isAiThinking
      ? 'Computer is thinking...'
      : inCheck
        ? `${gameState.turn === 'white' ? 'White' : 'Black'} is in check. ${gameState.turn === 'white' ? 'White' : 'Black'} to move.`
        : `${gameState.turn === 'white' ? 'White' : 'Black'} to move.`

  const isLegalTarget = (row: number, col: number) =>
    legalMoves.some((m) => m.to[0] === row && m.to[1] === col)

  const isLastMoveSquare = (row: number, col: number) =>
    lastMove !== null &&
    ((lastMove.from[0] === row && lastMove.from[1] === col) ||
      (lastMove.to[0] === row && lastMove.to[1] === col))

  const kingPos = useMemo(() => {
    if (!inCheck) return null
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = gameState.board[r][c]
        if (p && p.type === 'king' && p.color === gameState.turn) {
          return [r, c] as const
        }
      }
    }
    return null
  }, [gameState, inCheck])

  function renderCapturedRow(color: Color) {
    const pieces = capturedPieces[color]
    if (pieces.length === 0) return null
    return (
      <div className="captured-row">
        {pieces.map((p, i) => (
          <span key={`${p.type}-${i}`} className="captured-piece">
            {PIECE_UNICODE[p.color][p.type]}
          </span>
        ))}
      </div>
    )
  }

  const rowOrder = effectiveFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const colOrder = effectiveFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const topCapturedColor: Color = effectiveFlipped ? 'black' : 'white'
  const bottomCapturedColor: Color = effectiveFlipped ? 'white' : 'black'

  const movePairs = useMemo(() => {
    const pairs: { num: number; white: string; black?: string }[] = []
    for (let i = 0; i < session.notations.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: session.notations[i],
        black: session.notations[i + 1],
      })
    }
    return pairs
  }, [session.notations])

  return (
    <article className="game-preview-card playable-card chess-game">
      <div className="play-header">
        <div>
          <span className="eyebrow">Playable now</span>
          <h2>Full chess with castling, en passant, and promotion.</h2>
          <p>
            Play locally against a friend or challenge the computer (off-thread AI) at three difficulty levels.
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

      <div className="chess-layout">
        <div className="chess-main">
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
                {(['white', 'black'] as Color[]).map((c) => (
                  <button
                    key={c}
                    className={c === playerColor ? 'segment-button active' : 'segment-button'}
                    onClick={() => handlePlayerColorChange(c)}
                    role="tab"
                    aria-selected={c === playerColor}
                    type="button"
                  >
                    Play {c === 'white' ? 'White' : 'Black'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="score-grid">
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
            <article className="score-card">
              <span className="score-label">Draws</span>
              <strong>{scores.draws}</strong>
            </article>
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
          </div>

          <div className="status-panel" aria-live="polite">
            <strong>{statusMessage}</strong>
            <span>
              {mode === 'computer'
                ? `You play as ${playerColor === 'white' ? 'White' : 'Black'}. Computer plays ${aiColor === 'white' ? 'White' : 'Black'}.`
                : 'Take turns on the same device. White moves first.'}
            </span>
          </div>

          <div className="chess-captured">
            {renderCapturedRow(topCapturedColor)}
          </div>

          <div className="chess-board-wrapper">
            <div className="chess-rank-labels" aria-hidden="true">
              {rowOrder.map((rowIdx) => (
                <span key={rowIdx}>{RANKS[rowIdx]}</span>
              ))}
            </div>
            <div>
              <div className="chess-board" role="grid" aria-label="Chess board">
                {rowOrder.map((rowIdx) =>
                  colOrder.map((colIdx) => {
                    const cell = gameState.board[rowIdx][colIdx]
                    const isLight = (rowIdx + colIdx) % 2 === 0
                    const isSelected =
                      selectedSquare !== null &&
                      selectedSquare[0] === rowIdx &&
                      selectedSquare[1] === colIdx
                    const isLegal = isLegalTarget(rowIdx, colIdx)
                    const isLastMove = isLastMoveSquare(rowIdx, colIdx)
                    const isKingInCheck =
                      kingPos !== null &&
                      kingPos[0] === rowIdx &&
                      kingPos[1] === colIdx

                    let className = `chess-square ${isLight ? 'light' : 'dark'}`
                    if (isSelected) className += ' selected'
                    if (isLastMove) className += ' last-move'
                    if (isKingInCheck) className += ' in-check'

                    return (
                      <button
                        key={`${rowIdx}-${colIdx}`}
                        className={className}
                        onClick={() => handleSquareClick(rowIdx, colIdx)}
                        type="button"
                        role="gridcell"
                        aria-label={`${FILES[colIdx]}${RANKS[rowIdx]}${cell ? ` ${cell.color} ${cell.type}` : ' empty'}`}
                      >
                        {cell && (
                          <span className="chess-piece">
                            {PIECE_UNICODE[cell.color][cell.type]}
                          </span>
                        )}
                        {isLegal && !cell && <span className="legal-dot" />}
                        {isLegal && cell && <span className="legal-capture" />}
                      </button>
                    )
                  }),
                )}
              </div>
              <div className="chess-file-labels" aria-hidden="true">
                {colOrder.map((colIdx) => (
                  <span key={colIdx}>{FILES[colIdx]}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="chess-captured">
            {renderCapturedRow(bottomCapturedColor)}
          </div>

          <div className="action-row">
            <button
              className="primary-button"
              onClick={handleNewGame}
              type="button"
            >
              {isRoundOver ? 'New game' : 'Restart game'}
            </button>
            <button
              className="ghost-button"
              onClick={handleUndo}
              disabled={session.previousStates.length === 0}
              type="button"
            >
              Undo
            </button>
            <button
              className="ghost-button"
              onClick={() => setFlipped((f) => !f)}
              type="button"
            >
              Flip board
            </button>
            <button className="ghost-button" onClick={handleResetScores} type="button">
              Reset scores
            </button>
          </div>
        </div>

        <aside className="chess-side">
          <article className="game-detail">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <strong>Move history</strong>
              <button
                className="ghost-button"
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.78rem' }}
                onClick={handleCopyPgn}
                disabled={session.notations.length === 0}
                type="button"
              >
                {copiedPgn ? 'Copied PGN' : 'Copy PGN'}
              </button>
            </div>
            {movePairs.length === 0 ? (
              <p className="muted" style={{ fontSize: '0.85rem', margin: '0.5rem 0 0' }}>
                No moves yet.
              </p>
            ) : (
              <ol
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: '0.5rem 0 0',
                  maxHeight: '11rem',
                  overflowY: 'auto',
                  display: 'grid',
                  gap: '0.25rem',
                  fontSize: '0.85rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              >
                {movePairs.map((pair) => (
                  <li
                    key={pair.num}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '2.2rem 1fr 1fr',
                      gap: '0.5rem',
                    }}
                  >
                    <span className="muted">{pair.num}.</span>
                    <span>{pair.white}</span>
                    <span>{pair.black ?? ''}</span>
                  </li>
                ))}
              </ol>
            )}
          </article>

          <article className="game-detail">
            <strong>Special rules</strong>
            <ul className="rule-list">
              <li><strong>Castling:</strong> Move the king two squares toward a rook if neither has moved and the path is safe.</li>
              <li><strong>En passant &amp; Promotion:</strong> Capturing an adjacent double-stepped pawn and promoting on the far rank are supported.</li>
              <li><strong>Draws:</strong> Stalemate, insufficient material (including same-color bishops), 50-move rule, and threefold repetition.</li>
            </ul>
          </article>
        </aside>
      </div>

      {pendingPromotion && (
        <div className="chess-promo-overlay" onClick={() => setPendingPromotion(null)}>
          <div className="chess-promo-modal" onClick={(e) => e.stopPropagation()}>
            <strong>Promote pawn to:</strong>
            <div className="chess-promo-options">
              {(['queen', 'rook', 'bishop', 'knight'] as PieceType[]).map((type) => (
                <button
                  key={type}
                  className="chess-promo-button"
                  onClick={() => handlePromotion(type)}
                  type="button"
                  aria-label={`Promote to ${type}`}
                >
                  {PIECE_UNICODE[gameState.turn][type]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
