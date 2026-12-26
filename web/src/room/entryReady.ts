import type { FishbowlRoom } from './api'
import type { TeamId } from '../game/types'

export type RemoteEntry = {
  playerName: string
  teamId: TeamId
  entryIndex: number
  items: [string, string, string]
}

export function remoteEntriesForPlayerCount(
  room: FishbowlRoom,
  playerCount: number,
): RemoteEntry[] | null {
  const active = room.slots.filter((s) => s.entryIndex < playerCount)
  if (active.length !== playerCount) return null
  const entries: RemoteEntry[] = []
  for (const s of active) {
    if (!s.submitted || !s.playerName || !s.teamId || !s.items || s.items.length !== 3) {
      return null
    }
    entries.push({
      playerName: s.playerName,
      teamId: s.teamId as TeamId,
      entryIndex: s.entryIndex,
      items: [s.items[0]!, s.items[1]!, s.items[2]!],
    })
  }
  return entries
}

export function canStartWithPlayerCount(room: FishbowlRoom | null, playerCount: number): boolean {
  if (!room) return false
  return remoteEntriesForPlayerCount(room, playerCount) !== null
}