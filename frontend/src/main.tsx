import '@fontsource/jersey-15'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/cmu-serif/500.css'
import '@fontsource/cmu-serif/500-italic.css'
import '@fontsource/cmu-serif/700.css'
import 'katex/dist/katex.min.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
