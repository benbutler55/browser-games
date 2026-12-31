export type PongDifficulty = 'casual' | 'arcade' | 'expert'
export type PaddleSide = 'player' | 'ai'
export type ControlMode = 'computer' | 'local'

export type PongSnapshot = {
  playerY: number
  aiY: number
  ballX: number
  ballY: number
  velocityX: number
  velocityY: number
}

export type InputState = {
  playerUp: boolean
  playerDown: boolean
  opponentUp: boolean
  opponentDown: boolean
}

export type DifficultyConfig = {
  paddleSpeed: number
  aiSpeed: number
  ballSpeed: number
  maxBallSpeed: number
  spinForce: number
  aiBias: number
}

export const BOARD_WIDTH = 100
export const BOARD_HEIGHT = 100
export const PADDLE_HEIGHT = 22
export const PADDLE_WIDTH = 2.8
export const BALL_SIZE = 3.2
export const PLAYER_X = 4
export const AI_X = BOARD_WIDTH - PADDLE_WIDTH - 4
export const TARGET_SCORE = 5

export const difficultyConfig: Record<PongDifficulty, DifficultyConfig> = {
  casual: {
    paddleSpeed: 82,
    aiSpeed: 58,
    ballSpeed: 42,
    maxBallSpeed: 76,
    spinForce: 22,
    aiBias: 2.6,
  },
  arcade: {
    paddleSpeed: 88,
    aiSpeed: 66,
    ballSpeed: 48,
    maxBallSpeed: 84,
    spinForce: 26,
    aiBias: 1.8,
  },
  expert: {
    paddleSpeed: 94,
    aiSpeed: 74,
    ballSpeed: 54,
    maxBallSpeed: 92,
    spinForce: 30,
    aiBias: 1.2,
  },
}

export function createServeSnapshot(
  config: DifficultyConfig,
  direction: 'left' | 'right',
): PongSnapshot {
  const verticalSeed = Math.random() * 24 - 12

  return {
    playerY: (BOARD_HEIGHT - PADDLE_HEIGHT) / 2,
    aiY: (BOARD_HEIGHT - PADDLE_HEIGHT) / 2,
    ballX: (BOARD_WIDTH - BALL_SIZE) / 2,
    ballY: (BOARD_HEIGHT - BALL_SIZE) / 2,
    velocityX: direction === 'right' ? config.ballSpeed : -config.ballSpeed,
    velocityY: verticalSeed,
  }
}

export function advanceSnapshot(
  snapshot: PongSnapshot,
  deltaSeconds: number,
  config: DifficultyConfig,
  input: InputState,
  controlMode: ControlMode,
): { snapshot: PongSnapshot; scorer: PaddleSide | null; bounced: boolean } {
  const travel = Math.hypot(snapshot.velocityX, snapshot.velocityY) * deltaSeconds
  // Substep so high-speed balls never tunnel through paddles
  const substeps = Math.max(1, Math.min(12, Math.ceil(travel / (PADDLE_WIDTH * 0.6))))
  const dt = deltaSeconds / substeps

  let current = snapshot
  let bounced = false

  for (let i = 0; i < substeps; i++) {
    const playerDirection = Number(input.playerDown) - Number(input.playerUp)
    const playerY = clamp(
      current.playerY + playerDirection * config.paddleSpeed * dt,
      0,
      BOARD_HEIGHT - PADDLE_HEIGHT,
    )

    const aiY =
      controlMode === 'local'
        ? clamp(
            current.aiY +
              (Number(input.opponentDown) - Number(input.opponentUp)) * config.paddleSpeed * dt,
            0,
            BOARD_HEIGHT - PADDLE_HEIGHT,
          )
        : moveAi(current, dt, config)

    let next: PongSnapshot = {
      ...current,
      playerY,
      aiY,
      ballX: current.ballX + current.velocityX * dt,
      ballY: current.ballY + current.velocityY * dt,
    }

    if (next.ballY <= 0) {
      next = {
        ...next,
        ballY: 0,
        velocityY: Math.abs(next.velocityY),
      }
      bounced = true
    }

    if (next.ballY + BALL_SIZE >= BOARD_HEIGHT) {
      next = {
        ...next,
        ballY: BOARD_HEIGHT - BALL_SIZE,
        velocityY: -Math.abs(next.velocityY),
      }
      bounced = true
    }

    if (shouldBounce(next, playerY, PLAYER_X) && next.velocityX < 0) {
      next = reflectBall(next, playerY, PLAYER_X + PADDLE_WIDTH, config, 'right')
      bounced = true
    }

    if (shouldBounce(next, aiY, AI_X) && next.velocityX > 0) {
      next = reflectBall(next, aiY, AI_X - BALL_SIZE, config, 'left')
      bounced = true
    }

    if (next.ballX + BALL_SIZE < 0) {
      return { snapshot: next, scorer: 'ai', bounced }
    }

    if (next.ballX > BOARD_WIDTH) {
      return { snapshot: next, scorer: 'player', bounced }
    }

    current = next
  }

  return { snapshot: current, scorer: null, bounced }
}

export function moveAi(snapshot: PongSnapshot, deltaSeconds: number, config: DifficultyConfig) {
  const aiCenter = snapshot.aiY + PADDLE_HEIGHT / 2
  const ballCenter =
    snapshot.ballY + BALL_SIZE / 2 + snapshot.velocityY * config.aiBias * deltaSeconds
  const aiStep = clamp(
    ballCenter - aiCenter,
    -config.aiSpeed * deltaSeconds,
    config.aiSpeed * deltaSeconds,
  )

  return clamp(snapshot.aiY + aiStep, 0, BOARD_HEIGHT - PADDLE_HEIGHT)
}

function shouldBounce(snapshot: PongSnapshot, paddleY: number, paddleX: number) {
  const overlapsX =
    snapshot.ballX <= paddleX + PADDLE_WIDTH && snapshot.ballX + BALL_SIZE >= paddleX
  const overlapsY =
    snapshot.ballY <= paddleY + PADDLE_HEIGHT && snapshot.ballY + BALL_SIZE >= paddleY

  return overlapsX && overlapsY
}

export function reflectBall(
  snapshot: PongSnapshot,
  paddleY: number,
  nextBallX: number,
  config: DifficultyConfig,
  direction: 'left' | 'right',
): PongSnapshot {
  const paddleCenter = paddleY + PADDLE_HEIGHT / 2
  const ballCenter = snapshot.ballY + BALL_SIZE / 2
  const impact = clamp((ballCenter - paddleCenter) / (PADDLE_HEIGHT / 2), -1, 1)
  const targetSpeed = Math.min(
    Math.hypot(snapshot.velocityX, snapshot.velocityY) * 1.04,
    config.maxBallSpeed,
  )
  let velocityY = clamp(snapshot.velocityY + impact * config.spinForce, -52, 52)
  let velocityXMagnitude = Math.max(
    Math.sqrt(Math.max(targetSpeed ** 2 - velocityY ** 2, 0)),
    targetSpeed * 0.52,
  )

  // Normalize total speed so it strictly never exceeds config.maxBallSpeed
  const totalSpeed = Math.hypot(velocityXMagnitude, velocityY)
  if (totalSpeed > config.maxBallSpeed) {
    const scale = config.maxBallSpeed / totalSpeed
    velocityXMagnitude *= scale
    velocityY *= scale
  }

  const velocityX = direction === 'right' ? velocityXMagnitude : -velocityXMagnitude

  return {
    ...snapshot,
    ballX: nextBallX,
    velocityX,
    velocityY,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}
