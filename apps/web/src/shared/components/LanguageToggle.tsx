import { useTranslation } from 'react-i18next'
import { setLanguage } from '../../i18n'

export function LanguageToggle() {
  const { t, i18n } = useTranslation()
  const next = i18n.language === 'en' ? 'ms' : 'en'

  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      aria-label={t('language.label')}
      className="min-h-12 shrink-0 rounded-button border-2 border-emerald px-3 text-[min(0.875rem,15px)] font-semibold text-emerald"
    >
      {next === 'en' ? 'EN' : 'BM'}
    </button>
  )
}
