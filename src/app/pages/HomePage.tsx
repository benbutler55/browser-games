import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { GameCard } from '../../components/GameCard'
import { games } from '../../games/registry'

export function HomePage() {
  useEffect(() => {
    document.title = 'Browser Games — Static Arcade Lounge'
  }, [])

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
            Arcade classics, logic puzzles, board strategy, and card games — all running directly
            in your browser with local persistence and zero backend required.
          </p>
          <div className="hero-actions">
            <Link to={`/games/${games[0].slug}`} className="primary-button">
              Play {games[0].name}
            </Link>
            <button type="button" onClick={scrollToGames} className="ghost-button">
              Browse games
            </button>
          </div>
          <div className="hero-grid">
            <article className="stat-card">
              <strong>{games.length} games</strong>
              <p>All {games.length} games are playable right now across multiple genres.</p>
            </article>
            <article className="stat-card">
              <strong>Static</strong>
              <p>Local-friendly and GitHub Pages-ready with no backend required.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="games">
        <div className="section-heading">
          <h2>Game lineup</h2>
          <p>Pick a route and start playing.</p>
        </div>
        <div className="games-grid">
          {games.map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </div>
      </section>
    </>
  )
}
