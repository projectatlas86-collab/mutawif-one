import { db, type RecordMeta } from './db'

/**
 * Sync engine (Master Instruction 8.6). Local data is always saved first; this pushes queued changes
 * to the cloud when a transport is configured (Supabase, Sprint 6). Until then it does nothing.
 *
 * - Retries on start-up, when the internet returns, and when the app is reopened (not relying on
 *   browser Background Sync, which iPhone does not support).
 * - Never deletes local data. A failed push keeps the change queued and marks it "failed".
 * - Conflicts (someone else changed the same record) are recorded, never silently overwritten.
 */
export type PushResult = { status: 'ok' } | { status: 'conflict'; remote: unknown } | { status: 'error'; message: string }

export interface SyncTransport {
  push(table: string, record: RecordMeta): Promise<PushResult>
}

export type SyncSummary = { pushed: number; failed: number; conflicts: number; skipped?: 'no-transport' | 'offline' | 'busy' }

export type ConflictEntry = { table: string; recordId: string; remote: unknown; detectedAt: string }

let transport: SyncTransport | null = null
let running = false
const conflicts: ConflictEntry[] = []

export function setSyncTransport(t: SyncTransport | null) {
  transport = t
}

export function getConflicts(): readonly ConflictEntry[] {
  return conflicts
}

export async function runSync(): Promise<SyncSummary> {
  if (!transport) return { pushed: 0, failed: 0, conflicts: 0, skipped: 'no-transport' }
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return { pushed: 0, failed: 0, conflicts: 0, skipped: 'offline' }
  if (running) return { pushed: 0, failed: 0, conflicts: 0, skipped: 'busy' }
  running = true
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
        result = await transport.push(table, record)
      } catch (e) {
        result = { status: 'error', message: e instanceof Error ? e.message : String(e) }
      }
      await db.transaction('rw', db.table(table), db.outbox, async () => {
        const current = (await db.table(table).get(recordId)) as RecordMeta | undefined
        // If the user edited the record while it was being sent, leave it pending for the next run.
        const unchanged = current && current.version === record.version
        if (result.status === 'ok') {
          await db.outbox.bulkDelete(seqs)
          if (unchanged) await db.table(table).update(recordId, { syncStatus: 'synced' })
        } else {
          for (const g of group) await db.outbox.update(g.seq!, { attempts: g.attempts + 1, lastError: result.status })
          if (unchanged) await db.table(table).update(recordId, { syncStatus: 'failed' })
        }
      })
      if (result.status === 'ok') summary.pushed++
      else if (result.status === 'conflict') {
        summary.conflicts++
        conflicts.push({ table, recordId, remote: result.remote, detectedAt: new Date().toISOString() })
      } else summary.failed++
    }
  } finally {
    running = false
  }
  return summary
}

/** Starts automatic retries: on load, when back online, and when the app returns to the foreground. */
export function startAutoSync() {
  const trigger = () => void runSync().catch(() => {})
  window.addEventListener('online', trigger)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') trigger()
  })
  trigger()
}
