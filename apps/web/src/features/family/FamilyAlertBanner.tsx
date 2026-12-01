import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getSupabase } from '../../data/cloud/client'
import { useCloud } from '../../data/cloud/cloudContext'
import { fetchAlerts, minutesAgo, resolveFamilySos, type FamilyAlert } from '../../data/cloud/live'
import { listMembers } from '../../data/cloud/family'
import { usePrefs } from '../../shared/storage/prefs'
import { mapsPointLink } from '../explore/maps'

const SEEN = 'mutawif.seenAlerts'

function seen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '[]')
  } catch {
    return []
  }
}

/**
 * Shows family SOS alerts at the top of every screen while the app is open (checks every 20 seconds).
 * It does not wake a closed phone; push notifications come later.
 */
export function FamilyAlertBanner() {
  const { t } = useTranslation()
  const { session, link } = useCloud()
  const { cloudJourneyId } = usePrefs()
  const sb = getSupabase()
  const [alerts, setAlerts] = useState<FamilyAlert[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [dismissed, setDismissed] = useState<string[]>(seen)
  const myId = session?.user.id
  const ready = Boolean(sb && myId && link === 'linked' && cloudJourneyId)

  const load = useCallback(async () => {
    if (!sb || !cloudJourneyId) return
    try {
      const a = await fetchAlerts(sb, cloudJourneyId)
      setAlerts(a.filter((x) => !x.resolvedAt))
      if (a.some((x) => x.userId !== myId)) {
        const m = await listMembers(sb, cloudJourneyId)
        setNames(Object.fromEntries(m.map((x) => [x.userId, x.name ?? ''])))
      }
    } catch {
      // offline: keep showing what we had
    }
  }, [sb, cloudJourneyId, myId])

  useEffect(() => {
    if (!ready) return
    queueMicrotask(() => void load())
    const id = setInterval(() => document.visibilityState === 'visible' && void load(), 20_000)
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ready, load])

  if (!ready) return null
  const fromOthers = alerts.filter((a) => a.userId !== myId && !dismissed.includes(a.id))
  const mine = alerts.filter((a) => a.userId === myId)
  if (!fromOthers.length && !mine.length) return null

  const dismiss = (id: string) => {
    const next = [...dismissed, id].slice(-50)
    setDismissed(next)
    localStorage.setItem(SEEN, JSON.stringify(next))
  }

  return (
    <div className="flex flex-col gap-2 px-4 pt-3 print:hidden">
      {fromOthers.map((a) => (
        <div key={a.id} role="alert" className="rounded-card bg-danger p-4 text-soft-white">
          <p className="text-lg font-bold">
            🆘 {t('alert.from', { name: names[a.userId] || t('family.unnamed') })}: {t(`sos.cat.${a.category}`)}
          </p>
          <p className="text-sm">{t('alert.ago', { count: minutesAgo(a.createdAt) })}</p>
          {a.message && <p className="mt-1">“{a.message}”</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {a.lat !== undefined && a.lng !== undefined && (
              <a
                href={mapsPointLink(a.lat, a.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center rounded-button bg-soft-white px-4 font-semibold text-danger"
              >
                {t('alert.openLocation')}
              </a>
            )}
            <button type="button" onClick={() => dismiss(a.id)} className="min-h-12 px-3 font-semibold underline">
              {t('alert.seen')}
            </button>
          </div>
        </div>
      ))}
      {mine.map((a) => (
        <div key={a.id} role="status" className="rounded-card border-2 border-danger bg-soft-white p-4">
          <p className="font-semibold text-danger">{t('alert.mine', { count: minutesAgo(a.createdAt) })}</p>
          <button
            type="button"
            onClick={() => sb && void resolveFamilySos(sb, a.id).then(load)}
            className="mt-2 min-h-12 rounded-button bg-emerald px-4 font-semibold text-soft-white"
          >
            {t('alert.safe')}
          </button>
        </div>
      ))}
    </div>
  )
}
