import { useEffect, useState } from 'react'
import { sb } from '../supabase'

type Row = { id: number; at: string; actor: string | null; action: string; target: string | null; detail: unknown }

/** Append-only record of every admin change (nobody can edit or delete it). */
export function AuditTab() {
  const [rows, setRows] = useState<Row[]>([])
  useEffect(() => {
    queueMicrotask(async () => {
      const r = await sb!.from('audit_log').select('*').order('id', { ascending: false }).limit(200)
      setRows((r.data as Row[]) ?? [])
    })
  }, [])
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            <th>Masa</th>
            <th>Tindakan</th>
            <th>Sasaran</th>
            <th>Butiran</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-line align-top">
              <td className="pr-2 whitespace-nowrap">{new Date(r.at).toLocaleString('ms-MY')}</td>
              <td className="pr-2">{r.action}</td>
              <td className="pr-2">{r.target}</td>
              <td className="break-all">{r.detail ? JSON.stringify(r.detail) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>Belum ada rekod.</p>}
    </div>
  )
}
