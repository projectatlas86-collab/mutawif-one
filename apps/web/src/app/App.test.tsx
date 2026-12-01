import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import '../i18n'
import App from './App'
import { getPrefs, resetPrefsCache, updatePrefs } from '../shared/storage/prefs'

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

beforeEach(() => {
  localStorage.clear()
  resetPrefsCache()
})

describe('first launch', () => {
  it('opens the Welcome screen with both options and Emergency', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Assalamualaikum' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sediakan Perjalanan Umrah Saya' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Terus ke Utama' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Kecemasan/ })).toBeInTheDocument()
  })

  it('Skip to Home needs no details and is remembered', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Terus ke Utama' }))
    expect(screen.getByText(/Belum ada butiran perjalanan/)).toBeInTheDocument()
    expect(getPrefs()).toMatchObject({ onboarded: true })
    expect(getPrefs().travelType).toBeUndefined()
    expect(JSON.parse(localStorage.getItem('mutawif.prefs')!)).toMatchObject({ onboarded: true })
  })

  it('onboarding can be skipped from the first step', () => {
    renderAt('/onboarding')
    fireEvent.click(screen.getByRole('button', { name: 'Langkau dan terus ke Utama' }))
    expect(screen.getByRole('navigation', { name: 'Navigasi utama' })).toBeInTheDocument()
    expect(getPrefs().onboarded).toBe(true)
  })

  it('onboarding with every step left empty still finishes', () => {
    renderAt('/onboarding')
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }))
    expect(getPrefs()).toMatchObject({ onboarded: true })
    expect(getPrefs().departureDate).toBeUndefined()
  })

  it('onboarding saves chosen answers and Home shows them', () => {
    renderAt('/onboarding')
    fireEvent.click(screen.getByLabelText('Sendiri (DIY)'))
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.change(screen.getByLabelText('Tarikh berlepas'), { target: { value: '2099-03-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Seterusnya' }))
    fireEvent.click(screen.getByLabelText('Bersama keluarga'))
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }))
    expect(getPrefs()).toMatchObject({ travelType: 'diy', departureDate: '2099-03-10', party: 'family' })
    expect(screen.getByText(/hari lagi/)).toBeInTheDocument()
    expect(screen.getByText('Sendiri (DIY) · Bersama keluarga')).toBeInTheDocument()
  })
})

describe('app shell after onboarding', () => {
  beforeEach(() => updatePrefs({ onboarded: true }))

  it('shows five main tabs and Emergency in Bahasa Melayu by default', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    for (const label of ['Utama', 'Perjalanan', 'Panduan', 'Teroka', 'Profil']) {
      expect(nav).toHaveTextContent(label)
    }
    expect(screen.getAllByRole('link', { name: /Kecemasan/ }).length).toBeGreaterThan(0)
  })

  it('navigates to a tab', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('link', { name: 'Panduan' }))
    expect(screen.getByRole('heading', { name: 'Panduan Umrah' })).toBeInTheDocument()
  })

  it('opens the emergency screen with the no-replacement notice', () => {
    renderAt('/emergency')
    expect(screen.getByText(/tidak menggantikan perkhidmatan kecemasan/)).toBeInTheDocument()
  })

  it('switches to English', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Tukar bahasa ke English' }))
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveTextContent('Journey')
    expect(screen.getByText(/No travel details yet/)).toBeInTheDocument()
  })

  it('changes and remembers text size from Profile', () => {
    renderAt('/profile')
    fireEvent.click(screen.getByRole('button', { name: 'Lebih besar' }))
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.3')
    expect(getPrefs().fontScale).toBe(1.3)
  })

  it('language buttons in Profile switch the whole app', () => {
    renderAt('/profile')
    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument()
  })
})
