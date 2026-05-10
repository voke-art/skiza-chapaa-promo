import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './react-app/index.css'
import Home from './react-app/pages/Home'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Home />
  </StrictMode>,
)