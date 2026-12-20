import { expect, it } from 'vitest'
import { awards, awardNames, standings } from '../awards'
import { dispatch } from '../engine'
import { snapshot } from '../snapshots'
import {
  complete,
  game,
  go,
  lobby,
  next,
  perform,
  pick,
  start,
  votes,
  finish,
  rates,
  power,
  hand,
} from './helpers'
import type { Room } from '../types'

it('replays deterministic games across checkpoint saves without mutating input', () => {
  const initial = lobby(4, { presets: 12, rounds: 3 })
  const copy = structuredClone(initial)
  const a = go(initial, start)
  expect(initial).toEqual(copy)
  expect(a).toEqual(go(initial, start))
  expect(a.deck).not.toEqual(game(4, { presets: 12, rounds: 3 }, 129).deck)
  const b = go(finish(perform(a)), { type: 'vote', actor: a.order[1], yes: true })
  const replay = (s: Room) =>
    rates(go(s, ...s.order.slice(2).map((actor) => ({ type: 'vote' as const, actor, yes: false }))))
  expect(replay(JSON.parse(JSON.stringify(b)))).toEqual(replay(b))
})
it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('plays a full three-round game with %i players', (n) => {
  let s = game(n, { rounds: 3, presets: n * 3, packs: ['party', 'home'] }, n)
  const first = s.order.slice()
  for (let i = 0; i < n * 3; i++) {
    expect(s.turn.scheduled).toBe(first[i % n])
    expect(s.index).toBe(i)
    expect(s.deck).toHaveLength(n * 3 - i)
    s = go(complete(s), next)
    expect(s.players.every((p) => p.hand.length <= 3)).toBe(true)
  }
  expect(s.phase).toBe('awards')
  expect(s.history).toHaveLength(3 * n)
  expect(new Set(s.history.map((h) => h.box)).size).toBe(3 * n)
  for (let i = 0; i < 6; i++) {
    expect(snapshot(s).awards).toHaveLength(i + 1)
    expect(snapshot(s).awards[i].name).toBe(awardNames[i])
    s = go(s, next)
  }
  expect(s.phase).toBe('reveal')
  expect(snapshot(s).standings.every((row) => row.score === 6 && row.rank === 1)).toBe(true)
  s = go(s, next)
  expect(s.phase).toBe('finished')
  const again = go(s, { type: 'playAgain' })
  expect(again.players.every((p) => p.points === 0 && !p.hand.length)).toBe(true)
  expect(again.history).toEqual([])
  expect(again.order).toEqual([])
  expect(again.players).toHaveLength(n)
})
it('keeps the author, seed, hands, ballots, future boxes and author points out of snapshots', () => {
  let s = lobby(2, { presets: 0 })
  s = go(
    s,
    { type: 'submitDares', actor: 'p0', dares: ['secret zero'] },
    { type: 'submitDares', actor: 'p1', dares: ['secret one'] },
  )
  expect(JSON.stringify(snapshot(s, 'p0'))).not.toContain('secret one')
  expect(snapshot(s, 'p1').me?.submissions).toEqual(['secret one'])
  s = go(s, start)
  const screen = snapshot(s)
  expect(screen.me).toBeNull()
  expect(screen).not.toHaveProperty('seed')
  expect(JSON.stringify(screen)).not.toContain('secret')
  expect(screen.players[0]).not.toHaveProperty('hand')
  expect(snapshot(s, 'p1').me?.hand).toEqual(s.players[1].hand)
  screen.deck.pop()
  screen.settings.packs.pop()
  expect(s.deck).toHaveLength(2)
  expect(s.settings.packs).toHaveLength(1)
  expect(JSON.stringify(snapshot(pick(s)))).not.toContain('secret')
  const r = votes(finish(perform(s)))
  const a = dispatch(r, { type: 'rate', actor: 'p0', yes: true })
  const b = dispatch(r, { type: 'rate', actor: 'p0', yes: false })
  expect(snapshot(a.state)).toEqual(snapshot(b.state))
  expect(a.events).toEqual(b.events)
  s = rates(r)
  const view = snapshot(s)
  expect(view.history[0]).not.toHaveProperty('author')
  expect(view.history[0]).not.toHaveProperty('bonus')
  expect(view.standings).toEqual([])
  expect(JSON.stringify(view)).not.toContain(s.deck[0].text)
  s = go(complete(go(s, next)), next)
  for (const _name of awardNames) {
    expect(snapshot(s).history.every((h) => !('author' in h))).toBe(true)
    s = go(s, next)
  }
  const reveal = snapshot(s)
  expect(reveal.history.map((h) => h.author)).toEqual(s.history.map((h) => h.author))
  expect(reveal.players.map((p) => p.score)).toEqual([3, 3])
})
it('resolves all six awards, including ties and zero-value categories', () => {
  let s = game()
  const [p, q, r] = s.order
  s.deck[0].author = q
  s.deck[1].author = p
  hand(s, r, 'double')
  expect(awards(s).every((a) => !a.players.length && !a.boxes.length)).toBe(true)
  s = go(pick(s), power(r, 'double'), { type: 'tick', now: 5000 })
  s = go(rates(votes(finish(s))), next)
  s = go(rates(votes(finish(perform(s))), false), next)
  s = go(perform(s), { type: 'skip', actor: r }, next)
  const [loved, chaos, brave, best, chicken, master] = awards(s)
  expect(loved.boxes).toEqual([1])
  expect(chaos.boxes).toEqual([2])
  expect(brave.players.sort()).toEqual([p, q].sort())
  expect(best.players).toEqual([q])
  expect(chicken.players).toEqual([r])
  expect(master.players).toEqual([r])
})
it('ranks by final points, completions and raw likes, with shared places', () => {
  const s = game(5)
  const stats = [
    [2, 2, 4, 2],
    [3, 1, 4, 3],
    [4, 0, 5, 0],
    [4, 0, 5, 0],
    [2, 3, 0, 0],
  ]
  s.players.forEach((p, i) => {
    const [points, bonus, completed, likes] = stats[i]
    Object.assign(p, { points, bonus, completed, likes })
  })
  expect(standings(s).map((r) => [r.id, r.rank])).toEqual([
    ['p4', 1],
    ['p2', 2],
    ['p3', 2],
    ['p1', 4],
    ['p0', 5],
  ])
})

it('reports timer availability only for the performer and hides ratings until reveal', () => {
  let s = perform(game())
  const [p, q] = s.order
  expect(snapshot(s, p).me?.canTime).toBe(true)
  expect(snapshot(s, q).me?.canTime).toBe(false)
  s = go(s, { type: 'startTimer', actor: p })
  expect(snapshot(s, p).me?.canTime).toBe(false)
  s = rates(votes(finish(s)))
  expect(snapshot(s).history[0]).not.toHaveProperty('rating')
  expect(s.history[0].rating.yes).toBe(3)
})

it('never disguises a programming fault as a rejected command', () => {
  const broken = game()
  broken.deck = null as unknown as Room['deck']
  expect(() => dispatch(broken, { type: 'openBox', actor: broken.turn.performer, box: 1 })).toThrow(
    TypeError,
  )
})

it('fails loudly if a corrupt checkpoint has a timer in a non-timed phase', () => {
  const s = game()
  s.deadline = 4
  expect(() => dispatch(s, { type: 'tick', now: 5 })).toThrow('Invalid checkpoint')
})
