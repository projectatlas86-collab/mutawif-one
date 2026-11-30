import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'

type Props = { titleKey: string; sprint?: string }

/** Temporary screen used by the Sprint 1 shell until each feature is built. */
export function PlaceholderScreen({ titleKey, sprint }: Props) {
  const { t } = useTranslation()

  return (
    <section aria-labelledby="screen-title" className="rounded-card border border-line bg-soft-white p-6">
      <h1 id="screen-title" className="text-2xl font-bold">
        {t(titleKey)}
      </h1>
      {sprint ? (
        <p className="mt-2 text-muted">{t('placeholder.comingSoon', { sprint })}</p>
      ) : (
        <Link to="/" className="mt-4 inline-flex min-h-12 items-center font-semibold text-emerald underline">
          {t('backHome')}
        </Link>
      )}
    </section>
  )
}
