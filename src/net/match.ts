import { createRoom, dispatch, dispatchPlayer } from '../core/engine'
import type { Room, HostAction, PlayerAction, Ticket, Result } from '../core/types'
import { snapshot } from '../core/snapshots'
import type { Profile } from './Transport'
import { safeLook } from './Transport'

export function newMatch(seed: number, host: string, profile: Profile) {
  const result = join(createRoom(seed), host, profile)
  if (!result.ok) throw Error(result.error)
  return result.state
}
export function join(room: Room, id: string, p: Profile): Result {
  if (!safeLook(p))
    return {
      ok: false,
      state: room,
      events: [],
      error: 'Choose a smaller photo or an illustrated character.',
    }
  if (room.players.some((a) => a.id === id))
    return dispatch(room, { type: 'presence', id, online: true })
  return dispatch(room, { type: 'join', name: p.name, id, avatar: p.avatar })
}
// The ceremony can show winning prompts, but no author or private rating before reveal.
export function liveView(s: Room, id: string) {
  return snapshot(s, id, 'live')
}
export function hostAction(s: Room, a: HostAction) {
  return dispatch(s, a)
}
export function playerAction(s: Room, id: string, action: PlayerAction, t: Ticket) {
  return dispatchPlayer(s, id, action, t)
}
