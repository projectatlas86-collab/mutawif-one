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
  if (sendTimer) clearInterval(sendTimer)
}

let latest: { lat: number; lng: number; accuracy: number; at: number } | null = null
let sendTimer: ReturnType<typeof setInterval> | undefined

/** Sends the newest position, at most every 30 seconds, and only if the fix is less than 2 minutes old. */
async function sendLatest() {
  if (!ctx || !state.active || !latest) return
  if (Date.now() - lastSentAt < MIN_INTERVAL_MS - 1000) return
  if (Date.now() - latest.at > 120_000) return // no fresh fix: let the "last updated" time grow honestly
  lastSentAt = Date.now()
  try {
    const ok = await sendLocation(ctx.sb, ctx.journeyId, latest)
    if (!ok) return end()
    set({ ...state, lastSent: new Date().toISOString(), error: undefined })
  } catch {
    set({ ...state, error: 'network' })
  }
}

function watch() {
  if (!ctx || !state.active || !navigator.geolocation || document.visibilityState !== 'visible') return
  if (watchId !== null) return
  watchId = navigator.geolocation.watchPosition(
    (p) => {
      latest = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: Date.now() }
      void sendLatest()
    },
    (e) => set({ ...state, error: e.code === 1 ? 'denied' : 'unavailable' }),
    { enableHighAccuracy: true, maximumAge: 15_000, timeout: 30_000 },
  )
  // Phones standing still may not report new positions; keep sending the latest fresh fix every 30 s.
  sendTimer = setInterval(() => {
    if (latest && Date.now() - latest.at < 60_000) return void sendLatest()
    // No recent report (e.g. standing still): ask once for the current position, then send it.
    navigator.geolocation.getCurrentPosition(
      (p) => {
        latest = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: Date.now() }
        void sendLatest()
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 },
    )
  }, MIN_INTERVAL_MS)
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
