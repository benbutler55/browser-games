import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  calculateWinner,
  createEmptyBoard,
  getAiMove,
  getNextPlayer,
  isBoardFull,
  type AiDifficulty,
  type Board,
  type Player,
} from './gameLogic'

type GameMode = 'local' | 'computer'

type Scoreboard = {
  X: number
  O: number
  draws: number
}

const defaultScores: Scoreboard = {
  X: 0,
  O: 0,
  draws: 0,
}

const modeLabels: Record<GameMode, string> = {
  local: 'Two players',
  computer: 'Vs computer',
}

const difficultyLabels: Record<AiDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  unbeatable: 'Unbeatable',
}

export function NoughtsAndCrossesGame() {
  const [mode, setMode] = useLocalStorage<GameMode>('nac-mode', 'local')
  const [difficulty, setDifficulty] = useLocalStorage<AiDifficulty>('nac-difficulty', 'unbeatable')
  const [humanMark, setHumanMark] = useLocalStorage<Player>('nac-human-mark', 'X')
  const [localScores, setLocalScores] = useLocalStorage<Scoreboard>('nac-scores-local', defaultScores)
  const [cpuScores, setCpuScores] = useLocalStorage<Scoreboard>('nac-scores-computer', defaultScores)
  const [localStarter, setLocalStarter] = useLocalStorage<Player>('nac-starter', 'X')

  const [board, setBoard] = useState<Board>(() => createEmptyBoard())
  const [currentPlayer, setCurrentPlayer] = useState<Player>(() =>
    mode === 'computer' ? 'X' : localStarter,
  )

  const { play } = useSound()
  const aiMark: Player = humanMark === 'X' ? 'O' : 'X'
  const scores = mode === 'computer' ? cpuScores : localScores
  const setScores = mode === 'computer' ? setCpuScores : setLocalScores

  const winnerResult = useMemo(() => calculateWinner(board), [board])
  const isDraw = !winnerResult && isBoardFull(board)
  const isRoundOver = Boolean(winnerResult) || isDraw
  const isAiThinking = mode === 'computer' && currentPlayer === aiMark && !isRoundOver

  const recordWin = useCallback(
    (winner: Player) => {
      setScores((currentScores) => ({
        ...currentScores,
        [winner]: currentScores[winner] + 1,
      }))
    },
    [setScores],
  )

  const recordDraw = useCallback(() => {
    setScores((currentScores) => ({
      ...currentScores,
      draws: currentScores.draws + 1,
    }))
  }, [setScores])

  const commitTurn = useCallback(
    (nextBoard: Board, actingPlayer: Player) => {
      const nextWinner = calculateWinner(nextBoard)
      const nextIsDraw = !nextWinner && isBoardFull(nextBoard)

      setBoard(nextBoard)

      if (nextWinner) {
        recordWin(nextWinner.winner)
        if (mode === 'computer' && nextWinner.winner === aiMark) {
          play('fail')
        } else {
          play('success')
        }
        return
      }

      if (nextIsDraw) {
        recordDraw()
        play('click')
        return
      }

      play('move')
      setCurrentPlayer(getNextPlayer(actingPlayer))
    },
    [aiMark, mode, play, recordDraw, recordWin],
  )

  // AI turn effect
  useEffect(() => {
    if (!isAiThinking) return

    const timer = window.setTimeout(() => {
      const move = getAiMove(board, difficulty, aiMark, humanMark)
      if (move === -1) return

      const nextBoard = [...board]
      nextBoard[move] = aiMark
      commitTurn(nextBoard, aiMark)
    }, 340)

    return () => window.clearTimeout(timer)
  }, [aiMark, board, commitTurn, difficulty, humanMark, isAiThinking])

  const handleCellClick = useCallback(
    (index: number) => {
      if (board[index] || isRoundOver || isAiThinking) return

      const nextBoard = [...board]
      nextBoard[index] = currentPlayer
      commitTurn(nextBoard, currentPlayer)
    },
    [board, commitTurn, currentPlayer, isAiThinking, isRoundOver],
  )

  // Keyboard 1-9 quick placement
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      if (e.key >= '1' && e.key <= '9') {
        handleCellClick(parseInt(e.key, 10) - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleCellClick])

  const statusMessage = winnerResult
    ? mode === 'computer'
      ? winnerResult.winner === humanMark
        ? `You (${humanMark}) win this round!`
        : `Computer (${aiMark}) wins this round.`
      : `${winnerResult.winner} wins this round.`
    : isDraw
      ? 'This round ends in a draw.'
      : isAiThinking
        ? 'Computer is choosing a move...'
        : `${currentPlayer} to move.`

  function resetRound(nextStarter: Player) {
    setBoard(createEmptyBoard())
    setCurrentPlayer(nextStarter)
  }

  function handleModeChange(nextMode: GameMode) {
    if (nextMode === mode) return
    setMode(nextMode)
    resetRound(nextMode === 'computer' ? 'X' : localStarter)
  }

  function handleHumanMarkChange(mark: Player) {
    if (mark === humanMark) return
    setHumanMark(mark)
    resetRound('X')
  }

  function handleRestartRound() {
    resetRound(mode === 'computer' ? 'X' : localStarter)
  }

  function handleNextRound() {
    if (mode === 'local') {
      const nextStarter = localStarter === 'X' ? 'O' : 'X'
      setLocalStarter(nextStarter)
      resetRound(nextStarter)
    } else {
      resetRound('X')
    }
  }

  function handleResetMatch() {
    setScores(defaultScores)
    if (mode === 'local') {
      setLocalStarter('X')
    }
    resetRound('X')
  }

  return (
    <article className="game-preview-card playable-card noughts-game">
      <div className="play-header">
        <div>
          <span className="eyebrow">Playable now</span>
          <h2>Fast local matches or three computer difficulty tiers.</h2>
          <p>
            Press keys 1–9 or click a square. Mode scores are tracked separately for local and computer games.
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

      <div className="noughts-layout">
        <div className="noughts-main">
          {mode === 'computer' && (
            <div className="action-row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
              <div className="mode-switch difficulty-switch" role="tablist" aria-label="AI Difficulty">
                {(Object.keys(difficultyLabels) as AiDifficulty[]).map((tier) => (
                  <button
                    key={tier}
                    className={tier === difficulty ? 'segment-button active' : 'segment-button'}
                    onClick={() => {
                      setDifficulty(tier)
                      resetRound('X')
                    }}
                    role="tab"
                    aria-selected={tier === difficulty}
                    type="button"
                  >
                    {difficultyLabels[tier]}
                  </button>
                ))}
              </div>
              <div className="mode-switch" role="tablist" aria-label="Play as">
                {(['X', 'O'] as Player[]).map((mark) => (
                  <button
                    key={mark}
                    className={mark === humanMark ? 'segment-button active' : 'segment-button'}
                    onClick={() => handleHumanMarkChange(mark)}
                    role="tab"
                    aria-selected={mark === humanMark}
                    type="button"
                  >
                    Play {mark}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="score-grid">
            <article className="score-card">
              <span className="score-label">
                {mode === 'computer' ? (humanMark === 'X' ? 'You (X)' : 'Computer (X)') : 'X wins'}
              </span>
              <strong>{scores.X}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Draws</span>
              <strong>{scores.draws}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">
                {mode === 'computer' ? (humanMark === 'O' ? 'You (O)' : 'Computer (O)') : 'O wins'}
              </span>
              <strong>{scores.O}</strong>
            </article>
          </div>

          <div className="status-panel" aria-live="polite">
            <strong>{statusMessage}</strong>
            <span>
              {mode === 'computer'
                ? `You play as ${humanMark} (${difficultyLabels[difficulty]} AI). X always opens.`
                : 'Take turns on the same device. Starter alternates each round.'}
            </span>
          </div>

          <div className="play-board" role="grid" aria-label="Noughts and Crosses board">
            {board.map((cell, index) => {
              const isWinningCell = winnerResult?.line.includes(index)

              return (
                <button
                  key={index}
                  className={isWinningCell ? 'board-cell winning' : 'board-cell'}
                  onClick={() => handleCellClick(index)}
                  disabled={Boolean(cell) || isRoundOver || isAiThinking}
                  type="button"
                  role="gridcell"
                  aria-label={cell ? `Cell ${index + 1}, ${cell}` : `Cell ${index + 1}, empty`}
                >
                  {cell ?? ''}
                </button>
              )
            })}
          </div>

          <div className="action-row">
            <button
              className="primary-button"
              onClick={isRoundOver ? handleNextRound : handleRestartRound}
              type="button"
            >
              {isRoundOver ? 'Start next round' : 'Restart round'}
            </button>
            <button className="ghost-button" onClick={handleResetMatch} type="button">
              Reset scores
            </button>
          </div>
        </div>

        <aside className="noughts-side">
          <article className="game-detail">
            <strong>How it works</strong>
            <ul className="rule-list">
              <li>Place three matching marks in a row, column, or diagonal to win.</li>
              <li>Use number keys 1–9 for quick keyboard play.</li>
              <li>In Vs computer mode, choose Easy, Medium, or Unbeatable and play as X or O.</li>
            </ul>
          </article>

          <article className="game-detail">
            <strong>Round tips</strong>
            <ul className="rule-list">
              <li>Taking the center early gives the most ways to create two threats at once.</li>
              <li>Against Unbeatable, optimal play always forces a draw.</li>
            </ul>
          </article>
        </aside>
      </div>
    </article>
  )
}
