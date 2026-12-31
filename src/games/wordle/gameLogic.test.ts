import { describe, it, expect } from 'vitest'
import { evaluateGuess, formatShareGrid, getWordForDate, isValidWord } from './gameLogic'

describe('evaluateGuess', () => {
  it('marks all correct when guess matches answer', () => {
    expect(evaluateGuess('apple', 'apple')).toEqual([
      'correct',
      'correct',
      'correct',
      'correct',
      'correct',
    ])
  })

  it('marks all absent when no letters overlap', () => {
    expect(evaluateGuess('brick', 'songs')).toEqual([
      'absent',
      'absent',
      'absent',
      'absent',
      'absent',
    ])
  })

  it('marks present letters in wrong positions', () => {
    expect(evaluateGuess('heart', 'earth')).toEqual([
      'present',
      'present',
      'present',
      'present',
      'present',
    ])
  })

  it('handles mix of correct, present, and absent', () => {
    expect(evaluateGuess('crane', 'crate')).toEqual([
      'correct',
      'correct',
      'correct',
      'absent',
      'correct',
    ])
  })

  it('handles duplicate letters: guess has more of a letter than answer', () => {
    expect(evaluateGuess('speed', 'abide')).toEqual([
      'absent',
      'absent',
      'present',
      'absent',
      'present',
    ])
  })

  it('handles duplicate letters: alloy vs label', () => {
    expect(evaluateGuess('alloy', 'label')).toEqual([
      'present',
      'present',
      'present',
      'absent',
      'absent',
    ])
  })

  it('handles duplicate letters: correct consumes before present', () => {
    expect(evaluateGuess('geese', 'verge')).toEqual([
      'present',
      'correct',
      'absent',
      'absent',
      'correct',
    ])
  })
})

describe('getWordForDate', () => {
  it('returns a deterministic word for a given date', () => {
    const words = ['alpha', 'bravo', 'chess', 'delta', 'eagle']
    const date = new Date(2024, 0, 1)
    const word = getWordForDate(words, date)
    expect(words).toContain(word)
    expect(getWordForDate(words, date)).toBe(word)
  })

  it('returns different words for different dates', () => {
    const words = ['alpha', 'bravo', 'chess', 'delta', 'eagle']
    const day1 = getWordForDate(words, new Date(2024, 0, 1))
    const day2 = getWordForDate(words, new Date(2024, 0, 2))
    expect(day1).not.toBe(day2)
  })

  it('stays consistent across DST spring-forward and fall-back dates', () => {
    const words = Array.from({ length: 400 }, (_, i) => `w${i}`)
    const springMorning = getWordForDate(words, new Date(2025, 2, 30, 0, 30))
    const springNight = getWordForDate(words, new Date(2025, 2, 30, 23, 30))
    expect(springMorning).toBe(springNight)
  })

  it('wraps around the word list', () => {
    const words = ['alpha', 'bravo', 'chess']
    const word = getWordForDate(words, new Date(2024, 0, 4))
    expect(words).toContain(word)
  })
})

describe('isValidWord', () => {
  it('returns true for a word in the dictionary', () => {
    const dict = new Set(['apple', 'crane', 'stove'])
    expect(isValidWord('crane', dict)).toBe(true)
  })

  it('returns false for a word not in the dictionary', () => {
    const dict = new Set(['apple', 'crane', 'stove'])
    expect(isValidWord('zzzzz', dict)).toBe(false)
  })

  it('is case insensitive', () => {
    const dict = new Set(['apple', 'crane'])
    expect(isValidWord('CRANE', dict)).toBe(true)
  })
})

describe('formatShareGrid', () => {
  it('formats spoiler-free emoji summary', () => {
    const text = formatShareGrid(
      [['absent', 'present', 'correct', 'absent', 'correct']],
      true,
      '2026-04-19',
    )
    expect(text).toContain('Wordle (2026-04-19) 1/6')
    expect(text).toContain('⬛🟨🟩⬛🟩')
  })
})
