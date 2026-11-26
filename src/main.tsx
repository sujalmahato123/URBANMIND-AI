import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'leaflet/dist/leaflet.css'
import './styles/tokens.css'
import './index.css'
import App from './App'
import { CityProvider } from './context/CityContext'
import { ThemeProvider } from './context/ThemeContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <CityProvider>
          <App />
        </CityProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
