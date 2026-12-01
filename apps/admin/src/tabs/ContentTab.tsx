import { useEffect, useState } from 'react'
import { sb } from '../supabase'
import { BUNDLED_PACK } from '../../../web/src/content/bundled'
import { validatePack } from '../../../web/src/content/validate'
import type { ContentPack, DoaItem, GuideTopic, ReviewStatus, Source } from '../../../web/src/content/types'

type Version = { version: number; status: string; note: string | null; published_at: string; retracted_at: string | null }
const STATUSES: ReviewStatus[] = ['pending', 'draft', 'reviewed', 'approved']
const STATUS_LABEL: Record<ReviewStatus, string> = { pending: 'Akan datang', draft: 'Draf', reviewed: 'Telah disemak', approved: 'Diluluskan' }

/**
 * Guide and Doa content: edit the draft, record review details, publish as a new version,
 * retract a version (Master Instruction 12.3–12.4). Phones download the newest published version.
 */
export function ContentTab() {
  const [pack, setPack] = useState<ContentPack>()
  const [versions, setVersions] = useState<Version[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState<string>()

  const load = async () => {
    const d = await sb!.from('content_draft').select('data').maybeSingle()
    const v = await sb!.from('content_versions').select('version, status, note, published_at, retracted_at').order('version', { ascending: false })
    setVersions((v.data as Version[]) ?? [])
    if (d.data?.data) return setPack(d.data.data as ContentPack)
    const latest = await sb!.from('content_versions').select('data').eq('status', 'published').order('version', { ascending: false }).limit(1)
    setPack((latest.data?.[0]?.data as ContentPack) ?? structuredClone(BUNDLED_PACK))
  }
  useEffect(() => {
    queueMicrotask(() => void load())
  }, [])

  if (!pack) return <p>Memuatkan…</p>

  const errors = validatePack({ ...pack, version: 999 })
  const save = async () => {
    const r = await sb!.rpc('save_content_draft', { p_data: pack })
    setMsg(r.error ? { ok: false, text: 'Gagal simpan: ' + r.error.message } : { ok: true, text: 'Draf disimpan. Belum diterbitkan kepada pengguna.' })
  }
  const publish = async () => {
    if (errors.length) return setMsg({ ok: false, text: 'Betulkan dahulu: ' + errors.join('; ') })
    if (!confirm('Terbitkan kandungan ini kepada semua pengguna?')) return
    const s = await sb!.rpc('save_content_draft', { p_data: pack })
    if (s.error) return setMsg({ ok: false, text: s.error.message })
    const r = await sb!.rpc('publish_content', { p_note: note || null })
    if (r.error) return setMsg({ ok: false, text: 'Tidak diterbitkan: ' + r.error.message })
    setMsg({ ok: true, text: `Versi ${r.data} diterbitkan. Telefon pengguna akan memuat turun bila ada internet.` })
    setNote('')
    void load()
  }
  const retract = async (v: number) => {
    const reason = prompt(`Sebab tarik balik versi ${v}?`)
    if (!reason) return
    const r = await sb!.rpc('retract_content', { p_version: v, p_reason: reason })
    setMsg(r.error ? { ok: false, text: r.error.message } : { ok: true, text: `Versi ${v} ditarik balik. Pengguna kembali ke versi sebelumnya.` })
    void load()
  }

  const setGuide = (i: number, g: GuideTopic) => setPack({ ...pack, guide: pack.guide.map((x, j) => (j === i ? g : x)) })
  const setDoa = (i: number, d: DoaItem) => setPack({ ...pack, doa: pack.doa.map((x, j) => (j === i ? d : x)) })

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-2">
        <p>
          Aliran kerja: <b>Draf → Disemak oleh penyemak bertauliah → Diluluskan Pemilik → Terbit</b>. Item "Diluluskan" mesti ada nama penyemak, tarikh
          semakan, pelulus, tarikh kelulusan dan sekurang-kurangnya satu sumber.
        </p>
        {errors.length > 0 && <p className="text-sm font-semibold text-danger">Masalah sebelum boleh terbit: {errors.join('; ')}</p>}
        {msg && <p role="status" className={`font-semibold ${msg.ok ? 'text-emerald' : 'text-danger'}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void save()} className="btn btn-outline">
            Simpan draf
          </button>
          <input className="input max-w-xs" placeholder="Nota versi (pilihan)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" onClick={() => void publish()} className="btn btn-primary">
            Terbitkan versi baharu
          </button>
        </div>
      </div>

      <h2 className="text-lg font-bold">Panduan ({pack.guide.length} topik)</h2>
      {pack.guide.map((g, i) => (
        <Item key={g.id} title={`${i + 1}. ${g.title.ms}`} status={g.status} open={open === 'g' + g.id} toggle={() => setOpen(open === 'g' + g.id ? undefined : 'g' + g.id)}>
          <Pair label="Tajuk" ms={g.title.ms} en={g.title.en} onChange={(ms, en) => setGuide(i, { ...g, title: { ms, en } })} />
          <Paragraphs label="Isi (BM) — satu perenggan setiap baris kosong" value={g.body.ms} onChange={(ms) => setGuide(i, { ...g, body: { ...g.body, ms } })} />
          <Paragraphs label="Isi (English)" value={g.body.en} onChange={(en) => setGuide(i, { ...g, body: { ...g.body, en } })} />
          <Sources value={g.sources} onChange={(sources) => setGuide(i, { ...g, sources })} />
          <Review status={g.status} review={g.review} onChange={(status, review) => setGuide(i, { ...g, status, review })} />
        </Item>
      ))}

      <h2 className="text-lg font-bold">Doa & Zikir ({pack.doa.length})</h2>
      {pack.doa.map((d, i) => (
        <Item key={d.id} title={`${i + 1}. ${d.title.ms}`} status={d.status} open={open === 'd' + d.id} toggle={() => setOpen(open === 'd' + d.id ? undefined : 'd' + d.id)}>
          <Pair label="Tajuk" ms={d.title.ms} en={d.title.en} onChange={(ms, en) => setDoa(i, { ...d, title: { ms, en } })} />
          <label>Teks Arab</label>
          <textarea dir="rtl" lang="ar" className="input text-2xl" rows={3} value={d.arabic} onChange={(e) => setDoa(i, { ...d, arabic: e.target.value })} />
          <label>Sebutan (transliterasi)</label>
          <textarea className="input" rows={2} value={d.transliteration ?? ''} onChange={(e) => setDoa(i, { ...d, transliteration: e.target.value || undefined })} />
          <Pair label="Maksud" ms={d.translation.ms} en={d.translation.en} long onChange={(ms, en) => setDoa(i, { ...d, translation: { ms, en } })} />
          <Pair label="Bila dibaca" ms={d.context?.ms ?? ''} en={d.context?.en ?? ''} long onChange={(ms, en) => setDoa(i, { ...d, context: ms || en ? { ms, en } : undefined })} />
          <Sources value={d.sources} onChange={(sources) => setDoa(i, { ...d, sources })} />
          <Review status={d.status} review={d.review} onChange={(status, review) => setDoa(i, { ...d, status, review })} />
        </Item>
      ))}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            const title = prompt('Tajuk topik baharu (BM)?')?.trim()
            if (!title) return
            const id = slug(title, pack.guide.map((g) => g.id))
            setPack({ ...pack, guide: [...pack.guide, { id, title: { ms: title, en: title }, body: { ms: [], en: [] }, sources: [], status: 'pending' }] })
            setOpen('g' + id)
          }}
        >
          + Topik panduan
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            const title = prompt('Tajuk doa baharu (BM)?')?.trim()
            if (!title) return
            const id = slug(title, pack.doa.map((d) => d.id))
            setPack({ ...pack, doa: [...pack.doa, { id, title: { ms: title, en: title }, arabic: '', translation: { ms: '', en: '' }, sources: [], status: 'draft' }] })
            setOpen('d' + id)
          }}
        >
          + Doa
        </button>
      </div>

      <h2 className="text-lg font-bold">Versi diterbitkan</h2>
      <div className="card">
        {versions.length ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th>Versi</th>
                <th>Tarikh</th>
                <th>Status</th>
                <th>Nota</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => (
                <tr key={v.version} className="border-t border-line">
                  <td>{v.version}</td>
                  <td>{new Date(v.published_at).toLocaleString('ms-MY')}</td>
                  <td>{v.status === 'published' ? 'Diterbitkan' : 'Ditarik balik'}</td>
                  <td>{v.note}</td>
                  <td>
                    {v.status === 'published' && (
                      <button type="button" onClick={() => void retract(v.version)} className="btn btn-danger my-1">
                        Tarik balik
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Belum ada versi diterbitkan. Telefon menggunakan kandungan terbina dalam app.</p>
        )}
      </div>
    </div>
  )
}

function slug(title: string, taken: string[]) {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'
  let id = base
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`
  return id
}

function Item({ title, status, open, toggle, children }: { title: string; status: ReviewStatus; open: boolean; toggle: () => void; children: React.ReactNode }) {
  return (
    <div className="card">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left font-semibold">
        <span>{title}</span>
        <span className="rounded-full border-2 border-muted px-3 text-sm">{STATUS_LABEL[status]}</span>
      </button>
      {open && <div className="mt-3 flex flex-col gap-2">{children}</div>}
    </div>
  )
}

function Pair({ label, ms, en, long, onChange }: { label: string; ms: string; en: string; long?: boolean; onChange: (ms: string, en: string) => void }) {
  const Tag = long ? 'textarea' : 'input'
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div>
        <label>{label} (BM)</label>
        <Tag className="input" value={ms} onChange={(e) => onChange(e.target.value, en)} />
      </div>
      <div>
        <label>{label} (English)</label>
        <Tag className="input" value={en} onChange={(e) => onChange(ms, e.target.value)} />
      </div>
    </div>
  )
}

function Paragraphs({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join('\n\n'))
  return (
    <div>
      <label>{label}</label>
      <textarea
        className="input"
        rows={8}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean))
        }}
      />
    </div>
  )
}

function Sources({ value, onChange }: { value: Source[]; onChange: (v: Source[]) => void }) {
  const [text, setText] = useState(value.map((s) => (s.reference ? `${s.title} | ${s.reference}` : s.title)).join('\n'))
  return (
    <div>
      <label>Sumber (satu setiap baris: Tajuk | Rujukan)</label>
      <textarea
        className="input"
        rows={3}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          onChange(
            e.target.value
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l) => {
                const [title, reference] = l.split('|').map((x) => x.trim())
                return reference ? { title, reference } : { title }
              }),
          )
        }}
      />
    </div>
  )
}

function Review({ status, review, onChange }: { status: ReviewStatus; review?: GuideTopic['review']; onChange: (s: ReviewStatus, r?: GuideTopic['review']) => void }) {
  const r = review ?? {}
  const set = (k: keyof NonNullable<GuideTopic['review']>, v: string) => onChange(status, { ...r, [k]: v || undefined })
  return (
    <div className="grid gap-2 rounded-xl bg-ivory p-3 sm:grid-cols-2">
      <div>
        <label>Status</label>
        <select className="input" value={status} onChange={(e) => onChange(e.target.value as ReviewStatus, review)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label>Penyemak</label>
        <input className="input" value={r.reviewer ?? ''} onChange={(e) => set('reviewer', e.target.value)} />
      </div>
      <div>
        <label>Tarikh semakan</label>
        <input className="input" type="date" value={r.reviewDate ?? ''} onChange={(e) => set('reviewDate', e.target.value)} />
      </div>
      <div>
        <label>Diluluskan oleh</label>
        <input className="input" value={r.approvedBy ?? ''} onChange={(e) => set('approvedBy', e.target.value)} />
      </div>
      <div>
        <label>Tarikh kelulusan</label>
        <input className="input" type="date" value={r.approvalDate ?? ''} onChange={(e) => set('approvalDate', e.target.value)} />
      </div>
    </div>
  )
}
