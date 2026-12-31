export type RecentGameEntry = {
  slug: string
  lastPlayedAt: number
}

export type SaveBackupPayload = {
  version: 1
  exportedAt: string
  entries: Record<string, string>
}

const RECENT_KEY = 'bg-recent-games'
const MAX_RECENT = 6

export function getRecentlyPlayed(): RecentGameEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is RecentGameEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as RecentGameEntry).slug === 'string' &&
        typeof (item as RecentGameEntry).lastPlayedAt === 'number',
    )
  } catch {
    return []
  }
}

export function recordRecentlyPlayed(slug: string): RecentGameEntry[] {
  const existing = getRecentlyPlayed().filter((entry) => entry.slug !== slug)
  const updated: RecentGameEntry[] = [
    { slug, lastPlayedAt: Date.now() },
    ...existing,
  ].slice(0, MAX_RECENT)
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(updated))
  } catch {
    // ignore storage errors
  }
  return updated
}

export function serializeBackup(storage: Record<string, string>): string {
  const payload: SaveBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: storage,
  }
  return JSON.stringify(payload, null, 2)
}

export function parseBackup(raw: string): Record<string, string> {
  const parsed = JSON.parse(raw) as Partial<SaveBackupPayload>
  if (
    !parsed ||
    parsed.version !== 1 ||
    typeof parsed.entries !== 'object' ||
    parsed.entries === null ||
    Array.isArray(parsed.entries)
  ) {
    throw new Error('Invalid save backup format')
  }

  const sanitized: Record<string, string> = {}
  for (const [key, value] of Object.entries(parsed.entries)) {
    if (typeof value === 'string') {
      sanitized[key] = value
    }
  }
  return sanitized
}

export function exportAllSaves(): string {
  const entries: Record<string, string> = {}
  if (typeof window !== 'undefined') {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (!key) continue
      const val = window.localStorage.getItem(key)
      if (val !== null) {
        entries[key] = val
      }
    }
  }
  return serializeBackup(entries)
}

export function importAllSaves(raw: string): number {
  const entries = parseBackup(raw)
  let count = 0
  if (typeof window !== 'undefined') {
    for (const [key, value] of Object.entries(entries)) {
      window.localStorage.setItem(key, value)
      count += 1
    }
  }
  return count
}
