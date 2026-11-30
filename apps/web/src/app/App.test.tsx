import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import '../i18n'
import App from './App'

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

describe('app shell', () => {
  it('shows five main tabs and the emergency button in Bahasa Melayu by default', () => {
    renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
    for (const label of ['Utama', 'Perjalanan', 'Panduan', 'Teroka', 'Profil']) {
      expect(nav).toHaveTextContent(label)
    }
    expect(screen.getByRole('link', { name: /Kecemasan/ })).toBeInTheDocument()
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
  })
})
