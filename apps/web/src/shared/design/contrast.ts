/** WCAG 2.x contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const [hi, lo] = la > lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16)
  const channel = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

export const palette = {
  emerald: '#0F5A43',
  emeraldDeep: '#0B3D2E',
  ivory: '#FBF8F1',
  champagne: '#F3EAD6',
  gold: '#C9A961',
  gold600: '#7D6128',
  softWhite: '#FFFFFF',
  muted: '#55625C',
  danger: '#9E2B25',
} as const
