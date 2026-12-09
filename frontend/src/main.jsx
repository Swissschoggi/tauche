import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import PwaUpdateToast from './components/PwaUpdateToast.jsx'
import OfflineNotice from './components/OfflineNotice.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <OfflineNotice />
    <PwaUpdateToast />
  </StrictMode>,
)
