import { useTranslation } from 'react-i18next'
import type { ReviewRecord, ReviewStatus, Source } from '../../content/types'
import { formatDate } from '../../shared/format'

/** Status label. Only "approved" content may look official (Master Instruction 12.3). */
export function StatusBadge({ status }: { status: ReviewStatus }) {
  const { t } = useTranslation()
  const style =
    status === 'approved'
      ? 'bg-emerald text-soft-white'
      : status === 'reviewed'
        ? 'border-2 border-emerald text-emerald'
        : 'border-2 border-muted text-muted'
  return (
    <span className={`inline-flex shrink-0 items-center rounded-button px-3 py-1 text-sm font-semibold ${style}`}>
      {t(`content.status.${status}`)}
    </span>
  )
}

export function UnofficialWarning({ status }: { status: ReviewStatus }) {
  const { t } = useTranslation()
  if (status === 'approved') return null
  return (
    <p role="note" className="rounded-card border-2 border-gold bg-soft-white p-4 font-medium">
      {t('content.unofficial')}
    </p>
  )
}

export function SourcesAndReview({ sources, review }: { sources: Source[]; review?: ReviewRecord }) {
  const { t, i18n } = useTranslation()
  return (
    <section className="rounded-card border border-line bg-soft-white p-5 text-sm">
      <h2 className="text-base font-semibold">{t('content.sources')}</h2>
      {sources.length ? (
        <ul className="mt-2 list-disc pl-5">
          {sources.map((s, i) => (
            <li key={i}>
              {s.title}
              {s.reference && ` — ${s.reference}`}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">{t('content.noSources')}</p>
      )}
      <h2 className="mt-4 text-base font-semibold">{t('content.review')}</h2>
      {review?.reviewer ? (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted">{t('content.reviewer')}</dt>
          <dd>{review.reviewer}</dd>
          {review.reviewDate && (
            <>
              <dt className="text-muted">{t('content.reviewDate')}</dt>
              <dd>{formatDate(review.reviewDate, i18n.language)}</dd>
            </>
          )}
          {review.approvalDate && (
            <>
              <dt className="text-muted">{t('content.approvalDate')}</dt>
              <dd>{formatDate(review.approvalDate, i18n.language)}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="mt-2 text-muted">{t('content.notReviewed')}</p>
      )}
    </section>
  )
}
