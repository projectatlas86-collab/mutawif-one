import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, LOCAL_JOURNEY_ID, MutawifDB, type Flight } from './db'
import { ensureLocalJourney, removeRecord, saveRecord, toggleChecklistItem, updateJourney } from './repository'
import { DEFAULT_CHECKLIST } from './defaultChecklist'
import { initData } from './migrate'
import { getPrefs, resetPrefsCache, updatePrefs } from '../shared/storage/prefs'
import { clearStorageError, useStorageStatus } from './storageStatus'
import { renderHook } from '@testing-library/react'

beforeEach(() => {
  localStorage.clear()
  resetPrefsCache()
})

describe('local journey', () => {
  it('is created once with the default checklist (safe to call twice)', async () => {
    await ensureLocalJourney()
    await ensureLocalJourney()
    expect(await db.journeys.count()).toBe(1)
    expect(await db.checklist.count()).toBe(DEFAULT_CHECKLIST.length)
  })

  it('updates keep other fields and increase the version', async () => {
    await updateJourney({ departureDate: '2027-03-15', agencyName: 'Agensi A' })
    const j = await updateJourney({ agencyName: 'Agensi B' })
    expect(j).toMatchObject({ departureDate: '2027-03-15', agencyName: 'Agensi B', syncStatus: 'pending' })
    expect(j.version).toBe(3) // created (1), first update (2), second update (3)
  })
})

describe('records', () => {
  it('save, edit and soft-delete a flight; every change is queued for backup', async () => {
    const f = await saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo: 'MH150' })
    expect(f.version).toBe(1)
    const f2 = await saveRecord<Flight>('flights', { ...f, flightNo: 'MH156' })
    expect(f2).toMatchObject({ id: f.id, flightNo: 'MH156', version: 2 })
    await removeRecord('flights', f.id)
    const stored = await db.flights.get(f.id)
    expect(stored).toMatchObject({ deleted: true, version: 3 })
    expect(await db.outbox.where('recordId').equals(f.id).count()).toBe(3)
  })

  it('checklist toggle persists', async () => {
    await ensureLocalJourney()
    const item = (await db.checklist.toArray())[0]
    await toggleChecklistItem(item)
    expect((await db.checklist.get(item.id))?.done).toBe(true)
  })

  it('data survives closing and reopening the database (like a reload)', async () => {
    await updateJourney({ departureDate: '2027-01-01' })
    db.close()
    const reopened = new MutawifDB()
    expect((await reopened.journeys.get(LOCAL_JOURNEY_ID))?.departureDate).toBe('2027-01-01')
    reopened.close()
    await db.open()
  })

  it('a failed save reports a storage problem and changes nothing', async () => {
    const { result } = renderHook(() => useStorageStatus())
    // The second write in the transaction fails: the first (the flight) must be rolled back too.
    const spy = vi.spyOn(db.outbox, 'add').mockRejectedValueOnce(Object.assign(new Error('full'), { name: 'QuotaExceededError' }))
    await expect(
      saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound' }),
    ).rejects.toThrow()
    spy.mockRestore()
    expect(await db.flights.count()).toBe(0)
    expect(await db.outbox.count()).toBe(0) // transaction rolled back together
    await vi.waitFor(() => expect(result.current).toEqual({ ok: false, reason: 'full' }))
    clearStorageError()
  })
})

describe('migration from Sprint 2 setup answers', () => {
  it('moves answers into the database, then clears the old copy', async () => {
    updatePrefs({ onboarded: true, travelType: 'agency', departureDate: '2027-02-02', party: 'couple' })
    await initData()
    expect(await db.journeys.get(LOCAL_JOURNEY_ID)).toMatchObject({
      travelType: 'agency',
      departureDate: '2027-02-02',
      party: 'couple',
    })
    expect(getPrefs()).toEqual({ version: 1, onboarded: true, fontScale: 1 })
  })

  it('does not overwrite an existing journey', async () => {
    await updateJourney({ departureDate: '2027-05-05' })
    updatePrefs({ departureDate: '2027-02-02' })
    await initData()
    expect((await db.journeys.get(LOCAL_JOURNEY_ID))?.departureDate).toBe('2027-05-05')
  })
})
