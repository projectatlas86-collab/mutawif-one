/**
 * Phone helpers for tap-to-call and WhatsApp links. Numbers starting with 0 are treated as
 * Malaysian (+60); numbers with + keep their own country code. The user always sees and confirms
 * the final international number.
 */
export function toInternational(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const plus = trimmed.startsWith('+') || trimmed.startsWith('00')
  let digits = trimmed.replace(/\D/g, '')
  if (trimmed.startsWith('00')) digits = digits.slice(2)
  else if (!plus) {
    if (digits.startsWith('60')) {
      // already includes Malaysia country code without "+"
    } else if (digits.startsWith('0')) digits = '60' + digits.slice(1)
    else return null // unknown format: ask for the full number with country code
  }
  if (digits.length < 8 || digits.length > 15) return null
  return '+' + digits
}

export function telLink(international: string) {
  return `tel:${international}`
}

export function whatsappLink(international: string, text: string) {
  return `https://wa.me/${international.replace('+', '')}?text=${encodeURIComponent(text)}`
}
