import { useEffect, useMemo, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import { ADVENTURE_BOOKS, getBookById, parseCustomBookJson } from './adventures/registry'
import {
  chooseOption,
  continueAfterCombatVictory,
  createInitialTitleState,
  eatProvision,
  evaluateCondition,
  fleeCombat,
  resolveCombatRound,
  restoreBookmark,
  rollHeroStats,
  saveBookmark,
  startAdventure,
  submitRiddleAnswer,
  applyCombatLuck,
  activateInventoryItem,
} from './engine'
import type {
  AdventureBook,
  GamebookCodex,
  GamebookState,
  HeroStats,
  PlayMode,
  SaveSlotEntry,
} from './types'
import { AdventureSheet } from './components/AdventureSheet'
import { ChronicleMap } from './components/ChronicleMap'
import { CombatPanel } from './components/CombatPanel'
import { DieSvg } from './components/DiceTray'
import './gamebook.css'

const EMPTY_CODEX: GamebookCodex = {
  endingsByBook: {},
  bestiaryByBook: {},
}

export function GamebookGame() {
  const [customBooks, setCustomBooks] = useState<AdventureBook[]>([])
  const allBooks = useMemo(() => [...ADVENTURE_BOOKS, ...customBooks], [customBooks])

  const [state, setState] = useLocalStorage<GamebookState>(
    'gamebook-autosave-v1',
    createInitialTitleState(ADVENTURE_BOOKS[0]),
  )
  const [slots, setSlots] = useLocalStorage<Record<string, SaveSlotEntry | null>>(
    'gamebook-slots-v1',
    { '1': null, '2': null, '3': null },
  )
  const [codex, setCodex] = useLocalStorage<GamebookCodex>('gamebook-codex-v1', EMPTY_CODEX)

  const book = useMemo(
    () => allBooks.find((b) => b.id === state.bookId) ?? getBookById(state.bookId),
    [allBooks, state.bookId],
  )

  // Character creation draft state
  const [draftName, setDraftName] = useState(state.heroName || 'Rowan')
  const [draftArchId, setDraftArchId] = useState(book.archetypes[0].id)
  const [draftMode, setDraftMode] = useState<PlayMode>('standard')
  const [rolledDraft, setRolledDraft] = useState<{
    stats: HeroStats
    rolls: { skill: number; stamina: [number, number]; luck: number }
  }>(() => rollHeroStats(book.archetypes[0]))

  const [riddleInput, setRiddleInput] = useState('')
  const [riddleFeedback, setRiddleFeedback] = useState<string | null>(null)
  const [showMap, setShowMap] = useState(true)
  const [modal, setModal] = useState<'none' | 'slots' | 'codex' | 'import'>('none')
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)

  const { play } = useSound()

  // Sync unlocked endings & defeated enemies into persistent Codex
  useEffect(() => {
    const ending = state.endingOverride ?? book.sections[state.currentSectionId]?.ending
    if (state.phase === 'ending' && ending) {
      setCodex((prev) => {
        const current = prev.endingsByBook[book.id] ?? []
        if (current.includes(ending.id)) return prev
        return {
          ...prev,
          endingsByBook: { ...prev.endingsByBook, [book.id]: [...current, ending.id] },
        }
      })
    }
  }, [book.id, book.sections, setCodex, state.currentSectionId, state.endingOverride, state.phase])

  useEffect(() => {
    if (state.defeatedEnemies.length === 0) return
    setCodex((prev) => {
      const existing = prev.bestiaryByBook[book.id] ?? []
      const merged = Array.from(new Set([...existing, ...state.defeatedEnemies]))
      if (merged.length === existing.length) return prev
      return {
        ...prev,
        bestiaryByBook: { ...prev.bestiaryByBook, [book.id]: merged },
      }
    })
  }, [book.id, setCodex, state.defeatedEnemies])

  const currentSection = book.sections[state.currentSectionId] ?? book.sections[book.startSectionId]
  const endingInfo = state.endingOverride ?? currentSection?.ending

  const allBookEndings = useMemo(
    () =>
      Object.values(book.sections)
        .filter((s) => Boolean(s.ending))
        .map((s) => s.ending!),
    [book],
  )

  const allBookEnemies = useMemo(
    () =>
      Object.values(book.sections)
        .filter((s) => Boolean(s.enemy))
        .map((s) => s.enemy!),
    [book],
  )

  function handleSelectBook(selected: AdventureBook) {
    setDraftArchId(selected.archetypes[0].id)
    setRolledDraft(rollHeroStats(selected.archetypes[0]))
    setState(createInitialTitleState(selected))
  }

  function handleStartCreate() {
    const arch = book.archetypes.find((a) => a.id === draftArchId) ?? book.archetypes[0]
    setRolledDraft(rollHeroStats(arch))
    setState((prev) => ({ ...prev, phase: 'create' }))
    play('dice')
  }

  function handleArchSelect(archId: string) {
    setDraftArchId(archId)
    const arch = book.archetypes.find((a) => a.id === archId) ?? book.archetypes[0]
    setRolledDraft(rollHeroStats(arch))
    play('dice')
  }

  function handleReroll() {
    const arch = book.archetypes.find((a) => a.id === draftArchId) ?? book.archetypes[0]
    setRolledDraft(rollHeroStats(arch))
    play('dice')
  }

  function handleBeginQuest() {
    const started = startAdventure(book, draftName, draftArchId, draftMode, rolledDraft.stats)
    setState(started)
    setRiddleInput('')
    setRiddleFeedback(null)
    play('levelup')
  }

  function handleChoice(choiceId: string) {
    const choice = currentSection.choices.find((c) => c.id === choiceId)
    if (!choice) return
    const next = chooseOption(book, state, choice)
    setState(next)
    setRiddleInput('')
    setRiddleFeedback(null)

    if (choice.luckTest || choice.skillTest) {
      play('dice')
    } else if (next.phase === 'ending') {
      const rank = next.endingOverride?.rank
      play(rank === 'fallen' ? 'fail' : 'success')
    } else if (next.combat) {
      play('hit')
    } else {
      play('move')
    }
  }

  function handleRiddleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!riddleInput.trim()) return
    const { state: next, correct } = submitRiddleAnswer(book, state, riddleInput)
    setState(next)
    if (correct) {
      setRiddleInput('')
      setRiddleFeedback(null)
      play('success')
    } else {
      setRiddleFeedback(
        currentSection.riddle?.failTarget
          ? 'The seal rejects your answer!'
          : 'Nothing happens. Try another word.',
      )
      play('fail')
    }
  }

  function handleFightRound() {
    const next = resolveCombatRound(book, state)
    setState(next)
    if (next.phase === 'ending') {
      play('fail')
    } else if (next.combat?.victory) {
      play('levelup')
    } else if (next.combat?.lastRound?.winner === 'hero') {
      play('hit')
    } else if (next.combat?.lastRound?.winner === 'enemy') {
      play('fail')
    } else {
      play('dice')
    }
  }

  function handleCombatLuck() {
    const next = applyCombatLuck(book, state)
    setState(next)
    play(next.combat?.victory ? 'levelup' : 'dice')
  }

  function handleCombatContinue() {
    const next = continueAfterCombatVictory(book, state)
    setState(next)
    play('move')
  }

  function handleFlee() {
    const next = fleeCombat(book, state)
    setState(next)
    play(next.phase === 'ending' ? 'fail' : 'move')
  }

  function handleEatProvision() {
    const next = eatProvision(state)
    if (next !== state) {
      setState(next)
      play('pop')
    }
  }

  function handleUseItem(itemId: string) {
    const next = activateInventoryItem(book, state, itemId)
    if (next !== state) {
      setState(next)
      play(next.combat?.victory ? 'levelup' : 'pop')
    }
  }

  function handleSaveToSlot(slotNum: number) {
    const key = String(slotNum)
    const entry: SaveSlotEntry = {
      slot: slotNum,
      savedAt: new Date().toISOString(),
      bookTitle: book.title,
      heroName: state.heroName,
      sectionId: state.currentSectionId,
      sectionTitle: currentSection.title,
      stamina: state.stats.stamina,
      maxStamina: state.stats.maxStamina,
      state,
    }
    setSlots((prev) => ({ ...prev, [key]: entry }))
    play('click')
  }

  function handleLoadSlot(slotNum: number) {
    const entry = slots[String(slotNum)]
    if (!entry) return
    setState(entry.state)
    setModal('none')
    play('pop')
  }

  function handleImportBook() {
    const { book: imported, error } = parseCustomBookJson(importText)
    if (error || !imported) {
      setImportError(error ?? 'Invalid JSON')
      return
    }
    setCustomBooks((prev) => [...prev.filter((b) => b.id !== imported.id), imported])
    setImportError(null)
    setImportText('')
    setModal('none')
    handleSelectBook(imported)
    play('success')
  }

  const hasSavedRun = state.phase === 'playing' && state.visitedSections.length > 0

  return (
    <div className="gb-root">
      {/* TITLE / BOOKSHELF SCREEN */}
      {state.phase === 'title' && (
        <section className="gb-cover">
          <div>
            <span className="gb-eyebrow">Interactive Gamebook RPG · {book.genre}</span>
            <h2>{book.title}</h2>
            <p className="muted" style={{ margin: 0 }}>
              {book.subtitle} · {Object.keys(book.sections).length} numbered passages
            </p>
          </div>

          <p className="gb-blurb">{book.blurb}</p>

          <div className="gb-meta-pills">
            <span className="gb-pill">2d6 Fighting Fantasy Combat</span>
            <span className="gb-pill">Test Your Luck &amp; Skill</span>
            <span className="gb-pill">Live Auto-Map</span>
            <span className="gb-pill">{allBookEndings.length} Endings</span>
            <span className="gb-pill">
              Codex: {(codex.endingsByBook[book.id] ?? []).length}/{allBookEndings.length} Endings
            </span>
          </div>

          {allBooks.length > 1 && (
            <div className="gb-chip-row">
              {allBooks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={b.id === book.id ? 'primary-button' : 'ghost-button'}
                  onClick={() => handleSelectBook(b)}
                >
                  {b.title}
                </button>
              ))}
            </div>
          )}

          <div className="action-row" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="primary-button" onClick={handleStartCreate}>
              Begin New Adventure
            </button>
            {Object.values(slots).some(Boolean) && (
              <button type="button" className="ghost-button" onClick={() => setModal('slots')}>
                Load Save Slot
              </button>
            )}
            <button type="button" className="ghost-button" onClick={() => setModal('codex')}>
              Codex &amp; Bestiary
            </button>
            <button type="button" className="ghost-button" onClick={() => setModal('import')}>
              Import Custom Book JSON
            </button>
          </div>
        </section>
      )}

      {/* CHARACTER CREATION */}
      {state.phase === 'create' && (
        <section className="gb-cover">
          <div>
            <span className="gb-eyebrow">Prepare Your Adventure Sheet</span>
            <h2>Roll Your Hero</h2>
          </div>

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label style={{ display: 'grid', gap: '0.3rem', flex: '1 1 200px' }}>
              <span className="gb-eyebrow">Adventurer Name</span>
              <input
                className="gb-input"
                type="text"
                value={draftName}
                maxLength={24}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Rowan"
              />
            </label>

            <div style={{ display: 'grid', gap: '0.3rem' }}>
              <span className="gb-eyebrow">Difficulty Mode</span>
              <div className="mode-switch" role="tablist" aria-label="Gamebook mode">
                {(['standard', 'ironman'] as PlayMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={draftMode === m}
                    className={draftMode === m ? 'segment-button active' : 'segment-button'}
                    onClick={() => setDraftMode(m)}
                  >
                    {m === 'standard' ? 'Standard (Bookmark)' : 'Ironman (No Rewind)'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="gb-eyebrow">Choose Archetype</span>
            <div className="gb-create-grid" style={{ marginTop: '0.45rem' }}>
              {book.archetypes.map((arch) => (
                <button
                  key={arch.id}
                  type="button"
                  className={`gb-archetype-card${draftArchId === arch.id ? ' selected' : ''}`}
                  onClick={() => handleArchSelect(arch.id)}
                >
                  <strong>{arch.name}</strong>
                  <span style={{ fontSize: '0.85rem', color: 'var(--gb-muted)' }}>{arch.tagline}</span>
                  <span style={{ fontSize: '0.78rem' }}>
                    {arch.startingGold}g · {arch.startingProvisions} Provisions ·{' '}
                    {arch.startingItems.map((id) => book.items[id]?.name ?? id).join(', ')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="gb-stats-grid" style={{ maxWidth: '560px' }}>
            <div className="gb-stat-box">
              <span className="gb-stat-name">SKILL (1d6+6)</span>
              <div className="gb-dice-row">
                <DieSvg value={rolledDraft.rolls.skill} size={28} />
                <strong style={{ fontSize: '1.25rem' }}>{rolledDraft.stats.skill}</strong>
              </div>
            </div>
            <div className="gb-stat-box">
              <span className="gb-stat-name">STAMINA (2d6+12)</span>
              <div className="gb-dice-row">
                <DieSvg value={rolledDraft.rolls.stamina[0]} size={26} />
                <DieSvg value={rolledDraft.rolls.stamina[1]} size={26} />
                <strong style={{ fontSize: '1.25rem' }}>{rolledDraft.stats.stamina}</strong>
              </div>
            </div>
            <div className="gb-stat-box">
              <span className="gb-stat-name">LUCK (1d6+6)</span>
              <div className="gb-dice-row">
                <DieSvg value={rolledDraft.rolls.luck} size={28} />
                <strong style={{ fontSize: '1.25rem' }}>{rolledDraft.stats.luck}</strong>
              </div>
            </div>
          </div>

          <div className="action-row">
            <button type="button" className="primary-button" onClick={handleBeginQuest}>
              Turn to §{book.startSectionId} — Begin Quest
            </button>
            <button type="button" className="ghost-button" onClick={handleReroll}>
              Re-roll Dice
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => setState((prev) => ({ ...prev, phase: 'title' }))}
            >
              Back
            </button>
          </div>
        </section>
      )}

      {/* MAIN PLAYING / ENDING VIEW */}
      {(state.phase === 'playing' || state.phase === 'ending') && (
        <>
          <div className="action-row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="gb-pill">Act {currentSection.chapter}</span>
              <span className="gb-pill">{currentSection.location}</span>
              <span className="muted" style={{ fontSize: '0.84rem' }}>
                Turn {state.turns} · {state.visitedSections.length} passages visited
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="ghost-button"
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setShowMap((v) => !v)}
              >
                {showMap ? 'Hide Map' : 'Show Map'}
              </button>
              <button
                type="button"
                className="ghost-button"
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setState(createInitialTitleState(book))}
              >
                Title Screen
              </button>
            </div>
          </div>

          <div className="gb-layout">
            <main className="gb-page">
              <div className="gb-page-header">
                <div>
                  <span className="gb-eyebrow">
                    Act {currentSection.chapter} · {currentSection.location}
                  </span>
                  <h2>{currentSection.title}</h2>
                </div>
                <span className="gb-section-num" aria-label={`Section ${currentSection.id}`}>
                  §{currentSection.id}
                </span>
              </div>

              <div className="gb-prose">
                {currentSection.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              {/* ACTIVE COMBAT */}
              {state.phase === 'playing' && state.combat && (
                <CombatPanel
                  book={book}
                  state={state}
                  onFightRound={handleFightRound}
                  onTestLuck={handleCombatLuck}
                  onContinue={handleCombatContinue}
                  onFlee={handleFlee}
                  onUseItem={handleUseItem}
                />
              )}

              {/* RIDDLE CHALLENGE */}
              {state.phase === 'playing' && !state.combat && currentSection.riddle && (
                <div className="gb-riddle-box">
                  <strong>{currentSection.riddle.prompt}</strong>
                  <form className="gb-riddle-form" onSubmit={handleRiddleSubmit}>
                    <input
                      className="gb-input"
                      type="text"
                      value={riddleInput}
                      onChange={(e) => setRiddleInput(e.target.value)}
                      placeholder={currentSection.riddle.placeholder ?? 'Enter answer...'}
                      aria-label="Riddle answer"
                    />
                    <button type="submit" className="primary-button">
                      Speak Answer
                    </button>
                  </form>
                  {currentSection.riddle.hint && (
                    <span className="muted" style={{ fontSize: '0.82rem' }}>
                      Hint: {currentSection.riddle.hint}
                    </span>
                  )}
                  {riddleFeedback && (
                    <span style={{ color: '#c92a2a', fontSize: '0.85rem', fontWeight: 600 }}>
                      {riddleFeedback}
                    </span>
                  )}
                </div>
              )}

              {/* CHOICES */}
              {state.phase === 'playing' && (!state.combat || state.combat.victory) && (
                <div className="gb-choices">
                  {currentSection.choices.map((choice) => {
                    const check = evaluateCondition(book, state, choice.condition, choice.costGold)
                    const tag = !check.met
                      ? check.reason
                      : choice.luckTest
                        ? 'Test Luck'
                        : choice.skillTest
                          ? 'Test Skill'
                          : choice.costGold
                            ? `-${choice.costGold}g`
                            : `→ §${choice.target}`
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        className="gb-choice-btn"
                        disabled={!check.met}
                        onClick={() => handleChoice(choice.id)}
                      >
                        <span>{choice.label}</span>
                        <span className="gb-choice-tag">{tag}</span>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* ENDING BANNER */}
              {state.phase === 'ending' && endingInfo && (
                <div className={`gb-ending-banner ${endingInfo.rank}`}>
                  <span className="gb-eyebrow">Adventure Concluded</span>
                  <h3 style={{ margin: 0, fontFamily: 'Georgia, serif' }}>{endingInfo.title}</h3>
                  <p style={{ margin: 0, lineHeight: 1.6 }}>{endingInfo.epilogue}</p>
                  <div className="action-row" style={{ marginTop: '0.35rem' }}>
                    <button type="button" className="primary-button" onClick={handleStartCreate}>
                      Play Again (New Roll)
                    </button>
                    {state.mode === 'standard' && state.bookmark && (
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={() => {
                          setState(restoreBookmark(state))
                          play('pop')
                        }}
                      >
                        Rewind to Bookmark (§{state.bookmark.sectionId})
                      </button>
                    )}
                    <button type="button" className="ghost-button" onClick={() => setModal('codex')}>
                      View Codex
                    </button>
                  </div>
                </div>
              )}

              {/* RECENT CHRONICLE LOG */}
              <div className="gb-log-strip">
                <strong>Chronicle Log</strong>
                <ul>
                  {state.log.slice(-4).map((entry, idx) => (
                    <li key={idx}>{entry}</li>
                  ))}
                </ul>
              </div>
            </main>

            <AdventureSheet
              book={book}
              state={state}
              onEatProvision={handleEatProvision}
              onUseItem={handleUseItem}
              onSaveBookmark={() => {
                setState(saveBookmark(state))
                play('click')
              }}
              onRestoreBookmark={() => {
                setState(restoreBookmark(state))
                play('pop')
              }}
              onOpenSlots={() => setModal('slots')}
              onOpenCodex={() => setModal('codex')}
            />
          </div>

          {showMap && <ChronicleMap book={book} state={state} />}
        </>
      )}

      {/* SAVE SLOTS MODAL */}
      {modal === 'slots' && (
        <div className="gb-modal-backdrop" onClick={() => setModal('none')}>
          <div className="gb-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Save Slots">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Save Slots</h3>
              <button type="button" className="ghost-button" onClick={() => setModal('none')}>
                Close
              </button>
            </div>
            {[1, 2, 3].map((slotNum) => {
              const entry = slots[String(slotNum)]
              return (
                <div key={slotNum} className="gb-slot-card">
                  <div>
                    <strong>
                      Slot {slotNum}: {entry ? `${entry.heroName} — §${entry.sectionId}` : 'Empty'}
                    </strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>
                      {entry
                        ? `${entry.sectionTitle} · STAMINA ${entry.stamina}/${entry.maxStamina}`
                        : 'No saved adventure'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {hasSavedRun && (
                      <button
                        type="button"
                        className="ghost-button gb-mini-btn"
                        onClick={() => handleSaveToSlot(slotNum)}
                      >
                        Save
                      </button>
                    )}
                    {entry && (
                      <button
                        type="button"
                        className="primary-button gb-mini-btn"
                        onClick={() => handleLoadSlot(slotNum)}
                      >
                        Load
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* CODEX MODAL */}
      {modal === 'codex' && (
        <div className="gb-modal-backdrop" onClick={() => setModal('none')}>
          <div className="gb-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Adventure Codex">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Codex — {book.title}</h3>
              <button type="button" className="ghost-button" onClick={() => setModal('none')}>
                Close
              </button>
            </div>
            <div>
              <span className="gb-eyebrow">
                Endings Discovered ({(codex.endingsByBook[book.id] ?? []).length}/{allBookEndings.length})
              </span>
              <ul className="gb-item-list" style={{ marginTop: '0.4rem' }}>
                {allBookEndings.map((end) => {
                  const unlocked = (codex.endingsByBook[book.id] ?? []).includes(end.id)
                  return (
                    <li key={end.id} className="gb-item-row">
                      <div>
                        <strong>{unlocked ? end.title : '??? (Undiscovered Ending)'}</strong>
                        <span className="gb-item-desc">
                          {unlocked ? end.epilogue : 'Explore other routes and choices to unlock.'}
                        </span>
                      </div>
                      <span className="gb-badge">{unlocked ? end.rank : 'Locked'}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
            <div>
              <span className="gb-eyebrow">
                Bestiary Defeated ({(codex.bestiaryByBook[book.id] ?? []).length}/{allBookEnemies.length})
              </span>
              <ul className="gb-item-list" style={{ marginTop: '0.4rem' }}>
                {allBookEnemies.map((enemy) => {
                  const slain = (codex.bestiaryByBook[book.id] ?? []).includes(enemy.id)
                  return (
                    <li key={enemy.id} className="gb-item-row">
                      <div>
                        <strong>{slain ? enemy.name : 'Unknown Foe'}</strong>
                        <span className="gb-item-desc">
                          {slain
                            ? `SKILL ${enemy.skill} · STAMINA ${enemy.stamina} — ${enemy.description}`
                            : 'Not yet vanquished.'}
                        </span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT CUSTOM BOOK JSON MODAL */}
      {modal === 'import' && (
        <div className="gb-modal-backdrop" onClick={() => setModal('none')}>
          <div className="gb-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Import Book JSON">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Import Custom Gamebook JSON</h3>
              <button type="button" className="ghost-button" onClick={() => setModal('none')}>
                Close
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              Paste a valid AdventureBook JSON (Sci-Fi, Noir, Horror, or Fantasy). The engine automatically validates all section links and reachability.
            </p>
            <textarea
              className="gb-input"
              rows={8}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"id":"my-book","title":"...","startSectionId":"1",...}'
            />
            {importError && (
              <span style={{ color: '#c92a2a', fontSize: '0.85rem', fontWeight: 600 }}>
                {importError}
              </span>
            )}
            <div className="action-row">
              <button type="button" className="primary-button" onClick={handleImportBook}>
                Validate &amp; Load Book
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
