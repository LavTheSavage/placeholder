import { it, expect } from 'vitest'
import { go, game, lobby, pick, start, power, hand, perform, rejects, expire, next } from './helpers'
import { dispatchPlayer } from '../engine'
import { snapshot } from '../snapshots'
import { validateDare } from '../validation'

it('does not return a matching copy of a flagged dare from a different author', () => {
  const s = go(
    lobby(2, { presets: 0 }),
    { type: 'submitDares', actor: 'p0', dares: ['Do a dance!', 'Draw a cloud'] },
    { type: 'submitDares', actor: 'p1', dares: ['do  a dance', 'Name a star'] },
    start,
  )
  const box = s.deck.find((b) => /^do /i.test(b.text))!
  const shown = expire(go(s, { type: 'openBox', box: box.id, actor: s.turn.performer }))
  const after = go(shown, { type: 'flag', actor: 'p0' })
  expect([after.turn.box, ...after.deck].some((b) => b?.text.toLowerCase().includes('dance'))).toBe(
    false,
  )
})

it('lets a private Peek be flagged without revealing the dare to anyone else', () => {
  const s = game()
  const [p, q] = s.order
  hand(s, p, 'peek', 'peek')
  const a = go(s, power(p, 'peek', { box: 1 }))
  rejects(a, { type: 'flag', actor: q })
  const b = go(a, { type: 'flag', actor: p })
  expect(b.phase).toBe('pick')
  expect(b.deck.map((d) => d.id)).not.toContain(1)
  expect(snapshot(b, p).me?.peek).toBeNull()
  expect(JSON.stringify(snapshot(b))).not.toContain(s.deck[0].text)
  rejects(b, power(p, 'peek', { box: 2 }))
})

it('removes attack labels as well as the multiplier after a free discard', () => {
  const s = pick(game())
  const [p, q] = s.order
  hand(s, q, 'double')
  const after = go(expire(go(s, power(q, 'double'))), { type: 'flag', actor: p })
  expect(snapshot(after)).toMatchObject({ attack: null, multiplier: 1, twist: null })
})

it('cannot swap a live dare onto someone who has left', () => {
  let s = pick(game())
  const [, q, r] = s.order
  hand(s, q, 'swap')
  s = go(s, { type: 'presence', id: r, online: false })
  rejects(s, power(q, 'swap', { target: r }))
})

it('does not waste a Reflect on your own Swap in a two-player room', () => {
  const s = pick(game(2))
  const q = s.order[1]
  hand(s, q, 'swap', 'reflect')
  const swapped = go(s, power(q, 'swap', { target: q }))
  expect(swapped.turn.performer).toBe(q)
  rejects(swapped, power(q, 'reflect'))
})

it('blocks invisible separators used to hide an unsafe phrase', () => {
  expect(() => validateDare('go\u200bsteal')).toThrow()
})

it('does not allow an invisible suffix to bypass a duplicate name check', () => {
  rejects(lobby(), { type: 'join', id: 'new', name: 'Pal 0 \u200d', avatar: 'tiger' })
})

it('does not take author credit away when the host closes a revealed game', () => {
  let s = game(2)
  s.deck[0].author = 'p0'
  s = perform(s)
  s = go(
    s,
    { type: 'finish', actor: s.turn.performer },
    { type: 'vote', actor: s.order[1], yes: true },
    { type: 'rate', actor: 'p0', yes: true },
    { type: 'rate', actor: 'p1', yes: true },
    next,
  )
  s = go(perform(s), { type: 'skip', actor: s.turn.performer }, next)
  while (s.phase === 'awards') s = go(s, next)
  const final = snapshot(s)
  const end = go(s, { type: 'end' })
  expect(snapshot(end).players).toEqual(final.players)
  expect(snapshot(end).standings).toEqual(final.standings)
})

it('rejects duplicate commands while accepting simultaneous votes from separate players', () => {
  const s = perform()
  const [p, q, r] = s.order
  const t = snapshot(s, p).me!.ticket
  const accepted = dispatchPlayer(s, p, { type: 'startTimer' }, t)
  expect(accepted.ok).toBe(true)
  expect(dispatchPlayer(accepted.state, p, { type: 'finish' }, t).ok).toBe(false)
  const voting = go(accepted.state, { type: 'finish', actor: p })
  const v1 = snapshot(voting, q).me!.ticket
  const v2 = snapshot(voting, r).me!.ticket
  const first = dispatchPlayer(voting, q, { type: 'vote', yes: false }, v1)
  expect(first.ok).toBe(true)
  const other = dispatchPlayer(first.state, r, { type: 'vote', yes: true }, v2)
  expect(other.ok).toBe(true)
  expect(other.state.phase).toBe('rating')
  expect(other.state.turn.done).toBe(true)
})

it('a delayed second flag from another player cannot discard the replacement', () => {
  const s = perform()
  const [p, q] = s.order
  const result = dispatchPlayer(s, p, { type: 'flag' }, snapshot(s, p).me!.ticket)
  expect(result.ok).toBe(true)
  expect(result.state.phase).toBe('perform')
  const late = dispatchPlayer(result.state, q, { type: 'flag' }, snapshot(s, q).me!.ticket)
  expect(late.ok).toBe(false)
  expect(late.state).toBe(result.state)
  expect(result.state.history).toHaveLength(1)
})

it('a previous match ticket never works in a rematch', () => {
  const s = lobby()
  const t = snapshot(s, 'p0').me!.ticket
  const fresh = go(s, { type: 'end' }, { type: 'playAgain' })
  expect(dispatchPlayer(fresh, 'p0', { type: 'submitDares', dares: ['Old text'] }, t).ok).toBe(false)
})

it('keeps future turns intact when someone privately discards the last available box', () => {
  const s = game(2, { presets: 2, powers: ['peek'] })
  const p = s.order[0]
  const after = go(s, power(p, 'peek', { box: 2 }), { type: 'flag', actor: p })
  expect(after.phase).toBe('result')
  expect(after.history[0]).toMatchObject({ outcome: 'flagged', text: null, author: null })
  expect(perform(go(after, next)).phase).toBe('perform')
})

it('accepts punctuation-only and emoji dares as distinct, and counts duplicate phrases only once', () => {
  const s = lobby(2, { presets: 0 })
  const repeat = go(s, { type: 'submitDares', actor: 'p0', dares: ['Wave', 'WAVE!', 'wave.'] })
  rejects(repeat, start)
  const okay = go(repeat, { type: 'submitDares', actor: 'p1', dares: ['👏', '🎵'] }, start)
  expect(okay.deck).toHaveLength(3)
})
