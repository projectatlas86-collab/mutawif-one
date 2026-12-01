import { db, LOCAL_JOURNEY_ID, newId, type ChecklistItem, type Journey, type RecordMeta } from './db'
import { DEFAULT_CHECKLIST } from './defaultChecklist'
import { reportStorageError } from './storageStatus'

type TableName = 'journeys' | 'flights' | 'hotels' | 'itinerary' | 'checklist' | 'contacts' | 'places'
type Editable<T extends RecordMeta> = Omit<T, keyof RecordMeta> & Partial<Pick<RecordMeta, 'id'>>

function now() {
  return new Date().toISOString()
}

/**
 * Saves a record locally and queues it for future cloud backup, in one transaction:
 * either both happen or neither does, so nothing is silently lost.
 */
export async function saveRecord<T extends RecordMeta>(table: TableName, data: Editable<T>): Promise<T> {
  try {
    return await db.transaction('rw', db.table(table), db.outbox, async () => {
      const id = data.id ?? newId()
      const existing = (await db.table(table).get(id)) as T | undefined
      const record = {
        ...existing,
        ...data,
        id,
        updatedAt: now(),
        version: (existing?.version ?? 0) + 1,
        deleted: false,
        syncStatus: 'pending',
      } as T
      await db.table(table).put(record)
      await db.outbox.add({ table, recordId: id, createdAt: now(), attempts: 0 })
      return record
    })
  } catch (e) {
    reportStorageError(e)
    throw e
  }
}

/** Soft delete: hidden at once, kept until a future sync confirms (no silent data loss). */
export async function removeRecord(table: TableName, id: string): Promise<void> {
  try {
    await db.transaction('rw', db.table(table), db.outbox, async () => {
      const existing = (await db.table(table).get(id)) as RecordMeta | undefined
      if (!existing) return
      await db.table(table).put({
        ...existing,
        deleted: true,
        updatedAt: now(),
        version: existing.version + 1,
        syncStatus: 'pending',
      })
      await db.outbox.add({ table, recordId: id, createdAt: now(), attempts: 0 })
    })
  } catch (e) {
    reportStorageError(e)
    throw e
  }
}

/** Creates the local journey and its default checklist the first time (safe to call repeatedly). */
export async function ensureLocalJourney(seed?: Partial<Journey>): Promise<Journey> {
  const existing = await db.journeys.get(LOCAL_JOURNEY_ID)
  if (existing) return existing
  const journey = await saveRecord<Journey>('journeys', { id: LOCAL_JOURNEY_ID, ...seed })
  const items = DEFAULT_CHECKLIST.map(
    (d, i): ChecklistItem => ({
      id: newId(),
      journeyId: LOCAL_JOURNEY_ID,
      category: d.category,
      textKey: d.textKey,
      done: false,
      order: i,
      updatedAt: now(),
      version: 1,
      deleted: false,
      syncStatus: 'pending',
    }),
  )
  await db.checklist.bulkPut(items)
  return journey
}

export async function updateJourney(change: Partial<Omit<Journey, keyof RecordMeta>>): Promise<Journey> {
  const current = await ensureLocalJourney()
  const { id: _id, updatedAt: _u, version: _v, deleted: _d, syncStatus: _s, ...fields } = current
  return saveRecord<Journey>('journeys', { ...fields, ...change, id: LOCAL_JOURNEY_ID })
}

export async function toggleChecklistItem(item: ChecklistItem): Promise<void> {
  const { updatedAt: _u, version: _v, deleted: _d, syncStatus: _s, ...fields } = item
  await saveRecord<ChecklistItem>('checklist', { ...fields, done: !item.done })
}

export async function pendingChangeCount(): Promise<number> {
  return db.outbox.count()
}
