import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { games } from '../../games/registry'
import { exportAllSaves, importAllSaves } from '../../lib/saveManager'
import { useSound } from '../../lib/useSound'
import { useTheme } from '../../lib/useTheme'

export function AppShell() {
  const { theme, setTheme } = useTheme()
  const { muted, toggleMute, play } = useSound()
  const [menuOpen, setMenuOpen] = useState(false)
  const [switcherOpen, setSwitcherOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [backupMessage, setBackupMessage] = useState('')
  const [importText, setImportText] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  // Cmd/Ctrl+K or Escape shortcut for quick game switcher
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSwitcherOpen((open) => !open)
        setQuery('')
      } else if (event.key === 'Escape') {
        setMenuOpen(false)
        setSwitcherOpen(false)
        setBackupOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (switcherOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20)
    }
  }, [switcherOpen])

  const gamesByGenre = useMemo(() => {
    const grouped = new Map<string, typeof games>()
    for (const game of games) {
      const list = grouped.get(game.genre) ?? []
      list.push(game)
      grouped.set(game.genre, list)
    }
    return Array.from(grouped.entries())
  }, [])

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return games
    return games.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.genre.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [query])

  function handleExportSaves() {
    const json = exportAllSaves()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `browser-games-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    setBackupMessage('Save backup downloaded!')
  }

  function handleImportSaves() {
    try {
      const count = importAllSaves(importText)
      setBackupMessage(`Restored ${count} saved entries. Reloading…`)
      window.setTimeout(() => window.location.reload(), 600)
    } catch {
      setBackupMessage('Invalid backup JSON. Please paste an exported backup file.')
    }
  }

  return (
    <div className="shell">
      <header className="topbar compact-topbar">
        <NavLink to="/" className="brand">
          <div className="brand-mark" aria-hidden="true">
            BG
          </div>
          <div className="brand-copy">
            <strong>Browser Games</strong>
            <span>Static arcade lounge</span>
          </div>
        </NavLink>

        <div className="topbar-controls">
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? 'pill-link active' : 'pill-link')}
          >
            Lounge
          </NavLink>

          <div className="games-menu-anchor">
            <button
              type="button"
              className={menuOpen ? 'pill-link active' : 'pill-link'}
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              Games ({games.length}) ▾
            </button>

            {menuOpen && (
              <div className="games-dropdown panel" role="menu" aria-label="All games">
                {gamesByGenre.map(([genre, list]) => (
                  <div key={genre} className="games-dropdown-group">
                    <span className="games-dropdown-heading">{genre}</span>
                    <div className="games-dropdown-list">
                      {list.map((game) => (
                        <NavLink
                          key={game.slug}
                          to={`/games/${game.slug}`}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            isActive ? 'dropdown-item active' : 'dropdown-item'
                          }
                        >
                          <span className="dropdown-icon" aria-hidden="true">
                            {game.icon ?? '🎮'}
                          </span>
                          <span>{game.name}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="ghost-button icon-pill"
            onClick={() => {
              setSwitcherOpen(true)
              setQuery('')
            }}
            aria-label="Quick switch games (Ctrl+K)"
            title="Quick switch games (Ctrl+K)"
          >
            Search <kbd className="kbd-hint">⌘K</kbd>
          </button>

          <button
            type="button"
            className="ghost-button icon-pill"
            onClick={() => {
              setBackupOpen(true)
              setBackupMessage('')
              setImportText('')
            }}
            aria-label="Backup or restore saves"
            title="Backup / Restore local saves"
          >
            Saves
          </button>

          <button
            type="button"
            className="ghost-button icon-pill"
            onClick={() => {
              toggleMute()
              if (muted) {
                window.setTimeout(() => play('click'), 30)
              }
            }}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound: Off' : 'Sound: On'}
          >
            {muted ? '🔇 Off' : '🔊 On'}
          </button>

          <button
            type="button"
            className="ghost-button icon-pill"
            onClick={() =>
              setTheme(
                theme === 'dark'
                  ? 'light'
                  : theme === 'light'
                    ? 'system'
                    : 'dark',
              )
            }
            aria-label="Toggle theme"
            title={`Theme: ${theme}`}
          >
            {theme === 'dark' ? '☾ Dark' : theme === 'light' ? '☀ Light' : '◐ Auto'}
          </button>
        </div>
      </header>

      <main className="content">
        <Outlet />
      </main>

      {switcherOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Quick game switcher"
          onClick={() => setSwitcherOpen(false)}
        >
          <div className="modal-card panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>Jump to a game</strong>
              <button
                type="button"
                className="ghost-button"
                onClick={() => setSwitcherOpen(false)}
              >
                Close
              </button>
            </div>
            <input
              ref={searchInputRef}
              type="search"
              className="search-input"
              placeholder="Search games by name, genre, or tag…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredGames.length > 0) {
                  setSwitcherOpen(false)
                  navigate(`/games/${filteredGames[0].slug}`)
                }
              }}
            />
            <div className="switcher-list">
              {filteredGames.length === 0 ? (
                <p className="meta-note">No games match &ldquo;{query}&rdquo;.</p>
              ) : (
                filteredGames.map((game) => (
                  <button
                    key={game.slug}
                    type="button"
                    className="switcher-item"
                    onClick={() => {
                      setSwitcherOpen(false)
                      navigate(`/games/${game.slug}`)
                    }}
                  >
                    <span className="dropdown-icon" aria-hidden="true">
                      {game.icon ?? '🎮'}
                    </span>
                    <span className="switcher-item-copy">
                      <strong>{game.name}</strong>
                      <span>{game.description}</span>
                    </span>
                    <span className="tag">{game.genre}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {backupOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Backup and restore saves"
          onClick={() => setBackupOpen(false)}
        >
          <div className="modal-card panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>Backup &amp; Restore Local Saves</strong>
              <button
                type="button"
                className="ghost-button"
                onClick={() => setBackupOpen(false)}
              >
                Close
              </button>
            </div>
            <p className="meta-note" style={{ margin: 0 }}>
              Export all high scores, stats, and RPG campaign saves as JSON, or paste a backup to restore on another device.
            </p>
            <div className="action-row">
              <button type="button" className="primary-button" onClick={handleExportSaves}>
                Download JSON backup
              </button>
            </div>
            <textarea
              className="backup-textarea"
              rows={5}
              placeholder="Paste exported JSON backup here to restore…"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <div className="action-row">
              <button
                type="button"
                className="ghost-button"
                disabled={importText.trim().length === 0}
                onClick={handleImportSaves}
              >
                Restore from JSON
              </button>
            </div>
            {backupMessage && (
              <p className="status-banner" role="status" aria-live="polite">
                {backupMessage}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
