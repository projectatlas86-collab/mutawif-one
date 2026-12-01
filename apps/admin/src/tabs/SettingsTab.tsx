import { useEffect, useState } from 'react'
import { sb } from '../supabase'

const KEYS = [
  ['support_whatsapp', 'Nombor WhatsApp sokongan (contoh +60123456789). Kosongkan untuk sembunyikan butang.'],
  ['notice_ms', 'Notis umum (BM) — belum dipaparkan dalam app versi ini'],
  ['notice_en', 'Notis umum (English) — belum dipaparkan dalam app versi ini'],
] as const

export function SettingsTab() {
  const [values, setValues] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<string>()

  useEffect(() => {
    queueMicrotask(async () => {
      const r = await sb!.from('app_config').select('key, value')
      setValues(Object.fromEntries((r.data ?? []).map((x) => [x.key, x.value ?? ''])))
    })
  }, [])

  const save = async (key: string) => {
    const r = await sb!.rpc('set_config_value', { p_key: key, p_value: values[key] ?? '' })
    setMsg(r.error ? 'Gagal: ' + r.error.message : 'Disimpan. App pengguna akan mengambil tetapan ini bila ada internet.')
  }

  return (
    <div className="flex flex-col gap-3">
      {msg && <p role="status" className="font-semibold">{msg}</p>}
      {KEYS.map(([key, label]) => (
        <div key={key} className="card flex flex-col gap-2">
          <label htmlFor={key}>{label}</label>
          <input id={key} className="input" value={values[key] ?? ''} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
          <button type="button" className="btn btn-primary self-start" onClick={() => void save(key)}>
            Simpan
          </button>
        </div>
      ))}
    </div>
  )
}
