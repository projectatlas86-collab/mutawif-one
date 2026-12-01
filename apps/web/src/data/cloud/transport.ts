import type { SupabaseClient } from '@supabase/supabase-js'
import { db, LOCAL_JOURNEY_ID, type RecordMeta } from '../db'
import type { PushResult, SyncTransport } from '../sync'

export const SHARED_TABLES = ['flights', 'hotels', 'itinerary', 'checklist', 'places'] as const
export const PERSONAL_TABLES = ['contacts'] as const
const META = ['id', 'version', 'syncStatus', 'serverVersion', 'deleted', 'journeyId', 'updatedAt'] as const

/** The part of a local record that is stored in the cloud (no local bookkeeping fields). */
export function toCloudData(r: RecordMeta): Record<string, unknown> {
  const out: Record<string, unknown> = { ...r }
  for (const k of META) delete out[k]
  return out
}

type Row = { id: string; data: Record<string, unknown>; version: number; deleted: boolean; updated_at: string; table_name: string }

const PULL_KEY = 'mutawif.lastPull'

/**
 * Sends local changes to Supabase and brings down family changes.
 * Every write states the server version it was based on; the database refuses stale writes,
 * so nothing is ever silently overwritten (Master Instruction 8.6).
 */
export class SupabaseTransport implements SyncTransport {
  private sb: SupabaseClient
  private journeyId: string
  private onRemoved?: () => void
  constructor(sb: SupabaseClient, journeyId: string, onRemoved?: () => void) {
    this.sb = sb
    this.journeyId = journeyId
    this.onRemoved = onRemoved
  }

  async push(table: string, record: RecordMeta): Promise<PushResult> {
    const base = record.serverVersion ?? 0
    if (table === 'journeys') return this.pushJourney(record)
    const personal = (PERSONAL_TABLES as readonly string[]).includes(table)
    if (!personal && !(SHARED_TABLES as readonly string[]).includes(table)) return { status: 'ok' } // not synced
    const { data, error } = personal
      ? await this.sb.rpc('push_personal_record', {
          p_table: table,
          p_id: record.id,
          p_data: toCloudData(record),
          p_deleted: record.deleted,
          p_base_version: base,
        })
      : await this.sb.rpc('push_record', {
          p_table: table,
          p_id: record.id,
          p_journey: this.journeyId,
          p_data: toCloudData(record),
          p_deleted: record.deleted,
          p_base_version: base,
        })
    if (error) return { status: 'error', message: error.message }
    const r = data as { status: string; version?: number; server?: Row | null }
    if (r.status === 'ok') return { status: 'ok', serverVersion: r.version }
    return { status: 'conflict', remote: r.server?.data ?? null, serverVersion: r.server?.version ?? 0 }
  }

  private async pushJourney(record: RecordMeta): Promise<PushResult> {
    const base = record.serverVersion ?? 1
    const { data, error } = await this.sb
      .from('journeys')
      .update({ data: toCloudData(record) })
      .eq('id', this.journeyId)
      .eq('version', base)
      .select('version')
    if (error) return { status: 'error', message: error.message }
    if (data && data.length) return { status: 'ok', serverVersion: (data[0] as { version: number }).version }
    const cur = await this.sb.from('journeys').select('data, version').eq('id', this.journeyId).maybeSingle()
    if (cur.error) return { status: 'error', message: cur.error.message }
    return { status: 'conflict', remote: cur.data?.data ?? null, serverVersion: cur.data?.version ?? 0 }
  }

  /** Download changes made by family members since the last pull. */
  async pull(): Promise<void> {
    const since = localStorage.getItem(PULL_KEY) ?? '1970-01-01T00:00:00Z'
    const startedAt = new Date().toISOString()

    const j = await this.sb.from('journeys').select('data, version').eq('id', this.journeyId).maybeSingle()
    if (j.error) throw j.error
    if (!j.data) {
      // The journey is no longer visible: this account was removed from it (or it was deleted).
      this.onRemoved?.()
      return
    }
    if (j.data) await applyRemote('journeys', LOCAL_JOURNEY_ID, j.data.data as Record<string, unknown>, j.data.version, false)

    const shared = await this.sb
      .from('journey_records')
      .select('id, table_name, data, version, deleted, updated_at')
      .eq('journey_id', this.journeyId)
      .gt('updated_at', since)
    if (shared.error) throw shared.error
    for (const r of (shared.data ?? []) as Row[]) await applyRemote(r.table_name, r.id, r.data, r.version, r.deleted)

    const personal = await this.sb.from('personal_records').select('id, table_name, data, version, deleted, updated_at').gt('updated_at', since)
    if (personal.error) throw personal.error
    for (const r of (personal.data ?? []) as Row[]) await applyRemote(r.table_name, r.id, r.data, r.version, r.deleted)

    localStorage.setItem(PULL_KEY, startedAt)
  }
}

/**
 * Applies one record from the cloud to this phone:
 * - not here yet, or no local edits pending → take the cloud copy;
 * - local edits pending on an older version → keep the local copy and record a conflict for the user.
 */
export async function applyRemote(table: string, id: string, data: Record<string, unknown>, serverVersion: number, deleted: boolean) {
  const t = db.table(table)
  await db.transaction('rw', t, db.outbox, db.conflicts, async () => {
    const local = (await t.get(id)) as RecordMeta | undefined
    if (local && (local.serverVersion ?? 0) >= serverVersion) return // already have it
    const pending = local && local.syncStatus !== 'synced' && (await db.outbox.where('recordId').equals(id).count()) > 0
    if (local && pending) {
      await db.conflicts.where('[table+recordId]').equals([table, id]).delete()
      await db.conflicts.add({ table, recordId: id, local: { ...local }, server: data, serverVersion, detectedAt: new Date().toISOString() })
      await db.outbox.where('recordId').equals(id).delete() // stop pushing until the user decides
      await t.update(id, { syncStatus: 'failed' })
      return
    }
    const extra = table === 'journeys' || (PERSONAL_TABLES as readonly string[]).includes(table) ? {} : { journeyId: LOCAL_JOURNEY_ID }
    await t.put({
      ...data,
      ...extra,
      id,
      deleted,
      serverVersion,
      version: (local?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      syncStatus: 'synced',
    })
  })
}

export function resetPullMarker() {
  localStorage.removeItem(PULL_KEY)
}
