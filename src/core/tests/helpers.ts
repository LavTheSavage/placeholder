import { expect } from 'vitest'
import { createRoom, dispatch } from '../engine'
import { player } from '../validation'
import type { Action, Room, Settings, Power } from '../types'
import { avatars } from '../../data/avatars'

export function go(s: Room, ...actions: Action[]) {
  for (const action of actions) {
    const result = dispatch(s, action)
    if (!result.ok) throw Error(JSON.stringify(action) + ' in ' + s.phase + ': ' + result.error)
    s = result.state
  }
  return s
}
export function rejects(s: Room, ...actions: Action[]) {
  const before = structuredClone(s)
  for (const action of actions) {
    const result = dispatch(s, action)
    expect(result.ok, JSON.stringify(action)).toBe(false)
    expect(result.state).toBe(s)
    expect(result.events).toEqual([])
    expect(s).toEqual(before)
  }
}
export function lobby(n = 3, settings: Partial<Settings> = {}, seed = 128) {
  let s = createRoom(seed, { minimum: 0, rounds: 1, presets: n + 2, ...settings })
  for (let i = 0; i < n; i++)
    s = go(s, { type: 'join', id: 'p' + i, name: 'Pal ' + i, avatar: avatars[i] })
  return s
}
export const start = { type: 'start' } as const
export const next = { type: 'next' } as const
export function game(n = 3, settings: Partial<Settings> = {}, seed = 128) {
  return go(lobby(n, settings, seed), start)
}
export function hand(s: Room, id: string, ...cards: Power[]) {
  player(s, id).hand = cards
}
export function pick(s: Room) {
  return go(s, { type: 'openBox', actor: s.turn.performer, box: s.deck[0].id })
}
export function expire(s: Room) {
  return go(s, { type: 'tick', now: s.deadline! })
}
export function perform(s = game()) {
  return expire(pick(s))
}
export function finish(s: Room) {
  return go(s, { type: 'finish', actor: s.turn.performer })
}
export function votes(s: Room, yes = true) {
  for (const actor of s.order.filter((id) => s.turn.performer !== id))
    s = go(s, { type: 'vote', actor, yes })
  return s
}
export function rates(s: Room, yes = true) {
  for (const actor of s.order) s = go(s, { type: 'rate', actor, yes })
  return s
}
export function complete(s: Room, yes = true) {
  return rates(votes(finish(perform(s)), yes))
}
export function power(
  actor: string,
  card: Power,
  params: { box?: number; twist?: string; target?: string } = {},
): Action {
  return { type: 'playPowerup', actor, card, ...params }
}
