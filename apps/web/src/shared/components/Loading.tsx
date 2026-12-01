import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Shown while on-device data loads (normally instant, so nothing appears for the first moment).
 * If loading takes unusually long, say so and offer a reload instead of leaving a blank screen.
 */
export function Loading() {
  const { t } = useTranslation()
  const [stage, setStage] = useState<'quiet' | 'loading' | 'slow'>('quiet')
  useEffect(() => {
    const a = setTimeout(() => setStage('loading'), 400)
    const b = setTimeout(() => setStage('slow'), 6000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [])
  if (stage === 'quiet') return null
  return (
    <div role="status" className="flex flex-col items-start gap-3 py-6">
      <p className="text-muted">{t('loading.text')}</p>
      {stage === 'slow' && (
        <>
          <p>{t('loading.slow')}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-12 rounded-button bg-emerald px-5 font-semibold text-soft-white"
          >
            {t('loading.reload')}
          </button>
        </>
      )}
    </div>
  )
}
