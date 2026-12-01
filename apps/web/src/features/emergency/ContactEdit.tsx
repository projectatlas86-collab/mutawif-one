import { Loading } from '../../shared/components/Loading'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db, type EmergencyContact } from '../../data/db'
import { removeRecord, saveRecord } from '../../data/repository'
import { toInternational } from './phone'

/** Add or edit an emergency contact. The user confirms the number themselves (no OTP). */
export function ContactEdit() {
  const { id = 'new' } = useParams()
  const isNew = id === 'new'
  const existing = useLiveQuery(
    async (): Promise<EmergencyContact | null> => (isNew ? null : ((await db.contacts.get(id)) ?? null)),
    [id],
  )
  if (existing === undefined) return <Loading />
  return <ContactForm key={id} existing={existing} />
}

function ContactForm({ existing }: { existing: EmergencyContact | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [name, setName] = useState(existing?.name ?? '')
  const [phone, setPhone] = useState(existing?.phone ?? '')
  const [relation, setRelation] = useState(existing?.relation ?? '')
  const [confirmed, setConfirmed] = useState(existing?.confirmed ?? false)
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const intl = toInternational(phone)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError(t('form.required', { field: t('contacts.name') }))
    if (!intl) return setError(t('contacts.badNumber'))
    try {
      // Editing the number clears the confirmation (see onChange), so it must be ticked again.
      const isConfirmed = confirmed && Boolean(intl)
      const keepOldDate = existing?.confirmed && existing.phone === phone.trim()
      await saveRecord<EmergencyContact>('contacts', {
        id: existing?.id,
        name: name.trim().slice(0, 60),
        phone: phone.trim(),
        relation: relation.trim().slice(0, 40) || undefined,
        confirmed: isConfirmed,
        confirmedAt: isConfirmed ? (keepOldDate ? existing?.confirmedAt : new Date().toISOString()) : undefined,
      })
      navigate('/emergency')
    } catch {
      setError(t('form.saveFailed'))
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{existing ? t('contacts.edit') : t('contacts.add')}</h1>
      <p className="text-sm text-muted">{t('contacts.note')}</p>

      <div>
        <label htmlFor="c-name" className="font-semibold">
          {t('contacts.name')} *
        </label>
        <input
          id="c-name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg"
        />
      </div>
      <div>
        <label htmlFor="c-phone" className="font-semibold">
          {t('contacts.phone')} *
        </label>
        <input
          id="c-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value)
            if (existing && e.target.value !== existing.phone) {
              setConfirmed(false)
            }
          }}
          aria-describedby="c-phone-hint"
          className="mt-1 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg"
        />
        <p id="c-phone-hint" className="mt-1 text-sm text-muted">
          {phone.trim() ? (intl ? t('contacts.willDial', { number: intl }) : t('contacts.badNumber')) : t('contacts.phoneHint')}
        </p>
      </div>
      <div>
        <label htmlFor="c-rel" className="font-semibold">
          {t('contacts.relation')}
        </label>
        <input
          id="c-rel"
          value={relation}
          maxLength={40}
          onChange={(e) => setRelation(e.target.value)}
          className="mt-1 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg"
        />
      </div>
      <label className="flex min-h-14 items-start gap-3 rounded-card border border-line bg-soft-white p-4">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={!intl}
          onChange={(e) => {
            setConfirmed(e.target.checked)
          }}
          className="mt-1 h-6 w-6 shrink-0 accent-emerald"
        />
        <span>
          <span className="block font-semibold">{t('contacts.confirmBox', { number: intl ?? '—' })}</span>
          <span className="block text-sm text-muted">{t('contacts.confirmNote')}</span>
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-card border-2 border-danger bg-soft-white p-3 font-semibold text-danger">
          {error}
        </p>
      )}

      <button type="submit" className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white">
        {t('form.save')}
      </button>
      <button
        type="button"
        onClick={() => navigate('/emergency')}
        className="min-h-14 rounded-button border-2 border-emerald px-6 text-lg font-semibold text-emerald"
      >
        {t('form.cancel')}
      </button>
      {existing &&
        (confirmDelete ? (
          <div role="alertdialog" aria-labelledby="c-del" className="rounded-card border-2 border-danger p-4">
            <p id="c-del" className="font-semibold">
              {t('form.deleteConfirm')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void removeRecord('contacts', existing.id).then(() => navigate('/emergency'))}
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
          <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-12 font-semibold text-danger underline">
            {t('form.delete')}
          </button>
        ))}
    </form>
  )
}
