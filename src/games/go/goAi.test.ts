import { describe, expect, it } from 'vitest'
import { createInitialState, placeStone } from './gameLogic'
import { getBestMove } from './goAi'

describe('goAi', () => {
  it('returns a legal move or pass on an empty board quickly', () => {
    const state = createInitialState()
    const start = Date.now()
    const move = getBestMove(state, 'easy')
    const elapsed = Date.now() - start

    expect(elapsed).toBeLessThan(1500)
    if (move !== 'pass') {
      expect(placeStone(state, move)).not.toBeNull()
    }
  })

  it('returns pass when game is already over', () => {
    const state = { ...createInitialState(), gameOver: true }
    expect(getBestMove(state, 'easy')).toBe('pass')
  })
})
