import { afterEach, describe, expect, it, vi } from 'vitest'
import { db, LOCAL_JOURNEY_ID, type Flight } from './db'
import { saveRecord } from './repository'
import { getConflicts, runSync, setSyncTransport, type PushResult } from './sync'

const addFlight = (flightNo: string) =>
  saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo })

afterEach(() => setSyncTransport(null))

describe('sync queue', () => {
  it('does nothing without an account (no transport) and keeps changes queued', async () => {
    await addFlight('MH1')
    expect(await runSync()).toMatchObject({ skipped: 'no-transport' })
    expect(await db.outbox.count()).toBe(1)
  })

  it('does not try while offline', async () => {
    await addFlight('MH1')
    setSyncTransport({ push: vi.fn() })
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(await runSync()).toMatchObject({ skipped: 'offline' })
    spy.mockRestore()
  })

  it('pushes the latest version once per record and marks it synced', async () => {
    const f = await addFlight('MH1')
    await saveRecord<Flight>('flights', { ...f, flightNo: 'MH2' })
    const push = vi.fn(async (_table: string, _record: unknown): Promise<PushResult> => ({ status: 'ok' }))
    setSyncTransport({ push })
    expect(await runSync()).toMatchObject({ pushed: 1, failed: 0 })
    expect(push).toHaveBeenCalledTimes(1)
    expect(push.mock.calls[0][1]).toMatchObject({ flightNo: 'MH2', version: 2 })
    expect((await db.flights.get(f.id))?.syncStatus).toBe('synced')
    expect(await db.outbox.count()).toBe(0)
  })

  it('a failed push keeps the data and the queue, marks Failed, and retries later', async () => {
    const f = await addFlight('MH1')
    setSyncTransport({ push: async () => ({ status: 'error', message: 'network' }) })
    expect(await runSync()).toMatchObject({ failed: 1 })
    expect(await db.flights.get(f.id)).toMatchObject({ flightNo: 'MH1', syncStatus: 'failed' })
    expect((await db.outbox.toArray())[0]).toMatchObject({ attempts: 1, lastError: 'network' }) // the server's message is kept so the user can see it

    setSyncTransport({ push: async () => ({ status: 'ok' }) })
    expect(await runSync()).toMatchObject({ pushed: 1 })
    expect((await db.flights.get(f.id))?.syncStatus).toBe('synced')
  })

  it('a thrown network error is handled like a failure (no crash, no data loss)', async () => {
    const f = await addFlight('MH1')
    setSyncTransport({ push: async () => { throw new Error('offline') } })
    expect(await runSync()).toMatchObject({ failed: 1 })
    expect(await db.flights.get(f.id)).toMatchObject({ flightNo: 'MH1' })
  })

  it('a conflict is recorded and nothing is overwritten', async () => {
    const f = await addFlight('MH1')
    setSyncTransport({ push: async () => ({ status: 'conflict', remote: { flightNo: 'SV100' } }) })
    expect(await runSync()).toMatchObject({ conflicts: 1 })
    expect((await db.flights.get(f.id))?.flightNo).toBe('MH1')
    expect(getConflicts().at(-1)).toMatchObject({ table: 'flights', recordId: f.id, remote: { flightNo: 'SV100' } })
  })

  it('an edit made while sending stays pending for the next run', async () => {
    const f = await addFlight('MH1')
    setSyncTransport({
      push: async () => {
        await saveRecord<Flight>('flights', { ...f, flightNo: 'MH9' }) // user edits mid-sync
        return { status: 'ok' }
      },
    })
    await runSync()
    expect(await db.flights.get(f.id)).toMatchObject({ flightNo: 'MH9', syncStatus: 'pending' })
    expect(await db.outbox.count()).toBe(1)
  })
})
