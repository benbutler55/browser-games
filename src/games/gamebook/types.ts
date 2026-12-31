export type StatKey = 'skill' | 'stamina' | 'luck'

export interface HeroStats {
  skill: number
  maxSkill: number
  stamina: number
  maxStamina: number
  luck: number
  maxLuck: number
}

export interface Archetype {
  id: string
  name: string
  tagline: string
  skillBonus: number
  staminaBonus: number
  luckBonus: number
  startingGold: number
  startingProvisions: number
  startingItems: string[]
}

export interface ItemDef {
  id: string
  name: string
  description: string
  kind: 'weapon' | 'armor' | 'consumable' | 'key' | 'relic'
  attackBonus?: number
  damageReduction?: number
  staminaRestore?: number
  luckRestore?: number
  usableInCombat?: boolean
  combatDamage?: number
}

export interface EnemyDef {
  id: string
  name: string
  skill: number
  stamina: number
  description: string
  fleeable?: boolean
  fleeTarget?: string
  lootGold?: number
  lootItem?: string
  weaknessItem?: string
  weaknessBonus?: number
}

export interface ChoiceCondition {
  requiresItem?: string
  forbidsItem?: string
  requiresFlag?: string
  forbidsFlag?: string
  minGold?: number
  minStat?: { stat: StatKey; value: number }
}

export interface Effect {
  staminaDelta?: number
  skillDelta?: number
  luckDelta?: number
  goldDelta?: number
  provisionsDelta?: number
  addItem?: string
  removeItem?: string
  setFlag?: string
  clearFlag?: string
  message?: string
}

export interface Choice {
  id: string
  label: string
  target: string
  condition?: ChoiceCondition
  costGold?: number
  effects?: Effect[]
  luckTest?: {
    passTarget: string
    failTarget: string
  }
  skillTest?: {
    passTarget: string
    failTarget: string
    modifier?: number
  }
}

export interface RiddleChallenge {
  prompt: string
  placeholder?: string
  hint?: string
  acceptedAnswers: string[]
  successTarget: string
  failTarget?: string
}

export interface EndingInfo {
  id: string
  title: string
  rank: 'secret' | 'victory' | 'cursed' | 'fallen'
  epilogue: string
}

export interface Section {
  id: string
  title: string
  location: string
  chapter: 1 | 2 | 3
  paragraphs: string[]
  effects?: Effect[]
  enemy?: EnemyDef
  victoryTarget?: string
  riddle?: RiddleChallenge
  choices: Choice[]
  ending?: EndingInfo
  mapPos: { x: number; y: number }
}

export interface AdventureBook {
  id: string
  title: string
  subtitle: string
  genre: string
  author: string
  blurb: string
  startSectionId: string
  archetypes: Archetype[]
  items: Record<string, ItemDef>
  sections: Record<string, Section>
}

export interface DiceRollRecord {
  label: string
  dice: number[]
  total: number
  outcome?: string
}

export interface CombatRoundResult {
  round: number
  heroDice: [number, number]
  heroTotal: number
  enemyDice: [number, number]
  enemyTotal: number
  winner: 'hero' | 'enemy' | 'tie'
  damage: number
  summary: string
}

export interface CombatState {
  enemy: EnemyDef
  enemyStamina: number
  enemyMaxStamina: number
  round: number
  lastRound: CombatRoundResult | null
  pendingLuck: {
    context: 'hero_hit' | 'enemy_hit'
    resolved: boolean
  } | null
  log: string[]
  victory: boolean
}

export interface BookmarkSnapshot {
  savedAt: string
  sectionId: string
  stats: HeroStats
  gold: number
  provisions: number
  inventory: string[]
  equippedWeaponId: string | null
  flags: string[]
  visitedSections: string[]
  appliedEffectSections: string[]
  traversedEdges: [string, string][]
  turns: number
  defeatedEnemies: string[]
}

export type PlayMode = 'standard' | 'ironman'

export interface GamebookState {
  bookId: string
  phase: 'title' | 'create' | 'playing' | 'ending'
  mode: PlayMode
  heroName: string
  archetypeId: string
  stats: HeroStats
  gold: number
  provisions: number
  inventory: string[]
  equippedWeaponId: string | null
  flags: string[]
  currentSectionId: string
  visitedSections: string[]
  appliedEffectSections: string[]
  traversedEdges: [string, string][]
  combat: CombatState | null
  lastDice: DiceRollRecord | null
  log: string[]
  bookmark: BookmarkSnapshot | null
  turns: number
  defeatedEnemies: string[]
  endingOverride?: EndingInfo
}

export interface SaveSlotEntry {
  slot: number
  savedAt: string
  bookTitle: string
  heroName: string
  sectionId: string
  sectionTitle: string
  stamina: number
  maxStamina: number
  state: GamebookState
}

export interface GamebookCodex {
  endingsByBook: Record<string, string[]>
  bestiaryByBook: Record<string, string[]>
}
