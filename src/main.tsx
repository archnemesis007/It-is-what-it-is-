import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './data/fonts'
import './index.css'
import { startAppShell } from './state/appShell'

startAppShell()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
