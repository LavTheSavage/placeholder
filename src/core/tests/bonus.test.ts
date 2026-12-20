import { it, expect } from 'vitest'
import { game, go, hand, expire, complete, next, perform } from './helpers'
import { snapshot } from '../snapshots'
import { player } from '../validation'
import { roundness, type Game, type Stroke, type Attempt } from '../bonus'
import { rejects } from './helpers'
import { dispatchPlayer } from '../engine'
const begin = (kind: Game | 'random', s = game(2)) =>
  go(s, { type: 'chooseBonus' }, { type: 'bonus', kind })
const play = (actor: string, value: Attempt = 0) => ({ type: 'attempt', actor, value }) as const
const tick = (now: number) => ({ type: 'tick', now }) as const
const ring = (turns = 1, height = 300): Stroke =>
  Array.from({ length: 121 }, (_, i) => [
    Math.round(500 + 300 * Math.cos(((i * Math.PI) / 60) * turns)),
    Math.round(500 + height * Math.sin(((i * Math.PI) / 60) * turns)),
  ])
it('keeps guesses, submitted values, target, deck and hands private until a tie, and resumes the same turn', () => {
  const s = begin('guess')
  const [p, q] = s.order
  const a = go(s, play(p, 55))
  expect(snapshot(a).bonus).toMatchObject({
    target: null,
    mine: null,
    results: [],
    entries: 1,
    playing: false,
  })
  expect(snapshot(a, p).bonus?.mine).toBe('55')
  expect(snapshot(a, q).bonus?.mine).toBeNull()
  rejects(a, play(p, 75), play(q, 0), play(q, 101), play(q, 1.5), play(q, ring()))
  const final = go(a, play(q, 55))
  expect(final.phase).toBe('prize')
  expect(final.bonus!.winners).toEqual([p, q])
  expect(snapshot(final, p).bonus!.target).toBe(s.bonus!.target)
  expect(final.players.every((p) => p.hand.length === 2 && p.points === 0)).toBe(true)
  const back = go(final, next)
  expect(back.turn).toEqual(s.turn)
  expect(back.deck).toEqual(s.deck)
  expect(snapshot(back).bonus).toBeNull()
  rejects(back, { type: 'bonus', kind: 'guess' }, play(q))
  expect(snapshot(go(complete(back), next)).canBonus).toBe(true)
})
it('deals a private overflow offer and expires without extra prizes', () => {
  const s = begin('guess')
  const [p, q] = s.order
  hand(s, p, 'peek', 'peek', 'peek')
  const a = go(s, play(p, s.bonus!.target), play(q, s.bonus!.target === 1 ? 2 : 1))
  expect(a.bonus!.winners).toEqual([p])
  expect(snapshot(a, p).me?.offers).toHaveLength(1)
  expect(snapshot(a, q).me?.offers).toHaveLength(0)
  const b = go(a, { type: 'offer', actor: p, replace: 0 }, next)
  expect(player(b, p).hand).toHaveLength(3)
  expect(player(b, p).offers).toHaveLength(0)
})
it('rolls on the host and ignores a fake number, then settles partial entries after a disconnect', () => {
  const s = begin('dice')
  const [p, q] = s.order
  const a = go(s, play(p, 9999))
  expect(a.bonus!.marks).toEqual(go(s, play(p)).bonus!.marks)
  expect(a.bonus!.marks[0].score).toBeGreaterThanOrEqual(1)
  expect(a.bonus!.marks[0].score).toBeLessThanOrEqual(6)
  const partial = expire(go(a, { type: 'presence', online: false, id: q }))
  expect(partial.bonus!.winners).toEqual([p])
  expect(expire(s).bonus!.winners).toEqual([])
  expect(snapshot(partial).bonus!.results).toHaveLength(1)
  rejects(partial, play(q))
})
it('uses the room clock for reaction time, rejects early taps and keeps a single winning prize', () => {
  const s = begin('tap')
  const [p, q] = s.order
  const a = go(s, play(p), tick(s.bonus!.start + 111), play(q))
  expect(a.bonus!.marks.map((m) => m.label)).toEqual(['Too soon', '111 ms'])
  expect(a.bonus!.winners).toEqual([q])
  expect(go(s, play(q), play(p)).bonus!.winners).toEqual([])
  const b = go(s, tick(s.bonus!.start + 322), play(p), tick(s.bonus!.start + 550), play(q))
  expect(b.bonus!.winners).toEqual([p])
})
it('compares an early and late stop to the shared target', () => {
  const s = begin('timer')
  const [p, q] = s.order,
    target = s.bonus!.start + s.bonus!.target
  expect(snapshot(s).bonus!.target).toBe(s.bonus!.target)
  const a = go(s, tick(target - 240), play(p), tick(target + 103), play(q))
  expect(a.bonus!.winners).toEqual([q])
  expect(a.bonus!.marks[0].label).toContain(' s')
})
it('scores a closed stroke above an oval, repeated loop, arc and line and rejects invalid coordinates', () => {
  const s = begin('circle'),
    [p, q] = s.order
  expect(roundness(ring())).toBeGreaterThan(990)
  for (const bad of [ring(2), ring(0.5), ring(1, 155), ring(1, 0)])
    expect(roundness(bad)).toBeLessThan(960)
  rejects(
    s,
    play(p, 1),
    play(p, []),
    play(p, Array(20).fill([50, 50])),
    play(p, Array(20).fill([20, 2000])),
    play(p, Array(401).fill([100, 100])),
  )
  const a = go(s, play(p, ring()), play(q, ring(1, 210)))
  expect(a.bonus!.winners).toEqual([p])
  expect(snapshot(a).bonus!.results[0].label).toContain('%')
  expect(JSON.stringify(a.bonus)).not.toContain('[800,500]')
})
it('reveals correct answers only after trivia closes and grants no prize on all wrong answers', () => {
  const s = begin('quiz'),
    [p, q] = s.order
  const correct = s.bonus!.answers[0],
    wrong = (correct + 1) % 4
  expect(snapshot(s, p).bonus!.answers).toEqual([])
  rejects(s, play(p, -1), play(q, 4))
  expect(go(s, play(p, wrong), play(q, wrong)).bonus!.winners).toEqual([])
  const end = go(s, play(p, correct), play(q, wrong))
  expect(end.bonus!.winners).toEqual([p])
  expect(snapshot(end, q).bonus!.answers).toEqual([s.bonus!.choices[correct]])
})
it('uses public match stats for crew questions, accepts tied leaders and uses only revealed likes on rematch', () => {
  const s = game(2)
  rejects(go(s, { type: 'chooseBonus' }), { type: 'bonus', kind: 'group' })
  const after = go(complete(s), next)
  const b = begin('group', after)
  expect(b.bonus!.answers).toEqual([0])
  const tied = go(perform(s), { type: 'finish', actor: s.order[0] })
  const d = go(expire(tied), { type: 'resolve', decision: 'void' }, next)
  expect(begin('group', d).bonus!.answers).toEqual([0, 1])
  const final = go(complete(after), next)
  let f = final
  while (f.phase !== 'finished') f = go(f, next)
  player(f, f.order[1]).likes = 5
  const fresh = go(f, { type: 'playAgain' }, { type: 'start' })
  const again = go(
    expire(go(perform(fresh), { type: 'finish', actor: fresh.order[0] })),
    { type: 'resolve', decision: 'void' },
    next,
  )
  const question = begin('group', again).bonus!
  expect(question.question).toContain('likes last game')
  expect(question.answers).toEqual([fresh.order.indexOf(f.order[1])])
  expect(snapshot(again)).not.toHaveProperty('previousLikes')
})
it('protects the start, stale tickets and disabled card pool', () => {
  const s = game(2)
  const command = { type: 'bonus', kind: 'random' } as const
  rejects(game(2, { powers: [] }), command)
  rejects(go(s, { type: 'chooseBonus' }, { type: 'presence', id: s.order[0], online: false }), command)
  rejects(go(s, { type: 'chooseBonus' }), { type: 'bonus', kind: 'unknown' } as never)
  const a = begin('random', s)
  const id = s.order[0]
  expect(dispatchPlayer(s, id, command as never, snapshot(s, id).me!.ticket).ok).toBe(false)
  expect(dispatchPlayer(a, id, { type: 'attempt', value: 2 }, snapshot(s, id).me!.ticket).ok).toBe(false)
  expect(a.phase).toBe('mini')
})

it('holds the gifts for everyone during selection, then reopens without using a prize or reviving old taps', () => {
  const s = game(2)
  const id = s.turn.performer
  const ticket = snapshot(s, id).me!.ticket
  const pick = { type: 'openBox', box: s.deck[0].id } as const
  const held = go(s, { type: 'chooseBonus' })
  expect(held.phase).toBe('choosing')
  expect(snapshot(held, id).deck).toHaveLength(0)
  expect(snapshot(held).bonus).toBeNull()
  expect(dispatchPlayer(held, id, pick, ticket).ok).toBe(false)
  rejects(held, { ...pick, actor: id }, { type: 'chooseBonus' }, {
    type: 'bonus',
    kind: ['tap'],
  } as never)
  for (const next of [go(held, { type: 'cancelBonus' }), expire(held)]) {
    expect(next.turn).toEqual(s.turn)
    expect(next.deck).toEqual(s.deck)
    expect(next.seed).toBe(s.seed)
    expect(snapshot(next).canBonus).toBe(true)
    expect(dispatchPlayer(next, id, pick, ticket).ok).toBe(false)
    expect(dispatchPlayer(next, id, pick, snapshot(next, id).me!.ticket).ok).toBe(true)
  }
  const round = go(held, { type: 'bonus', kind: 'dice' })
  expect(round.phase).toBe('mini')
  rejects(round, { type: 'cancelBonus' })
  rejects(go(expire(round), next), { type: 'chooseBonus' })
})
it('never counts a tap pressed on Wait even if the packet arrives after GO', () => {
  const s = begin('tap')
  const [p, q] = s.order
  const result = go(s, tick(s.bonus!.start + 20), play(p, -1), tick(s.bonus!.start + 700), play(q))
  expect(result.bonus!.marks[0].label).toBe('Too soon')
  expect(result.bonus!.winners).toEqual([q])
})
it('shows the exact prize only to its winner, including when their hand is full', () => {
  const s = begin('guess', game(2, { powers: ['peek'] }))
  const [p, q] = s.order
  hand(s, p, 'block', 'twist', 'double')
  const final = go(s, play(p, s.bonus!.target), play(q, s.bonus!.target === 7 ? 3 : 7))
  expect(snapshot(final, p).bonus?.myCard).toBe('peek')
  expect(snapshot(final, q).bonus?.myCard).toBeNull()
  expect(snapshot(final).bonus?.myCard).toBeNull()
  expect(snapshot(final).bonus).not.toHaveProperty('prizes')
  expect(snapshot(final).bonus?.results[0]).not.toHaveProperty('card')
  expect(snapshot(final, p).me?.offers).toEqual(['peek'])
})
