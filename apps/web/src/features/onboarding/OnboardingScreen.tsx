import { Loading } from '../../shared/components/Loading'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { updatePrefs } from '../../shared/storage/prefs'
import { useJourney } from '../../data/hooks'
import { updateJourney } from '../../data/repository'
import type { Journey, TravelParty, TravelType } from '../../data/db'

const TRAVEL_TYPES: TravelType[] = ['agency', 'diy', 'unsure']
const PARTIES: TravelParty[] = ['alone', 'couple', 'family', 'group']
const STEPS = 3

/** Optional 3-step setup. Every step can be skipped; answers can be changed later. */
export function OnboardingScreen() {
  const journey = useJourney()
  if (journey === undefined) return <Loading />
  return <OnboardingForm saved={journey} />
}

function OnboardingForm({ saved }: { saved: Journey | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [travelType, setTravelType] = useState<TravelType | undefined>(saved?.travelType)
  const [departureDate, setDepartureDate] = useState(saved?.departureDate ?? '')
  const [party, setParty] = useState<TravelParty | undefined>(saved?.party)

  const finish = async () => {
    try {
      await updateJourney({ travelType, departureDate: departureDate || undefined, party })
    } catch {
      // Storage problem is shown by the app-wide storage banner; still let the user continue.
    }
    updatePrefs({ onboarded: true })
    navigate('/', { replace: true })
  }
  const next = () => (step < STEPS - 1 ? setStep(step + 1) : void finish())
  const back = () => (step > 0 ? setStep(step - 1) : navigate(-1))

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <button type="button" onClick={back} className="min-h-12 px-2 font-semibold text-emerald">
          ← {t('onboarding.back')}
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {t('onboarding.stepOf', { step: step + 1, total: STEPS })}
        </p>
      </div>

      <main className="flex-1 py-6">
        {step === 0 && (
          <Choice
            title={t('onboarding.travelType.title')}
            hint={t('onboarding.optional')}
            options={TRAVEL_TYPES.map((v) => ({ value: v, label: t(`onboarding.travelType.${v}`) }))}
            value={travelType}
            onChange={(v) => setTravelType(v as TravelType)}
          />
        )}

        {step === 1 && (
          <fieldset>
            <legend className="text-2xl font-bold">{t('onboarding.date.title')}</legend>
            <p className="mt-2 text-muted">{t('onboarding.date.hint')}</p>
            <label htmlFor="departure" className="mt-6 block font-semibold">
              {t('onboarding.date.label')}
            </label>
            <input
              id="departure"
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="mt-2 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg"
            />
            {departureDate && (
              <button
                type="button"
                onClick={() => setDepartureDate('')}
                className="mt-3 min-h-12 font-semibold text-emerald underline"
              >
                {t('onboarding.date.clear')}
              </button>
            )}
          </fieldset>
        )}

        {step === 2 && (
          <Choice
            title={t('onboarding.party.title')}
            hint={t('onboarding.optional')}
            options={PARTIES.map((v) => ({ value: v, label: t(`onboarding.party.${v}`) }))}
            value={party}
            onChange={(v) => setParty(v as TravelParty)}
          />
        )}
      </main>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={next}
          className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white"
        >
          {step < STEPS - 1 ? t('onboarding.next') : t('onboarding.finish')}
        </button>
        <button type="button" onClick={() => void finish()} className="min-h-12 font-semibold text-emerald underline">
          {t('onboarding.skipAll')}
        </button>
      </div>
    </div>
  )
}

type ChoiceProps = {
  title: string
  hint: string
  options: { value: string; label: string }[]
  value?: string
  onChange: (v: string) => void
}

function Choice({ title, hint, options, value, onChange }: ChoiceProps) {
  return (
    <fieldset>
      <legend className="text-2xl font-bold">{title}</legend>
      <p className="mt-2 text-muted">{hint}</p>
      <div className="mt-6 flex flex-col gap-3">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-card border-2 px-4 text-lg font-medium ${
              value === o.value ? 'border-emerald bg-emerald/10' : 'border-line bg-soft-white'
            }`}
          >
            <input
              type="radio"
              name={title}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="h-6 w-6 accent-emerald"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
