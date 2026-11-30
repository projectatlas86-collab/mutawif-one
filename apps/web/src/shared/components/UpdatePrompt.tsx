import { useTranslation } from 'react-i18next'
import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Shows when a new app version has finished downloading.
 * The current version keeps working until the user chooses to update.
 */
export function UpdatePrompt() {
  const { t } = useTranslation()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh && !offlineReady) return null

  const close = () => {
    setNeedRefresh(false)
    setOfflineReady(false)
  }

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-20 mx-auto max-w-md rounded-card border border-line bg-soft-white p-4 shadow-lg"
    >
      <p className="font-medium">{needRefresh ? t('update.ready') : t('update.offlineReady')}</p>
      <div className="mt-3 flex gap-2">
        {needRefresh && (
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="min-h-12 rounded-button bg-emerald px-5 font-semibold text-soft-white"
          >
            {t('update.reload')}
          </button>
        )}
        <button
          type="button"
          onClick={close}
          className="min-h-12 rounded-button border-2 border-emerald px-5 font-semibold text-emerald"
        >
          {needRefresh ? t('update.later') : t('update.close')}
        </button>
      </div>
    </div>
  )
}
