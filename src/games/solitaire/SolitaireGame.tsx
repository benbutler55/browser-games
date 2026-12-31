import { useCallback, useMemo, useState, type DragEvent } from 'react'
import { useGameTimer } from '../../lib/useGameTimer'
import { useKeyboardShortcut } from '../../lib/useKeyboardShortcut'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  autoMoveAvailableCardsToFoundations,
  canAutoComplete,
  canSelectFoundation,
  createInitialGame,
  drawFromStock,
  findFoundationTarget,
  formatCardLabel,
  formatRank,
  formatSuitGlyph,
  getSelectedCards,
  hasLegalMove,
  isRed,
  isValidTableauSelection,
  isWon,
  moveToFoundation,
  moveToTableau,
} from './gameLogic'
import type { GameState, Selection } from './gameLogic'

const MAX_UNDO = 50

export function SolitaireGame() {
  const [wins, setWins] = useLocalStorage<number>('solitaire-wins', 0)
  const [losses, setLosses] = useLocalStorage<number>('solitaire-losses', 0)
  const [drawCount, setDrawCount] = useLocalStorage<1 | 3>('solitaire-draw-count', 3)
  const [gameState, setGameState] = useState<GameState>(() => createInitialGame())
  const [history, setHistory] = useState<GameState[]>([])
  const [selection, setSelection] = useState<Selection | null>(null)
  const [dragSelection, setDragSelection] = useState<Selection | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [moves, setMoves] = useState(0)
  const [hasStarted, setHasStarted] = useState(false)
  const [lossRecorded, setLossRecorded] = useState(false)

  const won = useMemo(() => isWon(gameState), [gameState])
  const lost = useMemo(() => !won && !hasLegalMove(gameState, drawCount), [gameState, won, drawCount])
  const autoCompletable = useMemo(() => canAutoComplete(gameState), [gameState])
  const selectedCards = selection ? getSelectedCards(gameState, selection) : []
  const { seconds, reset: resetTimer } = useGameTimer(hasStarted && !won && !lost)
  const { play } = useSound()

  const statusMessage = won
    ? 'You solved the deck. Start a new deal to play again.'
    : lost
      ? 'No legal moves remain in this deal. Undo or start a new deal.'
      : dragSelection
        ? 'Drag the selected card or run onto a valid tableau column or foundation.'
        : selection
          ? `Selected ${selectedCards.length > 1 ? `${selectedCards.length} cards` : formatCardLabel(selectedCards[0])}. Choose a valid tableau or foundation target.`
          : autoCompletable
            ? 'All cards are revealed! Click Auto-complete to finish the deal.'
            : gameState.stock.length === 0 && gameState.waste.length === 0
              ? 'No stock cards remain. Work the tableau and foundations to finish the deal.'
              : 'Click stock to draw, click/drag cards to move, or double-click a card to send it to a foundation.'

  function commitState(nextState: GameState, moveCount = 1) {
    if (!won && isWon(nextState)) {
      setWins((currentWins) => currentWins + 1)
      play('success')
    } else if (!lossRecorded && !isWon(nextState) && !hasLegalMove(nextState, drawCount)) {
      setLosses((l) => l + 1)
      setLossRecorded(true)
      play('fail')
    } else {
      play('move')
    }

    setHistory((prev) => {
      const next = [...prev, gameState]
      if (next.length > MAX_UNDO) next.shift()
      return next
    })
    setGameState(nextState)
    setSelection(null)
    setDragSelection(null)
    setDropTarget(null)
    setMoves((currentMoves) => currentMoves + moveCount)
    setHasStarted(true)
  }

  const handleUndo = useCallback(() => {
    if (history.length === 0 || won) return
    const previous = history[history.length - 1]
    setGameState(previous)
    setHistory((h) => h.slice(0, -1))
    setSelection(null)
    setDragSelection(null)
    setDropTarget(null)
    setMoves((m) => Math.max(0, m - 1))
  }, [history, won])

  useKeyboardShortcut('u', handleUndo)

  function resetGame(nextDrawCount = drawCount) {
    if (hasStarted && !won && !lossRecorded) {
      setLosses((l) => l + 1)
    }

    setDrawCount(nextDrawCount)
    setGameState(createInitialGame())
    setHistory([])
    setSelection(null)
    setDragSelection(null)
    setDropTarget(null)
    setMoves(0)
    resetTimer()
    setHasStarted(false)
    setLossRecorded(false)
  }

  function resetStats() {
    setWins(0)
    setLosses(0)
  }

  function handleStockClick() {
    if (won || lost) return

    const result = drawFromStock(gameState, drawCount)
    if (!result.moved) return

    commitState(result.state)
  }

  function handleAutoFoundation() {
    if (won || lost) return

    const result = autoMoveAvailableCardsToFoundations(gameState)
    if (result.movedCount === 0) return

    commitState(result.state, result.movedCount)
  }

  function tryQuickSendToFoundation(nextSelection: Selection): boolean {
    if (won || lost) return false
    const cards = getSelectedCards(gameState, nextSelection)
    if (cards.length !== 1) return false
    const targetIdx = findFoundationTarget(gameState, cards[0])
    if (targetIdx === -1) return false
    const nextState = moveToFoundation(gameState, nextSelection, targetIdx)
    if (!nextState) return false
    commitState(nextState)
    return true
  }

  function handleWasteClick() {
    if (won || lost || gameState.waste.length === 0) return

    if (selection?.type === 'waste') {
      setSelection(null)
      return
    }

    setSelection({ type: 'waste' })
  }

  function handleDragStart(event: DragEvent<HTMLElement>, nextSelection: Selection) {
    if (won || lost) {
      event.preventDefault()
      return
    }

    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', 'solitaire-card')
    setDragSelection(nextSelection)
    setSelection(null)
  }

  function handleDragEnd() {
    setDragSelection(null)
    setDropTarget(null)
  }

  function handleFoundationDrop(foundationIndex: number) {
    if (won || lost) return
    const activeSelection = dragSelection ?? selection
    if (!activeSelection) return

    const nextState = moveToFoundation(gameState, activeSelection, foundationIndex)
    if (nextState) {
      commitState(nextState)
      return
    }

    setDragSelection(null)
    setDropTarget(null)
  }

  function handleTableauDrop(targetPileIndex: number) {
    if (won || lost) return
    const activeSelection = dragSelection ?? selection
    if (!activeSelection) return

    const nextState = moveToTableau(gameState, activeSelection, targetPileIndex)
    if (nextState) {
      commitState(nextState)
      return
    }

    setDragSelection(null)
    setDropTarget(null)
  }

  function handleFoundationClick(pileIndex: number) {
    if (won || lost) return

    if (selection) {
      const nextState = moveToFoundation(gameState, selection, pileIndex)
      if (nextState) {
        commitState(nextState)
        return
      }
      setSelection(null)
      return
    }

    if (!canSelectFoundation(gameState, pileIndex)) return
    setSelection({ type: 'foundation', pileIndex })
  }

  function handleTableauCardClick(pileIndex: number, cardIndex: number) {
    if (won || lost) return

    const card = gameState.tableau[pileIndex][cardIndex]
    if (!card.faceUp) return

    if (selection) {
      if (
        selection.type === 'tableau' &&
        selection.pileIndex === pileIndex &&
        selection.cardIndex === cardIndex
      ) {
        setSelection(null)
        return
      }

      const nextState = moveToTableau(gameState, selection, pileIndex)
      if (nextState) {
        commitState(nextState)
        return
      }

      // Invalid target clears active selection instead of silently stealing it
      setSelection(null)
      return
    }

    const nextSelection: Selection = {
      type: 'tableau',
      pileIndex,
      cardIndex,
    }

    if (!isValidTableauSelection(gameState, nextSelection)) {
      return
    }

    setSelection(nextSelection)
  }

  function handleEmptyTableauClick(pileIndex: number) {
    if (won || lost || !selection) return
    const nextState = moveToTableau(gameState, selection, pileIndex)
    if (nextState) {
      commitState(nextState)
    } else {
      setSelection(null)
    }
  }

  function isCardSelected(pileIndex: number, cardIndex: number) {
    return (
      selection?.type === 'tableau' &&
      selection.pileIndex === pileIndex &&
      cardIndex >= selection.cardIndex
    )
  }

  const visibleWaste = drawCount === 3 ? gameState.waste.slice(-3) : gameState.waste.slice(-1)

  return (
    <article className="game-preview-card playable-card solitaire-game">
      <div className="play-header">
        <div>
          <span className="eyebrow">Playable now</span>
          <h2>Klondike Draw-{drawCount === 3 ? 'Three' : 'One'} Solitaire.</h2>
          <p>
            Click, double-click, or drag cards across piles with multi-step undo and auto-complete.
          </p>
        </div>

        <div className="mode-switch" role="tablist" aria-label="Draw mode">
          <button
            type="button"
            role="tab"
            aria-selected={drawCount === 1}
            className={drawCount === 1 ? 'segment-button active' : 'segment-button'}
            onClick={() => drawCount !== 1 && resetGame(1)}
          >
            Draw 1
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={drawCount === 3}
            className={drawCount === 3 ? 'segment-button active' : 'segment-button'}
            onClick={() => drawCount !== 3 && resetGame(3)}
          >
            Draw 3
          </button>
        </div>

        <div className="action-row solitaire-actions">
          <button className="primary-button" onClick={handleStockClick} type="button">
            {gameState.stock.length > 0 ? `Draw ${drawCount === 3 ? 'three' : 'one'}` : 'Recycle waste'}
          </button>
          <button
            className={autoCompletable ? 'primary-button' : 'ghost-button'}
            onClick={handleAutoFoundation}
            type="button"
          >
            {autoCompletable ? 'Auto-complete' : 'Auto to foundations'}
          </button>
          <button
            className="ghost-button"
            onClick={handleUndo}
            disabled={history.length === 0 || won}
            type="button"
          >
            Undo (U)
          </button>
          <button className="ghost-button" onClick={() => resetGame()} type="button">
            New deal
          </button>
          <button className="ghost-button" onClick={resetStats} type="button">
            Reset stats
          </button>
        </div>
      </div>

      <div className="solitaire-layout">
        <div className="solitaire-main">
          <div className="score-grid solitaire-meta-grid">
            <article className="score-card">
              <span className="score-label">Moves</span>
              <strong>{moves}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Time</span>
              <strong>{seconds}s</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Wins</span>
              <strong>{wins}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Losses</span>
              <strong>{losses}</strong>
            </article>
            <article className="score-card">
              <span className="score-label">Stock</span>
              <strong>{gameState.stock.length}</strong>
            </article>
          </div>

          <div className="status-panel" aria-live="polite">
            <strong>{statusMessage}</strong>
            <span>
              Any Ace can start any empty foundation. Build tableau columns down by alternating colors.
            </span>
          </div>

          <div className="solitaire-board-wrap">
            <div className="solitaire-board">
              <div className="solitaire-top-row">
                <div className="solitaire-deck-row">
                  <button className="solitaire-slot stock-slot" onClick={handleStockClick} type="button">
                    {gameState.stock.length > 0 ? (
                      <span className="solitaire-card-back">{gameState.stock.length}</span>
                    ) : (
                      <span className="slot-label">Recycle</span>
                    )}
                  </button>

                  <div className="solitaire-waste-fan">
                    {visibleWaste.length === 0 ? (
                      <button
                        className="solitaire-slot waste-slot"
                        onClick={handleWasteClick}
                        type="button"
                      >
                        <span className="slot-label">Waste</span>
                      </button>
                    ) : (
                      visibleWaste.map((card, idx) => {
                        const isTop = idx === visibleWaste.length - 1
                        return (
                          <button
                            key={card.id}
                            className={
                              isTop && selection?.type === 'waste'
                                ? 'solitaire-slot waste-slot waste-fanned-card selected-slot'
                                : 'solitaire-slot waste-slot waste-fanned-card'
                            }
                            style={{ left: `calc(${idx} * min(2.35rem, 23%))`, zIndex: idx + 1 }}
                            onClick={isTop ? handleWasteClick : undefined}
                            onDoubleClick={
                              isTop ? () => tryQuickSendToFoundation({ type: 'waste' }) : undefined
                            }
                            type="button"
                            disabled={!isTop}
                          >
                            <span
                              draggable={isTop && !lost && !won}
                              onDragEnd={handleDragEnd}
                              onDragStart={(event) => handleDragStart(event, { type: 'waste' })}
                            >
                              <CardView
                                card={card}
                                selected={isTop && selection?.type === 'waste'}
                                dragged={isTop && dragSelection?.type === 'waste'}
                              />
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>

                <div className="solitaire-foundations">
                  {gameState.foundations.map((foundation, pileIndex) => {
                    const topCard = foundation[foundation.length - 1]
                    const isSelected =
                      selection?.type === 'foundation' && selection.pileIndex === pileIndex

                    return (
                      <button
                        key={pileIndex}
                        className={
                          dropTarget === `foundation-${pileIndex}` || isSelected
                            ? 'solitaire-slot foundation-slot selected-slot'
                            : 'solitaire-slot foundation-slot'
                        }
                        onDragEnter={() => setDropTarget(`foundation-${pileIndex}`)}
                        onDragLeave={() =>
                          setDropTarget((currentTarget) =>
                            currentTarget === `foundation-${pileIndex}` ? null : currentTarget,
                          )
                        }
                        onDragOver={(event) => {
                          event.preventDefault()
                          setDropTarget(`foundation-${pileIndex}`)
                        }}
                        onDrop={(event) => {
                          event.preventDefault()
                          handleFoundationDrop(pileIndex)
                        }}
                        onClick={() => handleFoundationClick(pileIndex)}
                        type="button"
                      >
                        {topCard ? (
                          <span
                            draggable={!lost && !won}
                            onDragEnd={handleDragEnd}
                            onDragStart={(event) =>
                              handleDragStart(event, { type: 'foundation', pileIndex })
                            }
                          >
                            <CardView
                              card={topCard}
                              selected={isSelected}
                              dragged={
                                dragSelection?.type === 'foundation' &&
                                dragSelection.pileIndex === pileIndex
                              }
                            />
                          </span>
                        ) : (
                          <span className="slot-label foundation-label">A</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="solitaire-tableau">
                {gameState.tableau.map((pile, pileIndex) => {
                  // Compute cumulative vertical offsets so face-down -> face-up transitions have no gap
                  const offsets: number[] = []
                  let currentOffset = 0
                  for (let i = 0; i < pile.length; i += 1) {
                    offsets.push(currentOffset)
                    currentOffset += pile[i].faceUp ? 1.7 : 0.65
                  }

                  const pileMinHeight = Math.max(22, (offsets[offsets.length - 1] ?? 0) + 11.2)

                  return (
                    <div
                      className={
                        dropTarget === `tableau-${pileIndex}`
                          ? 'tableau-pile drop-target'
                          : 'tableau-pile'
                      }
                      style={{ minHeight: `${pileMinHeight}rem` }}
                      key={pileIndex}
                      onDragEnter={() => setDropTarget(`tableau-${pileIndex}`)}
                      onDragLeave={() =>
                        setDropTarget((currentTarget) =>
                          currentTarget === `tableau-${pileIndex}` ? null : currentTarget,
                        )
                      }
                      onDragOver={(event) => {
                        event.preventDefault()
                        setDropTarget(`tableau-${pileIndex}`)
                      }}
                      onDrop={(event) => {
                        event.preventDefault()
                        handleTableauDrop(pileIndex)
                      }}
                    >
                      {pile.length === 0 ? (
                        <button
                          className={
                            dropTarget === `tableau-${pileIndex}`
                              ? 'solitaire-slot tableau-slot empty-tableau selected-slot'
                              : 'solitaire-slot tableau-slot empty-tableau'
                          }
                          onClick={() => handleEmptyTableauClick(pileIndex)}
                          type="button"
                        >
                          <span className="slot-label">King</span>
                        </button>
                      ) : null}

                      {pile.map((card, cardIndex) => {
                        const isTop = cardIndex === pile.length - 1
                        return (
                          <button
                            key={card.id}
                            className={
                              isCardSelected(pileIndex, cardIndex)
                                ? 'tableau-card selected-card'
                                : 'tableau-card'
                            }
                            onClick={() => handleTableauCardClick(pileIndex, cardIndex)}
                            onDoubleClick={
                              isTop && card.faceUp
                                ? () =>
                                    tryQuickSendToFoundation({
                                      type: 'tableau',
                                      pileIndex,
                                      cardIndex,
                                    })
                                : undefined
                            }
                            style={{ top: `${offsets[cardIndex]}rem` }}
                            type="button"
                            draggable={
                              !lost &&
                              !won &&
                              card.faceUp &&
                              isValidTableauSelection(gameState, {
                                type: 'tableau',
                                pileIndex,
                                cardIndex,
                              })
                            }
                            onDragEnd={handleDragEnd}
                            onDragStart={(event) =>
                              handleDragStart(event, {
                                type: 'tableau',
                                pileIndex,
                                cardIndex,
                              })
                            }
                          >
                            <CardView
                              card={card}
                              selected={isCardSelected(pileIndex, cardIndex)}
                              dragged={
                                dragSelection?.type === 'tableau' &&
                                dragSelection.pileIndex === pileIndex &&
                                cardIndex >= dragSelection.cardIndex
                              }
                            />
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <aside className="solitaire-side">
          <article className="game-detail">
            <strong>Current ruleset</strong>
            <ul className="rule-list">
              <li>Switch between Draw 1 and Draw 3 at any time (starts a fresh deal).</li>
              <li>Any Ace can start any empty foundation; climb Ace to King by suit.</li>
              <li>Double-click any exposed card to send it straight to a valid foundation.</li>
              <li>Press U or click Undo to step back up to {MAX_UNDO} moves.</li>
            </ul>
          </article>

          <article className="game-detail">
            <strong>Play tips</strong>
            <ul className="rule-list">
              <li>Turn over hidden tableau cards early; fresh information opens new lines.</li>
              <li>Use Auto-complete once every tableau card is face-up and the stock is empty.</li>
              <li>Leave empty tableau slots open for Kings that uncover hidden cards.</li>
            </ul>
          </article>
        </aside>
      </div>
    </article>
  )
}

type CardViewProps = {
  card: GameState['stock'][number]
  selected?: boolean
  dragged?: boolean
}

function CardView({ card, selected = false, dragged = false }: CardViewProps) {
  if (!card.faceUp) {
    return (
      <span
        className={[
          'solitaire-playing-card face-down',
          selected ? 'selected-face' : '',
          dragged ? 'dragged-face' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
    )
  }

  const rank = formatRank(card.rank)
  const suitGlyph = formatSuitGlyph(card.suit)
  const faceClassName = [
    'solitaire-playing-card',
    isRed(card) ? 'red-card' : '',
    selected ? 'selected-face' : '',
    dragged ? 'dragged-face' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={faceClassName} aria-label={formatCardLabel(card)}>
      <span className="card-corner top-left">
        <span>{rank}</span>
        <span>{suitGlyph}</span>
      </span>
      <span className="card-corner bottom-right" aria-hidden="true">
        <span>{rank}</span>
        <span>{suitGlyph}</span>
      </span>
      {card.rank <= 10 ? (
        <span className={`card-pips rank-${card.rank}`} aria-hidden="true">
          {getPipRows(card.rank).map((count, rowIndex) => (
            <span
              className={count === 1 ? 'pip-row center' : 'pip-row'}
              key={`${card.id}-${rowIndex}`}
            >
              {Array.from({ length: count }, (_, pipIndex) => (
                <span className="pip" key={`${card.id}-${rowIndex}-${pipIndex}`}>
                  {suitGlyph}
                </span>
              ))}
            </span>
          ))}
        </span>
      ) : (
        <span className="face-illustration" aria-hidden="true">
          <span className="face-badge">{rank}</span>
          <span className="face-suit">{suitGlyph}</span>
          <span className="face-frame" />
        </span>
      )}
    </span>
  )
}

function getPipRows(rank: number) {
  switch (rank) {
    case 1:
      return [1]
    case 2:
      return [1, 1]
    case 3:
      return [1, 1, 1]
    case 4:
      return [2, 2]
    case 5:
      return [2, 1, 2]
    case 6:
      return [2, 2, 2]
    case 7:
      return [2, 1, 2, 2]
    case 8:
      return [2, 2, 2, 2]
    case 9:
      return [2, 2, 1, 2, 2]
    case 10:
      return [2, 2, 2, 2, 2]
    default:
      return [1]
  }
}
