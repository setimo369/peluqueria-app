import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { brand } from './brand.config'
import './lib/pwa' // captura temprano el evento de instalación
import { applyTheme } from './themes'
import './index.css'

applyTheme(brand.theme)
document.title = brand.name
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
