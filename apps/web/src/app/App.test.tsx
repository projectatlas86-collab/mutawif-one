import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import '../i18n'
import App from './App'
import { getPrefs, resetPrefsCache, updatePrefs } from '../shared/storage/prefs'
import { db, LOCAL_JOURNEY_ID } from '../data/db'
import { ensureLocalJourney } from '../data/repository'

// The service worker is not available in tests.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => {}],
    offlineReady: [false, () => {}],
    updateServiceWorker: () => Promise.resolve(),
  }),
}))

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

beforeEach(async () => {
  localStorage.clear()
  resetPrefsCache()
  await ensureLocalJourney()
})

describe('first launch', () => {
  it('opens the Welcome screen with both options and Emergency', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Assalamualaikum' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sediakan Perjalanan Umrah Saya' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Terus ke Utama' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Kecemasan/ })).toBeInTheDocument()
  })

  it('Skip to Home needs no details and is remembered', async () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Terus ke Utama' }))
    expect(await screen.findByText(/Belum ada butiran perjalanan/)).toBeInTheDocument()
    expect(getPrefs().onboarded).toBe(true)
    expect((await db.journeys.get(LOCAL_JOURNEY_ID))?.travelType).toBeUndefined()
  })

  it('onboarding can be skipped from the first step', async () => {
    renderAt('/onboarding')
    fireEvent.click(await screen.findByRole('button', { name: 'Langkau dan terus ke Utama' }))
    expect(await screen.findByRole('navigation', { name: 'Navigasi utama' })).toBeInTheDocument()
    expect(getPrefs().onboarded).toBe(true)
  })

  it('onboarding with every step left empty still finishes', async () => {
    renderAt('/onboarding')
    fireEvent.click(await screen.findByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }))
    await waitFor(() => expect(getPrefs().onboarded).toBe(true))
    expect((await db.journeys.get(LOCAL_JOURNEY_ID))?.departureDate).toBeUndefined()
  })

  it('onboarding saves answers to the device and Home shows them', async () => {
    renderAt('/onboarding')
    fireEvent.click(await screen.findByLabelText('Sendiri (DIY)'))
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.change(screen.getByLabelText('Tarikh berlepas'), { target: { value: '2099-03-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByLabelText('Bersama keluarga'))
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }))
    expect(await screen.findByText(/hari lagi/)).toBeInTheDocument()
    expect(screen.getByText('Sendiri (DIY) · Bersama keluarga')).toBeInTheDocument()
    expect(await db.journeys.get(LOCAL_JOURNEY_ID)).toMatchObject({
      travelType: 'diy',
      departureDate: '2099-03-10',
      party: 'family',
    })
  })
})

describe('app shell after onboarding', () => {
  beforeEach(() => updatePrefs({ onboarded: true }))

  it('shows five main tabs and Emergency in Bahasa Melayu by default', async () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    for (const label of ['Utama', 'Perjalanan', 'Panduan', 'Teroka', 'Profil']) {
      expect(nav).toHaveTextContent(label)
    }
    expect(screen.getAllByRole('link', { name: /Kecemasan/ }).length).toBeGreaterThan(0)
  })

  it('opens the emergency screen with the no-replacement notice', () => {
    renderAt('/emergency')
    expect(screen.getByText(/tidak menggantikan perkhidmatan kecemasan/)).toBeInTheDocument()
  })

  it('switches to English', async () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Tukar bahasa ke English' }))
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveTextContent('Journey')
    expect(await screen.findByText(/No travel details yet/)).toBeInTheDocument()
  })

  it('changes and remembers text size from Profile', () => {
    renderAt('/profile')
    fireEvent.click(screen.getByRole('button', { name: 'Lebih besar' }))
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.3')
    expect(getPrefs().fontScale).toBe(1.3)
  })

  it('Home shows readiness from the checklist', async () => {
    renderAt('/')
    expect(await screen.findByText('0 daripada 27 selesai')).toBeInTheDocument()
  })
})

describe('journey', () => {
  beforeEach(() => updatePrefs({ onboarded: true }))

  it('shows helpful empty states when nothing is entered', async () => {
    renderAt('/journey')
    expect(await screen.findByText(/Belum ada penerbangan/)).toBeInTheDocument()
    expect(screen.getByText(/Belum ada hotel/)).toBeInTheDocument()
    expect(screen.getByText(/Belum ada jadual/)).toBeInTheDocument()
  })

  it('adds a flight with only some fields, edits it, then deletes it', async () => {
    renderAt('/journey/flights/new')
    fireEvent.change(await screen.findByLabelText('No. penerbangan'), { target: { value: 'MH150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText(/Pergi · MH150/)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/Pergi · MH150/))
    const field = await screen.findByLabelText('No. penerbangan')
    await waitFor(() => expect(field).toHaveValue('MH150'))
    fireEvent.change(field, { target: { value: 'MH156' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText(/Pergi · MH156/)).toBeInTheDocument()

    fireEvent.click(screen.getByText(/Pergi · MH156/))
    fireEvent.click(await screen.findByRole('button', { name: 'Padam' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ya, padam' }))
    expect(await screen.findByText(/Belum ada penerbangan/)).toBeInTheDocument()
  })

  it('itinerary requires an activity name and explains why', async () => {
    renderAt('/journey/itinerary/new')
    fireEvent.click(await screen.findByRole('button', { name: 'Simpan' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Sila isi: Aktiviti')
    expect(await db.itinerary.count()).toBe(0)
  })

  it('adds a hotel and shows it in Journey', async () => {
    renderAt('/journey/hotels/new')
    fireEvent.change(await screen.findByLabelText('Nama hotel'), { target: { value: 'Hotel Contoh' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText(/Makkah · Hotel Contoh/)).toBeInTheDocument()
  })

  it('checklist: tick an item, add and remove a custom item', async () => {
    renderAt('/journey/checklist')
    const passport = await screen.findByLabelText('Pasport (sah sekurang-kurangnya 6 bulan)')
    fireEvent.click(passport)
    await waitFor(() => expect(passport).toBeChecked())
    expect(await screen.findByText('1 daripada 27 selesai')).toBeInTheDocument() // tick shows at once; the count follows when saved

    fireEvent.change(screen.getByLabelText('Item baharu'), { target: { value: 'Ubat gastrik' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tambah' }))
    expect(await screen.findByText('Ubat gastrik')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Buang Ubat gastrik' }))
    await waitFor(() => expect(screen.queryByText('Ubat gastrik')).not.toBeInTheDocument())
  })
})

describe('guide', () => {
  beforeEach(() => updatePrefs({ onboarded: true }))

  it('lists the guide topics; written ones are marked Draf, missing ones Akan datang', async () => {
    renderAt('/guide')
    expect(screen.getByRole('link', { name: /^6\s*Tawaf\s*Draf$/ })).toHaveAttribute('href', '/guide/tawaf')
    expect(screen.getAllByText('Draf')).toHaveLength(10)
    expect(screen.getAllByText('Akan datang')).toHaveLength(1)
  })

  it('a draft topic shows its text, source and a not-official warning', async () => {
    renderAt('/guide/tawaf')
    expect(screen.getByRole('heading', { name: 'Tawaf' })).toBeInTheDocument()
    expect(screen.getByText(/mengelilingi Kaabah tujuh pusingan/)).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(/belum diluluskan secara rasmi/)
    expect(screen.getByText(/Tabung Haji/)).toBeInTheDocument()
  })

  it('a topic without content says so honestly', async () => {
    renderAt('/guide/mistakes')
    expect(screen.getByText(/sedang disediakan dan akan disemak/)).toBeInTheDocument()
  })

  it('Doa screen shows Talbiah in Arabic with its meaning', async () => {
    renderAt('/guide/doa')
    expect(screen.getByRole('heading', { name: 'Talbiah' })).toBeInTheDocument()
    expect(screen.getByText(/لَبَّيْكَ اللّٰهُمَّ/)).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText(/Hamba-Mu datang menyahut panggilan-Mu ya Allah/)).toBeInTheDocument()
  })
})

describe('doa list', () => {
  beforeEach(() => updatePrefs({ onboarded: true }))

  it('shows all 12 doa in journey order with a jump list and one draft warning', () => {
    renderAt('/guide/doa')
    const list = screen.getByRole('navigation', { name: 'Senarai doa (ikut urutan perjalanan)' })
    const links = list.querySelectorAll('a')
    expect(links).toHaveLength(12)
    expect(links[0]).toHaveTextContent('Doa menaiki kenderaan')
    expect(links[11]).toHaveTextContent('Doa keluar masjid')
    expect(links[2]).toHaveTextContent('Niat ihram umrah bersyarat')
    expect(screen.getAllByRole('note')).toHaveLength(1)
    expect(screen.getAllByText('Draf')).toHaveLength(12)
  })
})
