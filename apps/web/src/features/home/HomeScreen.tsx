import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { daysUntil } from '../../shared/storage/prefs'
import { useChecklist, useJourney } from '../../data/hooks'
import { formatDate } from '../../shared/format'
import type { Journey } from '../../data/db'
import { InstallHint } from './InstallHint'

/** Home works with no travel details at all; details only add the journey card content. */
export function HomeScreen() {
  const { t, i18n } = useTranslation()
  const journey = useJourney()
  const checklist = useChecklist()
  const prefs: Partial<Journey> = journey ?? {}
  const hasDetails = Boolean(prefs.travelType || prefs.departureDate || prefs.party)
  const days = prefs.departureDate ? daysUntil(prefs.departureDate) : undefined
  const done = checklist?.filter((c) => c.done).length ?? 0
  const total = checklist?.length ?? 0
  const pct = total ? Math.round((done / total) * 100) : 0
  if (journey === undefined) return null

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('home.greeting')}</h1>

      <section aria-labelledby="journey-card" className="rounded-card bg-emerald p-5 text-soft-white">
        <h2 id="journey-card" className="text-lg font-semibold">
          {t('home.journey.title')}
        </h2>
        {hasDetails ? (
          <div className="mt-2">
            {days !== undefined && (
              <p className="text-2xl font-bold">
                {days > 0
                  ? t('home.journey.daysLeft', { count: days })
                  : days === 0
                    ? t('home.journey.today')
                    : t('home.journey.past')}
              </p>
            )}
            {prefs.departureDate && (
              <p className="mt-1">
                {t('home.journey.departure')}:{' '}
                {formatDate(prefs.departureDate, i18n.language)}
              </p>
            )}
            <p className="mt-1">
              {[
                prefs.travelType && t(`onboarding.travelType.${prefs.travelType}`),
                prefs.party && t(`onboarding.party.${prefs.party}`),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <Link to="/journey" className="mt-3 inline-flex min-h-12 items-center font-semibold underline">
              {t('home.journey.edit')}
            </Link>
          </div>
        ) : (
          <div className="mt-2">
            <p>{t('home.journey.empty')}</p>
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
        className="block rounded-card border-2 border-line bg-soft-white p-5"
      >
        <span className="flex items-center justify-between">
          <span className="text-lg font-semibold">{t('checklist.readiness')}</span>
          <span className="text-lg font-bold text-emerald">{pct}%</span>
        </span>
        <span className="mt-1 block text-muted">{t('checklist.progress', { done, total })}</span>
        <span aria-hidden="true" className="mt-3 block h-3 overflow-hidden rounded-button bg-line">
          <span className="block h-full bg-emerald" style={{ width: `${pct}%` }} />
        </span>
      </Link>

      <section aria-labelledby="quick-title">
        <h2 id="quick-title" className="text-lg font-semibold">
          {t('home.quick.title')}
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3">
          <QuickLink to="/guide" label={t('home.quick.guide')} />
          <QuickLink to="/journey/checklist" label={t('home.quick.prepare')} />
          <QuickLink to="/guide/doa" label={t('home.quick.doa')} />
          <QuickLink to="/emergency" label={t('home.quick.emergency')} danger />
        </ul>
      </section>

      <InstallHint />
    </div>
  )
}

function QuickLink({ to, label, danger }: { to: string; label: string; danger?: boolean }) {
  return (
    <li>
      <Link
        to={to}
        className={`flex min-h-20 items-center rounded-card border-2 bg-soft-white p-4 text-lg font-semibold ${
          danger ? 'border-danger text-danger' : 'border-line'
        }`}
      >
        {label}
      </Link>
    </li>
  )
}
