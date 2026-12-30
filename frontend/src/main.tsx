import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/stix-two-text/500.css'
import '@fontsource/stix-two-text/500-italic.css'
import 'katex/dist/katex.min.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { I18nProvider } from './lib/i18n'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
)
