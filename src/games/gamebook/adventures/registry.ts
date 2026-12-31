import type { AdventureBook } from '../types'
import { validateBookGraph } from '../engine'
import { IRONHOLLOW_BOOK } from './ironhollow'

export const ADVENTURE_BOOKS: AdventureBook[] = [IRONHOLLOW_BOOK]

export function getBookById(id: string): AdventureBook {
  return ADVENTURE_BOOKS.find((b) => b.id === id) ?? IRONHOLLOW_BOOK
}

/**
 * Validates and parses a custom JSON gamebook so future books/genres can be
 * loaded directly into the same engine without code changes.
 */
export function parseCustomBookJson(raw: string): { book?: AdventureBook; error?: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<AdventureBook>
    if (
      !parsed ||
      typeof parsed.id !== 'string' ||
      typeof parsed.title !== 'string' ||
      typeof parsed.startSectionId !== 'string' ||
      !Array.isArray(parsed.archetypes) ||
      parsed.archetypes.length === 0 ||
      !parsed.sections ||
      typeof parsed.sections !== 'object'
    ) {
      return { error: 'Invalid book JSON: missing required metadata, archetypes, or sections.' }
    }
    const candidate: AdventureBook = {
      id: parsed.id,
      title: parsed.title,
      subtitle: parsed.subtitle ?? 'Custom Gamebook',
      genre: parsed.genre ?? 'Custom',
      author: parsed.author ?? 'Community Author',
      blurb: parsed.blurb ?? '',
      startSectionId: parsed.startSectionId,
      archetypes: parsed.archetypes,
      items: parsed.items ?? {},
      sections: parsed.sections,
    }
    const report = validateBookGraph(candidate)
    if (!report.valid) {
      return { error: `Book graph error: ${report.errors[0]}` }
    }
    return { book: candidate }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse JSON.' }
  }
}
