import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePlaces } from '../../data/hooks'
import { KEY_PLACES, mapsPointLink, mapsSearchLink, walkingDirectionsLink } from './maps'

/**
 * Explore (P1, first version without in-app map tiles): the user's own saved places plus key
 * places, opened in Google Maps (Master Instruction 5.6 allows launching external navigation).
 */
export function ExploreScreen() {
  const { t, i18n } = useTranslation()
  const places = usePlaces()
  const lang = i18n.language === 'en' ? 'en' : 'ms'

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('screens.explore')}</h1>
      <p className="text-muted">{t('explore.intro')}</p>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{t('explore.myPlaces')}</h2>
          <Link
            to="/explore/places/new"
            className="inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
          >
            {t('journey.add')}
          </Link>
        </div>
        {places?.length ? (
          <ul className="flex flex-col gap-3">
            {places.map((p) => {
              const hasPoint = p.lat !== undefined && p.lng !== undefined
              return (
                <li key={p.id} className="rounded-card border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link to={`/explore/places/${p.id}`} className="font-semibold underline">
                      {p.name}
                    </Link>
                    <span className="rounded-button bg-emerald/10 px-3 py-1 text-sm font-semibold text-emerald">
                      {t(`explore.kind.${p.kind}`)}
                    </span>
                  </div>
                  {p.note && <p className="mt-1">{p.note}</p>}
                  <p className="mt-1 text-sm text-muted">
                    {hasPoint ? t('explore.locationSaved', { m: Math.round(p.accuracy ?? 0) }) : t('explore.noLocation')}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <a
                      href={hasPoint ? mapsPointLink(p.lat!, p.lng!) : mapsSearchLink(p.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 items-center justify-center rounded-button border-2 border-emerald px-2 text-center font-semibold text-emerald"
                    >
                      {t('explore.openMap')}
                    </a>
                    {hasPoint && (
                      <a
                        href={walkingDirectionsLink(p.lat!, p.lng!)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-12 items-center justify-center rounded-button bg-emerald px-2 text-center font-semibold text-soft-white"
                      >
                        {t('explore.walk')}
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-muted">{t('explore.empty')}</p>
        )}
      </section>

      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('explore.keyPlaces')}</h2>
        {(['makkah', 'madinah', 'miqat'] as const).map((city) => (
          <div key={city} className="mt-3">
            <h3 className="font-semibold text-muted">{t(`explore.city.${city}`)}</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {KEY_PLACES.filter((k) => k.city === city).map((k) => (
                <li key={k.id}>
                  <a
                    href={mapsSearchLink(k.query)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-12 items-center justify-between gap-3 rounded-card border border-line px-4 py-2"
                  >
                    <span className="font-medium">{k[lang]}</span>
                    <span aria-hidden="true" className="text-emerald">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-3 text-sm text-muted">{t('explore.needsInternet')}</p>
      </section>
    </div>
  )
}
