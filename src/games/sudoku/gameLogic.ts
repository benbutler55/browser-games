export type SudokuBoard = number[][]
export type Difficulty = 'easy' | 'medium' | 'hard'

const CLUE_COUNTS: Record<Difficulty, number> = {
  easy: 42,
  medium: 32,
  hard: 26,
}

function shuffle<T>(arr: T[]): T[] {
  const result = [...arr]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function isValidPlacement(
  board: SudokuBoard,
  row: number,
  col: number,
  num: number,
): boolean {
  for (let c = 0; c < 9; c++) {
    if (c !== col && board[row][c] === num) return false
  }
  for (let r = 0; r < 9; r++) {
    if (r !== row && board[r][col] === num) return false
  }
  const boxRow = Math.floor(row / 3) * 3
  const boxCol = Math.floor(col / 3) * 3
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (r !== row && c !== col && board[r][c] === num) return false
    }
  }
  return true
}

function getCandidates(board: SudokuBoard, row: number, col: number): number[] {
  const used = new Uint8Array(10)
  for (let c = 0; c < 9; c++) used[board[row][c]] = 1
  for (let r = 0; r < 9; r++) used[board[r][col]] = 1
  const br = Math.floor(row / 3) * 3
  const bc = Math.floor(col / 3) * 3
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      used[board[r][c]] = 1
    }
  }
  const out: number[] = []
  for (let n = 1; n <= 9; n++) {
    if (!used[n]) out.push(n)
  }
  return out
}

/**
 * Counts valid solutions up to `limit` using Minimum Remaining Values (MRV)
 * heuristic for fast uniqueness verification.
 */
export function countSolutions(board: SudokuBoard, limit = 2): number {
  const copy = board.map((row) => [...row])
  let count = 0

  function search(): void {
    if (count >= limit) return

    // Pick empty cell with fewest candidates (MRV)
    let bestR = -1
    let bestC = -1
    let bestCandidates: number[] | null = null

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (copy[r][c] !== 0) continue
        const cands = getCandidates(copy, r, c)
        if (cands.length === 0) return
        if (!bestCandidates || cands.length < bestCandidates.length) {
          bestR = r
          bestC = c
          bestCandidates = cands
          if (cands.length === 1) break
        }
      }
      if (bestCandidates && bestCandidates.length === 1) break
    }

    if (bestR === -1) {
      count++
      return
    }

    for (const num of bestCandidates!) {
      copy[bestR][bestC] = num
      search()
      copy[bestR][bestC] = 0
      if (count >= limit) return
    }
  }

  search()
  return count
}

function fillBoard(board: SudokuBoard): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])
        for (const num of nums) {
          if (isValidPlacement(board, r, c, num)) {
            board[r][c] = num
            if (fillBoard(board)) return true
            board[r][c] = 0
          }
        }
        return false
      }
    }
  }
  return true
}

function generateSolvedBoard(): SudokuBoard {
  const board: SudokuBoard = Array.from({ length: 9 }, () => Array(9).fill(0))
  fillBoard(board)
  return board
}

export function generatePuzzle(difficulty: Difficulty): {
  puzzle: SudokuBoard
  solution: SudokuBoard
} {
  const solution = generateSolvedBoard()
  const puzzle = solution.map((row) => [...row])
  const targetClues = CLUE_COUNTS[difficulty]
  const maxRemovals = 81 - targetClues

  const positions = shuffle(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number]),
  )

  let removed = 0
  for (const [r, c] of positions) {
    if (removed >= maxRemovals) break
    const backup = puzzle[r][c]
    puzzle[r][c] = 0
    if (countSolutions(puzzle, 2) === 1) {
      removed++
    } else {
      puzzle[r][c] = backup
    }
  }

  return { puzzle, solution }
}

export function isSolved(board: SudokuBoard): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) return false
      if (!isValidPlacement(board, r, c, board[r][c])) return false
    }
  }
  return true
}

export function getConflicts(board: SudokuBoard): Set<string> {
  const conflicts = new Set<string>()
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = board[r][c]
      if (val === 0) continue
      if (!isValidPlacement(board, r, c, val)) {
        conflicts.add(`${r},${c}`)
      }
    }
  }
  return conflicts
}
