import { describe, expect, it } from 'vitest'
import { parseBackup, serializeBackup } from './saveManager'

describe('saveManager serialization', () => {
  it('round-trips valid backup payloads', () => {
    const raw = serializeBackup({ 'snake-high-score': '42', 'theme': '"dark"' })
    const parsed = parseBackup(raw)
    expect(parsed).toEqual({ 'snake-high-score': '42', 'theme': '"dark"' })
  })

  it('rejects malformed or unsupported backup versions', () => {
    expect(() => parseBackup('{"version": 99, "entries": {}}')).toThrow()
    expect(() => parseBackup('not-json')).toThrow()
    expect(() => parseBackup('{"version": 1, "entries": []}')).toThrow()
  })
})
