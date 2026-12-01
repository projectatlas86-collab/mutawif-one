import { useSyncExternalStore } from 'react'

/** Tracks whether on-device storage is working, so the UI can warn instead of failing silently. */
export type StorageState = { ok: boolean; reason?: 'full' | 'unavailable' | 'unknown' }

let state: StorageState = { ok: true }
const listeners = new Set<() => void>()

export function reportStorageError(e: unknown) {
  const name = (e as { name?: string; inner?: { name?: string } })?.inner?.name ?? (e as { name?: string })?.name
  const reason: StorageState['reason'] =
    name === 'QuotaExceededError'
      ? 'full'
      : name === 'MissingAPIError' || name === 'InvalidStateError' || name === 'OpenFailedError'
        ? 'unavailable'
        : 'unknown'
  state = { ok: false, reason }
  listeners.forEach((l) => l())
}

export function clearStorageError() {
  state = { ok: true }
  listeners.forEach((l) => l())
}

export function useStorageStatus(): StorageState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state,
  )
}

/** Asks the browser not to clear this app's data when the device is low on space. */
export async function requestPersistentStorage(): Promise<boolean | undefined> {
  try {
    if (!navigator.storage?.persist) return undefined
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return undefined
  }
}
