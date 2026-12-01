import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Gate } from './Gate'
import { ContentTab } from './tabs/ContentTab'
import { DirectoryTab } from './tabs/DirectoryTab'
import { FeedbackTab } from './tabs/FeedbackTab'
import { SettingsTab } from './tabs/SettingsTab'
import { AuditTab } from './tabs/AuditTab'
import { HealthTab } from './tabs/HealthTab'

const TABS = [
  ['content', 'Kandungan'],
  ['directory', 'Direktori kecemasan'],
  ['feedback', 'Maklum balas'],
  ['settings', 'Tetapan'],
  ['audit', 'Log audit'],
  ['health', 'Kesihatan sistem'],
] as const

function Admin({ signOut }: { signOut: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('content')
  return (
    <div className="mx-auto max-w-5xl p-4">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Mutawif One — Admin</h1>
        <button type="button" onClick={signOut} className="btn btn-outline">
          Log keluar
        </button>
      </header>
      <nav aria-label="Bahagian" className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`btn ${tab === id ? 'btn-primary' : 'btn-outline'}`}>
            {label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'content' && <ContentTab />}
        {tab === 'directory' && <DirectoryTab />}
        {tab === 'feedback' && <FeedbackTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'audit' && <AuditTab />}
        {tab === 'health' && <HealthTab />}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gate>{(signOut) => <Admin signOut={signOut} />}</Gate>
  </StrictMode>,
)
