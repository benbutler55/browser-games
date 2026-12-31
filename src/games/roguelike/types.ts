export const GRID_WIDTH = 15
export const GRID_HEIGHT = 15
export const MAX_FLOOR = 5

export type TileKind = 'wall' | 'floor' | 'stairs' | 'shrine'

export type HeroClassId = 'knight' | 'rogue' | 'pyromancer'

export interface HeroClassDef {
  id: HeroClassId
  name: string
  glyph: string
  tagline: string
  hp: number
  atk: number
  def: number
  critChance: number
  startingPotions: number
  startingScrolls: number
  abilityName: string
  abilityDesc: string
  abilityCooldown: number
}

export interface Player {
  classId: HeroClassId
  x: number
  y: number
  hp: number
  maxHp: number
  baseAtk: number
  baseDef: number
  weaponName: string
  weaponBonus: number
  armorName: string
  armorBonus: number
  level: number
  xp: number
  nextXp: number
  gold: number
  potions: number
  scrolls: number
  abilityCooldown: number
  shieldTurns: number
  kills: number
}

export interface Monster {
  id: string
  kind: string
  name: string
  glyph: string
  color: string
  x: number
  y: number
  hp: number
  maxHp: number
  atk: number
  def: number
  xp: number
  stunTurns: number
  isBoss?: boolean
}

export type GroundItemKind = 'potion' | 'scroll' | 'weapon' | 'armor' | 'gold'

export interface GroundItem {
  id: string
  x: number
  y: number
  kind: GroundItemKind
  name: string
  glyph: string
  value: number
}

export type RoguelikeEvent =
  | 'move'
  | 'hit'
  | 'kill'
  | 'pickup'
  | 'levelup'
  | 'descend'
  | 'hurt'
  | 'ability'
  | 'victory'
  | 'dead'

export interface RoguelikeState {
  phase: 'select' | 'playing' | 'victory' | 'dead'
  seed: number
  floor: number
  grid: TileKind[][]
  visible: boolean[][]
  explored: boolean[][]
  player: Player
  monsters: Monster[]
  items: GroundItem[]
  turn: number
  score: number
  log: string[]
  lastEvent: RoguelikeEvent | null
}

export interface RunRecord {
  id: string
  date: string
  classId: HeroClassId
  floor: number
  level: number
  kills: number
  score: number
  outcome: 'victory' | 'dead'
}

export type TurnAction =
  | { type: 'move'; dx: number; dy: number }
  | { type: 'wait' }
  | { type: 'potion' }
  | { type: 'scroll' }
  | { type: 'ability' }
  | { type: 'descend' }

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  knight: {
    id: 'knight',
    name: 'Iron Knight',
    glyph: '🛡️',
    tagline: 'High HP & armor. Shrugs off blows and stuns dangerous foes.',
    hp: 34,
    atk: 6,
    def: 2,
    critChance: 0.1,
    startingPotions: 2,
    startingScrolls: 0,
    abilityName: 'Shield Bash',
    abilityDesc: 'Slam an adjacent foe for 2× ATK + 2-turn Stun (or fortify +3 DEF for 2 turns).',
    abilityCooldown: 4,
  },
  rogue: {
    id: 'rogue',
    name: 'Ash Rogue',
    glyph: '🗡️',
    tagline: 'Lethal striker with 28% critical hits and evasive footwork.',
    hp: 25,
    atk: 7,
    def: 1,
    critChance: 0.28,
    startingPotions: 2,
    startingScrolls: 1,
    abilityName: 'Shadow Strike',
    abilityDesc: 'Backstab an adjacent foe for 2.2× ATK and gain 1-turn Evasion.',
    abilityCooldown: 4,
  },
  pyromancer: {
    id: 'pyromancer',
    name: 'Ember Pyromancer',
    glyph: '🔥',
    tagline: 'Fragile mystic who melts whole rooms with fire magic.',
    hp: 23,
    atk: 5,
    def: 1,
    critChance: 0.12,
    startingPotions: 1,
    startingScrolls: 2,
    abilityName: 'Cinder Nova',
    abilityDesc: 'Blast all visible enemies within 3 tiles for heavy fire damage.',
    abilityCooldown: 4,
  },
}
