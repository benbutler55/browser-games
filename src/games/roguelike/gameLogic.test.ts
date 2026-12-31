import { describe, expect, it } from 'vitest'
import { createRng, generateFloor, isConnected } from './dungeonGen'
import { computeFov } from './fov'
import { createRun, stepTurn } from './gameLogic'
import { GRID_HEIGHT, GRID_WIDTH, MAX_FLOOR, type TileKind } from './types'

describe('roguelike dungeon generation', () => {
  it('always connects spawn to stairs/goal across 20 seeds and all 5 floors', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let floor = 1; floor <= MAX_FLOOR; floor++) {
        const gen = generateFloor(floor, createRng(seed * 97 + floor))
        expect(isConnected(gen.grid, gen.spawn, gen.goal)).toBe(true)
        if (floor < MAX_FLOOR) {
          expect(gen.grid[gen.goal[1]][gen.goal[0]]).toBe('stairs')
        } else {
          expect(gen.monsters.some((m) => m.isBoss)).toBe(true)
        }
      }
    }
  })
})

describe('roguelike FOV', () => {
  it('occludes tiles behind solid walls', () => {
    const grid: TileKind[][] = Array.from({ length: GRID_HEIGHT }, () =>
      Array<TileKind>(GRID_WIDTH).fill('floor'),
    )
    // Solid vertical wall at x = 5
    for (let y = 0; y < GRID_HEIGHT; y++) grid[y][5] = 'wall'

    const { visible } = computeFov(grid, 3, 7, undefined, 5)
    expect(visible[7][4]).toBe(true)
    expect(visible[7][5]).toBe(true) // wall face itself is visible
    expect(visible[7][6]).toBe(false) // blocked behind wall
  })
})

describe('roguelike gameplay', () => {
  it('supports melee bump-to-attack, kills, XP level-up, and boss victory', () => {
    const state = createRun('knight', 42)
    // Place Ashen Warden boss right next to hero with 1 HP
    const bossTest = {
      ...state,
      floor: MAX_FLOOR,
      grid: Array.from({ length: GRID_HEIGHT }, () => Array<TileKind>(GRID_WIDTH).fill('floor')),
      monsters: [
        {
          id: 'boss',
          kind: 'ashen_warden',
          name: 'The Ashen Warden',
          glyph: 'W',
          color: '#ff4d6d',
          x: state.player.x + 1,
          y: state.player.y,
          hp: 1,
          maxHp: 44,
          atk: 11,
          def: 0,
          xp: 200,
          stunTurns: 0,
          isBoss: true,
        },
      ],
    }

    const afterKill = stepTurn(bossTest, { type: 'move', dx: 1, dy: 0 }, () => 0.99)
    expect(afterKill.phase).toBe('victory')
    expect(afterKill.player.kills).toBe(1)
    expect(afterKill.player.level).toBeGreaterThan(1)
  })

  it('heals with a potion and triggers permadeath when HP reaches 0', () => {
    const state = createRun('rogue', 99)
    const hurt = {
      ...state,
      monsters: [],
      player: { ...state.player, hp: 10 },
    }
    const healed = stepTurn(hurt, { type: 'potion' })
    expect(healed.player.hp).toBe(24)
    expect(healed.player.potions).toBe(hurt.player.potions - 1)

    // Fatal enemy blow -> dead
    const doomed = {
      ...state,
      grid: Array.from({ length: GRID_HEIGHT }, () => Array<TileKind>(GRID_WIDTH).fill('floor')),
      player: { ...state.player, hp: 1, baseDef: 0, armorBonus: 0 },
      monsters: [
        {
          id: 'm1',
          kind: 'golem',
          name: 'Ember Golem',
          glyph: 'E',
          color: '#ff6b35',
          x: state.player.x + 1,
          y: state.player.y,
          hp: 20,
          maxHp: 20,
          atk: 12,
          def: 2,
          xp: 50,
          stunTurns: 0,
        },
      ],
    }
    const dead = stepTurn(doomed, { type: 'wait' })
    expect(dead.phase).toBe('dead')
    expect(dead.player.hp).toBe(0)
  })

  it('descends stairs to Floor 2 when standing on a stairs tile', () => {
    const state = createRun('pyromancer', 77)
    const grid = state.grid.map((row) => [...row])
    grid[state.player.y][state.player.x] = 'stairs'
    const onStairs = { ...state, grid }
    const next = stepTurn(onStairs, { type: 'descend' })
    expect(next.floor).toBe(2)
  })
})
