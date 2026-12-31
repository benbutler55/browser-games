export type LetterResult = 'correct' | 'present' | 'absent'

export function evaluateGuess(guess: string, answer: string): LetterResult[] {
  const results: LetterResult[] = Array(5).fill('absent')
  const remaining = answer.split('')

  // First pass: mark exact matches
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) {
      results[i] = 'correct'
      remaining[i] = ''
    }
  }

  // Second pass: mark present letters (consuming from remaining pool)
  for (let i = 0; i < 5; i++) {
    if (results[i] === 'correct') continue
    const idx = remaining.indexOf(guess[i])
    if (idx !== -1) {
      results[i] = 'present'
      remaining[idx] = ''
    }
  }

  return results
}

export function getWordForDate(words: string[], date: Date): string {
  const epochUtc = Date.UTC(2024, 0, 1)
  const dateUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const msPerDay = 86_400_000
  const dayIndex = Math.round((dateUtc - epochUtc) / msPerDay)
  return words[((dayIndex % words.length) + words.length) % words.length]
}

export function getRandomWord(words: string[]): string {
  return words[Math.floor(Math.random() * words.length)]
}

export function isValidWord(word: string, dictionary: Set<string>): boolean {
  return dictionary.has(word.toLowerCase())
}

export function formatShareGrid(
  results: LetterResult[][],
  won: boolean,
  label: string,
): string {
  const score = won ? `${results.length}/6` : 'X/6'
  const grid = results
    .map((row) =>
      row
        .map((cell) => (cell === 'correct' ? '🟩' : cell === 'present' ? '🟨' : '⬛'))
        .join(''),
    )
    .join('\n')
  return `Wordle (${label}) ${score}\n\n${grid}`
}
