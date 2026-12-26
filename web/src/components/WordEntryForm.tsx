import { useMemo, useState } from 'react'
import { normalizeFishbowlText } from '../game/normalize'
import type { TeamId } from '../game/types'

const QUICK_PLAYER_NAMES = [
  'Dad',
  'Mom',
  'Scarlett',
  'Drake',
  'Bridget',
  'Luke',
  'Jack',
  'Audrey',
  'Ryan',
] as const

export function WordEntryForm({
  title,
  hint,
  teamAName,
  teamBName,
  defaultTeam,
  existingNormalizedToText,
  serverError,
  onClearServerError,
  onSubmit,
  submitLabel = 'Done',
  stickySubmit = false,
}: {
  title: string
  hint?: string
  teamAName: string
  teamBName: string
  defaultTeam: TeamId
  existingNormalizedToText: Map<string, string>
  serverError?: string | null
  onClearServerError?: () => void
  onSubmit: (data: { playerName: string; teamId: TeamId; items: [string, string, string] }) => void
  submitLabel?: string
  stickySubmit?: boolean
}) {
  const [playerName, setPlayerName] = useState('')
  const [teamId, setTeamId] = useState<TeamId>(defaultTeam)
  const [w1, setW1] = useState('')
  const [w2, setW2] = useState('')
  const [w3, setW3] = useState('')
  const [triedSubmit, setTriedSubmit] = useState(false)

  const entryValidation = useMemo(() => {
    const raw = [w1, w2, w3] as const
    const errors: Array<string | null> = [null, null, null]
    const normalized: Array<string | null> = [null, null, null]

    for (let i = 0; i < raw.length; i++) {
      const input = raw[i]!.trim()
      if (!input) {
        errors[i] = triedSubmit ? 'Required.' : null
        continue
      }
      const n = normalizeFishbowlText(raw[i]!)
      if (!n.isValid) {
        errors[i] = n.error
        continue
      }
      normalized[i] = n.normalizedText
      const existingText = existingNormalizedToText.get(n.normalizedText)
      if (existingText) {
        errors[i] = `Duplicate: already entered (“${existingText}”).`
      }
    }

    const firstIndexByNorm = new Map<string, number>()
    for (let i = 0; i < normalized.length; i++) {
      const norm = normalized[i]
      if (!norm) continue
      const first = firstIndexByNorm.get(norm)
      if (typeof first === 'number') {
        errors[i] = `Duplicate: matches Item ${first + 1}.`
      } else {
        firstIndexByNorm.set(norm, i)
      }
    }

    const canSubmit =
      playerName.trim().length > 0 &&
      errors.every((e) => e === null) &&
      raw.every((v) => v.trim().length > 0)

    return { errors: errors as [string | null, string | null, string | null], canSubmit }
  }, [existingNormalizedToText, playerName, triedSubmit, w1, w2, w3])

  const displayError = serverError || null

  const submitButton = (
    <button
      className="btn primary huge"
      disabled={!entryValidation.canSubmit}
      onClick={() => {
        setTriedSubmit(true)
        if (!entryValidation.canSubmit) return
        onSubmit({
          playerName: playerName.trim(),
          teamId,
          items: [w1, w2, w3],
        })
      }}
    >
      {submitLabel}
    </button>
  )

  return (
    <div className={stickySubmit ? 'wordEntryPhoneLayout' : undefined}>
    <div className="card">
      <div className="h1">{title}</div>
      {hint ? (
        <div className="hint" style={{ marginTop: 8 }}>
          {hint}
        </div>
      ) : null}
      {displayError ? (
        <div className="error" role="alert" style={{ marginTop: 10 }}>
          {displayError}
        </div>
      ) : null}

      <div className="grid2" style={{ marginTop: 12 }}>
        <label className="field">
          <div className="label">Player name</div>
          <input
            value={playerName}
            onChange={(e) => {
              onClearServerError?.()
              setPlayerName(e.target.value)
            }}
            placeholder="Name"
          />
          <div className="fieldNote" style={{ marginTop: 10 }}>
            <div className="label" style={{ marginBottom: 8 }}>
              Quick pick
            </div>
            <div className="chips">
              {QUICK_PLAYER_NAMES.map((n) => (
                <button key={n} type="button" className="chip" onClick={() => setPlayerName(n)}>
                  {n}
                </button>
              ))}
              <button type="button" className="chip subtle" onClick={() => setPlayerName('')}>
                Clear
              </button>
            </div>
          </div>
        </label>
        <div className="field">
          <div className="label">Team</div>
          <div className="segmented">
            <button
              className={`seg ${teamId === 'A' ? 'active' : ''}`}
              onClick={() => setTeamId('A')}
              type="button"
            >
              {teamAName}
            </button>
            <button
              className={`seg ${teamId === 'B' ? 'active' : ''}`}
              onClick={() => setTeamId('B')}
              type="button"
            >
              {teamBName}
            </button>
          </div>
        </div>
      </div>

      <div className="section" style={{ marginTop: 14 }}>
        <div className="h2">Your 3 items</div>
        <div className="grid1" style={{ marginTop: 10 }}>
          <label className="field">
            <div className="label">Item 1</div>
            <input
              className={entryValidation.errors[0] ? 'inputError' : ''}
              value={w1}
              onChange={(e) => setW1(e.target.value)}
              placeholder="e.g., Spider-Man"
            />
            {entryValidation.errors[0] ? (
              <div className="fieldNote error">{entryValidation.errors[0]}</div>
            ) : null}
          </label>
          <label className="field">
            <div className="label">Item 2</div>
            <input
              className={entryValidation.errors[1] ? 'inputError' : ''}
              value={w2}
              onChange={(e) => setW2(e.target.value)}
              placeholder="e.g., New York City"
            />
            {entryValidation.errors[1] ? (
              <div className="fieldNote error">{entryValidation.errors[1]}</div>
            ) : null}
          </label>
          <label className="field">
            <div className="label">Item 3</div>
            <input
              className={entryValidation.errors[2] ? 'inputError' : ''}
              value={w3}
              onChange={(e) => setW3(e.target.value)}
              placeholder="e.g., Coffee"
            />
            {entryValidation.errors[2] ? (
              <div className="fieldNote error">{entryValidation.errors[2]}</div>
            ) : null}
          </label>
        </div>
      </div>

      {!stickySubmit && !entryValidation.canSubmit ? (
        <p className="hint" style={{ marginTop: 14 }}>
          Add your name and three words to enable <b>{submitLabel}</b>.
        </p>
      ) : null}
      {!stickySubmit ? (
        <div className="row" style={{ marginTop: 16 }}>
          {submitButton}
        </div>
      ) : null}
    </div>
    {stickySubmit ? (
      <div className="entrySubmitBar sticky" role="region" aria-label="Submit words">
        {!entryValidation.canSubmit ? (
          <p className="hint stickyHint">Add your name and three words to enable {submitLabel}.</p>
        ) : null}
        {submitButton}
      </div>
    ) : null}
    </div>
  )
}