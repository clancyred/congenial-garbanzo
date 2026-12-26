import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import RemoteEntryApp from './RemoteEntryApp.tsx'

const urlParams = new URLSearchParams(window.location.search)
const joinRoom = urlParams.get('room')?.trim()
const lobbyParam = urlParams.get('lobby')?.trim()
// ?room= with ?host=1 is the iPad host (same code as phones use for ?room=).
const hostLobbyCode =
  lobbyParam ||
  (urlParams.get('host') === '1' && joinRoom ? joinRoom : null) ||
  undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {joinRoom && !hostLobbyCode ? <RemoteEntryApp roomCode={joinRoom} /> : <App hostLobbyCode={hostLobbyCode} />}
  </StrictMode>,
)
