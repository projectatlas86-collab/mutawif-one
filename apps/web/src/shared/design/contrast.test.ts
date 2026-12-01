import { describe, expect, it } from 'vitest'
import { contrastRatio, palette } from './contrast'

// Every text/background pair used in the app must meet WCAG AA (4.5:1 for normal text).
const pairs: [string, string, string][] = [
  ['deep emerald text on ivory', palette.emeraldDeep, palette.ivory],
  ['deep emerald text on white', palette.emeraldDeep, palette.softWhite],
  ['emerald text on ivory', palette.emerald, palette.ivory],
  ['emerald text on white', palette.emerald, palette.softWhite],
  ['white text on emerald', palette.softWhite, palette.emerald],
  ['white text on deep emerald', palette.softWhite, palette.emeraldDeep],
  ['muted text on ivory', palette.muted, palette.ivory],
  ['muted text on white', palette.muted, palette.softWhite],
  ['white text on danger', palette.softWhite, palette.danger],
  ['danger text on white', palette.danger, palette.softWhite],
  ['dark gold text on ivory', palette.gold600, palette.ivory],
  ['dark gold text on white', palette.gold600, palette.softWhite],
  ['deep emerald text on champagne', palette.emeraldDeep, palette.champagne],
  ['muted text on champagne', palette.muted, palette.champagne],
]

describe('colour contrast (WCAG AA)', () => {
  it.each(pairs)('%s is at least 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it('gold is decorative only: it fails as text on ivory', () => {
    expect(contrastRatio(palette.gold, palette.ivory)).toBeLessThan(4.5)
  })
})
