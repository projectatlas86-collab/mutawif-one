import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { db, newId, type SosCategory, type SosEvent } from '../../data/db'
import { useContacts } from '../../data/hooks'
import { getPrefs, updatePrefs } from '../../shared/storage/prefs'
import { buildSosMessage, getLocationOnce, type SosLocation } from './sosMessage'
import { telLink, toInternational, whatsappLink } from './phone'
import { FamilySosButton } from './FamilySosButton'

const CATEGORIES: SosCategory[] = ['lost', 'medical', 'assistance', 'documents', 'other']

type ActionState = 'actionRequired' | 'sentConfirmed'

/**
 * SOS after activation: choose type, optional message, optional consented location, then send via
 * WhatsApp / phone / share. Status is truthful: opening WhatsApp or the dialler is "Action required"
 * until the user confirms they actually sent or called (Master Instruction 10.6).
 */
export function SosFlow({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const contacts = useContacts()
  const [step, setStep] = useState<'compose' | 'send'>('compose')
  const [category, setCategory] = useState<SosCategory>('lost')
  const [name, setName] = useState(getPrefs().displayName ?? '')
  const [message, setMessage] = useState('')
  const [shareLocation, setShareLocation] = useState(false)
  const [location, setLocation] = useState<SosLocation>()
  const [locationError, setLocationError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const [eventId] = useState(newId)
  const [actions, setActions] = useState<Record<string, ActionState>>({})

  const prepare = async () => {
    setBusy(true)
    setLocationError(false)
    let loc: SosLocation | undefined
    if (shareLocation) {
      try {
        loc = await getLocationOnce()
      } catch {
        setLocationError(true)
      }
    }
    setLocation(loc)
    if (name.trim()) updatePrefs({ displayName: name })
    const body = buildSosMessage({
      category,
      categoryLabel: t(`sos.cat.${category}`),
      name,
      message,
      location: loc,
      time: new Date(),
      locale: i18n.language === 'en' ? 'en-MY' : 'ms-MY',
      labels: {
        title: t('sos.msg.title'),
        name: t('sos.msg.name'),
        time: t('sos.msg.time'),
        location: t('sos.msg.location'),
        accuracy: t('sos.msg.accuracy'),
        message: t('sos.msg.message'),
        noLocation: t('sos.msg.noLocation'),
      },
    })
    setText(body)
    const event: SosEvent = {
      id: eventId,
      createdAt: new Date().toISOString(),
      category,
      includeLocation: Boolean(loc),
      message: message.trim() || undefined,
      actions: [],
    }
    await db.sosEvents.put(event).catch(() => {})
    setBusy(false)
    setStep('send')
  }

  const record = async (key: string, channel: 'whatsapp' | 'call' | 'share', target?: string) => {
    setActions((a) => ({ ...a, [key]: 'actionRequired' }))
    await db.sosEvents
      .where('id')
      .equals(eventId)
      .modify((e) => {
        e.actions.push({ channel, target, at: new Date().toISOString() })
      })
      .catch(() => {})
  }

  const confirmSent = async (key: string) => {
    setActions((a) => ({ ...a, [key]: 'sentConfirmed' }))
    await db.sosEvents
      .where('id')
      .equals(eventId)
      .modify((e) => {
        const last = [...e.actions].reverse().find((x) => `${x.channel}:${x.target ?? ''}` === key)
        if (last) last.userConfirmedSent = true
      })
      .catch(() => {})
  }

  const share = async () => {
    const key = 'share:'
    if (navigator.share) {
      try {
        await navigator.share({ text })
        await record(key, 'share')
      } catch {
        // user closed the share sheet: nothing was sent
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
      await record(key, 'share')
    }
  }

  if (step === 'compose') {
    return (
      <section aria-labelledby="sos-title" className="flex flex-col gap-4 rounded-card border-2 border-danger bg-soft-white p-5">
        <h2 id="sos-title" className="text-xl font-bold text-danger">
          {t('sos.composeTitle')}
        </h2>
        <fieldset>
          <legend className="font-semibold">{t('sos.whatHappened')}</legend>
          <div className="mt-2 flex flex-col gap-2">
            {CATEGORIES.map((c) => (
              <label
                key={c}
                className={`flex min-h-14 items-center gap-3 rounded-card border-2 px-4 font-medium ${
                  category === c ? 'border-danger bg-danger/10' : 'border-line'
                }`}
              >
                <input
                  type="radio"
                  name="sos-category"
                  checked={category === c}
                  onChange={() => setCategory(c)}
                  className="h-6 w-6 accent-danger"
                />
                {t(`sos.cat.${c}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="sos-name" className="font-semibold">
            {t('sos.yourName')}
          </label>
          <input
            id="sos-name"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 min-h-14 w-full rounded-card border-2 border-line px-4 text-lg"
          />
        </div>
        <div>
          <label htmlFor="sos-message" className="font-semibold">
            {t('sos.optionalMessage')}
          </label>
          <textarea
            id="sos-message"
            value={message}
            maxLength={300}
            rows={2}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('sos.messageHint')}
            className="mt-1 w-full rounded-card border-2 border-line px-4 py-3 text-lg"
          />
        </div>
        <label className="flex min-h-14 items-start gap-3 rounded-card border-2 border-line p-4">
          <input
            type="checkbox"
            checked={shareLocation}
            onChange={(e) => setShareLocation(e.target.checked)}
            className="mt-1 h-6 w-6 shrink-0 accent-danger"
          />
          <span>
            <span className="block font-semibold">{t('sos.includeLocation')}</span>
            <span className="block text-sm text-muted">{t('sos.locationNote')}</span>
          </span>
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void prepare()}
          className="min-h-14 rounded-button bg-danger px-6 text-lg font-semibold text-soft-white disabled:opacity-60"
        >
          {busy ? t('sos.preparing') : t('sos.prepare')}
        </button>
        <button type="button" onClick={onClose} className="min-h-12 font-semibold text-emerald underline">
          {t('sos.cancel')}
        </button>
      </section>
    )
  }

  return (
    <section aria-labelledby="sos-send" className="flex flex-col gap-4 rounded-card border-2 border-danger bg-soft-white p-5">
      <h2 id="sos-send" className="text-xl font-bold text-danger">
        {t('sos.sendTitle')}
      </h2>
      {locationError && (
        <p role="alert" className="rounded-card border-2 border-danger p-3 font-medium">
          {t('sos.locationFailed')}
        </p>
      )}
      {!shareLocation && <p className="text-sm text-muted">{t('sos.noLocationShared')}</p>}
      {location && <p className="text-sm text-muted">{t('sos.locationAccuracy', { m: Math.round(location.accuracy ?? 0) })}</p>}
      <pre className="whitespace-pre-wrap rounded-card bg-ivory p-4 font-sans text-base">{text}</pre>

      <p className="rounded-card border-2 border-gold p-3 text-sm">{t('sos.honestNote')}</p>

      {contacts && contacts.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {contacts.map((c) => {
            const intl = toInternational(c.phone)
            if (!intl) return null
            const wa = `whatsapp:${intl}`
            const call = `call:${intl}`
            return (
              <li key={c.id} className="rounded-card border border-line p-4">
                <p className="font-semibold">
                  {c.name} <span className="font-normal text-muted">({intl})</span>
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={whatsappLink(intl, text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void record(wa, 'whatsapp', intl)}
                    className="flex min-h-12 items-center justify-center rounded-button bg-emerald px-3 font-semibold text-soft-white"
                  >
                    WhatsApp
                  </a>
                  <a
                    href={telLink(intl)}
                    onClick={() => void record(call, 'call', intl)}
                    className="flex min-h-12 items-center justify-center rounded-button border-2 border-emerald px-3 font-semibold text-emerald"
                  >
                    {t('sos.call')}
                  </a>
                </div>
                <ActionStatus state={actions[wa]} onConfirm={() => void confirmSent(wa)} kind="whatsapp" />
                <ActionStatus state={actions[call]} onConfirm={() => void confirmSent(call)} kind="call" />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-muted">{t('sos.noContacts')}</p>
      )}

      <button
        type="button"
        onClick={() => void share()}
        className="min-h-14 rounded-button border-2 border-emerald px-6 font-semibold text-emerald"
      >
        {t('sos.shareOther')}
      </button>
      <ActionStatus state={actions['share:']} onConfirm={() => void confirmSent('share:')} kind="share" />

      <FamilySosButton category={category} message={message.trim() || undefined} location={location} />
      <button type="button" onClick={onClose} className="min-h-14 rounded-button bg-emerald px-6 font-semibold text-soft-white">
        {t('sos.done')}
      </button>
    </section>
  )
}

function ActionStatus({ state, onConfirm, kind }: { state?: ActionState; onConfirm: () => void; kind: 'whatsapp' | 'call' | 'share' }) {
  const { t } = useTranslation()
  if (!state) return null
  if (state === 'sentConfirmed')
    return (
      <p role="status" className="mt-2 font-semibold text-emerald">
        ✓ {t(`sos.status.confirmed.${kind}`)}
      </p>
    )
  return (
    <div role="status" className="mt-2 rounded-card bg-ivory p-3">
      <p className="font-semibold">⚠ {t(`sos.status.actionRequired.${kind}`)}</p>
      <button type="button" onClick={onConfirm} className="mt-2 min-h-12 font-semibold text-emerald underline">
        {t(`sos.status.confirmButton.${kind}`)}
      </button>
    </div>
  )
}
