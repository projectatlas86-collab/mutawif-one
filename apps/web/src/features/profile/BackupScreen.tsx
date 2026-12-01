import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  BackupError,
  MIN_PASSWORD_LENGTH,
  backupFileName,
  collectBackup,
  decryptBackup,
  encryptBackup,
  restoreBackup,
  type BackupPayload,
} from '../../data/backup'

/** Encrypted export / import of everything saved on this phone. */
export function BackupScreen() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-5">
      <Link to="/profile" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.profile')}
      </Link>
      <h1 className="text-2xl font-bold">{t('backup.title')}</h1>
      <p>{t('backup.intro')}</p>
      <ExportCard />
      <ImportCard />
    </div>
  )
}

function ExportCard() {
  const { t } = useTranslation()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < MIN_PASSWORD_LENGTH) return setMsg({ ok: false, text: t('backup.weak', { n: MIN_PASSWORD_LENGTH }) })
    if (pw !== pw2) return setMsg({ ok: false, text: t('backup.mismatch') })
    if (!understood) return setMsg({ ok: false, text: t('backup.mustUnderstand') })
    setBusy(true)
    try {
      const file = await encryptBackup(await collectBackup(), pw)
      const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = backupFileName()
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setMsg({ ok: true, text: t('backup.exported', { file: a.download }) })
      setPw('')
      setPw2('')
    } catch {
      setMsg({ ok: false, text: t('backup.exportFailed') })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-card border border-line bg-soft-white p-5">
      <h2 className="text-lg font-semibold">{t('backup.exportTitle')}</h2>
      <PasswordField id="bk-pw" label={t('backup.password')} value={pw} onChange={setPw} autoComplete="new-password" />
      <PasswordField id="bk-pw2" label={t('backup.password2')} value={pw2} onChange={setPw2} autoComplete="new-password" />
      <label className="flex items-start gap-3 rounded-card border-2 border-gold p-3">
        <input
          type="checkbox"
          checked={understood}
          onChange={(e) => setUnderstood(e.target.checked)}
          className="mt-1 h-6 w-6 shrink-0 accent-emerald"
        />
        <span className="font-medium">{t('backup.warning')}</span>
      </label>
      <Message msg={msg} />
      <button disabled={busy} className="min-h-14 rounded-button bg-emerald px-6 font-semibold text-soft-white disabled:opacity-60">
        {busy ? t('backup.working') : t('backup.exportButton')}
      </button>
    </form>
  )
}

function ImportCard() {
  const { t } = useTranslation()
  const [file, setFile] = useState<File>()
  const [pw, setPw] = useState('')
  const [preview, setPreview] = useState<BackupPayload>()
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [busy, setBusy] = useState(false)

  const open = async (e: FormEvent) => {
    e.preventDefault()
    if (!file) return setMsg({ ok: false, text: t('backup.chooseFile') })
    setBusy(true)
    setMsg(undefined)
    try {
      setPreview(await decryptBackup(await file.text(), pw))
    } catch (err) {
      const code = err instanceof BackupError ? err.code : 'corrupted'
      setMsg({ ok: false, text: t(`backup.err.${code}`) })
    }
    setBusy(false)
  }

  const restore = async () => {
    if (!preview) return
    setBusy(true)
    try {
      const s = await restoreBackup(preview)
      setMsg({ ok: true, text: t('backup.restored', s) })
      setPreview(undefined)
      setPw('')
    } catch {
      setMsg({ ok: false, text: t('backup.restoreFailed') })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={open} className="flex flex-col gap-3 rounded-card border border-line bg-soft-white p-5">
      <h2 className="text-lg font-semibold">{t('backup.importTitle')}</h2>
      <label htmlFor="bk-file" className="font-semibold">
        {t('backup.file')}
      </label>
      <input
        id="bk-file"
        type="file"
        accept="application/json,.json"
        onChange={(e) => {
          setFile(e.target.files?.[0])
          setPreview(undefined)
        }}
        className="min-h-14 rounded-card border-2 border-line p-3"
      />
      <PasswordField id="bk-in-pw" label={t('backup.password')} value={pw} onChange={setPw} autoComplete="current-password" />
      <Message msg={msg} />
      {preview ? (
        <div className="rounded-card border-2 border-emerald p-4">
          <p className="font-semibold">{t('backup.previewTitle', { date: preview.exportedAt.slice(0, 10) })}</p>
          <p className="mt-1 text-sm text-muted">
            {t('backup.previewCounts', {
              flights: preview.data.flights.length,
              hotels: preview.data.hotels.length,
              itinerary: preview.data.itinerary.length,
              contacts: preview.data.contacts.length,
            })}
          </p>
          <p className="mt-2 text-sm">{t('backup.mergeNote')}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void restore()}
            className="mt-3 min-h-14 w-full rounded-button bg-emerald px-6 font-semibold text-soft-white"
          >
            {t('backup.restoreButton')}
          </button>
        </div>
      ) : (
        <button disabled={busy} className="min-h-14 rounded-button border-2 border-emerald px-6 font-semibold text-emerald disabled:opacity-60">
          {busy ? t('backup.working') : t('backup.openButton')}
        </button>
      )}
    </form>
  )
}

function PasswordField(p: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  return (
    <div>
      <label htmlFor={p.id} className="font-semibold">
        {p.label}
      </label>
      <input
        id={p.id}
        type="password"
        value={p.value}
        autoComplete={p.autoComplete}
        onChange={(e) => p.onChange(e.target.value)}
        className="mt-1 min-h-14 w-full rounded-card border-2 border-line px-4 text-lg"
      />
    </div>
  )
}

function Message({ msg }: { msg?: { ok: boolean; text: string } }) {
  if (!msg) return null
  return (
    <p
      role={msg.ok ? 'status' : 'alert'}
      className={`rounded-card border-2 p-3 font-semibold ${msg.ok ? 'border-emerald text-emerald' : 'border-danger text-danger'}`}
    >
      {msg.text}
    </p>
  )
}
