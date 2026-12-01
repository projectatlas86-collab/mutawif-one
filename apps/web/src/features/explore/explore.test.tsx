import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import '../../i18n'
import App from '../../app/App'
import { mapsPointLink, mapsSearchLink, walkingDirectionsLink } from './maps'
import { db, LOCAL_JOURNEY_ID, type Flight, type SavedPlace } from '../../data/db'
import { saveRecord } from '../../data/repository'
import { collectBackup, decryptBackup, encryptBackup } from '../../data/backup'
import { resetPrefsCache, updatePrefs } from '../../shared/storage/prefs'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => Promise.resolve() }),
}))

const renderAt = (p: string) =>
  render(
    <MemoryRouter initialEntries={[p]}>
      <App />
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  resetPrefsCache()
  updatePrefs({ onboarded: true })
})

describe('map links', () => {
  it('builds Google Maps links', () => {
    expect(mapsSearchLink('Masjid al-Haram, Makkah')).toBe('https://www.google.com/maps/search/?api=1&query=Masjid%20al-Haram%2C%20Makkah')
    expect(mapsPointLink(21.4225, 39.8262)).toBe('https://www.google.com/maps/search/?api=1&query=21.422500,39.826200')
    expect(walkingDirectionsLink(21.4225, 39.8262)).toContain('travelmode=walking')
  })
})

describe('explore', () => {
  it('shows key places and a helpful empty state', async () => {
    renderAt('/explore')
    expect(screen.getByRole('link', { name: /Masjidil Haram/ })).toHaveAttribute('href', expect.stringContaining('google.com/maps'))
    expect(await screen.findByText(/Belum ada tempat/)).toBeInTheDocument()
  })

  it('adds a place without location; map opens by name, no walking link', async () => {
    renderAt('/explore/places/new')
    fireEvent.change(await screen.findByLabelText('Nama tempat *'), { target: { value: 'Hotel Contoh' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByRole('link', { name: 'Hotel Contoh' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Buka di peta' })).toHaveAttribute('href', mapsSearchLink('Hotel Contoh'))
    expect(screen.queryByRole('link', { name: 'Arah jalan kaki' })).not.toBeInTheDocument()
  })

  it('saves the current location only when the user taps, then offers walking directions', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 21.42, longitude: 39.83, accuracy: 12 } }),
      },
    })
    renderAt('/explore/places/new')
    fireEvent.change(await screen.findByLabelText('Nama tempat *'), { target: { value: 'Pintu 79' } })
    expect(screen.getByText('Tiada lokasi disimpan')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan lokasi saya sekarang' }))
    expect(await screen.findByText(/Lokasi disimpan \(ketepatan lebih kurang 12 m\)/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByRole('link', { name: 'Arah jalan kaki' })).toHaveAttribute('href', walkingDirectionsLink(21.42, 39.83))
    vi.unstubAllGlobals()
  })

  it('requires a name', async () => {
    renderAt('/explore/places/new')
    fireEvent.click(await screen.findByRole('button', { name: 'Simpan' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Sila isi: Nama tempat')
    expect(await db.places.count()).toBe(0)
  })
})

describe('places in backup', () => {
  it('are included, and older backups without places still open', async () => {
    await saveRecord<SavedPlace>('places', { name: 'Hotel A', kind: 'hotel' })
    const file = JSON.stringify(await encryptBackup(await collectBackup(), 'kata-laluan-1', 1000))
    expect((await decryptBackup(file, 'kata-laluan-1')).data.places[0]).toMatchObject({ name: 'Hotel A' })

    const old = await collectBackup()
    const { places: _p, ...rest } = old.data
    const enc = new TextEncoder()
    const checksum = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify(rest))))))
    const oldFile = JSON.stringify(await encryptBackup({ ...old, data: rest as typeof old.data, checksum }, 'kata-laluan-1', 1000))
    expect((await decryptBackup(oldFile, 'kata-laluan-1')).data.places).toEqual([])
  })
})

describe('journey summary', () => {
  it('shows entered details and unfinished checklist items, with a print button', async () => {
    await saveRecord<Flight>('flights', { journeyId: LOCAL_JOURNEY_ID, direction: 'outbound', flightNo: 'MH150', from: 'KUL', to: 'JED' })
    await saveRecord<SavedPlace>('places', { name: 'Pintu 79', kind: 'gate', note: 'Selepas Isyak' })
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    renderAt('/profile/summary')
    expect(await screen.findByText(/MH150 · KUL → JED/)).toBeInTheDocument()
    expect(screen.getByText(/Pintu 79/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cetak / Simpan PDF' }))
    expect(print).toHaveBeenCalled()
    print.mockRestore()
  })
})
