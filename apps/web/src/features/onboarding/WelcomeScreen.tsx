import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '../../shared/components/LanguageToggle'
import { updatePrefs } from '../../shared/storage/prefs'

/** First screen on a new device. Both paths lead to Home; nothing is required. */
export function WelcomeScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const skip = () => {
    updatePrefs({ onboarded: true })
    navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-end gap-3">
        <LanguageToggle />
        <Link
          to="/emergency"
          className="flex min-h-12 items-center rounded-button bg-danger px-4 font-semibold text-soft-white"
        >
          ! {t('emergency')}
        </Link>
      </div>

      <main className="flex flex-1 flex-col justify-center py-8 text-center">
        <img src="/icon.svg" alt="" className="mx-auto h-24 w-24 rounded-3xl shadow-md" />
        <h1 className="mt-6 text-3xl font-bold">{t('welcome.title')}</h1>
        <p className="mt-2 text-lg text-muted">{t('tagline')}</p>
        <p className="mx-auto mt-4 max-w-sm">{t('welcome.intro')}</p>

        <div className="mt-10 flex flex-col gap-4">
          <Link
            to="/onboarding"
            className="flex min-h-14 items-center justify-center rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white"
          >
            {t('welcome.setup')}
          </Link>
          <button
            type="button"
            onClick={skip}
            className="min-h-14 rounded-button border-2 border-emerald px-6 text-lg font-semibold text-emerald"
          >
            {t('welcome.skip')}
          </button>
        </div>

        <p className="mt-6 text-sm text-muted">{t('welcome.guestNote')}</p>
      </main>
    </div>
  )
}
