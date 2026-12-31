import { describe, it, expect } from 'vitest'
import {
  createBoard,
  createPieceBag,
  createInitialTetrisState,
  spawnPiece,
  movePiece,
  rotatePiece,
  hasCollision,
  tryWallKick,
  lockPiece,
  clearLines,
  getGhostY,
  calculateScore,
  tetrisReducer,
  BOARD_WIDTH,
  BOARD_HEIGHT,
} from './gameLogic'

describe('createBoard', () => {
  it('creates a 20x10 board of zeros', () => {
    const board = createBoard()
    expect(board).toHaveLength(BOARD_HEIGHT)
    expect(board[0]).toHaveLength(BOARD_WIDTH)
    for (const row of board) {
      for (const cell of row) {
        expect(cell).toBe(0)
      }
    }
  })
})

describe('createPieceBag', () => {
  it('contains all 7 unique piece types', () => {
    const bag = createPieceBag()
    expect(bag).toHaveLength(7)
    expect(new Set(bag).size).toBe(7)
  })
})

describe('spawnPiece', () => {
  it('creates a piece at top center', () => {
    const piece = spawnPiece('T')
    expect(piece.type).toBe('T')
    expect(piece.y).toBe(0)
    expect(piece.x).toBe(3)
    expect(piece.rotation).toBe(0)
  })

  it('centers the I piece', () => {
    const piece = spawnPiece('I')
    expect(piece.x).toBe(3)
    expect(piece.y).toBe(0)
  })
})

describe('movePiece', () => {
  it('moves left', () => {
    const piece = spawnPiece('T')
    const moved = movePiece(piece, -1, 0)
    expect(moved.x).toBe(piece.x - 1)
    expect(moved.y).toBe(piece.y)
  })

  it('moves down', () => {
    const piece = spawnPiece('T')
    const moved = movePiece(piece, 0, 1)
    expect(moved.x).toBe(piece.x)
    expect(moved.y).toBe(piece.y + 1)
  })
})

describe('rotatePiece and tryWallKick', () => {
  it('changes shape on rotation', () => {
    const piece = spawnPiece('T')
    const rotated = rotatePiece(piece)
    expect(rotated.shape).not.toEqual(piece.shape)
    expect(rotated.rotation).toBe(1)
  })

  it('wraps rotation after 4', () => {
    let piece = spawnPiece('T')
    piece = rotatePiece(piece)
    piece = rotatePiece(piece)
    piece = rotatePiece(piece)
    piece = rotatePiece(piece)
    expect(piece.rotation).toBe(0)
    expect(piece.shape).toEqual(spawnPiece('T').shape)
  })

  it('kicks an I piece upward off the floor when rotating', () => {
    const board = createBoard()
    const horizontalAtFloor = { ...spawnPiece('I'), y: BOARD_HEIGHT - 2 }
    const kicked = tryWallKick(board, horizontalAtFloor)
    expect(kicked).not.toBeNull()
    expect(kicked!.y).toBeLessThan(horizontalAtFloor.y)
    expect(hasCollision(board, kicked!)).toBe(false)
  })
})

describe('hasCollision', () => {
  it('detects left wall collision', () => {
    const board = createBoard()
    const piece = spawnPiece('T')
    const moved = movePiece(piece, -4, 0)
    expect(hasCollision(board, moved)).toBe(true)
  })

  it('detects floor collision', () => {
    const board = createBoard()
    const piece = spawnPiece('T')
    const moved = movePiece(piece, 0, BOARD_HEIGHT)
    expect(hasCollision(board, moved)).toBe(true)
  })

  it('returns false for valid position', () => {
    const board = createBoard()
    const piece = spawnPiece('T')
    expect(hasCollision(board, piece)).toBe(false)
  })
})

describe('lockPiece', () => {
  it('places cells on the board with color value', () => {
    const board = createBoard()
    const piece = spawnPiece('T')
    const moved = movePiece(piece, 0, 1)
    const locked = lockPiece(board, moved)
    expect(locked[1][4]).toBe(3)
    expect(locked[2][3]).toBe(3)
    expect(locked[2][4]).toBe(3)
    expect(locked[2][5]).toBe(3)
  })
})

describe('clearLines & scoring', () => {
  it('clears full rows and returns count', () => {
    const board = createBoard()
    for (let col = 0; col < BOARD_WIDTH; col++) {
      board[BOARD_HEIGHT - 1][col] = 1
    }
    const result = clearLines(board)
    expect(result.linesCleared).toBe(1)
    expect(result.board[BOARD_HEIGHT - 1].every((c) => c === 0)).toBe(true)
  })

  it('does not clear on empty board', () => {
    const board = createBoard()
    const result = clearLines(board)
    expect(result.linesCleared).toBe(0)
    expect(result.board).toBe(board)
  })

  it('calculates level-scaled score and ghostY accurately', () => {
    expect(calculateScore(4, 2)).toBe(2400)
    const board = createBoard()
    const oPiece = spawnPiece('O')
    expect(getGhostY(board, oPiece)).toBe(BOARD_HEIGHT - 2)
  })
})

describe('tetrisReducer', () => {
  it('handles atomic hard drop without duplicating locks', () => {
    const state = createInitialTetrisState(() => 0.1)
    const afterDrop = tetrisReducer(state, { type: 'HARD_DROP' }, () => 0.1)
    expect(afterDrop.score).toBeGreaterThan(0)
    expect(afterDrop.board.flat().some((c) => c > 0)).toBe(true)
    expect(afterDrop.holdUsed).toBe(false)
  })

  it('supports hold piece once per drop', () => {
    const state = createInitialTetrisState(() => 0.2)
    const originalType = state.piece.type
    const heldState = tetrisReducer(state, { type: 'HOLD' }, () => 0.2)
    expect(heldState.held).toBe(originalType)
    expect(heldState.holdUsed).toBe(true)
    const secondHold = tetrisReducer(heldState, { type: 'HOLD' }, () => 0.2)
    expect(secondHold).toBe(heldState)
  })
})
