import { useSyncExternalStore } from 'react'

/**
 * Small on-device preferences store (localStorage), saved instantly and readable offline.
 * Journey data moves to IndexedDB in Sprint 3; this keeps only setup answers and display settings.
 */
export type TravelType = 'agency' | 'diy' | 'unsure'
export type TravelParty = 'alone' | 'couple' | 'family' | 'group'
export type FontScale = 1 | 1.15 | 1.3

export type Prefs = {
  version: 1
  onboarded: boolean
  travelType?: TravelType
  departureDate?: string // YYYY-MM-DD, optional
  party?: TravelParty
  fontScale: FontScale
  displayName?: string // optional, used only in SOS messages the user sends
  cloudUserId?: string // account this phone's data is linked to
  cloudJourneyId?: string // cloud journey the local journey syncs with
  removedFromFamily?: boolean // show a one-time notice after the owner removed this account
}

const KEY = 'mutawif.prefs'
const DEFAULTS: Prefs = { version: 1, onboarded: false, fontScale: 1 }
const listeners = new Set<() => void>()
let cache: Prefs | null = null

function load(): Prefs {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<Prefs>) : {}
    cache = sanitize({ ...DEFAULTS, ...parsed })
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache
}

/** Drops values that are not valid so a corrupted entry can never break the app. */
function sanitize(p: Prefs): Prefs {
  const out: Prefs = { version: 1, onboarded: p.onboarded === true, fontScale: 1 }
  if ([1, 1.15, 1.3].includes(p.fontScale)) out.fontScale = p.fontScale
  if (p.travelType && ['agency', 'diy', 'unsure'].includes(p.travelType)) out.travelType = p.travelType
  if (p.party && ['alone', 'couple', 'family', 'group'].includes(p.party)) out.party = p.party
  if (p.departureDate && /^\d{4}-\d{2}-\d{2}$/.test(p.departureDate)) out.departureDate = p.departureDate
  if (typeof p.displayName === 'string' && p.displayName.trim()) out.displayName = p.displayName.trim().slice(0, 60)
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (p.cloudUserId && uuid.test(p.cloudUserId)) out.cloudUserId = p.cloudUserId
  if (p.cloudJourneyId && uuid.test(p.cloudJourneyId)) out.cloudJourneyId = p.cloudJourneyId
  if (p.removedFromFamily === true) out.removedFromFamily = true
  return out
}

export function getPrefs(): Prefs {
  return load()
}

export function updatePrefs(change: Partial<Prefs>) {
  cache = sanitize({ ...load(), ...change })
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // Storage full or blocked (private mode): keep working for this session.
  }
  listeners.forEach((l) => l())
}

/** Test helper: forget the in-memory copy so the next read comes from storage. */
export function resetPrefsCache() {
  cache = null
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, load, load)
}

/** Whole days from today (local time) until the given YYYY-MM-DD date; negative if past. */
export function daysUntil(date: string, today = new Date()): number {
  const [y, m, d] = date.split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((target - now) / 86_400_000)
}
