import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import '../../i18n'
import App from '../../app/App'
import { toInternational, whatsappLink } from './phone'
import { buildSosMessage } from './sosMessage'
import { HoldButton } from './HoldButton'
import { db, type EmergencyContact } from '../../data/db'
import { saveRecord } from '../../data/repository'
import { resetPrefsCache, updatePrefs } from '../../shared/storage/prefs'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: () => Promise.resolve() }),
}))

const labels = { title: 'SOS', name: 'Nama', time: 'Masa', location: 'Lokasi', accuracy: 'Ketepatan', message: 'Mesej', noLocation: 'Lokasi: tidak dikongsi' }

describe('phone numbers', () => {
  it('turns Malaysian local numbers into +60 and keeps international ones', () => {
    expect(toInternational('012-345 6789')).toBe('+60123456789')
    expect(toInternational('60123456789')).toBe('+60123456789')
    expect(toInternational('+966 55 123 4567')).toBe('+966551234567')
    expect(toInternational('00966551234567')).toBe('+966551234567')
  })
  it('refuses incomplete or unknown numbers', () => {
    expect(toInternational('123')).toBeNull()
    expect(toInternational('5512345678')).toBeNull()
    expect(toInternational('')).toBeNull()
  })
  it('builds a WhatsApp link with the message', () => {
    expect(whatsappLink('+60123456789', 'Hi there')).toBe('https://wa.me/60123456789?text=Hi%20there')
  })
})

describe('SOS message', () => {
  const base = { category: 'lost' as const, categoryLabel: 'Sesat', time: new Date(2026, 11, 1, 10, 0), labels, locale: 'ms-MY' }
  it('has no location unless the user consented', () => {
    const m = buildSosMessage(base)
    expect(m).toContain('Sesat')
    expect(m).toContain('Lokasi: tidak dikongsi')
    expect(m).not.toContain('maps.google')
  })
  it('includes the consented location and accuracy', () => {
    const m = buildSosMessage({ ...base, name: 'Ali', message: 'Pintu 79', location: { lat: 21.4225, lng: 39.8262, accuracy: 35 } })
    expect(m).toContain('https://maps.google.com/?q=21.422500,39.826200')
    expect(m).toContain('±35 m')
    expect(m).toContain('Nama: Ali')
    expect(m).toContain('Mesej: Pintu 79')
  })
})

describe('hold-to-activate button', () => {
  let now = 0
  let queue: FrameRequestCallback[] = []
  beforeEach(() => {
    now = 0
    queue = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (queue.push(cb), queue.length))
    vi.stubGlobal('cancelAnimationFrame', () => {
      queue = []
    })
  })
  afterEach(() => vi.unstubAllGlobals())
  const advance = (ms: number) =>
    act(() => {
      const end = now + ms
      while (now < end && queue.length) {
        now = Math.min(end, now + 100)
        const q = queue
        queue = []
        q.forEach((cb) => cb(now))
      }
    })

  it('activates only after holding for 2 seconds', () => {
    const onActivate = vi.fn()
    render(<HoldButton label="SOS" hint="hold" onActivate={onActivate} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'SOS' }))
    advance(1500)
    expect(onActivate).not.toHaveBeenCalled()
    advance(600)
    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('letting go early cancels', () => {
    const onActivate = vi.fn()
    render(<HoldButton label="SOS" hint="hold" onActivate={onActivate} />)
    const btn = screen.getByRole('button', { name: 'SOS' })
    fireEvent.pointerDown(btn)
    advance(1000)
    fireEvent.pointerUp(btn)
    advance(2000)
    expect(onActivate).not.toHaveBeenCalled()
  })
})

describe('emergency screen', () => {
  beforeEach(() => {
    localStorage.clear()
    resetPrefsCache()
    updatePrefs({ onboarded: true })
  })
  const renderAt = (p: string) =>
    render(
      <MemoryRouter initialEntries={[p]}>
        <App />
      </MemoryRouter>,
    )

  it('adds a contact; it stays "Not confirmed" until the user confirms', async () => {
    renderAt('/emergency/contacts/new')
    fireEvent.change(await screen.findByLabelText('Nama *'), { target: { value: 'Aminah' } })
    fireEvent.change(screen.getByLabelText('Nombor telefon *'), { target: { value: '012-345 6789' } })
    expect(screen.getByText('Nombor yang akan didail: +60123456789')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Belum disahkan')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Uji panggilan' })).toHaveAttribute('href', 'tel:+60123456789')
    expect(screen.getByRole('link', { name: 'Uji WhatsApp' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/60123456789\?text=/)
  })

  it('refuses an incomplete number with a clear message', async () => {
    renderAt('/emergency/contacts/new')
    fireEvent.change(await screen.findByLabelText('Nama *'), { target: { value: 'X' } })
    fireEvent.change(screen.getByLabelText('Nombor telefon *'), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Nombor tidak lengkap/)
    expect(await db.contacts.count()).toBe(0)
  })

  it('tap-and-confirm SOS: WhatsApp shows "Action required" until the user confirms sending', async () => {
    await saveRecord<EmergencyContact>('contacts', { name: 'Aminah', phone: '0123456789', confirmed: true })
    renderAt('/emergency')
    fireEvent.click(screen.getByRole('button', { name: 'Tidak boleh tahan? Tekan di sini' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ya, mulakan' }))
    fireEvent.click(screen.getByLabelText('Kecemasan perubatan'))
    fireEvent.click(screen.getByRole('button', { name: 'Sediakan mesej SOS' }))
    const wa = await screen.findByRole('link', { name: 'WhatsApp' })
    expect(screen.getByText(/Kecemasan perubatan/, { selector: 'pre' })).toBeInTheDocument()
    expect(screen.getByText('Lokasi tidak disertakan.')).toBeInTheDocument()
    fireEvent.click(wa)
    expect(await screen.findByText(/Tindakan diperlukan: WhatsApp telah dibuka/)).toBeInTheDocument()
    expect(screen.queryByText(/Dihantar \(disahkan oleh anda\)/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Saya sudah hantar mesej' }))
    expect(await screen.findByText(/Dihantar \(disahkan oleh anda\)/)).toBeInTheDocument()
    await waitFor(async () => {
      const ev = (await db.sosEvents.toArray())[0]
      expect(ev).toMatchObject({ category: 'medical', includeLocation: false })
      expect(ev.actions[0]).toMatchObject({ channel: 'whatsapp', userConfirmedSent: true })
    })
  })

  it('SOS can be cancelled before sending', async () => {
    renderAt('/emergency')
    fireEvent.click(screen.getByRole('button', { name: 'Tidak boleh tahan? Tekan di sini' }))
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }))
    expect(screen.getByRole('button', { name: 'SOS' })).toBeInTheDocument()
    expect(await db.sosEvents.count()).toBe(0)
  })

  it('location failure is explained and the SOS still works', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) => fail({ code: 1 }) },
    })
    renderAt('/emergency')
    fireEvent.click(screen.getByRole('button', { name: 'Tidak boleh tahan? Tekan di sini' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ya, mulakan' }))
    fireEvent.click(screen.getByLabelText(/Sertakan lokasi semasa saya/))
    fireEvent.click(screen.getByRole('button', { name: 'Sediakan mesej SOS' }))
    expect(await screen.findByText(/Lokasi tidak dapat diambil/)).toBeInTheDocument()
    vi.unstubAllGlobals()
  })
})
