import type { GoBoard, GoState, Position, StoneColor } from './gameLogic'
import {
  BOARD_SIZE,
  placeStone,
  pass,
  calculateScore,
  cloneBoard,
  getNeighbors,
} from './gameLogic'

export type Difficulty = 'easy' | 'medium' | 'hard'

const SIMULATION_COUNTS: Record<Difficulty, number> = {
  easy: 180,
  medium: 600,
  hard: 1400,
}

const TIME_BUDGET_MS: Record<Difficulty, number> = {
  easy: 160,
  medium: 450,
  hard: 900,
}

const EXPLORATION_CONSTANT = 1.41
const MAX_ROLLOUT_MOVES = 64

type Move = Position | 'pass'

interface MCTSNode {
  state: GoState
  move: Move | null
  parent: MCTSNode | null
  children: MCTSNode[]
  wins: number
  visits: number
  untriedMoves: Move[]
}

/** True single-point eye heuristic: avoid filling our own safe eyes */
function isOwnEye(board: GoBoard, pos: Position, color: StoneColor): boolean {
  const neighbors = getNeighbors(pos)
  for (const [r, c] of neighbors) {
    if (board[r][c] !== color) return false
  }
  // Check diagonals: allow at most 1 enemy diagonal (0 on edge/corner)
  const [row, col] = pos
  let enemyDiags = 0
  let totalDiags = 0
  for (const dr of [-1, 1]) {
    for (const dc of [-1, 1]) {
      const r = row + dr
      const c = col + dc
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        totalDiags++
        if (board[r][c] !== null && board[r][c] !== color) {
          enemyDiags++
        }
      }
    }
  }
  return totalDiags === 4 ? enemyDiags <= 1 : enemyDiags === 0
}

function getLegalMoves(state: GoState): Move[] {
  const moves: Move[] = []

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (state.board[r][c] === null) {
        if (isOwnEye(state.board, [r, c], state.turn)) continue
        const result = placeStone(state, [r, c], true)
        if (result !== null) {
          moves.push([r, c])
        }
      }
    }
  }

  moves.push('pass')
  return moves
}

function createNode(
  state: GoState,
  move: Move | null,
  parent: MCTSNode | null,
): MCTSNode {
  const untriedMoves = state.gameOver ? [] : getLegalMoves(state)
  return {
    state,
    move,
    parent,
    children: [],
    wins: 0,
    visits: 0,
    untriedMoves,
  }
}

function ucb1(node: MCTSNode, parentVisits: number): number {
  if (node.visits === 0) return Infinity
  return (
    node.wins / node.visits +
    EXPLORATION_CONSTANT * Math.sqrt(Math.log(parentVisits) / node.visits)
  )
}

function selectChild(node: MCTSNode): MCTSNode {
  let bestChild = node.children[0]
  let bestUcb = -Infinity

  for (const child of node.children) {
    const childUcb = ucb1(child, node.visits)
    if (childUcb > bestUcb) {
      bestUcb = childUcb
      bestChild = child
    }
  }

  return bestChild
}

function applyMove(state: GoState, move: Move): GoState {
  if (move === 'pass') return pass(state)
  const result = placeStone(state, move, true)
  return result ?? pass(state)
}

function select(node: MCTSNode): MCTSNode {
  let current = node
  while (
    current.untriedMoves.length === 0 &&
    current.children.length > 0 &&
    !current.state.gameOver
  ) {
    current = selectChild(current)
  }
  return current
}

function expand(node: MCTSNode): MCTSNode {
  if (node.untriedMoves.length === 0 || node.state.gameOver) {
    return node
  }

  const moveIndex = Math.floor(Math.random() * node.untriedMoves.length)
  const move = node.untriedMoves[moveIndex]
  node.untriedMoves.splice(moveIndex, 1)

  const newState = applyMove(node.state, move)
  const child = createNode(newState, move, node)
  node.children.push(child)

  return child
}

/**
 * Fast rollout: sample random empty intersections directly instead of validating
 * all 81 points on every ply.
 */
function simulate(state: GoState): StoneColor {
  let current: GoState = {
    board: cloneBoard(state.board),
    turn: state.turn,
    captures: { ...state.captures },
    previousBoard: state.previousBoard ? cloneBoard(state.previousBoard) : null,
    consecutivePasses: state.consecutivePasses,
    gameOver: state.gameOver,
    moveHistory: [],
  }

  let movesPlayed = 0

  while (!current.gameOver && movesPlayed < MAX_ROLLOUT_MOVES) {
    const empty: Position[] = []
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (current.board[r][c] === null) {
          empty.push([r, c])
        }
      }
    }

    let moved = false
    // Randomly sample without replacement until a legal non-eye move is found
    let remaining = empty.length
    while (remaining > 0) {
      const idx = Math.floor(Math.random() * remaining)
      const candidate = empty[idx]
      empty[idx] = empty[remaining - 1]
      remaining--

      if (isOwnEye(current.board, candidate, current.turn)) continue
      const next = placeStone(current, candidate, false)
      if (next !== null) {
        current = next
        moved = true
        break
      }
    }

    if (!moved) {
      current = pass(current)
    }

    movesPlayed++
  }

  const score = calculateScore(current.board)
  return score.black > score.white ? 'black' : 'white'
}

function backpropagate(node: MCTSNode | null, winner: StoneColor): void {
  let current = node
  while (current !== null) {
    current.visits++
    if (winner !== current.state.turn) {
      current.wins++
    }
    current = current.parent
  }
}

export function getBestMove(state: GoState, difficulty: Difficulty): Move {
  if (state.gameOver) return 'pass'

  const simulations = SIMULATION_COUNTS[difficulty]
  const deadline = Date.now() + TIME_BUDGET_MS[difficulty]
  const root = createNode(state, null, null)

  if (root.untriedMoves.length === 1 && root.untriedMoves[0] === 'pass') {
    return 'pass'
  }

  for (let i = 0; i < simulations; i++) {
    if (i > 16 && (i & 7) === 0 && Date.now() >= deadline) {
      break
    }

    let node = select(root)
    if (!node.state.gameOver && node.untriedMoves.length > 0) {
      node = expand(node)
    }

    const winner = simulate(node.state)
    backpropagate(node, winner)
  }

  if (root.children.length === 0) return 'pass'

  let bestChild = root.children[0]
  for (const child of root.children) {
    if (child.visits > bestChild.visits) {
      bestChild = child
    }
  }

  return bestChild.move!
}
