import Dexie, { type EntityTable } from 'dexie'

/**
 * On-device database (IndexedDB via Dexie). Everything is saved here first, so it works offline.
 * Every record carries sync metadata so cloud backup (Sprint 6) can be added without data changes.
 */
export type SyncStatus = 'pending' | 'synced' | 'failed'

export type RecordMeta = {
  id: string
  updatedAt: string // ISO time of last local change
  version: number // increases on every change; used for conflict detection later
  deleted: boolean // soft delete: kept until sync confirms
  syncStatus: SyncStatus
  serverVersion?: number // version last confirmed by the cloud (undefined = never synced)
}

export type TravelType = 'agency' | 'diy' | 'unsure'
export type TravelParty = 'alone' | 'couple' | 'family' | 'group'

export type Journey = RecordMeta & {
  travelType?: TravelType
  party?: TravelParty
  departureDate?: string // YYYY-MM-DD
  returnDate?: string
  agencyName?: string
  packageName?: string
  agencyPhone?: string
  notes?: string
}

export type Flight = RecordMeta & {
  journeyId: string
  direction: 'outbound' | 'return' | 'other'
  airline?: string
  flightNo?: string
  date?: string
  time?: string
  from?: string
  to?: string
  notes?: string
}

export type Hotel = RecordMeta & {
  journeyId: string
  city: 'makkah' | 'madinah' | 'other'
  name?: string
  address?: string
  checkIn?: string
  checkOut?: string
  phone?: string
  notes?: string
}

export type ItineraryItem = RecordMeta & {
  journeyId: string
  date?: string
  time?: string
  title: string
  location?: string
  notes?: string
}

export type ChecklistCategory = 'documents' | 'packing' | 'ihram' | 'health'

export type ChecklistItem = RecordMeta & {
  journeyId: string
  category: ChecklistCategory
  /** Built-in items use a translation key; custom items use text. */
  textKey?: string
  text?: string
  done: boolean
  order: number
}

/**
 * Personal emergency contact (Master Instruction 10.8, 10.9). Never gets Family Journey access.
 * "confirmed" means the user checked the number themselves; it is not an OTP verification.
 */
export type EmergencyContact = RecordMeta & {
  name: string
  phone: string // as typed by the user
  relation?: string
  confirmed: boolean
  confirmedAt?: string
}

/** A place the user saved (hotel, meeting point, gate…). Location only if the user chose to save it. */
export type SavedPlace = RecordMeta & {
  name: string
  kind: 'hotel' | 'meeting' | 'gate' | 'other'
  note?: string
  lat?: number
  lng?: number
  accuracy?: number
}

/** Local record of an SOS the user prepared, with what was actually done (never assumed). */
export type SosEvent = {
  id: string
  createdAt: string
  category: SosCategory
  includeLocation: boolean
  message?: string
  actions: { channel: 'whatsapp' | 'call' | 'share'; target?: string; at: string; userConfirmedSent?: boolean }[]
  cancelled?: boolean
}

export type SosCategory = 'lost' | 'medical' | 'assistance' | 'documents' | 'other'

/** A change that could not be saved because someone else changed the same item (no silent overwrite). */
export type SyncConflict = {
  seq?: number
  table: string
  recordId: string
  local: Record<string, unknown> | null
  server: Record<string, unknown> | null
  serverVersion: number
  detectedAt: string
}

/** A finished trip kept as a read-only record when the user starts a new journey (this phone only). */
export type PastJourney = {
  id: string
  archivedAt: string
  journey: Journey
  flights: Flight[]
  hotels: Hotel[]
  itinerary: ItineraryItem[]
  checklistDone: number
  checklistTotal: number
}

/** Changes waiting for cloud backup (sent once accounts exist in Sprint 6). */
export type OutboxEntry = {
  seq?: number
  table: string
  recordId: string
  createdAt: string
  attempts: number
  lastError?: string
}

export type ContentPackRecord = {
  packId: string
  version: number
  installedAt: string
  data: unknown
}

export class MutawifDB extends Dexie {
  journeys!: EntityTable<Journey, 'id'>
  flights!: EntityTable<Flight, 'id'>
  hotels!: EntityTable<Hotel, 'id'>
  itinerary!: EntityTable<ItineraryItem, 'id'>
  checklist!: EntityTable<ChecklistItem, 'id'>
  outbox!: EntityTable<OutboxEntry, 'seq'>
  contentPacks!: EntityTable<ContentPackRecord, 'packId'>
  contacts!: EntityTable<EmergencyContact, 'id'>
  sosEvents!: EntityTable<SosEvent, 'id'>
  places!: EntityTable<SavedPlace, 'id'>
  conflicts!: EntityTable<SyncConflict, 'seq'>
  pastJourneys!: EntityTable<PastJourney, 'id'>

  constructor(name = 'mutawif-one') {
    super(name)
    this.version(1).stores({
      journeys: 'id',
      flights: 'id, journeyId',
      hotels: 'id, journeyId',
      itinerary: 'id, journeyId, date',
      checklist: 'id, journeyId, category, [journeyId+category]',
      outbox: '++seq, table, recordId',
      contentPacks: 'packId',
    })
    // v2: emergency contacts and local SOS log (existing data is kept as is).
    this.version(2).stores({
      contacts: 'id',
      sosEvents: 'id, createdAt',
    })
    // v3: saved places.
    this.version(3).stores({ places: 'id' })
    // v4: sync conflicts waiting for the user's choice.
    this.version(4).stores({ conflicts: '++seq, [table+recordId]' })
    // v5: past journeys kept when the user starts a new one.
    this.version(5).stores({ pastJourneys: 'id, archivedAt' })
  }
}

export const db = new MutawifDB()

/** The single on-device journey (Family Journeys with cloud sync arrive in Sprint 6). */
export const LOCAL_JOURNEY_ID = 'local'

export function newId(): string {
  return crypto.randomUUID()
}
