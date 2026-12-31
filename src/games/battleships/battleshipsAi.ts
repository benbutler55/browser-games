import {
  positionAlreadyListed,
  type Position,
  type ShotResult,
} from './gameLogic'

export type Difficulty = 'easy' | 'medium' | 'hard'

export type AiMemory = {
  targetQueue: Position[]
  unresolvedHits: Position[]
}

function toKey(position: Position): string {
  return `${position[0]},${position[1]}`
}

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

function isKnownShot(firedShots: Position[], target: Position): boolean {
  return positionAlreadyListed(firedShots, target)
}

function getNeighbors(position: Position, boardSize: number): Position[] {
  const [row, col] = position
  const candidates: Position[] = [
    [row - 1, col],
    [row + 1, col],
    [row, col - 1],
    [row, col + 1],
  ]

  return candidates.filter(
    ([nextRow, nextCol]) =>
      nextRow >= 0 && nextRow < boardSize && nextCol >= 0 && nextCol < boardSize,
  )
}

function getAvailableShots(firedShots: Position[], boardSize: number): Position[] {
  const fired = new Set<string>(firedShots.map(toKey))
  const available: Position[] = []

  for (let row = 0; row < boardSize; row++) {
    for (let col = 0; col < boardSize; col++) {
      const key = `${row},${col}`
      if (!fired.has(key)) {
        available.push([row, col])
      }
    }
  }

  return available
}

/** Find line extensions or internal gaps for collinear clusters of unresolved hits */
function findLineFollowUps(
  unresolvedHits: Position[],
  firedShots: Position[],
  boardSize: number,
): Position[] {
  const candidates: Position[] = []
  const seen = new Set<string>()

  const addCandidate = (pos: Position) => {
    const [r, c] = pos
    if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) return
    if (isKnownShot(firedShots, pos)) return
    const key = toKey(pos)
    if (!seen.has(key)) {
      seen.add(key)
      candidates.push(pos)
    }
  }

  // Group by row
  const byRow = new Map<number, number[]>()
  const byCol = new Map<number, number[]>()
  for (const [r, c] of unresolvedHits) {
    byRow.set(r, [...(byRow.get(r) ?? []), c])
    byCol.set(c, [...(byCol.get(c) ?? []), r])
  }

  for (const [row, cols] of byRow) {
    if (cols.length < 2) continue
    const sorted = [...cols].sort((a, b) => a - b)
    // Internal gaps
    for (let c = sorted[0] + 1; c < sorted[sorted.length - 1]; c++) {
      if (!cols.includes(c)) addCandidate([row, c])
    }
    // Ends
    addCandidate([row, sorted[0] - 1])
    addCandidate([row, sorted[sorted.length - 1] + 1])
  }

  for (const [col, rows] of byCol) {
    if (rows.length < 2) continue
    const sorted = [...rows].sort((a, b) => a - b)
    for (let r = sorted[0] + 1; r < sorted[sorted.length - 1]; r++) {
      if (!rows.includes(r)) addCandidate([r, col])
    }
    addCandidate([sorted[0] - 1, col])
    addCandidate([sorted[sorted.length - 1] + 1, col])
  }

  return candidates
}

function pickHardTarget(
  memory: AiMemory,
  firedShots: Position[],
  boardSize: number,
  availableShots: Position[],
): Position {
  if (memory.unresolvedHits.length >= 2) {
    const lineCandidates = findLineFollowUps(memory.unresolvedHits, firedShots, boardSize)
    if (lineCandidates.length > 0) {
      return randomItem(lineCandidates)
    }
  }

  const queueTargets = memory.targetQueue.filter((target) => !isKnownShot(firedShots, target))
  if (queueTargets.length > 0) {
    return queueTargets[0]
  }

  const checkerboardShots = availableShots.filter(([row, col]) => (row + col) % 2 === 0)
  if (checkerboardShots.length > 0) {
    return randomItem(checkerboardShots)
  }

  return randomItem(availableShots)
}

export function createInitialAiMemory(): AiMemory {
  return {
    targetQueue: [],
    unresolvedHits: [],
  }
}

export function recordAiShotResult(
  memory: AiMemory,
  shot: Position,
  result: ShotResult,
  boardSize: number,
  firedShots: Position[],
  sunkShipCells?: Position[],
): AiMemory {
  let targetQueue = memory.targetQueue.filter((queued) => !isKnownShot(firedShots, queued))
  let unresolvedHits = [...memory.unresolvedHits]

  if (result === 'hit') {
    if (!positionAlreadyListed(unresolvedHits, shot)) {
      unresolvedHits = [...unresolvedHits, shot]
    }

    const neighbors = getNeighbors(shot, boardSize)
    for (const neighbor of neighbors) {
      if (isKnownShot(firedShots, neighbor)) continue
      if (positionAlreadyListed(targetQueue, neighbor)) continue
      targetQueue.push(neighbor)
    }
  }

  if (result === 'sunk') {
    if (sunkShipCells && sunkShipCells.length > 0) {
      const sunkSet = new Set(sunkShipCells.map(toKey))
      unresolvedHits = unresolvedHits.filter((pos) => !sunkSet.has(toKey(pos)))
      // Rebuild targetQueue purely from remaining unresolved hits (other damaged ships!)
      targetQueue = []
      for (const hit of unresolvedHits) {
        for (const neighbor of getNeighbors(hit, boardSize)) {
          if (!isKnownShot(firedShots, neighbor) && !positionAlreadyListed(targetQueue, neighbor)) {
            targetQueue.push(neighbor)
          }
        }
      }
    } else {
      unresolvedHits = []
      targetQueue = []
    }
  }

  return {
    targetQueue,
    unresolvedHits,
  }
}

export function getNextAiShot(
  difficulty: Difficulty,
  memory: AiMemory,
  firedShots: Position[],
  boardSize: number,
): Position {
  const availableShots = getAvailableShots(firedShots, boardSize)

  if (availableShots.length === 0) {
    throw new Error('No available AI shots left')
  }

  if (difficulty === 'easy') {
    return randomItem(availableShots)
  }

  if (difficulty === 'medium') {
    const queueTargets = memory.targetQueue.filter((target) => !isKnownShot(firedShots, target))
    if (queueTargets.length > 0) {
      return queueTargets[0]
    }
    return randomItem(availableShots)
  }

  return pickHardTarget(memory, firedShots, boardSize, availableShots)
}
