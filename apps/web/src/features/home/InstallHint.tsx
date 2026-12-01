import { useTranslation } from 'react-i18next'
import { promptInstall, useInstallState } from '../../shared/install'

function isInstalled() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Explains how to install. iPhone has no install prompt, so it needs written steps. */
export function InstallHint() {
  const { t } = useTranslation()
  const state = useInstallState()
  if (isInstalled() || state === 'installed') return null

  return (
    <section aria-labelledby="install-title" className="rounded-card border-2 border-gold bg-soft-white p-5">
      <h2 id="install-title" className="text-lg font-semibold">
        {t('home.install.title')}
      </h2>
      {state === 'ready' ? (
        <button
          type="button"
          onClick={() => void promptInstall()}
          className="mt-3 min-h-14 w-full rounded-button bg-emerald px-6 text-lg font-semibold text-soft-white"
        >
          {t('home.install.now')}
        </button>
      ) : (
        <p className="mt-2">{isIOS() ? t('home.install.ios') : t('home.install.android')}</p>
      )}
      <p className="mt-2 text-sm text-muted">{t('home.install.why')}</p>
    </section>
  )
}
