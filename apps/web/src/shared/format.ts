/** Formats YYYY-MM-DD as a readable local date, e.g. "15 Mac 2027" / "15 March 2027". */
export function formatDate(date: string, lang: string): string {
  const d = new Date(date + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString(lang === 'en' ? 'en-MY' : 'ms-MY', { day: 'numeric', month: 'long', year: 'numeric' })
}
