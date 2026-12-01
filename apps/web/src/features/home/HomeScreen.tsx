import { Loading } from '../../shared/components/Loading'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { daysUntil, usePrefs } from '../../shared/storage/prefs'
import { useChecklist, useJourney } from '../../data/hooks'
import { formatDate } from '../../shared/format'
import type { Journey } from '../../data/db'
import { InstallHint } from './InstallHint'

/** Home works with no travel details at all; details only add the journey card content. */
export function HomeScreen() {
  const { t, i18n } = useTranslation()
  const journey = useJourney()
  const checklist = useChecklist()
  const { displayName } = usePrefs()
  const prefs: Partial<Journey> = journey ?? {}
  const hasDetails = Boolean(prefs.travelType || prefs.departureDate || prefs.party)
  const days = prefs.departureDate ? daysUntil(prefs.departureDate) : undefined
  const done = checklist?.filter((c) => c.done).length ?? 0
  const total = checklist?.length ?? 0
  const pct = total ? Math.round((done / total) * 100) : 0
  if (journey === undefined) return <Loading />
  const today = todayLabel(i18n.language)

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm text-muted">{today}</p>
        <h1 className="!text-[1.8rem]">
          {t('home.greeting')}
          {displayName && (
            <>
              ,<br />
              {displayName}
            </>
          )}
        </h1>
      </div>
      <section
        aria-labelledby="journey-card"
        className="relative overflow-hidden rounded-[1.6rem] px-5 py-4 text-soft-white"
        style={{ background: 'radial-gradient(120% 120% at 100% 0%, #1b7a5a 0%, #0f5a43 45%, #0b3d2e 100%)' }}
      >
        <svg aria-hidden="true" width="150" height="165" viewBox="0 0 120 132" fill="none" className="absolute -right-5 -bottom-8 opacity-25">
          <path d="M14 128V60a46 46 0 0 1 92 0v68" stroke="#e8d6a8" strokeWidth="3" />
          <path d="M30 128V66a30 30 0 0 1 60 0v62" stroke="#e8d6a8" strokeWidth="2" />
        </svg>
        <h2 id="journey-card" className="relative text-xs font-semibold tracking-[0.18em] text-gold-200 uppercase">
          {t('home.journey.title')}
        </h2>
        {hasDetails ? (
          <div className="relative mt-2">
            {days !== undefined &&
              (days > 0 ? (
                <p className="font-display leading-none">
                  <span className="text-[2.9rem] font-semibold">{days}</span>{' '}
                  <span className="text-xl font-medium">{t('home.journey.daysUnit', { count: days })}</span>
                </p>
              ) : (
                <p className="font-display text-3xl font-semibold">{days === 0 ? t('home.journey.today') : t('home.journey.past')}</p>
              ))}
            {prefs.departureDate && (
              <p className="mt-2 text-sm opacity-90">
                {t('home.journey.departure')}: {formatDate(prefs.departureDate, i18n.language)}
              </p>
            )}
            <p className="text-sm opacity-90">
              {[prefs.travelType && t(`onboarding.travelType.${prefs.travelType}`), prefs.party && t(`onboarding.party.${prefs.party}`)]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <Link to="/journey" className="mt-1 inline-flex min-h-11 items-center font-semibold text-gold-200 underline underline-offset-4">
              {t('home.journey.edit')}
            </Link>
          </div>
        ) : (
          <div className="relative mt-2">
            <p className="opacity-95">{t('home.journey.empty')}</p>
            <Link
              to="/onboarding"
              className="mt-4 inline-flex min-h-12 items-center rounded-button bg-soft-white px-5 font-semibold text-emerald"
            >
              {t('home.journey.setup')}
            </Link>
          </div>
        )}
      </section>

      <Link
        to="/journey/checklist"
        aria-label={`${t('checklist.readiness')}: ${t('checklist.progress', { done, total })}`}
        className="flex items-center gap-4 rounded-card border border-line bg-soft-white px-4 py-3"
      >
        <Ring pct={pct} />
        <span>
          <span className="block text-lg font-semibold">{t('checklist.readiness')}</span>
          <span className="block text-sm text-muted">{t('checklist.progress', { done, total })}</span>
        </span>
      </Link>

      <section aria-labelledby="quick-title">
        <h2 id="quick-title" className="sr-only">
          {t('home.quick.title')}
        </h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
          <Tile to="/guide" label={t('home.quick.guide')} icon={<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7M8 11h7" />} />
          <Tile to="/guide/doa" label={t('home.quick.doa')} icon={<path d="M12 3c-3 4-3 8 0 12 3-4 3-8 0-12zM5 21h14" />} />
          <Tile to="/journey/checklist" label={t('home.quick.prepare')} icon={<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />} />
          <Tile
            to="/emergency"
            label={t('home.quick.emergency')}
            dark
            icon={<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />}
          />
        </ul>
      </section>

      <InstallHint />
    </div>
  )
}

function Ring({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 16
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="h-13 w-13 shrink-0">
      <circle cx="20" cy="20" r="16" fill="none" stroke="#f3ead6" strokeWidth="4" />
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="#0f5a43"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        transform="rotate(-90 20 20)"
      />
      <text x="20" y="24" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0b3d2e">
        {pct}%
      </text>
    </svg>
  )
}

function Tile({ to, label, icon, dark }: { to: string; label: string; icon: ReactNode; dark?: boolean }) {
  return (
    <li>
      <Link
        to={to}
        className={`flex min-h-16 items-center gap-3 rounded-card border px-3 py-3 font-semibold shadow-[0_12px_26px_-20px_rgb(90_70_20/0.45)] ${
          dark ? 'border-emerald-deep bg-emerald-deep text-soft-white' : 'border-line bg-soft-white text-emerald-deep'
        }`}
      >
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${dark ? 'border-gold-200/40 bg-white/10' : 'border-gold-200 bg-gold-50'}`}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={dark ? '#e8d6a8' : '#9c7b3c'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {icon}
          </svg>
        </span>
        <span className="text-base leading-tight">{label}</span>
      </Link>
    </li>
  )
}

function todayLabel(lang: string) {
  return new Date().toLocaleDateString(lang === 'en' ? 'en-MY' : 'ms-MY', { weekday: 'long', day: 'numeric', month: 'long' })
}
