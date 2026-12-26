import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import RemoteEntryApp from './RemoteEntryApp.tsx'

const joinRoom = new URLSearchParams(window.location.search).get('room')?.trim()

createRoot(document.getElementById('root')!).render(
  <StrictMode>{joinRoom ? <RemoteEntryApp /> : <App />}</StrictMode>,
)
