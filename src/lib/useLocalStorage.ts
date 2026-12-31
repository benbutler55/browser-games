import { useCallback, useEffect, useState } from 'react'

const STORAGE_EVENT = 'browser-games-storage'

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    const storedValue = window.localStorage.getItem(key)
    if (!storedValue) {
      return fallback
    }
    return JSON.parse(storedValue) as T
  } catch {
    return fallback
  }
}

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValueState] = useState<T>(() => readStorage(key, initialValue))

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      setValueState((prev) => {
        const next =
          typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater
        try {
          window.localStorage.setItem(key, JSON.stringify(next))
          window.dispatchEvent(
            new CustomEvent(STORAGE_EVENT, { detail: { key, value: next } }),
          )
        } catch {
          // Ignore quota/private-mode storage failures gracefully
        }
        return next
      })
    },
    [key],
  )

  useEffect(() => {
    function handleCustomSync(event: Event) {
      const detail = (event as CustomEvent<{ key: string; value: T }>).detail
      if (detail && detail.key === key) {
        setValueState(detail.value)
      }
    }

    function handleNativeStorage(event: StorageEvent) {
      if (event.key === key) {
        setValueState(readStorage(key, initialValue))
      }
    }

    window.addEventListener(STORAGE_EVENT, handleCustomSync)
    window.addEventListener('storage', handleNativeStorage)
    return () => {
      window.removeEventListener(STORAGE_EVENT, handleCustomSync)
      window.removeEventListener('storage', handleNativeStorage)
    }
  }, [key, initialValue])

  return [value, setValue] as const
}
