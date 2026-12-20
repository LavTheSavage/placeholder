import { createRoom, dispatch } from '../core/engine'
import type { Action, Room } from '../core/types'

// A repeatable walkthrough. Only the three simulated phones can act as players.
export function demoRoom() {
  let room = createRoom(42, {
    minimum: 1,
    rounds: 1,
    presets: 0,
    powers: ['double', 'twist', 'block'],
    goldChance: 0.3,
  })
  function apply(action: Action) {
    const result = dispatch(room, action)
    if (!result.ok) throw Error(result.error)
    room = result.state
  }
  const cast = [
    ['maya', 'Maya', 'tiger', 'Give a weather forecast for a planet where it rains popcorn.'],
    ['sam', 'Sam', 'frog', 'Mime a slow-motion race against a very fast snail.'],
    ['nima', 'Nima', 'bunny', 'Introduce the person beside you like a superstar entering a stadium.'],
  ] as const
  for (const [id, name, avatar, dare] of cast) {
    apply({ type: 'join', id, name, avatar })
    apply({ type: 'submitDares', actor: id, dares: [dare] })
  }
  apply({ type: 'start' })
  // Deal the two scripted attacks to different non-performers.
  for (const p of room.players)
    p.hand = [p.id === room.order[1] ? 'double' : p.id === room.order[2] ? 'twist' : 'block']
  for (const box of room.deck) box.gold = box.id === 1
  const looks = Object.fromEntries(cast.map(([id, , avatar]) => [id, { avatar, photo: '' }]))
  return { room, looks }
}

export function nextDemoAction(s: Room): Action | null {
  const t = s.turn
  if (s.phase === 'reaction' && !t.attack && s.deadline && s.deadline - s.now < 3800) {
    if (s.index === 0) return { type: 'playPowerup', actor: s.order[1], card: 'double' }
    if (s.index === 1) return { type: 'playPowerup', actor: s.order[2], card: 'twist', twist: 'silly' }
  }
  if (s.phase === 'completion') {
    const actor = s.order.find((id) => id !== t.performer && !Object.hasOwn(t.votes, id))
    if (actor) return { type: 'vote', actor, yes: true }
  }
  if (s.phase === 'rating') {
    const actor = s.order.find((id) => !t.rated.includes(id))
    if (actor) return { type: 'rate', actor, yes: actor !== s.order[2] || s.index !== 1 }
  }
  return null
}
