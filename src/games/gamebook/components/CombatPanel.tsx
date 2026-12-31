import type { AdventureBook, GamebookState } from '../types'
import { getWeaponBonus } from '../engine'
import { DieSvg } from './DiceTray'

interface CombatPanelProps {
  book: AdventureBook
  state: GamebookState
  onFightRound: () => void
  onTestLuck: () => void
  onContinue: () => void
  onFlee: () => void
  onUseItem: (itemId: string) => void
}

export function CombatPanel({
  book,
  state,
  onFightRound,
  onTestLuck,
  onContinue,
  onFlee,
  onUseItem,
}: CombatPanelProps) {
  const combat = state.combat
  if (!combat) return null

  const { enemy, enemyStamina, enemyMaxStamina, lastRound, pendingLuck, victory } = combat
  const weaponBonus = getWeaponBonus(book, state)
  const weaknessActive = Boolean(
    enemy.weaknessItem && state.inventory.includes(enemy.weaknessItem),
  )
  const totalSkillBonus =
    weaponBonus + (weaknessActive ? (enemy.weaknessBonus ?? 2) : 0)

  const combatItems = state.inventory
    .map((id) => book.items[id])
    .filter((item) => item && item.kind === 'consumable' && item.usableInCombat)

  const staminaPct = Math.round((enemyStamina / Math.max(1, enemyMaxStamina)) * 100)

  return (
    <section className="gb-combat-panel" aria-label="Combat encounter">
      <div className="gb-combat-header">
        <div>
          <span className="gb-eyebrow">Combat Encounter</span>
          <h3>{enemy.name}</h3>
          <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.88rem' }}>
            {enemy.description}
          </p>
        </div>
        <div className="gb-enemy-stats">
          <div>
            <span>SKILL</span>
            <strong>{enemy.skill}</strong>
          </div>
          <div>
            <span>STAMINA</span>
            <strong>
              {enemyStamina}/{enemyMaxStamina}
            </strong>
          </div>
        </div>
      </div>

      <div className="gb-bar-track" aria-label={`Enemy stamina ${enemyStamina} of ${enemyMaxStamina}`}>
        <div className="gb-bar-fill enemy" style={{ width: `${staminaPct}%` }} />
      </div>

      {weaknessActive && enemy.weaknessItem && (
        <div className="gb-weakness-banner">
          ✦ {book.items[enemy.weaknessItem]?.name} weakens {enemy.name} (+{enemy.weaknessBonus ?? 2}{' '}
          Attack Strength)!
        </div>
      )}

      {lastRound && (
        <div className="gb-combat-exchange">
          <div className="gb-roll-side">
            <span className="gb-roll-who">
              {state.heroName} (SKILL {state.stats.skill}
              {totalSkillBonus > 0 ? `+${totalSkillBonus}` : ''})
            </span>
            <div className="gb-dice-row">
              <DieSvg value={lastRound.heroDice[0]} size={30} />
              <DieSvg value={lastRound.heroDice[1]} size={30} />
              <strong className="gb-roll-total">= {lastRound.heroTotal}</strong>
            </div>
          </div>
          <span className="gb-vs">VS</span>
          <div className="gb-roll-side">
            <span className="gb-roll-who">
              {enemy.name} (SKILL {enemy.skill})
            </span>
            <div className="gb-dice-row">
              <DieSvg value={lastRound.enemyDice[0]} size={30} />
              <DieSvg value={lastRound.enemyDice[1]} size={30} />
              <strong className="gb-roll-total">= {lastRound.enemyTotal}</strong>
            </div>
          </div>
        </div>
      )}

      <div className="gb-combat-actions">
        {victory ? (
          <button type="button" className="primary-button" onClick={onContinue}>
            Claim victory &amp; continue
          </button>
        ) : (
          <>
            <button type="button" className="primary-button" onClick={onFightRound}>
              Roll Attack Round (2d6 + {state.stats.skill + totalSkillBonus})
            </button>

            {pendingLuck && !pendingLuck.resolved && state.stats.luck > 0 && (
              <button type="button" className="gb-luck-button" onClick={onTestLuck}>
                {pendingLuck.context === 'hero_hit'
                  ? `Test Your Luck (+2 dmg / -1 graze) [LUCK ${state.stats.luck}]`
                  : `Test Your Luck (parry -1 dmg) [LUCK ${state.stats.luck}]`}
              </button>
            )}

            {enemy.fleeable && enemy.fleeTarget && (
              <button type="button" className="ghost-button" onClick={onFlee}>
                Flee (-2 STAMINA)
              </button>
            )}
          </>
        )}
      </div>

      {!victory && combatItems.length > 0 && (
        <div className="gb-combat-items">
          <span className="gb-eyebrow">Quick Items</span>
          <div className="gb-chip-row">
            {combatItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ghost-button"
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                onClick={() => onUseItem(item.id)}
              >
                Use {item.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="gb-combat-log">
        {combat.log.slice(-5).map((entry, idx) => (
          <li key={idx}>{entry}</li>
        ))}
      </ul>
    </section>
  )
}
