import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './DesignSystem.css'
import './index.css'
import App from './App.jsx'
import { ThemeProvider } from './theme.jsx'
import { LanguageProvider } from './LanguageProvider.jsx'
import './DarkTheme.css'
import './SoftTheme.css'
import './LightTheme.css'
import './Localization.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider><ThemeProvider><App /></ThemeProvider></LanguageProvider>
  </StrictMode>,
)
