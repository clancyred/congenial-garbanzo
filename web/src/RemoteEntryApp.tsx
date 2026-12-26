import { useEffect, useMemo, useState, type ReactNode } from 'react'
import './App.css'
import { WordEntryForm } from './components/WordEntryForm'
import { normalizeFishbowlText } from './game/normalize'
import {
  claimSlot,
  getClientId,
  pollRoom,
  submitWords,
  type FishbowlRoom,
  type RoomSlot,
} from './room/api'

function roomCodeFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('room')?.trim().toUpperCase()
  return raw && raw.length >= 4 ? raw.slice(0, 8) : null
}

export default function RemoteEntryApp() {
  const code = useMemo(() => roomCodeFromUrl(), [])
  const clientId = useMemo(() => getClientId(`join_${code ?? 'x'}`), [code])
  const [room, setRoom] = useState<FishbowlRoom | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [slotId, setSlotId] = useState<string | null>(() => {
    if (!code) return null
    return sessionStorage.getItem(`fishbowl_slot_${code}`)
  })
  const [submitError, setSubmitError] = useState<string | null>(null)

  const refresh = async (since?: number) => {
    if (!code) return
    try {
      const data = await pollRoom(code, { slotId: slotId ?? undefined, since })
      if (!data.unchanged) setRoom(data)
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
  }, [code, slotId, room?.version])

  const pickSlot = async (slot: RoomSlot) => {
    if (!code) return
    if (slot.submitted) return
    try {
      const data = await claimSlot(code, slot.id, clientId)
      setSlotId(slot.id)
      sessionStorage.setItem(`fishbowl_slot_${code}`, slot.id)
      setRoom(data)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not claim slot')
    }
  }

  const mySlot = slotId ? room?.slots.find((s) => s.id === slotId) : null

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
      <PhoneShell>
        <div className="card">
          <div className="h1">Join Fishbowl</div>
          <p className="muted">Open the link or scan the QR code from the host iPad.</p>
        </div>
      </PhoneShell>
    )
  }

  if (error && !room) {
    return (
      <PhoneShell>
        <div className="error" role="alert">
          {error}
        </div>
      </PhoneShell>
    )
  }

  if (!room) {
    return (
      <PhoneShell>
        <div className="muted">Loading room {code}…</div>
      </PhoneShell>
    )
  }

  if (room.phase === 'closed' || mySlot?.submitted) {
    return (
      <PhoneShell>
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
    return (
      <PhoneShell>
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
          <div className="entrySlotList" style={{ marginTop: 14 }}>
            {room.slots.map((slot) => {
              const taken = slot.claimed && !slot.submitted
              const disabled = slot.submitted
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
                    {slot.submitted ? 'Already done' : taken ? 'Someone is entering…' : 'Tap to claim'}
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
    <PhoneShell>
      <WordEntryForm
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
    </PhoneShell>
  )
}

function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <div className="appShell">
      <header className="topBar">
        <div className="brand">Fishbowl</div>
        <div className="muted">Phone entry</div>
      </header>
      <main className="screenBody">{children}</main>
    </div>
  )
}