import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { setLanguage, type Language } from '../../i18n'
import { updatePrefs, usePrefs, type FontScale } from '../../shared/storage/prefs'
import { usePendingChanges } from '../../data/hooks'
import { requestPersistentStorage } from '../../data/storageStatus'
import { useCloud } from '../../data/cloud/cloudContext'

const SCALES: { value: FontScale; key: string }[] = [
  { value: 1, key: 'normal' },
  { value: 1.15, key: 'large' },
  { value: 1.3, key: 'xlarge' },
]

export function ProfileScreen() {
  const { t, i18n } = useTranslation()
  const prefs = usePrefs()
  const pending = usePendingChanges()
  const { session } = useCloud()
  const [persisted, setPersisted] = useState<boolean>()
  useEffect(() => {
    void requestPersistentStorage().then(setPersisted)
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('screens.profile')}</h1>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('profile.account.title')}</h2>
        <p className="mt-2">
          {session ? (
            <>
              {t('account.signedInAs')} <strong className="break-all">{session.user.email}</strong>
            </>
          ) : session === null ? (
            t('profile.account.guest')
          ) : (
            '…'
          )}
        </p>
        <Link
          to="/account"
          className="mt-3 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald"
        >
          {t('account.title')}
        </Link>
      </section>

      <fieldset className="rounded-card border border-line bg-soft-white p-5">
        <legend className="px-1 text-lg font-semibold">{t('profile.language')}</legend>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {(['ms', 'en'] as Language[]).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={i18n.language === lang}
              onClick={() => setLanguage(lang)}
              className={`min-h-14 rounded-button border-2 font-semibold ${
                i18n.language === lang ? 'border-emerald bg-emerald text-soft-white' : 'border-emerald text-emerald'
              }`}
            >
              {lang === 'ms' ? 'Bahasa Melayu' : 'English'}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="rounded-card border border-line bg-soft-white p-5">
        <legend className="px-1 text-lg font-semibold">{t('profile.fontSize.title')}</legend>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {SCALES.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={prefs.fontScale === s.value}
              onClick={() => updatePrefs({ fontScale: s.value })}
              className={`min-h-14 rounded-button border-2 font-semibold ${
                prefs.fontScale === s.value ? 'border-emerald bg-emerald text-soft-white' : 'border-emerald text-emerald'
              }`}
              style={{ fontSize: `${s.value}rem` }}
            >
              {t(`profile.fontSize.${s.key}`)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">{t('profile.fontSize.hint')}</p>
      </fieldset>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('profile.journey.title')}</h2>
        <Link
          to="/onboarding"
          className="mt-3 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald"
        >
          {t('profile.journey.edit')}
        </Link>
        <Link
          to="/profile/journeys"
          className="mt-3 ml-0 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald sm:ml-3"
        >
          {t('pastJourneys.link')}
        </Link>
      </section>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('profileData.title')}</h2>
        <p className="mt-2">{t('profile.storageNote')}</p>
        <Link
          to="/profile/backup"
          className="mt-3 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald"
        >
          {t('backup.link')}
        </Link>
        <Link
          to="/profile/summary"
          className="mt-3 ml-0 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald sm:ml-3"
        >
          {t('summary.link')}
        </Link>
        <Link
          to="/profile/feedback"
          className="mt-3 ml-0 inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-5 font-semibold text-emerald sm:ml-3"
        >
          {t('feedback.title')}
        </Link>
        {persisted !== undefined && (
          <p className="mt-2 text-sm text-muted">{persisted ? t('profileData.persistedYes') : t('profileData.persistedNo')}</p>
        )}
        {!!pending && <p className="mt-2 text-sm text-muted">{t('profileData.pending', { count: pending })}</p>}
      </section>
    </div>
  )
}
