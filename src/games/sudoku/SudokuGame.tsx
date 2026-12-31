import { useCallback, useMemo, useRef, useState } from 'react'
import { useGameTimer } from '../../lib/useGameTimer'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  generatePuzzle,
  getConflicts,
  isSolved,
  type Difficulty,
  type SudokuBoard,
} from './gameLogic'

type Phase = 'playing' | 'won'

const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function createEmptyPencils(): Set<number>[][] {
  return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set<number>()))
}

function clonePencils(pencils: Set<number>[][]): Set<number>[][] {
  return pencils.map((row) => row.map((s) => new Set(s)))
}

interface SudokuSnapshot {
  board: SudokuBoard
  pencilMarks: Set<number>[][]
}

interface SudokuSession {
  board: SudokuBoard
  solution: SudokuBoard
  given: boolean[][]
  pencilMarks: Set<number>[][]
  undoStack: SudokuSnapshot[]
  hintsUsed: number
}

function createSession(diff: Difficulty): SudokuSession {
  const { puzzle, solution } = generatePuzzle(diff)
  return {
    board: puzzle,
    solution,
    given: puzzle.map((row) => row.map((v) => v !== 0)),
    pencilMarks: createEmptyPencils(),
    undoStack: [],
    hintsUsed: 0,
  }
}

export function SudokuGame() {
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>('sudoku-difficulty', 'easy')
  const [wins, setWins] = useLocalStorage('sudoku-wins', 0)
  const [bestTimes, setBestTimes] = useLocalStorage<Partial<Record<Difficulty, number>>>(
    'sudoku-best-times',
    {},
  )

  const [session, setSession] = useState<SudokuSession>(() => createSession(difficulty))
  const [pencilMode, setPencilMode] = useState(false)
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [phase, setPhase] = useState<Phase>('playing')
  const [showMistakes, setShowMistakes] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const { seconds, reset: resetTimer } = useGameTimer(phase === 'playing')
  const { play } = useSound()
  const cellRefs = useRef<(HTMLButtonElement | null)[][]>(
    Array.from({ length: 9 }, () => Array<HTMLButtonElement | null>(9).fill(null)),
  )

  const { board, solution, given, pencilMarks, undoStack, hintsUsed } = session
  const conflicts = useMemo(() => getConflicts(board), [board])

  const selectedValue = selected ? board[selected[0]][selected[1]] : 0

  const startNewGame = useCallback(
    (diff?: Difficulty) => {
      const d = diff ?? difficulty
      setSession(createSession(d))
      setPencilMode(false)
      setSelected(null)
      setPhase('playing')
      setShowMistakes(false)
      setConfirmReset(false)
      resetTimer()
    },
    [difficulty, resetTimer],
  )

  function handleDifficultyChange(d: Difficulty) {
    setDifficulty(d)
    startNewGame(d)
  }

  function finishIfSolved(nextBoard: SudokuBoard) {
    if (isSolved(nextBoard)) {
      setPhase('won')
      setWins((w) => w + 1)
      setBestTimes((prev) => {
        const currentBest = prev[difficulty]
        if (currentBest === undefined || seconds < currentBest) {
          return { ...prev, [difficulty]: seconds }
        }
        return prev
      })
      play('success')
    }
  }

  function placeNumber(num: number) {
    if (!selected || phase === 'won') return
    const [r, c] = selected
    if (given[r]?.[c]) return

    setConfirmReset(false)

    if (pencilMode) {
      setSession((prev) => {
        const nextPencils = clonePencils(prev.pencilMarks)
        if (nextPencils[r][c].has(num)) {
          nextPencils[r][c].delete(num)
        } else {
          nextPencils[r][c].add(num)
        }
        return {
          ...prev,
          pencilMarks: nextPencils,
          undoStack: [...prev.undoStack.slice(-59), { board: prev.board.map((row) => [...row]), pencilMarks: clonePencils(prev.pencilMarks) }],
        }
      })
      play('click')
      return
    }

    const newBoard = board.map((row) => [...row])
    newBoard[r][c] = num
    const nextPencils = clonePencils(pencilMarks)
    nextPencils[r][c].clear()

    // Also auto-clean that pencil mark in peers
    const boxRow = Math.floor(r / 3) * 3
    const boxCol = Math.floor(c / 3) * 3
    for (let i = 0; i < 9; i++) {
      nextPencils[r][i].delete(num)
      nextPencils[i][c].delete(num)
    }
    for (let br = boxRow; br < boxRow + 3; br++) {
      for (let bc = boxCol; bc < boxCol + 3; bc++) {
        nextPencils[br][bc].delete(num)
      }
    }

    setSession((prev) => ({
      ...prev,
      board: newBoard,
      pencilMarks: nextPencils,
      undoStack: [...prev.undoStack.slice(-59), { board: prev.board.map((row) => [...row]), pencilMarks: clonePencils(prev.pencilMarks) }],
    }))

    const nextConflicts = getConflicts(newBoard)
    if (nextConflicts.has(`${r},${c}`)) {
      play('fail')
    } else {
      play('move')
    }

    finishIfSolved(newBoard)
  }

  function clearCell() {
    if (!selected || phase === 'won') return
    const [r, c] = selected
    if (given[r]?.[c]) return
    if (board[r][c] === 0 && pencilMarks[r][c].size === 0) return

    const newBoard = board.map((row) => [...row])
    newBoard[r][c] = 0
    const nextPencils = clonePencils(pencilMarks)
    nextPencils[r][c].clear()

    setSession((prev) => ({
      ...prev,
      board: newBoard,
      pencilMarks: nextPencils,
      undoStack: [...prev.undoStack.slice(-59), { board: prev.board.map((row) => [...row]), pencilMarks: clonePencils(prev.pencilMarks) }],
    }))
    play('click')
  }

  function handleUndo() {
    if (undoStack.length === 0 || phase === 'won') return
    const last = undoStack[undoStack.length - 1]
    setSession((prev) => ({
      ...prev,
      board: last.board,
      pencilMarks: last.pencilMarks,
      undoStack: prev.undoStack.slice(0, -1),
    }))
    play('click')
  }

  function handleHint() {
    if (phase === 'won') return
    let target: [number, number] | null = null

    if (selected) {
      const [sr, sc] = selected
      if (!given[sr][sc] && board[sr][sc] !== solution[sr][sc]) {
        target = [sr, sc]
      }
    }

    if (!target) {
      for (let r = 0; r < 9 && !target; r++) {
        for (let c = 0; c < 9 && !target; c++) {
          if (!given[r][c] && board[r][c] !== solution[r][c]) {
            target = [r, c]
          }
        }
      }
    }

    if (!target) return
    const [tr, tc] = target
    const newBoard = board.map((row) => [...row])
    newBoard[tr][tc] = solution[tr][tc]
    const nextPencils = clonePencils(pencilMarks)
    nextPencils[tr][tc].clear()

    setSelected([tr, tc])
    setSession((prev) => ({
      ...prev,
      board: newBoard,
      pencilMarks: nextPencils,
      hintsUsed: prev.hintsUsed + 1,
      undoStack: [...prev.undoStack.slice(-59), { board: prev.board.map((row) => [...row]), pencilMarks: clonePencils(prev.pencilMarks) }],
    }))
    play('pop')
    finishIfSolved(newBoard)
  }

  function selectAndFocus(r: number, c: number) {
    setSelected([r, c])
    cellRefs.current[r]?.[c]?.focus()
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!selected) return
    const [r, c] = selected

    if (e.key >= '1' && e.key <= '9') {
      e.preventDefault()
      placeNumber(parseInt(e.key, 10))
      return
    }

    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault()
      clearCell()
      return
    }

    if (e.key.toLowerCase() === 'p') {
      e.preventDefault()
      setPencilMode((m) => !m)
      return
    }

    if (e.key.toLowerCase() === 'u' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z')) {
      e.preventDefault()
      handleUndo()
      return
    }

    if (e.key === 'ArrowUp' && r > 0) {
      e.preventDefault()
      selectAndFocus(r - 1, c)
    } else if (e.key === 'ArrowDown' && r < 8) {
      e.preventDefault()
      selectAndFocus(r + 1, c)
    } else if (e.key === 'ArrowLeft' && c > 0) {
      e.preventDefault()
      selectAndFocus(r, c - 1)
    } else if (e.key === 'ArrowRight' && c < 8) {
      e.preventDefault()
      selectAndFocus(r, c + 1)
    }
  }

  function cellClasses(r: number, c: number): string {
    const classes = ['sudoku-cell']
    const val = board[r][c]
    const isSel = selected !== null && selected[0] === r && selected[1] === c
    const isPeer =
      selected !== null &&
      !isSel &&
      (selected[0] === r ||
        selected[1] === c ||
        (Math.floor(selected[0] / 3) === Math.floor(r / 3) &&
          Math.floor(selected[1] / 3) === Math.floor(c / 3)))
    const isSameValue = selectedValue !== 0 && !isSel && val === selectedValue
    const isMistake = showMistakes && val !== 0 && !given[r][c] && val !== solution[r][c]

    if (given[r]?.[c]) classes.push('sudoku-given')
    if (isSel) classes.push('sudoku-selected')
    else if (isSameValue) classes.push('sudoku-same-value')
    else if (isPeer) classes.push('sudoku-peer')
    if ((val !== 0 && conflicts.has(`${r},${c}`)) || isMistake) classes.push('sudoku-conflict')
    if (c === 2 || c === 5) classes.push('sudoku-border-right')
    if (r === 2 || r === 5) classes.push('sudoku-border-bottom')
    return classes.join(' ')
  }

  function handleNewGameClick() {
    if (undoStack.length > 0 && phase === 'playing' && !confirmReset) {
      setConfirmReset(true)
      return
    }
    startNewGame()
  }

  const bestForDiff = bestTimes[difficulty]

  return (
    <div className="sudoku-layout" onKeyDown={handleKeyDown}>
      <div className="sudoku-main">
        <div className="segment-group" role="radiogroup" aria-label="Difficulty">
          {(Object.keys(difficultyLabels) as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              className={`segment-btn${d === difficulty ? ' active' : ''}`}
              onClick={() => handleDifficultyChange(d)}
              role="radio"
              aria-checked={d === difficulty}
            >
              {difficultyLabels[d]}
            </button>
          ))}
        </div>

        <div className="sudoku-board" role="grid" aria-label="Sudoku board">
          {board.map((row, r) =>
            row.map((val, c) => {
              const marks = pencilMarks[r]?.[c]
              return (
                <button
                  key={`${r}-${c}`}
                  ref={(el) => {
                    cellRefs.current[r][c] = el
                  }}
                  type="button"
                  role="gridcell"
                  className={cellClasses(r, c)}
                  onClick={() => setSelected([r, c])}
                  aria-label={`Row ${r + 1}, Column ${c + 1}${given[r]?.[c] ? ', given' : ''}${val ? `, value ${val}` : ', empty'}`}
                >
                  {val !== 0 ? (
                    val
                  ) : marks && marks.size > 0 ? (
                    <span className="sudoku-pencil-grid" aria-hidden="true">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                        <span key={n}>{marks.has(n) ? n : ''}</span>
                      ))}
                    </span>
                  ) : (
                    ''
                  )}
                </button>
              )
            }),
          )}
        </div>

        {phase === 'won' && (
          <p className="status-message" role="status">
            Puzzle solved in {formatTime(seconds)}
            {hintsUsed > 0 ? ` (${hintsUsed} hint${hintsUsed === 1 ? '' : 's'})` : ''}!
          </p>
        )}
      </div>

      <div className="sudoku-side">
        <div className="stat-panel">
          <span className="stat-label">Time</span>
          <span className="stat-value">{formatTime(seconds)}</span>
        </div>
        <div className="stat-panel">
          <span className="stat-label">Best ({difficultyLabels[difficulty]})</span>
          <span className="stat-value">{bestForDiff !== undefined ? formatTime(bestForDiff) : '—'}</span>
        </div>
        <div className="stat-panel">
          <span className="stat-label">Wins</span>
          <span className="stat-value">{wins}</span>
        </div>

        <button
          type="button"
          className={`action-btn${pencilMode ? ' active-pencil' : ''}`}
          onClick={() => setPencilMode((p) => !p)}
        >
          {pencilMode ? 'Pencil: On (P)' : 'Pencil: Off (P)'}
        </button>

        <div className="sudoku-numpad">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button key={n} type="button" className="action-btn" onClick={() => placeNumber(n)}>
              {n}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
          <button type="button" className="action-btn" onClick={clearCell}>
            Clear
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={handleUndo}
            disabled={undoStack.length === 0 || phase === 'won'}
          >
            Undo (U)
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={handleHint}
            disabled={phase === 'won'}
          >
            Hint ({hintsUsed})
          </button>
          <button
            type="button"
            className={`action-btn${showMistakes ? ' active-pencil' : ''}`}
            onClick={() => setShowMistakes((s) => !s)}
          >
            {showMistakes ? 'Check: On' : 'Check'}
          </button>
        </div>

        <button type="button" className="action-btn" onClick={handleNewGameClick}>
          {confirmReset ? 'Click again to confirm' : 'New game'}
        </button>
      </div>

      <div className="details-grid">
        <article className="game-detail">
          <strong>How to play</strong>
          <ul className="rule-list">
            <li>Every puzzle has a unique valid solution — fill each row, column, and 3x3 box with 1–9.</li>
            <li>Click a cell or move with arrow keys, then type 1–9 or use the pad.</li>
            <li>Press P for 3x3 pencil-mark notes; U or Ctrl+Z undoes your last edit.</li>
            <li>Use Hint to reveal a cell or Check to highlight entries that differ from the solution.</li>
          </ul>
        </article>

        <article className="game-detail">
          <strong>Tips</strong>
          <ul className="rule-list">
            <li>Selecting a number highlights all matching digits and peer cells automatically.</li>
            <li>Placing a digit automatically removes matching pencil marks from its row, column, and box.</li>
            <li>Red highlights mark rule conflicts or checked mistakes.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}
