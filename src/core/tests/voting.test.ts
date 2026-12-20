import { expect, it } from 'vitest'
import { snapshot } from '../snapshots'
import { player } from '../validation'
import { expire, finish, game, go, hand, next, perform, power, rates, rejects, votes } from './helpers'
import type { Action } from '../types'

it('counts a tie as Done, enforces one vote per non-performer and separates the two votes', () => {
  let s = finish(perform())
  const [p, q, r] = s.order
  const yes = { type: 'vote', actor: q, yes: true } as const
  rejects(s, { ...yes, actor: p }, { ...yes, yes: 'yes' } as unknown as Action, {
    type: 'rate',
    actor: r,
    yes: true,
  })
  s = go(s, yes)
  expect(snapshot(s).tally).toEqual({ yes: 1, no: 0 })
  rejects(s, yes)
  s = go(s, { type: 'vote', actor: r, yes: false })
  expect(s.turn.done).toBe(true)
  expect(player(s, p).points).toBe(0)
  s = go(s, { type: 'rate', actor: p, yes: false })
  rejects(s, { type: 'rate', actor: p, yes: true })
  s = expire(s)
  expect(s.phase).toBe('result')
  expect(s.history[0]).toMatchObject({ outcome: 'done', rating: { yes: 0, no: 1 }, points: 2, bonus: 0 })
  expect(player(s, p).points).toBe(2)
  expect(player(s, p).completed).toBe(1)
})
it('abstains for missing voters and gives zero on a Nope majority', () => {
  const s = finish(perform())
  const result = rates(expire(go(s, { type: 'vote', actor: s.order[1], yes: false })))
  expect(result.history[0]).toMatchObject({ outcome: 'nope', points: 0, completion: { yes: 0, no: 1 } })
  expect(result.players.every((p) => p.points === 0 && p.completed === 0)).toBe(true)
})
it('lets the host reopen or settle an empty vote and never carries a late tick across phases', () => {
  let s = finish(perform())
  rejects(s, { type: 'tick', now: s.now - 1 }, { type: 'resolve', decision: 'done' })
  s = go(s, { type: 'tick', now: 500000 })
  expect(s.phase).toBe('decision')
  expect(s.deadline).toBeNull()
  const reopened = go(s, { type: 'resolve', decision: 'reopen' })
  expect(reopened.deadline).toBe(510000)
  for (const decision of ['done', 'nope'] as const) {
    const result = expire(go(s, { type: 'resolve', decision }))
    expect(result.history[0].outcome).toBe(decision)
  }
})
it('excludes author self-ratings and caps the bonus without capping the likes tiebreak', () => {
  const initial = game(6)
  const [performer, author] = initial.order
  initial.deck[0].author = author
  let s = votes(finish(perform(initial)), false)
  s = go(s, { type: 'rate', actor: author, yes: true })
  expect(s.turn.rating).toEqual({ yes: 0, no: 0 })
  for (const actor of s.order.filter((id) => id !== author))
    s = go(s, { type: 'rate', actor, yes: true })
  expect(s.history[0]).toMatchObject({ bonus: 3, points: 0, rating: { yes: 5, no: 0 } })
  expect(player(s, author)).toMatchObject({ points: 0, bonus: 3, likes: 5 })
  expect(player(s, performer).points).toBe(0)
  expect(snapshot(s, author).players.every((p) => !p.score)).toBe(true)
})
it('supports an author performing their own dare', () => {
  const s = game(2)
  s.deck[0].author = s.order[0]
  const result = rates(votes(finish(perform(s))))
  expect(player(result, s.order[0])).toMatchObject({ points: 2, bonus: 1, likes: 1 })
})
it('times performance only on request and rejects the wrong actor', () => {
  const s = perform(game(2, { performanceSeconds: 0 }))
  const [p, q] = s.order
  expect(s.deadline).toBeNull()
  rejects(s, { type: 'startTimer', actor: p }, { type: 'finish', actor: q }, { type: 'skip', actor: q })
  expect(go(s, { type: 'tick', now: 1e7 }).phase).toBe('perform')
})
it('uses one free skip per player, then allows negative totals', () => {
  let s = game(2, { rounds: 2, presets: 4 })
  for (let i = 0; i < 4; i++) {
    const actor = s.turn.performer
    s = go(perform(s), { type: 'skip', actor })
    expect(s.history[i].points).toBe(i < 2 ? 0 : -1)
    expect(player(s, actor).skips).toBe(i < 2 ? 1 : 2)
    s = go(s, next)
  }
  expect(s.players.every((p) => p.points === -1)).toBe(true)
})
it('redacts a flag from anyone, wipes modifiers, ballots and timer, and preserves future boxes', () => {
  let s = perform(game(2, { presets: 3 }))
  const [p, q] = s.order
  const old = s.turn.box!.text
  hand(s, p, 'twist')
  s = go(s, power(p, 'twist', { twist: 'silly' }), { type: 'startTimer', actor: p })
  s = go(votes(finish(s)), { type: 'rate', actor: q, yes: true }, { type: 'flag', actor: q })
  expect(s.phase).toBe('perform')
  expect(s.turn).toMatchObject({
    twist: null,
    votes: {},
    rating: { yes: 0, no: 0 },
    rated: [],
    timerUsed: false,
    done: null,
  })
  expect(s.history[0]).toMatchObject({ text: null, author: null, outcome: 'flagged' })
  expect(JSON.stringify(snapshot(s))).not.toContain(old)
  expect(s.deadline).toBeNull()
  s = go(s, { type: 'flag', actor: p })
  expect(s.phase).toBe('result')
  expect(s.deck).toHaveLength(1)
  expect(s.players.every((p) => p.skips === 0 && p.points === 0 && p.bonus === 0)).toBe(true)
  expect(perform(go(s, next)).phase).toBe('perform')
})
it('allows the host to move past an absent player without a skip penalty', () => {
  for (const s of [game(), perform()]) {
    const id = s.turn.performer
    rejects(s, { type: 'forfeitAbsent' })
    const a = go(s, { type: 'presence', id, online: false }, { type: 'forfeitAbsent' })
    expect(a.history[0]).toMatchObject({ outcome: 'absent', text: null, points: 0 })
    expect(player(a, id).skips).toBe(0)
  }
})
