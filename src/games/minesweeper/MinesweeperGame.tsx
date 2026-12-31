import { useMemo, useState } from 'react'
import { useGameTimer } from '../../lib/useGameTimer'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  chordCells,
  createBoard,
  difficultyConfig,
  flagRemainingMines,
  getFlagsPlaced,
  hasWon,
  revealAllMines,
  revealCells,
  seedBoard,
  toggleFlag,
  type Cell,
  type DifficultyKey,
} from './gameLogic'

type Phase = 'idle' | 'playing' | 'won' | 'lost'
type InputTool = 'reveal' | 'flag'

type BestTimes = Record<DifficultyKey, number | null>
type CustomConfig = { rows: number; columns: number; mines: number }
type DraftCustomConfig = { rows: string; columns: string; mines: string }
type Stats = { wins: number; losses: number; currentStreak: number; bestStreak: number }

const difficultyLabels: Record<DifficultyKey, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  expert: 'Expert',
  custom: 'Custom',
}

const defaultBestTimes: BestTimes = {
  beginner: null,
  intermediate: null,
  expert: null,
  custom: null,
}

const defaultCustomConfig: CustomConfig = {
  rows: 12,
  columns: 18,
  mines: 30,
}

const defaultStats: Stats = {
  wins: 0,
  losses: 0,
  currentStreak: 0,
  bestStreak: 0,
}

export function MinesweeperGame() {
  const [difficulty, setDifficulty] = useLocalStorage<DifficultyKey>(
    'minesweeper-difficulty',
    'beginner',
  )
  const [tool, setTool] = useLocalStorage<InputTool>('minesweeper-tool', 'reveal')
  const [customConfig, setCustomConfig] = useLocalStorage<CustomConfig>(
    'minesweeper-custom-config',
    defaultCustomConfig,
  )
  const [draftCustom, setDraftCustom] = useState<DraftCustomConfig>(() => ({
    rows: String(customConfig.rows),
    columns: String(customConfig.columns),
    mines: String(customConfig.mines),
  }))
  const [bestTimes, setBestTimes] = useLocalStorage<BestTimes>(
    'minesweeper-best-times',
    defaultBestTimes,
  )
  const [stats, setStats] = useLocalStorage<Stats>('minesweeper-stats', defaultStats)
  const config = getConfigForDifficulty(difficulty, customConfig)
  const [board, setBoard] = useState<Cell[]>(() => createBoard(config.rows, config.columns))
  const [phase, setPhase] = useState<Phase>('idle')
  const { seconds: elapsedSeconds, reset: resetTimer } = useGameTimer(phase === 'playing')
  const { play } = useSound()

  const flagsPlaced = useMemo(() => getFlagsPlaced(board), [board])
  const minesLeft = config.mines - flagsPlaced
  const bestTime = bestTimes[difficulty]

  const statusMessage =
    phase === 'won'
      ? 'Board cleared. Every safe tile is open.'
      : phase === 'lost'
        ? 'Mine triggered. Reset and try a new route.'
        : phase === 'idle'
          ? 'First reveal is always safe and opens a clean pocket.'
          : minesLeft < 0
            ? `Over-flagged by ${Math.abs(minesLeft)}. Check your markers.`
            : 'Board is live. Click revealed numbers to chord when adjacent flags match.'

  function resetBoard(nextDifficulty = difficulty, nextCustom = customConfig) {
    const nextConfig = getConfigForDifficulty(nextDifficulty, nextCustom)
    setBoard(createBoard(nextConfig.rows, nextConfig.columns))
    setPhase('idle')
    resetTimer()
  }

  function updateBestTime(nextTime: number) {
    setBestTimes((currentTimes) => {
      const currentBest = currentTimes[difficulty]

      if (currentBest !== null && currentBest <= nextTime) {
        return currentTimes
      }

      return {
        ...currentTimes,
        [difficulty]: nextTime,
      }
    })
  }

  function recordWin(nextTime: number) {
    updateBestTime(nextTime)
    setStats((currentStats) => {
      const nextStreak = currentStats.currentStreak + 1

      return {
        wins: currentStats.wins + 1,
        losses: currentStats.losses,
        currentStreak: nextStreak,
        bestStreak: Math.max(currentStats.bestStreak, nextStreak),
      }
    })
  }

  function recordLoss() {
    setStats((currentStats) => ({
      ...currentStats,
      losses: currentStats.losses + 1,
      currentStreak: 0,
    }))
  }

  function applyReveal(index: number) {
    if (phase === 'won' || phase === 'lost') {
      return
    }

    let workingBoard = board

    if (phase === 'idle') {
      workingBoard = seedBoard(config.rows, config.columns, config.mines, index)
    }

    const chosenCell = workingBoard[index]

    if (chosenCell.isFlagged || chosenCell.isRevealed) {
      return
    }

    if (chosenCell.hasMine) {
      setBoard(revealAllMines(workingBoard))
      setPhase('lost')
      recordLoss()
      play('fail')
      return
    }

    const revealedBoard = revealCells(workingBoard, index, config.rows, config.columns)
    const didWin = hasWon(revealedBoard)

    setBoard(didWin ? flagRemainingMines(revealedBoard) : revealedBoard)
    setPhase(didWin ? 'won' : 'playing')

    if (didWin) {
      recordWin(elapsedSeconds)
      play('success')
    } else {
      play('click')
    }
  }

  function applyChord(index: number) {
    if (phase !== 'playing') {
      return
    }

    const result = chordCells(board, index, config.rows, config.columns)
    if (!result.changed) {
      return
    }

    if (result.hitMine) {
      setBoard(result.board)
      setPhase('lost')
      recordLoss()
      return
    }

    const didWin = hasWon(result.board)
    setBoard(didWin ? flagRemainingMines(result.board) : result.board)
    setPhase(didWin ? 'won' : 'playing')

    if (didWin) {
      recordWin(elapsedSeconds)
    }
  }

  function applyFlag(index: number) {
    if (phase === 'won' || phase === 'lost') {
      return
    }

    setBoard((currentBoard) => toggleFlag(currentBoard, index))
    play('pop')
  }

  function handleCellAction(index: number) {
    if (tool === 'flag') {
      applyFlag(index)
      return
    }

    if (board[index].isRevealed) {
      applyChord(index)
      return
    }

    applyReveal(index)
  }

  function handleDifficultyChange(nextDifficulty: DifficultyKey) {
    if (nextDifficulty === difficulty) {
      return
    }

    setDifficulty(nextDifficulty)
    if (nextDifficulty === 'custom') {
      setDraftCustom({
        rows: String(customConfig.rows),
        columns: String(customConfig.columns),
        mines: String(customConfig.mines),
      })
    }
    resetBoard(nextDifficulty)
  }

  function handleDraftChange(field: keyof DraftCustomConfig, value: string) {
    setDraftCustom((prev) => ({ ...prev, [field]: value }))
  }

  function handleApplyCustomBoard() {
    const parsed: CustomConfig = {
      rows: Number.parseInt(draftCustom.rows, 10) || customConfig.rows,
      columns: Number.parseInt(draftCustom.columns, 10) || customConfig.columns,
      mines: Number.parseInt(draftCustom.mines, 10) || customConfig.mines,
    }
    const normalizedConfig = normalizeCustomConfig(parsed)
    setCustomConfig(normalizedConfig)
    setDraftCustom({
      rows: String(normalizedConfig.rows),
      columns: String(normalizedConfig.columns),
      mines: String(normalizedConfig.mines),
    })
    setDifficulty('custom')
    resetBoard('custom', normalizedConfig)
  }

  return (
    <article className="game-preview-card playable-card minesweeper-game">
      <div className="play-header">
        <div>
          <span className="eyebrow">Playable now</span>
          <h2>Grid logic, flood reveal, and first-click safety are live.</h2>
          <p>
            Preset and custom boards, timer tracking, local best times, and reveal/flag/chord play.
          </p>
        </div>
        <div className="mode-switch difficulty-switch" role="tablist" aria-label="Difficulty">
          {Object.entries(difficultyLabels).map(([value, label]) => (
            <button
              key={value}
              className={value === difficulty ? 'segment-button active' : 'segment-button'}
              onClick={() => handleDifficultyChange(value as DifficultyKey)}
              role="tab"
              aria-selected={value === difficulty}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        {difficulty === 'custom' ? (
          <div className="custom-board-controls">
            <label className="custom-field">
              <span>Rows (8–24)</span>
              <input
                max={24}
                min={8}
                onChange={(event) => handleDraftChange('rows', event.target.value)}
                type="number"
                value={draftCustom.rows}
              />
            </label>
            <label className="custom-field">
              <span>Columns (8–30)</span>
              <input
                max={30}
                min={8}
                onChange={(event) => handleDraftChange('columns', event.target.value)}
                type="number"
                value={draftCustom.columns}
              />
            </label>
            <label className="custom-field">
              <span>Mines</span>
              <input
                max={Math.max(customConfig.rows * customConfig.columns - 10, 10)}
                min={1}
                onChange={(event) => handleDraftChange('mines', event.target.value)}
                type="number"
                value={draftCustom.mines}
              />
            </label>
            <button className="ghost-button" onClick={handleApplyCustomBoard} type="button">
              Apply custom board
            </button>
          </div>
        ) : null}
      </div>

      <div className="minesweeper-layout">
        <div className="minesweeper-main">
          <div className="score-grid mines-meta-grid">
            <article className="score-card">
              <span className="score-label">Mines left</span>
              <strong style={minesLeft < 0 ? { color: 'var(--danger)' } : undefined}>
                {minesLeft}
              </strong>
            </article>
            <article className="score-card">
              <span className="score-label">Time</span>
              <strong>{elapsedSeconds}s</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Best</span>
              <strong>{bestTime === null ? '--' : `${bestTime}s`}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Streak</span>
              <strong>{stats.currentStreak}</strong>
            </article>
          </div>

          <div className="status-panel" aria-live="polite">
            <strong>{statusMessage}</strong>
            <span>
              Use right-click to flag on desktop, or switch tools for touch-friendly play.
            </span>
          </div>

          <div className="action-row">
            <div className="mode-switch tool-switch" role="tablist" aria-label="Input tool">
              <button
                className={tool === 'reveal' ? 'segment-button active' : 'segment-button'}
                onClick={() => setTool('reveal')}
                role="tab"
                aria-selected={tool === 'reveal'}
                type="button"
              >
                Reveal
              </button>
              <button
                className={tool === 'flag' ? 'segment-button active' : 'segment-button'}
                onClick={() => setTool('flag')}
                role="tab"
                aria-selected={tool === 'flag'}
                type="button"
              >
                Flag
              </button>
            </div>
            <button className="primary-button" onClick={() => resetBoard()} type="button">
              New board
            </button>
          </div>

          <div className="minesweeper-board-wrap">
            <div
              className="minesweeper-board"
              role="grid"
              aria-label="Minesweeper board"
              style={{
                gridTemplateColumns: `repeat(${config.columns}, minmax(26px, 1fr))`,
              }}
            >
              {board.map((cell, index) => {
                const isWrongFlag = phase === 'lost' && cell.isFlagged && !cell.hasMine
                const cellLabel = isWrongFlag
                  ? 'Incorrect flag'
                  : cell.isFlagged
                    ? 'Flagged'
                    : cell.isRevealed
                      ? cell.hasMine
                        ? 'Mine'
                        : cell.adjacentMines > 0
                          ? `${cell.adjacentMines} adjacent mines`
                          : 'Empty'
                      : 'Hidden'

                return (
                  <button
                    key={index}
                    className={getCellClassName(cell, phase)}
                    onClick={() => handleCellAction(index)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      applyFlag(index)
                    }}
                    type="button"
                    role="gridcell"
                    aria-label={`Cell ${index + 1}, ${cellLabel}`}
                  >
                    {getCellContent(cell, phase)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="minesweeper-side">
          <article className="game-detail">
            <strong>Current ruleset</strong>
            <ul className="rule-list">
              <li>Beginner, intermediate, expert, and custom boards are available.</li>
              <li>The first reveal protects the clicked cell and its immediate neighbors.</li>
              <li>Click a revealed number to chord when its adjacent flags match the number.</li>
            </ul>
          </article>

          <article className="game-detail">
            <strong>Stats and tips</strong>
            <ul className="rule-list">
              <li>Wins: {stats.wins}, losses: {stats.losses}, best streak: {stats.bestStreak}.</li>
              <li>Over-flagging turns the counter negative so you spot misplaced flags immediately.</li>
              <li>Remaining mines are auto-flagged when you clear the final safe cell.</li>
            </ul>
          </article>
        </aside>
      </div>
    </article>
  )
}

function getCellClassName(cell: Cell, phase: Phase) {
  if (phase === 'lost' && cell.isFlagged && !cell.hasMine) {
    return 'mine-cell revealed mine'
  }

  if (cell.isFlagged) {
    return 'mine-cell hidden flagged'
  }

  if (!cell.isRevealed) {
    return 'mine-cell hidden'
  }

  if (cell.hasMine) {
    return 'mine-cell revealed mine'
  }

  return cell.adjacentMines > 0
    ? `mine-cell revealed value-${cell.adjacentMines}`
    : 'mine-cell revealed'
}

function getCellContent(cell: Cell, phase: Phase) {
  if (phase === 'lost' && cell.isFlagged && !cell.hasMine) {
    return '✕'
  }

  if (cell.isFlagged) {
    return '🚩'
  }

  if (!cell.isRevealed) {
    return ''
  }

  if (cell.hasMine) {
    return '💣'
  }

  return cell.adjacentMines > 0 ? cell.adjacentMines : ''
}

function getConfigForDifficulty(difficulty: DifficultyKey, customConfig: CustomConfig) {
  return difficulty === 'custom' ? normalizeCustomConfig(customConfig) : difficultyConfig[difficulty]
}

function normalizeCustomConfig(config: CustomConfig) {
  const rows = clamp(config.rows, 8, 24)
  const columns = clamp(config.columns, 8, 30)
  const maxMines = Math.max(rows * columns - 10, 10)
  const mines = clamp(config.mines, 1, maxMines)

  return {
    rows,
    columns,
    mines,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}
