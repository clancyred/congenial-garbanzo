import { useEffect, useMemo, useRef, useState } from 'react'
import type { gameReducer } from './game/reducer'
import { normalizeFishbowlText } from './game/normalize'
import type { GameState, TeamId } from './game/types'
import { WordEntryForm } from './components/WordEntryForm'
import {
  claimSlot,
  createRoom,
  getClientId,
  pollRoom,
  resizeRoom,
  submitWords,
  unclaimSlot,
  type FishbowlRoom,
} from './room/api'
import { canStartWithPlayerCount, remoteEntriesForPlayerCount } from './room/entryReady'
import { saveLastHostRoomCode } from './game/storage'
import { QrCode } from './room/qr'

const HOST_CLIENT_ID = () => getClientId('host_ipad')

export function EntryLobbyScreen({
  state,
  dispatch,
}: {
  state: GameState
  dispatch: (action: Parameters<typeof gameReducer>[1]) => void
}) {
  const code = state.remoteRoomCode!
  const [room, setRoom] = useState<FishbowlRoom | null>(null)
  const [roomError, setRoomError] = useState<string | null>(null)
  const [qrPublic, setQrPublic] = useState(false)
  const [ipadSlotId, setIpadSlotId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const importedRef = useRef(false)
  const pollBusyRef = useRef(false)
  const [resizeBusy, setResizeBusy] = useState(false)

  useEffect(() => {
    saveLastHostRoomCode(code)
  }, [code])

  const finishFromRoom = (data: FishbowlRoom, playerCount: number) => {
    const entries = remoteEntriesForPlayerCount(data, playerCount)
    if (!entries) return
    importedRef.current = true
    dispatch({
      type: 'ENTRY_FINISH_REMOTE',
      entries,
      startingTeamRound1: (data.firstSubmitTeam ?? entries[0]?.teamId ?? 'A') as TeamId,
    })
  }

  const readyToStart = canStartWithPlayerCount(room, state.playerCount)

  const refreshRoom = async (since?: number) => {
    if (pollBusyRef.current) return
    pollBusyRef.current = true
    try {
      const data = await pollRoom(code, { host: true, since })
      if (!data.unchanged) setRoom(data)
      setRoomError(null)
      return data
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not reach game server'
      if (/not found/i.test(msg)) {
        try {
          const data = await createRoom({
            playerCount: state.playerCount,
            teamAName: state.teams.A.name,
            teamBName: state.teams.B.name,
            code,
          })
          setRoom(data)
          setRoomError(null)
          return data
        } catch (recreateErr) {
          setRoomError(
            recreateErr instanceof Error ? recreateErr.message : 'Could not restore room on server',
          )
          return null
        }
      }
      setRoomError(msg)
      return null
    } finally {
      pollBusyRef.current = false
    }
  }

  useEffect(() => {
    let cancelled = false
    void refreshRoom()
    const id = window.setInterval(() => {
      if (cancelled) return
      void refreshRoom(room?.version)
    }, 1500)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, room?.version])

  useEffect(() => {
    if (!room || importedRef.current) return
    if (!canStartWithPlayerCount(room, state.playerCount)) return
    finishFromRoom(room, state.playerCount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, state.playerCount, dispatch])

  const joinUrl = useMemo(() => {
    if (!room) return ''
    const origin = qrPublic ? window.location.origin : room.lanOrigin || window.location.origin
    const pathBase = window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/$/, '') || '/fishbowl'
    return `${origin}${pathBase}/?room=${encodeURIComponent(room.code)}`
  }, [qrPublic, room])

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

  const ipadSlot = ipadSlotId ? room?.slots.find((s) => s.id === ipadSlotId) : null

  if (ipadSlot && !ipadSlot.submitted) {
    return (
      <div className="screenBody">
        <button className="btn" style={{ marginBottom: 10 }} onClick={() => setIpadSlotId(null)} type="button">
          ← Back to lobby
        </button>
        <WordEntryForm
          title={`iPad entry — Player ${ipadSlot.entryIndex + 1}`}
          hint="Entries sync to the room. Others can still enter on their phones."
          teamAName={state.teams.A.name}
          teamBName={state.teams.B.name}
          defaultTeam={ipadSlot.defaultTeam}
          existingNormalizedToText={existingNormalizedToText}
          serverError={submitError}
          onClearServerError={() => setSubmitError(null)}
          onSubmit={async (data) => {
            setSubmitError(null)
            try {
              const clientId = HOST_CLIENT_ID()
              await claimSlot(code, ipadSlot.id, clientId)
              await submitWords(code, {
                slotId: ipadSlot.id,
                clientId,
                playerName: data.playerName,
                teamId: data.teamId,
                items: data.items,
                via: 'ipad',
              })
              setIpadSlotId(null)
              await refreshRoom()
            } catch (e) {
              setSubmitError(e instanceof Error ? e.message : 'Submit failed')
            }
          }}
        />
      </div>
    )
  }

  return (
    <div className="screenBody">
      {roomError ? (
        <div className="error" role="alert">
          {roomError}
        </div>
      ) : null}
      {room?.recoveryNote ? (
        <div className="cardSub" style={{ marginBottom: 12 }}>
          {room.recoveryNote}
        </div>
      ) : null}

      <div className="card">
        <div className="h1">Everyone enters words</div>
        <div className="muted" style={{ marginTop: 6 }}>
          Room <b>{code}</b> · {room?.submittedCount ?? 0} submitted · playing with{' '}
          <b>{state.playerCount}</b>
        </div>

        <div className="section" style={{ marginTop: 14 }}>
          <div className="h2">How many players tonight?</div>
          <div className="hint" style={{ marginTop: 6 }}>
            Lower this if someone dropped out. Empty slots are ignored when you start.
          </div>
          <div className="stepper" style={{ marginTop: 10, maxWidth: 220 }}>
            <button
              type="button"
              className="stepperBtn"
              disabled={resizeBusy || state.playerCount <= 2}
              onClick={() => {
                void (async () => {
                  const next = state.playerCount - 1
                  setResizeBusy(true)
                  try {
                    dispatch({ type: 'HOST_SET_PLAYER_COUNT', playerCount: next })
                    if (room) await resizeRoom(code, next)
                    await refreshRoom()
                  } catch (e) {
                    dispatch({
                      type: 'HOST_SET_PLAYER_COUNT',
                      playerCount: state.playerCount + 1,
                    })
                    setSubmitError(e instanceof Error ? e.message : 'Could not change player count')
                  } finally {
                    setResizeBusy(false)
                  }
                })()
              }}
              aria-label="Decrease players"
            >
              −
            </button>
            <input readOnly value={state.playerCount} aria-label="Player count" />
            <button
              type="button"
              className="stepperBtn"
              disabled={resizeBusy || state.playerCount >= (room?.slots.length ?? state.playerCount)}
              onClick={() => {
                void (async () => {
                  const next = state.playerCount + 1
                  setResizeBusy(true)
                  try {
                    dispatch({ type: 'HOST_SET_PLAYER_COUNT', playerCount: next })
                    if (room) await resizeRoom(code, next)
                    await refreshRoom()
                  } catch (e) {
                    dispatch({
                      type: 'HOST_SET_PLAYER_COUNT',
                      playerCount: state.playerCount - 1,
                    })
                    setSubmitError(e instanceof Error ? e.message : 'Could not change player count')
                  } finally {
                    setResizeBusy(false)
                  }
                })()
              }}
              aria-label="Increase players"
            >
              +
            </button>
          </div>
        </div>

        {room && joinUrl ? (
          <div className="entryLobbyQr" style={{ marginTop: 16 }}>
            <QrCode url={joinUrl} className="qrBox" />
            <div className="hint" style={{ marginTop: 10 }}>
              Scan to join on your phone (same Wi‑Fi works without Cloudflare login).
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn" type="button" onClick={() => setQrPublic((v) => !v)}>
                {qrPublic ? 'QR: public URL (auburnvelvet.com)' : 'QR: home Wi‑Fi (192.168.1.8)'}
              </button>
            </div>
            <button
              className="btn subtle"
              type="button"
              style={{ marginTop: 8 }}
              onClick={() => void navigator.clipboard?.writeText(joinUrl)}
            >
              Copy join link
            </button>
          </div>
        ) : null}

        <div className="section" style={{ marginTop: 18 }}>
          <div className="h2">Players</div>
          <div className="entrySlotList" style={{ marginTop: 10 }}>
            {(room?.slots ?? [])
              .filter((slot) => slot.entryIndex < state.playerCount)
              .map((slot) => (
              <div
                key={slot.id}
                className={`entrySlotCard ${slot.submitted ? 'done' : ''}`}
              >
                <div>
                  <div className="entrySlotTitle">Player {slot.entryIndex + 1}</div>
                  <div className="muted">
                    {slot.submitted ? (
                      <>
                        {slot.playerName} · {slot.submittedVia === 'phone' ? '📱 Phone' : '🖐️ iPad'}
                      </>
                    ) : slot.claimed ? (
                      'In progress…'
                    ) : (
                      'Waiting'
                    )}
                  </div>
                </div>
                {!slot.submitted ? (
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {slot.claimed ? (
                      <button
                        className="btn subtle"
                        type="button"
                        onClick={() => {
                          void (async () => {
                            await unclaimSlot(code, { slotId: slot.id, host: true })
                            await refreshRoom()
                          })()
                        }}
                      >
                        Release
                      </button>
                    ) : null}
                    <button className="btn" type="button" onClick={() => setIpadSlotId(slot.id)}>
                      Enter on iPad
                    </button>
                  </div>
                ) : (
                  <span className="badge ok">Done</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {readyToStart ? (
          <div style={{ marginTop: 16 }}>
            <button
              className="btn primary huge"
              type="button"
              onClick={() => {
                if (!room) return
                finishFromRoom(room, state.playerCount)
              }}
            >
              Start game ({state.playerCount} players)
            </button>
            <div className="hint" style={{ marginTop: 10 }}>
              All words are in for {state.playerCount} players. Gameplay continues on this iPad.
            </div>
          </div>
        ) : (
          <div className="hint" style={{ marginTop: 16 }}>
            Waiting for each of the first {state.playerCount} players to lock in their words.
          </div>
        )}
      </div>
    </div>
  )
}