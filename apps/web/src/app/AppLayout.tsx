import { NavLink, Outlet } from 'react-router'
import { useTranslation } from 'react-i18next'
import { LanguageToggle } from '../shared/components/LanguageToggle'
import { OfflineBanner } from '../shared/components/OfflineBanner'
import { StorageBanner } from '../shared/components/StorageBanner'
import { FamilyAlertBanner } from '../features/family/FamilyAlertBanner'
import { UpdatePrompt } from '../shared/components/UpdatePrompt'
import { NavIcon, type NavIconName } from '../shared/components/NavIcon'
import { ArchLogo } from '../shared/components/ArchLogo'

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
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-ivory/85 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur print:hidden">
        <ArchLogo size={28} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[min(1.45rem,24px)] leading-tight font-semibold">{t('appName')}</p>
        </div>
        <LanguageToggle />
        <NavLink
          to="/emergency"
          aria-label={`${t('emergency')} (SOS)`}
          className="flex min-h-11 shrink-0 items-center rounded-button bg-danger px-4 text-[min(0.95rem,16px)] font-semibold tracking-wide text-soft-white shadow-[0_8px_18px_-10px_rgb(122_31_26/0.8)]"
        >
          SOS
        </NavLink>
      </header>

      <div className="print:hidden">
        <OfflineBanner />
      </div>
      <StorageBanner />
      <FamilyAlertBanner />

      <main id="main" className="flex-1 px-5 pt-4 pb-28">
        <Outlet />
      </main>

      <UpdatePrompt />

      {/* Floating bottom menu */}
      <nav aria-label={t('nav.label')} className="fixed inset-x-0 bottom-0 z-10 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] print:hidden">
        <ul className="mx-auto grid max-w-3xl grid-cols-5 rounded-[1.6rem] border border-line bg-soft-white/95 shadow-[0_16px_30px_-16px_rgb(60_45_10/0.45)] backdrop-blur">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-0.5 px-0.5 text-[min(0.8rem,13px)] leading-tight ${
                    isActive ? 'font-semibold text-emerald' : 'font-medium text-muted'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <NavIcon name={tab.key} />
                    <span className="w-full truncate text-center">{t(`nav.${tab.key}`)}</span>
                    <span aria-hidden="true" className={`h-1 w-1 rounded-full ${isActive ? 'bg-gold' : 'bg-transparent'}`} />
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
