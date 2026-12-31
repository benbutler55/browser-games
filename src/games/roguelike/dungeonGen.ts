import {
  GRID_HEIGHT,
  GRID_WIDTH,
  MAX_FLOOR,
  type GroundItem,
  type Monster,
  type TileKind,
} from './types'

export type Rng = () => number

export function createRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Room {
  x: number
  y: number
  w: number
  h: number
  cx: number
  cy: number
}

function randInt(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min
}

function roomsOverlap(a: Room, b: Room): boolean {
  return (
    a.x - 1 < b.x + b.w &&
    a.x + a.w + 1 > b.x &&
    a.y - 1 < b.y + b.h &&
    a.y + a.h + 1 > b.y
  )
}

function carveRoom(grid: TileKind[][], room: Room) {
  for (let y = room.y; y < room.y + room.h; y++) {
    for (let x = room.x; x < room.x + room.w; x++) {
      grid[y][x] = 'floor'
    }
  }
}

function carveCorridor(grid: TileKind[][], x1: number, y1: number, x2: number, y2: number, horizFirst: boolean) {
  let x = x1
  let y = y1
  if (horizFirst) {
    while (x !== x2) {
      grid[y][x] = 'floor'
      x += x < x2 ? 1 : -1
    }
    while (y !== y2) {
      grid[y][x] = 'floor'
      y += y < y2 ? 1 : -1
    }
  } else {
    while (y !== y2) {
      grid[y][x] = 'floor'
      y += y < y2 ? 1 : -1
    }
    while (x !== x2) {
      grid[y][x] = 'floor'
      x += x < x2 ? 1 : -1
    }
  }
  grid[y2][x2] = 'floor'
}

export function isConnected(
  grid: TileKind[][],
  start: [number, number],
  target: [number, number],
): boolean {
  const visited = new Set<string>()
  const queue: [number, number][] = [start]
  visited.add(`${start[0]},${start[1]}`)

  while (queue.length > 0) {
    const [x, y] = queue.shift()!
    if (x === target[0] && y === target[1]) return true
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || nx >= GRID_WIDTH || ny < 0 || ny >= GRID_HEIGHT) continue
      if (grid[ny][nx] === 'wall') continue
      const key = `${nx},${ny}`
      if (!visited.has(key)) {
        visited.add(key)
        queue.push([nx, ny])
      }
    }
  }

  return false
}

interface MonsterBlueprint {
  kind: string
  name: string
  glyph: string
  color: string
  hp: number
  atk: number
  def: number
  xp: number
  minFloor: number
  maxFloor: number
}

const MONSTER_TABLE: MonsterBlueprint[] = [
  { kind: 'rat', name: 'Ember Rat', glyph: 'r', color: '#c48f5a', hp: 8, atk: 4, def: 0, xp: 14, minFloor: 1, maxFloor: 2 },
  { kind: 'skeleton', name: 'Crypt Skeleton', glyph: 's', color: '#d9d4c7', hp: 12, atk: 5, def: 1, xp: 20, minFloor: 1, maxFloor: 3 },
  { kind: 'imp', name: 'Cinder Imp', glyph: 'i', color: '#f06543', hp: 11, atk: 6, def: 0, xp: 24, minFloor: 1, maxFloor: 4 },
  { kind: 'hound', name: 'Ash Hound', glyph: 'h', color: '#e08e45', hp: 15, atk: 7, def: 1, xp: 30, minFloor: 2, maxFloor: 4 },
  { kind: 'gargoyle', name: 'Slate Gargoyle', glyph: 'G', color: '#8f9ba8', hp: 20, atk: 8, def: 2, xp: 40, minFloor: 3, maxFloor: 5 },
  { kind: 'reaver', name: 'Bone Reaver', glyph: 'R', color: '#c9a0dc', hp: 22, atk: 9, def: 2, xp: 48, minFloor: 3, maxFloor: 5 },
  { kind: 'golem', name: 'Ember Golem', glyph: 'E', color: '#ff6b35', hp: 26, atk: 10, def: 3, xp: 58, minFloor: 4, maxFloor: 5 },
]

const WEAPON_BY_FLOOR: { name: string; bonus: number }[] = [
  { name: 'Iron Broadsword', bonus: 2 },
  { name: 'Tempered Halberd', bonus: 3 },
  { name: 'Ash-Silver Blade', bonus: 4 },
  { name: 'Sunforged Greataxe', bonus: 5 },
  { name: 'Dawnbreaker Edge', bonus: 6 },
]

const ARMOR_BY_FLOOR: { name: string; bonus: number }[] = [
  { name: 'Studded Leather', bonus: 1 },
  { name: 'Iron Mail', bonus: 2 },
  { name: 'Warden Plate', bonus: 3 },
  { name: 'Ember Aegis', bonus: 4 },
  { name: 'Sunsteel Cuirass', bonus: 5 },
]

export interface GeneratedFloor {
  grid: TileKind[][]
  spawn: [number, number]
  goal: [number, number]
  monsters: Monster[]
  items: GroundItem[]
}

export function generateFloor(floor: number, rng: Rng): GeneratedFloor {
  const grid: TileKind[][] = Array.from({ length: GRID_HEIGHT }, () =>
    Array<TileKind>(GRID_WIDTH).fill('wall'),
  )

  const rooms: Room[] = []
  const maxAttempts = 45
  const targetRooms = floor === MAX_FLOOR ? 5 : 6

  for (let i = 0; i < maxAttempts && rooms.length < targetRooms; i++) {
    const w = randInt(rng, 3, 5)
    const h = randInt(rng, 3, 5)
    const x = randInt(rng, 1, GRID_WIDTH - w - 2)
    const y = randInt(rng, 1, GRID_HEIGHT - h - 2)
    const candidate: Room = {
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
    }

    if (!rooms.some((r) => roomsOverlap(r, candidate))) {
      carveRoom(grid, candidate)
      if (rooms.length > 0) {
        const prev = rooms[rooms.length - 1]
        carveCorridor(grid, prev.cx, prev.cy, candidate.cx, candidate.cy, rng() < 0.5)
      }
      rooms.push(candidate)
    }
  }

  // Fallback guaranteed rooms if random layout was unusually tight
  if (rooms.length < 2) {
    const r1: Room = { x: 1, y: 1, w: 4, h: 4, cx: 3, cy: 3 }
    const r2: Room = { x: 9, y: 9, w: 4, h: 4, cx: 11, cy: 11 }
    carveRoom(grid, r1)
    carveRoom(grid, r2)
    carveCorridor(grid, r1.cx, r1.cy, r2.cx, r2.cy, true)
    rooms.length = 0
    rooms.push(r1, r2)
  }

  // Add an extra loop corridor between first and last for tactical flanking
  if (rooms.length >= 4) {
    const a = rooms[1]
    const b = rooms[rooms.length - 1]
    carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, rng() < 0.5)
  }

  const spawnRoom = rooms[0]
  const spawn: [number, number] = [spawnRoom.cx, spawnRoom.cy]

  // Pick farthest room from spawn for stairs / boss sanctum
  let goalRoom = rooms[rooms.length - 1]
  let maxDist = -1
  for (let i = 1; i < rooms.length; i++) {
    const d = Math.hypot(rooms[i].cx - spawn[0], rooms[i].cy - spawn[1])
    if (d > maxDist) {
      maxDist = d
      goalRoom = rooms[i]
    }
  }
  const goal: [number, number] = [goalRoom.cx, goalRoom.cy]

  if (floor < MAX_FLOOR) {
    grid[goal[1]][goal[0]] = 'stairs'
  }

  // Optional healing shrine on floors 2..4 in a middle room
  if (floor >= 2 && floor <= 4 && rooms.length >= 3) {
    const shrineRoom = rooms.find((r) => r !== spawnRoom && r !== goalRoom)
    if (shrineRoom) {
      grid[shrineRoom.cy][shrineRoom.cx] = 'shrine'
    }
  }

  const occupied = new Set<string>([`${spawn[0]},${spawn[1]}`, `${goal[0]},${goal[1]}`])
  const monsters: Monster[] = []
  const items: GroundItem[] = []

  // Spawn Floor 5 Boss at goal
  if (floor === MAX_FLOOR) {
    monsters.push({
      id: `boss-${floor}`,
      kind: 'ashen_warden',
      name: 'The Ashen Warden',
      glyph: 'W',
      color: '#ff4d6d',
      x: goal[0],
      y: goal[1],
      hp: 44,
      maxHp: 44,
      atk: 11,
      def: 3,
      xp: 200,
      stunTurns: 0,
      isBoss: true,
    })
  }

  // Spawn regular monsters across non-spawn rooms
  const pool = MONSTER_TABLE.filter((m) => floor >= m.minFloor && floor <= m.maxFloor)
  const monsterCount = 4 + floor
  let mIdx = 0

  for (let attempt = 0; attempt < 80 && monsters.length < monsterCount + (floor === MAX_FLOOR ? 1 : 0); attempt++) {
    const room = rooms[randInt(rng, 1, rooms.length - 1)]
    const mx = randInt(rng, room.x, room.x + room.w - 1)
    const my = randInt(rng, room.y, room.y + room.h - 1)
    const key = `${mx},${my}`
    if (occupied.has(key) || grid[my][mx] !== 'floor') continue
    if (Math.hypot(mx - spawn[0], my - spawn[1]) < 3) continue

    const bp = pool[randInt(rng, 0, pool.length - 1)]
    occupied.add(key)
    monsters.push({
      id: `m-${floor}-${mIdx++}`,
      kind: bp.kind,
      name: bp.name,
      glyph: bp.glyph,
      color: bp.color,
      x: mx,
      y: my,
      hp: bp.hp + Math.floor((floor - bp.minFloor) * 2),
      maxHp: bp.hp + Math.floor((floor - bp.minFloor) * 2),
      atk: bp.atk,
      def: bp.def,
      xp: bp.xp,
      stunTurns: 0,
    })
  }

  // Spawn loot items (guaranteed 1 potion + 1 gear piece + gold/scrolls)
  const floorIdx = Math.min(WEAPON_BY_FLOOR.length - 1, floor - 1)
  const desiredItems: Omit<GroundItem, 'id' | 'x' | 'y'>[] = [
    { kind: 'potion', name: 'Crimson Potion', glyph: '!', value: 14 },
    rng() < 0.5
      ? { kind: 'weapon', name: WEAPON_BY_FLOOR[floorIdx].name, glyph: '†', value: WEAPON_BY_FLOOR[floorIdx].bonus }
      : { kind: 'armor', name: ARMOR_BY_FLOOR[floorIdx].name, glyph: '◈', value: ARMOR_BY_FLOOR[floorIdx].bonus },
    { kind: 'gold', name: 'Gold Pouch', glyph: '$', value: randInt(rng, 10, 22) + floor * 5 },
  ]
  if (rng() < 0.75) {
    desiredItems.push({ kind: 'scroll', name: 'Scroll of Embers', glyph: '?', value: 10 + floor * 2 })
  }
  if (rng() < 0.55) {
    desiredItems.push({ kind: 'potion', name: 'Crimson Potion', glyph: '!', value: 14 })
  }

  let itemIdx = 0
  for (const spec of desiredItems) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const room = rooms[randInt(rng, 0, rooms.length - 1)]
      const ix = randInt(rng, room.x, room.x + room.w - 1)
      const iy = randInt(rng, room.y, room.y + room.h - 1)
      const key = `${ix},${iy}`
      if (occupied.has(key) || grid[iy][ix] !== 'floor') continue
      occupied.add(key)
      items.push({
        id: `it-${floor}-${itemIdx++}`,
        x: ix,
        y: iy,
        ...spec,
      })
      break
    }
  }

  return { grid, spawn, goal, monsters, items }
}
