import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { SupabaseClient } from '@supabase/supabase-js'
import '../../i18n'
import App from '../../app/App'
import { db, LOCAL_JOURNEY_ID, type Flight } from '../db'
import { applyCarriedTicks, ensureLocalJourney, saveRecord } from '../repository'
import { runSync, setSyncTransport } from '../sync'
import { SupabaseTransport, applyRemote, toCloudData } from './transport'
import { acceptTheirs, keepMine } from './conflicts'
import { joinFamily, linkAccount } from './link'
import { setSupabaseForTests } from './client'
import { CloudProvider } from './CloudProvider'
import { getPrefs, resetPrefsCache, updatePrefs } from '../../shared/storage/prefs'
import { invitationStatus } from './family'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => Promise.resolve() }),
}))

type RpcHandler = (name: string, args: Record<string, unknown>) => { data?: unknown; error?: { message: string } | null }

/** Minimal stand-in for the Supabase client: records calls, answers from handlers. */
function fakeSupabase(rpc: RpcHandler, tables: Record<string, unknown[]> = {}) {
  const calls: { name: string; args: Record<string, unknown> }[] = []
  const builder = (table: string) => {
    const result = { data: tables[table] ?? [], error: null as null | { message: string } }
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'gt', 'order', 'limit', 'in', 'update', 'delete', 'upsert', 'insert']) b[m] = () => b
    b.maybeSingle = () => Promise.resolve({ data: (result.data as unknown[])[0] ?? null, error: null })
    b.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok)
    return b
  }
  const sb = {
    calls,
    rpc: (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args })
      const r = rpc(name, args)
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null })
    },
    from: builder,
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      getUser: () => Promise.resolve({ data: { user: { user_metadata: { display_name: 'Ujian' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: () => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials', code: 'invalid_credentials' } }),
    },
  }
  return sb as unknown as SupabaseClient & { calls: typeof calls }
}

const JID = '11111111-1111-4111-8111-111111111111'
const UID = '22222222-2222-4222-8222-222222222222'

beforeEach(() => {
  localStorage.clear()
  resetPrefsCache()
})
afterEach(() => {
  setSyncTransport(null)
  setSupabaseForTests(undefined)
})

const addFlight = (no: string) => saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo: no })

describe('cloud transport', () => {
  it('sends only the travel data (no phone bookkeeping) and stores the server version', async () => {
    const f = await addFlight('MH150')
    const sb = fakeSupabase(() => ({ data: { status: 'ok', version: 1 } }))
    setSyncTransport(new SupabaseTransport(sb, JID))
    expect(await runSync()).toMatchObject({ pushed: 1 })
    const call = sb.calls.find((c) => c.name === 'push_record')!
    expect(call.args).toMatchObject({ p_table: 'flights', p_id: f.id, p_journey: JID, p_base_version: 0, p_deleted: false })
    expect(call.args.p_data).toEqual({ direction: 'outbound', flightNo: 'MH150' })
    expect(await db.flights.get(f.id)).toMatchObject({ serverVersion: 1, syncStatus: 'synced' })
  })

  it('emergency contacts go to the private table', async () => {
    await saveRecord('contacts', { name: 'Ibu', phone: '0123456789', confirmed: true } as never)
    const sb = fakeSupabase(() => ({ data: { status: 'ok', version: 1 } }))
    setSyncTransport(new SupabaseTransport(sb, JID))
    await runSync()
    expect(sb.calls.map((c) => c.name)).toContain('push_personal_record')
    expect(sb.calls.map((c) => c.name)).not.toContain('push_record')
  })

  it('a conflict keeps the phone copy, stops retrying and asks the user', async () => {
    const f = await addFlight('MH150')
    const sb = fakeSupabase(() => ({ data: { status: 'conflict', server: { data: { flightNo: 'SV100' }, version: 3 } } }))
    setSyncTransport(new SupabaseTransport(sb, JID))
    expect(await runSync()).toMatchObject({ conflicts: 1 })
    expect(await db.flights.get(f.id)).toMatchObject({ flightNo: 'MH150', syncStatus: 'failed' })
    expect(await db.outbox.count()).toBe(0)
    const c = (await db.conflicts.toArray())[0]
    expect(c).toMatchObject({ table: 'flights', recordId: f.id, serverVersion: 3, server: { flightNo: 'SV100' } })
  })

  it('"use family version" replaces the phone copy; "keep mine" re-sends based on the new version', async () => {
    const f = await addFlight('MH150')
    await db.conflicts.add({ table: 'flights', recordId: f.id, local: { ...f }, server: { direction: 'outbound', flightNo: 'SV100' }, serverVersion: 3, detectedAt: 'x' })
    await acceptTheirs((await db.conflicts.toArray())[0])
    expect(await db.flights.get(f.id)).toMatchObject({ flightNo: 'SV100', serverVersion: 3, syncStatus: 'synced' })
    expect(await db.conflicts.count()).toBe(0)

    await db.conflicts.add({ table: 'flights', recordId: f.id, local: { ...f }, server: { flightNo: 'XX1' }, serverVersion: 4, detectedAt: 'x' })
    await keepMine((await db.conflicts.toArray())[0])
    expect(await db.flights.get(f.id)).toMatchObject({ serverVersion: 4, syncStatus: 'pending' })
    expect(await db.outbox.where('recordId').equals(f.id).count()).toBe(1)
  })

  it('family changes arrive; a record I am still editing becomes a conflict instead of being overwritten', async () => {
    const id = crypto.randomUUID()
    await applyRemote('flights', id, { direction: 'return', flightNo: 'MH151' }, 1, false)
    expect(await db.flights.get(id)).toMatchObject({ flightNo: 'MH151', journeyId: LOCAL_JOURNEY_ID, syncStatus: 'synced' })

    const mine = await addFlight('MH150') // pending local edit
    await applyRemote('flights', mine.id, { direction: 'outbound', flightNo: 'SV9' }, 2, false)
    expect((await db.flights.get(mine.id))?.flightNo).toBe('MH150')
    expect(await db.conflicts.count()).toBe(1)
  })

  it('toCloudData drops bookkeeping fields', () => {
    expect(
      toCloudData({ id: 'a', version: 2, syncStatus: 'pending', serverVersion: 1, deleted: false, updatedAt: 'x', journeyId: 'local', name: 'Hotel' } as never),
    ).toEqual({ name: 'Hotel' })
  })
})

describe('linking an account (guest data kept)', () => {
  it('first sign-in creates the cloud journey from the phone and uploads everything', async () => {
    await ensureLocalJourney()
    const sb = fakeSupabase((name) => (name === 'create_journey' ? { data: JID } : { data: { status: 'ok', version: 1 } }))
    expect(await linkAccount(sb, UID)).toBe('linked')
    expect(getPrefs()).toMatchObject({ cloudUserId: UID, cloudJourneyId: JID })
    expect(sb.calls[0].name).toBe('create_journey')
    expect((await db.journeys.get(LOCAL_JOURNEY_ID))?.serverVersion).toBe(1)
    await vi.waitFor(async () => expect(sb.calls.filter((c) => c.name === 'push_record').length).toBe(27)) // checklist
  })

  it('does not mix data when a different account signs in on this phone', async () => {
    updatePrefs({ cloudUserId: UID, cloudJourneyId: JID })
    const sb = fakeSupabase(() => ({}))
    expect(await linkAccount(sb, '33333333-3333-4333-8333-333333333333')).toBe('other-account')
    expect(sb.calls).toHaveLength(0)
  })
})

describe('joining a family journey', () => {
  it('explains a used or expired invitation', async () => {
    const used = fakeSupabase(() => ({ error: { message: 'invitation already used' } }))
    expect(await joinFamily(used, UID, 'tok')).toEqual({ ok: false, code: 'used' })
    const expired = fakeSupabase(() => ({ error: { message: 'invitation expired' } }))
    expect(await joinFamily(expired, UID, 'tok')).toEqual({ ok: false, code: 'expired' })
  })

  it('on success, links to the family journey; own built-in list is hidden and its ticks carried to the family list', async () => {
    await ensureLocalJourney()
    const first = (await db.checklist.toArray())[0]
    await saveRecord('checklist', { ...first, done: true } as never)
    await addFlight('MH150')
    const sb = fakeSupabase((name) => (name === 'accept_invitation' ? { data: JID } : { data: { status: 'ok', version: 1 } }))
    expect(await joinFamily(sb, UID, 'tok')).toEqual({ ok: true })
    expect(getPrefs().cloudJourneyId).toBe(JID)
    expect((await db.checklist.toArray()).filter((c) => !c.deleted)).toHaveLength(0) // no duplicates
    // the family's list arrives from the cloud: the item this phone had ticked gets ticked there
    await db.checklist.put({ ...first, id: 'family-item', done: false, deleted: false, version: 1, serverVersion: 1, syncStatus: 'synced' })
    await applyCarriedTicks()
    expect((await db.checklist.get('family-item'))?.done).toBe(true)
  })
})

describe('invitation status', () => {
  it('labels invitations correctly', () => {
    const base = { id: 'i', expiresAt: new Date(Date.now() + 3600e3).toISOString() }
    expect(invitationStatus(base)).toBe('active')
    expect(invitationStatus({ ...base, usedAt: 'x' })).toBe('used')
    expect(invitationStatus({ ...base, revokedAt: 'x' })).toBe('revoked')
    expect(invitationStatus({ ...base, expiresAt: '2000-01-01T00:00:00Z' })).toBe('expired')
  })
})

describe('account screen', () => {
  const renderAt = (p: string) =>
    render(
      <MemoryRouter initialEntries={[p]}>
        <CloudProvider>
          <App />
        </CloudProvider>
      </MemoryRouter>,
    )

  it('without Supabase settings, explains accounts are not switched on', () => {
    updatePrefs({ onboarded: true })
    setSupabaseForTests(null)
    renderAt('/account')
    expect(screen.getByText(/Akaun belum diaktifkan/)).toBeInTheDocument()
  })

  it('wrong password shows a clear message', async () => {
    updatePrefs({ onboarded: true })
    setSupabaseForTests(fakeSupabase(() => ({})))
    renderAt('/account')
    fireEvent.change(await screen.findByLabelText('E-mel'), { target: { value: 'a@b.test' } })
    fireEvent.change(screen.getByLabelText('Kata laluan'), { target: { value: 'salah12345' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Log masuk' }).at(-1)!)
    expect(await screen.findByText('E-mel atau kata laluan salah.')).toBeInTheDocument()
  })

  it('family screen asks to sign in first', async () => {
    updatePrefs({ onboarded: true })
    setSupabaseForTests(fakeSupabase(() => ({})))
    renderAt('/journey/family')
    expect(await screen.findByText(/Log masuk dahulu/)).toBeInTheDocument()
  })
})

describe('family live features', () => {
  it('minutesAgo rounds to whole minutes and never goes negative', async () => {
    const { minutesAgo } = await import('./live')
    const now = Date.parse('2026-12-01T10:00:00Z')
    expect(minutesAgo('2026-12-01T09:55:10Z', now)).toBe(5)
    expect(minutesAgo('2026-12-01T10:01:00Z', now)).toBe(0)
  })

  it('SOS screen explains that in-app family alerts need an account and a family journey', async () => {
    updatePrefs({ onboarded: true })
    setSupabaseForTests(null)
    render(
      <MemoryRouter initialEntries={['/emergency']}>
        <CloudProvider>
          <App />
        </CloudProvider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Tidak boleh tahan? Tekan di sini' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ya, mulakan' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sediakan mesej SOS' }))
    expect(await screen.findByText(/log masuk dan sertai perjalanan keluarga/)).toBeInTheDocument()
  })
})
