import { describe, expect, it } from 'vitest'
import { createInitialState, applyMove, getGameResult, type Board, type GameState } from './gameLogic'
import { getBestMove } from './chessAi'

function emptyBoard(): Board {
  return Array.from({ length: 8 }, () => Array(8).fill(null))
}

function makeState(board: Board, turn: 'white' | 'black' = 'white'): GameState {
  return {
    board,
    turn,
    castlingRights: {
      whiteKingSide: false,
      whiteQueenSide: false,
      blackKingSide: false,
      blackQueenSide: false,
    },
    enPassantTarget: null,
    halfMoveClock: 0,
    moveHistory: [],
  }
}

describe('chessAi', () => {
  it('finds a legal opening move from the starting position', () => {
    const state = createInitialState()
    const move = getBestMove(state, 'easy')
    expect(move).not.toBeNull()
    const next = applyMove(state, move!)
    expect(next.turn).toBe('black')
  })

  it('finds a forced mate in 1', () => {
    // White queen on g6, white king on f6, black king on h8 — Qg7#
    const board = emptyBoard()
    board[0][7] = { type: 'king', color: 'black' }
    board[2][5] = { type: 'king', color: 'white' }
    board[2][6] = { type: 'queen', color: 'white' }

    const state = makeState(board, 'white')
    const move = getBestMove(state, 'easy')
    expect(move).not.toBeNull()

    const next = applyMove(state, move!)
    const result = getGameResult(next)
    expect(result).toEqual({ type: 'checkmate', winner: 'white' })
  })

  it('captures a hanging queen instead of ignoring it', () => {
    const board = emptyBoard()
    board[0][4] = { type: 'king', color: 'black' }
    board[7][4] = { type: 'king', color: 'white' }
    board[4][4] = { type: 'rook', color: 'white' }
    board[4][7] = { type: 'queen', color: 'black' }

    const state = makeState(board, 'white')
    const move = getBestMove(state, 'easy')
    expect(move).not.toBeNull()
    expect(move!.from).toEqual([4, 4])
    expect(move!.to).toEqual([4, 7])
  })

  it('returns null when no legal moves exist', () => {
    // Stalemate board
    const board = emptyBoard()
    board[0][0] = { type: 'king', color: 'black' }
    board[1][2] = { type: 'queen', color: 'white' }
    board[2][1] = { type: 'king', color: 'white' }

    const state = makeState(board, 'black')
    expect(getBestMove(state, 'easy')).toBeNull()
  })
})
