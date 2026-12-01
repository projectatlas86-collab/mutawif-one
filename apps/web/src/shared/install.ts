import { useSyncExternalStore } from 'react'

/**
 * Chrome/Edge/Samsung Internet fire "beforeinstallprompt" when the app can be installed.
 * We keep the event so the Home screen can show its own "Install now" button
 * (Chrome often hides its own pop-up). iPhone never fires it: written steps are shown instead.
 */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export function startInstallListener() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    installed = true
    notify()
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** 'ready' = we can show our own install button; 'installed' = just installed; 'none' = browser gave no prompt. */
export function useInstallState(): 'ready' | 'installed' | 'none' {
  return useSyncExternalStore(subscribe, () => (installed ? 'installed' : deferred ? 'ready' : 'none'))
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  const e = deferred
  await e.prompt()
  const choice = await e.userChoice
  deferred = null
  notify()
  return choice.outcome === 'accepted'
}
