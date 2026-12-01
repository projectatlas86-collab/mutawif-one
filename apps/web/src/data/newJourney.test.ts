import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, LOCAL_JOURNEY_ID, type ChecklistItem, type EmergencyContact, type Flight } from './db'
import { ensureLocalJourney, saveRecord, startNewJourney, toggleChecklistItem, updateJourney } from './repository'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('start a new journey', () => {
  it('keeps the old trip as a record, then clears it for the new one', async () => {
    await updateJourney({ departureDate: '2027-01-10', agencyName: 'Agensi A', travelType: 'agency' })
    await saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo: 'MH150' })
    await saveRecord<EmergencyContact>('contacts', { name: 'Ali', phone: '0123456789', confirmed: true })
    const first = (await db.checklist.toArray())[0] as ChecklistItem
    await toggleChecklistItem(first)

    const past = await startNewJourney()

    expect(past?.journey.agencyName).toBe('Agensi A')
    expect(past?.flights.map((f) => f.flightNo)).toEqual(['MH150'])
    expect(past?.checklistDone).toBe(1)
    expect(await db.pastJourneys.count()).toBe(1)

    const journey = await db.journeys.get(LOCAL_JOURNEY_ID)
    expect(journey?.departureDate).toBeUndefined()
    expect(journey?.agencyName).toBeUndefined()
    expect((await db.flights.toArray()).every((f) => f.deleted)).toBe(true)
    expect((await db.checklist.toArray()).some((c) => c.done)).toBe(false)
    expect((await db.contacts.toArray()).filter((c) => !c.deleted)).toHaveLength(1)
  })

  it('does not save an empty record when nothing was filled in', async () => {
    await ensureLocalJourney()
    expect(await startNewJourney()).toBeNull()
    expect(await db.pastJourneys.count()).toBe(0)
  })
})
