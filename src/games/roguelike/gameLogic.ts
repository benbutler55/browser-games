import { createRng, generateFloor, type Rng } from './dungeonGen'
import { computeFov, hasLineOfSight } from './fov'
import {
  GRID_HEIGHT,
  GRID_WIDTH,
  HERO_CLASSES,
  MAX_FLOOR,
  type GroundItem,
  type HeroClassId,
  type Monster,
  type Player,
  type RoguelikeEvent,
  type RoguelikeState,
  type TurnAction,
} from './types'

export function getPlayerAttack(player: Player): number {
  return player.baseAtk + player.weaponBonus
}

export function getPlayerDefense(player: Player): number {
  return player.baseDef + player.armorBonus + (player.shieldTurns > 0 ? 3 : 0)
}

export function calculateScore(
  floor: number,
  player: Player,
  victory: boolean,
): number {
  return (
    floor * 250 +
    player.kills * 45 +
    player.gold * 4 +
    player.level * 120 +
    (victory ? 1000 : 0)
  )
}

export function createSelectState(): RoguelikeState {
  const dummy = createRun('knight', 101)
  return { ...dummy, phase: 'select' }
}

export function createRun(
  classId: HeroClassId,
  seed: number = Date.now() & 0xfffffff,
): RoguelikeState {
  const cls = HERO_CLASSES[classId]
  const rng = createRng(seed)
  const generated = generateFloor(1, rng)

  const player: Player = {
    classId,
    x: generated.spawn[0],
    y: generated.spawn[1],
    hp: cls.hp,
    maxHp: cls.hp,
    baseAtk: cls.atk,
    baseDef: cls.def,
    weaponName: 'Rusty Blade',
    weaponBonus: 0,
    armorName: 'Travel Cloak',
    armorBonus: 0,
    level: 1,
    xp: 0,
    nextXp: 35,
    gold: 0,
    potions: cls.startingPotions,
    scrolls: cls.startingScrolls,
    abilityCooldown: 0,
    shieldTurns: 0,
    kills: 0,
  }

  const { visible, explored } = computeFov(generated.grid, player.x, player.y)

  return {
    phase: 'playing',
    seed,
    floor: 1,
    grid: generated.grid,
    visible,
    explored,
    player,
    monsters: generated.monsters,
    items: generated.items,
    turn: 0,
    score: calculateScore(1, player, false),
    log: [
      `Descended into Floor 1 of the Crypt of Embers as ${cls.name}.`,
      'Find the stairs (>) on Floors 1–4 and defeat The Ashen Warden on Floor 5!',
    ],
    lastEvent: null,
  }
}

function grantXp(player: Player, amount: number, log: string[]): { player: Player; leveledUp: boolean } {
  const next = { ...player, xp: player.xp + amount, kills: player.kills + 1 }
  let leveledUp = false
  while (next.xp >= next.nextXp) {
    next.xp -= next.nextXp
    next.level += 1
    next.maxHp += 5
    next.hp = Math.min(next.maxHp, next.hp + 8)
    next.baseAtk += 1
    if (next.level % 2 === 0) next.baseDef += 1
    next.nextXp = Math.round(next.nextXp * 1.45)
    leveledUp = true
    log.push(`Level Up! Reached Lv.${next.level} (+5 Max HP, +1 ATK).`)
  }
  return { player: next, leveledUp }
}

function pickupItemAt(
  player: Player,
  items: GroundItem[],
  log: string[],
): { player: Player; items: GroundItem[]; picked: boolean } {
  const idx = items.findIndex((it) => it.x === player.x && it.y === player.y)
  if (idx === -1) return { player, items, picked: false }

  const item = items[idx]
  const nextItems = items.filter((_, i) => i !== idx)
  const nextPlayer = { ...player }

  if (item.kind === 'potion') {
    nextPlayer.potions += 1
    log.push(`Picked up ${item.name} (${nextPlayer.potions} held).`)
  } else if (item.kind === 'scroll') {
    nextPlayer.scrolls += 1
    log.push(`Picked up ${item.name} (${nextPlayer.scrolls} held).`)
  } else if (item.kind === 'gold') {
    nextPlayer.gold += item.value
    log.push(`Collected ${item.value} gold.`)
  } else if (item.kind === 'weapon') {
    if (item.value > nextPlayer.weaponBonus) {
      nextPlayer.weaponName = item.name
      nextPlayer.weaponBonus = item.value
      log.push(`Equipped ${item.name} (+${item.value} ATK)!`)
    } else {
      nextPlayer.gold += item.value * 4
      log.push(`Salvaged ${item.name} for ${item.value * 4} gold.`)
    }
  } else if (item.kind === 'armor') {
    if (item.value > nextPlayer.armorBonus) {
      nextPlayer.armorName = item.name
      nextPlayer.armorBonus = item.value
      log.push(`Equipped ${item.name} (+${item.value} DEF)!`)
    } else {
      nextPlayer.gold += item.value * 4
      log.push(`Salvaged ${item.name} for ${item.value * 4} gold.`)
    }
  }

  return { player: nextPlayer, items: nextItems, picked: true }
}

export function stepTurn(
  state: RoguelikeState,
  action: TurnAction,
  rng: Rng = Math.random,
): RoguelikeState {
  if (state.phase !== 'playing') return state

  let player = { ...state.player }
  let monsters = state.monsters.map((m) => ({ ...m }))
  let items = state.items.map((it) => ({ ...it }))
  const grid = state.grid.map((row) => [...row])
  const log = [...state.log]
  let event: RoguelikeEvent = 'move'
  let turnConsumed = false

  // Handle descend stairs
  if (action.type === 'descend') {
    if (grid[player.y][player.x] !== 'stairs' || state.floor >= MAX_FLOOR) {
      return state
    }
    const nextFloor = state.floor + 1
    const floorRng = createRng(state.seed + nextFloor * 7919)
    const generated = generateFloor(nextFloor, floorRng)
    player.x = generated.spawn[0]
    player.y = generated.spawn[1]
    player.hp = Math.min(player.maxHp, player.hp + 4)
    const { visible, explored } = computeFov(generated.grid, player.x, player.y)
    log.push(
      nextFloor === MAX_FLOOR
        ? `Descended to Floor ${nextFloor}: The Ashen Sanctum! The Ashen Warden awaits.`
        : `Descended to Floor ${nextFloor} (+4 HP breath of respite).`,
    )
    return {
      ...state,
      floor: nextFloor,
      grid: generated.grid,
      visible,
      explored,
      player,
      monsters: generated.monsters,
      items: generated.items,
      turn: state.turn + 1,
      score: calculateScore(nextFloor, player, false),
      log: log.slice(-14),
      lastEvent: 'descend',
    }
  }

  // Handle potion
  if (action.type === 'potion') {
    if (player.potions <= 0 || player.hp >= player.maxHp) return state
    player.potions -= 1
    const before = player.hp
    player.hp = Math.min(player.maxHp, player.hp + 14)
    log.push(`Drank Crimson Potion (+${player.hp - before} HP).`)
    event = 'pickup'
    turnConsumed = true
  }

  // Handle fire scroll
  if (action.type === 'scroll') {
    if (player.scrolls <= 0) return state
    const visibleTargets = monsters.filter((m) => state.visible[m.y]?.[m.x])
    if (visibleTargets.length === 0) {
      return { ...state, log: [...log, 'No visible enemies for Scroll of Embers.'].slice(-14) }
    }
    player.scrolls -= 1
    const dmg = 10 + state.floor * 2
    let killedBoss = false
    let leveledUp = false
    const surviving: Monster[] = []
    for (const m of monsters) {
      if (state.visible[m.y]?.[m.x]) {
        m.hp -= dmg
        if (m.hp <= 0) {
          log.push(`Scroll of Embers incinerates ${m.name}! (+${m.xp} XP)`)
          if (m.isBoss) killedBoss = true
          const res = grantXp(player, m.xp, log)
          player = res.player
          if (res.leveledUp) leveledUp = true
          continue
        } else {
          log.push(`Scroll of Embers scorches ${m.name} for ${dmg} dmg.`)
        }
      }
      surviving.push(m)
    }
    monsters = surviving
    if (killedBoss) {
      return {
        ...state,
        phase: 'victory',
        player,
        monsters,
        turn: state.turn + 1,
        score: calculateScore(state.floor, player, true),
        log: [...log, 'The Ashen Warden collapses! You conquered the Crypt of Embers!'].slice(-14),
        lastEvent: 'victory',
      }
    }
    event = leveledUp ? 'levelup' : 'ability'
    turnConsumed = true
  }

  // Handle class signature ability
  if (action.type === 'ability') {
    if (player.abilityCooldown > 0) return state
    const cls = HERO_CLASSES[player.classId]

    if (player.classId === 'pyromancer') {
      const targets = monsters.filter(
        (m) => state.visible[m.y]?.[m.x] && Math.hypot(m.x - player.x, m.y - player.y) <= 3.5,
      )
      if (targets.length === 0) {
        return { ...state, log: [...log, 'No enemies within Cinder Nova range (3 tiles).'].slice(-14) }
      }
      const dmg = 7 + player.level * 2 + player.weaponBonus
      let killedBoss = false
      let leveledUp = false
      const surviving: Monster[] = []
      for (const m of monsters) {
        if (state.visible[m.y]?.[m.x] && Math.hypot(m.x - player.x, m.y - player.y) <= 3.5) {
          m.hp -= dmg
          if (m.hp <= 0) {
            log.push(`Cinder Nova obliterates ${m.name}! (+${m.xp} XP)`)
            if (m.isBoss) killedBoss = true
            const res = grantXp(player, m.xp, log)
            player = res.player
            if (res.leveledUp) leveledUp = true
            continue
          } else {
            log.push(`Cinder Nova burns ${m.name} for ${dmg} dmg.`)
          }
        }
        surviving.push(m)
      }
      monsters = surviving
      player.abilityCooldown = cls.abilityCooldown
      if (killedBoss) {
        return {
          ...state,
          phase: 'victory',
          player,
          monsters,
          turn: state.turn + 1,
          score: calculateScore(state.floor, player, true),
          log: [...log, 'The Ashen Warden collapses! Victory!'].slice(-14),
          lastEvent: 'victory',
        }
      }
      event = leveledUp ? 'levelup' : 'ability'
      turnConsumed = true
    } else {
      // Knight Shield Bash or Rogue Shadow Strike -> hit nearest adjacent enemy
      const adjIdx = monsters.findIndex(
        (m) => Math.abs(m.x - player.x) + Math.abs(m.y - player.y) === 1,
      )
      if (adjIdx === -1) {
        if (player.classId === 'knight') {
          player.shieldTurns = 2
          player.abilityCooldown = cls.abilityCooldown
          log.push('Raised Iron Guard (+3 DEF for 2 turns).')
          event = 'ability'
          turnConsumed = true
        } else {
          return { ...state, log: [...log, 'Move adjacent to an enemy to use Shadow Strike.'].slice(-14) }
        }
      } else {
        const target = monsters[adjIdx]
        const mult = player.classId === 'rogue' ? 2.2 : 1.9
        const dmg = Math.max(2, Math.round(getPlayerAttack(player) * mult) - target.def)
        target.hp -= dmg
        player.abilityCooldown = cls.abilityCooldown
        if (player.classId === 'knight') {
          target.stunTurns = Math.max(target.stunTurns, 2)
          log.push(`Shield Bash slams ${target.name} for ${dmg} dmg and stuns it!`)
        } else {
          player.shieldTurns = 1
          log.push(`Shadow Strike pierces ${target.name} for ${dmg} dmg!`)
        }
        if (target.hp <= 0) {
          const boss = Boolean(target.isBoss)
          monsters = monsters.filter((_, i) => i !== adjIdx)
          const res = grantXp(player, target.xp, log)
          player = res.player
          log.push(`Slain ${target.name}! (+${target.xp} XP)`)
          if (boss) {
            return {
              ...state,
              phase: 'victory',
              player,
              monsters,
              turn: state.turn + 1,
              score: calculateScore(state.floor, player, true),
              log: [...log, 'The Ashen Warden falls! You conquered the Crypt of Embers!'].slice(-14),
              lastEvent: 'victory',
            }
          }
          event = res.leveledUp ? 'levelup' : 'kill'
        } else {
          event = 'ability'
        }
        turnConsumed = true
      }
    }
  }

  // Handle wait
  if (action.type === 'wait') {
    const seesEnemy = monsters.some((m) => state.visible[m.y]?.[m.x])
    if (!seesEnemy && player.hp < player.maxHp) {
      player.hp += 1
      log.push('Rested a moment (+1 HP).')
    } else {
      log.push('Waited cautiously.')
    }
    event = 'move'
    turnConsumed = true
  }

  // Handle move / bump-to-attack
  if (action.type === 'move') {
    const nx = player.x + action.dx
    const ny = player.y + action.dy
    if (nx < 0 || nx >= GRID_WIDTH || ny < 0 || ny >= GRID_HEIGHT) return state
    if (grid[ny][nx] === 'wall') return state

    const targetIdx = monsters.findIndex((m) => m.x === nx && m.y === ny)
    if (targetIdx !== -1) {
      const target = monsters[targetIdx]
      const cls = HERO_CLASSES[player.classId]
      const isCrit = rng() < cls.critChance
      const rawAtk = getPlayerAttack(player) + (isCrit ? Math.ceil(getPlayerAttack(player) * 0.5) : 0)
      const dmg = Math.max(1, rawAtk - target.def)
      target.hp -= dmg
      if (target.hp <= 0) {
        const boss = Boolean(target.isBoss)
        monsters = monsters.filter((_, i) => i !== targetIdx)
        const res = grantXp(player, target.xp, log)
        player = res.player
        log.push(
          `${isCrit ? 'CRIT! ' : ''}You slay ${target.name} for ${dmg} dmg (+${target.xp} XP).`,
        )
        if (boss) {
          return {
            ...state,
            phase: 'victory',
            player,
            monsters,
            turn: state.turn + 1,
            score: calculateScore(state.floor, player, true),
            log: [...log, 'The Ashen Warden falls! You conquered the Crypt of Embers!'].slice(-14),
            lastEvent: 'victory',
          }
        }
        event = res.leveledUp ? 'levelup' : 'kill'
      } else {
        log.push(`${isCrit ? 'CRIT! ' : ''}Hit ${target.name} for ${dmg} dmg (${target.hp}/${target.maxHp} HP).`)
        event = 'hit'
      }
      turnConsumed = true
    } else {
      player.x = nx
      player.y = ny
      turnConsumed = true

      // Healing shrine
      if (grid[ny][nx] === 'shrine') {
        grid[ny][nx] = 'floor'
        const before = player.hp
        player.hp = Math.min(player.maxHp, player.hp + 12)
        log.push(`Drank from an Ember Shrine (+${player.hp - before} HP)!`)
        event = 'pickup'
      }

      // Ground item pickup
      const pickup = pickupItemAt(player, items, log)
      player = pickup.player
      items = pickup.items
      if (pickup.picked) event = 'pickup'
    }
  }

  if (!turnConsumed) return state

  // Cooldown ticks
  if (action.type !== 'ability' && player.abilityCooldown > 0) {
    player.abilityCooldown -= 1
  }

  // Recompute FOV after player moves
  const { visible, explored } = computeFov(grid, player.x, player.y, state.explored)

  // Enemy turns
  const occupiedByMonster = (x: number, y: number, ignoreId: string) =>
    monsters.some((m) => m.id !== ignoreId && m.x === x && m.y === y)

  let playerWasHurt = false

  for (const m of monsters) {
    if (m.stunTurns > 0) {
      m.stunTurns -= 1
      continue
    }

    const dist = Math.abs(m.x - player.x) + Math.abs(m.y - player.y)
    if (dist === 1) {
      const dmg = Math.max(1, m.atk - getPlayerDefense(player))
      player.hp = Math.max(0, player.hp - dmg)
      playerWasHurt = true
      log.push(`${m.name} strikes you for ${dmg} dmg!`)
      if (player.hp <= 0) {
        return {
          ...state,
          phase: 'dead',
          grid,
          visible,
          explored,
          player,
          monsters,
          items,
          turn: state.turn + 1,
          score: calculateScore(state.floor, player, false),
          log: [...log, `You perished on Floor ${state.floor} to ${m.name}.`].slice(-14),
          lastEvent: 'dead',
        }
      }
      continue
    }

    const euclid = Math.hypot(m.x - player.x, m.y - player.y)
    const canSeePlayer = euclid <= 6 && hasLineOfSight(grid, m.x, m.y, player.x, player.y)

    if (canSeePlayer) {
      const dx = Math.sign(player.x - m.x)
      const dy = Math.sign(player.y - m.y)
      const candidates: [number, number][] =
        Math.abs(player.x - m.x) >= Math.abs(player.y - m.y)
          ? [
              [m.x + dx, m.y],
              [m.x, m.y + dy],
            ]
          : [
              [m.x, m.y + dy],
              [m.x + dx, m.y],
            ]

      for (const [tx, ty] of candidates) {
        if (tx === m.x && ty === m.y) continue
        if (tx < 0 || tx >= GRID_WIDTH || ty < 0 || ty >= GRID_HEIGHT) continue
        if (grid[ty][tx] === 'wall') continue
        if (tx === player.x && ty === player.y) continue
        if (occupiedByMonster(tx, ty, m.id)) continue
        m.x = tx
        m.y = ty
        break
      }
    } else if (rng() < 0.35) {
      // Idle patrol
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
      const [dx, dy] = dirs[Math.floor(rng() * dirs.length)]
      const tx = m.x + dx
      const ty = m.y + dy
      if (
        tx >= 0 &&
        tx < GRID_WIDTH &&
        ty >= 0 &&
        ty < GRID_HEIGHT &&
        grid[ty][tx] === 'floor' &&
        !(tx === player.x && ty === player.y) &&
        !occupiedByMonster(tx, ty, m.id)
      ) {
        m.x = tx
        m.y = ty
      }
    }
  }

  if (player.shieldTurns > 0) {
    player.shieldTurns -= 1
  }

  return {
    ...state,
    grid,
    visible,
    explored,
    player,
    monsters,
    items,
    turn: state.turn + 1,
    score: calculateScore(state.floor, player, false),
    log: log.slice(-14),
    lastEvent: playerWasHurt && event === 'move' ? 'hurt' : event,
  }
}
