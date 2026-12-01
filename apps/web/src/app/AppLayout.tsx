import { NavLink, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '../shared/components/LanguageToggle'
import { OfflineBanner } from '../shared/components/OfflineBanner'
import { StorageBanner } from '../shared/components/StorageBanner'
import { FamilyAlertBanner } from '../features/family/FamilyAlertBanner'
import { UpdatePrompt } from '../shared/components/UpdatePrompt'
import { NavIcon, type NavIconName } from '../shared/components/NavIcon'

const tabs: { to: string; key: NavIconName }[] = [
  { to: '/', key: 'home' },
  { to: '/journey', key: 'journey' },
  { to: '/guide', key: 'guide' },
  { to: '/explore', key: 'explore' },
  { to: '/profile', key: 'profile' },
]

export function AppLayout() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 print:hidden border-b border-line bg-ivory/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <img src="/icon.svg" alt="" className="hidden h-10 w-10 rounded-xl min-[420px]:block" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[min(1.125rem,19px)] font-bold leading-tight">{t('appName')}</p>
          <p className="hidden truncate text-[min(0.875rem,15px)] text-muted sm:block">{t('tagline')}</p>
        </div>
        <LanguageToggle />
        <NavLink
          to="/emergency"
          className="flex min-h-12 shrink-0 items-center gap-1 rounded-button bg-danger px-4 text-[min(1rem,17px)] font-semibold text-soft-white"
        >
          <span aria-hidden="true">!</span>
          {t('emergency')}
        </NavLink>
      </header>

      <div className="print:hidden">
        <OfflineBanner />
      </div>
      <StorageBanner />
      <FamilyAlertBanner />

      <main id="main" className="flex-1 px-4 py-6">
        <Outlet />
      </main>

      <UpdatePrompt />

      <nav
        aria-label={t('nav.label')}
        className="sticky bottom-0 border-t border-line bg-soft-white print:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-[min(0.875rem,14px)] leading-tight font-medium ${
                    isActive ? 'text-emerald' : 'text-muted'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-[min(2rem,32px)] w-[min(3.5rem,56px)] items-center justify-center rounded-button ${isActive ? 'bg-emerald/10' : ''}`}
                    >
                      <NavIcon name={tab.key} />
                    </span>
                    <span className="w-full truncate text-center">{t(`nav.${tab.key}`)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
