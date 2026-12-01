import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { disablePush, enablePush, getPushState, type PushState } from '../../shared/push'

/** "Turn on SOS notifications" for this phone (Sprint 9). Only shown to signed-in family members. */
export function PushCard({ sb }: { sb: SupabaseClient }) {
  const { t } = useTranslation()
  const [state, setState] = useState<PushState>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    void getPushState().then(setState)
  }, [])

  const run = async (fn: () => Promise<PushState>) => {
    setBusy(true)
    setError(false)
    try {
      setState(await fn())
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  if (!state) return null
  return (
    <section aria-labelledby="push-title" className="rounded-card border border-line bg-soft-white p-5">
      <h2 id="push-title" className="text-lg font-semibold">
        {t('push.title')}
      </h2>
      <p className="mt-2">{t(`push.state.${state}`)}</p>
      {state === 'off' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => enablePush(sb))}
          className="mt-3 min-h-14 w-full rounded-button bg-emerald px-6 font-semibold text-soft-white disabled:opacity-60"
        >
          {busy ? t('account.working') : t('push.turnOn')}
        </button>
      )}
      {state === 'on' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => disablePush(sb))}
          className="mt-3 min-h-12 font-semibold text-emerald underline disabled:opacity-60"
        >
          {t('push.turnOff')}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {t('push.failed')}
        </p>
      )}
      <p className="mt-2 text-sm text-muted">{t('push.privacy')}</p>
    </section>
  )
}
