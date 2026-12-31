import { useEffect, useMemo, useState } from 'react'
import { useLocalStorage } from '../../lib/useLocalStorage'
import { useSound } from '../../lib/useSound'
import {
  BOARD_SIZE,
  DEFAULT_FLEET,
  canPlaceShip,
  createBoardState,
  createRandomFleet,
  countSunkShips,
  fireShot,
  getShipCells,
  getVisibleCellState,
  isFleetPlaced,
  removeShip,
  upsertShip,
  type BoardState,
  type Orientation,
  type Position,
} from './gameLogic'
import {
  createInitialAiMemory,
  getNextAiShot,
  recordAiShotResult,
  type AiMemory,
  type Difficulty,
} from './battleshipsAi'

type Phase = 'placement' | 'battle' | 'game-over'
type Turn = 'player' | 'ai'

type Scoreboard = {
  wins: number
  losses: number
}

const defaultScores: Scoreboard = {
  wins: 0,
  losses: 0,
}

const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

const SHIP_NAMES = ['Carrier', 'Battleship', 'Cruiser', 'Submarine', 'Destroyer'] as const
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']

function coordName(row: number, col: number): string {
  return `${COL_LETTERS[col]}${row + 1}`
}

function describeShot(
  result: 'miss' | 'hit' | 'sunk',
  actor: 'You' | 'Computer',
  coord: string,
  shipName?: string,
): string {
  if (result === 'miss') return `${actor} fired at ${coord} — miss.`
  if (result === 'hit') return `${actor} hit a ship at ${coord}!`
  return `${actor} sank ${shipName ? `the ${shipName}` : 'a ship'} at ${coord}!`
}

function nextUnplacedShipId(ships: BoardState['ships']): number | null {
  for (let id = 0; id < DEFAULT_FLEET.length; id++) {
    if (!ships.some((ship) => ship.id === id)) {
      return id
    }
  }
  return null
}

export function BattleshipsGame() {
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>('battleships-difficulty', 'medium')
  const [scores, setScores] = useLocalStorage<Scoreboard>('battleships-scores', defaultScores)

  const [phase, setPhase] = useState<Phase>('placement')
  const [turn, setTurn] = useState<Turn>('player')
  const [orientation, setOrientation] = useState<Orientation>('horizontal')
  const [selectedShipId, setSelectedShipId] = useState(0)
  const [hoverCell, setHoverCell] = useState<Position | null>(null)
  const [lastEvent, setLastEvent] = useState('Place your fleet to begin. Press R or right-click to rotate.')
  const [playerBoard, setPlayerBoard] = useState<BoardState>(() => createBoardState(BOARD_SIZE))
  const [enemyBoard, setEnemyBoard] = useState<BoardState>(() => createBoardState(BOARD_SIZE))
  const [aiMemory, setAiMemory] = useState<AiMemory>(() => createInitialAiMemory())

  const { play } = useSound()

  const placementComplete = useMemo(
    () => isFleetPlaced(playerBoard.ships, DEFAULT_FLEET),
    [playerBoard.ships],
  )
  const playerSunkCount = useMemo(() => countSunkShips(playerBoard), [playerBoard])
  const enemySunkCount = useMemo(() => countSunkShips(enemyBoard), [enemyBoard])

  // Press R during placement to rotate
  useEffect(() => {
    if (phase !== 'placement') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        setOrientation((curr) => (curr === 'horizontal' ? 'vertical' : 'horizontal'))
        play('click')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, play])

  // Live hover preview cells for current ship placement
  const previewMap = useMemo(() => {
    const map = new Map<string, 'valid' | 'invalid'>()
    if (phase !== 'placement' || !hoverCell) return map

    const candidate = {
      id: selectedShipId,
      length: DEFAULT_FLEET[selectedShipId],
      row: hoverCell[0],
      col: hoverCell[1],
      orientation,
    }
    const valid = canPlaceShip(playerBoard.ships, candidate, BOARD_SIZE)
    for (const [r, c] of getShipCells(candidate)) {
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        map.set(`${r},${c}`, valid ? 'valid' : 'invalid')
      }
    }
    return map
  }, [phase, hoverCell, selectedShipId, orientation, playerBoard.ships])

  const statusMessage =
    phase === 'placement'
      ? 'Place every ship, then start the battle.'
      : phase === 'game-over'
        ? enemySunkCount === DEFAULT_FLEET.length
          ? 'Victory! You sank the full enemy fleet.'
          : 'Defeat. The computer sank your fleet first.'
        : turn === 'ai'
          ? 'Computer is choosing a target...'
          : 'Your turn. Fire on enemy waters.'

  function handlePlaceShip(row: number, col: number) {
    if (phase !== 'placement') return

    const length = DEFAULT_FLEET[selectedShipId]
    const nextShips = upsertShip(
      playerBoard.ships,
      {
        id: selectedShipId,
        length,
        row,
        col,
        orientation,
      },
      BOARD_SIZE,
    )

    if (!nextShips) {
      setLastEvent(`${SHIP_NAMES[selectedShipId]} (${length}) does not fit at ${coordName(row, col)}.`)
      play('fail')
      return
    }

    setPlayerBoard((current) => ({
      ...current,
      ships: nextShips,
      shots: [],
    }))
    play('move')

    const nextId = nextUnplacedShipId(nextShips)
    if (nextId !== null) {
      setSelectedShipId(nextId)
    }

    setLastEvent(`Placed ${SHIP_NAMES[selectedShipId]} (${length}) at ${coordName(row, col)}.`)
  }

  function handleStartBattle() {
    if (!placementComplete) return

    setEnemyBoard({
      size: BOARD_SIZE,
      ships: createRandomFleet(DEFAULT_FLEET, BOARD_SIZE),
      shots: [],
    })
    setPlayerBoard((current) => ({ ...current, shots: [] }))
    setAiMemory(createInitialAiMemory())
    setHoverCell(null)
    setPhase('battle')
    setTurn('player')
    setLastEvent('Battle started. Fire the first shot.')
    play('pop')
  }

  function handleEnemyCellClick(row: number, col: number) {
    if (phase !== 'battle' || turn !== 'player') return

    const outcome = fireShot(enemyBoard, [row, col])
    if (outcome.result === 'repeat') return

    const shipName = outcome.targetShipId !== null ? SHIP_NAMES[outcome.targetShipId] : undefined
    setEnemyBoard(outcome.board)
    setLastEvent(describeShot(outcome.result, 'You', coordName(row, col), shipName))

    if (outcome.gameOver) {
      setPhase('game-over')
      setScores((current) => ({ ...current, wins: current.wins + 1 }))
      play('success')
      return
    }

    if (outcome.result === 'sunk') play('pop')
    else if (outcome.result === 'hit') play('hit')
    else play('click')

    setTurn('ai')
  }

  function handleRandomizeFleet() {
    const randomFleet = createRandomFleet(DEFAULT_FLEET, BOARD_SIZE)
    setPlayerBoard((current) => ({
      ...current,
      ships: randomFleet,
      shots: [],
    }))
    setSelectedShipId(0)
    setLastEvent('Fleet randomized. Start the battle when ready.')
    play('click')
  }

  function handleClearFleet() {
    setPlayerBoard((current) => ({
      ...current,
      ships: [],
      shots: [],
    }))
    setSelectedShipId(0)
    setLastEvent('Fleet cleared. Place ships again.')
    play('click')
  }

  function handleRemoveSelectedShip() {
    setPlayerBoard((current) => ({
      ...current,
      ships: removeShip(current.ships, selectedShipId),
      shots: current.shots,
    }))
    setLastEvent(`Removed ${SHIP_NAMES[selectedShipId]}.`)
    play('click')
  }

  function handleNewRound() {
    setPhase('placement')
    setTurn('player')
    setOrientation('horizontal')
    setSelectedShipId(0)
    setHoverCell(null)
    setLastEvent('Place your fleet to begin. Press R or right-click to rotate.')
    setAiMemory(createInitialAiMemory())
    setPlayerBoard(createBoardState(BOARD_SIZE))
    setEnemyBoard(createBoardState(BOARD_SIZE))
  }

  function handleResetScores() {
    setScores(defaultScores)
    handleNewRound()
  }

  useEffect(() => {
    if (phase !== 'battle' || turn !== 'ai') return

    const timer = window.setTimeout(() => {
      const shot = getNextAiShot(difficulty, aiMemory, playerBoard.shots, BOARD_SIZE)
      const outcome = fireShot(playerBoard, shot)

      if (outcome.result === 'repeat') {
        setTurn('player')
        return
      }

      const sunkShip =
        outcome.result === 'sunk' && outcome.targetShipId !== null
          ? outcome.board.ships.find((s) => s.id === outcome.targetShipId)
          : undefined
      const sunkShipCells = sunkShip ? getShipCells(sunkShip) : undefined
      const shipName = outcome.targetShipId !== null ? SHIP_NAMES[outcome.targetShipId] : undefined

      setPlayerBoard(outcome.board)
      setAiMemory((current) =>
        recordAiShotResult(
          current,
          shot,
          outcome.result,
          BOARD_SIZE,
          outcome.board.shots,
          sunkShipCells,
        ),
      )
      setLastEvent(describeShot(outcome.result, 'Computer', coordName(shot[0], shot[1]), shipName))

      if (outcome.gameOver) {
        setPhase('game-over')
        setScores((current) => ({ ...current, losses: current.losses + 1 }))
        play('fail')
        return
      }

      if (outcome.result === 'sunk' || outcome.result === 'hit') play('hit')
      else play('click')

      setTurn('player')
    }, 480)

    return () => window.clearTimeout(timer)
  }, [phase, turn, difficulty, aiMemory, playerBoard, play, setScores])

  return (
    <div className="battleships-layout">
      <div className="battleships-main">
        <div className="score-grid">
          <article className="score-card">
            <span className="score-label">Wins</span>
            <strong>{scores.wins}</strong>
          </article>
          <article className="score-card">
            <span className="score-label">Losses</span>
            <strong>{scores.losses}</strong>
          </article>
          <article className="score-card">
            <span className="score-label">Difficulty</span>
            <strong>{difficultyLabels[difficulty]}</strong>
          </article>
        </div>

        <div className="status-panel" role="status" aria-live="polite">
          <span>{statusMessage}</span>
          <strong>{lastEvent}</strong>
        </div>

        <div className="mode-switch difficulty-switch">
          {(['easy', 'medium', 'hard'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`segment-button ${difficulty === value ? 'active' : ''}`}
              onClick={() => setDifficulty(value)}
            >
              {difficultyLabels[value]}
            </button>
          ))}
        </div>

        {phase === 'placement' && (
          <section className="battleships-setup panel">
            <div className="battleships-setup-row">
              <strong>Fleet placement</strong>
              <span>
                {playerBoard.ships.length} / {DEFAULT_FLEET.length} ships placed
              </span>
            </div>

            <div className="battleships-ship-picker" role="radiogroup" aria-label="Select ship">
              {DEFAULT_FLEET.map((length, shipId) => {
                const placed = playerBoard.ships.some((ship) => ship.id === shipId)
                return (
                  <button
                    key={shipId}
                    type="button"
                    role="radio"
                    aria-checked={selectedShipId === shipId}
                    className={`segment-button ${selectedShipId === shipId ? 'active' : ''}`}
                    onClick={() => setSelectedShipId(shipId)}
                  >
                    {SHIP_NAMES[shipId]} ({length}) {placed ? '✓' : ''}
                  </button>
                )
              })}
            </div>

            <div className="battleships-actions">
              <button
                type="button"
                className="ghost-button"
                onClick={() =>
                  setOrientation((current) =>
                    current === 'horizontal' ? 'vertical' : 'horizontal',
                  )
                }
              >
                Rotate [R] ({orientation === 'horizontal' ? 'Horizontal' : 'Vertical'})
              </button>
              <button type="button" className="ghost-button" onClick={handleRandomizeFleet}>
                Randomize fleet
              </button>
              <button type="button" className="ghost-button" onClick={handleRemoveSelectedShip}>
                Remove selected
              </button>
              <button type="button" className="ghost-button" onClick={handleClearFleet}>
                Clear fleet
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleStartBattle}
                disabled={!placementComplete}
              >
                Start battle
              </button>
            </div>
          </section>
        )}

        <div className="battleships-board-grid">
          <section className="battleships-board-panel">
            <div className="battleships-board-heading">
              <strong>Your fleet</strong>
              <span>
                {playerSunkCount}/{DEFAULT_FLEET.length} sunk
              </span>
            </div>
            <div
              className="battleships-board"
              role="grid"
              aria-label="Your board"
              onMouseLeave={() => setHoverCell(null)}
              onContextMenu={(e) => {
                if (phase === 'placement') {
                  e.preventDefault()
                  setOrientation((curr) => (curr === 'horizontal' ? 'vertical' : 'horizontal'))
                  play('click')
                }
              }}
            >
              {Array.from({ length: BOARD_SIZE }, (_, row) =>
                Array.from({ length: BOARD_SIZE }, (_, col) => {
                  const state = getVisibleCellState(playerBoard, row, col, true)
                  const preview = previewMap.get(`${row},${col}`)
                  const previewStyle =
                    preview === 'valid'
                      ? { outline: '2px solid #2f9e44', background: 'rgba(47, 158, 68, 0.35)' }
                      : preview === 'invalid'
                        ? { outline: '2px solid #e03131', background: 'rgba(224, 49, 49, 0.35)' }
                        : undefined

                  return (
                    <button
                      key={`player-${row}-${col}`}
                      type="button"
                      className={`battleships-cell ${state}`}
                      style={previewStyle}
                      onMouseEnter={() => phase === 'placement' && setHoverCell([row, col])}
                      onFocus={() => phase === 'placement' && setHoverCell([row, col])}
                      onClick={() => handlePlaceShip(row, col)}
                      disabled={phase !== 'placement'}
                      aria-label={`Your cell ${coordName(row, col)}, ${state}`}
                    />
                  )
                }),
              )}
            </div>
          </section>

          <section className="battleships-board-panel">
            <div className="battleships-board-heading">
              <strong>Enemy waters</strong>
              <span>
                {enemySunkCount}/{DEFAULT_FLEET.length} sunk
              </span>
            </div>
            <div className="battleships-board" role="grid" aria-label="Enemy board">
              {Array.from({ length: BOARD_SIZE }, (_, row) =>
                Array.from({ length: BOARD_SIZE }, (_, col) => {
                  const state = getVisibleCellState(enemyBoard, row, col, false)
                  const canFire = phase === 'battle' && turn === 'player' && state === 'water'

                  return (
                    <button
                      key={`enemy-${row}-${col}`}
                      type="button"
                      className={`battleships-cell ${state}`}
                      onClick={() => handleEnemyCellClick(row, col)}
                      disabled={!canFire}
                      aria-label={`Target ${coordName(row, col)}, ${state === 'water' ? 'unfired' : state}`}
                    />
                  )
                }),
              )}
            </div>
          </section>
        </div>

        <div className="battleships-actions">
          <button type="button" className="ghost-button" onClick={handleNewRound}>
            New round
          </button>
          <button type="button" className="ghost-button" onClick={handleResetScores}>
            Reset scores
          </button>
        </div>
      </div>

      <div className="battleships-side">
        <article className="game-detail">
          <strong>How to play</strong>
          <ul className="rule-list">
            <li>Place all 5 ships (Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2).</li>
            <li>Hover over your board to preview placement; press R or right-click to rotate.</li>
            <li>Click unfired cells in Enemy waters to take turns firing.</li>
            <li>Sink all five enemy ships before yours are sunk.</li>
          </ul>
        </article>

        <article className="game-detail">
          <strong>AI difficulty</strong>
          <ul className="rule-list">
            <li>Easy fires random legal shots.</li>
            <li>Medium hunts adjacent cells after scoring a hit.</li>
            <li>Hard uses checkerboard search, tracks multiple damaged ships, and follows lines.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}
