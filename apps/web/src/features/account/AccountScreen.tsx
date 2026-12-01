import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { useCloud } from '../../data/cloud/cloudContext'
import { sendPasswordReset, signIn, signOut, signUp } from '../../data/cloud/session'
import { db } from '../../data/db'
import { runSync } from '../../data/sync'

/** Optional account (Master Instruction 9.2): email + password, forgot password. Guest Mode keeps working. */
export function AccountScreen() {
  const { t } = useTranslation()
  const { configured, session, link } = useCloud()

  return (
    <div className="flex flex-col gap-5">
      <Link to="/profile" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.profile')}
      </Link>
      <h1 className="text-2xl font-bold">{t('account.title')}</h1>
      {!configured ? (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('account.notAvailable')}</p>
      ) : session === undefined ? null : session ? (
        <SignedIn email={session.user.email ?? ''} link={link} />
      ) : (
        <SignedOut />
      )}
    </div>
  )
}

function SignedIn({ email, link }: { email: string; link: string }) {
  const { t } = useTranslation()
  const pending = useLiveQuery(() => db.outbox.count(), [])
  const conflicts = useLiveQuery(() => db.conflicts.count(), [])
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<string>()
  // The most recent error a queued change got from the server (shown so problems are visible, not silent).
  const lastError = useLiveQuery(async () => (await db.outbox.filter((o) => Boolean(o.lastError)).last())?.lastError, [])

  const syncNow = async () => {
    setSyncing(true)
    setResult(undefined)
    try {
      const s = await runSync()
      setResult(s.skipped ? t(`account.syncSkipped.${s.skipped}`) : t('account.syncResult', { pushed: s.pushed, failed: s.failed, conflicts: s.conflicts }))
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e))
    }
    setSyncing(false)
  }

  return (
    <>
      <section className="rounded-card border border-line bg-soft-white p-5">
        <p className="text-muted">{t('account.signedInAs')}</p>
        <p className="text-lg font-semibold break-all">{email}</p>
        {link === 'other-account' && (
          <p role="alert" className="mt-3 rounded-card border-2 border-danger p-3 font-medium text-danger">
            {t('account.otherAccount')}
          </p>
        )}
        {link === 'error' && (
          <p role="alert" className="mt-3 rounded-card border-2 border-danger p-3 font-medium text-danger">
            {t('account.linkError')}
          </p>
        )}
      </section>

      <section className="rounded-card border border-line bg-soft-white p-5" aria-live="polite">
        <h2 className="text-lg font-semibold">{t('account.syncTitle')}</h2>
        <p className="mt-2">
          {link === 'linking'
            ? t('account.linking')
            : pending
              ? t('account.pending', { count: pending })
              : link === 'linked'
                ? t('account.allSynced')
                : ''}
        </p>
        {!!conflicts && (
          <Link
            to="/account/conflicts"
            className="mt-3 flex min-h-12 items-center rounded-card border-2 border-danger p-3 font-semibold text-danger"
          >
            ⚠ {t('account.conflicts', { count: conflicts })}
          </Link>
        )}
        <button
          type="button"
          disabled={syncing || link !== 'linked'}
          onClick={() => void syncNow()}
          className="mt-3 min-h-12 rounded-button border-2 border-emerald px-5 font-semibold text-emerald disabled:opacity-60"
        >
          {syncing ? t('account.syncing') : t('account.syncNow')}
        </button>
        {result && (
          <p role="status" className="mt-2 text-sm font-medium">
            {result}
          </p>
        )}
        {!!pending && lastError && <p className="mt-1 text-sm break-all text-danger">{t('account.lastError', { error: lastError })}</p>}
        <p className="mt-2 text-sm text-muted">{t('account.offlineNote')}</p>
      </section>

      <Link
        to="/journey/family"
        className="flex min-h-16 items-center justify-between rounded-card bg-emerald p-5 text-lg font-semibold text-soft-white"
      >
        {t('family.title')} <span aria-hidden="true">→</span>
      </Link>

      <button
        type="button"
        onClick={() => void signOut()}
        className="min-h-14 rounded-button border-2 border-emerald px-6 font-semibold text-emerald"
      >
        {t('account.signOut')}
      </button>
      <p className="text-sm text-muted">{t('account.signOutNote')}</p>
    </>
  )
}

function SignedOut() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(undefined)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMsg({ ok: false, text: t('account.err.email') })
    if (mode !== 'forgot' && password.length < 8) return setMsg({ ok: false, text: t('account.err.weak-password') })
    setBusy(true)
    const r = mode === 'in' ? await signIn(email, password) : mode === 'up' ? await signUp(email, password, name) : await sendPasswordReset(email)
    setBusy(false)
    if (!r.ok) return setMsg({ ok: false, text: t(`account.err.${r.code}`, { defaultValue: t('account.err.unknown') }) })
    if (mode === 'forgot') setMsg({ ok: true, text: t('account.resetSent') })
    else if (mode === 'up' && r.needsEmailConfirm) setMsg({ ok: true, text: t('account.confirmEmail') })
  }

  const field = 'mt-1 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg'
  return (
    <>
      <p>{t('account.why')}</p>
      <div role="tablist" className="grid grid-cols-2 gap-2">
        {(['in', 'up'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m)
              setMsg(undefined)
            }}
            className={`min-h-12 rounded-button border-2 font-semibold ${mode === m ? 'border-emerald bg-emerald text-soft-white' : 'border-emerald text-emerald'}`}
          >
            {t(m === 'in' ? 'account.signIn' : 'account.signUp')}
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-card border border-line bg-soft-white p-5">
        {mode === 'forgot' && <h2 className="text-lg font-semibold">{t('account.forgotTitle')}</h2>}
        {mode === 'up' && (
          <div>
            <label htmlFor="a-name" className="font-semibold">
              {t('account.name')}
            </label>
            <input id="a-name" value={name} maxLength={60} autoComplete="name" onChange={(e) => setName(e.target.value)} className={field} />
          </div>
        )}
        <div>
          <label htmlFor="a-email" className="font-semibold">
            {t('account.email')}
          </label>
          <input id="a-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </div>
        {mode !== 'forgot' && (
          <div>
            <label htmlFor="a-pw" className="font-semibold">
              {t('account.password')}
            </label>
            <input
              id="a-pw"
              type="password"
              autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
            />
            {mode === 'up' && <p className="mt-1 text-sm text-muted">{t('account.passwordHint')}</p>}
          </div>
        )}
        {msg && (
          <p role={msg.ok ? 'status' : 'alert'} className={`rounded-card border-2 p-3 font-semibold ${msg.ok ? 'border-emerald text-emerald' : 'border-danger text-danger'}`}>
            {msg.text}
          </p>
        )}
        <button disabled={busy} className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white disabled:opacity-60">
          {busy ? t('account.working') : t(mode === 'in' ? 'account.signIn' : mode === 'up' ? 'account.createAccount' : 'account.sendReset')}
        </button>
        {mode === 'in' && (
          <button type="button" onClick={() => setMode('forgot')} className="min-h-12 font-semibold text-emerald underline">
            {t('account.forgot')}
          </button>
        )}
        {mode === 'forgot' && (
          <button type="button" onClick={() => setMode('in')} className="min-h-12 font-semibold text-emerald underline">
            {t('account.backToSignIn')}
          </button>
        )}
      </form>
      <p className="text-sm text-muted">{t('account.guestKept')}</p>
    </>
  )
}
