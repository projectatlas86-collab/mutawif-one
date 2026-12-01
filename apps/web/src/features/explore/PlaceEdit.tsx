import { Loading } from '../../shared/components/Loading'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db, type SavedPlace } from '../../data/db'
import { removeRecord, saveRecord } from '../../data/repository'
import { getLocationOnce, type SosLocation } from '../emergency/sosMessage'

const KINDS: SavedPlace['kind'][] = ['hotel', 'meeting', 'gate', 'other']

export function PlaceEdit() {
  const { id = 'new' } = useParams()
  const isNew = id === 'new'
  const existing = useLiveQuery(
    async (): Promise<SavedPlace | null> => (isNew ? null : ((await db.places.get(id)) ?? null)),
    [id],
  )
  if (existing === undefined) return <Loading />
  return <PlaceForm key={id} existing={existing} />
}

/** Add or edit a saved place. Location is saved only when the user taps the button. */
function PlaceForm({ existing }: { existing: SavedPlace | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [name, setName] = useState(existing?.name ?? '')
  const [kind, setKind] = useState<SavedPlace['kind']>(existing?.kind ?? 'hotel')
  const [note, setNote] = useState(existing?.note ?? '')
  const [point, setPoint] = useState<SosLocation | undefined>(
    existing?.lat !== undefined && existing?.lng !== undefined
      ? { lat: existing.lat, lng: existing.lng, accuracy: existing.accuracy }
      : undefined,
  )
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const capture = async () => {
    setLocating(true)
    setError(undefined)
    try {
      setPoint(await getLocationOnce())
    } catch {
      setError(t('explore.locationFailed'))
    }
    setLocating(false)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError(t('form.required', { field: t('explore.name') }))
    try {
      await saveRecord<SavedPlace>('places', {
        id: existing?.id,
        name: name.trim().slice(0, 80),
        kind,
        note: note.trim().slice(0, 300) || undefined,
        lat: point?.lat,
        lng: point?.lng,
        accuracy: point?.accuracy,
      })
      navigate('/explore')
    } catch {
      setError(t('form.saveFailed'))
    }
  }

  const field = 'mt-1 min-h-14 w-full rounded-card border border-line bg-soft-white px-4 text-lg'
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{existing ? t('explore.edit') : t('explore.add')}</h1>
      <div>
        <label htmlFor="p-name" className="font-semibold">
          {t('explore.name')} *
        </label>
        <input id="p-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor="p-kind" className="font-semibold">
          {t('explore.type')}
        </label>
        <select id="p-kind" value={kind} onChange={(e) => setKind(e.target.value as SavedPlace['kind'])} className={field}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`explore.kind.${k}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="p-note" className="font-semibold">
          {t('explore.note')}
        </label>
        <textarea
          id="p-note"
          rows={2}
          value={note}
          maxLength={300}
          placeholder={t('explore.noteHint')}
          onChange={(e) => setNote(e.target.value)}
          className={`${field} py-3`}
        />
      </div>

      <div className="rounded-card border border-line bg-soft-white p-4">
        <p className="font-semibold">{t('explore.locationTitle')}</p>
        <p className="mt-1 text-sm text-muted">{t('explore.locationNote')}</p>
        {point ? (
          <p className="mt-2 font-medium text-emerald">✓ {t('explore.locationSaved', { m: Math.round(point.accuracy ?? 0) })}</p>
        ) : (
          <p className="mt-2 text-muted">{t('explore.noLocation')}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={() => void capture()}
            className="min-h-12 rounded-button border-2 border-emerald px-4 font-semibold text-emerald disabled:opacity-60"
          >
            {locating ? t('explore.locating') : t('explore.useHere')}
          </button>
          {point && (
            <button type="button" onClick={() => setPoint(undefined)} className="min-h-12 px-2 font-semibold text-danger underline">
              {t('explore.removeLocation')}
            </button>
          )}
        </div>
      </div>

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
        onClick={() => navigate('/explore')}
        className="min-h-14 rounded-button border-2 border-emerald px-6 text-lg font-semibold text-emerald"
      >
        {t('form.cancel')}
      </button>
      {existing &&
        (confirmDelete ? (
          <div role="alertdialog" aria-labelledby="p-del" className="rounded-card border-2 border-danger p-4">
            <p id="p-del" className="font-semibold">
              {t('form.deleteConfirm')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void removeRecord('places', existing.id).then(() => navigate('/explore'))}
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
