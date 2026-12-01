import '@fontsource/noto-naskh-arabic/arabic-400.css'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContentPack } from '../../content/store'
import type { DoaItem } from '../../content/types'
import { SourcesAndReview, StatusBadge, UnofficialWarning } from './ReviewInfo'

export function DoaScreen() {
  const { t } = useTranslation()
  const pack = useContentPack()

  return (
    <div className="flex flex-col gap-5">
      <Link to="/guide" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.guide')}
      </Link>
      <h1 className="text-2xl font-bold">{t('content.doaTitle')}</h1>
      {pack.doa.length ? (
        pack.doa.map((d) => <DoaCard key={d.id} doa={d} />)
      ) : (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('content.doaComingSoon')}</p>
      )}
    </div>
  )
}

/** One doa: Arabic (right-to-left), transliteration, translation, sources and review status. */
export function DoaCard({ doa }: { doa: DoaItem }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ms'
  return (
    <article aria-labelledby={`doa-${doa.id}`} className="flex flex-col gap-3 rounded-card border border-line bg-soft-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={`doa-${doa.id}`} className="text-lg font-semibold">
          {doa.title[lang]}
        </h2>
        <StatusBadge status={doa.status} />
      </div>
      <UnofficialWarning status={doa.status} />
      {doa.context && <p className="text-muted">{doa.context[lang]}</p>}
      <p lang="ar" dir="rtl" className="font-arabic text-right text-[1.75rem] leading-[2.2]">
        {doa.arabic}
      </p>
      {doa.transliteration && (
        <p className="italic">
          <span className="sr-only">{t('content.transliteration')}: </span>
          {doa.transliteration}
        </p>
      )}
      <p>
        <span className="font-semibold">{t('content.meaning')}: </span>
        {doa.translation[lang]}
      </p>
      <SourcesAndReview sources={doa.sources} review={doa.review} />
    </article>
  )
}
