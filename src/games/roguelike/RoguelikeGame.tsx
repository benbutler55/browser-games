import { useCallback, useEffect, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  calculateScore,
  createRun,
  createSelectState,
  getPlayerAttack,
  getPlayerDefense,
  stepTurn,
} from './gameLogic'
import {
  HERO_CLASSES,
  MAX_FLOOR,
  type HeroClassId,
  type RoguelikeState,
  type RunRecord,
  type TurnAction,
} from './types'
import './roguelike.css'

export function RoguelikeGame() {
  const [selectedClass, setSelectedClass] = useLocalStorage<HeroClassId>('roguelike-class', 'knight')
  const [runs, setRuns] = useLocalStorage<RunRecord[]>('roguelike-runs-v1', [])
  const [state, setState] = useState<RoguelikeState>(() => createSelectState())

  const { play } = useSound()

  const recordRun = useCallback(
    (finalState: RoguelikeState) => {
      if (finalState.phase !== 'dead' && finalState.phase !== 'victory') return
      const entry: RunRecord = {
        id: `${finalState.seed}-${finalState.turn}`,
        date: new Date().toLocaleDateString(),
        classId: finalState.player.classId,
        floor: finalState.floor,
        level: finalState.player.level,
        kills: finalState.player.kills,
        score: calculateScore(
          finalState.floor,
          finalState.player,
          finalState.phase === 'victory',
        ),
        outcome: finalState.phase,
      }
      setRuns((prev) => [entry, ...prev].sort((a, b) => b.score - a.score).slice(0, 8))
    },
    [setRuns],
  )

  const dispatchAction = useCallback(
    (action: TurnAction) => {
      setState((prev) => {
        if (prev.phase !== 'playing') return prev
        const next = stepTurn(prev, action)
        if (next === prev) return prev

        if (next.phase === 'victory') {
          play('success')
          recordRun(next)
        } else if (next.phase === 'dead') {
          play('fail')
          recordRun(next)
        } else if (next.lastEvent === 'levelup') {
          play('levelup')
        } else if (next.lastEvent === 'kill' || next.lastEvent === 'ability') {
          play('pop')
        } else if (next.lastEvent === 'hit' || next.lastEvent === 'hurt') {
          play('hit')
        } else if (next.lastEvent === 'pickup' || next.lastEvent === 'descend') {
          play('pop')
        } else {
          play('move')
        }

        return next
      })
    },
    [play, recordRun],
  )

  // Keyboard controls (Arrows / WASD / . / Q / E / F / Enter)
  useEffect(() => {
    if (state.phase !== 'playing') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      const key = e.key.toLowerCase()
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault()
        dispatchAction({ type: 'move', dx: 0, dy: -1 })
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault()
        dispatchAction({ type: 'move', dx: 0, dy: 1 })
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault()
        dispatchAction({ type: 'move', dx: -1, dy: 0 })
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault()
        dispatchAction({ type: 'move', dx: 1, dy: 0 })
      } else if (key === '.' || e.code === 'Space') {
        e.preventDefault()
        dispatchAction({ type: 'wait' })
      } else if (key === 'q') {
        e.preventDefault()
        dispatchAction({ type: 'ability' })
      } else if (key === 'e') {
        e.preventDefault()
        dispatchAction({ type: 'potion' })
      } else if (key === 'f') {
        e.preventDefault()
        dispatchAction({ type: 'scroll' })
      } else if (key === '>' || key === 'enter') {
        e.preventDefault()
        dispatchAction({ type: 'descend' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dispatchAction, state.phase])

  function handleStartRun(cls: HeroClassId = selectedClass) {
    setSelectedClass(cls)
    setState(createRun(cls))
    play('levelup')
  }

  const { player, grid, visible, explored, monsters, items } = state
  const clsDef = HERO_CLASSES[player.classId]
  const onStairs = state.phase === 'playing' && grid[player.y]?.[player.x] === 'stairs'
  const hpPct = Math.round((player.hp / Math.max(1, player.maxHp)) * 100)
  const xpPct = Math.round((player.xp / Math.max(1, player.nextXp)) * 100)

  if (state.phase === 'select') {
    return (
      <div className="rl-root">
        <section className="rl-select-card">
          <div>
            <span className="eyebrow">Turn-Based Grid Roguelike</span>
            <h2 style={{ margin: '0.2rem 0 0.4rem' }}>Crypt of Embers</h2>
            <p className="muted" style={{ margin: 0, maxWidth: '62ch' }}>
              Descend five procedural 15×15 dungeon floors with fog-of-war line of sight, bump-to-attack tactical combat, loot, potions, and permadeath. Slay <strong>The Ashen Warden</strong> on Floor 5 to claim victory.
            </p>
          </div>

          <div className="rl-class-grid">
            {(Object.keys(HERO_CLASSES) as HeroClassId[]).map((id) => {
              const c = HERO_CLASSES[id]
              return (
                <button
                  key={id}
                  type="button"
                  className={`rl-class-card${selectedClass === id ? ' selected' : ''}`}
                  onClick={() => setSelectedClass(id)}
                >
                  <span className="rl-class-icon" aria-hidden="true">
                    {c.glyph}
                  </span>
                  <strong>{c.name}</strong>
                  <span className="muted" style={{ fontSize: '0.84rem' }}>
                    {c.tagline}
                  </span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                    HP {c.hp} · ATK {c.atk} · DEF {c.def}
                  </span>
                  <span style={{ fontSize: '0.78rem', opacity: 0.85 }}>
                    Skill: <strong>{c.abilityName}</strong> — {c.abilityDesc}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="action-row">
            <button
              type="button"
              className="primary-button"
              onClick={() => handleStartRun(selectedClass)}
            >
              Descend as {HERO_CLASSES[selectedClass].name}
            </button>
          </div>

          {runs.length > 0 && (
            <div>
              <strong>Hall of Delvers (Top Runs)</strong>
              <table className="rl-runs-table" style={{ marginTop: '0.5rem' }}>
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Result</th>
                    <th>Floor</th>
                    <th>Kills</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.id}>
                      <td>{HERO_CLASSES[run.classId].name}</td>
                      <td>{run.outcome === 'victory' ? 'Victory 🏆' : 'Fallen 💀'}</td>
                      <td>F{run.floor}</td>
                      <td>{run.kills}</td>
                      <td>
                        <strong>{run.score}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="rl-root">
      <div className="rl-layout">
        <div className="rl-viewport">
          {(state.phase === 'dead' || state.phase === 'victory') && (
            <div className={`rl-banner${state.phase === 'victory' ? ' victory' : ''}`} role="status">
              <strong>
                {state.phase === 'victory'
                  ? `Victory! You conquered the Crypt of Embers with ${state.score} points!`
                  : `You perished on Floor ${state.floor} (Score: ${state.score}).`}
              </strong>
              <div className="action-row">
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => handleStartRun(player.classId)}
                >
                  New Run ({clsDef.name})
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => setState(createSelectState())}
                >
                  Change Class / Hall of Delvers
                </button>
              </div>
            </div>
          )}

          <div className="rl-grid" role="grid" aria-label={`Crypt of Embers Floor ${state.floor}`}>
            {grid.map((row, y) =>
              row.map((tile, x) => {
                const isVis = visible[y][x]
                const isExp = explored[y][x]
                const isPlayer = player.x === x && player.y === y
                const monster = isVis ? monsters.find((m) => m.x === x && m.y === y) : undefined
                const item = isVis ? items.find((it) => it.x === x && it.y === y) : undefined
                const dx = x - player.x
                const dy = y - player.y
                const isAdj = state.phase === 'playing' && Math.abs(dx) + Math.abs(dy) === 1 && tile !== 'wall'

                let cls = 'rl-tile'
                if (!isExp) cls += ' unseen'
                else {
                  cls += ` ${tile} ${isVis ? 'visible' : 'explored'}`
                }
                if (isAdj) cls += ' adjacent'
                if (isPlayer) cls += ' player-tile'
                if (monster?.isBoss) cls += ' boss-tile'

                let glyph = ''
                let color: string | undefined
                if (isPlayer) {
                  glyph = '@'
                } else if (monster) {
                  glyph = monster.glyph
                  color = monster.color
                } else if (item) {
                  glyph = item.glyph
                  color =
                    item.kind === 'potion'
                      ? '#ff6b6b'
                      : item.kind === 'gold'
                        ? '#ffd43b'
                        : item.kind === 'scroll'
                          ? '#74c0fc'
                          : '#b197fc'
                } else if (isExp) {
                  if (tile === 'stairs') glyph = '>'
                  else if (tile === 'shrine') glyph = '✦'
                  else if (tile === 'floor' && isVis) glyph = '·'
                }

                return (
                  <button
                    key={`${x}-${y}`}
                    type="button"
                    role="gridcell"
                    className={cls}
                    style={color ? { color } : undefined}
                    onClick={() => {
                      if (isAdj) dispatchAction({ type: 'move', dx, dy })
                      else if (isPlayer && onStairs) dispatchAction({ type: 'descend' })
                    }}
                    title={
                      monster
                        ? `${monster.name} (HP ${monster.hp}/${monster.maxHp}, ATK ${monster.atk})`
                        : item
                          ? item.name
                          : tile === 'stairs'
                            ? 'Stairs Down (>)'
                            : tile === 'shrine'
                              ? 'Ember Shrine (+12 HP)'
                              : undefined
                    }
                    aria-label={`Tile ${x + 1},${y + 1}${isPlayer ? ' hero' : monster ? ` ${monster.name}` : item ? ` ${item.name}` : ''}`}
                  >
                    {glyph}
                    {monster && monster.hp < monster.maxHp && (
                      <span className="rl-hp-pip" aria-hidden="true">
                        <span
                          style={{
                            width: `${Math.round((monster.hp / monster.maxHp) * 100)}%`,
                          }}
                        />
                      </span>
                    )}
                  </button>
                )
              }),
            )}
          </div>

          {/* Mobile / quick D-pad */}
          <div className="rl-dpad" aria-label="Directional pad">
            <div />
            <button type="button" onClick={() => dispatchAction({ type: 'move', dx: 0, dy: -1 })} aria-label="Move North">
              ↑
            </button>
            <div />
            <button type="button" onClick={() => dispatchAction({ type: 'move', dx: -1, dy: 0 })} aria-label="Move West">
              ←
            </button>
            <button
              type="button"
              onClick={() => dispatchAction(onStairs ? { type: 'descend' } : { type: 'wait' })}
              aria-label={onStairs ? 'Descend stairs' : 'Wait turn'}
            >
              {onStairs ? '>' : '·'}
            </button>
            <button type="button" onClick={() => dispatchAction({ type: 'move', dx: 1, dy: 0 })} aria-label="Move East">
              →
            </button>
            <div />
            <button type="button" onClick={() => dispatchAction({ type: 'move', dx: 0, dy: 1 })} aria-label="Move South">
              ↓
            </button>
            <div />
          </div>
        </div>

        <aside className="rl-hud">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span className="eyebrow">
                Floor {state.floor} / {MAX_FLOOR} · Turn {state.turn}
              </span>
              <h3 style={{ margin: '0.1rem 0 0' }}>
                {clsDef.glyph} {clsDef.name} (Lv.{player.level})
              </h3>
            </div>
            <strong>{state.score} pts</strong>
          </div>

          <div className="rl-bar-row">
            <div className="rl-bar-label">
              <span>Health</span>
              <span>
                {player.hp} / {player.maxHp}
              </span>
            </div>
            <div className="rl-bar-track">
              <div className="rl-bar-fill hp" style={{ width: `${hpPct}%` }} />
            </div>
          </div>

          <div className="rl-bar-row">
            <div className="rl-bar-label">
              <span>Experience</span>
              <span>
                {player.xp} / {player.nextXp}
              </span>
            </div>
            <div className="rl-bar-track">
              <div className="rl-bar-fill xp" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          <div className="rl-stats-mini">
            <div className="rl-stat-box">
              <span>ATK</span>
              <strong>{getPlayerAttack(player)}</strong>
            </div>
            <div className="rl-stat-box">
              <span>DEF</span>
              <strong>
                {getPlayerDefense(player)}
                {player.shieldTurns > 0 ? ' ✦' : ''}
              </strong>
            </div>
            <div className="rl-stat-box">
              <span>Gold</span>
              <strong>{player.gold}</strong>
            </div>
          </div>

          <div style={{ fontSize: '0.82rem', display: 'grid', gap: '0.2rem' }}>
            <span>
              <strong>Weapon:</strong> {player.weaponName} (+{player.weaponBonus})
            </span>
            <span>
              <strong>Armor:</strong> {player.armorName} (+{player.armorBonus})
            </span>
          </div>

          <div className="rl-actions-grid">
            <button
              type="button"
              className="primary-button"
              disabled={state.phase !== 'playing' || player.abilityCooldown > 0}
              onClick={() => dispatchAction({ type: 'ability' })}
            >
              {player.abilityCooldown > 0
                ? `${clsDef.abilityName} (${player.abilityCooldown}t)`
                : `${clsDef.abilityName} [Q]`}
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={state.phase !== 'playing' || player.potions <= 0 || player.hp >= player.maxHp}
              onClick={() => dispatchAction({ type: 'potion' })}
            >
              Potion [E] ({player.potions})
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={state.phase !== 'playing' || player.scrolls <= 0}
              onClick={() => dispatchAction({ type: 'scroll' })}
            >
              Fire Scroll [F] ({player.scrolls})
            </button>
            {onStairs ? (
              <button
                type="button"
                className="primary-button"
                onClick={() => dispatchAction({ type: 'descend' })}
              >
                Descend [Enter]
              </button>
            ) : (
              <button
                type="button"
                className="ghost-button"
                disabled={state.phase !== 'playing'}
                onClick={() => dispatchAction({ type: 'wait' })}
              >
                Rest / Wait [.]
              </button>
            )}
          </div>

          <ul className="rl-log" aria-live="polite">
            {state.log.slice(-7).map((entry, idx) => (
              <li key={idx}>{entry}</li>
            ))}
          </ul>

          <div className="action-row">
            <button
              type="button"
              className="ghost-button"
              style={{ fontSize: '0.82rem' }}
              onClick={() => setState(createSelectState())}
            >
              Abandon / Classes
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
