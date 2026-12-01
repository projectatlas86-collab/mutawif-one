import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getSupabase } from '../../data/cloud/client'
import { useAppConfig } from '../../content/remote'
import { toInternational, whatsappLink } from '../emergency/phone'

const CATEGORIES = ['bug', 'feature', 'incorrect', 'general'] as const
const APP_VERSION = '0.10.0'

/** In-app feedback + WhatsApp support (Master Instruction 12.5). Only what the user types is sent. */
export function FeedbackScreen() {
  const { t } = useTranslation()
  const config = useAppConfig()
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('bug')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed' | 'offline' | 'short'>('idle')
  const sb = getSupabase()
  const wa = config.support_whatsapp ? toInternational(config.support_whatsapp) : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (message.trim().length < 3) return setState('short')
    if (!navigator.onLine) return setState('offline')
    if (!sb) return setState('failed')
    setState('sending')
    const r = await sb.rpc('submit_feedback', { p_category: category, p_message: message.trim().slice(0, 2000), p_contact: contact.trim() || null, p_app_version: APP_VERSION })
    if (r.error) return setState(navigator.onLine ? 'failed' : 'offline')
    setState('sent')
    setMessage('')
    setContact('')
  }

  const field = 'mt-1 w-full rounded-card border-2 border-line bg-soft-white px-4 text-lg'
  return (
    <div className="flex flex-col gap-5">
      <Link to="/profile" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.profile')}
      </Link>
      <h1 className="text-2xl font-bold">{t('feedback.title')}</h1>
      <p>{t('feedback.intro')}</p>
      {sb ? (
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-card border border-line bg-soft-white p-5">
          <div>
            <label htmlFor="fb-cat" className="font-semibold">
              {t('feedback.category')}
            </label>
            <select id="fb-cat" value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className={`${field} min-h-14`}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`feedback.cat.${c}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="fb-msg" className="font-semibold">
              {t('feedback.message')}
            </label>
            <textarea id="fb-msg" rows={5} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className={`${field} py-3`} />
          </div>
          <div>
            <label htmlFor="fb-contact" className="font-semibold">
              {t('feedback.contact')}
            </label>
            <input id="fb-contact" maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} className={`${field} min-h-14`} />
            <p className="mt-1 text-sm text-muted">{t('feedback.contactHint')}</p>
          </div>
          {state !== 'idle' && state !== 'sending' && (
            <p role={state === 'sent' ? 'status' : 'alert'} className={`rounded-card border-2 p-3 font-semibold ${state === 'sent' ? 'border-emerald text-emerald' : 'border-danger text-danger'}`}>
              {t(`feedback.state.${state}`)}
            </p>
          )}
          <button disabled={state === 'sending'} className="min-h-14 rounded-button bg-emerald px-6 font-semibold text-soft-white disabled:opacity-60">
            {state === 'sending' ? t('account.working') : t('feedback.send')}
          </button>
          <p className="text-sm text-muted">{t('feedback.privacy')}</p>
        </form>
      ) : (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('account.notAvailable')}</p>
      )}
      {wa && (
        <a
          href={whatsappLink(wa, t('feedback.waText'))}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-14 items-center justify-center rounded-button border-2 border-emerald px-6 font-semibold text-emerald"
        >
          {t('feedback.whatsapp')}
        </a>
      )}
    </div>
  )
}
