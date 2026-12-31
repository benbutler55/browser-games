import { useCallback, useEffect, useState } from 'react'
import { useSound } from '../../lib/useSound'
import {
  evaluateGuess,
  formatShareGrid,
  getRandomWord,
  getWordForDate,
  isValidWord,
} from './gameLogic'
import type { LetterResult } from './gameLogic'
import { answers, dictionary } from './words'

const ROWS = 6
const COLS = 5

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
]

type WordleMode = 'daily' | 'practice'

type GameState = {
  guesses: string[]
  results: LetterResult[][]
  current: string
  status: 'playing' | 'won' | 'lost'
  answer: string
}

type Stats = {
  played: number
  won: number
  currentStreak: number
  maxStreak: number
  distribution: number[]
}

const defaultStats: Stats = {
  played: 0,
  won: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: [0, 0, 0, 0, 0, 0],
}

function getTodayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function loadDailyState(answer: string): GameState {
  const key = `wordle-daily-${getTodayKey()}`
  try {
    const raw = localStorage.getItem(key) ?? localStorage.getItem(`wordle-${getTodayKey()}`)
    if (raw) {
      const saved = JSON.parse(raw) as GameState
      if (saved.answer === answer) return saved
    }
  } catch {
    // ignore
  }
  return { guesses: [], results: [], current: '', status: 'playing', answer }
}

function saveDailyState(state: GameState) {
  try {
    localStorage.setItem(`wordle-daily-${getTodayKey()}`, JSON.stringify(state))
  } catch {
    // ignore storage quota errors
  }
}

function loadStats(): Stats {
  try {
    const raw = localStorage.getItem('wordle-stats')
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stats>
      return {
        played: parsed.played ?? 0,
        won: parsed.won ?? 0,
        currentStreak: parsed.currentStreak ?? 0,
        maxStreak: parsed.maxStreak ?? 0,
        distribution:
          Array.isArray(parsed.distribution) && parsed.distribution.length === 6
            ? parsed.distribution
            : [0, 0, 0, 0, 0, 0],
      }
    }
  } catch {
    // ignore
  }
  return defaultStats
}

function saveStats(stats: Stats) {
  try {
    localStorage.setItem('wordle-stats', JSON.stringify(stats))
  } catch {
    // ignore
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

export function WordleGame() {
  const [todayKey] = useState(getTodayKey)
  const [dailyAnswer] = useState(() => getWordForDate(answers, new Date()))
  const [mode, setMode] = useState<WordleMode>('daily')
  const [dailyState, setDailyState] = useState<GameState>(() => loadDailyState(dailyAnswer))
  const [practiceState, setPracticeState] = useState<GameState>(() => ({
    guesses: [],
    results: [],
    current: '',
    status: 'playing',
    answer: getRandomWord(answers),
  }))
  const [stats, setStats] = useState<Stats>(loadStats)
  const [message, setMessage] = useState('')
  const [shakeRow, setShakeRow] = useState(-1)
  const { play } = useSound()

  const state = mode === 'daily' ? dailyState : practiceState
  const setActiveState = mode === 'daily' ? setDailyState : setPracticeState

  const showMessage = useCallback((msg: string, duration = 1800) => {
    setMessage(msg)
    window.setTimeout(() => setMessage(''), duration)
  }, [])

  const letterStates = (() => {
    const map: Record<string, LetterResult> = {}
    for (let g = 0; g < state.guesses.length; g++) {
      const word = state.guesses[g]
      const result = state.results[g]
      for (let i = 0; i < COLS; i++) {
        const letter = word[i].toUpperCase()
        const current = map[letter]
        const next = result[i]
        if (next === 'correct') {
          map[letter] = 'correct'
        } else if (next === 'present' && current !== 'correct') {
          map[letter] = 'present'
        } else if (!current) {
          map[letter] = 'absent'
        }
      }
    }
    return map
  })()

  const submitGuess = useCallback(() => {
    if (state.status !== 'playing') return
    if (state.current.length !== COLS) {
      showMessage('Not enough letters')
      setShakeRow(state.guesses.length)
      window.setTimeout(() => setShakeRow(-1), 400)
      return
    }
    if (!isValidWord(state.current, dictionary)) {
      showMessage('Not in word list')
      setShakeRow(state.guesses.length)
      window.setTimeout(() => setShakeRow(-1), 400)
      return
    }

    const result = evaluateGuess(state.current.toLowerCase(), state.answer)
    const guesses = [...state.guesses, state.current.toLowerCase()]
    const results = [...state.results, result]

    let status: GameState['status'] = 'playing'
    const newStats: Stats = {
      ...stats,
      distribution: [...stats.distribution],
    }

    if (result.every((r) => r === 'correct')) {
      status = 'won'
      newStats.played += 1
      newStats.won += 1
      newStats.currentStreak += 1
      newStats.maxStreak = Math.max(newStats.maxStreak, newStats.currentStreak)
      newStats.distribution[guesses.length - 1] += 1
      showMessage('Well done!', 3000)
      play('success')
    } else if (guesses.length >= ROWS) {
      status = 'lost'
      newStats.played += 1
      newStats.currentStreak = 0
      showMessage(state.answer.toUpperCase(), 5000)
      play('fail')
    } else {
      play('click')
    }

    if (status !== 'playing') {
      setStats(newStats)
      saveStats(newStats)
    }

    const next: GameState = { ...state, guesses, results, current: '', status }
    setActiveState(next)
    if (mode === 'daily') {
      saveDailyState(next)
    }
  }, [state, stats, mode, setActiveState, showMessage, play])

  const addLetter = useCallback(
    (letter: string) => {
      if (state.status !== 'playing') return
      if (state.current.length >= COLS) return
      setActiveState({ ...state, current: state.current + letter.toUpperCase() })
    },
    [state, setActiveState],
  )

  const deleteLetter = useCallback(() => {
    if (state.status !== 'playing') return
    if (state.current.length === 0) return
    setActiveState({ ...state, current: state.current.slice(0, -1) })
  }, [state, setActiveState])

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Enter') {
        e.preventDefault()
        submitGuess()
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        deleteLetter()
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        addLetter(e.key)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [submitGuess, addLetter, deleteLetter])

  const handleKeyClick = (key: string) => {
    if (key === 'BACK') deleteLetter()
    else addLetter(key)
  }

  const startPracticeWord = () => {
    const nextAnswer = getRandomWord(answers)
    setMode('practice')
    setPracticeState({
      guesses: [],
      results: [],
      current: '',
      status: 'playing',
      answer: nextAnswer,
    })
  }

  const handleShare = async () => {
    const text = formatShareGrid(
      state.results,
      state.status === 'won',
      mode === 'daily' ? todayKey : 'Practice',
    )
    try {
      await navigator.clipboard.writeText(text)
      showMessage('Result copied to clipboard!')
    } catch {
      showMessage('Could not copy to clipboard')
    }
  }

  const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0
  const maxDist = Math.max(1, ...stats.distribution)

  return (
    <div className="wordle-layout">
      <div className="mode-switch" role="tablist" aria-label="Wordle mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'daily'}
          className={mode === 'daily' ? 'segment-button active' : 'segment-button'}
          onClick={() => setMode('daily')}
        >
          Daily ({todayKey})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'practice'}
          className={mode === 'practice' ? 'segment-button active' : 'segment-button'}
          onClick={() => setMode('practice')}
        >
          Practice
        </button>
      </div>

      <div className="game-header-bar">
        <div className="game-stats-row">
          <span>Played: {stats.played}</span>
          <span>Win: {winRate}%</span>
          <span>Streak: {stats.currentStreak}</span>
          <span>Best: {stats.maxStreak}</span>
        </div>
        <div className="action-row">
          {state.status !== 'playing' && (
            <button type="button" className="ghost-button" onClick={handleShare}>
              Share grid
            </button>
          )}
          {(mode === 'practice' || state.status !== 'playing') && (
            <button type="button" className="game-action-btn" onClick={startPracticeWord}>
              New practice word
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="game-status-banner" role="status" aria-live="polite">
          {message}
        </div>
      )}

      <div className="wordle-board" role="grid" aria-label="Wordle board">
        {Array.from({ length: ROWS }, (_, row) => {
          const isGuessed = row < state.guesses.length
          const isCurrent = row === state.guesses.length && state.status === 'playing'
          const word = isGuessed
            ? state.guesses[row]
            : isCurrent
              ? state.current
              : ''
          const result = isGuessed ? state.results[row] : undefined
          const shake = row === shakeRow

          return (
            <div
              key={row}
              role="row"
              className={`wordle-row${shake ? ' wordle-shake' : ''}`}
            >
              {Array.from({ length: COLS }, (_, col) => {
                const letter = word[col] ?? ''
                const evalState = result ? result[col] : undefined
                const cls = evalState
                  ? `wordle-cell wordle-${evalState}`
                  : letter
                    ? 'wordle-cell wordle-filled'
                    : 'wordle-cell'
                const label = letter
                  ? `${letter.toUpperCase()}, ${evalState ?? 'entered'}`
                  : 'empty'
                return (
                  <div
                    key={col}
                    role="gridcell"
                    aria-label={label}
                    className={cls}
                  >
                    {letter.toUpperCase()}
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      <button
        className="wordle-enter-btn"
        onClick={submitGuess}
        type="button"
        disabled={state.status !== 'playing'}
      >
        Submit guess
      </button>

      <div className="wordle-keyboard" role="group" aria-label="Virtual keyboard">
        {KEYBOARD_ROWS.map((row, ri) => (
          <div key={ri} className="wordle-key-row">
            {row.map((key) => {
              const ls = letterStates[key]
              const cls = [
                'wordle-key',
                key === 'BACK' ? 'wordle-key-wide' : '',
                ls ? `wordle-${ls}` : '',
              ]
                .filter(Boolean)
                .join(' ')
              const ariaLabel =
                key === 'BACK' ? 'Backspace' : ls ? `${key}, ${ls}` : key
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={ariaLabel}
                  className={cls}
                  onClick={() => handleKeyClick(key)}
                >
                  {key === 'BACK' ? '\u232B' : key}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {stats.won > 0 && (
        <div className="panel" style={{ padding: '16px', width: '100%', maxWidth: '420px' }}>
          <span className="stat-label" style={{ marginBottom: '8px' }}>
            Guess distribution
          </span>
          <div style={{ display: 'grid', gap: '6px' }}>
            {stats.distribution.map((count, idx) => (
              <div
                key={idx}
                style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: '8px', alignItems: 'center' }}
              >
                <span style={{ fontWeight: 700 }}>{idx + 1}</span>
                <div
                  style={{
                    width: `${Math.max(8, Math.round((count / maxDist) * 100))}%`,
                    background: 'var(--accent)',
                    color: '#fff',
                    borderRadius: '6px',
                    padding: '2px 8px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    textAlign: 'right',
                  }}
                >
                  {count}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="details-grid">
        <article className="game-detail">
          <strong>How to play</strong>
          <ul className="rule-list">
            <li>Guess the five-letter word in six attempts.</li>
            <li>Type a five-letter word, then press <strong>Submit guess</strong> (or Enter) to check it.</li>
            <li>Green = right letter, right spot. Yellow = right letter, wrong spot. Gray = not in word.</li>
            <li>Switch between the preserved <strong>Daily</strong> puzzle and unlimited <strong>Practice</strong> mode anytime.</li>
          </ul>
        </article>

        <article className="game-detail">
          <strong>Tips</strong>
          <ul className="rule-list">
            <li>Start with a word that has common letters like E, A, R, S, T.</li>
            <li>Practice runs never overwrite your completed Daily puzzle.</li>
            <li>Use <strong>Share grid</strong> after finishing to copy an emoji spoiler-free summary.</li>
          </ul>
        </article>
      </div>
    </div>
  )
}
