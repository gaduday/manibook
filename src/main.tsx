import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyLanguage, applyTheme } from './lib/theme'
import { getLanguage, getTheme, subscribeSettings } from './settings'
import './styles.css'

applyTheme(getTheme())
applyLanguage(getLanguage())
subscribeSettings(() => {
  applyTheme(getTheme())
  applyLanguage(getLanguage())
})

try {
  void navigator.storage?.persist?.().catch(() => {})
} catch {
  // Ignore storage persistence errors
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
