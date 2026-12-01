import { useEffect, useState, type FormEvent } from 'react'
import { sb } from '../supabase'

type Entry = {
  id?: string
  category: string
  city: string
  name_ms: string
  name_en: string
  phone?: string | null
  address?: string | null
  note_ms?: string | null
  note_en?: string | null
  lat?: number | null
  lng?: number | null
  source: string
  verified_on: string
  status: 'draft' | 'approved'
  sort_order: number
}

const CATS = { emergency: 'Kecemasan', hospital: 'Hospital', clinic: 'Klinik', embassy: 'Kedutaan / konsulat', police: 'Polis', other: 'Lain-lain' }
const CITIES = { saudi: 'Seluruh Arab Saudi', makkah: 'Makkah', madinah: 'Madinah', jeddah: 'Jeddah', malaysia: 'Malaysia', other: 'Lain-lain' }
const blank = (): Entry => ({ category: 'emergency', city: 'saudi', name_ms: '', name_en: '', source: '', verified_on: new Date().toISOString().slice(0, 10), status: 'draft', sort_order: 100 })

/** Emergency directory: every entry needs a source and verification date; only "Diluluskan" is shown in the app. */
export function DirectoryTab() {
  const [rows, setRows] = useState<Entry[]>([])
  const [edit, setEdit] = useState<Entry>()
  const [msg, setMsg] = useState<string>()

  const load = async () => {
    const r = await sb!.from('emergency_entries').select('*').order('sort_order')
    setRows((r.data as Entry[]) ?? [])
  }
  useEffect(() => {
    queueMicrotask(() => void load())
  }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!edit) return
    const { id, ...fields } = edit
    const clean = { ...fields, lat: fields.lat === null || Number.isNaN(fields.lat) ? null : fields.lat, lng: fields.lng === null || Number.isNaN(fields.lng) ? null : fields.lng }
    const r = id ? await sb!.from('emergency_entries').update(clean).eq('id', id) : await sb!.from('emergency_entries').insert(clean)
    if (r.error) return setMsg('Gagal simpan: ' + r.error.message)
    setMsg('Disimpan.')
    setEdit(undefined)
    void load()
  }
  const remove = async (id: string) => {
    if (!confirm('Padam entri ini? Ia akan hilang dari app semua pengguna.')) return
    const r = await sb!.from('emergency_entries').delete().eq('id', id)
    setMsg(r.error ? r.error.message : 'Dipadam.')
    void load()
  }

  if (edit)
    return (
      <form onSubmit={save} className="card grid gap-3 sm:grid-cols-2">
        <h2 className="text-lg font-bold sm:col-span-2">{edit.id ? 'Ubah entri' : 'Entri baharu'}</h2>
        <Select label="Jenis" value={edit.category} options={CATS} onChange={(v) => setEdit({ ...edit, category: v })} />
        <Select label="Kawasan" value={edit.city} options={CITIES} onChange={(v) => setEdit({ ...edit, city: v })} />
        <Text label="Nama (BM) *" value={edit.name_ms} onChange={(v) => setEdit({ ...edit, name_ms: v })} required />
        <Text label="Nama (English) *" value={edit.name_en} onChange={(v) => setEdit({ ...edit, name_en: v })} required />
        <Text label="Telefon" value={edit.phone ?? ''} onChange={(v) => setEdit({ ...edit, phone: v || null })} />
        <Text label="Alamat" value={edit.address ?? ''} onChange={(v) => setEdit({ ...edit, address: v || null })} />
        <Text label="Nota (BM)" value={edit.note_ms ?? ''} onChange={(v) => setEdit({ ...edit, note_ms: v || null })} />
        <Text label="Nota (English)" value={edit.note_en ?? ''} onChange={(v) => setEdit({ ...edit, note_en: v || null })} />
        <Text label="Latitud (pilihan)" value={edit.lat?.toString() ?? ''} onChange={(v) => setEdit({ ...edit, lat: v ? Number(v) : null })} />
        <Text label="Longitud (pilihan)" value={edit.lng?.toString() ?? ''} onChange={(v) => setEdit({ ...edit, lng: v ? Number(v) : null })} />
        <Text label="Sumber maklumat *" value={edit.source} onChange={(v) => setEdit({ ...edit, source: v })} required />
        <div>
          <label htmlFor="vo">Tarikh disahkan *</label>
          <input id="vo" type="date" required className="input" value={edit.verified_on} onChange={(e) => setEdit({ ...edit, verified_on: e.target.value })} />
        </div>
        <Select label="Status" value={edit.status} options={{ draft: 'Draf (tidak dipaparkan)', approved: 'Diluluskan (dipaparkan dalam app)' }} onChange={(v) => setEdit({ ...edit, status: v as Entry['status'] })} />
        <Text label="Susunan (kecil = atas)" value={String(edit.sort_order)} onChange={(v) => setEdit({ ...edit, sort_order: Number(v) || 100 })} />
        <div className="flex gap-2 sm:col-span-2">
          <button className="btn btn-primary">Simpan</button>
          <button type="button" className="btn btn-outline" onClick={() => setEdit(undefined)}>
            Batal
          </button>
        </div>
      </form>
    )

  return (
    <div className="flex flex-col gap-3">
      <div className="card flex flex-wrap items-center justify-between gap-2">
        <p>Hanya entri <b>Diluluskan</b> dipaparkan dalam app, berserta sumber dan tarikh pengesahan. Sahkan setiap nombor sebelum meluluskan.</p>
        <button type="button" className="btn btn-primary" onClick={() => setEdit(blank())}>
          + Entri baharu
        </button>
      </div>
      {msg && <p role="status" className="font-semibold">{msg}</p>}
      {rows.map((r) => (
        <div key={r.id} className="card flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold">
              {r.name_ms} {r.phone && `· ${r.phone}`}
            </p>
            <p className="text-sm text-muted">
              {CATS[r.category as keyof typeof CATS]} · {CITIES[r.city as keyof typeof CITIES]} · {r.status === 'approved' ? 'Diluluskan' : 'Draf'} · disahkan {r.verified_on} · {r.source}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setEdit(r)}>
              Ubah
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void remove(r.id!)}>
              Padam
            </button>
          </div>
        </div>
      ))}
      {!rows.length && <p>Belum ada entri.</p>}
    </div>
  )
}

function Text({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <div>
      <label>{label}</label>
      <input className="input" value={value} required={required} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) {
  return (
    <div>
      <label>{label}</label>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </div>
  )
}
