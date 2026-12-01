import '@fontsource/noto-naskh-arabic/arabic-400.css'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContentPack } from '../../content/store'
import type { DoaItem } from '../../content/types'
import { SourcesAndReview, StatusBadge, UnofficialWarning } from './ReviewInfo'

export function DoaScreen() {
  const { t, i18n } = useTranslation()
  const pack = useContentPack()
  const lang = i18n.language === 'en' ? 'en' : 'ms'
  const anyUnapproved = pack.doa.some((d) => d.status !== 'approved')

  return (
    <div className="flex flex-col gap-5">
      <Link to="/guide" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.guide')}
      </Link>
      <h1 className="text-2xl font-bold">{t('content.doaTitle')}</h1>
      {pack.doa.length ? (
        <>
          {anyUnapproved && <UnofficialWarning status="draft" />}
          <nav aria-label={t('content.doaList')} className="rounded-card border border-line bg-soft-white p-4">
            <p className="font-semibold">{t('content.doaList')}</p>
            <ol className="mt-2 flex flex-col gap-1">
              {pack.doa.map((d, i) => (
                <li key={d.id}>
                  <a href={`#doa-${d.id}`} className="flex min-h-11 items-center gap-2 text-emerald underline">
                    <span className="w-6 shrink-0 text-right font-semibold no-underline">{i + 1}.</span>
                    {d.title[lang]}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {pack.doa.map((d) => (
            <DoaCard key={d.id} doa={d} showWarning={false} />
          ))}
        </>
      ) : (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('content.doaComingSoon')}</p>
      )}
    </div>
  )
}

/** One doa: Arabic (right-to-left), transliteration, translation, sources and review status. */
export function DoaCard({ doa, showWarning = true }: { doa: DoaItem; showWarning?: boolean }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'en' ? 'en' : 'ms'
  return (
    <article id={`doa-${doa.id}`} aria-labelledby={`doa-t-${doa.id}`} className="relative scroll-mt-24 flex flex-col gap-3 rounded-[1.6rem] border border-line bg-soft-white p-6 shadow-[0_12px_26px_-20px_rgb(90_70_20/0.45)]">
      <span aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-[1.25rem] border border-gold-200" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id={`doa-t-${doa.id}`} className="font-display text-[1.6rem] leading-tight font-semibold">
          {doa.title[lang]}
        </h2>
        <StatusBadge status={doa.status} />
      </div>
      {showWarning && <UnofficialWarning status={doa.status} />}
      {doa.context && <p className="text-muted">{doa.context[lang]}</p>}
      <p lang="ar" dir="rtl" className="font-arabic py-1 text-center text-[1.75rem] leading-[2.2]">
        {doa.arabic}
      </p>
      {doa.transliteration && (
        <p className="text-center text-gold-600 italic">
          <span className="sr-only">{t('content.transliteration')}: </span>
          {doa.transliteration}
        </p>
      )}
      <hr className="gold-hair mx-6" />
      <p>
        <span className="font-semibold">{t('content.meaning')}: </span>
        {doa.translation[lang]}
      </p>
      <SourcesAndReview sources={doa.sources} review={doa.review} />
    </article>
  )
}
