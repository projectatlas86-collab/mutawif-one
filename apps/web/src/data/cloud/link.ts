import type { SupabaseClient } from '@supabase/supabase-js'
import { db, LOCAL_JOURNEY_ID, newId, type RecordMeta } from '../db'
import { ensureLocalJourney } from '../repository'
import { getPrefs, updatePrefs } from '../../shared/storage/prefs'
import { runSync, setSyncTransport } from '../sync'
import { PERSONAL_TABLES, SHARED_TABLES, SupabaseTransport, resetPullMarker, toCloudData } from './transport'

export type LinkState = 'linked' | 'other-account' | 'error'

/** Queues every record that was never sent, so a guest's data is uploaded after signing up. */
async function queueUnsynced() {
  const now = new Date().toISOString()
  for (const table of [...SHARED_TABLES, ...PERSONAL_TABLES, 'journeys'] as string[]) {
    const rows = (await db.table(table).toArray()) as RecordMeta[]
    for (const r of rows) {
      if (r.serverVersion === undefined) {
        const queued = await db.outbox.where('recordId').equals(r.id).count()
        if (!queued) await db.outbox.add({ table, recordId: r.id, createdAt: now, attempts: 0 })
      }
    }
  }
}

/**
 * After sign-in: connect this phone's journey to the account (Master Instruction 9.2: guest data is kept).
 * - First time: creates a cloud journey from the local one and uploads everything.
 * - Phone reinstalled / new phone: reconnects to the journey the account already has.
 * - A different account on the same phone: does not mix data; the user is told.
 */
export async function linkAccount(sb: SupabaseClient, userId: string): Promise<LinkState> {
  const prefs = getPrefs()
  if (prefs.cloudUserId && prefs.cloudUserId !== userId) return 'other-account'
  try {
    const journey = await ensureLocalJourney()
    let journeyId = prefs.cloudJourneyId
    if (!journeyId) {
      const existing = await sb.from('journeys').select('id, version').eq('deleted', false).order('created_at').limit(1)
      if (existing.error) throw existing.error
      if (existing.data?.length) {
        journeyId = existing.data[0].id as string
        resetPullMarker()
      } else {
        const id = newId()
        const created = await sb.rpc('create_journey', { p_id: id, p_title: null, p_data: toCloudData(journey) })
        if (created.error) throw created.error
        journeyId = created.data as string
        await db.journeys.update(LOCAL_JOURNEY_ID, { serverVersion: 1, syncStatus: 'synced' })
        await db.outbox.where('recordId').equals(LOCAL_JOURNEY_ID).delete()
      }
      updatePrefs({ cloudUserId: userId, cloudJourneyId: journeyId })
    }
    await queueUnsynced()
    setSyncTransport(new SupabaseTransport(sb, journeyId))
    void runSync()
    return 'linked'
  } catch {
    return 'error'
  }
}

/** Sign-out keeps all data on the phone; syncing simply stops. */
export function unlinkTransport() {
  setSyncTransport(null)
}

/**
 * Joining a family journey: accept the invitation, then switch this phone to the shared journey.
 * The phone's own records are merged in (nothing is deleted); untouched built-in checklist items are
 * hidden so the family checklist is not duplicated.
 */
export async function joinFamily(sb: SupabaseClient, userId: string, token: string): Promise<{ ok: true } | { ok: false; code: string }> {
  const { data, error } = await sb.rpc('accept_invitation', { p_token: token })
  if (error) {
    const m = error.message.toLowerCase()
    const code = m.includes('expired')
      ? 'expired'
      : m.includes('used')
        ? 'used'
        : m.includes('revoked')
          ? 'revoked'
          : m.includes('another email')
            ? 'wrong-email'
            : m.includes('not found')
              ? 'not-found'
              : 'unknown'
    return { ok: false, code }
  }
  const journeyId = data as string
  // Hide untouched built-in checklist items (the family's list is used instead).
  const defaults = await db.checklist.filter((c) => Boolean(c.textKey) && !c.done && !c.deleted).toArray()
  await db.checklist.bulkPut(defaults.map((c) => ({ ...c, deleted: true })))
  await db.outbox.where('table').equals('checklist').filter((o) => defaults.some((d) => d.id === o.recordId)).delete()
  // Everything else on this phone is new to the family journey.
  for (const table of [...SHARED_TABLES, 'journeys'] as string[]) {
    await db.table(table).toCollection().modify((r: RecordMeta) => {
      if (!(table === 'checklist' && r.deleted)) {
        delete r.serverVersion
        r.syncStatus = 'pending'
      }
    })
  }
  // The family's journey details (dates, agency) are used from now on; the join screen says so.
  await db.journeys.update(LOCAL_JOURNEY_ID, { serverVersion: 0 })
  await db.outbox.where('recordId').equals(LOCAL_JOURNEY_ID).delete()
  updatePrefs({ cloudUserId: userId, cloudJourneyId: journeyId })
  resetPullMarker()
  await queueUnsynced()
  await db.outbox.where('recordId').equals(LOCAL_JOURNEY_ID).delete()
  setSyncTransport(new SupabaseTransport(sb, journeyId))
  void runSync()
  return { ok: true }
}
