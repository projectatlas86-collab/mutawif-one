import { useSyncExternalStore } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendLocation, startSharing, stopSharing } from './live'

/**
 * Keeps sending this phone's location while sharing is on AND the app is open (Master Instruction 10.1–10.3).
 * Browsers do not allow web apps to track location in the background, so updates pause when the app is
 * closed or the screen is off; family members see the time of the last update.
 */
type State = { active: boolean; until?: string; lastSent?: string; error?: 'denied' | 'unavailable' | 'network' }

const KEY = 'mutawif.locationShare'
const MIN_INTERVAL_MS = 30_000
let state: State = load()
const listeners = new Set<() => void>()
let watchId: number | null = null
let lastSentAt = 0
let ctx: { sb: SupabaseClient; journeyId: string } | null = null
let expiryTimer: ReturnType<typeof setTimeout> | undefined

function load(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null
    if (s?.active && s.until && new Date(s.until).getTime() > Date.now()) return s
  } catch {
    // ignore
  }
  return { active: false }
}

function set(next: State) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // ignore
  }
  listeners.forEach((l) => l())
}

export function useLocationSharing(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state,
  )
}

function stopWatching() {
  if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId)
  watchId = null
  if (expiryTimer) clearTimeout(expiryTimer)
}

function watch() {
  if (!ctx || !state.active || !navigator.geolocation || document.visibilityState !== 'visible') return
  if (watchId !== null) return
  watchId = navigator.geolocation.watchPosition(
    async (p) => {
      if (!ctx || !state.active) return
      if (Date.now() - lastSentAt < MIN_INTERVAL_MS) return
      lastSentAt = Date.now()
      try {
        const ok = await sendLocation(ctx.sb, ctx.journeyId, { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy })
        if (!ok) return end()
        set({ ...state, lastSent: new Date().toISOString(), error: undefined })
      } catch {
        set({ ...state, error: 'network' })
      }
    },
    (e) => set({ ...state, error: e.code === 1 ? 'denied' : 'unavailable' }),
    { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 },
  )
  const left = new Date(state.until!).getTime() - Date.now()
  expiryTimer = setTimeout(() => void end(), Math.max(0, left))
}

async function end() {
  stopWatching()
  set({ active: false })
}

/** Called by the app when the family journey is known; resumes sharing after a reload if still active. */
export function attachLocationSharing(sb: SupabaseClient | null, journeyId: string | undefined) {
  ctx = sb && journeyId ? { sb, journeyId } : null
  stopWatching()
  if (ctx && state.active) watch()
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') watch()
    else stopWatching()
  })
}

/** Start sharing for the chosen number of minutes (explicit user action). */
export async function beginSharing(minutes: number, first?: { lat: number; lng: number; accuracy?: number }) {
  if (!ctx) throw new Error('not linked')
  const until = await startSharing(ctx.sb, ctx.journeyId, minutes, first)
  lastSentAt = first ? Date.now() : 0
  set({ active: true, until, lastSent: first ? new Date().toISOString() : undefined })
  watch()
}

/** Stop now: the location is deleted from the server. */
export async function endSharing() {
  const c = ctx
  await end()
  if (c) await stopSharing(c.sb, c.journeyId)
}
