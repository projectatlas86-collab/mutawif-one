import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useChecklist, useContacts, useFlights, useHotels, useItinerary, useJourney, usePlaces } from '../../data/hooks'
import { formatDate } from '../../shared/format'
import { toInternational } from '../emergency/phone'

/**
 * Human-readable journey summary (Master Instruction 11.2 "PDF"). Uses the phone's own
 * "Print → Save as PDF", which works offline. This is for reading, not for restoring data.
 */
export function SummaryScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const journey = useJourney()
  const flights = useFlights() ?? []
  const hotels = useHotels() ?? []
  const itinerary = useItinerary() ?? []
  const checklist = useChecklist() ?? []
  const contacts = useContacts() ?? []
  const places = usePlaces() ?? []
  const pendingItems = checklist.filter((c) => !c.done)
  const d = (v?: string) => (v ? formatDate(v, lang) : '')
  const [today] = useState(() => new Date().toISOString().slice(0, 10))

  return (
    <div className="flex flex-col gap-5">
      <Link to="/profile" className="min-h-12 self-start py-3 font-semibold text-emerald print:hidden">
        ← {t('screens.profile')}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('summary.title')}</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-12 rounded-button bg-emerald px-5 font-semibold text-soft-white print:hidden"
        >
          {t('summary.print')}
        </button>
      </div>
      <p className="text-sm text-muted print:hidden">{t('summary.howTo')}</p>
      <p className="text-sm text-muted">{t('summary.generated', { date: formatDate(today, lang) })}</p>

      <Block title={t('journey.details.title')}>
        <Rows
          rows={[
            [t('journey.fields.travelType'), journey?.travelType && t(`onboarding.travelType.${journey.travelType}`)],
            [t('journey.fields.party'), journey?.party && t(`onboarding.party.${journey.party}`)],
            [t('journey.fields.departureDate'), d(journey?.departureDate)],
            [t('journey.fields.returnDate'), d(journey?.returnDate)],
            [t('journey.fields.agencyName'), journey?.agencyName],
            [t('journey.fields.packageName'), journey?.packageName],
            [t('journey.fields.agencyPhone'), journey?.agencyPhone],
          ]}
        />
      </Block>

      <Block title={t('journey.flights.title')}>
        {flights.length ? (
          flights.map((f) => (
            <p key={f.id}>
              <strong>{t(`journey.direction.${f.direction}`)}</strong>{' '}
              {[f.airline, f.flightNo, f.from && f.to ? `${f.from} → ${f.to}` : f.from || f.to, d(f.date), f.time].filter(Boolean).join(' · ')}
            </p>
          ))
        ) : (
          <Empty />
        )}
      </Block>

      <Block title={t('journey.hotels.title')}>
        {hotels.length ? (
          hotels.map((h) => (
            <div key={h.id}>
              <p>
                <strong>{t(`journey.city.${h.city}`)}</strong> {h.name}
              </p>
              <p className="text-sm">{[h.address, h.phone, [d(h.checkIn), d(h.checkOut)].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')}</p>
            </div>
          ))
        ) : (
          <Empty />
        )}
      </Block>

      <Block title={t('journey.itinerary.title')}>
        {itinerary.length ? (
          itinerary.map((i) => (
            <p key={i.id}>
              {[d(i.date), i.time].filter(Boolean).join(' ')} — <strong>{i.title}</strong> {i.location && `(${i.location})`}
            </p>
          ))
        ) : (
          <Empty />
        )}
      </Block>

      <Block title={t('contacts.title')}>
        {contacts.length ? (
          contacts.map((c) => (
            <p key={c.id}>
              <strong>{c.name}</strong> {c.relation && `(${c.relation})`} — {toInternational(c.phone) ?? c.phone}
            </p>
          ))
        ) : (
          <Empty />
        )}
      </Block>

      <Block title={t('explore.myPlaces')}>
        {places.length ? (
          places.map((p) => (
            <p key={p.id}>
              <strong>{p.name}</strong> ({t(`explore.kind.${p.kind}`)}){p.note && ` — ${p.note}`}
              {p.lat !== undefined && p.lng !== undefined && ` · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`}
            </p>
          ))
        ) : (
          <Empty />
        )}
      </Block>

      <Block title={t('summary.checklistLeft', { n: pendingItems.length, total: checklist.length })}>
        {pendingItems.length ? (
          <ul className="list-disc pl-5">
            {pendingItems.map((c) => (
              <li key={c.id}>{c.textKey ? t(`checklist.items.${c.textKey}`) : c.text}</li>
            ))}
          </ul>
        ) : (
          <p>{t('summary.allDone')}</p>
        )}
      </Block>

      <p className="text-sm text-muted">{t('summary.notBackup')}</p>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 rounded-card border border-line bg-soft-white p-5 print:break-inside-avoid print:rounded-none print:border-0 print:p-0">
      <h2 className="mb-1 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Rows({ rows }: { rows: [string, string | undefined | false][] }) {
  const { t } = useTranslation()
  const filled = rows.filter(([, v]) => v)
  if (!filled.length) return <p className="text-muted">{t('summary.none')}</p>
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {filled.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Empty() {
  const { t } = useTranslation()
  return <p className="text-muted">{t('summary.none')}</p>
}
