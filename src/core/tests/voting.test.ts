import { expect, it } from 'vitest'
import { snapshot } from '../snapshots'
import { player } from '../validation'
import { expire, finish, game, go, next, perform, rates, rejects, votes } from './helpers'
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
  rejects(s, { type: 'tick', now: s.now - 1 }, { type: 'resolve', decision: 'void' })
  s = go(s, { type: 'tick', now: 500000 })
  expect(s.phase).toBe('decision')
  expect(s.deadline).toBeNull()
  const reopened = go(s, { type: 'resolve', decision: 'reopen' })
  expect(reopened.deadline).toBe(510000)
  const result = go(s, { type: 'resolve', decision: 'void' })
  expect(result.history[0].outcome).toBe('void')
  expect(result.players.every((p) => p.points === 0 && p.skips === 0)).toBe(true)
  rejects(s, { type: 'resolve', decision: 'done' } as never)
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
it('gives each player three free skips and rejects a fourth until the next match', () => {
  let s = game(2, { rounds: 4, presets: 8 })
  for (let i = 0; i < 6; i++) {
    const actor = s.turn.performer
    s = go(perform(s), { type: 'skip', actor }, next)
    expect(s.history[i].points).toBe(0)
    expect(player(s, actor).skips).toBe(Math.floor(i / 2) + 1)
  }
  for (let i = 0; i < 2; i++) {
    s = perform(s)
    rejects(s, { type: 'skip', actor: s.turn.performer })
    s = go(rates(votes(finish(s), false)), next)
  }
  while (s.phase !== 'finished') s = go(s, next)
  expect(s.players.every((p) => p.skips === 3 && p.points === 0)).toBe(true)
  expect(go(s, { type: 'playAgain' }).players.every((p) => p.skips === 0)).toBe(true)
})
it('rejects general discards even when a player has a timer or ballots in progress', () => {
  const s = perform()
  for (const state of [s, finish(s), votes(finish(s))])
    for (const actor of s.order) rejects(state, { type: 'flag', actor } as never)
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
