import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContentPack } from '../../content/store'
import { StatusBadge } from './ReviewInfo'

type Lang = 'ms' | 'en'

export function GuideScreen() {
  const { t, i18n } = useTranslation()
  const pack = useContentPack()
  const lang = (i18n.language === 'en' ? 'en' : 'ms') as Lang
  const anyPending = pack.guide.some((g) => g.status !== 'approved')

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('screens.guide')}</h1>
      {anyPending && <p className="text-muted">{t('content.guideIntroPending')}</p>}

      <Link
        to="/guide/doa"
        className="flex min-h-20 items-center justify-between rounded-card bg-emerald p-5 text-lg font-semibold text-soft-white"
      >
        {t('content.doaTitle')}
        <span aria-hidden="true">→</span>
      </Link>

      <ol className="flex flex-col gap-2">
        {pack.guide.map((g, i) => (
          <li key={g.id}>
            <Link
              to={`/guide/${g.id}`}
              className="flex min-h-16 flex-wrap items-center gap-3 rounded-card border border-line bg-soft-white px-4 py-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-emerald/10 font-bold text-emerald">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 font-semibold">{g.title[lang]}</span>
              <StatusBadge status={g.status} />
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">
        {t('content.version', { version: pack.version })}
      </p>
    </div>
  )
}
