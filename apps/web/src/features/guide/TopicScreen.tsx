import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContentPack } from '../../content/store'
import { PlaceholderScreen } from '../../shared/components/PlaceholderScreen'
import { SourcesAndReview, StatusBadge, UnofficialWarning } from './ReviewInfo'

export function TopicScreen() {
  const { t, i18n } = useTranslation()
  const { topicId } = useParams()
  const pack = useContentPack()
  const lang = i18n.language === 'en' ? 'en' : 'ms'
  const topic = pack.guide.find((g) => g.id === topicId)
  if (!topic) return <PlaceholderScreen titleKey="screens.notFound" />

  const paragraphs = topic.body[lang]

  return (
    <article className="flex flex-col gap-5">
      <Link to="/guide" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.guide')}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">{topic.title[lang]}</h1>
        <StatusBadge status={topic.status} />
      </div>

      {paragraphs.length ? (
        <>
          <UnofficialWarning status={topic.status} />
          <div className="flex flex-col gap-4 text-lg leading-relaxed">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </>
      ) : (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('content.comingSoon')}</p>
      )}

      <SourcesAndReview sources={topic.sources} review={topic.review} />
    </article>
  )
}
