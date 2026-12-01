import { Loading } from '../../shared/components/Loading'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useChecklist } from '../../data/hooks'
import { LOCAL_JOURNEY_ID, type ChecklistCategory, type ChecklistItem } from '../../data/db'
import { removeRecord, saveRecord, toggleChecklistItem } from '../../data/repository'
import { CHECKLIST_CATEGORIES } from '../../data/defaultChecklist'

/** Preparation checklists, saved on the device and usable offline. */
export function ChecklistScreen() {
  const { t } = useTranslation()
  const items = useChecklist()
  const [category, setCategory] = useState<ChecklistCategory>('documents')
  if (items === undefined) return <Loading />

  const inCat = items.filter((i) => i.category === category)
  const done = items.filter((i) => i.done).length
  const pct = items.length ? Math.round((done / items.length) * 100) : 0

  return (
    <div className="flex flex-col gap-5">
      <Link to="/journey" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.journey')}
      </Link>
      <h1 className="text-2xl font-bold">{t('checklist.title')}</h1>

      <div>
        <p className="font-semibold">{t('checklist.progress', { done, total: items.length })}</p>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('checklist.readiness')}
          className="mt-2 h-3 overflow-hidden rounded-button bg-line"
        >
          <div className="h-full bg-emerald" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div role="tablist" aria-label={t('checklist.categories')} className="grid grid-cols-2 gap-2">
        {CHECKLIST_CATEGORIES.map((c) => {
          const cat = items.filter((i) => i.category === c)
          return (
            <button
              key={c}
              role="tab"
              type="button"
              aria-selected={category === c}
              onClick={() => setCategory(c)}
              className={`min-h-12 rounded-button border-2 px-3 font-semibold ${
                category === c ? 'border-emerald bg-emerald text-soft-white' : 'border-emerald text-emerald'
              }`}
            >
              {t(`checklist.cat.${c}`)} ({cat.filter((i) => i.done).length}/{cat.length})
            </button>
          )
        })}
      </div>

      {category === 'ihram' && <p className="text-sm text-muted">{t('checklist.ihramNote')}</p>}
      {category === 'documents' && <p className="text-sm text-muted">{t('checklist.documentsNote')}</p>}

      <ul className="flex flex-col gap-2" role="tabpanel">
        {inCat.map((item) => (
          <Row key={item.id} item={item} />
        ))}
        {inCat.length === 0 && <li className="text-muted">{t('checklist.emptyCategory')}</li>}
      </ul>

      <AddItem category={category} nextOrder={items.length} />
    </div>
  )
}

function Row({ item }: { item: ChecklistItem }) {
  const { t } = useTranslation()
  const label = item.textKey ? t(`checklist.items.${item.textKey}`) : (item.text ?? '')
  // Show the tick at once; the phone saves in the background (slow phones felt laggy otherwise).
  // If saving fails, the box goes back to what is really saved.
  const [pending, setPending] = useState<{ value: boolean; version: number } | null>(null)
  const checked = pending && pending.version === item.version ? pending.value : item.done
  const toggle = () => {
    setPending({ value: !checked, version: item.version })
    void toggleChecklistItem({ ...item, done: checked }).catch(() => setPending(null))
  }
  return (
    <li className="flex items-center gap-2 rounded-card border border-line bg-soft-white">
      <label className="flex min-h-14 flex-1 cursor-pointer items-center gap-3 px-4 py-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={toggle}
          className="h-7 w-7 shrink-0 accent-emerald"
        />
        <span className={checked ? 'text-muted line-through' : ''}>{label}</span>
      </label>
      {!item.textKey && (
        <button
          type="button"
          onClick={() => void removeRecord('checklist', item.id).catch(() => {})}
          aria-label={t('checklist.removeItem', { item: label })}
          className="min-h-12 min-w-12 font-bold text-danger"
        >
          ✕
        </button>
      )}
    </li>
  )
}

function AddItem({ category, nextOrder }: { category: ChecklistCategory; nextOrder: number }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    try {
      await saveRecord<ChecklistItem>('checklist', {
        journeyId: LOCAL_JOURNEY_ID,
        category,
        text: value.slice(0, 200),
        done: false,
        order: nextOrder,
      })
      setText('')
    } catch {
      // Shown by the storage banner.
    }
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <label htmlFor="new-item" className="sr-only">
        {t('checklist.addLabel')}
      </label>
      <input
        id="new-item"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('checklist.addPlaceholder')}
        maxLength={200}
        className="min-h-14 min-w-0 flex-1 rounded-card border border-line bg-soft-white px-4 text-lg"
      />
      <button type="submit" className="min-h-14 shrink-0 rounded-button bg-emerald px-5 font-semibold text-soft-white">
        {t('checklist.add')}
      </button>
    </form>
  )
}
