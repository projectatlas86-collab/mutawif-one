import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

export type FieldDef = {
  name: string
  labelKey: string
  type: 'text' | 'date' | 'time' | 'tel' | 'textarea' | 'select'
  options?: { value: string; labelKey: string }[]
  required?: boolean
  autoComplete?: string
}

type Props = {
  titleKey: string
  fields: FieldDef[]
  initial: Record<string, string | undefined>
  onSave: (values: Record<string, string | undefined>) => Promise<void>
  onCancel: () => void
  onDelete?: () => Promise<void>
  noteKey?: string
}

/** Simple, large-target form used for flights, hotels, itinerary and journey details. */
export function RecordForm({ titleKey, fields, initial, onSave, onCancel, onDelete, noteKey }: Props) {
  const { t } = useTranslation()
  const [values, setValues] = useState(initial)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const missing = fields.find((f) => f.required && !values[f.name]?.trim())
    if (missing) {
      setError(t('form.required', { field: t(missing.labelKey) }))
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      const cleaned = Object.fromEntries(
        Object.entries(values).map(([k, v]) => [k, v?.trim() ? v.trim() : undefined]),
      )
      await onSave(cleaned)
    } catch {
      setError(t('form.saveFailed'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t(titleKey)}</h1>
      {noteKey && <p className="text-muted">{t(noteKey)}</p>}
      <p className="text-sm text-muted">{t('form.allOptional')}</p>

      {fields.map((f) => {
        const id = `field-${f.name}`
        const common = {
          id,
          name: f.name,
          value: values[f.name] ?? '',
          onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.name]: e.target.value }),
          className: 'mt-1 w-full rounded-card border-2 border-line bg-soft-white px-4 text-lg',
        }
        return (
          <div key={f.name}>
            <label htmlFor={id} className="block font-semibold">
              {t(f.labelKey)}
              {f.required && <span aria-hidden="true"> *</span>}
            </label>
            {f.type === 'textarea' ? (
              <textarea {...common} rows={3} className={`${common.className} py-3`} />
            ) : f.type === 'select' ? (
              <select {...common} className={`${common.className} min-h-14`}>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t(o.labelKey)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                {...common}
                type={f.type}
                autoComplete={f.autoComplete ?? 'off'}
                required={f.required}
                className={`${common.className} min-h-14`}
              />
            )}
          </div>
        )
      })}

      {error && (
        <p role="alert" className="rounded-card border-2 border-danger bg-soft-white p-3 font-semibold text-danger">
          {error}
        </p>
      )}

      <div className="mt-2 flex flex-col gap-3">
        <button
          type="submit"
          disabled={busy}
          className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white disabled:opacity-60"
        >
          {t('form.save')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-14 rounded-button border-2 border-emerald px-6 text-lg font-semibold text-emerald"
        >
          {t('form.cancel')}
        </button>
        {onDelete &&
          (confirmDelete ? (
            <div role="alertdialog" aria-labelledby="del-q" className="rounded-card border-2 border-danger p-4">
              <p id="del-q" className="font-semibold">
                {t('form.deleteConfirm')}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  className="min-h-12 rounded-button bg-danger font-semibold text-soft-white"
                >
                  {t('form.deleteYes')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-12 rounded-button border-2 border-emerald font-semibold text-emerald"
                >
                  {t('form.deleteNo')}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-12 font-semibold text-danger underline"
            >
              {t('form.delete')}
            </button>
          ))}
      </div>
    </form>
  )
}
