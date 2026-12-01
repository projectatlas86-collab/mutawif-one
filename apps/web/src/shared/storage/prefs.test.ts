import { beforeEach, describe, expect, it } from 'vitest'
import { daysUntil, getPrefs, resetPrefsCache, updatePrefs } from './prefs'

beforeEach(() => {
  localStorage.clear()
  resetPrefsCache()
})

describe('prefs', () => {
  it('starts with safe defaults', () => {
    expect(getPrefs()).toEqual({ version: 1, onboarded: false, fontScale: 1 })
  })

  it('survives a reload (read back from storage)', () => {
    updatePrefs({ onboarded: true, travelType: 'agency', fontScale: 1.15 })
    resetPrefsCache()
    expect(getPrefs()).toMatchObject({ onboarded: true, travelType: 'agency', fontScale: 1.15 })
  })

  it('ignores corrupted or invalid stored values', () => {
    localStorage.setItem('mutawif.prefs', '{not json')
    resetPrefsCache()
    expect(getPrefs().onboarded).toBe(false)

    localStorage.setItem(
      'mutawif.prefs',
      JSON.stringify({ onboarded: true, travelType: 'hacker', fontScale: 9, departureDate: '10/03/2099' }),
    )
    resetPrefsCache()
    expect(getPrefs()).toEqual({ version: 1, onboarded: true, fontScale: 1 })
  })

  it('counts days to departure', () => {
    const today = new Date(2026, 11, 1)
    expect(daysUntil('2026-12-01', today)).toBe(0)
    expect(daysUntil('2026-12-11', today)).toBe(10)
    expect(daysUntil('2026-11-30', today)).toBe(-1)
    expect(daysUntil('2027-03-01', today)).toBe(90)
  })
})
