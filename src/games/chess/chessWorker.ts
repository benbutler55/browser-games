import type { GameState, Move } from './gameLogic'
import { getBestMove, type Difficulty } from './chessAi'

export interface ChessWorkerRequest {
  id: number
  state: GameState
  difficulty: Difficulty
}

export interface ChessWorkerResponse {
  id: number
  move: Move | null
}

self.onmessage = (event: MessageEvent<ChessWorkerRequest>) => {
  const { id, state, difficulty } = event.data
  const move = getBestMove(state, difficulty)
  const response: ChessWorkerResponse = { id, move }
  self.postMessage(response)
}
