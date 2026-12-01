import { useTranslation } from 'react-i18next'
import { useEmergencyDirectory, type EmergencyEntry } from '../../content/remote'
import { formatDate } from '../../shared/format'
import { mapsPointLink } from '../explore/maps'
import { telLink } from './phone'

const CITY_ORDER: EmergencyEntry['city'][] = ['saudi', 'makkah', 'madinah', 'jeddah', 'malaysia', 'other']

/** Owner-verified emergency directory (Master Instruction 5.8, 10.10): source and verification date shown. */
export function EmergencyDirectory() {
  const { t, i18n } = useTranslation()
  const dir = useEmergencyDirectory()
  const lang = i18n.language === 'en' ? 'en' : 'ms'

  return (
    <section className="rounded-card border border-line bg-soft-white p-5">
      <h2 className="text-lg font-semibold">{t('directory.title')}</h2>
      {!dir?.entries.length ? (
        <p className="mt-2">{t('directory.pending')}</p>
      ) : (
        <>
          {CITY_ORDER.map((city) => {
            const items = dir.entries.filter((e) => e.city === city)
            if (!items.length) return null
            return (
              <div key={city} className="mt-4">
                <h3 className="font-semibold text-muted">{t(`directory.city.${city}`)}</h3>
                <ul className="mt-2 flex flex-col gap-2">
                  {items.map((e) => {
                    const phone = e.phone?.replace(/[^\d+]/g, '')
                    return (
                      <li key={e.id} className="rounded-card border border-line p-3">
                        <p className="font-semibold">{lang === 'en' ? e.name_en : e.name_ms}</p>
                        <p className="text-sm text-muted">{t(`directory.cat.${e.category}`)}</p>
                        {(lang === 'en' ? e.note_en : e.note_ms) && <p className="mt-1 text-sm">{lang === 'en' ? e.note_en : e.note_ms}</p>}
                        {e.address && <p className="mt-1 text-sm">{e.address}</p>}
                        <div className="mt-2 flex flex-wrap gap-2">
                          {phone && (
                            <a href={telLink(phone)} className="inline-flex min-h-12 items-center rounded-button bg-danger px-4 font-semibold text-soft-white">
                              📞 {e.phone}
                            </a>
                          )}
                          {e.lat != null && e.lng != null && (
                            <a
                              href={mapsPointLink(e.lat, e.lng)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-12 items-center rounded-button border-2 border-emerald px-4 font-semibold text-emerald"
                            >
                              {t('explore.openMap')}
                            </a>
                          )}
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          {t('directory.sourceLine', { source: e.source, date: formatDate(e.verified_on, i18n.language) })}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
          {dir.savedAt && <p className="mt-3 text-xs text-muted">{t('directory.savedOffline', { date: formatDate(dir.savedAt.slice(0, 10), i18n.language) })}</p>}
        </>
      )}
    </section>
  )
}
