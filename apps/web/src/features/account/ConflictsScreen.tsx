import { Loading } from '../../shared/components/Loading'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { differences, keepMine, useConflicts, acceptTheirs } from '../../data/cloud/conflicts'

/** Lets the user choose when the same item was changed in two places (Master Instruction 8.6). */
export function ConflictsScreen() {
  const { t } = useTranslation()
  const conflicts = useConflicts()
  if (conflicts === undefined) return <Loading />

  return (
    <div className="flex flex-col gap-5">
      <Link to="/account" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('account.title')}
      </Link>
      <h1 className="text-2xl font-bold">{t('conflicts.title')}</h1>
      <p>{t('conflicts.intro')}</p>
      {conflicts.length === 0 && <p className="rounded-card border border-line bg-soft-white p-5">{t('conflicts.none')}</p>}
      {conflicts.map((c) => {
        const diff = differences(c)
        const label =
          (c.local?.flightNo as string) || (c.local?.name as string) || (c.local?.title as string) || (c.local?.text as string) || ''
        return (
          <section key={c.seq} className="flex flex-col gap-3 rounded-card border-2 border-danger bg-soft-white p-5">
            <h2 className="text-lg font-semibold">
              {t(`conflicts.table.${c.table}`, { defaultValue: c.table })}
              {label && ` — ${label}`}
            </h2>
            {diff.length ? (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className="py-1 pr-2">{t('conflicts.field')}</th>
                    <th className="py-1 pr-2">{t('conflicts.mine')}</th>
                    <th className="py-1">{t('conflicts.theirs')}</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.map((d) => (
                    <tr key={d.field} className="border-t border-line align-top">
                      <td className="py-1 pr-2 text-muted">{d.field}</td>
                      <td className="py-1 pr-2 font-medium break-words">{fmt(d.mine)}</td>
                      <td className="py-1 font-medium break-words">{fmt(d.theirs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-muted">{t('conflicts.same')}</p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void keepMine(c)}
                className="min-h-12 rounded-button bg-emerald px-4 font-semibold text-soft-white"
              >
                {t('conflicts.keepMine')}
              </button>
              <button
                type="button"
                onClick={() => void acceptTheirs(c)}
                className="min-h-12 rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
              >
                {t('conflicts.acceptTheirs')}
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}

function fmt(v: unknown) {
  if (v === undefined || v === null || v === '') return '—'
  if (typeof v === 'boolean') return v ? '✓' : '✗'
  return String(v)
}
