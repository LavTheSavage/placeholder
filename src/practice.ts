import { createRoom, dispatch } from './core/engine'
import type { Action, Room } from './core/types'

export const seats = [
  { id: 'mina', name: 'Mina', avatar: 'tiger' },
  { id: 'sanu', name: 'Sanu', avatar: 'bunny' },
  { id: 'bibu', name: 'Bibu', avatar: 'frog' },
] as const

export function apply(room: Room, action: Action) {
  const result = dispatch(room, action)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

// One device controls all seats. This exercise never starts a network connection.
export function practice(seed: number) {
  let s = createRoom(seed, {
    rounds: 2,
    presets: 6,
    packs: ['home', 'sleepover', 'party', 'classroom'],
    powers: [],
    minimum: 0,
    performanceSeconds: 0,
  })
  for (const seat of seats) s = apply(s, { type: 'join', ...seat })
  return apply(s, { type: 'start' })
}
export function select(s: Room, box: number) {
  const picked = apply(s, { type: 'openBox', actor: s.turn.scheduled, box })
  // No attacks in practice, so the test clock advances immediately.
  return apply(picked, { type: 'tick', now: picked.deadline! })
}
export function nextVoter(s: Room) {
  return s.order.find((id) =>
    s.phase === 'completion'
      ? id !== s.turn.performer && !Object.hasOwn(s.turn.votes, id)
      : !s.turn.rated.includes(id),
  )!
}
export function ballot(s: Room, yes: boolean) {
  return apply(s, { type: s.phase === 'completion' ? 'vote' : 'rate', actor: nextVoter(s), yes })
}
export function advance(s: Room) {
  let room = apply(s, { type: 'next' })
  // The practice board shows the final standings in one step.
  while (room.phase === 'awards' || room.phase === 'reveal') room = apply(room, { type: 'next' })
  return room
}
