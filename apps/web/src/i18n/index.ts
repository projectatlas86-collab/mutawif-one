import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en } from './en'
import { ms } from './ms'

export const LANGUAGE_KEY = 'mutawif.language'
export type Language = 'ms' | 'en'

function savedLanguage(): Language {
  try {
    return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'ms'
  } catch {
    return 'ms'
  }
}

void i18n.use(initReactI18next).init({
  resources: { ms: { translation: ms }, en: { translation: en } },
  lng: savedLanguage(),
  fallbackLng: 'ms',
  interpolation: { escapeValue: false },
})

export function setLanguage(lang: Language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, lang)
  } catch {
    // Storage may be unavailable (private mode); the change still applies for this session.
  }
  document.documentElement.lang = lang
  void i18n.changeLanguage(lang)
}

document.documentElement.lang = i18n.language

export default i18n
