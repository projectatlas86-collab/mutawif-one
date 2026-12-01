import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePastJourneys } from '../../data/hooks'
import { startNewJourney } from '../../data/repository'
import type { PastJourney } from '../../data/db'
import { usePrefs } from '../../shared/storage/prefs'
import { formatDate } from '../../shared/format'

/** Start a new trip (old one kept as a read-only record) and look back at past trips. */
export function JourneysScreen() {
  const { t } = useTranslation()
  const past = usePastJourneys()
  const { cloudJourneyId } = usePrefs()
  const [step, setStep] = useState<'idle' | 'confirm' | 'working' | 'done' | 'failed'>('idle')

  const start = async () => {
    setStep('working')
    try {
      await startNewJourney()
      setStep('done')
    } catch {
      setStep('failed')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Link to="/profile" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.profile')}
      </Link>
      <h1>{t('pastJourneys.title')}</h1>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('pastJourneys.newTitle')}</h2>
        <p className="mt-2">{t('pastJourneys.newIntro')}</p>
        {step === 'idle' && (
          <button
            type="button"
            onClick={() => setStep('confirm')}
            className="mt-4 min-h-14 w-full rounded-button bg-emerald px-6 font-semibold text-soft-white"
          >
            {t('pastJourneys.start')}
          </button>
        )}
        {(step === 'confirm' || step === 'working') && (
          <div role="alertdialog" aria-labelledby="nj-q" className="mt-4 rounded-card border-2 border-gold p-4">
            <p id="nj-q" className="font-semibold">
              {t('pastJourneys.confirmQ')}
            </p>
            <ul className="mt-2 list-disc pl-5 text-sm">
              <li>{t('pastJourneys.confirmKeep')}</li>
              <li>{t('pastJourneys.confirmClear')}</li>
              <li>{t('pastJourneys.confirmSafe')}</li>
            </ul>
            {cloudJourneyId && <p className="mt-2 text-sm font-semibold text-danger">{t('pastJourneys.familyWarning')}</p>}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={step === 'working'}
                onClick={() => void start()}
                className="min-h-12 rounded-button bg-emerald font-semibold text-soft-white disabled:opacity-60"
              >
                {step === 'working' ? t('account.working') : t('pastJourneys.yes')}
              </button>
              <button
                type="button"
                disabled={step === 'working'}
                onClick={() => setStep('idle')}
                className="min-h-12 rounded-button border-2 border-emerald font-semibold text-emerald"
              >
                {t('form.cancel')}
              </button>
            </div>
          </div>
        )}
        {step === 'done' && (
          <div role="status" className="mt-4 rounded-card border-2 border-emerald p-4">
            <p className="font-semibold text-emerald">{t('pastJourneys.started')}</p>
            <Link
              to="/onboarding"
              className="mt-3 inline-flex min-h-12 items-center rounded-button bg-emerald px-5 font-semibold text-soft-white"
            >
              {t('pastJourneys.fillNew')}
            </Link>
          </div>
        )}
        {step === 'failed' && (
          <p role="alert" className="mt-4 rounded-card border-2 border-danger p-3 font-semibold text-danger">
            {t('form.saveFailed')}
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">{t('pastJourneys.listTitle')}</h2>
        {past && past.length === 0 && <p className="mt-2 text-muted">{t('pastJourneys.empty')}</p>}
        <div className="mt-3 flex flex-col gap-3">
          {past?.map((p) => (
            <PastJourneyCard key={p.id} p={p} />
          ))}
        </div>
      </section>
    </div>
  )
}

function PastJourneyCard({ p }: { p: PastJourney }) {
  const { t, i18n } = useTranslation()
  const d = (v?: string) => (v ? formatDate(v, i18n.language) : '')
  const j = p.journey
  const dates = j.departureDate ? [d(j.departureDate), d(j.returnDate)].filter(Boolean).join(' – ') : t('pastJourneys.noDates')
  return (
    <details className="rounded-card border border-line bg-soft-white p-5">
      <summary className="min-h-12 cursor-pointer">
        <span className="font-display text-xl font-semibold">{dates}</span>
        <span className="block text-sm text-muted">{t('pastJourneys.savedOn', { date: d(p.archivedAt.slice(0, 10)) })}</span>
      </summary>
      <dl className="mt-3 flex flex-col gap-1 text-sm">
        {j.travelType && <Row k={t('journey.fields.travelType')} v={t(`onboarding.travelType.${j.travelType}`)} />}
        {j.party && <Row k={t('journey.fields.party')} v={t(`onboarding.party.${j.party}`)} />}
        {j.agencyName && <Row k={t('journey.fields.agencyName')} v={j.agencyName} />}
        {j.packageName && <Row k={t('journey.fields.packageName')} v={j.packageName} />}
        <Row k={t('pastJourneys.checklist')} v={t('pastJourneys.checklistCount', { done: p.checklistDone, total: p.checklistTotal })} />
      </dl>
      {p.flights.length > 0 && (
        <ul className="mt-3 text-sm">
          {p.flights.map((f) => (
            <li key={f.id}>
              <strong>{t(`journey.direction.${f.direction}`)}</strong> {[f.airline, f.flightNo, d(f.date), f.time].filter(Boolean).join(' · ')}
            </li>
          ))}
        </ul>
      )}
      {p.hotels.length > 0 && (
        <ul className="mt-3 text-sm">
          {p.hotels.map((h) => (
            <li key={h.id}>
              <strong>{t(`journey.city.${h.city}`)}</strong> {[h.name, d(h.checkIn), d(h.checkOut)].filter(Boolean).join(' · ')}
            </li>
          ))}
        </ul>
      )}
      {p.itinerary.length > 0 && <p className="mt-3 text-sm">{t('pastJourneys.itineraryCount', { count: p.itinerary.length })}</p>}
    </details>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="text-muted">{k}:</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  )
}
