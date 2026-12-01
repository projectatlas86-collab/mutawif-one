import { getPrefs, updatePrefs } from '../shared/storage/prefs'
import { db, LOCAL_JOURNEY_ID } from './db'
import { ensureLocalJourney, updateJourney } from './repository'
import { reportStorageError } from './storageStatus'

/**
 * Runs at start-up. Creates the local journey if needed and moves Sprint 2 setup answers
 * (stored in simple device storage) into the database. Old values are cleared only after
 * the database write succeeded, so nothing is lost if storage fails.
 */
export async function initData(): Promise<void> {
  try {
    const p = getPrefs()
    const legacy = { travelType: p.travelType, departureDate: p.departureDate, party: p.party }
    const hasLegacy = Object.values(legacy).some(Boolean)
    const existed = Boolean(await db.journeys.get(LOCAL_JOURNEY_ID))
    await ensureLocalJourney()
    if (hasLegacy) {
      if (!existed) await updateJourney(legacy)
      updatePrefs({ travelType: undefined, departureDate: undefined, party: undefined })
    }
  } catch (e) {
    reportStorageError(e)
  }
}
