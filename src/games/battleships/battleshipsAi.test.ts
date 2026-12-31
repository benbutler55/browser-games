import { describe, expect, it } from 'vitest'
import {
  createInitialAiMemory,
  getNextAiShot,
  recordAiShotResult,
} from './battleshipsAi'
import type { Position } from './gameLogic'

describe('battleshipsAi', () => {
  it('hunts adjacent cells after a hit on medium difficulty', () => {
    const fired: Position[] = [[4, 4]]
    const mem = recordAiShotResult(createInitialAiMemory(), [4, 4], 'hit', 10, fired)
    const next = getNextAiShot('medium', mem, fired, 10)
    const dist = Math.abs(next[0] - 4) + Math.abs(next[1] - 4)
    expect(dist).toBe(1)
  })

  it('extends along a collinear pair of hits on hard difficulty', () => {
    const fired: Position[] = [[3, 3], [3, 4]]
    let mem = createInitialAiMemory()
    mem = recordAiShotResult(mem, [3, 3], 'hit', 10, [[3, 3]])
    mem = recordAiShotResult(mem, [3, 4], 'hit', 10, fired)
    const next = getNextAiShot('hard', mem, fired, 10)
    expect(next[0]).toBe(3)
    expect([2, 5]).toContain(next[1])
  })

  it('preserves unresolved hits on a second damaged ship when one ship sinks', () => {
    const fired: Position[] = [[0, 0], [0, 1], [5, 5]]
    let mem = createInitialAiMemory()
    mem = recordAiShotResult(mem, [0, 0], 'hit', 10, [[0, 0]])
    mem = recordAiShotResult(mem, [5, 5], 'hit', 10, [[0, 0], [5, 5]])
    // Ship at [0,0]-[0,1] sinks; [5,5] is still unresolved
    mem = recordAiShotResult(mem, [0, 1], 'sunk', 10, fired, [[0, 0], [0, 1]])

    expect(mem.unresolvedHits).toEqual([[5, 5]])
    expect(mem.targetQueue.length).toBeGreaterThan(0)
    const next = getNextAiShot('hard', mem, fired, 10)
    const dist = Math.abs(next[0] - 5) + Math.abs(next[1] - 5)
    expect(dist).toBe(1)
  })
})
