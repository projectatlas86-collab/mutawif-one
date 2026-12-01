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
      <div>
        <p className="text-xs font-semibold tracking-[0.18em] text-gold-600 uppercase">{t('content.guideKicker')}</p>
        <h1>{t('screens.guide')}</h1>
      </div>
      {anyPending && <p className="text-muted">{t('content.guideIntroPending')}</p>}

      <Link
        to="/guide/doa"
        className="flex min-h-16 items-center justify-between rounded-card bg-emerald px-5 py-4 text-lg font-semibold text-soft-white shadow-[0_12px_24px_-14px_rgb(15_90_67/0.7)]"
      >
        {t('content.doaTitle')}
        <span aria-hidden="true">→</span>
      </Link>

      <ol className="rounded-card border border-line bg-soft-white px-4">
        {pack.guide.map((g, i) => (
          <li key={g.id}>
            <Link
              to={`/guide/${g.id}`}
              className={`flex min-h-16 flex-wrap items-center gap-3 py-3 ${i < pack.guide.length - 1 ? 'border-b border-line' : ''}`}
            >
              <span className="w-7 shrink-0 text-center font-display text-[1.7rem] leading-none text-gold-600">{i + 1}</span>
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
