import type { SosCategory } from '../../data/db'

export type SosLocation = { lat: number; lng: number; accuracy?: number }

type Input = {
  category: SosCategory
  categoryLabel: string
  name?: string
  message?: string
  location?: SosLocation // only present when the user consented
  time: Date
  labels: { title: string; name: string; time: string; location: string; accuracy: string; message: string; noLocation: string }
  locale: string
}

/**
 * Builds the SOS text (Master Instruction 10.7): name, type, time, optional consented location,
 * optional message. Never adds passport, hotel room, history or other personal data.
 */
export function buildSosMessage(i: Input): string {
  const lines = [`🆘 ${i.labels.title}: ${i.categoryLabel}`]
  if (i.name?.trim()) lines.push(`${i.labels.name}: ${i.name.trim()}`)
  lines.push(`${i.labels.time}: ${i.time.toLocaleString(i.locale, { dateStyle: 'medium', timeStyle: 'short' })}`)
  if (i.location) {
    const { lat, lng, accuracy } = i.location
    lines.push(`${i.labels.location}: https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`)
    if (accuracy) lines.push(`${i.labels.accuracy}: ±${Math.round(accuracy)} m`)
  } else {
    lines.push(i.labels.noLocation)
  }
  if (i.message?.trim()) lines.push(`${i.labels.message}: ${i.message.trim().slice(0, 300)}`)
  return lines.join('\n')
}

/** Asks for the current position once (only after the user agreed). */
export function getLocationOnce(timeoutMs = 15000): Promise<SosLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(e),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    )
  })
}
