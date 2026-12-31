import type { ComponentType, LazyExoticComponent } from 'react'

export type GameGenre =
  | 'Arcade'
  | 'Puzzle'
  | 'Strategy'
  | 'Card game'
  | 'Word'
  | 'RPG'

export type GameDefinition = {
  slug: string
  name: string
  genre: GameGenre
  status: 'Planned' | 'Framework Ready' | 'Playable'
  description: string
  tags: string[]
  highlights: string[]
  controls: string
  initialMode: string
  expansionPath: string
  icon?: string
  estimatedTime?: string
  preview?: ComponentType
  playable?: ComponentType | LazyExoticComponent<ComponentType>
}
