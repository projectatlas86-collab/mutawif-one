import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getSupabase } from '../../data/cloud/client'
import { useCloud } from '../../data/cloud/cloudContext'
import { notifyFamilyPush, sendFamilySos } from '../../data/cloud/live'
import type { SosCategory } from '../../data/db'
import { usePrefs } from '../../shared/storage/prefs'
import type { SosLocation } from './sosMessage'

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'offline'

/**
 * In-app SOS to Family Journey members. "Sent" means the server accepted it; family members see it
 * when their app is open (Master Instruction 10.6: status must be truthful).
 */
export function FamilySosButton({ category, message, location }: { category: SosCategory; message?: string; location?: SosLocation }) {
  const { t } = useTranslation()
  const { session, link } = useCloud()
  const { cloudJourneyId } = usePrefs()
  const [status, setStatus] = useState<Status>('idle')
  const [pushed, setPushed] = useState<number | null>()
  const sb = getSupabase()

  if (!sb || !session || link !== 'linked' || !cloudJourneyId) {
    return <p className="text-sm text-muted">{t('sos.familyNeedsAccount')}</p>
  }

  const send = async () => {
    if (!navigator.onLine) return setStatus('offline')
    setStatus('sending')
    try {
      const alertId = await sendFamilySos(sb, cloudJourneyId, { category, message, location })
      setStatus('sent')
      setPushed(await notifyFamilyPush(sb, alertId))
    } catch {
      setStatus(navigator.onLine ? 'failed' : 'offline')
    }
  }

  return (
    <div className="rounded-card border-2 border-danger p-4">
      <button
        type="button"
        disabled={status === 'sending' || status === 'sent'}
        onClick={() => void send()}
        className="min-h-14 w-full rounded-button bg-danger px-4 font-semibold text-soft-white disabled:opacity-60"
      >
        {status === 'sending' ? t('account.working') : t('sos.family.send')}
      </button>
      {status !== 'idle' && status !== 'sending' && (
        <p role="status" className={`mt-2 font-semibold ${status === 'sent' ? 'text-emerald' : 'text-danger'}`}>
          {t(`sos.family.${status}`)}
        </p>
      )}
      {status === 'sent' && typeof pushed === 'number' && (
        <p className="mt-1 text-sm">{pushed ? t('push.sentTo', { count: pushed }) : t('push.noneSent')}</p>
      )}
      {(status === 'failed' || status === 'offline') && (
        <button type="button" onClick={() => void send()} className="mt-1 min-h-12 font-semibold text-emerald underline">
          {t('sos.family.retry')}
        </button>
      )}
    </div>
  )
}
