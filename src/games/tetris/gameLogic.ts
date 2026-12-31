export const BOARD_WIDTH = 10
export const BOARD_HEIGHT = 20

export type TetrisBoard = number[][]
export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L'
export type Piece = {
  type: PieceType
  shape: number[][]
  x: number
  y: number
  rotation: number
}

export const PIECES: Record<PieceType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1],
      [1, 1],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
}

export const PIECE_COLORS: Record<PieceType, number> = {
  I: 1,
  O: 2,
  T: 3,
  S: 4,
  Z: 5,
  J: 6,
  L: 7,
}

const PIECE_TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L']

export function createBoard(): TetrisBoard {
  return Array.from({ length: BOARD_HEIGHT }, () => Array(BOARD_WIDTH).fill(0))
}

export function createPieceBag(rng: () => number = Math.random): PieceType[] {
  const bag: PieceType[] = [...PIECE_TYPES]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

export function spawnPiece(type: PieceType): Piece {
  const shape = PIECES[type][0]
  const x = Math.floor((BOARD_WIDTH - shape[0].length) / 2)
  return { type, shape, x, y: 0, rotation: 0 }
}

export function movePiece(piece: Piece, dx: number, dy: number): Piece {
  return { ...piece, x: piece.x + dx, y: piece.y + dy }
}

export function rotatePiece(piece: Piece): Piece {
  const nextRotation = (piece.rotation + 1) % 4
  const shape = PIECES[piece.type][nextRotation]
  return { ...piece, shape, rotation: nextRotation }
}

export function hasCollision(board: TetrisBoard, piece: Piece): boolean {
  const { shape, x, y } = piece
  for (let row = 0; row < shape.length; row++) {
    for (let col = 0; col < shape[row].length; col++) {
      if (shape[row][col]) {
        const boardX = x + col
        const boardY = y + row
        if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) {
          return true
        }
        if (boardY >= 0 && board[boardY][boardX] !== 0) {
          return true
        }
      }
    }
  }
  return false
}

export function tryWallKick(board: TetrisBoard, piece: Piece): Piece | null {
  const rotated = rotatePiece(piece)
  const kicks: [number, number][] = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [-2, 0],
    [2, 0],
    [0, -1],
    [-1, -1],
    [1, -1],
    [0, -2],
  ]
  for (const [dx, dy] of kicks) {
    const kicked = movePiece(rotated, dx, dy)
    if (!hasCollision(board, kicked)) return kicked
  }
  return null
}

export function lockPiece(board: TetrisBoard, piece: Piece): TetrisBoard {
  const newBoard = board.map((row) => [...row])
  const color = PIECE_COLORS[piece.type]
  const { shape, x, y } = piece
  for (let row = 0; row < shape.length; row++) {
    for (let col = 0; col < shape[row].length; col++) {
      if (shape[row][col]) {
        const boardY = y + row
        const boardX = x + col
        if (boardY >= 0 && boardY < BOARD_HEIGHT && boardX >= 0 && boardX < BOARD_WIDTH) {
          newBoard[boardY][boardX] = color
        }
      }
    }
  }
  return newBoard
}

export function clearLines(board: TetrisBoard): { board: TetrisBoard; linesCleared: number } {
  const remaining = board.filter((row) => row.some((cell) => cell === 0))
  const linesCleared = BOARD_HEIGHT - remaining.length
  if (linesCleared === 0) return { board, linesCleared: 0 }
  const emptyRows = Array.from({ length: linesCleared }, () => Array(BOARD_WIDTH).fill(0))
  return { board: [...emptyRows, ...remaining], linesCleared }
}

export function getRandomPiece(): PieceType {
  return PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)]
}

export function getGhostY(board: TetrisBoard, piece: Piece): number {
  let ghostY = piece.y
  while (!hasCollision(board, { ...piece, y: ghostY + 1 })) {
    ghostY++
  }
  return ghostY
}

export function calculateScore(linesCleared: number, level: number): number {
  const points = [0, 100, 300, 500, 800]
  return (points[linesCleared] ?? 0) * (level + 1)
}

export type TetrisGameState = {
  board: TetrisBoard
  piece: Piece
  queue: PieceType[]
  held: PieceType | null
  holdUsed: boolean
  score: number
  lines: number
  gameOver: boolean
  paused: boolean
  lastCleared: number
}

export type TetrisAction =
  | { type: 'TICK' }
  | { type: 'MOVE'; dx: number; dy: number }
  | { type: 'ROTATE' }
  | { type: 'HARD_DROP' }
  | { type: 'HOLD' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'RESTART' }

function ensureQueue(queue: PieceType[], rng: () => number = Math.random): PieceType[] {
  const next = [...queue]
  while (next.length < 7) {
    next.push(...createPieceBag(rng))
  }
  return next
}

export function createInitialTetrisState(rng: () => number = Math.random): TetrisGameState {
  const bag = ensureQueue([], rng)
  const [first, ...rest] = bag
  return {
    board: createBoard(),
    piece: spawnPiece(first),
    queue: ensureQueue(rest, rng),
    held: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    gameOver: false,
    paused: false,
    lastCleared: 0,
  }
}

function lockAndSpawn(
  state: TetrisGameState,
  pieceToLock: Piece,
  bonusPoints: number,
  rng: () => number = Math.random,
): TetrisGameState {
  const locked = lockPiece(state.board, pieceToLock)
  const { board: cleared, linesCleared } = clearLines(locked)
  const level = Math.floor(state.lines / 10)
  const gained = calculateScore(linesCleared, level) + bonusPoints
  const queue = ensureQueue(state.queue, rng)
  const [nextType, ...rest] = queue
  const nextPiece = spawnPiece(nextType)
  const isOver = hasCollision(cleared, nextPiece)

  return {
    ...state,
    board: cleared,
    piece: isOver ? pieceToLock : nextPiece,
    queue: ensureQueue(rest, rng),
    holdUsed: false,
    score: state.score + gained,
    lines: state.lines + linesCleared,
    gameOver: isOver,
    lastCleared: linesCleared,
  }
}

export function tetrisReducer(
  state: TetrisGameState,
  action: TetrisAction,
  rng: () => number = Math.random,
): TetrisGameState {
  if (action.type === 'RESTART') {
    return createInitialTetrisState(rng)
  }

  if (state.gameOver) return state

  if (action.type === 'TOGGLE_PAUSE') {
    return { ...state, paused: !state.paused }
  }

  if (state.paused) return state

  switch (action.type) {
    case 'TICK': {
      const dropped = movePiece(state.piece, 0, 1)
      if (!hasCollision(state.board, dropped)) {
        return { ...state, piece: dropped, lastCleared: 0 }
      }
      return lockAndSpawn(state, state.piece, 0, rng)
    }
    case 'MOVE': {
      const moved = movePiece(state.piece, action.dx, action.dy)
      if (hasCollision(state.board, moved)) return state
      const softDropBonus = action.dy > 0 ? 1 : 0
      return { ...state, piece: moved, score: state.score + softDropBonus, lastCleared: 0 }
    }
    case 'ROTATE': {
      const kicked = tryWallKick(state.board, state.piece)
      if (!kicked) return state
      return { ...state, piece: kicked, lastCleared: 0 }
    }
    case 'HARD_DROP': {
      const ghostY = getGhostY(state.board, state.piece)
      const dropDistance = Math.max(0, ghostY - state.piece.y)
      const landed = { ...state.piece, y: ghostY }
      return lockAndSpawn(state, landed, dropDistance * 2, rng)
    }
    case 'HOLD': {
      if (state.holdUsed) return state
      if (state.held) {
        const swapped = spawnPiece(state.held)
        if (hasCollision(state.board, swapped)) return state
        return {
          ...state,
          piece: swapped,
          held: state.piece.type,
          holdUsed: true,
          lastCleared: 0,
        }
      }
      const queue = ensureQueue(state.queue, rng)
      const [nextType, ...rest] = queue
      const nextPiece = spawnPiece(nextType)
      if (hasCollision(state.board, nextPiece)) return state
      return {
        ...state,
        piece: nextPiece,
        queue: ensureQueue(rest, rng),
        held: state.piece.type,
        holdUsed: true,
        lastCleared: 0,
      }
    }
  }
}
