import { useEffect, useMemo, useState, type ReactNode } from 'react'
import './App.css'
import { WordEntryForm } from './components/WordEntryForm'
import { normalizeFishbowlText } from './game/normalize'
import {
  claimSlot,
  clearSavedSlotId,
  getClientId,
  getSavedSlotId,
  pollRoom,
  saveSlotId,
  submitWords,
  unclaimSlot,
  type FishbowlRoom,
  type RoomSlot,
} from './room/api'

function roomCodeFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('room')?.trim().toUpperCase()
  return raw && raw.length >= 4 ? raw.slice(0, 8) : null
}

export default function RemoteEntryApp({ roomCode: roomCodeProp }: { roomCode?: string }) {
  const code = useMemo(() => {
    const fromProp = roomCodeProp?.trim().toUpperCase()
    if (fromProp && fromProp.length >= 4) return fromProp.slice(0, 8)
    return roomCodeFromUrl()
  }, [roomCodeProp])
  const clientId = useMemo(() => getClientId(`join_${code ?? 'x'}`), [code])
  const [room, setRoom] = useState<FishbowlRoom | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [slotId, setSlotId] = useState<string | null>(() => (code ? getSavedSlotId(code) : null))
  const [submitError, setSubmitError] = useState<string | null>(null)

  const syncSlotFromRoom = (data: FishbowlRoom) => {
    if (!code) return
    if (data.mySlotId) {
      setSlotId(data.mySlotId)
      saveSlotId(code, data.mySlotId)
    }
  }

  const refresh = async (since?: number) => {
    if (!code) return
    try {
      const data = await pollRoom(code, { clientId, slotId: slotId ?? undefined, since })
      if (!data.unchanged) {
        setRoom(data)
        syncSlotFromRoom(data)
      }
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load room')
    }
  }

  useEffect(() => {
    if (!code) return
    void refresh()
    const id = window.setInterval(() => void refresh(room?.version), 2000)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, clientId, slotId, room?.version])

  const pickSlot = async (slot: RoomSlot) => {
    if (!code) return
    if (slot.submitted) return
    if (slot.claimed && !slot.claimedByYou) return
    if (slot.claimedByYou) {
      setSlotId(slot.id)
      saveSlotId(code, slot.id)
      return
    }
    try {
      const data = await claimSlot(code, slot.id, clientId)
      setSlotId(slot.id)
      saveSlotId(code, slot.id)
      setRoom(data)
      syncSlotFromRoom(data)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not claim slot')
    }
  }

  const leaveSlot = async () => {
    if (!code || !slotId) return
    try {
      const data = await unclaimSlot(code, { slotId, clientId })
      clearSavedSlotId(code)
      setSlotId(null)
      setRoom(data)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not release slot')
    }
  }

  const mySlot = slotId ? room?.slots.find((s) => s.id === slotId) : room?.mySlotId
    ? room.slots.find((s) => s.id === room.mySlotId)
    : null

  const existingNormalizedToText = useMemo(() => {
    const m = new Map<string, string>()
    for (const slot of room?.slots ?? []) {
      if (!slot.submitted || !slot.items) continue
      for (const text of slot.items) {
        const n = normalizeFishbowlText(text)
        if (n.isValid) m.set(n.normalizedText, n.displayText)
      }
    }
    return m
  }, [room])

  if (!code) {
    return (
      <PhoneShell roomCode={code}>
        <div className="card">
          <div className="h1">Join Fishbowl</div>
          <p className="muted">Open the link or scan the QR code from the host iPad.</p>
        </div>
      </PhoneShell>
    )
  }

  if (error && !room) {
    return (
      <PhoneShell roomCode={code}>
        <div className="error" role="alert">
          {error}
        </div>
      </PhoneShell>
    )
  }

  if (!room) {
    return (
      <PhoneShell roomCode={code}>
        <div className="muted">Loading room {code}…</div>
      </PhoneShell>
    )
  }

  if (room.phase === 'closed' || mySlot?.submitted) {
    return (
      <PhoneShell roomCode={code}>
        <div className="card center" style={{ textAlign: 'center' }}>
          <div className="h1">You&apos;re in!</div>
          <p className="muted" style={{ marginTop: 8 }}>
            {mySlot?.playerName ? `Thanks, ${mySlot.playerName}. ` : ''}
            Pass the iPad back to the host for gameplay.
          </p>
          <p className="hint" style={{ marginTop: 12 }}>
            {room.submittedCount} / {room.playerCount} players finished
          </p>
        </div>
      </PhoneShell>
    )
  }

  if (!mySlot) {
    const continueSlot = room.mySlotId ? room.slots.find((s) => s.id === room.mySlotId) : null
    return (
      <PhoneShell roomCode={code}>
        <div className="card">
          <div className="h1">Pick your spot</div>
          <p className="muted" style={{ marginTop: 6 }}>
            Room {room.code} · choose an open player slot
          </p>
          {error ? (
            <div className="error" role="alert" style={{ marginTop: 10 }}>
              {error}
            </div>
          ) : null}
          {continueSlot ? (
            <button
              className="btn primary"
              type="button"
              style={{ marginTop: 12, width: '100%' }}
              onClick={() => void pickSlot(continueSlot)}
            >
              Continue as Player {continueSlot.entryIndex + 1}
            </button>
          ) : null}
          <div className="entrySlotList" style={{ marginTop: 14 }}>
            {room.slots.map((slot) => {
              const isMine = slot.claimedByYou || slot.id === room.mySlotId
              const takenByOther = slot.claimed && !slot.submitted && !isMine
              const disabled = slot.submitted || takenByOther
              return (
                <button
                  key={slot.id}
                  type="button"
                  className="entrySlotCard pickable"
                  disabled={disabled}
                  onClick={() => void pickSlot(slot)}
                >
                  <div className="entrySlotTitle">Player {slot.entryIndex + 1}</div>
                  <div className="muted">
                    Default team: {slot.defaultTeam === 'A' ? room.teamAName : room.teamBName}
                  </div>
                  <div className="hint" style={{ marginTop: 6 }}>
                    {slot.submitted
                      ? 'Already done'
                      : isMine
                        ? 'Tap to continue your entry'
                        : takenByOther
                          ? 'Someone is entering…'
                          : 'Tap to claim'}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </PhoneShell>
    )
  }

  return (
    <PhoneShell roomCode={code}>
      <div className="phoneEntryWrap">
        <button className="btn subtle" type="button" onClick={() => void leaveSlot()} style={{ marginBottom: 8 }}>
          ← Change player slot
        </button>
        <WordEntryForm
          stickySubmit
          title={`Player ${mySlot.entryIndex + 1} — your 3 words`}
          hint="Only you see this screen. Duplicates are blocked across everyone in the room."
          teamAName={room.teamAName}
          teamBName={room.teamBName}
          defaultTeam={mySlot.defaultTeam}
          existingNormalizedToText={existingNormalizedToText}
          serverError={submitError}
          onClearServerError={() => setSubmitError(null)}
          submitLabel="Lock in"
          onSubmit={async (data) => {
            setSubmitError(null)
            try {
              const updated = await submitWords(code, {
                slotId: mySlot.id,
                clientId,
                playerName: data.playerName,
                teamId: data.teamId,
                items: data.items,
                via: 'phone',
              })
              setRoom(updated)
            } catch (e) {
              setSubmitError(e instanceof Error ? e.message : 'Submit failed')
            }
          }}
        />
      </div>
    </PhoneShell>
  )
}

function hostLobbyHref(code: string): string {
  const path = window.location.pathname
  return `${path}?lobby=${encodeURIComponent(code)}`
}

function HostIpadBanner({ code }: { code: string }) {
  return (
    <div className="card cardRejoin" style={{ marginBottom: 12 }}>
      <div className="h2">Running the game on this iPad?</div>
      <p className="hint" style={{ marginTop: 6 }}>
        You opened the <b>phone</b> link. Switch to the host lobby to start play.
      </p>
      <a className="btn primary" style={{ marginTop: 10, display: 'inline-block', textAlign: 'center' }} href={hostLobbyHref(code)}>
        Open host lobby ({code})
      </a>
    </div>
  )
}

function PhoneShell({ children, roomCode }: { children: ReactNode; roomCode?: string | null }) {
  return (
    <div className="appShell">
      <header className="topBar">
        <div className="brand">Fishbowl</div>
        <div className="muted">Phone entry</div>
      </header>
      <main className="screenBody phoneScreenBody">
        {roomCode ? <HostIpadBanner code={roomCode} /> : null}
        {children}
      </main>
    </div>
  )
}