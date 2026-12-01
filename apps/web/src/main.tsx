import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import './i18n'
import App from './app/App.tsx'
import { ErrorScreen } from './app/ErrorScreen'
import { CloudProvider } from './data/cloud/CloudProvider'
import { initData } from './data/migrate'
import { requestPersistentStorage } from './data/storageStatus'
import { startAutoSync } from './data/sync'
import { startContentSync } from './content/remote'
import { startInstallListener } from './shared/install'

// Prepare on-device data (and move older setup answers) before first use; ask the browser to keep it.
void initData()
void requestPersistentStorage()
// Retries queued changes on start, reconnect and app resume (no-op until accounts exist).
startAutoSync()
// Download Owner-published guide content, emergency directory and settings when online.
startContentSync()
// Keep the browser's install offer so Home can show an "Install now" button.
startInstallListener()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorScreen>
      <BrowserRouter>
        <CloudProvider>
          <App />
        </CloudProvider>
      </BrowserRouter>
    </ErrorScreen>
  </StrictMode>,
)
