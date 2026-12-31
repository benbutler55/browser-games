import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { GameCard } from '../../components/GameCard'
import { games, getGameBySlug } from '../../games/registry'
import type { GameGenre } from '../../games/types'
import { getRecentlyPlayed } from '../../lib/saveManager'

export function HomePage() {
  const [selectedGenre, setSelectedGenre] = useState<'All' | GameGenre>('All')
  const [search, setSearch] = useState('')
  const [recentSlugs] = useState(() => getRecentlyPlayed())

  useEffect(() => {
    document.title = 'Browser Games — Static Arcade Lounge'
  }, [])

  const genres = useMemo(() => {
    const unique = Array.from(new Set(games.map((g) => g.genre)))
    return ['All', ...unique] as ('All' | GameGenre)[]
  }, [])

  const recentGames = useMemo(
    () =>
      recentSlugs
        .map((entry) => getGameBySlug(entry.slug))
        .filter((g): g is NonNullable<typeof g> => Boolean(g)),
    [recentSlugs],
  )

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase()
    return games.filter((game) => {
      if (selectedGenre !== 'All' && game.genre !== selectedGenre) return false
      if (!q) return true
      return (
        game.name.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q) ||
        game.genre.toLowerCase().includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [selectedGenre, search])

  function scrollToGames() {
    document.getElementById('games')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <section className="hero hero-single">
        <div className="panel hero-copy">
          <span className="eyebrow">{games.length} games ready to play</span>
          <h1>Choose a game and jump straight in.</h1>
          <p>
            Classic arcade games, deduction puzzles, board strategy, solitaire, and tabletop
            adventures — all running locally in your browser with automatic local saves.
          </p>
          <div className="hero-actions">
            <Link
              to={`/games/${recentGames[0]?.slug ?? games[0].slug}`}
              className="primary-button"
            >
              {recentGames[0] ? `Continue ${recentGames[0].name}` : `Play ${games[0].name}`}
            </Link>
            <button type="button" onClick={scrollToGames} className="ghost-button">
              Browse all {games.length} games
            </button>
          </div>
        </div>
      </section>

      {recentGames.length > 0 && (
        <section className="section" aria-label="Recently played">
          <div className="section-heading">
            <h2>Continue playing</h2>
            <p>Jump back into your recent sessions.</p>
          </div>
          <div className="recent-strip">
            {recentGames.map((game) => (
              <Link
                key={game.slug}
                to={`/games/${game.slug}`}
                className="recent-pill panel"
              >
                <span className="recent-icon" aria-hidden="true">
                  {game.icon ?? '🎮'}
                </span>
                <span>
                  <strong>{game.name}</strong>
                  <small>{game.genre}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section" id="games">
        <div className="section-heading-row">
          <div className="section-heading">
            <h2>Game lineup</h2>
            <p>Filter by genre or search by title, mechanic, or tag.</p>
          </div>
          <input
            type="search"
            className="search-input lounge-search"
            placeholder="Filter games…"
            aria-label="Filter games"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="genre-filter-row" role="tablist" aria-label="Filter by genre">
          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              role="tab"
              aria-selected={selectedGenre === genre}
              className={selectedGenre === genre ? 'pill-link active' : 'pill-link'}
              onClick={() => setSelectedGenre(genre)}
            >
              {genre}
            </button>
          ))}
        </div>

        {filteredGames.length === 0 ? (
          <div className="panel" style={{ padding: '28px', textAlign: 'center' }}>
            <p className="meta-note" style={{ margin: '0 0 12px' }}>
              No games match your filter.
            </p>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setSelectedGenre('All')
                setSearch('')
              }}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="games-grid">
            {filteredGames.map((game) => (
              <GameCard key={game.slug} game={game} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
