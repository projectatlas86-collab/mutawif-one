import { useLiveQuery } from 'dexie-react-hooks'
import { db, LOCAL_JOURNEY_ID, type RecordMeta, type SyncConflict } from '../db'
import { runSync } from '../sync'
import { PERSONAL_TABLES } from './transport'

export function useConflicts() {
  return useLiveQuery(() => db.conflicts.toArray(), [])
}

/** Keep this phone's version: send it again, based on the latest cloud version. */
export async function keepMine(c: SyncConflict) {
  await db.transaction('rw', db.table(c.table), db.outbox, db.conflicts, async () => {
    const local = (await db.table(c.table).get(c.recordId)) as RecordMeta | undefined
    if (local) {
      await db.table(c.table).update(c.recordId, { serverVersion: c.serverVersion, syncStatus: 'pending' })
      await db.outbox.where('recordId').equals(c.recordId).delete()
      await db.outbox.add({ table: c.table, recordId: c.recordId, createdAt: new Date().toISOString(), attempts: 0 })
    }
    await db.conflicts.delete(c.seq!)
  })
  void runSync()
}

/** Use the family's (cloud) version: replace this phone's copy. */
export async function acceptTheirs(c: SyncConflict) {
  if (!c.server) return keepMine(c) // nothing in the cloud to use
  await db.transaction('rw', db.table(c.table), db.conflicts, async () => {
    const local = (await db.table(c.table).get(c.recordId)) as RecordMeta | undefined
    const extra = c.table === 'journeys' || (PERSONAL_TABLES as readonly string[]).includes(c.table) ? {} : { journeyId: LOCAL_JOURNEY_ID }
    await db.table(c.table).put({
      ...c.server,
      ...extra,
      id: c.recordId,
      deleted: Boolean((c.server as { deleted?: boolean }).deleted),
      serverVersion: c.serverVersion,
      version: (local?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      syncStatus: 'synced',
    })
    await db.conflicts.delete(c.seq!)
  })
}

/** Fields that differ between the two versions (for showing the user what changed). */
export function differences(c: SyncConflict): { field: string; mine: unknown; theirs: unknown }[] {
  const skip = new Set(['id', 'version', 'syncStatus', 'serverVersion', 'updatedAt', 'journeyId', 'deleted'])
  const keys = new Set([...Object.keys(c.local ?? {}), ...Object.keys(c.server ?? {})])
  return [...keys]
    .filter((k) => !skip.has(k))
    .filter((k) => JSON.stringify(c.local?.[k] ?? null) !== JSON.stringify(c.server?.[k] ?? null))
    .map((k) => ({ field: k, mine: c.local?.[k], theirs: c.server?.[k] }))
}
