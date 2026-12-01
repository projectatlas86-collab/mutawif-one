import { db, LOCAL_JOURNEY_ID, newId, type ChecklistItem, type Journey, type PastJourney, type RecordMeta } from './db'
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

const JOURNEY_FIELDS = ['travelType', 'party', 'departureDate', 'returnDate', 'agencyName', 'packageName', 'agencyPhone', 'notes'] as const

/**
 * Starts a new trip: first keeps the current one as a read-only record (if it has anything in it),
 * then clears trip details, flights, hotels and itinerary and unticks the checklist.
 * Contacts, saved places, SOS log and settings are not touched. Returns the saved record, if any.
 */
export async function startNewJourney(): Promise<PastJourney | null> {
  const journey = await ensureLocalJourney()
  const alive = <T extends RecordMeta>(rows: T[]) => rows.filter((r) => !r.deleted)
  const byJourney = (table: 'flights' | 'hotels' | 'itinerary' | 'checklist') =>
    db.table(table).where('journeyId').equals(LOCAL_JOURNEY_ID).toArray()
  const [flights, hotels, itinerary, checklist] = await Promise.all([
    byJourney('flights').then(alive),
    byJourney('hotels').then(alive),
    byJourney('itinerary').then(alive),
    byJourney('checklist').then((r) => alive(r as ChecklistItem[])),
  ])
  const done = checklist.filter((c) => c.done)
  const hasData = JOURNEY_FIELDS.some((f) => journey[f]) || flights.length + hotels.length + itinerary.length + done.length > 0
  let past: PastJourney | null = null
  if (hasData) {
    past = {
      id: newId(),
      archivedAt: now(),
      journey,
      flights,
      hotels,
      itinerary,
      checklistDone: done.length,
      checklistTotal: checklist.length,
    }
    await db.pastJourneys.put(past) // saved before anything is cleared, so nothing is lost
  }
  await updateJourney(Object.fromEntries(JOURNEY_FIELDS.map((f) => [f, undefined])))
  for (const f of flights) await removeRecord('flights', f.id)
  for (const h of hotels) await removeRecord('hotels', h.id)
  for (const i of itinerary) await removeRecord('itinerary', i.id)
  for (const c of done) await toggleChecklistItem(c)
  return past
}

const CARRY_KEY = 'mutawif.carryTicks'

/** Remembers built-in checklist items this phone had ticked, to tick them on the family list after joining. */
export function carryTicks(textKeys: string[]) {
  try {
    if (textKeys.length) localStorage.setItem(CARRY_KEY, JSON.stringify(textKeys))
  } catch {
    // storage unavailable: the ticks are simply not carried over
  }
}

/** Ticks carried-over items once the family checklist is on this phone; keeps waiting until it is. */
export async function applyCarriedTicks(): Promise<void> {
  let keys: string[]
  try {
    keys = JSON.parse(localStorage.getItem(CARRY_KEY) ?? '[]') as string[]
  } catch {
    keys = []
  }
  if (!keys.length) return
  const family = await db.checklist.filter((c) => !c.deleted && Boolean(c.textKey) && c.journeyId === LOCAL_JOURNEY_ID).toArray()
  if (!family.length) return // family list not downloaded yet; try after the next sync
  const wanted = new Set(keys)
  for (const c of family) if (wanted.has(c.textKey!) && !c.done) await toggleChecklistItem(c)
  localStorage.removeItem(CARRY_KEY)
}

export async function pendingChangeCount(): Promise<number> {
  return db.outbox.count()
}
