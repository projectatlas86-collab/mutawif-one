import { useTranslation } from 'react-i18next'
import { clearStorageError, useStorageStatus } from '../../data/storageStatus'

/** Clear warning when saving on the device fails (full storage, private mode). */
export function StorageBanner() {
  const { t } = useTranslation()
  const status = useStorageStatus()
  if (status.ok) return null

  return (
    <div role="alert" className="flex items-start gap-3 bg-danger px-4 py-3 text-soft-white">
      <p className="flex-1 font-medium">{t(`storage.${status.reason ?? 'unknown'}`)}</p>
      <button type="button" onClick={clearStorageError} className="min-h-12 shrink-0 px-2 font-semibold underline">
        {t('storage.dismiss')}
      </button>
    </div>
  )
}
