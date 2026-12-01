import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContacts } from '../../data/hooks'
import { HoldButton } from './HoldButton'
import { SosFlow } from './SosFlow'
import { telLink, toInternational, whatsappLink } from './phone'

export function EmergencyScreen() {
  const { t } = useTranslation()
  const contacts = useContacts()
  const [mode, setMode] = useState<'idle' | 'confirm' | 'sos'>('idle')

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-danger">{t('screens.emergency')}</h1>
      <p className="rounded-card border-2 border-danger bg-soft-white p-4 font-medium">{t('emergencyNotice')}</p>

      {mode === 'sos' ? (
        <SosFlow onClose={() => setMode('idle')} />
      ) : mode === 'confirm' ? (
        <div role="alertdialog" aria-labelledby="sos-confirm" className="rounded-card border-2 border-danger bg-soft-white p-5">
          <p id="sos-confirm" className="text-lg font-semibold">
            {t('sos.confirmQuestion')}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('sos')}
              className="min-h-14 rounded-button bg-danger font-semibold text-soft-white"
            >
              {t('sos.confirmYes')}
            </button>
            <button
              type="button"
              onClick={() => setMode('idle')}
              className="min-h-14 rounded-button border-2 border-emerald font-semibold text-emerald"
            >
              {t('sos.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-card bg-soft-white p-5">
          <HoldButton label="SOS" hint={t('sos.holdHint')} onActivate={() => setMode('sos')} />
          <button
            type="button"
            onClick={() => setMode('confirm')}
            className="min-h-12 font-semibold text-emerald underline"
          >
            {t('sos.tapAlternative')}
          </button>
        </section>
      )}

      <section className="rounded-card border border-line bg-soft-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t('contacts.title')}</h2>
          <Link
            to="/emergency/contacts/new"
            className="inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
          >
            {t('journey.add')}
          </Link>
        </div>
        <p className="mb-3 text-sm text-muted">{t('contacts.note')}</p>
        {contacts?.length ? (
          <ul className="flex flex-col gap-3">
            {contacts.map((c) => {
              const intl = toInternational(c.phone)
              return (
                <li key={c.id} className="rounded-card border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link to={`/emergency/contacts/${c.id}`} className="font-semibold underline">
                      {c.name}
                    </Link>
                    <span
                      className={`rounded-button px-3 py-1 text-sm font-semibold ${
                        c.confirmed ? 'bg-emerald text-soft-white' : 'border-2 border-muted text-muted'
                      }`}
                    >
                      {c.confirmed ? t('contacts.userConfirmed') : t('contacts.notConfirmed')}
                    </span>
                  </div>
                  <p className="text-muted">
                    {c.relation && `${c.relation} · `}
                    {intl ?? c.phone}
                  </p>
                  {intl && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <a
                        href={telLink(intl)}
                        className="flex min-h-12 items-center justify-center rounded-button border-2 border-emerald font-semibold text-emerald"
                      >
                        {t('contacts.testCall')}
                      </a>
                      <a
                        href={whatsappLink(intl, t('contacts.testMessage'))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-12 items-center justify-center rounded-button border-2 border-emerald font-semibold text-emerald"
                      >
                        {t('contacts.testWhatsapp')}
                      </a>
                    </div>
                  )}
                  {!intl && <p className="mt-2 text-sm font-semibold text-danger">{t('contacts.badNumber')}</p>}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-muted">{t('contacts.empty')}</p>
        )}
      </section>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('directory.title')}</h2>
        <p className="mt-2">{t('directory.pending')}</p>
      </section>
    </div>
  )
}
