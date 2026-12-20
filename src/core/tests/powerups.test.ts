import { expect, it } from 'vitest'
import { snapshot } from '../snapshots'
import { player } from '../validation'
import {
  game,
  go,
  hand,
  perform,
  expire,
  pick,
  power,
  rejects,
  finish,
  votes,
  rates,
  next,
  complete,
} from './helpers'
import twists from '../../data/twists.json'

it('keeps Peek private, optional to follow and limited to one per turn', () => {
  const s = game()
  const [me, other] = s.order
  hand(s, me, 'peek', 'peek')
  rejects(
    s,
    power(me, 'peek', { box: 999 }),
    { type: 'openBox', actor: other, box: 1 },
    { type: 'openBox', actor: me, box: 999 },
  )
  const a = go(s, power(me, 'peek', { box: 2 }))
  expect(snapshot(a, me).me?.peek?.text).toBe(a.deck[1].text)
  expect(snapshot(a, other).me?.peek).toBeNull()
  rejects(a, power(me, 'peek', { box: 3 }))
  const b = pick(a)
  expect(snapshot(b, me).me?.peek).toBeNull()
  expect(b.turn.box?.id).toBe(1)
})
it('limits attacks, extends late defenses and preserves a reflected Double', () => {
  let s = pick(game())
  const [p, q, r] = s.order
  hand(s, p, 'reflect', 'double')
  hand(s, q, 'double', 'block')
  hand(s, r, 'steal')
  rejects(s, power(p, 'double'), power(p, 'reflect'), power(q, 'block'), power(q, 'peek'))
  s = go(s, { type: 'tick', now: 4999 }, power(q, 'double'))
  expect(s.deadline).toBe(6999)
  rejects(s, power(r, 'steal'))
  s = go(s, power(p, 'reflect'))
  expect(s.phase).toBe('perform')
  expect(s.turn.performer).toBe(q)
  rejects(s, power(q, 'block'))
  s = go(s, { type: 'startTimer', actor: q })
  expect(s.deadline).toBe(s.now + 60000)
  rejects(s, { type: 'startTimer', actor: q })
  s = rates(votes(expire(s)))
  expect(player(s, q)).toMatchObject({ points: 4, attacks: 1, completed: 1 })
  expect(s.history[0].multiplier).toBe(2)
  expect(player(s, p).hand).toEqual(['double'])
})
it('passes a Swap to a new defender without changing turn order', () => {
  let s = pick(game())
  const [p, q, r] = s.order
  hand(s, q, 'swap')
  hand(s, r, 'reflect')
  hand(s, p, 'block')
  rejects(s, power(q, 'swap', { target: p }), power(q, 'swap', { target: 'fake' }))
  s = go(s, power(q, 'swap', { target: r }))
  expect(s.turn.performer).toBe(r)
  rejects(s, power(p, 'block'))
  s = go(s, power(r, 'reflect'))
  expect(s.turn.performer).toBe(q)
  expect(s.turn.scheduled).toBe(p)
  expect(go(s, { type: 'skip', actor: q }, next).turn.performer).toBe(q)
})
it('allows direct Block and cancels a pending Steal without awarding gold', () => {
  let s = pick(game(3, { goldChance: 1 }))
  const [p, q] = s.order
  hand(s, p, 'block', 'peek', 'reflect')
  hand(s, q, 'steal')
  expect(go(s, power(p, 'block')).phase).toBe('result')
  s = go(s, power(q, 'steal'))
  rejects(s, power(p, 'reflect'))
  s = go(s, power(p, 'block'))
  expect(player(s, q).hand).toEqual([])
  expect(player(s, p).hand).toEqual(['peek', 'reflect'])
  expect(s.history[0]).toMatchObject({
    outcome: 'blocked',
    text: null,
    author: null,
    points: 0,
    bonus: 0,
  })
  expect(s.turn.box).toBeNull()
})
it('draws one deterministic stolen card from the performer, only on expiry', () => {
  let s = pick(game())
  const [p, q] = s.order
  hand(s, p)
  hand(s, q, 'steal', 'peek', 'twist')
  rejects(s, power(q, 'steal'))
  hand(s, p, 'block', 'reflect', 'swap')
  s = go(s, power(q, 'steal'))
  expect(player(s, p).hand).toHaveLength(3)
  const a = expire(s)
  expect(expire(s)).toEqual(a)
  expect(player(a, q).hand).toHaveLength(3)
  expect(player(a, p).hand).toHaveLength(2)
  expect(player(a, p).hand).not.toContain(player(a, q).hand[2])
})
it.each(twists)('supports $label as an attack and utility', ({ id }) => {
  let s = pick(game())
  const [p, q] = s.order
  hand(s, p, 'twist')
  hand(s, q, 'twist')
  rejects(s, power(q, 'twist', { twist: 'improvise' }))
  const a = go(s, power(q, 'twist', { twist: id }))
  expect(a.turn.twist).toBe(id)
  expect(player(a, q).attacks).toBe(1)
  rejects(expire(a), power(p, 'twist', { twist: id }))
  s = go(expire(s), power(p, 'twist', { twist: id }))
  expect(player(s, p).attacks).toBe(0)
  expect(rates(votes(finish(s))).history[0]).toMatchObject({ points: 2, twist: id })
})
it('keeps balance Twist out of travel games', () => {
  const s = perform(game(2, { packs: ['travel'], powers: ['twist'] }))
  rejects(s, power(s.turn.performer, 'twist', { twist: 'balance' }))
})
it('charges for a new box, with no second reaction or lost future turn', () => {
  let s = perform(game(2, { presets: 3 }))
  const [p, q] = s.order
  hand(s, p, 'reroll', 'reroll')
  hand(s, q, 'reroll')
  rejects(s, power(q, 'reroll'), power(p, 'reroll', { box: 999 }))
  s = go(s, power(p, 'reroll', { box: 3 }))
  expect(s.turn.box?.id).toBe(3)
  expect(s.phase).toBe('perform')
  expect(player(s, p).points).toBe(-1)
  expect(s.history[0].outcome).toBe('rerolled')
  rejects(s, power(p, 'reroll'))
  expect(snapshot(s, p).me?.canReroll).toBe(false)
  expect(complete(go(s, { type: 'skip', actor: p }, next)).phase).toBe('result')
})
it('offers a replacement or discard at hand limit and never rewards failure', () => {
  let s = game(2, { goldChance: 1, powers: ['block'] })
  const p = s.order[0]
  hand(s, p, 'peek', 'swap', 'steal')
  expect(player(complete(s, false), p).offers).toEqual([])
  s = complete(s)
  expect(player(s, p).offers).toEqual(['block'])
  rejects(s, { type: 'offer', actor: p, replace: 3 })
  expect(player(go(s, { type: 'offer', actor: p, replace: null }), p).hand).toEqual([
    'peek',
    'swap',
    'steal',
  ])
  const a = go(s, { type: 'offer', actor: p, replace: 1 })
  expect(player(a, p).hand).toEqual(['peek', 'block', 'steal'])
  rejects(a, { type: 'offer', actor: p, replace: 0 })
  player(s, p).hand.pop()
  expect(player(go(s, { type: 'offer', actor: p, replace: 0 }), p).hand).toHaveLength(3)
})
it('deals enabled cards only and gives all tied last players a round bonus', () => {
  let s = game(3, { rounds: 2, presets: 6, goldChance: 0, powers: ['block'] })
  expect(s.players.every((p) => p.hand.join() === 'block')).toBe(true)
  for (const done of [true, false, false]) s = go(complete(s, done), next)
  expect(s.order.map((id) => player(s, id).hand.length)).toEqual([1, 2, 2])
  expect(snapshot(s).round).toBe(2)
  for (let i = 0; i < 3; i++) s = go(complete(s), next)
  expect(s.order.map((id) => player(s, id).hand.length)).toEqual([1, 2, 2])
  expect(s.phase).toBe('awards')
})
it('can disable every card including rewards and gold', () => {
  let s = game(2, { powers: [], rounds: 2, presets: 4, goldChance: 1 })
  expect(s.deck.every((b) => !b.gold)).toBe(true)
  s = go(complete(go(complete(s), next)), next)
  expect(s.players.every((p) => !p.hand.length)).toBe(true)
})
it('prevents a player from banking a spare hand', () => {
  const s = game()
  const p = s.order[0]
  hand(s, p, 'peek', 'steal', 'swap')
  player(s, p).offers = ['reflect']
  const result = go(s, power(p, 'peek', { box: 1 }))
  expect(player(result, p).offers).toEqual([])
  expect(player(result, p).hand).toEqual(['steal', 'swap'])
})

it('lets a victim use a spare slot for the next waiting reward after a Steal', () => {
  let s = game(2)
  const [victim, thief] = s.order
  hand(s, victim, 'twist', 'double', 'peek')
  player(s, victim).offers = ['reroll', 'reflect']
  hand(s, thief, 'steal')
  s = expire(go(pick(s), power(thief, 'steal')))
  expect(player(s, victim).hand).toHaveLength(2)
  expect(snapshot(s, thief).me?.offers).toEqual([])
  const kept = player(s, victim).hand.slice()
  s = go(s, { type: 'offer', actor: victim, replace: 0 })
  expect(player(s, victim).hand).toEqual([...kept, 'reroll'])
  s = go(s, { type: 'offer', actor: victim, replace: 1 })
  expect(player(s, victim).hand).toEqual([kept[0], 'reflect', 'reroll'])
})
it('replays a reflected Swap with its actual defender and withholds the log through awards', () => {
  let s = game(3)
  const [scheduled, attacker, defender] = s.order
  hand(s, attacker, 'swap')
  hand(s, defender, 'reflect')
  s = go(pick(s), power(attacker, 'swap', { target: defender }), power(defender, 'reflect'), {
    type: 'skip',
    actor: attacker,
  })
  expect(snapshot(s, defender, 'live').history[0]).not.toHaveProperty('attack')
  while (s.phase === 'result') {
    s = go(s, next)
    if (s.phase === 'pick') s = go(perform(s), { type: 'skip', actor: s.turn.performer })
  }
  while (s.phase === 'awards') s = go(s, next)
  expect(snapshot(s, scheduled, 'live').history[0]).toMatchObject({
    performer: attacker,
    reflectedBy: defender,
    attack: { card: 'swap', actor: attacker },
  })
})
it('does not retain a reflected prompt or its card history after an empty ballot is voided', () => {
  let s = game(2)
  const [a, b] = s.order
  hand(s, a, 'reflect')
  hand(s, b, 'double')
  s = go(
    pick(s),
    power(b, 'double'),
    power(a, 'reflect'),
    { type: 'finish', actor: b },
    { type: 'tick', now: 100000 },
    { type: 'resolve', decision: 'void' },
  )
  for (const h of s.history) {
    expect(h).not.toHaveProperty('attack')
    expect(h).not.toHaveProperty('reflectedBy')
  }
  expect(s.history[0].text).toBeNull()
})
