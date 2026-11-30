import { useTranslation } from 'react-i18next'

/** Sprint 1 shell. Verified emergency numbers and SOS arrive in Sprint 7 after Owner approval. */
export function EmergencyScreen() {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="screen-title" className="rounded-card border-2 border-danger bg-soft-white p-6">
      <h1 id="screen-title" className="text-2xl font-bold text-danger">
        {t('screens.emergency')}
      </h1>
      <p className="mt-3 font-medium">{t('emergencyNotice')}</p>
      <p className="mt-2 text-muted">{t('placeholder.comingSoon', { sprint: 'Sprint 7' })}</p>
    </section>
  )
}
