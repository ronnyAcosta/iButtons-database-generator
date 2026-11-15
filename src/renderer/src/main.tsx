import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initTheme } from './hooks/use-theme'
import { createReaderApi } from './lib/api'

// Must exist before anything uses `window.api` (the theme sync below does).
window.api = createReaderApi()
initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
