import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import './i18n'
import App from './app/App.tsx'
import { initData } from './data/migrate'
import { requestPersistentStorage } from './data/storageStatus'

// Prepare on-device data (and move older setup answers) before first use; ask the browser to keep it.
void initData()
void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
