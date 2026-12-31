import type { DiceRollRecord } from '../types'

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
}

export function DieSvg({ value, size = 34 }: { value: number; size?: number }) {
  const pips = PIP_POSITIONS[Math.min(6, Math.max(1, value))] ?? PIP_POSITIONS[1]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="gb-die-svg"
      aria-label={`Die showing ${value}`}
      role="img"
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="18"
        fill="var(--gb-die-bg, #fffaf0)"
        stroke="var(--gb-die-border, #8c6d46)"
        strokeWidth="5"
      />
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9" fill="var(--gb-die-pip, #2b1d12)" />
      ))}
    </svg>
  )
}

export function DiceTray({ lastDice }: { lastDice: DiceRollRecord | null }) {
  if (!lastDice) return null
  return (
    <div className="gb-dice-tray" aria-live="polite">
      <div className="gb-dice-row">
        {lastDice.dice.map((d, i) => (
          <DieSvg key={i} value={d} size={32} />
        ))}
      </div>
      <div className="gb-dice-info">
        <span className="gb-dice-label">{lastDice.label}</span>
        <strong>
          Total {lastDice.total}
          {lastDice.outcome ? ` · ${lastDice.outcome}` : ''}
        </strong>
      </div>
    </div>
  )
}
