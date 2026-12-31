import type { AdventureBook, GamebookState } from '../types'
import { getArmorReduction, getWeaponBonus } from '../engine'
import { DiceTray } from './DiceTray'

interface AdventureSheetProps {
  book: AdventureBook
  state: GamebookState
  onEatProvision: () => void
  onUseItem: (itemId: string) => void
  onSaveBookmark: () => void
  onRestoreBookmark: () => void
  onOpenSlots: () => void
  onOpenCodex: () => void
}

export function AdventureSheet({
  book,
  state,
  onEatProvision,
  onUseItem,
  onSaveBookmark,
  onRestoreBookmark,
  onOpenSlots,
  onOpenCodex,
}: AdventureSheetProps) {
  const { stats } = state
  const inActiveCombat = Boolean(state.combat && !state.combat.victory)
  const weaponBonus = getWeaponBonus(book, state)
  const armorReduction = getArmorReduction(book, state)

  const staminaPct = Math.round((stats.stamina / Math.max(1, stats.maxStamina)) * 100)
  const luckPct = Math.round((stats.luck / Math.max(1, stats.maxLuck)) * 100)

  return (
    <aside className="gb-sheet" aria-label="Adventure Sheet">
      <div className="gb-sheet-title">
        <div>
          <span className="gb-eyebrow">Adventure Sheet</span>
          <h3>{state.heroName}</h3>
        </div>
        <span className="gb-mode-pill">
          {state.mode === 'ironman' ? 'Ironman' : 'Standard'}
        </span>
      </div>

      <div className="gb-stats-grid">
        <div className="gb-stat-box">
          <span className="gb-stat-name">SKILL</span>
          <strong>
            {stats.skill}
            {weaponBonus > 0 ? <small> (+{weaponBonus})</small> : null}
          </strong>
          <span className="gb-stat-sub">Initial {stats.maxSkill}</span>
        </div>
        <div className="gb-stat-box">
          <span className="gb-stat-name">STAMINA</span>
          <strong>
            {stats.stamina} / {stats.maxStamina}
          </strong>
          <div className="gb-bar-track small">
            <div className="gb-bar-fill stamina" style={{ width: `${staminaPct}%` }} />
          </div>
        </div>
        <div className="gb-stat-box">
          <span className="gb-stat-name">LUCK</span>
          <strong>
            {stats.luck} / {stats.maxLuck}
          </strong>
          <div className="gb-bar-track small">
            <div className="gb-bar-fill luck" style={{ width: `${luckPct}%` }} />
          </div>
        </div>
      </div>

      <div className="gb-resources-row">
        <div className="gb-resource-pill">
          <span>Gold</span>
          <strong>{state.gold}</strong>
        </div>
        <div className="gb-resource-pill">
          <span>Armor</span>
          <strong>{armorReduction > 0 ? `-${armorReduction} dmg` : 'None'}</strong>
        </div>
        <div className="gb-resource-pill">
          <span>Provisions</span>
          <strong>{state.provisions}</strong>
        </div>
      </div>

      <button
        type="button"
        className="ghost-button gb-full-btn"
        onClick={onEatProvision}
        disabled={
          inActiveCombat ||
          state.phase !== 'playing' ||
          state.provisions <= 0 ||
          stats.stamina >= stats.maxStamina
        }
      >
        Eat Provision (+4 STAMINA) · {state.provisions} left
      </button>

      <DiceTray lastDice={state.lastDice} />

      <div className="gb-inventory">
        <div className="gb-section-head">
          <strong>Equipment &amp; Pack</strong>
          <span className="muted">{state.inventory.length} items</span>
        </div>
        {state.inventory.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>
            Your pack is empty.
          </p>
        ) : (
          <ul className="gb-item-list">
            {state.inventory.map((id) => {
              const item = book.items[id]
              if (!item) return null
              const isEquipped = state.equippedWeaponId === id
              const canUse =
                state.phase === 'playing' &&
                ((item.kind === 'weapon' && !isEquipped) ||
                  (item.kind === 'consumable' && (!inActiveCombat || item.usableInCombat)))
              return (
                <li key={id} className={`gb-item-row${isEquipped ? ' equipped' : ''}`}>
                  <div>
                    <div className="gb-item-name">
                      <strong>{item.name}</strong>
                      {isEquipped && <span className="gb-badge">Equipped</span>}
                      {item.kind === 'relic' && <span className="gb-badge relic">Relic</span>}
                    </div>
                    <span className="gb-item-desc">{item.description}</span>
                  </div>
                  {canUse && (
                    <button
                      type="button"
                      className="ghost-button gb-mini-btn"
                      onClick={() => onUseItem(id)}
                    >
                      {item.kind === 'weapon' ? 'Equip' : 'Use'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="gb-utility-actions">
        {state.mode === 'standard' && (
          <>
            <button
              type="button"
              className="ghost-button"
              onClick={onSaveBookmark}
              disabled={inActiveCombat || state.phase !== 'playing'}
            >
              Place Ribbon Bookmark
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={onRestoreBookmark}
              disabled={!state.bookmark}
            >
              {state.bookmark ? `Rewind to §${state.bookmark.sectionId}` : 'No Bookmark'}
            </button>
          </>
        )}
        <button type="button" className="ghost-button" onClick={onOpenSlots}>
          Save Slots (3)
        </button>
        <button type="button" className="ghost-button" onClick={onOpenCodex}>
          Codex &amp; Endings
        </button>
      </div>
    </aside>
  )
}
