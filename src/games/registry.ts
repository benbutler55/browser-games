import { lazy } from 'react'
import type { GameDefinition } from './types'

const BattleshipsGame = lazy(() =>
  import('./battleships/BattleshipsGame').then((m) => ({ default: m.BattleshipsGame })),
)
const ChessGame = lazy(() =>
  import('./chess/ChessGame').then((m) => ({ default: m.ChessGame })),
)
const GoGame = lazy(() =>
  import('./go/GoGame').then((m) => ({ default: m.GoGame })),
)
const MinesweeperGame = lazy(() =>
  import('./minesweeper/MinesweeperGame').then((m) => ({ default: m.MinesweeperGame })),
)
const NoughtsAndCrossesGame = lazy(() =>
  import('./noughts-and-crosses/NoughtsAndCrossesGame').then((m) => ({
    default: m.NoughtsAndCrossesGame,
  })),
)
const PongGame = lazy(() =>
  import('./pong/PongGame').then((m) => ({ default: m.PongGame })),
)
const SolitaireGame = lazy(() =>
  import('./solitaire/SolitaireGame').then((m) => ({ default: m.SolitaireGame })),
)
const SnakeGame = lazy(() =>
  import('./snake/SnakeGame').then((m) => ({ default: m.SnakeGame })),
)
const SudokuGame = lazy(() =>
  import('./sudoku/SudokuGame').then((m) => ({ default: m.SudokuGame })),
)
const TwentyFortyEightGame = lazy(() =>
  import('./twenty-forty-eight/TwentyFortyEightGame').then((m) => ({
    default: m.TwentyFortyEightGame,
  })),
)
const TetrisGame = lazy(() =>
  import('./tetris/TetrisGame').then((m) => ({ default: m.TetrisGame })),
)
const WordleGame = lazy(() =>
  import('./wordle/WordleGame').then((m) => ({ default: m.WordleGame })),
)
const GamebookGame = lazy(() =>
  import('./gamebook/GamebookGame').then((m) => ({ default: m.GamebookGame })),
)
const RoguelikeGame = lazy(() =>
  import('./roguelike/RoguelikeGame').then((m) => ({ default: m.RoguelikeGame })),
)

export const games: GameDefinition[] = [
  {
    slug: 'battleships',
    name: 'Battleships',
    genre: 'Strategy',
    status: 'Playable',
    icon: '⚓',
    estimatedTime: '5–10 min',
    description:
      'Deploy your fleet on a 10x10 grid and take turns firing at the enemy. Hunt, sink, and adapt against AI difficulty tiers.',
    tags: ['Turn-based', 'AI opponent', 'Grid tactics'],
    highlights: [
      'Manual placement with rotate, randomize, and clear controls.',
      'Three AI levels: random fire, hunt-target, and advanced line continuation.',
      'Round scores and preferred difficulty persist locally between sessions.',
    ],
    controls: 'Click your board to place ships, then click enemy cells to fire shots.',
    initialMode: 'Single-player vs AI with easy, medium, and hard difficulty levels.',
    expansionPath: 'Local two-player mode, no-touching placement rules, and richer battle telemetry.',
    playable: BattleshipsGame,
  },
  {
    slug: 'pong',
    name: 'Pong',
    genre: 'Arcade',
    status: 'Playable',
    icon: '🏓',
    estimatedTime: '2–5 min',
    description:
      'A responsive paddle game with keyboard controls, a paced AI opponent, and a clean single-screen layout.',
    tags: ['Realtime', 'Keyboard', 'Local 2P'],
    highlights: [
      'Single-player vs AI and local two-player are both live.',
      'Match settings cover difficulty, target score, and overall pace.',
      'Touch controls are available for mobile-friendly play.',
    ],
    controls: 'W/S or Arrow keys, Space to pause/serve. Touch paddles on mobile.',
    initialMode: 'One-player vs AI or local two-player, with adjustable match settings.',
    expansionPath: 'Sound design, richer match modifiers, and presentation polish.',
    playable: PongGame,
  },
  {
    slug: 'minesweeper',
    name: 'Minesweeper',
    genre: 'Puzzle',
    status: 'Playable',
    icon: '💣',
    estimatedTime: '3–10 min',
    description:
      'A modern take on the classic deduction puzzle with preset and custom boards, timer tracking, and first-click safety.',
    tags: ['Grid logic', 'Persistence', 'Difficulty presets'],
    highlights: [
      'Beginner, intermediate, expert, and custom board sizes.',
      'First click is always safe and opens space cleanly.',
      'Best times and win/loss stats persist locally.',
    ],
    controls: 'Click to reveal, right-click or toggle Flag mode to flag, click numbers to chord.',
    initialMode: 'Classic single-board play with preset and custom difficulty levels.',
    expansionPath: 'Hints, keyboard navigation, and accessibility helpers.',
    playable: MinesweeperGame,
  },
  {
    slug: 'noughts-and-crosses',
    name: 'Noughts and Crosses',
    genre: 'Strategy',
    status: 'Playable',
    icon: '✕○',
    estimatedTime: '1–2 min',
    description:
      'Compact strategy classic with local two-player sessions and tiered AI difficulty.',
    tags: ['Turn-based', 'Local multiplayer', 'AI opponent'],
    highlights: [
      'Includes local two-player play and computer opponent modes.',
      'Instant win-line highlights and clean score tracking.',
      'Fast rematches with keyboard and touch support.',
    ],
    controls: 'Click, tap, or use keys 1–9 to place a mark.',
    initialMode: 'Two-player local play or one-player mode against the computer.',
    expansionPath: 'Best-of-N match series and board themes.',
    playable: NoughtsAndCrossesGame,
  },
  {
    slug: 'solitaire',
    name: 'Solitaire',
    genre: 'Card game',
    status: 'Playable',
    icon: '♠',
    estimatedTime: '5–15 min',
    description:
      'Klondike Solitaire with draw-one and draw-three support, smooth card movement, undo, and clear pile validation.',
    tags: ['Card logic', 'Undo', 'Klondike'],
    highlights: [
      'Full stock, waste, foundation, and tableau Klondike rules.',
      'Click-to-move, double-click to foundation, and drag support.',
      'Win/loss tracking and clean move validation.',
    ],
    controls: 'Click or drag cards between piles; double-click to send to foundation.',
    initialMode: 'Classic Klondike Solitaire with draw-three and draw-one options.',
    expansionPath: 'Hints, scoring, and themed decks.',
    playable: SolitaireGame,
  },
  {
    slug: 'twenty-forty-eight',
    name: '2048',
    genre: 'Puzzle',
    status: 'Playable',
    icon: '2048',
    estimatedTime: '5–10 min',
    description:
      'Slide tiles on a 4x4 grid to merge matching numbers. Reach the 2048 tile to win, with undo and swipe support.',
    tags: ['Swipe', 'Undo', 'High score'],
    highlights: [
      'Arrow keys, WASD, and swipe gestures for mobile.',
      'Undo support with up to 20 moves of history.',
      'Best score and best tile tracking.',
    ],
    controls: 'Arrow keys, WASD, or swipe. U to undo, R to restart.',
    initialMode: 'Classic 4x4 board with score tracking.',
    expansionPath: 'Animations, tile themes, and board size options.',
    playable: TwentyFortyEightGame,
  },
  {
    slug: 'snake',
    name: 'Snake',
    genre: 'Arcade',
    status: 'Playable',
    icon: '🐍',
    estimatedTime: '2–5 min',
    description:
      'Guide a growing snake to collect food on a 20x20 grid. Arrow keys, WASD, and swipe gestures supported.',
    tags: ['Realtime', 'Swipe', 'High score'],
    highlights: [
      'Arrow keys and WASD for desktop, swipe gestures and touch controls for mobile.',
      'Single-step direction input queue prevents accidental self-collisions.',
      'High score tracking with localStorage persistence.',
    ],
    controls: 'Arrow keys, WASD, or swipe. Space to pause, R to restart.',
    initialMode: 'Classic snake on a 20x20 grid.',
    expansionPath: 'Speed levels, obstacles, and wrap-around mode.',
    playable: SnakeGame,
  },
  {
    slug: 'wordle',
    name: 'Wordle',
    genre: 'Word',
    status: 'Playable',
    icon: 'W',
    estimatedTime: '2–5 min',
    description:
      'Guess the five-letter word in six tries with colour-coded feedback, daily challenge, and unlimited practice mode.',
    tags: ['Daily puzzle', 'Practice mode', 'Word game'],
    highlights: [
      'Daily word seeded consistently by UTC date plus separate Practice mode.',
      'On-screen virtual keyboard with letter state tracking.',
      'Win/loss stats and streaks persisted in localStorage.',
    ],
    controls: 'Type letters, Enter to submit, Backspace to delete. On-screen keyboard also available.',
    initialMode: 'Daily word puzzle and unlimited practice mode with six attempts.',
    expansionPath: 'Hard mode, share results, and high-contrast palette.',
    playable: WordleGame,
  },
  {
    slug: 'tetris',
    name: 'Tetris',
    genre: 'Arcade',
    status: 'Playable',
    icon: '▦',
    estimatedTime: '5–15 min',
    description:
      'Classic block-stacking game with seven piece types, rotation with wall kicks, ghost piece preview, and level progression.',
    tags: ['Realtime', 'Keyboard', 'Touch'],
    highlights: [
      'Seven piece types with four rotation states and wall/floor kicks.',
      'Ghost piece shows landing position.',
      'Level progression speeds up the drop rate, with mobile controls.',
    ],
    controls: 'Arrows to move/rotate, X to hard drop, Space to pause. Touch bar on mobile.',
    initialMode: 'Classic Tetris with score, lines, and level tracking.',
    expansionPath: 'Hold piece, 7-bag randomizer, and lock delay.',
    playable: TetrisGame,
  },
  {
    slug: 'sudoku',
    name: 'Sudoku',
    genre: 'Puzzle',
    status: 'Playable',
    icon: '9×9',
    estimatedTime: '5–20 min',
    description:
      'Classic number-placement puzzle with backtracking generator, pencil marks, hints, undo, and three difficulty levels.',
    tags: ['Grid logic', 'Keyboard', 'Persistence'],
    highlights: [
      'Puzzle generator with easy, medium, and hard presets.',
      'Pencil mark mode for tracking candidate numbers.',
      'Conflict highlighting shows invalid placements instantly.',
    ],
    controls: 'Click or arrow keys to select, 1–9 to fill, Backspace to clear, P for pencil mode.',
    initialMode: 'Classic 9x9 Sudoku with difficulty selection.',
    expansionPath: 'Daily Sudoku seed and timed leaderboards.',
    playable: SudokuGame,
  },
  {
    slug: 'chess',
    name: 'Chess',
    genre: 'Strategy',
    status: 'Playable',
    icon: '♞',
    estimatedTime: '10–30 min',
    description:
      'Full chess with castling, en passant, promotion, and checkmate detection. Three AI difficulty levels powered by alpha-beta pruning.',
    tags: ['Turn-based', 'AI opponent', 'Strategy'],
    highlights: [
      'Complete chess rules including castling, en passant, promotion, and draw rules.',
      'Three AI difficulty levels running off the main thread.',
      'Local two-player and vs computer modes with score tracking.',
    ],
    controls: 'Click to select a piece, then click a highlighted square to move.',
    initialMode: 'Two-player local play or vs computer with adjustable difficulty.',
    expansionPath: 'Opening book and timed blitz matches.',
    playable: ChessGame,
  },
  {
    slug: 'go',
    name: 'Go',
    genre: 'Strategy',
    status: 'Playable',
    icon: '⚫⚪',
    estimatedTime: '10–20 min',
    description:
      'Classic Go on a 9x9 board with territory scoring, ko rule, and suicide prevention. Three AI difficulty levels powered by Monte Carlo tree search.',
    tags: ['Turn-based', 'AI opponent', 'Strategy'],
    highlights: [
      'Full Go rules including captures, ko, and suicide prevention.',
      'Chinese area scoring with komi compensation for White.',
      'MCTS-based AI with easy, medium, and hard difficulty levels.',
    ],
    controls: 'Click an empty intersection to place a stone. Use buttons to pass or resign.',
    initialMode: 'Two-player local play or vs computer with adjustable difficulty.',
    expansionPath: 'Larger board sizes, move tree, and SGF export.',
    playable: GoGame,
  },
  {
    slug: 'spire-of-ironhollow',
    name: 'The Spire of Ironhollow',
    genre: 'RPG',
    status: 'Playable',
    icon: '📖',
    estimatedTime: '20–40 min',
    description:
      'A Fighting Fantasy-style interactive gamebook RPG. Roll SKILL, STAMINA, and LUCK, battle monsters with 2d6 combat, solve riddles, chart a live dungeon map, and uncover four endings.',
    tags: ['Gamebook', '2d6 Combat', 'Branching Story'],
    highlights: [
      '65 numbered passages across three acts with three distinct entry routes and four endings.',
      'Authentic Fighting Fantasy 2d6 combat, Test Your Luck, Provisions, and 3 hero archetypes.',
      'Live fog-of-war Chronicle Map, 3 save slots, ribbon bookmark, and persistent Codex.',
    ],
    controls: 'Click choices to turn pages, roll 2d6 in combat, manage items on the Adventure Sheet.',
    initialMode: 'Standard mode with ribbon bookmark or Ironman mode, plus custom book JSON import.',
    expansionPath: 'Additional gamebooks in Sci-Fi, Noir, and Gothic Horror genres.',
    playable: GamebookGame,
  },
  {
    slug: 'crypt-of-embers',
    name: 'Crypt of Embers',
    genre: 'RPG',
    status: 'Playable',
    icon: '⚔️',
    estimatedTime: '10–20 min',
    description:
      'Turn-based grid roguelike with procedural 15x15 dungeons, fog-of-war line of sight, three playable classes, loot, shrines, permadeath, and a Floor 5 boss.',
    tags: ['Roguelike', 'Procedural', 'Turn-based'],
    highlights: [
      'Five procedural dungeon floors with guaranteed connectivity, shrines, and The Ashen Warden boss.',
      'Three distinct classes (Iron Knight, Ash Rogue, Ember Pyromancer) with signature abilities.',
      'Fog-of-war raycast visibility, bump-to-attack melee, scrolls, potions, and Hall of Delvers.',
    ],
    controls: 'Arrow keys / WASD or tap adjacent tiles to move & attack; Q skill, E potion, F scroll, . wait, Enter stairs.',
    initialMode: 'Single-run permadeath dungeon delve with persistent top-run leaderboard.',
    expansionPath: 'Endless abyss mode, daily seeded dungeon runs, and status curses.',
    playable: RoguelikeGame,
  },
]

export function getGameBySlug(slug: string) {
  return games.find((game) => game.slug === slug)
}
