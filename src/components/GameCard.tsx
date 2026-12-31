import { Link } from 'react-router-dom'
import type { GameDefinition } from '../games/types'

type GameCardProps = {
  game: GameDefinition
}

export function GameCard({ game }: GameCardProps) {
  return (
    <Link to={`/games/${game.slug}`} className="game-card">
      <div className="game-card-header">
        <div className="game-card-title-group">
          <span className="game-card-icon" aria-hidden="true">
            {game.icon ?? '🎮'}
          </span>
          <div>
            <h3>{game.name}</h3>
            {game.estimatedTime && (
              <span className="meta-note">{game.estimatedTime}</span>
            )}
          </div>
        </div>
        <span className="tag">{game.genre}</span>
      </div>

      <p>{game.description}</p>

      <div className="tag-row">
        {game.tags.map((tag) => (
          <span className="tag subtle-tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>

      <div className="game-card-footer">
        <span className="meta-note">{game.highlights[0]}</span>
        <span className="ghost-button">{game.playable ? 'Play' : 'Open'}</span>
      </div>
    </Link>
  )
}
