import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './ios.css'
import { isIOS } from './lib/flex'
import App from './App.tsx'
import { setupNative } from './lib/native'

if (isIOS) document.documentElement.classList.add('ios')
setupNative()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
