import { describe, expect, it } from 'vitest'
import { IRONHOLLOW_BOOK } from './adventures/ironhollow'
import { createSeededRng } from './dice'
import {
  chooseOption,
  eatProvision,
  resolveCombatRound,
  restoreBookmark,
  rollHeroStats,
  saveBookmark,
  startAdventure,
  submitRiddleAnswer,
  applyCombatLuck,
  activateInventoryItem,
} from './engine'

function fixedRng(values: number[]) {
  let i = 0
  return () => {
    const val = values[i % values.length]
    i++
    // Map die face 1..6 into [0,1)
    return (val - 0.5) / 6
  }
}

describe('gamebook engine', () => {
  it('rolls hero stats within authentic Fighting Fantasy ranges', () => {
    const rng = createSeededRng(42)
    const arch = IRONHOLLOW_BOOK.archetypes[0] // sellsword (+1 skill)
    const { stats } = rollHeroStats(arch, rng)
    expect(stats.skill).toBeGreaterThanOrEqual(8)
    expect(stats.skill).toBeLessThanOrEqual(13)
    expect(stats.stamina).toBeGreaterThanOrEqual(14)
    expect(stats.stamina).toBeLessThanOrEqual(24)
    expect(stats.luck).toBeGreaterThanOrEqual(7)
    expect(stats.luck).toBeLessThanOrEqual(12)
  })

  it('resolves combat rounds, Test Your Luck, and victory loot deterministically', () => {
    const stats = { skill: 10, maxSkill: 10, stamina: 20, maxStamina: 20, luck: 10, maxLuck: 10 }
    let state = startAdventure(IRONHOLLOW_BOOK, 'Aria', 'sellsword', 'standard', stats)
    // Go to §2 Pilgrim Gatehouse -> §5 Gate-Goblin (skill 6, stamina 6)
    state = chooseOption(IRONHOLLOW_BOOK, state, IRONHOLLOW_BOOK.sections['1'].choices[0])
    state = chooseOption(IRONHOLLOW_BOOK, state, IRONHOLLOW_BOOK.sections['2'].choices[1])
    expect(state.combat).not.toBeNull()
    expect(state.combat!.enemy.id).toBe('gate_goblin')

    // Hero rolls 5+5 (+10+1=21), Enemy rolls 2+2 (+6=10) -> Hero deals 2 dmg (enemy 6 -> 4)
    state = resolveCombatRound(IRONHOLLOW_BOOK, state, fixedRng([5, 5, 2, 2]))
    expect(state.combat!.enemyStamina).toBe(4)
    expect(state.combat!.pendingLuck?.context).toBe('hero_hit')

    // Test Your Luck: roll 3+3 = 6 <= 10 -> lucky! +2 extra damage (enemy 4 -> 2), luck 10 -> 9
    state = applyCombatLuck(IRONHOLLOW_BOOK, state, fixedRng([3, 3]))
    expect(state.combat!.enemyStamina).toBe(2)
    expect(state.stats.luck).toBe(9)

    // Next round kills goblin -> victory + 5 gold loot
    const goldBefore = state.gold
    state = resolveCombatRound(IRONHOLLOW_BOOK, state, fixedRng([6, 5, 1, 1]))
    expect(state.combat!.victory).toBe(true)
    expect(state.gold).toBe(goldBefore + 5)
    expect(state.defeatedEnemies).toContain('gate_goblin')
  })

  it('eats provisions to heal stamina up to maxStamina', () => {
    const stats = { skill: 9, maxSkill: 9, stamina: 12, maxStamina: 20, luck: 9, maxLuck: 9 }
    const state = startAdventure(IRONHOLLOW_BOOK, 'Aria', 'scout', 'standard', stats)
    const healed = eatProvision(state)
    expect(healed.stats.stamina).toBe(16)
    expect(healed.provisions).toBe(state.provisions - 1)
  })

  it('uses Sunburst Vial in combat to deal 4 immediate damage', () => {
    const stats = { skill: 9, maxSkill: 9, stamina: 20, maxStamina: 20, luck: 9, maxLuck: 9 }
    let state = startAdventure(IRONHOLLOW_BOOK, 'Kael', 'arcanist', 'standard', stats)
    state = chooseOption(IRONHOLLOW_BOOK, state, IRONHOLLOW_BOOK.sections['1'].choices[0])
    state = chooseOption(IRONHOLLOW_BOOK, state, IRONHOLLOW_BOOK.sections['2'].choices[1])
    expect(state.combat!.enemyStamina).toBe(6)

    state = activateInventoryItem(IRONHOLLOW_BOOK, state, 'sunburst_vial')
    expect(state.combat!.enemyStamina).toBe(2)
    expect(state.inventory).not.toContain('sunburst_vial')
  })

  it('saves and restores a ribbon bookmark in Standard mode', () => {
    const stats = { skill: 9, maxSkill: 9, stamina: 20, maxStamina: 20, luck: 9, maxLuck: 9 }
    let state = startAdventure(IRONHOLLOW_BOOK, 'Rowan', 'sellsword', 'standard', stats)
    state = saveBookmark(state)
    expect(state.bookmark?.sectionId).toBe('1')

    state = chooseOption(IRONHOLLOW_BOOK, state, IRONHOLLOW_BOOK.sections['1'].choices[0])
    expect(state.currentSectionId).toBe('2')

    state = restoreBookmark(state)
    expect(state.currentSectionId).toBe('1')
  })

  it('solves the Iron Riddle in §30 and grants Dawnfire Greatsword in §37', () => {
    const stats = { skill: 9, maxSkill: 9, stamina: 20, maxStamina: 20, luck: 9, maxLuck: 9 }
    const base = startAdventure(IRONHOLLOW_BOOK, 'Rowan', 'sellsword', 'standard', stats)
    const atRiddle = { ...base, currentSectionId: '30' }

    const wrong = submitRiddleAnswer(IRONHOLLOW_BOOK, atRiddle, 'river')
    expect(wrong.correct).toBe(false)
    expect(wrong.state.currentSectionId).toBe('30')

    const right = submitRiddleAnswer(IRONHOLLOW_BOOK, atRiddle, 'Map')
    expect(right.correct).toBe(true)
    expect(right.state.currentSectionId).toBe('37')
    expect(right.state.inventory).toContain('dawnfire_sword')
  })
})
