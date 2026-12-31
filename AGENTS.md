# Agent Notes

This repository hosts the source code for a browser-based games collection that runs locally and deploys as a static site to GitHub Pages.

## Goals

- Keep the app structured so new games can be added without reworking the shell.
- Maintain a clean, modern light/dark UI with simple navigation and Focus mode.
- Prefer shared framework pieces for routing, layout, audio, persistence, and reusable controls.
- Keep the app static-hosting-friendly at all times.

## Current architecture

- `src/app/` contains routing (`HashRouter` + `React.lazy`), top-level pages (`HomePage`, `GamePage`, `NotFoundPage`), and shared shell layout (`AppShell` with `⌘K` switcher and Save Backup modal).
- `src/components/` contains reusable presentational pieces (`GameCard`, `GameFrame`).
- `src/games/` contains one folder per game (14 games total) plus the central `registry.ts` and shared `types.ts`.
- `src/games/registry.ts` is the source of truth for what games appear in navigation, genre filters, `⌘K` switcher, and on the home page.
- `src/lib/` contains shared hooks (`useGameTimer`, `useGameStats`, `useKeyboardShortcut`, `useSound`, `useLocalStorage`, `useTheme`) and `saveManager.ts`.
- `src/styles/` contains `shell-enhancements.css` and `dark-mode-fixes.css`.

## Reference patterns

1. `Noughts and Crosses` — turn-based game and alpha-beta tier pattern.
2. `Minesweeper` — grid-state, timer, custom difficulty, and local persistence pattern.
3. `Pong` — substepped real-time animation, AI pacing, pause flow, and pointer-capture touch controls.
4. `Solitaire` — card movement, undo stacks, stalemate detection, and multi-input interaction.
5. `2048` & `Snake` — keyboard/swipe grid movement, input buffering, and score tracking.
6. `Wordle` — deterministic UTC daily challenges vs practice mode and shareable result formatting.
7. `Tetris` — reducer-driven falling-piece loop, 7-bag RNG, Hold, and SRS wall/floor kicks.
8. `Sudoku` — uniqueness-verified constraint puzzle generation and pencil-mark UI.
9. `Chess` & `Go` — off-thread Vite ES module Web Workers (`new Worker(new URL('./...Worker.ts', import.meta.url), { type: 'module' })`) for non-blocking AI.
10. `The Spire of Ironhollow` (`src/games/gamebook/`) — data-driven interactive fiction / Fighting Fantasy RPG engine with multi-book registry, graph validation tests, and custom JSON import.
11. `Crypt of Embers` (`src/games/roguelike/`) — seeded procedural dungeon generation, raycast FOV/fog-of-war, turn-based tactical grid combat, and permadeath run history.

## Working rules for future agents

- Keep `README.md` current whenever the repo structure, features, commands, or deployment story changes.
- Preserve GitHub Pages compatibility (`HashRouter`, relative `base: './'`, no backend dependencies).
- Add new games through `src/games/registry.ts` with `React.lazy` instead of hardcoding links or eager imports.
- Keep shared UI and shared logic outside individual game folders when it improves reuse.
- Keep the live site focused on gameplay; record architecture notes and roadmap planning in repo docs instead of on the web pages.
- Run `npm run lint`, `npm test`, and `npm run build` after meaningful code changes.
- Keep both GitHub workflows current and prefer Node 24-compatible actions/runtime settings.
- Ensure completed changes are committed and pushed to the remote repository without waiting for the user to ask.

## Current status

The repository provides the app shell, `⌘K` switcher, save backup/restore, CI (`lint`, `test`, `build`) and GitHub Pages workflows, lazy-loaded routes, and 14 playable games across Arcade, Puzzle, Strategy, Card, Word, and RPG genres, backed by 317 Vitest unit tests across 19 test files.
