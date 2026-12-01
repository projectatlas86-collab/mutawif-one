import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '../../shared/components/LanguageToggle'
import { updatePrefs } from '../../shared/storage/prefs'
import { ArchLogo } from '../../shared/components/ArchLogo'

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
          aria-label={`${t('emergency')} (SOS)`}
          className="flex min-h-11 items-center rounded-button bg-danger px-4 font-semibold tracking-wide text-soft-white"
        >
          SOS
        </Link>
      </div>

      <main className="flex flex-1 flex-col justify-center py-8 text-center">
        <ArchLogo size={108} className="mx-auto" />
        <p className="mt-6 font-display text-[2.6rem] leading-none font-semibold">{t('appName')}</p>
        <p className="mt-3 text-xs font-semibold tracking-[0.25em] text-gold-600 uppercase">{t('tagline')}</p>
        <h1 className="mt-8 !text-[1.7rem]">{t('welcome.title')}</h1>
        <p className="mx-auto mt-2 max-w-sm text-muted">{t('welcome.intro')}</p>

        <div className="mt-10 flex flex-col gap-4">
          <Link
            to="/onboarding"
            className="flex min-h-14 items-center justify-center rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white shadow-[0_12px_24px_-12px_rgb(15_90_67/0.7)]"
          >
            {t('welcome.setup')}
          </Link>
          <button
            type="button"
            onClick={skip}
            className="min-h-14 rounded-button border border-gold bg-soft-white px-6 text-lg font-semibold text-emerald"
          >
            {t('welcome.skip')}
          </button>
        </div>

        <p className="mt-6 text-sm text-muted">{t('welcome.guestNote')}</p>
      </main>
    </div>
  )
}
