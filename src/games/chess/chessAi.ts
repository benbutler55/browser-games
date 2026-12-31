import type { GameState, Move, Board, PieceType } from './gameLogic'
import {
  getAllLegalMoves,
  applyMove,
  hasInsufficientMaterial,
  isInCheck,
} from './gameLogic'

export type Difficulty = 'easy' | 'medium' | 'hard'

const DEPTH_MAP: Record<Difficulty, number> = {
  easy: 2,
  medium: 3,
  hard: 4,
}

const TIME_BUDGET_MS: Record<Difficulty, number> = {
  easy: 150,
  medium: 450,
  hard: 950,
}

// Material values in centipawns
const PIECE_VALUES: Record<PieceType, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 0,
}

// Piece-square tables from white's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_TABLE: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
]

const KNIGHT_TABLE: number[][] = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
]

const BISHOP_TABLE: number[][] = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 10, 5, 10, 10, 5, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
]

const ROOK_TABLE: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
]

const QUEEN_TABLE: number[][] = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
]

const KING_MIDDLEGAME_TABLE: number[][] = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
]

const PST: Record<PieceType, number[][]> = {
  pawn: PAWN_TABLE,
  knight: KNIGHT_TABLE,
  bishop: BISHOP_TABLE,
  rook: ROOK_TABLE,
  queen: QUEEN_TABLE,
  king: KING_MIDDLEGAME_TABLE,
}

function evaluate(board: Board): number {
  let score = 0

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col]
      if (!piece) continue

      const materialValue = PIECE_VALUES[piece.type]
      const table = PST[piece.type]
      const tableRow = piece.color === 'white' ? row : 7 - row
      const totalValue = materialValue + table[tableRow][col]

      if (piece.color === 'white') {
        score += totalValue
      } else {
        score -= totalValue
      }
    }
  }

  return score
}

/** MVV-LVA move scoring for strong alpha-beta pruning */
function scoreMove(board: Board, move: Move): number {
  let score = 0
  const attacker = board[move.from[0]][move.from[1]]
  const victim = board[move.to[0]][move.to[1]]

  if (victim && attacker) {
    score += 10 * PIECE_VALUES[victim.type] - PIECE_VALUES[attacker.type] + 1000
  } else if (move.enPassant) {
    score += 1050
  }

  if (move.promotion) {
    score += PIECE_VALUES[move.promotion] + 800
  }

  if (move.castle) {
    score += 60
  }

  return score
}

function orderMoves(board: Board, moves: Move[], preferredMove?: Move): Move[] {
  return [...moves].sort((a, b) => {
    if (preferredMove) {
      const aMatch =
        a.from[0] === preferredMove.from[0] &&
        a.from[1] === preferredMove.from[1] &&
        a.to[0] === preferredMove.to[0] &&
        a.to[1] === preferredMove.to[1] &&
        a.promotion === preferredMove.promotion
      if (aMatch) return -1
      const bMatch =
        b.from[0] === preferredMove.from[0] &&
        b.from[1] === preferredMove.from[1] &&
        b.to[0] === preferredMove.to[0] &&
        b.to[1] === preferredMove.to[1] &&
        b.promotion === preferredMove.promotion
      if (bMatch) return 1
    }
    return scoreMove(board, b) - scoreMove(board, a)
  })
}

interface SearchContext {
  deadline: number
  aborted: boolean
  nodes: number
}

function alphaBeta(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingPlayer: boolean,
  ctx: SearchContext,
): number {
  ctx.nodes++
  if ((ctx.nodes & 255) === 0 && Date.now() >= ctx.deadline) {
    ctx.aborted = true
    return 0
  }

  if (state.halfMoveClock >= 100 || hasInsufficientMaterial(state.board)) {
    return 0
  }

  if (depth === 0) {
    return evaluate(state.board)
  }

  const moves = getAllLegalMoves(state)
  if (moves.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === 'white' ? -100000 - depth : 100000 + depth
    }
    return 0
  }

  const ordered = orderMoves(state.board, moves)

  if (maximizingPlayer) {
    let maxEval = -Infinity
    for (const move of ordered) {
      const newState = applyMove(state, move, false)
      const evalScore = alphaBeta(newState, depth - 1, alpha, beta, false, ctx)
      if (ctx.aborted) return 0
      if (evalScore > maxEval) maxEval = evalScore
      if (evalScore > alpha) alpha = evalScore
      if (beta <= alpha) break
    }
    return maxEval
  } else {
    let minEval = Infinity
    for (const move of ordered) {
      const newState = applyMove(state, move, false)
      const evalScore = alphaBeta(newState, depth - 1, alpha, beta, true, ctx)
      if (ctx.aborted) return 0
      if (evalScore < minEval) minEval = evalScore
      if (evalScore < beta) beta = evalScore
      if (beta <= alpha) break
    }
    return minEval
  }
}

/**
 * Get the best move for the current player using iterative-deepening alpha-beta search.
 * Returns null if no legal moves are available.
 */
export function getBestMove(state: GameState, difficulty: Difficulty): Move | null {
  const moves = getAllLegalMoves(state)
  if (moves.length === 0) return null
  if (moves.length === 1) return moves[0]

  const maxDepth = DEPTH_MAP[difficulty]
  const isWhite = state.turn === 'white'
  const deadline = Date.now() + TIME_BUDGET_MS[difficulty]

  let bestMove: Move = orderMoves(state.board, moves)[0]

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ctx: SearchContext = {
      deadline: depth === 1 ? Number.MAX_SAFE_INTEGER : deadline,
      aborted: false,
      nodes: 0,
    }

    const ordered = orderMoves(state.board, moves, bestMove)
    let depthBestMove = ordered[0]
    let depthBestEval = isWhite ? -Infinity : Infinity
    let alpha = -Infinity
    let beta = Infinity

    for (const move of ordered) {
      const newState = applyMove(state, move, false)
      const evalScore = alphaBeta(newState, depth - 1, alpha, beta, !isWhite, ctx)
      if (ctx.aborted) break

      if (isWhite) {
        if (evalScore > depthBestEval) {
          depthBestEval = evalScore
          depthBestMove = move
        }
        if (evalScore > alpha) alpha = evalScore
      } else {
        if (evalScore < depthBestEval) {
          depthBestEval = evalScore
          depthBestMove = move
        }
        if (evalScore < beta) beta = evalScore
      }
    }

    if (!ctx.aborted) {
      bestMove = depthBestMove
      if (Math.abs(depthBestEval) >= 99000) {
        break // Forced checkmate found
      }
    } else {
      break
    }

    if (Date.now() >= deadline) break
  }

  return bestMove
}
