export type Player = 'X' | 'O'
export type Cell = Player | null
export type Board = Cell[]
export type AiDifficulty = 'easy' | 'medium' | 'unbeatable'

type WinnerResult = {
  winner: Player
  line: number[]
}

const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

export function createEmptyBoard(): Board {
  return Array<Cell>(9).fill(null)
}

export function getNextPlayer(player: Player): Player {
  return player === 'X' ? 'O' : 'X'
}

export function calculateWinner(board: Board): WinnerResult | null {
  for (const line of winningLines) {
    const [first, second, third] = line
    const candidate = board[first]

    if (candidate && candidate === board[second] && candidate === board[third]) {
      return {
        winner: candidate,
        line,
      }
    }
  }

  return null
}

export function isBoardFull(board: Board) {
  return board.every((cell) => cell !== null)
}

export function getAvailableMoves(board: Board) {
  return board.flatMap((cell, index) => (cell === null ? [index] : []))
}

/** Alpha-beta pruned minimax with instant opening move shortcut */
export function getBestMove(
  board: Board,
  aiPlayer: Player = 'O',
  humanPlayer: Player = 'X',
): number {
  const availableMoves = getAvailableMoves(board)

  if (availableMoves.length === 0) {
    return -1
  }

  // Instant opening shortcut on an empty board (avoids exploring full 9! tree)
  if (availableMoves.length === 9) {
    return 4
  }

  let bestScore = Number.NEGATIVE_INFINITY
  let bestMove = availableMoves[0]
  let alpha = Number.NEGATIVE_INFINITY
  const beta = Number.POSITIVE_INFINITY

  for (const move of availableMoves) {
    const nextBoard = [...board]
    nextBoard[move] = aiPlayer

    const score = minimax(nextBoard, humanPlayer, aiPlayer, humanPlayer, 0, alpha, beta)

    if (score > bestScore) {
      bestScore = score
      bestMove = move
    }
    if (score > alpha) {
      alpha = score
    }
  }

  return bestMove
}

function findImmediateWinningMove(board: Board, player: Player): number | null {
  for (const move of getAvailableMoves(board)) {
    const next = [...board]
    next[move] = player
    if (calculateWinner(next)?.winner === player) {
      return move
    }
  }
  return null
}

export function getAiMove(
  board: Board,
  difficulty: AiDifficulty,
  aiPlayer: Player = 'O',
  humanPlayer: Player = 'X',
): number {
  const available = getAvailableMoves(board)
  if (available.length === 0) return -1

  if (difficulty === 'easy') {
    if (Math.random() < 0.65) {
      return available[Math.floor(Math.random() * available.length)]
    }
    return getBestMove(board, aiPlayer, humanPlayer)
  }

  if (difficulty === 'medium') {
    const winNow = findImmediateWinningMove(board, aiPlayer)
    if (winNow !== null) return winNow
    const blockNow = findImmediateWinningMove(board, humanPlayer)
    if (blockNow !== null) return blockNow
    if (Math.random() < 0.5) {
      return available[Math.floor(Math.random() * available.length)]
    }
    return getBestMove(board, aiPlayer, humanPlayer)
  }

  return getBestMove(board, aiPlayer, humanPlayer)
}

function minimax(
  board: Board,
  currentPlayer: Player,
  aiPlayer: Player,
  humanPlayer: Player,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const result = calculateWinner(board)

  if (result?.winner === aiPlayer) {
    return 10 - depth
  }

  if (result?.winner === humanPlayer) {
    return depth - 10
  }

  if (isBoardFull(board)) {
    return 0
  }

  const availableMoves = getAvailableMoves(board)

  if (currentPlayer === aiPlayer) {
    let bestScore = Number.NEGATIVE_INFINITY

    for (const move of availableMoves) {
      const nextBoard = [...board]
      nextBoard[move] = currentPlayer
      bestScore = Math.max(
        bestScore,
        minimax(nextBoard, getNextPlayer(currentPlayer), aiPlayer, humanPlayer, depth + 1, alpha, beta),
      )
      alpha = Math.max(alpha, bestScore)
      if (beta <= alpha) break
    }

    return bestScore
  }

  let bestScore = Number.POSITIVE_INFINITY

  for (const move of availableMoves) {
    const nextBoard = [...board]
    nextBoard[move] = currentPlayer
    bestScore = Math.min(
      bestScore,
      minimax(nextBoard, getNextPlayer(currentPlayer), aiPlayer, humanPlayer, depth + 1, alpha, beta),
    )
    beta = Math.min(beta, bestScore)
    if (beta <= alpha) break
  }

  return bestScore
}
