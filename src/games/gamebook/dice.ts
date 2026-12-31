export type Rng = () => number

export function rollD6(rng: Rng = Math.random): number {
  return Math.floor(rng() * 6) + 1
}

export function roll2D6(rng: Rng = Math.random): [number, number] {
  return [rollD6(rng), rollD6(rng)]
}

/** Deterministic PRNG (Mulberry32) for testing and reproducible runs */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
