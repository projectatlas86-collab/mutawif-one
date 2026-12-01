import { db, type RecordMeta } from './db'
import { applyCarriedTicks } from './repository'

/**
 * Sync engine (Master Instruction 8.6). Local data is always saved first; this pushes queued changes
 * to the cloud when a transport is configured (Supabase, Sprint 6) and pulls family changes back.
 *
 * - Retries on start-up, when the internet returns, and when the app is reopened (not relying on
 *   browser Background Sync, which iPhone does not support).
 * - Never deletes local data. A failed push keeps the change queued and marks it "failed".
 * - Conflicts (someone else changed the same record) are stored for the user to decide, never
 *   silently overwritten.
 */
export type PushResult =
  | { status: 'ok'; serverVersion?: number }
  | { status: 'conflict'; remote: unknown; serverVersion?: number }
  | { status: 'error'; message: string }

export interface SyncTransport {
  push(table: string, record: RecordMeta): Promise<PushResult>
  /** Optional: bring down changes made by others. */
  pull?(): Promise<void>
}

export type SyncSummary = { pushed: number; failed: number; conflicts: number; skipped?: 'no-transport' | 'offline' | 'busy' }

export type ConflictEntry = { table: string; recordId: string; remote: unknown; detectedAt: string }

let transport: SyncTransport | null = null
let running = false
const conflicts: ConflictEntry[] = []
const listeners = new Set<() => void>()

export function setSyncTransport(t: SyncTransport | null) {
  transport = t
}

export function hasSyncTransport() {
  return transport !== null
}

export function getConflicts(): readonly ConflictEntry[] {
  return conflicts
}

/** Notified after every sync run (for "last synced" displays). */
export function onSyncFinished(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export async function runSync(): Promise<SyncSummary> {
  if (!transport) return { pushed: 0, failed: 0, conflicts: 0, skipped: 'no-transport' }
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return { pushed: 0, failed: 0, conflicts: 0, skipped: 'offline' }
  if (running) return { pushed: 0, failed: 0, conflicts: 0, skipped: 'busy' }
  running = true
  const t = transport
  const summary: SyncSummary = { pushed: 0, failed: 0, conflicts: 0 }
  try {
    const entries = await db.outbox.orderBy('seq').toArray()
    // Several edits to one record need only one push of its latest state.
    const latest = new Map<string, (typeof entries)[number][]>()
    for (const e of entries) {
      const key = `${e.table}:${e.recordId}`
      latest.set(key, [...(latest.get(key) ?? []), e])
    }
    for (const group of latest.values()) {
      const { table, recordId } = group[0]
      const record = (await db.table(table).get(recordId)) as RecordMeta | undefined
      const seqs = group.map((g) => g.seq!)
      if (!record) {
        await db.outbox.bulkDelete(seqs)
        continue
      }
      let result: PushResult
      try {
        result = await t.push(table, record)
      } catch (e) {
        result = { status: 'error', message: e instanceof Error ? e.message : String(e) }
      }
      await db.transaction('rw', db.table(table), db.outbox, db.conflicts, async () => {
        const current = (await db.table(table).get(recordId)) as RecordMeta | undefined
        // If the user edited the record while it was being sent, leave it pending for the next run.
        const unchanged = current && current.version === record.version
        if (result.status === 'ok') {
          await db.outbox.bulkDelete(seqs)
          const patch: Partial<RecordMeta> = {}
          if (result.serverVersion !== undefined) patch.serverVersion = result.serverVersion
          if (unchanged) patch.syncStatus = 'synced'
          if (Object.keys(patch).length) await db.table(table).update(recordId, patch)
        } else if (result.status === 'conflict') {
          // Keep the local copy untouched; the user chooses later. Stop retrying this change.
          await db.outbox.bulkDelete(seqs)
          await db.conflicts.where('[table+recordId]').equals([table, recordId]).delete()
          await db.conflicts.add({
            table,
            recordId,
            local: { ...record },
            server: (result.remote as Record<string, unknown>) ?? null,
            serverVersion: result.serverVersion ?? 0,
            detectedAt: new Date().toISOString(),
          })
          if (unchanged) await db.table(table).update(recordId, { syncStatus: 'failed' })
        } else {
          for (const g of group) await db.outbox.update(g.seq!, { attempts: g.attempts + 1, lastError: 'message' in result && result.message ? String(result.message).slice(0, 200) : result.status })
          if (unchanged) await db.table(table).update(recordId, { syncStatus: 'failed' })
        }
      })
      if (result.status === 'ok') summary.pushed++
      else if (result.status === 'conflict') {
        summary.conflicts++
        conflicts.push({ table, recordId, remote: result.remote, detectedAt: new Date().toISOString() })
      } else summary.failed++
    }
    if (t.pull) await t.pull().catch(() => {})
    await applyCarriedTicks().catch(() => {})
  } finally {
    running = false
    listeners.forEach((l) => l())
  }
  return summary
}

let started = false
let timer: ReturnType<typeof setInterval> | undefined

/** Starts automatic sync: on load, when back online, when reopened, soon after each change, and every 15 s while open. */
export function startAutoSync() {
  const trigger = () => void runSync().catch(() => {})
  if (!started) {
    started = true
    window.addEventListener('online', trigger)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') trigger()
    })
    timer = setInterval(() => {
      if (document.visibilityState === 'visible' && transport) trigger()
    }, 15_000)
    // Send a change to the family soon after it is saved (one sync for a burst of taps).
    let soon: ReturnType<typeof setTimeout> | undefined
    db.outbox.hook('creating', () => {
      if (!transport) return
      if (soon) clearTimeout(soon)
      soon = setTimeout(trigger, 1500)
    })
  }
  trigger()
}

export function stopAutoSyncForTests() {
  if (timer) clearInterval(timer)
}
