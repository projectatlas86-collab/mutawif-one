import { useLiveQuery } from 'dexie-react-hooks'
import { getSupabase } from '../data/cloud/client'
import { db } from '../data/db'
import { BUNDLED_PACK } from './bundled'
import { validatePack } from './validate'
import type { ContentPack } from './types'

/**
 * Keeps on-phone content in line with what the Owner PUBLISHED in the admin dashboard
 * (Master Instruction 12.4). The newest published version is downloaded and checked first; the old
 * content stays in use if anything fails. If the Owner retracts a version, phones go back to the
 * previous published one (or the built-in content).
 */
export async function syncPublishedContent(): Promise<'updated' | 'unchanged' | 'rolled-back' | 'failed' | 'offline'> {
  const sb = getSupabase()
  if (!sb) return 'unchanged'
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  try {
    const r = await sb.from('content_versions').select('version, data').order('version', { ascending: false }).limit(1)
    if (r.error) return 'failed'
    const stored = await db.contentPacks.get(BUNDLED_PACK.packId)
    const latest = r.data?.[0] as { version: number; data: unknown } | undefined
    if (!latest) {
      if (stored) {
        await db.contentPacks.delete(BUNDLED_PACK.packId) // everything was retracted: back to built-in content
        return 'rolled-back'
      }
      return 'unchanged'
    }
    if (stored?.version === latest.version) return 'unchanged'
    if (validatePack(latest.data).length) return 'failed' // keep current content
    const rolledBack = stored !== undefined && latest.version < stored.version
    await db.contentPacks.put({ packId: BUNDLED_PACK.packId, version: latest.version, installedAt: new Date().toISOString(), data: latest.data as ContentPack })
    return rolledBack ? 'rolled-back' : 'updated'
  } catch {
    return 'failed'
  }
}

export type EmergencyEntry = {
  id: string
  category: 'emergency' | 'hospital' | 'clinic' | 'embassy' | 'police' | 'other'
  city: 'makkah' | 'madinah' | 'jeddah' | 'saudi' | 'malaysia' | 'other'
  name_ms: string
  name_en: string
  phone?: string | null
  address?: string | null
  note_ms?: string | null
  note_en?: string | null
  lat?: number | null
  lng?: number | null
  source: string
  verified_on: string
  sort_order: number
}

const EMERGENCY_KEY = 'emergency-directory'
const CONFIG_KEY = 'app-config'

/** Downloads Owner-approved emergency entries and settings and keeps them for offline use. */
export async function syncDirectoryAndConfig(): Promise<void> {
  const sb = getSupabase()
  if (!sb || (typeof navigator !== 'undefined' && navigator.onLine === false)) return
  try {
    const e = await sb
      .from('emergency_entries')
      .select('id, category, city, name_ms, name_en, phone, address, note_ms, note_en, lat, lng, source, verified_on, sort_order')
      .eq('status', 'approved')
      .order('sort_order')
    if (!e.error) await db.contentPacks.put({ packId: EMERGENCY_KEY, version: 1, installedAt: new Date().toISOString(), data: e.data })
    const c = await sb.from('app_config').select('key, value')
    if (!c.error)
      await db.contentPacks.put({
        packId: CONFIG_KEY,
        version: 1,
        installedAt: new Date().toISOString(),
        data: Object.fromEntries((c.data ?? []).map((r) => [r.key, r.value])),
      })
  } catch {
    // offline or server problem: keep the saved copy
  }
}

export function useEmergencyDirectory(): { entries: EmergencyEntry[]; savedAt?: string } | undefined {
  return useLiveQuery(async () => {
    const r = await db.contentPacks.get(EMERGENCY_KEY)
    return { entries: (r?.data as EmergencyEntry[] | undefined) ?? [], savedAt: r?.installedAt }
  }, [])
}

export function useAppConfig(): Record<string, string | null> {
  return useLiveQuery(async () => ((await db.contentPacks.get(CONFIG_KEY))?.data as Record<string, string | null>) ?? {}, [], {})
}

/** Run at start-up and whenever the internet comes back. */
export function startContentSync() {
  const run = () => {
    void syncPublishedContent()
    void syncDirectoryAndConfig()
  }
  window.addEventListener('online', run)
  run()
}
