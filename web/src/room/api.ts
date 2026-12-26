export const API_BASE = '/fishbowl/api'

export type RoomSlot = {
  id: string
  entryIndex: number
  defaultTeam: 'A' | 'B'
  claimed: boolean
  submitted: boolean
  submittedVia: 'phone' | 'ipad' | null
  playerName: string | null
  teamId: 'A' | 'B' | null
  items?: string[]
}

export type FishbowlRoom = {
  code: string
  version: number
  lanOrigin: string
  phase: 'entry' | 'closed'
  teamAName: string
  teamBName: string
  playerCount: number
  submittedCount: number
  allSubmitted: boolean
  firstSubmitTeam: 'A' | 'B' | null
  slots: RoomSlot[]
  mySlotId?: string
  mySubmitted?: boolean
  unchanged?: boolean
}

export async function apiFetch<T = FishbowlRoom>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    },
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`)
  }
  return data
}

export function getClientId(storageKey: string): string {
  const key = `fishbowl_${storageKey}`
  let id = sessionStorage.getItem(key)
  if (!id) {
    id = `c_${Math.random().toString(36).slice(2, 10)}`
    sessionStorage.setItem(key, id)
  }
  return id
}

export function createRoom(payload: {
  playerCount: number
  teamAName: string
  teamBName: string
}): Promise<FishbowlRoom> {
  return apiFetch('/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function pollRoom(
  code: string,
  opts: { host?: boolean; slotId?: string; since?: number },
): Promise<FishbowlRoom> {
  const params = new URLSearchParams()
  if (opts.host) params.set('host', '1')
  if (opts.slotId) params.set('slotId', opts.slotId)
  if (opts.since != null) params.set('since', String(opts.since))
  const qs = params.toString()
  return apiFetch(`/rooms/${encodeURIComponent(code)}${qs ? `?${qs}` : ''}`)
}

export function claimSlot(code: string, slotId: string, clientId: string): Promise<FishbowlRoom> {
  return apiFetch(`/rooms/${encodeURIComponent(code)}/claim`, {
    method: 'POST',
    body: JSON.stringify({ slotId, clientId }),
  })
}

export function submitWords(
  code: string,
  body: {
    slotId: string
    clientId: string
    playerName: string
    teamId: 'A' | 'B'
    items: [string, string, string]
    via?: 'phone' | 'ipad'
  },
): Promise<FishbowlRoom> {
  return apiFetch(`/rooms/${encodeURIComponent(code)}/submit`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}