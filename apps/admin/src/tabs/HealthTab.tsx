import { useEffect, useState } from 'react'
import { sb } from '../supabase'

type Health = { accounts: number; journeys: number; records: number; feedback_new: number; sos_24h: number; sharing_now: number; database_bytes: number }
const FREE_DB_BYTES = 500 * 1024 * 1024 // Supabase Free plan database size (checked 1 Dec 2026)
const FREE_MAU = 50_000

/** Simple numbers to watch free-tier limits (Master Instruction 3.5). No personal data shown. */
export function HealthTab() {
  const [h, setH] = useState<Health>()
  const [err, setErr] = useState<string>()
  useEffect(() => {
    queueMicrotask(async () => {
      const r = await sb!.rpc('admin_health')
      if (r.error) setErr(r.error.message)
      else setH(r.data as Health)
    })
  }, [])
  if (err) return <p className="text-danger">{err}</p>
  if (!h) return <p>Memuatkan…</p>
  const dbPct = (h.database_bytes / FREE_DB_BYTES) * 100
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Stat label="Akaun berdaftar" value={h.accounts} note={`Had percuma ${FREE_MAU.toLocaleString()} pengguna aktif sebulan`} />
      <Stat label="Perjalanan dalam awan" value={h.journeys} />
      <Stat label="Rekod perjalanan" value={h.records} />
      <Stat label="Maklum balas baharu" value={h.feedback_new} />
      <Stat label="SOS dalam 24 jam" value={h.sos_24h} />
      <Stat label="Sedang berkongsi lokasi" value={h.sharing_now} />
      <div className={`card sm:col-span-2 ${dbPct >= 70 ? 'border-2 border-danger' : ''}`}>
        <p className="font-semibold">Saiz pangkalan data</p>
        <p className="text-2xl font-bold">
          {(h.database_bytes / 1024 / 1024).toFixed(1)} MB / 500 MB ({dbPct.toFixed(1)}%)
        </p>
        {dbPct >= 70 && <p className="font-semibold text-danger">Amaran: melebihi 70% had percuma. Bincang sebelum mencapai had.</p>}
      </div>
    </div>
  )
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="card">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-bold">{value.toLocaleString()}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  )
}
