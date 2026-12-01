import { Component, type ReactNode } from 'react'

/**
 * Last-resort safety net: if anything crashes while drawing the screen, show a way out
 * instead of a blank white page. Data on the phone is not touched. Plain text (no i18n),
 * because the crash may come from anywhere.
 */
export class ErrorScreen extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <h1>Mutawif One</h1>
        <p className="text-lg font-semibold">Maaf, skrin ini gagal dibuka. / Sorry, this screen could not open.</p>
        <p>
          Data anda masih selamat dalam telefon. Tekan butang di bawah. Jika masih berlaku, tutup semua tetingkap aplikasi dan
          Chrome, kemudian buka semula.
        </p>
        <button
          type="button"
          onClick={() => void repairAndReload()}
          className="min-h-14 rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white"
        >
          Baiki & muat semula / Repair & reload
        </button>
        <p className="text-sm text-muted">Untuk pembangun / for the developer: {error.name}: {error.message}</p>
      </div>
    )
  }
}

/** Same repair as the start-up check: drop the offline app files (never the user's data), then reload. */
async function repairAndReload() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
    await Promise.all(regs.map((r) => r.unregister()))
    const keys = (await window.caches?.keys()) ?? []
    await Promise.all(keys.map((k) => caches.delete(k)))
  } finally {
    window.location.replace('/')
  }
}
