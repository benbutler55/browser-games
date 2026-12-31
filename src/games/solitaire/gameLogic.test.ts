import { describe, it, expect } from 'vitest'
import {
  canAutoComplete,
  createInitialGame,
  drawFromStock,
  findFoundationTarget,
  isWon,
  hasLegalMove,
  moveToFoundation,
  moveToTableau,
  formatRank,
  formatSuitGlyph,
  isRed,
  getFoundationSuit,
  type Card,
  type GameState,
} from './gameLogic'

describe('createInitialGame', () => {
  it('creates 7 tableau piles', () => {
    const game = createInitialGame()
    expect(game.tableau).toHaveLength(7)
  })

  it('gives each pile the correct number of cards (1 through 7)', () => {
    const game = createInitialGame()
    for (let i = 0; i < 7; i++) {
      expect(game.tableau[i]).toHaveLength(i + 1)
    }
  })

  it('has only the top card of each pile face up', () => {
    const game = createInitialGame()
    for (let i = 0; i < 7; i++) {
      const pile = game.tableau[i]
      for (let j = 0; j < pile.length - 1; j++) {
        expect(pile[j].faceUp).toBe(false)
      }
      expect(pile[pile.length - 1].faceUp).toBe(true)
    }
  })

  it('puts the remaining 24 cards in the stock', () => {
    const game = createInitialGame()
    expect(game.stock).toHaveLength(24)
  })

  it('has all stock cards face down', () => {
    const game = createInitialGame()
    for (const card of game.stock) {
      expect(card.faceUp).toBe(false)
    }
  })

  it('starts with 4 empty foundations', () => {
    const game = createInitialGame()
    expect(game.foundations).toHaveLength(4)
    for (const foundation of game.foundations) {
      expect(foundation).toHaveLength(0)
    }
  })

  it('starts with an empty waste pile', () => {
    const game = createInitialGame()
    expect(game.waste).toHaveLength(0)
  })

  it('uses all 52 unique cards', () => {
    const game = createInitialGame()
    const allCards = [
      ...game.stock,
      ...game.waste,
      ...game.foundations.flat(),
      ...game.tableau.flat(),
    ]
    expect(allCards).toHaveLength(52)
    const ids = new Set(allCards.map((c) => c.id))
    expect(ids.size).toBe(52)
  })
})

describe('drawFromStock', () => {
  it('draws 3 cards from the stock to the waste', () => {
    const game = createInitialGame()
    const { moved, state } = drawFromStock(game)
    expect(moved).toBe(true)
    expect(state.stock).toHaveLength(21)
    expect(state.waste).toHaveLength(3)
  })

  it('draws 1 card in draw-one mode', () => {
    const game = createInitialGame()
    const { moved, state } = drawFromStock(game, 1)
    expect(moved).toBe(true)
    expect(state.stock).toHaveLength(23)
    expect(state.waste).toHaveLength(1)
  })

  it('draws all remaining cards when fewer than 3 remain', () => {
    const state: GameState = {
      stock: [
        { id: 'hearts-1', suit: 'hearts', rank: 1, faceUp: false },
        { id: 'hearts-2', suit: 'hearts', rank: 2, faceUp: false },
      ],
      waste: [],
      foundations: Array.from({ length: 4 }, () => []),
      tableau: Array.from({ length: 7 }, () => []),
    }
    const { moved, state: nextState } = drawFromStock(state)
    expect(moved).toBe(true)
    expect(nextState.stock).toHaveLength(0)
    expect(nextState.waste).toHaveLength(2)
  })

  it('drawn cards are face up', () => {
    const game = createInitialGame()
    const { state } = drawFromStock(game)
    for (const card of state.waste) {
      expect(card.faceUp).toBe(true)
    }
  })

  it('recycles waste back to stock when stock is empty', () => {
    const game = createInitialGame()
    let state = game
    while (state.stock.length > 0) {
      state = drawFromStock(state).state
    }
    expect(state.stock).toHaveLength(0)
    const wasteCount = state.waste.length

    const { moved, state: recycled } = drawFromStock(state)
    expect(moved).toBe(true)
    expect(recycled.stock).toHaveLength(wasteCount)
    expect(recycled.waste).toHaveLength(0)
    for (const card of recycled.stock) {
      expect(card.faceUp).toBe(false)
    }
  })

  it('returns moved false when both stock and waste are empty', () => {
    const emptyState: GameState = {
      stock: [],
      waste: [],
      foundations: Array.from({ length: 4 }, () => []),
      tableau: Array.from({ length: 7 }, () => []),
    }
    const { moved, state } = drawFromStock(emptyState)
    expect(moved).toBe(false)
    expect(state).toBe(emptyState)
  })
})

describe('moveToFoundation & moveToTableau', () => {
  it('allows any Ace to start any empty foundation slot', () => {
    const state: GameState = {
      stock: [],
      waste: [{ id: 'spades-1', suit: 'spades', rank: 1, faceUp: true }],
      foundations: [[], [], [], []],
      tableau: Array.from({ length: 7 }, () => []),
    }
    const next = moveToFoundation(state, { type: 'waste' }, 0)
    expect(next).not.toBeNull()
    expect(next!.foundations[0][0].id).toBe('spades-1')
    expect(findFoundationTarget(state, state.waste[0])).toBe(0)
  })

  it('moves descending alternating-color run to tableau and flips exposed card', () => {
    const state: GameState = {
      stock: [],
      waste: [],
      foundations: [[], [], [], []],
      tableau: [
        [
          { id: 'clubs-9', suit: 'clubs', rank: 9, faceUp: false },
          { id: 'hearts-6', suit: 'hearts', rank: 6, faceUp: true },
          { id: 'spades-5', suit: 'spades', rank: 5, faceUp: true },
        ],
        [{ id: 'clubs-7', suit: 'clubs', rank: 7, faceUp: true }],
        [],
        [],
        [],
        [],
        [],
      ],
    }
    const next = moveToTableau(state, { type: 'tableau', pileIndex: 0, cardIndex: 1 }, 1)
    expect(next).not.toBeNull()
    expect(next!.tableau[0][0].faceUp).toBe(true)
    expect(next!.tableau[1]).toHaveLength(3)
  })

  it('only allows Kings on empty tableau piles', () => {
    const state: GameState = {
      stock: [],
      waste: [{ id: 'hearts-12', suit: 'hearts', rank: 12, faceUp: true }],
      foundations: [[], [], [], []],
      tableau: Array.from({ length: 7 }, () => []),
    }
    expect(moveToTableau(state, { type: 'waste' }, 0)).toBeNull()
    const kingState: GameState = {
      ...state,
      waste: [{ id: 'hearts-13', suit: 'hearts', rank: 13, faceUp: true }],
    }
    expect(moveToTableau(kingState, { type: 'waste' }, 0)).not.toBeNull()
  })
})

describe('isWon & canAutoComplete', () => {
  it('returns false for a new game', () => {
    expect(isWon(createInitialGame())).toBe(false)
    expect(canAutoComplete(createInitialGame())).toBe(false)
  })

  it('detects auto-complete when stock/waste empty and all tableau face-up', () => {
    const state: GameState = {
      stock: [],
      waste: [],
      foundations: [[], [], [], []],
      tableau: [[{ id: 'hearts-1', suit: 'hearts', rank: 1, faceUp: true }], [], [], [], [], [], []],
    }
    expect(canAutoComplete(state)).toBe(true)
  })

  it('returns true when all foundations have 13 cards', () => {
    const suits = ['clubs', 'diamonds', 'hearts', 'spades'] as const
    const wonState: GameState = {
      stock: [],
      waste: [],
      foundations: suits.map((suit) =>
        Array.from({ length: 13 }, (_, i) => ({
          id: `${suit}-${i + 1}`,
          suit,
          rank: i + 1,
          faceUp: true,
        })),
      ),
      tableau: Array.from({ length: 7 }, () => []),
    }
    expect(isWon(wonState)).toBe(true)
  })

  it('returns false when one foundation is incomplete', () => {
    const suits = ['clubs', 'diamonds', 'hearts', 'spades'] as const
    const state: GameState = {
      stock: [],
      waste: [],
      foundations: suits.map((suit, index) =>
        Array.from({ length: index === 0 ? 12 : 13 }, (_, i) => ({
          id: `${suit}-${i + 1}`,
          suit,
          rank: i + 1,
          faceUp: true,
        })),
      ),
      tableau: Array.from({ length: 7 }, () => []),
    }
    expect(isWon(state)).toBe(false)
  })
})

describe('hasLegalMove', () => {
  it('returns true when waste holds a playable Ace', () => {
    const state: GameState = {
      stock: [],
      waste: [{ id: 'hearts-1', suit: 'hearts', rank: 1, faceUp: true }],
      foundations: Array.from({ length: 4 }, () => []),
      tableau: Array.from({ length: 7 }, () => []),
    }
    expect(hasLegalMove(state)).toBe(true)
  })

  it('detects stalemate even when unplayable cards remain in stock/waste', () => {
    const state: GameState = {
      stock: [{ id: 'clubs-4', suit: 'clubs', rank: 4, faceUp: false }],
      waste: [{ id: 'hearts-5', suit: 'hearts', rank: 5, faceUp: true }],
      foundations: Array.from({ length: 4 }, () => []),
      tableau: [
        [{ id: 'hearts-2', suit: 'hearts', rank: 2, faceUp: true }],
        [{ id: 'spades-2', suit: 'spades', rank: 2, faceUp: true }],
        [],
        [],
        [],
        [],
        [],
      ],
    }
    expect(hasLegalMove(state, 3)).toBe(false)
  })

  it('returns false when no moves exist on empty stock/waste', () => {
    const state: GameState = {
      stock: [],
      waste: [],
      foundations: Array.from({ length: 4 }, () => []),
      tableau: [
        [{ id: 'hearts-2', suit: 'hearts', rank: 2, faceUp: true }],
        [{ id: 'spades-2', suit: 'spades', rank: 2, faceUp: true }],
        [],
        [],
        [],
        [],
        [],
      ],
    }
    expect(hasLegalMove(state)).toBe(false)
  })
})

describe('formatRank, formatSuitGlyph, isRed, getFoundationSuit', () => {
  it('formats ranks accurately', () => {
    expect(formatRank(1)).toBe('A')
    expect(formatRank(11)).toBe('J')
    expect(formatRank(12)).toBe('Q')
    expect(formatRank(13)).toBe('K')
    expect(formatRank(7)).toBe('7')
  })

  it('formats suit glyphs accurately', () => {
    expect(formatSuitGlyph('clubs')).toBe('♣')
    expect(formatSuitGlyph('diamonds')).toBe('♦')
    expect(formatSuitGlyph('hearts')).toBe('♥')
    expect(formatSuitGlyph('spades')).toBe('♠')
  })

  it('identifies red suits', () => {
    const d: Card = { id: 'diamonds-1', suit: 'diamonds', rank: 1, faceUp: true }
    const s: Card = { id: 'spades-1', suit: 'spades', rank: 1, faceUp: true }
    expect(isRed(d)).toBe(true)
    expect(isRed(s)).toBe(false)
  })

  it('returns foundation suit labels', () => {
    expect(getFoundationSuit(0)).toBe('clubs')
    expect(getFoundationSuit(1)).toBe('diamonds')
    expect(getFoundationSuit(2)).toBe('hearts')
    expect(getFoundationSuit(3)).toBe('spades')
  })
})
