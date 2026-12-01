import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchLocations, minutesAgo, type FamilyLocation } from '../../data/cloud/live'
import { beginSharing, endSharing, useLocationSharing } from '../../data/cloud/locationSharing'
import type { Member } from '../../data/cloud/family'
import { getLocationOnce } from '../emergency/sosMessage'
import { mapsPointLink } from '../explore/maps'

const QUICK = [30, 120, 360] as const

/** Opt-in temporary location sharing with family (Master Instruction 10.1–10.3). */
export function FamilyLocations({ sb, journeyId, myId, members }: { sb: SupabaseClient; journeyId: string; myId: string; members: Member[] }) {
  const { t, i18n } = useTranslation()
  const sharing = useLocationSharing()
  const [minutes, setMinutes] = useState<number>(120)
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [locations, setLocations] = useState<FamilyLocation[]>([])

  const load = useCallback(async () => {
    try {
      setLocations(await fetchLocations(sb, journeyId))
    } catch {
      // keep the last list; the screen shows times so stale data is visible
    }
  }, [sb, journeyId])

  useEffect(() => {
    queueMicrotask(() => void load())
    const id = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
    return () => clearInterval(id)
  }, [load])

  const start = async () => {
    const mins = custom ? Number(custom) : minutes
    if (!Number.isInteger(mins) || mins < 1 || mins > 1440) return setError(t('share.badDuration'))
    setBusy(true)
    setError(undefined)
    let first: { lat: number; lng: number; accuracy?: number } | undefined
    try {
      first = await getLocationOnce()
    } catch {
      setBusy(false)
      return setError(t('share.locationDenied'))
    }
    try {
      await beginSharing(mins, first)
      void load()
    } catch {
      setError(t('share.failed'))
    }
    setBusy(false)
  }

  const stop = async () => {
    setBusy(true)
    try {
      await endSharing()
      void load()
    } catch {
      setError(t('share.stopFailed'))
    }
    setBusy(false)
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString(i18n.language === 'en' ? 'en-MY' : 'ms-MY', { hour: 'numeric', minute: '2-digit' })
  const others = locations.filter((l) => l.userId !== myId)
  const nameOf = (id: string) => members.find((m) => m.userId === id)?.name || t('family.unnamed')

  return (
    <section className="rounded-card border border-line bg-soft-white p-5">
      <h2 className="text-lg font-semibold">{t('share.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('share.limits')}</p>

      {sharing.active ? (
        <div role="status" className="mt-4 rounded-card border-2 border-emerald p-4">
          <p className="font-semibold text-emerald">📍 {t('share.activeUntil', { time: time(sharing.until!) })}</p>
          <p className="mt-1 text-sm">
            {sharing.lastSent ? t('share.lastSent', { count: minutesAgo(sharing.lastSent) }) : t('share.waiting')}
          </p>
          {sharing.error && <p className="mt-1 text-sm font-semibold text-danger">{t(`share.err.${sharing.error}`)}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={() => void stop()}
            className="mt-3 min-h-12 w-full rounded-button bg-danger px-4 font-semibold text-soft-white disabled:opacity-60"
          >
            {t('share.stop')}
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <p className="font-semibold">{t('share.howLong')}</p>
          <div className="grid grid-cols-3 gap-2">
            {QUICK.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={!custom && minutes === m}
                onClick={() => {
                  setMinutes(m)
                  setCustom('')
                }}
                className={`min-h-12 rounded-button border-2 font-semibold ${!custom && minutes === m ? 'border-emerald bg-emerald text-soft-white' : 'border-emerald text-emerald'}`}
              >
                {t(`share.quick.${m}`)}
              </button>
            ))}
          </div>
          <label htmlFor="share-custom" className="text-sm font-semibold">
            {t('share.custom')}
          </label>
          <input
            id="share-custom"
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            className="min-h-12 rounded-card border-2 border-line px-4"
          />
          <p className="text-sm">{t('share.consent')}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void start()}
            className="min-h-14 rounded-button bg-emerald px-6 font-semibold text-soft-white disabled:opacity-60"
          >
            {busy ? t('account.working') : t('share.start')}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-card border-2 border-danger p-3 font-semibold text-danger">
          {error}
        </p>
      )}

      <h3 className="mt-5 font-semibold">{t('share.familyNow')}</h3>
      {others.length ? (
        <ul className="mt-2 flex flex-col gap-2">
          {others.map((l) => (
            <li key={l.userId} className="rounded-card border border-line p-3">
              <p className="font-semibold">{nameOf(l.userId)}</p>
              <p className="text-sm text-muted">
                {l.updatedAt ? t('share.updated', { count: minutesAgo(l.updatedAt) }) : t('share.noPointYet')}
                {l.accuracy !== undefined && ` · ±${Math.round(l.accuracy)} m`} · {t('share.until', { time: time(l.expiresAt) })}
              </p>
              {l.lat !== undefined && l.lng !== undefined && (
                <a
                  href={mapsPointLink(l.lat, l.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
                >
                  {t('explore.openMap')}
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">{t('share.nobody')}</p>
      )}
    </section>
  )
}
