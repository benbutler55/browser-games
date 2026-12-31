import { roll2D6, rollD6, type Rng } from './dice'
import type {
  AdventureBook,
  Archetype,
  BookmarkSnapshot,
  Choice,
  ChoiceCondition,
  CombatState,
  Effect,
  EndingInfo,
  GamebookState,
  HeroStats,
  PlayMode,
} from './types'

export const FALLEN_ENDING: EndingInfo = {
  id: 'fallen',
  title: 'Fallen in the Spire',
  rank: 'fallen',
  epilogue:
    'Your lantern guttered and went dark beneath the iron vaults of Ironhollow. Another adventurer will one day step past your pack and wonder how far you came.',
}

export function rollHeroStats(
  archetype: Archetype,
  rng: Rng = Math.random,
): { stats: HeroStats; rolls: { skill: number; stamina: [number, number]; luck: number } } {
  const skillRoll = rollD6(rng)
  const staminaRolls = roll2D6(rng)
  const luckRoll = rollD6(rng)

  const skill = skillRoll + 6 + archetype.skillBonus
  const stamina = staminaRolls[0] + staminaRolls[1] + 12 + archetype.staminaBonus
  const luck = luckRoll + 6 + archetype.luckBonus

  return {
    stats: {
      skill,
      maxSkill: skill,
      stamina,
      maxStamina: stamina,
      luck,
      maxLuck: luck,
    },
    rolls: { skill: skillRoll, stamina: staminaRolls, luck: luckRoll },
  }
}

export function createInitialTitleState(book: AdventureBook): GamebookState {
  const firstArch = book.archetypes[0]
  return {
    bookId: book.id,
    phase: 'title',
    mode: 'standard',
    heroName: 'Rowan',
    archetypeId: firstArch.id,
    stats: { skill: 9, maxSkill: 9, stamina: 19, maxStamina: 19, luck: 9, maxLuck: 9 },
    gold: firstArch.startingGold,
    provisions: firstArch.startingProvisions,
    inventory: [...firstArch.startingItems],
    equippedWeaponId: null,
    flags: [],
    currentSectionId: book.startSectionId,
    visitedSections: [],
    appliedEffectSections: [],
    traversedEdges: [],
    combat: null,
    lastDice: null,
    log: [],
    bookmark: null,
    turns: 0,
    defeatedEnemies: [],
  }
}

function findBestStartingWeapon(book: AdventureBook, inventory: string[]): string | null {
  let bestId: string | null = null
  let bestBonus = -1
  for (const id of inventory) {
    const item = book.items[id]
    if (item && item.kind === 'weapon' && (item.attackBonus ?? 0) > bestBonus) {
      bestId = id
      bestBonus = item.attackBonus ?? 0
    }
  }
  return bestId
}

export function startAdventure(
  book: AdventureBook,
  heroName: string,
  archetypeId: string,
  mode: PlayMode,
  stats: HeroStats,
): GamebookState {
  const archetype = book.archetypes.find((a) => a.id === archetypeId) ?? book.archetypes[0]
  const inventory = [...archetype.startingItems]
  const equippedWeaponId = findBestStartingWeapon(book, inventory)

  const baseState: GamebookState = {
    bookId: book.id,
    phase: 'playing',
    mode,
    heroName: heroName.trim() || 'Rowan',
    archetypeId: archetype.id,
    stats: { ...stats },
    gold: archetype.startingGold,
    provisions: archetype.startingProvisions,
    inventory,
    equippedWeaponId,
    flags: [],
    currentSectionId: book.startSectionId,
    visitedSections: [],
    appliedEffectSections: [],
    traversedEdges: [],
    combat: null,
    lastDice: null,
    log: [`Entered ${book.title} as ${heroName.trim() || 'Rowan'} (${archetype.name}).`],
    bookmark: null,
    turns: 0,
    defeatedEnemies: [],
  }

  return enterSection(book, baseState, book.startSectionId)
}

export function getWeaponBonus(book: AdventureBook, state: GamebookState): number {
  if (!state.equippedWeaponId) return 0
  return book.items[state.equippedWeaponId]?.attackBonus ?? 0
}

export function getArmorReduction(book: AdventureBook, state: GamebookState): number {
  let reduction = 0
  for (const id of state.inventory) {
    const item = book.items[id]
    if (item?.kind === 'armor' && item.damageReduction) {
      reduction = Math.max(reduction, item.damageReduction)
    }
  }
  return reduction
}

export function applyEffects(
  book: AdventureBook,
  state: GamebookState,
  effects: Effect[],
): GamebookState {
  let stats = { ...state.stats }
  let gold = state.gold
  let provisions = state.provisions
  let inventory = [...state.inventory]
  let equippedWeaponId = state.equippedWeaponId
  let flags = [...state.flags]
  const log = [...state.log]

  for (const eff of effects) {
    if (eff.staminaDelta) {
      stats = {
        ...stats,
        stamina: Math.max(0, Math.min(stats.maxStamina, stats.stamina + eff.staminaDelta)),
      }
    }
    if (eff.skillDelta) {
      const nextSkill = Math.max(1, stats.skill + eff.skillDelta)
      stats = {
        ...stats,
        skill: Math.min(Math.max(stats.maxSkill, nextSkill), nextSkill),
        maxSkill: Math.max(stats.maxSkill, nextSkill),
      }
    }
    if (eff.luckDelta) {
      stats = {
        ...stats,
        luck: Math.max(0, Math.min(stats.maxLuck, stats.luck + eff.luckDelta)),
      }
    }
    if (eff.goldDelta) {
      gold = Math.max(0, gold + eff.goldDelta)
    }
    if (eff.provisionsDelta) {
      provisions = Math.max(0, provisions + eff.provisionsDelta)
    }
    if (eff.addItem && !inventory.includes(eff.addItem)) {
      inventory = [...inventory, eff.addItem]
      const added = book.items[eff.addItem]
      if (added?.kind === 'weapon') {
        const currentBonus = equippedWeaponId ? (book.items[equippedWeaponId]?.attackBonus ?? 0) : 0
        if ((added.attackBonus ?? 0) > currentBonus) {
          equippedWeaponId = added.id
        }
      }
    }
    if (eff.removeItem) {
      inventory = inventory.filter((id) => id !== eff.removeItem)
      if (equippedWeaponId === eff.removeItem) {
        equippedWeaponId = findBestStartingWeapon(book, inventory)
      }
    }
    if (eff.setFlag && !flags.includes(eff.setFlag)) {
      flags = [...flags, eff.setFlag]
    }
    if (eff.clearFlag) {
      flags = flags.filter((f) => f !== eff.clearFlag)
    }
    if (eff.message) {
      log.push(eff.message)
    }
  }

  return {
    ...state,
    stats,
    gold,
    provisions,
    inventory,
    equippedWeaponId,
    flags,
    log: log.slice(-40),
  }
}

export function evaluateCondition(
  book: AdventureBook,
  state: GamebookState,
  condition?: ChoiceCondition,
  costGold?: number,
): { met: boolean; reason?: string } {
  if (costGold && state.gold < costGold) {
    return { met: false, reason: `Needs ${costGold} gold` }
  }
  if (!condition) return { met: true }

  if (condition.requiresItem && !state.inventory.includes(condition.requiresItem)) {
    const itemName = book.items[condition.requiresItem]?.name ?? condition.requiresItem
    return { met: false, reason: `Requires ${itemName}` }
  }
  if (condition.forbidsItem && state.inventory.includes(condition.forbidsItem)) {
    return { met: false, reason: 'Already carried' }
  }
  if (condition.requiresFlag && !state.flags.includes(condition.requiresFlag)) {
    return { met: false, reason: 'Path undiscovered' }
  }
  if (condition.forbidsFlag && state.flags.includes(condition.forbidsFlag)) {
    return { met: false, reason: 'Already completed' }
  }
  if (condition.minGold !== undefined && state.gold < condition.minGold) {
    return { met: false, reason: `Needs ${condition.minGold} gold` }
  }
  if (condition.minStat) {
    const val = state.stats[condition.minStat.stat]
    if (val < condition.minStat.value) {
      return {
        met: false,
        reason: `Requires ${condition.minStat.stat.toUpperCase()} ${condition.minStat.value}+`,
      }
    }
  }

  return { met: true }
}

export function enterSection(
  book: AdventureBook,
  state: GamebookState,
  targetId: string,
  fromId?: string,
): GamebookState {
  const section = book.sections[targetId]
  if (!section) return state

  const visitedSections = state.visitedSections.includes(targetId)
    ? state.visitedSections
    : [...state.visitedSections, targetId]

  const traversedEdges: [string, string][] =
    fromId && !state.traversedEdges.some(([a, b]) => a === fromId && b === targetId)
      ? [...state.traversedEdges, [fromId, targetId]]
      : state.traversedEdges

  let next: GamebookState = {
    ...state,
    currentSectionId: targetId,
    visitedSections,
    traversedEdges,
    combat: null,
    turns: state.turns + (fromId ? 1 : 0),
  }

  if (section.effects && section.effects.length > 0 && !state.appliedEffectSections.includes(targetId)) {
    next = applyEffects(book, next, section.effects)
    next = {
      ...next,
      appliedEffectSections: [...next.appliedEffectSections, targetId],
    }
  }

  // Check if stamina dropped to 0 from trap/effect
  if (next.stats.stamina <= 0 && !section.ending) {
    return {
      ...next,
      phase: 'ending',
      endingOverride: FALLEN_ENDING,
      log: [...next.log, 'Your STAMINA reached 0.'].slice(-40),
    }
  }

  // Start combat if section has an undefeated enemy
  if (section.enemy && !next.defeatedEnemies.includes(section.enemy.id)) {
    const enemy = section.enemy
    const combat: CombatState = {
      enemy,
      enemyStamina: enemy.stamina,
      enemyMaxStamina: enemy.stamina,
      round: 0,
      lastRound: null,
      pendingLuck: null,
      log: [`Encountered ${enemy.name} (SKILL ${enemy.skill}, STAMINA ${enemy.stamina}).`],
      victory: false,
    }
    next = { ...next, combat }
  }

  if (section.ending) {
    next = {
      ...next,
      phase: 'ending',
      endingOverride: section.ending,
    }
  }

  return next
}

export function chooseOption(
  book: AdventureBook,
  state: GamebookState,
  choice: Choice,
  rng: Rng = Math.random,
): GamebookState {
  if (state.phase !== 'playing') return state
  if (state.combat && !state.combat.victory) return state

  const check = evaluateCondition(book, state, choice.condition, choice.costGold)
  if (!check.met) return state

  let next = state
  if (choice.costGold) {
    next = {
      ...next,
      gold: Math.max(0, next.gold - choice.costGold),
      log: [...next.log, `Paid ${choice.costGold} gold.`].slice(-40),
    }
  }

  if (choice.effects && choice.effects.length > 0) {
    next = applyEffects(book, next, choice.effects)
  }

  if (next.stats.stamina <= 0) {
    return {
      ...next,
      phase: 'ending',
      endingOverride: FALLEN_ENDING,
    }
  }

  const fromId = state.currentSectionId

  if (choice.luckTest) {
    const dice = roll2D6(rng)
    const total = dice[0] + dice[1]
    const lucky = total <= next.stats.luck
    const nextLuck = Math.max(0, next.stats.luck - 1)
    next = {
      ...next,
      stats: { ...next.stats, luck: nextLuck },
      lastDice: {
        label: 'Test Your Luck',
        dice,
        total,
        outcome: lucky ? `Lucky! (${total} ≤ ${next.stats.luck})` : `Unlucky (${total} > ${next.stats.luck})`,
      },
      log: [
        ...next.log,
        `Test Your Luck: rolled ${total} vs ${next.stats.luck} → ${lucky ? 'LUCKY' : 'UNLUCKY'} (LUCK now ${nextLuck}).`,
      ].slice(-40),
    }
    return enterSection(book, next, lucky ? choice.luckTest.passTarget : choice.luckTest.failTarget, fromId)
  }

  if (choice.skillTest) {
    const dice = roll2D6(rng)
    const total = dice[0] + dice[1]
    const targetSkill = next.stats.skill + (choice.skillTest.modifier ?? 0)
    const passed = total <= targetSkill
    next = {
      ...next,
      lastDice: {
        label: 'Test Your Skill',
        dice,
        total,
        outcome: passed ? `Passed! (${total} ≤ ${targetSkill})` : `Failed (${total} > ${targetSkill})`,
      },
      log: [
        ...next.log,
        `Test Your Skill: rolled ${total} vs ${targetSkill} → ${passed ? 'PASSED' : 'FAILED'}.`,
      ].slice(-40),
    }
    return enterSection(book, next, passed ? choice.skillTest.passTarget : choice.skillTest.failTarget, fromId)
  }

  return enterSection(book, next, choice.target, fromId)
}

export function submitRiddleAnswer(
  book: AdventureBook,
  state: GamebookState,
  rawAnswer: string,
): { state: GamebookState; correct: boolean } {
  const section = book.sections[state.currentSectionId]
  if (!section?.riddle || state.phase !== 'playing') {
    return { state, correct: false }
  }

  const normalized = rawAnswer.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
  const matched = section.riddle.acceptedAnswers.some(
    (ans) => ans.toLowerCase().replace(/[^a-z0-9]/g, '') === normalized,
  )

  if (matched) {
    const next = {
      ...state,
      log: [...state.log, `Solved the riddle: "${rawAnswer.trim()}".`].slice(-40),
    }
    return {
      state: enterSection(book, next, section.riddle.successTarget, state.currentSectionId),
      correct: true,
    }
  }

  if (section.riddle.failTarget) {
    const next = {
      ...state,
      log: [...state.log, `Wrong answer: "${rawAnswer.trim()}".`].slice(-40),
    }
    return {
      state: enterSection(book, next, section.riddle.failTarget, state.currentSectionId),
      correct: false,
    }
  }

  return {
    state: {
      ...state,
      log: [...state.log, `"${rawAnswer.trim()}" echoes unanswered in the chamber.`].slice(-40),
    },
    correct: false,
  }
}

function finalizeCombatVictory(book: AdventureBook, state: GamebookState, combat: CombatState): GamebookState {
  const enemy = combat.enemy
  let next: GamebookState = {
    ...state,
    defeatedEnemies: state.defeatedEnemies.includes(enemy.id)
      ? state.defeatedEnemies
      : [...state.defeatedEnemies, enemy.id],
    combat: {
      ...combat,
      enemyStamina: 0,
      pendingLuck: null,
      victory: true,
      log: [...combat.log, `${enemy.name} is defeated!`],
    },
    log: [...state.log, `Defeated ${enemy.name}.`].slice(-40),
  }

  const lootEffects: Effect[] = []
  if (enemy.lootGold) {
    lootEffects.push({ goldDelta: enemy.lootGold, message: `Claimed ${enemy.lootGold} gold.` })
  }
  if (enemy.lootItem) {
    const itemName = book.items[enemy.lootItem]?.name ?? enemy.lootItem
    lootEffects.push({ addItem: enemy.lootItem, message: `Found ${itemName}.` })
  }
  if (lootEffects.length > 0) {
    next = applyEffects(book, next, lootEffects)
  }
  return next
}

export function resolveCombatRound(
  book: AdventureBook,
  state: GamebookState,
  rng: Rng = Math.random,
): GamebookState {
  if (!state.combat || state.combat.victory || state.phase !== 'playing') return state

  const combat = state.combat
  const heroDice = roll2D6(rng)
  const enemyDice = roll2D6(rng)

  const weaponBonus = getWeaponBonus(book, state)
  const weaknessBonus =
    combat.enemy.weaknessItem && state.inventory.includes(combat.enemy.weaknessItem)
      ? (combat.enemy.weaknessBonus ?? 2)
      : 0

  const heroTotal = heroDice[0] + heroDice[1] + state.stats.skill + weaponBonus + weaknessBonus
  const enemyTotal = enemyDice[0] + enemyDice[1] + combat.enemy.skill
  const round = combat.round + 1

  if (heroTotal === enemyTotal) {
    const summary = `Round ${round}: Clash! (${heroTotal} vs ${enemyTotal}) — blows parried.`
    return {
      ...state,
      lastDice: { label: 'Combat Round', dice: [...heroDice], total: heroTotal, outcome: 'Parried!' },
      combat: {
        ...combat,
        round,
        lastRound: {
          round,
          heroDice,
          heroTotal,
          enemyDice,
          enemyTotal,
          winner: 'tie',
          damage: 0,
          summary,
        },
        pendingLuck: null,
        log: [...combat.log, summary].slice(-16),
      },
    }
  }

  if (heroTotal > enemyTotal) {
    const damage = 2
    const nextEnemyStamina = Math.max(0, combat.enemyStamina - damage)
    const summary = `Round ${round}: You strike (${heroTotal} vs ${enemyTotal}) for ${damage} STAMINA!`
    const updatedCombat: CombatState = {
      ...combat,
      round,
      enemyStamina: nextEnemyStamina,
      lastRound: {
        round,
        heroDice,
        heroTotal,
        enemyDice,
        enemyTotal,
        winner: 'hero',
        damage,
        summary,
      },
      pendingLuck: nextEnemyStamina > 0 && state.stats.luck > 0
        ? { context: 'hero_hit', resolved: false }
        : null,
      log: [...combat.log, summary].slice(-16),
    }

    const updatedState: GamebookState = {
      ...state,
      lastDice: { label: 'Your Attack', dice: [...heroDice], total: heroTotal, outcome: `Hit! (-${damage})` },
      combat: updatedCombat,
    }

    if (nextEnemyStamina <= 0) {
      return finalizeCombatVictory(book, updatedState, updatedCombat)
    }
    return updatedState
  }

  // Enemy wins the round
  const armor = getArmorReduction(book, state)
  const damage = Math.max(1, 2 - armor)
  const nextHeroStamina = Math.max(0, state.stats.stamina - damage)
  const summary = `Round ${round}: ${combat.enemy.name} hits (${enemyTotal} vs ${heroTotal}) for ${damage} STAMINA!`

  const updatedCombat: CombatState = {
    ...combat,
    round,
    lastRound: {
      round,
      heroDice,
      heroTotal,
      enemyDice,
      enemyTotal,
      winner: 'enemy',
      damage,
      summary,
    },
    pendingLuck: state.stats.luck > 0 ? { context: 'enemy_hit', resolved: false } : null,
    log: [...combat.log, summary].slice(-16),
  }

  if (nextHeroStamina <= 0) {
    return {
      ...state,
      stats: { ...state.stats, stamina: 0 },
      lastDice: { label: 'Combat Roll', dice: [...heroDice], total: heroTotal, outcome: 'Struck down' },
      combat: { ...updatedCombat, pendingLuck: null },
      phase: 'ending',
      endingOverride: FALLEN_ENDING,
      log: [...state.log, `Fell in combat against ${combat.enemy.name}.`].slice(-40),
    }
  }

  return {
    ...state,
    stats: { ...state.stats, stamina: nextHeroStamina },
    lastDice: { label: 'Combat Roll', dice: [...heroDice], total: heroTotal, outcome: `Wounded (-${damage})` },
    combat: updatedCombat,
  }
}

export function applyCombatLuck(
  book: AdventureBook,
  state: GamebookState,
  rng: Rng = Math.random,
): GamebookState {
  if (!state.combat || !state.combat.pendingLuck || state.combat.pendingLuck.resolved) {
    return state
  }
  if (state.stats.luck <= 0) return state

  const dice = roll2D6(rng)
  const total = dice[0] + dice[1]
  const lucky = total <= state.stats.luck
  const nextLuck = Math.max(0, state.stats.luck - 1)
  const context = state.combat.pendingLuck.context

  if (context === 'hero_hit') {
    if (lucky) {
      // Deal +2 extra damage
      const nextEnemyStamina = Math.max(0, state.combat.enemyStamina - 2)
      const msg = `Lucky strike! (${total} ≤ ${state.stats.luck}) +2 extra damage!`
      const nextCombat: CombatState = {
        ...state.combat,
        enemyStamina: nextEnemyStamina,
        pendingLuck: { context, resolved: true },
        log: [...state.combat.log, msg].slice(-16),
      }
      const nextState: GamebookState = {
        ...state,
        stats: { ...state.stats, luck: nextLuck },
        lastDice: { label: 'Combat Luck', dice, total, outcome: 'Lucky! +2 dmg' },
        combat: nextCombat,
      }
      if (nextEnemyStamina <= 0) {
        return finalizeCombatVictory(book, nextState, nextCombat)
      }
      return nextState
    } else {
      // Glancing blow: restore 1 enemy stamina
      const nextEnemyStamina = Math.min(state.combat.enemyMaxStamina, state.combat.enemyStamina + 1)
      const msg = `Unlucky! (${total} > ${state.stats.luck}) The blow was only a graze (+1 enemy STAMINA).`
      return {
        ...state,
        stats: { ...state.stats, luck: nextLuck },
        lastDice: { label: 'Combat Luck', dice, total, outcome: 'Unlucky (-1 dmg)' },
        combat: {
          ...state.combat,
          enemyStamina: nextEnemyStamina,
          pendingLuck: { context, resolved: true },
          log: [...state.combat.log, msg].slice(-16),
        },
      }
    }
  }

  // context === 'enemy_hit'
  if (lucky) {
    // Reduce damage taken by 1 (restore 1 STAMINA)
    const restored = Math.min(state.stats.maxStamina, state.stats.stamina + 1)
    const msg = `Lucky dodge! (${total} ≤ ${state.stats.luck}) Reduced wound by 1 STAMINA.`
    return {
      ...state,
      stats: { ...state.stats, stamina: restored, luck: nextLuck },
      lastDice: { label: 'Combat Luck', dice, total, outcome: 'Lucky! +1 STAMINA' },
      combat: {
        ...state.combat,
        pendingLuck: { context, resolved: true },
        log: [...state.combat.log, msg].slice(-16),
      },
    }
  } else {
    // Worse wound: take 1 extra damage
    const nextStamina = Math.max(0, state.stats.stamina - 1)
    const msg = `Unlucky! (${total} > ${state.stats.luck}) The wound is deeper (-1 extra STAMINA).`
    const nextCombat: CombatState = {
      ...state.combat,
      pendingLuck: { context, resolved: true },
      log: [...state.combat.log, msg].slice(-16),
    }
    if (nextStamina <= 0) {
      return {
        ...state,
        stats: { ...state.stats, stamina: 0, luck: nextLuck },
        lastDice: { label: 'Combat Luck', dice, total, outcome: 'Fatal wound' },
        combat: nextCombat,
        phase: 'ending',
        endingOverride: FALLEN_ENDING,
      }
    }
    return {
      ...state,
      stats: { ...state.stats, stamina: nextStamina, luck: nextLuck },
      lastDice: { label: 'Combat Luck', dice, total, outcome: 'Unlucky (-1 STAMINA)' },
      combat: nextCombat,
    }
  }
}

export function continueAfterCombatVictory(book: AdventureBook, state: GamebookState): GamebookState {
  if (!state.combat?.victory) return state
  const section = book.sections[state.currentSectionId]
  if (section?.victoryTarget) {
    return enterSection(book, { ...state, combat: null }, section.victoryTarget, state.currentSectionId)
  }
  return { ...state, combat: null }
}

export function fleeCombat(book: AdventureBook, state: GamebookState): GamebookState {
  if (!state.combat || state.combat.victory) return state
  const { enemy } = state.combat
  if (!enemy.fleeable || !enemy.fleeTarget) return state

  const nextStamina = Math.max(0, state.stats.stamina - 2)
  if (nextStamina <= 0) {
    return {
      ...state,
      stats: { ...state.stats, stamina: 0 },
      combat: null,
      phase: 'ending',
      endingOverride: FALLEN_ENDING,
      log: [...state.log, `Struck down while fleeing ${enemy.name}.`].slice(-40),
    }
  }

  const next: GamebookState = {
    ...state,
    stats: { ...state.stats, stamina: nextStamina },
    combat: null,
    log: [...state.log, `Fled from ${enemy.name} (-2 STAMINA parting blow).`].slice(-40),
  }
  return enterSection(book, next, enemy.fleeTarget, state.currentSectionId)
}

export function eatProvision(state: GamebookState): GamebookState {
  if (state.phase !== 'playing') return state
  if (state.combat && !state.combat.victory) return state
  if (state.provisions <= 0 || state.stats.stamina >= state.stats.maxStamina) return state

  const healed = Math.min(state.stats.maxStamina, state.stats.stamina + 4)
  return {
    ...state,
    provisions: state.provisions - 1,
    stats: { ...state.stats, stamina: healed },
    log: [...state.log, `Ate a Provision (+${healed - state.stats.stamina} STAMINA).`].slice(-40),
  }
}

export function activateInventoryItem(
  book: AdventureBook,
  state: GamebookState,
  itemId: string,
): GamebookState {
  if (state.phase !== 'playing' || !state.inventory.includes(itemId)) return state
  const item = book.items[itemId]
  if (!item) return state

  if (item.kind === 'weapon') {
    return {
      ...state,
      equippedWeaponId: itemId,
      log: [...state.log, `Equipped ${item.name}.`].slice(-40),
    }
  }

  const inActiveCombat = Boolean(state.combat && !state.combat.victory)

  if (item.kind === 'consumable') {
    if (inActiveCombat && !item.usableInCombat) return state

    let next: GamebookState = {
      ...state,
      inventory: state.inventory.filter((id) => id !== itemId),
    }

    if (item.staminaRestore) {
      const healed = Math.min(next.stats.maxStamina, next.stats.stamina + item.staminaRestore)
      next = {
        ...next,
        stats: { ...next.stats, stamina: healed },
        log: [...next.log, `Used ${item.name} (+${healed - state.stats.stamina} STAMINA).`].slice(-40),
      }
    }

    if (item.luckRestore) {
      const lucked = Math.min(next.stats.maxLuck, next.stats.luck + item.luckRestore)
      next = {
        ...next,
        stats: { ...next.stats, luck: lucked },
        log: [...next.log, `Used ${item.name} (+${lucked - state.stats.luck} LUCK).`].slice(-40),
      }
    }

    if (item.combatDamage && next.combat && !next.combat.victory) {
      const dmg = item.combatDamage
      const rem = Math.max(0, next.combat.enemyStamina - dmg)
      const nextCombat: CombatState = {
        ...next.combat,
        enemyStamina: rem,
        log: [...next.combat.log, `Used ${item.name}! Dealt ${dmg} damage to ${next.combat.enemy.name}!`].slice(-16),
      }
      next = { ...next, combat: nextCombat }
      if (rem <= 0) {
        return finalizeCombatVictory(book, next, nextCombat)
      }
    }

    return next
  }

  return state
}

export function saveBookmark(state: GamebookState): GamebookState {
  if (state.mode === 'ironman' || state.phase !== 'playing') return state
  if (state.combat && !state.combat.victory) return state

  const bookmark: BookmarkSnapshot = {
    savedAt: new Date().toISOString(),
    sectionId: state.currentSectionId,
    stats: { ...state.stats },
    gold: state.gold,
    provisions: state.provisions,
    inventory: [...state.inventory],
    equippedWeaponId: state.equippedWeaponId,
    flags: [...state.flags],
    visitedSections: [...state.visitedSections],
    appliedEffectSections: [...state.appliedEffectSections],
    traversedEdges: state.traversedEdges.map(([a, b]) => [a, b]),
    turns: state.turns,
    defeatedEnemies: [...state.defeatedEnemies],
  }

  return {
    ...state,
    bookmark,
    log: [...state.log, `Placed ribbon bookmark at §${state.currentSectionId}.`].slice(-40),
  }
}

export function restoreBookmark(state: GamebookState): GamebookState {
  if (!state.bookmark || state.mode === 'ironman') return state
  const bm = state.bookmark
  return {
    ...state,
    phase: 'playing',
    currentSectionId: bm.sectionId,
    stats: { ...bm.stats },
    gold: bm.gold,
    provisions: bm.provisions,
    inventory: [...bm.inventory],
    equippedWeaponId: bm.equippedWeaponId,
    flags: [...bm.flags],
    visitedSections: [...bm.visitedSections],
    appliedEffectSections: [...bm.appliedEffectSections],
    traversedEdges: bm.traversedEdges.map(([a, b]) => [a, b]),
    turns: bm.turns,
    defeatedEnemies: [...bm.defeatedEnemies],
    combat: null,
    endingOverride: undefined,
    log: [...state.log, `Returned to ribbon bookmark at §${bm.sectionId}.`].slice(-40),
  }
}

export interface BookValidationResult {
  valid: boolean
  errors: string[]
  totalSections: number
  reachableIds: string[]
  unreachableIds: string[]
  endingIds: string[]
}

export function validateBookGraph(book: AdventureBook): BookValidationResult {
  const errors: string[] = []
  const ids = Object.keys(book.sections)

  if (!book.sections[book.startSectionId]) {
    errors.push(`Start section "${book.startSectionId}" does not exist.`)
  }

  const adj = new Map<string, string[]>()

  for (const id of ids) {
    const section = book.sections[id]
    const targets: string[] = []

    const register = (target: string | undefined, label: string) => {
      if (!target) return
      if (!book.sections[target]) {
        errors.push(`Section §${id} ${label} points to missing section "${target}".`)
      } else {
        targets.push(target)
      }
    }

    for (const choice of section.choices) {
      if (choice.luckTest) {
        register(choice.luckTest.passTarget, `choice "${choice.id}" luck pass`)
        register(choice.luckTest.failTarget, `choice "${choice.id}" luck fail`)
      } else if (choice.skillTest) {
        register(choice.skillTest.passTarget, `choice "${choice.id}" skill pass`)
        register(choice.skillTest.failTarget, `choice "${choice.id}" skill fail`)
      } else {
        register(choice.target, `choice "${choice.id}"`)
      }
    }

    if (section.victoryTarget) register(section.victoryTarget, 'victoryTarget')
    if (section.enemy?.fleeTarget) register(section.enemy.fleeTarget, 'fleeTarget')
    if (section.riddle) {
      register(section.riddle.successTarget, 'riddle successTarget')
      if (section.riddle.failTarget) register(section.riddle.failTarget, 'riddle failTarget')
    }

    if (!section.ending && targets.length === 0) {
      errors.push(`Non-ending section §${id} ("${section.title}") has no outgoing edges.`)
    }

    adj.set(id, targets)
  }

  const visited = new Set<string>()
  const queue: string[] = book.sections[book.startSectionId] ? [book.startSectionId] : []
  while (queue.length > 0) {
    const cur = queue.shift()!
    if (visited.has(cur)) continue
    visited.add(cur)
    for (const nxt of adj.get(cur) ?? []) {
      if (!visited.has(nxt)) queue.push(nxt)
    }
  }

  const unreachableIds = ids.filter((id) => !visited.has(id))
  if (unreachableIds.length > 0) {
    errors.push(`Unreachable sections: ${unreachableIds.join(', ')}`)
  }

  const endingIds = ids.filter((id) => Boolean(book.sections[id].ending))
  for (const eid of endingIds) {
    if (!visited.has(eid)) {
      errors.push(`Ending section §${eid} is not reachable from §${book.startSectionId}.`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    totalSections: ids.length,
    reachableIds: [...visited],
    unreachableIds,
    endingIds,
  }
}
