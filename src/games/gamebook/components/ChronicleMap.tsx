import type { AdventureBook, GamebookState } from '../types'

interface ChronicleMapProps {
  book: AdventureBook
  state: GamebookState
}

export function ChronicleMap({ book, state }: ChronicleMapProps) {
  const visitedSet = new Set(state.visitedSections)
  const visitedList = state.visitedSections
    .map((id) => book.sections[id])
    .filter((s): s is NonNullable<typeof s> => Boolean(s))

  const totalCount = Object.keys(book.sections).length

  return (
    <div className="gb-map-card">
      <div className="gb-map-header">
        <strong>Chronicle Map</strong>
        <span className="muted">
          {visitedList.length} / {totalCount} passages charted
        </span>
      </div>
      <svg
        viewBox="0 0 1050 440"
        className="gb-map-svg"
        role="img"
        aria-label={`Chronicle map showing ${visitedList.length} visited passages`}
      >
        <rect width="1050" height="440" rx="10" fill="var(--gb-map-bg, rgba(140, 109, 70, 0.08))" />
        {/* Chapter dividers */}
        <line x1="455" y1="16" x2="455" y2="424" stroke="var(--gb-border, #c8b698)" strokeDasharray="5 5" opacity="0.6" />
        <line x1="765" y1="16" x2="765" y2="424" stroke="var(--gb-border, #c8b698)" strokeDasharray="5 5" opacity="0.6" />
        <text x="220" y="28" textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--gb-muted, #6f5e4d)">
          ACT I · APPROACHES
        </text>
        <text x="610" y="28" textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--gb-muted, #6f5e4d)">
          ACT II · HOLLOW HALLS
        </text>
        <text x="905" y="28" textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--gb-muted, #6f5e4d)">
          ACT III · THE CROWN
        </text>

        {/* Traversed edges */}
        {state.traversedEdges.map(([fromId, toId], idx) => {
          const a = book.sections[fromId]
          const b = book.sections[toId]
          if (!a || !b || !visitedSet.has(fromId) || !visitedSet.has(toId)) return null
          return (
            <line
              key={idx}
              x1={a.mapPos.x}
              y1={a.mapPos.y}
              x2={b.mapPos.x}
              y2={b.mapPos.y}
              stroke="var(--gb-accent, #9b4d1d)"
              strokeWidth="2.5"
              opacity="0.65"
            />
          )
        })}

        {/* Visited nodes */}
        {visitedList.map((sec) => {
          const isCurrent = sec.id === state.currentSectionId
          const isEnding = Boolean(sec.ending)
          const hasEnemy = Boolean(sec.enemy)
          return (
            <g key={sec.id}>
              {isCurrent && (
                <circle
                  cx={sec.mapPos.x}
                  cy={sec.mapPos.y}
                  r="19"
                  fill="none"
                  stroke="var(--gb-accent, #9b4d1d)"
                  strokeWidth="2.5"
                  opacity="0.6"
                />
              )}
              <circle
                cx={sec.mapPos.x}
                cy={sec.mapPos.y}
                r={isCurrent ? 13 : 10}
                fill={
                  isCurrent
                    ? 'var(--gb-accent, #9b4d1d)'
                    : isEnding
                      ? '#2f855a'
                      : hasEnemy
                        ? '#a6342a'
                        : 'var(--gb-node-bg, #e6d6bc)'
                }
                stroke="var(--gb-node-stroke, #4a3520)"
                strokeWidth="1.8"
              >
                <title>
                  §{sec.id} — {sec.title} ({sec.location})
                </title>
              </circle>
              <text
                x={sec.mapPos.x}
                y={sec.mapPos.y + 4}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={isCurrent || isEnding || hasEnemy ? '#fff' : '#2b1d12'}
              >
                {sec.id}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
