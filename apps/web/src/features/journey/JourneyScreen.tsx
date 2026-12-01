import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useChecklist, useFlights, useHotels, useItinerary, useJourney } from '../../data/hooks'
import { formatDate } from '../../shared/format'

/** Journey hub. Every section is optional and shows a helpful empty state. */
export function JourneyScreen() {
  const { t, i18n } = useTranslation()
  const journey = useJourney()
  const flights = useFlights()
  const hotels = useHotels()
  const itinerary = useItinerary()
  const checklist = useChecklist()
  const lang = i18n.language
  const done = checklist?.filter((c) => c.done).length ?? 0
  const total = checklist?.length ?? 0

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('screens.journey')}</h1>

      <Link
        to="/journey/family"
        className="flex min-h-14 items-center justify-between rounded-card border-2 border-emerald bg-soft-white px-5 font-semibold text-emerald"
      >
        {t('family.title')}
        <span aria-hidden="true">→</span>
      </Link>

      <Link
        to="/journey/checklist"
        className="flex min-h-20 items-center justify-between rounded-card bg-emerald p-5 text-soft-white"
      >
        <span>
          <span className="block text-lg font-semibold">{t('checklist.title')}</span>
          <span className="block">{t('checklist.progress', { done, total })}</span>
        </span>
        <span aria-hidden="true" className="text-2xl">
          →
        </span>
      </Link>

      <Section title={t('journey.details.title')} action={{ to: '/journey/details', label: t('journey.details.editShort') }}>
        {journey && (journey.departureDate || journey.returnDate || journey.agencyName || journey.travelType) ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {journey.travelType && <Row k={t('journey.fields.travelType')} v={t(`onboarding.travelType.${journey.travelType}`)} />}
            {journey.party && <Row k={t('journey.fields.party')} v={t(`onboarding.party.${journey.party}`)} />}
            {journey.departureDate && <Row k={t('journey.fields.departureDate')} v={formatDate(journey.departureDate, lang)} />}
            {journey.returnDate && <Row k={t('journey.fields.returnDate')} v={formatDate(journey.returnDate, lang)} />}
            {journey.agencyName && <Row k={t('journey.fields.agencyName')} v={journey.agencyName} />}
            {journey.packageName && <Row k={t('journey.fields.packageName')} v={journey.packageName} />}
            {journey.agencyPhone && (
              <Row
                k={t('journey.fields.agencyPhone')}
                v={
                  <a className="font-semibold text-emerald underline" href={`tel:${journey.agencyPhone.replace(/[^\d+]/g, '')}`}>
                    {journey.agencyPhone}
                  </a>
                }
              />
            )}
          </dl>
        ) : (
          <p className="text-muted">{t('journey.details.empty')}</p>
        )}
      </Section>

      <Section title={t('journey.flights.title')} action={{ to: '/journey/flights/new', label: t('journey.add') }}>
        {flights?.length ? (
          <ul className="flex flex-col gap-2">
            {flights.map((f) => (
              <ItemLink key={f.id} to={`/journey/flights/${f.id}`}>
                <span className="font-semibold">
                  {t(`journey.direction.${f.direction}`)} {f.flightNo && `· ${f.flightNo}`}
                </span>
                <span className="block text-muted">
                  {[f.from && f.to ? `${f.from} → ${f.to}` : f.from || f.to, f.date && formatDate(f.date, lang), f.time]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </ItemLink>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t('journey.flights.empty')}</p>
        )}
      </Section>

      <Section title={t('journey.hotels.title')} action={{ to: '/journey/hotels/new', label: t('journey.add') }}>
        {hotels?.length ? (
          <ul className="flex flex-col gap-2">
            {hotels.map((h) => (
              <ItemLink key={h.id} to={`/journey/hotels/${h.id}`}>
                <span className="font-semibold">
                  {t(`journey.city.${h.city}`)} {h.name && `· ${h.name}`}
                </span>
                <span className="block text-muted">
                  {[h.checkIn && formatDate(h.checkIn, lang), h.checkOut && formatDate(h.checkOut, lang)]
                    .filter(Boolean)
                    .join(' – ')}
                </span>
              </ItemLink>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t('journey.hotels.empty')}</p>
        )}
      </Section>

      <Section title={t('journey.itinerary.title')} action={{ to: '/journey/itinerary/new', label: t('journey.add') }}>
        {itinerary?.length ? (
          <ul className="flex flex-col gap-2">
            {itinerary.map((i) => (
              <ItemLink key={i.id} to={`/journey/itinerary/${i.id}`}>
                <span className="font-semibold">{i.title}</span>
                <span className="block text-muted">
                  {[i.date && formatDate(i.date, lang), i.time, i.location].filter(Boolean).join(' · ')}
                </span>
              </ItemLink>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t('journey.itinerary.empty')}</p>
        )}
      </Section>
    </div>
  )
}

function Section({ title, action, children }: { title: string; action: { to: string; label: string }; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-soft-white p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link
          to={action.to}
          className="inline-flex min-h-12 shrink-0 items-center rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
        >
          {action.label}
        </Link>
      </div>
      {children}
    </section>
  )
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </>
  )
}

function ItemLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <Link to={to} className="block min-h-12 rounded-card border border-line px-4 py-3">
        {children}
      </Link>
    </li>
  )
}
