# Browser Games

Browser Games is a static web app hosting a collection of 14 polished, browser-playable games spanning Arcade, Puzzle, Strategy, Card, Word, and RPG genres. It runs locally with zero backend and deploys cleanly to GitHub Pages.

## Repo summary

- Purpose: host a multi-game browser experience with a shared shell, local save backup/restore, and room for future expansion.
- Stack: `Vite 8`, `React 19`, `TypeScript`, `react-router-dom`, `Vitest`, Web Workers, Web Audio API.
- Deployment model: fully static, GitHub Pages-friendly (`HashRouter` + relative `base: './'`).
- UI direction: clean, responsive light & dark interface with per-game code splitting, `⌘K` quick switcher, genre filtering, and Focus mode.

## Current status

The repo contains the shared application foundation plus **14 playable games**:

- **Shared shell & UX**: lazy-loaded per-game chunks, `⌘K` / `Ctrl+K` quick-switcher modal, grouped genre menu, Home search & genre filter tabs, Continue Playing strip, compact `GameFrame` with collapsible How-to-Play drawer and Focus mode, `NotFoundPage` fallback, and per-route document titles.
- **Audio, Theme & Persistence**: Web Audio synthesized SFX (`useSound`) with global mute toggle, light/dark theme with system preference detection and high-contrast dark-mode board styling, hardened `useLocalStorage` with cross-component sync, and JSON Save Backup / Restore (`saveManager`).
- **Arcade**
  - `Pong`: AI (3 levels) or local two-player mode, substepped anti-tunneling physics, touch controls with pause button, and persistent match W–L stats.
  - `Snake`: single-step directional input queue, speed presets, board-full victory handling, mobile D-pad & swipe controls, and high score persistence.
  - `Tetris`: 7-bag piece randomiser, Hold piece, 3-piece next preview, SRS wall & floor kicks, ghost piece, level progression, and mobile touch bar.
- **Puzzle & Word**
  - `Minesweeper`: preset & custom boards, safe first click, chord reveal, unclamped mine counter, timer, and per-difficulty stats.
  - `2048`: keyboard (Arrows / WASD / `U` / `Ctrl+Z`) and swipe controls, undo with win-state restoration, and score persistence.
  - `Sudoku`: uniquely solvable puzzle generator (MRV uniqueness solver), 3×3 pencil notes, undo stack, hint & mistake check, arrow-key focus navigation, and best times.
  - `Wordle`: separate Daily (UTC) and Practice modes, win streaks, guess distribution stats, and shareable emoji result grid.
- **Card**
  - `Solitaire`: Klondike Draw-1 and Draw-3 modes, click/drag/double-click movement, 50-step undo, auto-complete, and cycle-aware stalemate detection.
- **Strategy**
  - `Chess`: full FIDE rules (castling, en passant, promotion, 50-move rule, threefold repetition, insufficient material), off-thread Web Worker AI (iterative-deepening MVV-LVA alpha-beta), Play White/Black, flip board, undo, SAN move history, and Copy PGN.
  - `Go`: 9×9 board with positional superko, off-thread Web Worker MCTS AI, interactive dead-stone marking during scoring, A–J/1–9 coordinates, Play Black/White, and undo.
  - `Battleships`: 10×10 named fleet placement with live hover preview & rotation (`R` / right-click), turn-based firing, and Hunt/Target AI with multi-ship hit retention.
  - `Noughts and Crosses`: local multiplayer & 3 AI tiers (Easy, Medium, Unbeatable alpha-beta), Play X/O toggle, `1–9` keyboard input, and separate local/AI scores.
- **RPG**
  - `The Spire of Ironhollow` (Fighting Fantasy Gamebook RPG): 65-section branching dark-fantasy dungeon adventure with SKILL / STAMINA / LUCK rolls, 2d6 dice tray, tactical combat with Test Your Luck, inventory & provisions, SVG fog-of-war Chronicle Map, 4 endings, auto-save, and an extensible multi-book registry with custom JSON book import.
  - `Crypt of Embers` (Turn-Based Grid Roguelike): 5 procedurally generated 15×15 dungeon floors culminating in The Ashen Warden boss, 3 playable classes (Iron Knight, Ash Rogue, Ember Pyromancer) with signature abilities, raycast field-of-view & fog-of-war, loot, shrines, potions, Fire Scrolls, permadeath, and Hall of Delvers run history.
- **Testing & CI**: Vitest suite with **317 tests across 19 test files**, plus GitHub Actions CI (`lint`, `test`, `build`) and GitHub Pages deployment workflows.

## Game lineup

- Pong
- Snake
- Tetris
- Minesweeper
- 2048
- Sudoku
- Wordle
- Solitaire (Klondike Draw-1 / Draw-3)
- Chess
- Go (9×9)
- Battleships
- Noughts and Crosses
- The Spire of Ironhollow (Gamebook RPG)
- Crypt of Embers (Turn-Based Roguelike)

## Project structure

```text
src/
  app/
    pages/                 # HomePage, GamePage, NotFoundPage
    shell/                 # AppShell (header, ⌘K switcher, theme/audio/backup modals)
    router.tsx             # HashRouter with React.lazy per-game code splitting
  components/
    GameCard.tsx           # Home catalog cards
    GameFrame.tsx          # Shared game wrapper, controls/rules drawer, Focus mode
  games/
    battleships/           # 10x10 fleet battle + Hunt/Target AI
    chess/                 # Full Chess + Web Worker alpha-beta AI
    gamebook/              # Multi-book Fighting Fantasy RPG engine & The Spire of Ironhollow
    go/                    # 9x9 Go + Web Worker MCTS AI & dead-stone scoring
    minesweeper/           # Minesweeper with presets, custom board, chording
    noughts-and-crosses/   # Tic-Tac-Toe with alpha-beta AI tiers
    pong/                  # Substepped Pong with AI & local 2P
    roguelike/             # Crypt of Embers procedural grid roguelike
    snake/                 # Snake with input queue & speed presets
    solitaire/             # Klondike Solitaire (Draw-1 / Draw-3)
    sudoku/                # Uniquely solvable Sudoku with pencil marks
    tetris/                # 7-bag SRS Tetris with Hold & 3-next queue
    twenty-forty-eight/    # 2048 with undo & swipe controls
    wordle/                # Daily + Practice Wordle with stats
    registry.ts            # Metadata-driven game registration (lazy components)
    types.ts               # Shared game & genre contracts
  lib/
    saveManager.ts         # Recently played tracking + JSON backup/restore
    useGameStats.ts        # Shared stats persistence hook
    useGameTimer.ts        # Shared game timer hook
    useKeyboardShortcut.ts # Shared keyboard shortcut hook
    useLocalStorage.ts     # Safe localStorage hook with cross-component sync
    useSound.ts            # Shared Web Audio SFX hook + global mute
    useTheme.ts            # Light/dark theme hook
  styles/
    dark-mode-fixes.css    # High-contrast dark-mode board & surface overrides
    shell-enhancements.css # Shell, ⌘K switcher, HomePage & GameFrame styles
```

## Architecture notes

- New games are added via `src/games/registry.ts` using `React.lazy` so the shell, Home catalog, genre filters, and `⌘K` switcher discover them automatically without bloating the initial bundle.
- Heavy AI engines (`chessWorker.ts`, `goWorker.ts`) run inside Vite ES module Web Workers so the UI remains responsive at 60fps.
- The app uses `HashRouter` and `vite.config.ts` sets `base: './'` so static deployment on GitHub Pages works cleanly without server rewrites.
- The Gamebook RPG engine (`src/games/gamebook/`) separates book data from rules and UI; additional books/genres can be registered in `adventures/registry.ts` or imported as JSON.

## Development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run lint
npm test
npm run build
```

## Deployment

This project is pushed to GitHub and served via GitHub Pages as a static site. No server-side runtime is required.

- GitHub Actions workflow: `.github/workflows/deploy.yml`
- Deployment target: GitHub Pages
- Trigger: push to `main` or manual workflow dispatch

## Continuous integration

- CI workflow: `.github/workflows/ci.yml`
- Validation steps: `npm run lint`, `npm test`, and `npm run build`
- Runtime note: workflows explicitly opt into the Node 24 JavaScript actions runtime to avoid the GitHub deprecation path for Node 20-based actions.

If Pages is not already configured in the repository settings, set the site source to `GitHub Actions`.
