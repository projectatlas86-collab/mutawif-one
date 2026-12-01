/** Links that open Google Maps (app or website). Nothing is sent until the user taps. */
export function mapsSearchLink(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function mapsPointLink(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`
}

export function walkingDirectionsLink(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}&travelmode=walking`
}

/** Well-known places, opened by name (no stored coordinates to go out of date). */
export const KEY_PLACES: { id: string; ms: string; en: string; query: string; city: 'makkah' | 'madinah' | 'miqat' }[] = [
  { id: 'haram', ms: 'Masjidil Haram', en: 'Masjid al-Haram', query: 'Masjid al-Haram, Makkah', city: 'makkah' },
  { id: 'nabawi', ms: 'Masjid Nabawi', en: "Masjid an-Nabawi", query: 'Masjid an-Nabawi, Madinah', city: 'madinah' },
  { id: 'quba', ms: 'Masjid Quba', en: 'Quba Mosque', query: 'Quba Mosque, Madinah', city: 'madinah' },
  { id: 'birali', ms: "Miqat Bi'r Ali (Zulhulaifah)", en: "Miqat Bi'r Ali (Dhul Hulaifah)", query: 'Masjid Dhul Hulaifah, Madinah', city: 'miqat' },
  { id: 'qarn', ms: 'Miqat Qarn al-Manazil (As-Sail al-Kabir)', en: 'Miqat Qarn al-Manazil (As-Sail al-Kabir)', query: 'Miqat Qarn al-Manazil As Sail Al Kabir', city: 'miqat' },
  { id: 'tanim', ms: "Masjid Aisyah, Tan'im", en: "Masjid Aisha, Tan'im", query: "Masjid Aisha Tan'im Makkah", city: 'miqat' },
  { id: 'jiranah', ms: "Masjid Ji'ranah", en: "Ji'ranah Mosque", query: "Masjid Al Ji'ranah Makkah", city: 'miqat' },
]
