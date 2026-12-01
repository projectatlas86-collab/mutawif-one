import { useEffect, useState } from 'react'
import { sb } from '../supabase'

type Row = { id: string; category: string; message: string; contact: string | null; app_version: string | null; status: string; admin_note: string | null; created_at: string; user_id: string | null }
const CAT: Record<string, string> = { bug: 'Masalah', feature: 'Cadangan', incorrect: 'Maklumat salah', general: 'Umum' }
const ST: Record<string, string> = { new: 'Baharu', in_progress: 'Sedang diuruskan', done: 'Selesai' }

export function FeedbackTab() {
  const [rows, setRows] = useState<Row[]>([])
  const [filter, setFilter] = useState('all')

  const load = async () => {
    const r = await sb!.from('feedback').select('*').order('created_at', { ascending: false }).limit(200)
    setRows((r.data as Row[]) ?? [])
  }
  useEffect(() => {
    queueMicrotask(() => void load())
  }, [])

  const update = async (id: string, patch: Partial<Row>) => {
    await sb!.from('feedback').update(patch).eq('id', id)
    void load()
  }

  const shown = rows.filter((r) => filter === 'all' || r.status === filter)
  return (
    <div className="flex flex-col gap-3">
      <div className="card flex flex-wrap gap-2">
        {['all', 'new', 'in_progress', 'done'].map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`btn ${filter === f ? 'btn-primary' : 'btn-outline'}`}>
            {f === 'all' ? 'Semua' : ST[f]} ({f === 'all' ? rows.length : rows.filter((r) => r.status === f).length})
          </button>
        ))}
      </div>
      {shown.map((r) => (
        <div key={r.id} className="card flex flex-col gap-2">
          <p className="text-sm text-muted">
            {new Date(r.created_at).toLocaleString('ms-MY')} · {CAT[r.category]} · {r.user_id ? 'pengguna berdaftar' : 'tetamu'} · app {r.app_version ?? '?'}
          </p>
          <p className="whitespace-pre-wrap">{r.message}</p>
          {r.contact && <p className="text-sm">Hubungi: {r.contact}</p>}
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor={'s' + r.id}>Status</label>
              <select id={'s' + r.id} className="input" value={r.status} onChange={(e) => void update(r.id, { status: e.target.value })}>
                {Object.entries(ST).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-60 flex-1">
              <label htmlFor={'n' + r.id}>Nota dalaman</label>
              <input
                id={'n' + r.id}
                className="input"
                defaultValue={r.admin_note ?? ''}
                onBlur={(e) => e.target.value !== (r.admin_note ?? '') && void update(r.id, { admin_note: e.target.value || null })}
              />
            </div>
          </div>
        </div>
      ))}
      {!shown.length && <p>Tiada maklum balas.</p>}
    </div>
  )
}
