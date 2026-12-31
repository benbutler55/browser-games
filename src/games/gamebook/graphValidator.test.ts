import { describe, expect, it } from 'vitest'
import { IRONHOLLOW_BOOK } from './adventures/ironhollow'
import { parseCustomBookJson } from './adventures/registry'
import { validateBookGraph } from './engine'

describe('The Spire of Ironhollow graph integrity', () => {
  it('has at least 60 sections with zero broken links or unreachable passages', () => {
    const report = validateBookGraph(IRONHOLLOW_BOOK)
    expect(report.errors).toEqual([])
    expect(report.valid).toBe(true)
    expect(report.totalSections).toBeGreaterThanOrEqual(65)
    expect(report.unreachableIds).toEqual([])
  })

  it('has 4 distinct reachable endings (secret, victory, cursed, fallen)', () => {
    const report = validateBookGraph(IRONHOLLOW_BOOK)
    expect(report.endingIds).toHaveLength(4)
    const ranks = report.endingIds.map((id) => IRONHOLLOW_BOOK.sections[id].ending?.rank)
    expect(ranks).toContain('secret')
    expect(ranks).toContain('victory')
    expect(ranks).toContain('cursed')
    expect(ranks).toContain('fallen')
  })

  it('can round-trip serialize and validate via parseCustomBookJson', () => {
    const raw = JSON.stringify(IRONHOLLOW_BOOK)
    const { book, error } = parseCustomBookJson(raw)
    expect(error).toBeUndefined()
    expect(book?.id).toBe(IRONHOLLOW_BOOK.id)
  })
})
