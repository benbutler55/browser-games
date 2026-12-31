import type { GoState, Position } from './gameLogic'
import { getBestMove, type Difficulty } from './goAi'

export interface GoWorkerRequest {
  id: number
  state: GoState
  difficulty: Difficulty
}

export interface GoWorkerResponse {
  id: number
  move: Position | 'pass'
}

self.onmessage = (event: MessageEvent<GoWorkerRequest>) => {
  const { id, state, difficulty } = event.data
  const move = getBestMove(state, difficulty)
  const response: GoWorkerResponse = { id, move }
  self.postMessage(response)
}
