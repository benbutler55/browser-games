import { Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { GameDefinition } from '../games/types'
import { recordRecentlyPlayed } from '../lib/saveManager'

type GameFrameProps = {
  game: GameDefinition
}

export function GameFrame({ game }: GameFrameProps) {
  const Experience = game.playable ?? game.preview
  const [showInfo, setShowInfo] = useState(false)
  const [focusMode, setFocusMode] = useState(false)

  useEffect(() => {
    recordRecentlyPlayed(game.slug)
  }, [game.slug])

  return (
    <section className={focusMode ? 'game-frame focus-mode' : 'game-frame'}>
      <div className="compact-frame-header">
        <div className="compact-frame-title">
          <Link to="/" className="back-link" aria-label="Back to arcade lounge">
            ← Lounge
          </Link>
          <span className="game-card-icon small-icon" aria-hidden="true">
            {game.icon ?? '🎮'}
          </span>
          <div>
            <h1>{game.name}</h1>
            <div className="compact-meta-inline">
              <span className="tag">{game.genre}</span>
              {game.estimatedTime && <span className="meta-note">{game.estimatedTime}</span>}
            </div>
          </div>
        </div>

        <div className="compact-frame-actions">
          <button
            type="button"
            className={showInfo ? 'pill-link active' : 'ghost-button'}
            onClick={() => setShowInfo((s) => !s)}
            aria-expanded={showInfo}
          >
            {showInfo ? 'Hide controls' : 'Controls & info'}
          </button>
          <button
            type="button"
            className={focusMode ? 'pill-link active' : 'ghost-button'}
            onClick={() => setFocusMode((f) => !f)}
            aria-pressed={focusMode}
          >
            {focusMode ? 'Exit focus' : 'Focus mode'}
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="frame-info-drawer">
          <p>{game.description}</p>
          <div className="game-meta">
            <span>
              <strong>Controls:</strong> {game.controls}
            </span>
            <span>
              <strong>Mode:</strong> {game.initialMode}
            </span>
          </div>
        </div>
      )}

      <div id="game-experience">
        {Experience ? (
          <Suspense
            fallback={
              <div className="panel" style={{ padding: '32px', textAlign: 'center' }} role="status">
                Loading {game.name}…
              </div>
            }
          >
            <Experience />
          </Suspense>
        ) : (
          <div className="panel" style={{ padding: '32px', textAlign: 'center' }}>
            {game.name} is coming soon.
          </div>
        )}
      </div>
    </section>
  )
}
