import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getSupabase } from '../../data/cloud/client'
import { useCloud } from '../../data/cloud/cloudContext'
import { joinFamily } from '../../data/cloud/link'

const KEY = 'mutawif.pendingInvite'

/** Opened from an invitation link (/join#t=…). The token stays in this browser tab only. */
export function JoinScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { configured, session } = useCloud()
  const [token] = useState(() => {
    const fromHash = new URLSearchParams(location.hash.slice(1)).get('t')
    if (fromHash) {
      sessionStorage.setItem(KEY, fromHash)
      history.replaceState(null, '', location.pathname) // remove the token from the address bar
    }
    return fromHash ?? sessionStorage.getItem(KEY) ?? ''
  })
  const [state, setState] = useState<'idle' | 'joining' | { error: string }>(() => (token ? 'idle' : { error: 'not-found' }))

  const join = async () => {
    const sb = getSupabase()
    if (!sb || !session) return
    setState('joining')
    const r = await joinFamily(sb, session.user.id, token)
    if (r.ok) {
      sessionStorage.removeItem(KEY)
      navigate('/journey/family', { replace: true })
    } else setState({ error: r.code })
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('join.title')}</h1>
      {typeof state === 'object' ? (
        <p role="alert" className="rounded-card border-2 border-danger bg-soft-white p-4 font-semibold text-danger">
          {t(`join.err.${state.error}`, { defaultValue: t('join.err.unknown') })}
        </p>
      ) : !configured ? (
        <p>{t('account.notAvailable')}</p>
      ) : session === undefined ? null : !session ? (
        <div className="rounded-card border border-line bg-soft-white p-5">
          <p>{t('join.signInFirst')}</p>
          <Link to="/account" className="mt-3 inline-flex min-h-12 items-center rounded-button bg-emerald px-5 font-semibold text-soft-white">
            {t('account.signIn')} / {t('account.signUp')}
          </Link>
          <p className="mt-3 text-sm text-muted">{t('join.comeBack')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-soft-white p-5">
          <p>{t('join.explain')}</p>
          <ul className="list-disc pl-5">
            <li>{t('join.point1')}</li>
            <li>{t('join.point2')}</li>
            <li>{t('join.point3')}</li>
          </ul>
          <button
            type="button"
            disabled={state === 'joining'}
            onClick={() => void join()}
            className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white disabled:opacity-60"
          >
            {state === 'joining' ? t('account.working') : t('join.confirm')}
          </button>
        </div>
      )}
    </div>
  )
}

