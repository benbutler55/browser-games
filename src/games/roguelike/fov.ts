import { GRID_HEIGHT, GRID_WIDTH, type TileKind } from './types'

export function hasLineOfSight(
  grid: TileKind[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  let x = x0
  let y = y0
  const dx = Math.abs(x1 - x0)
  const dy = Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let err = dx - dy

  while (x !== x1 || y !== y1) {
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      x += sx
    }
    if (e2 < dx) {
      err += dx
      y += sy
    }
    if (x === x1 && y === y1) return true
    if (x < 0 || x >= GRID_WIDTH || y < 0 || y >= GRID_HEIGHT) return false
    if (grid[y][x] === 'wall') return false
  }

  return true
}

export function computeFov(
  grid: TileKind[][],
  originX: number,
  originY: number,
  prevExplored?: boolean[][],
  radius = 5,
): { visible: boolean[][]; explored: boolean[][] } {
  const visible: boolean[][] = Array.from({ length: GRID_HEIGHT }, () =>
    Array<boolean>(GRID_WIDTH).fill(false),
  )
  const explored: boolean[][] = prevExplored
    ? prevExplored.map((row) => [...row])
    : Array.from({ length: GRID_HEIGHT }, () => Array<boolean>(GRID_WIDTH).fill(false))

  for (let y = 0; y < GRID_HEIGHT; y++) {
    for (let x = 0; x < GRID_WIDTH; x++) {
      const dist = Math.hypot(x - originX, y - originY)
      if (dist <= radius && hasLineOfSight(grid, originX, originY, x, y)) {
        visible[y][x] = true
        explored[y][x] = true
      }
    }
  }

  return { visible, explored }
}
