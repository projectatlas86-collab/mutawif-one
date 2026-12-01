import { useLiveQuery } from 'dexie-react-hooks'
import { db, LOCAL_JOURNEY_ID } from './db'

/** Live views of on-device data: screens update instantly after any save. `undefined` = still loading. */
export function useJourney() {
  return useLiveQuery(() => db.journeys.get(LOCAL_JOURNEY_ID).then((j) => j ?? null), [])
}

export function useFlights() {
  return useLiveQuery(async () => {
    const all = await db.flights.where('journeyId').equals(LOCAL_JOURNEY_ID).toArray()
    return all.filter((f) => !f.deleted).sort(byDateTime)
  }, [])
}

export function useHotels() {
  return useLiveQuery(async () => {
    const all = await db.hotels.where('journeyId').equals(LOCAL_JOURNEY_ID).toArray()
    return all.filter((h) => !h.deleted).sort((a, b) => (a.checkIn ?? '9').localeCompare(b.checkIn ?? '9'))
  }, [])
}

export function useItinerary() {
  return useLiveQuery(async () => {
    const all = await db.itinerary.where('journeyId').equals(LOCAL_JOURNEY_ID).toArray()
    return all.filter((i) => !i.deleted).sort(byDateTime)
  }, [])
}

export function useChecklist() {
  return useLiveQuery(async () => {
    const all = await db.checklist.where('journeyId').equals(LOCAL_JOURNEY_ID).toArray()
    return all.filter((c) => !c.deleted).sort((a, b) => a.order - b.order)
  }, [])
}

export function useContacts() {
  return useLiveQuery(async () => {
    const all = await db.contacts.toArray()
    return all.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name))
  }, [])
}

export function usePlaces() {
  return useLiveQuery(async () => {
    const all = await db.places.toArray()
    return all.filter((p) => !p.deleted).sort((a, b) => a.name.localeCompare(b.name))
  }, [])
}

export function usePendingChanges() {
  return useLiveQuery(() => db.outbox.count(), [])
}

function byDateTime(a: { date?: string; time?: string }, b: { date?: string; time?: string }) {
  return `${a.date ?? '9999'}${a.time ?? ''}`.localeCompare(`${b.date ?? '9999'}${b.time ?? ''}`)
}

/** Past trips kept when the user started a new journey, newest first. */
export function usePastJourneys() {
  return useLiveQuery(() => db.pastJourneys.orderBy('archivedAt').reverse().toArray(), [])
}
