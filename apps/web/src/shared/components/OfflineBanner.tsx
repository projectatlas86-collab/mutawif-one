import { useTranslation } from 'react-i18next'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

export function OfflineBanner() {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  if (online) return null

  return (
    <div role="status" className="bg-emerald-deep px-4 py-2 text-center text-sm font-medium text-soft-white">
      {t('offline')}
    </div>
  )
}
