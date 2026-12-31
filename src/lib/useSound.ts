import { useCallback } from 'react'
import { useLocalStorage } from './useLocalStorage'

export type ToneType =
  | 'click'
  | 'success'
  | 'fail'
  | 'move'
  | 'pop'
  | 'dice'
  | 'hit'
  | 'levelup'

type ToneStep = {
  freq: number
  duration: number
  type: OscillatorType
  delay?: number
  gain?: number
}

const tonePatterns: Record<ToneType, ToneStep[]> = {
  click: [{ freq: 620, duration: 0.055, type: 'triangle', gain: 0.12 }],
  move: [{ freq: 440, duration: 0.05, type: 'sine', gain: 0.1 }],
  pop: [{ freq: 540, duration: 0.08, type: 'triangle', gain: 0.14 }],
  success: [
    { freq: 587, duration: 0.11, type: 'sine', delay: 0, gain: 0.14 },
    { freq: 880, duration: 0.2, type: 'sine', delay: 0.09, gain: 0.15 },
  ],
  fail: [
    { freq: 260, duration: 0.14, type: 'sawtooth', delay: 0, gain: 0.11 },
    { freq: 185, duration: 0.24, type: 'sawtooth', delay: 0.11, gain: 0.11 },
  ],
  dice: [
    { freq: 340, duration: 0.035, type: 'square', delay: 0, gain: 0.07 },
    { freq: 510, duration: 0.035, type: 'square', delay: 0.045, gain: 0.08 },
    { freq: 420, duration: 0.045, type: 'triangle', delay: 0.095, gain: 0.09 },
  ],
  hit: [
    { freq: 150, duration: 0.09, type: 'sawtooth', delay: 0, gain: 0.15 },
    { freq: 95, duration: 0.11, type: 'square', delay: 0.04, gain: 0.12 },
  ],
  levelup: [
    { freq: 523, duration: 0.09, type: 'triangle', delay: 0, gain: 0.13 },
    { freq: 659, duration: 0.09, type: 'triangle', delay: 0.08, gain: 0.13 },
    { freq: 784, duration: 0.11, type: 'triangle', delay: 0.16, gain: 0.14 },
    { freq: 1046, duration: 0.22, type: 'sine', delay: 0.25, gain: 0.15 },
  ],
}

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx()
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

export function useSound() {
  const [muted, setMuted] = useLocalStorage<boolean>('sound-muted', false)

  const play = useCallback(
    (tone: ToneType) => {
      if (muted) return
      const ctx = getAudioContext()
      if (!ctx) return

      const steps = tonePatterns[tone]
      const baseTime = ctx.currentTime

      for (const step of steps) {
        const start = baseTime + (step.delay ?? 0)
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = step.type
        osc.frequency.setValueAtTime(step.freq, start)
        gain.gain.setValueAtTime(step.gain ?? 0.12, start)
        gain.gain.exponentialRampToValueAtTime(0.001, start + step.duration)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(start)
        osc.stop(start + step.duration)
      }
    },
    [muted],
  )

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev)
  }, [setMuted])

  return { muted, toggleMute, play }
}
