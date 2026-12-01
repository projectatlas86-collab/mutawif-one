import type { SupabaseClient } from '@supabase/supabase-js'
import { db, LOCAL_JOURNEY_ID, newId, type RecordMeta } from '../db'
import { carryTicks, ensureLocalJourney } from '../repository'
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

/** Makes sure the account has a profile (the name family members see), from the sign-up name. */
async function ensureProfile(sb: SupabaseClient, userId: string) {
  const existing = await sb.from('profiles').select('id').eq('id', userId).maybeSingle()
  if (existing.error || existing.data) return
  const { data } = await sb.auth.getUser()
  const name = (data.user?.user_metadata?.display_name as string | undefined)?.trim().slice(0, 60) || null
  await sb.from('profiles').insert({ id: userId, display_name: name })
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
    await ensureProfile(sb, userId)
    const journey = await ensureLocalJourney()
    let journeyId = prefs.cloudJourneyId
    if (journeyId) {
      // Joined a family journey somewhere else since this phone was linked? Follow the newest one.
      const latest = await sb
        .from('journey_members')
        .select('journey_id, joined_at')
        .eq('user_id', userId)
        .order('joined_at', { ascending: false })
        .limit(1)
      const newest = latest.data?.[0]?.journey_id as string | undefined
      if (!latest.error && newest && newest !== journeyId) {
        await db.outbox.clear() // unsent changes stay on the phone and are queued again below
        await adoptExistingJourney()
        resetPullMarker()
        journeyId = newest
        updatePrefs({ cloudJourneyId: journeyId })
      }
    }
    if (!journeyId) {
      // Reconnect to the journey this account most recently joined (own or family), if any.
      const existing = await sb
        .from('journey_members')
        .select('journey_id, joined_at')
        .eq('user_id', userId)
        .order('joined_at', { ascending: false })
        .limit(1)
      if (existing.error) throw existing.error
      if (existing.data?.length) {
        journeyId = existing.data[0].journey_id as string
        await adoptExistingJourney()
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
    await repairRefusedChanges(sb, userId, journeyId).catch(() => {})
    setSyncTransport(new SupabaseTransport(sb, journeyId, () => void onRemovedFromJourney(sb, userId)))
    void runSync()
    return 'linked'
  } catch {
    return 'error'
  }
}

/**
 * Switching this phone to a journey that already exists in the cloud (joining a family, or a new phone).
 * Nothing is deleted: untouched built-in checklist items are hidden so the cloud list is not duplicated,
 * and everything else on this phone is marked to be added. The cloud's travel details are used.
 */
async function adoptExistingJourney() {
  const defaults = await db.checklist.filter((c) => Boolean(c.textKey) && !c.deleted).toArray()
  carryTicks(defaults.filter((c) => c.done).map((c) => c.textKey!))
  await db.checklist.bulkPut(defaults.map((c) => ({ ...c, deleted: true })))
  const hidden = new Set(defaults.map((d) => d.id))
  await db.outbox.filter((o) => hidden.has(o.recordId)).delete()
  for (const table of SHARED_TABLES as readonly string[]) {
    const rows = (await db.table(table).toArray()) as RecordMeta[]
    for (const r of rows) {
      if (hidden.has(r.id) || r.deleted) continue
      // Already stored in another cloud journey (e.g. the person's own, before joining): it must be
      // added to this journey as a new item, or the server refuses it ("not allowed").
      if (r.serverVersion !== undefined) await moveToNewId(table, r)
      else await db.table(table).update(r.id, { syncStatus: 'pending' })
    }
  }
  await db.journeys.toCollection().modify((r: RecordMeta) => {
    delete r.serverVersion
    r.syncStatus = 'pending'
  })
  await db.journeys.update(LOCAL_JOURNEY_ID, { serverVersion: 0 })
  await db.outbox.where('recordId').equals(LOCAL_JOURNEY_ID).delete()
}

/**
 * Gives a record a new id so it can be added to the current journey; the old copy is hidden on this
 * phone only (never deleted in the cloud). Built-in checklist items are not copied (the family list
 * already has them); their tick is carried over instead.
 */
async function moveToNewId(table: string, r: RecordMeta) {
  const now = new Date().toISOString()
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    const item = r as RecordMeta & { textKey?: string; done?: boolean }
    if (table === 'checklist' && item.textKey) {
      if (item.done) carryTicks([item.textKey])
    } else {
      const copy: RecordMeta & Record<string, unknown> = { ...r, id: newId(), version: 1, syncStatus: 'pending', updatedAt: now }
      delete copy.serverVersion
      await db.table(table).put(copy)
      await db.outbox.add({ table, recordId: copy.id, createdAt: now, attempts: 0 })
    }
    await db.table(table).put({ ...r, deleted: true })
    await db.outbox.where('recordId').equals(r.id).delete()
  })
}

/**
 * Repair for phones that joined a family before this fix: changes the server refused with "not allowed"
 * (because they belong to the person's earlier journey) are re-added as new items, if the person is
 * really a member of the current journey.
 */
async function repairRefusedChanges(sb: SupabaseClient, userId: string, journeyId: string) {
  const stuck = await db.outbox.filter((o) => o.lastError === 'not allowed' && (SHARED_TABLES as readonly string[]).includes(o.table)).toArray()
  if (!stuck.length) return
  const member = await sb.from('journey_members').select('user_id').eq('journey_id', journeyId).eq('user_id', userId).maybeSingle()
  if (member.error || !member.data) return
  const seen = new Set<string>()
  for (const o of stuck) {
    if (seen.has(o.recordId)) continue
    seen.add(o.recordId)
    const r = (await db.table(o.table).get(o.recordId)) as RecordMeta | undefined
    if (r && !r.deleted) await moveToNewId(o.table, r)
    else await db.outbox.where('recordId').equals(o.recordId).delete()
  }
}

/** Removed from a family journey: stop syncing there, keep the phone's data, go back to an own journey. */
async function onRemovedFromJourney(sb: SupabaseClient, userId: string) {
  setSyncTransport(null)
  updatePrefs({ cloudJourneyId: undefined, removedFromFamily: true })
  await db.outbox.clear()
  await linkAccount(sb, userId)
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
  await adoptExistingJourney()
  updatePrefs({ cloudUserId: userId, cloudJourneyId: journeyId })
  resetPullMarker()
  await queueUnsynced()
  await db.outbox.where('recordId').equals(LOCAL_JOURNEY_ID).delete()
  setSyncTransport(new SupabaseTransport(sb, journeyId, () => void onRemovedFromJourney(sb, userId)))
  void runSync()
  return { ok: true }
}
