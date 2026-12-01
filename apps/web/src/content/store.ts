import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import { BUNDLED_PACK } from './bundled'
import type { ContentPack } from './types'
import { validatePack } from './validate'

/**
 * Picks the content to show: the newest *valid* pack among the bundled one and any installed update.
 * A broken or older stored pack is ignored, so users always keep working content.
 */
export async function getActivePack(): Promise<ContentPack> {
  try {
    const stored = await db.contentPacks.get(BUNDLED_PACK.packId)
    if (stored && validatePack(stored.data).length === 0) {
      const pack = stored.data as ContentPack
      if (pack.version > BUNDLED_PACK.version) return pack
    }
  } catch {
    // Storage unavailable: fall back to bundled content.
  }
  return BUNDLED_PACK
}

export type InstallResult = { ok: true; version: number } | { ok: false; reason: 'invalid' | 'not-newer' | 'storage'; errors?: string[] }

/**
 * Installs a downloaded content update (Master Instruction 12.4): validate first, then replace in one
 * transaction. If anything fails, the previous content stays exactly as it was.
 */
export async function installPackUpdate(candidate: unknown): Promise<InstallResult> {
  const errors = validatePack(candidate)
  if (errors.length) return { ok: false, reason: 'invalid', errors }
  const pack = candidate as ContentPack
  const current = await getActivePack()
  if (pack.version <= current.version) return { ok: false, reason: 'not-newer' }
  try {
    await db.contentPacks.put({ packId: pack.packId, version: pack.version, installedAt: new Date().toISOString(), data: pack })
    return { ok: true, version: pack.version }
  } catch {
    return { ok: false, reason: 'storage' }
  }
}

export function useContentPack(): ContentPack {
  return useLiveQuery(getActivePack, [], BUNDLED_PACK)
}
