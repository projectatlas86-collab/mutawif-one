import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { setNewPassword } from '../../data/cloud/session'
import { useCloud } from '../../data/cloud/cloudContext'

/** Opened from the password-reset email link (Master Instruction 11.4). */
export function ResetPasswordScreen() {
  const { t } = useTranslation()
  const { session } = useCloud()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return setMsg({ ok: false, text: t('account.err.weak-password') })
    if (pw !== pw2) return setMsg({ ok: false, text: t('backup.mismatch') })
    const r = await setNewPassword(pw)
    setMsg(r.ok ? { ok: true, text: t('account.passwordChanged') } : { ok: false, text: t(`account.err.${r.code}`, { defaultValue: t('account.err.unknown') }) })
  }

  const field = 'mt-1 min-h-14 w-full rounded-card border-2 border-line bg-soft-white px-4 text-lg'
  if (session === undefined) return null
  if (!session)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">{t('account.newPassword')}</h1>
        <p>{t('account.resetLinkInvalid')}</p>
        <Link to="/account" className="font-semibold text-emerald underline">
          {t('account.title')}
        </Link>
      </div>
    )
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('account.newPassword')}</h1>
      <div>
        <label htmlFor="np1" className="font-semibold">
          {t('account.password')}
        </label>
        <input id="np1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor="np2" className="font-semibold">
          {t('backup.password2')}
        </label>
        <input id="np2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={field} />
      </div>
      {msg && (
        <p role={msg.ok ? 'status' : 'alert'} className={`rounded-card border-2 p-3 font-semibold ${msg.ok ? 'border-emerald text-emerald' : 'border-danger text-danger'}`}>
          {msg.text}
        </p>
      )}
      <button className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white">{t('form.save')}</button>
    </form>
  )
}
