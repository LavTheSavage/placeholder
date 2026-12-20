import { it, expect } from 'vitest'
import { normalizeCode, roomCode, validPhoto, safeLook, type Profile } from './Transport'
import { hostAction, join, newMatch, liveView, playerAction } from './match'
import type { PlayerAction, Room } from '../core/types'
const mina: Profile = { avatar: 'frog', name: 'Mina', photo: '' }
const guest: Profile = { avatar: 'bunny', name: 'Jay', photo: '' }
const room = () => join(newMatch(173, 'm', mina), 'j', guest).state
function submit(s: Room, id: string, action: PlayerAction) {
  const r = playerAction(s, id, action, liveView(s, id).me!.ticket)
  if (!r.ok) throw Error(r.error)
  return r.state
}
it('normalizes ambiguous characters consistently in host suffix and pasted code', () => {
  expect(roomCode('abcDEFghiJOi2')).toEqual(normalizeCode('gH-1j 012'))
})
it('accepts illustrated profiles and strips unrelated data from a look', () => {
  expect(safeLook(guest)).toEqual({ avatar: 'bunny', photo: '' })
  expect(safeLook({ ...mina, avatar: 'unknown' } as unknown as Profile)).toBeNull()
})
it('does not relay URLs, SVG, malformed or oversized images', () => {
  for (const photo of [
    'https://example.com/p',
    'data:image/svg+xml;base64,AAAA',
    'data:image/jpeg;base64,wrong',
    'data:image/jpeg;base64,/9j/' + 'A'.repeat(24576),
    undefined,
  ]) {
    expect(validPhoto(photo)).toBe(false)
  }
  expect(join(room(), 'x', { ...mina, name: 'Sam', photo: 'not a thumbnail' }).ok).toBe(false)
})
it('starts with all eight cards and a one-in-five gold chance', () => {
  const s = room()
  expect(s.settings.powers).toEqual([
    'double',
    'swap',
    'steal',
    'block',
    'reflect',
    'peek',
    'reroll',
    'twist',
  ])
  expect(s.settings.goldChance).toEqual(0.2)
})
it('recognizes reconnects by seat identity and rejects a different seat with the same name', () => {
  const s = hostAction(room(), { type: 'presence', id: 'j', online: false }).state
  expect(join(s, 'new', guest).ok).toBe(false)
  const r = join(s, 'j', guest)
  expect(r.state.players).toHaveLength(2)
  expect(r.state.players[1].online).toBe(true)
})
it('keeps submissions and tickets private and rejects duplicates and host actions', () => {
  const s = room()
  const ticket = liveView(s, 'j').me!.ticket
  const command: PlayerAction = { type: 'submitDares', dares: ['Pretend you are a duck'] }
  const after = submit(s, 'j', command)
  expect(playerAction(after, 'j', command, ticket).ok).toBe(false)
  expect(JSON.stringify(liveView(after, 'm'))).not.toContain('duck')
  expect(playerAction(s, 'j', { type: 'start' } as unknown as PlayerAction, ticket).ok).toBe(false)
})
it('keeps authors private through all six awards, reveals the replay and promotes spectators', () => {
  let s = hostAction(room(), {
    type: 'configure',
    settings: { presets: 0, minimum: 1, rounds: 1 },
  }).state
  s = submit(s, 'j', { type: 'submitDares', dares: ['Dance in place'] })
  s = submit(s, 'm', { type: 'submitDares', dares: ['Sing about a pencil'] })
  s = hostAction(s, { type: 'start' }).state
  s = join(s, 'x', { ...guest, name: 'Sita' }).state
  expect(liveView(s, 'x').me).toBeNull()
  expect(JSON.stringify(liveView(s, 'x'))).not.toContain('Dance in place')
  for (const id of s.order) {
    const voter = id === 'j' ? 'm' : 'j'
    s = submit(s, id, { type: 'openBox', box: s.deck[0].id })
    expect(liveView(s, voter).dare).toBeNull()
    s = hostAction(s, { type: 'tick', now: s.deadline! }).state
    s = submit(s, id, { type: 'finish' })
    s = submit(s, voter, { type: 'vote', yes: true })
    s = submit(s, id, { type: 'rate', yes: true })
    s = submit(s, voter, { type: 'rate', yes: true })
    const v = liveView(s, voter)
    expect(v.history).toHaveLength(1)
    expect(v.history[0]).not.toHaveProperty('author')
    expect(v.history[0]).not.toHaveProperty('rating')
    s = hostAction(s, { type: 'next' }).state
  }
  for (let i = 1; i <= 6; i++) {
    const ceremony = liveView(s, 'x')
    expect(ceremony.phase).toBe('awards')
    expect(ceremony.awards).toHaveLength(i)
    expect(ceremony.standings).toEqual([])
    expect(ceremony.players.filter((p) => !p.spectator).map((p) => p.score)).toEqual([2, 2])
    for (const h of ceremony.history) {
      expect(h).not.toHaveProperty('author')
      expect(h).not.toHaveProperty('rating')
    }
    s = hostAction(s, { type: 'next' }).state
  }
  const reveal = liveView(s, 'x')
  expect(reveal.phase).toBe('reveal')
  expect(reveal.history.map((h) => h.author).sort()).toEqual(['j', 'm'])
  expect(reveal.history.every((h) => h.bonus === 1 && h.rating?.yes === 1)).toBe(true)
  s = hostAction(s, { type: 'next' }).state
  const final = liveView(s, 'x')
  expect(final.phase).toBe('finished')
  expect(final.history).toEqual(reveal.history)
  expect(final.standings.map((p) => p.score)).toEqual([3, 3])
  expect(hostAction(s, { type: 'playAgain' }).state.players.every((p) => !p.spectator)).toBe(true)
})

function dealt() {
  const lobby = hostAction(room(), {
    type: 'configure',
    settings: { minimum: 0, rounds: 1, presets: 4, goldChance: 1 },
  }).state
  return hostAction(lobby, { type: 'start' }).state
}
it('limits a private peek and replacement choices to the performer across a rejoin', () => {
  let s = dealt()
  const [active, other] = s.order
  s.players.find((p) => p.id === active)!.hand = ['peek', 'reroll']
  const [box, spare] = s.deck
  s = join(s, 'spectator', { ...guest, name: 'New seat' }).state
  expect(liveView(s, active).me?.canPeek).toBe(true)
  s = submit(s, active, { type: 'playPowerup', card: 'peek', box: box.id })
  s = hostAction(s, { type: 'presence', id: active, online: false }).state
  s = join(s, active, active === 'm' ? mina : guest).state
  expect(liveView(s, active).me?.peek).toEqual({ id: box.id, text: box.text })
  expect(liveView(s, active).me?.canPeek).toBe(false)
  for (const id of [other, 'spectator']) expect(JSON.stringify(liveView(s, id))).not.toContain(box.text)
  s = submit(s, active, { type: 'openBox', box: box.id })
  expect(liveView(s, active).me?.peek).toBeNull()
  s = hostAction(s, { type: 'tick', now: s.deadline! }).state
  const v = liveView(s, active)
  expect(v.me?.canReroll).toBe(true)
  expect(v.deck).toHaveLength(3)
  expect(Object.keys(v.deck[0]).sort()).toEqual(['gold', 'id', 'wrap'])
  expect(JSON.stringify(v)).not.toContain(spare.text)
  for (const id of [other, 'spectator']) expect(liveView(s, id).deck).toEqual([])
  s = submit(s, active, { type: 'playPowerup', card: 'reroll', box: spare.id })
  expect(liveView(s, other).dare).toBe(spare.text)
  expect(liveView(s, active).deck).toHaveLength(0)
  expect(liveView(s, other).players.find((p) => p.id === active)?.score).toBe(-1)
})
it('publishes a reflected attack without exposing hands and removes it on a void vote', () => {
  let s = dealt()
  const [active, other] = s.order
  s.players.find((p) => p.id === active)!.hand = ['reflect', 'steal']
  s.players.find((p) => p.id === other)!.hand = ['double', 'block']
  s = submit(s, active, { type: 'openBox', box: s.deck[0].id })
  s = submit(s, other, { type: 'playPowerup', card: 'double' })
  s = submit(s, active, { type: 'playPowerup', card: 'reflect' })
  for (const id of s.order) {
    const v = liveView(s, id)
    expect(v.reflected).toBe(true)
    expect(v.multiplier).toBe(2)
    expect(v.performer).toBe(other)
    expect(v.players.every((p) => !('hand' in p) && !('offers' in p))).toBe(true)
    expect(v.me?.hand).toEqual([id === active ? 'steal' : 'block'])
  }
  const prompt = s.turn.box!.text
  s = submit(s, other, { type: 'finish' })
  s = hostAction(s, { type: 'tick', now: s.deadline! }).state
  s = hostAction(s, { type: 'resolve', decision: 'void' }).state
  expect(liveView(s, other).history[0]).toMatchObject({ text: null, points: 0 })
  expect(JSON.stringify(liveView(s, other))).not.toContain(prompt)
})
it('keeps full-hand offers private and preserves the three-card cap after a gold reward', () => {
  let s = dealt()
  const [active, other] = s.order
  s.players.find((p) => p.id === active)!.hand = ['reflect', 'steal', 'peek']
  s = submit(s, active, { type: 'openBox', box: s.deck[0].id })
  s = hostAction(s, { type: 'tick', now: s.deadline! }).state
  s = submit(s, active, { type: 'finish' })
  s = submit(s, other, { type: 'vote', yes: true })
  for (const id of s.order) s = submit(s, id, { type: 'rate', yes: true })
  const v = liveView(s, active)
  expect(v.me?.offers).toHaveLength(1)
  expect(liveView(s, other).me?.offers).toEqual([])
  expect(liveView(s, other).players.every((p) => !('offers' in p))).toBe(true)
  s = submit(s, active, { type: 'offer', replace: 1 })
  expect(liveView(s, active).me?.hand).toEqual(['reflect', v.me?.offers[0], 'peek'])
  expect(liveView(s, active).me?.offers).toEqual([])
})
it('keeps the board small and reconciles 300 tied dares at the ten-seat, thirty-round limit', () => {
  let s = newMatch(9271, 'seat0', mina)
  for (let i = 1; i < 10; i++) s = join(s, 'seat' + i, { ...guest, name: 'Pal ' + i }).state
  s = hostAction(s, {
    type: 'configure',
    settings: { rounds: 30, minimum: 3, presets: 0, powers: [] },
  }).state
  for (const p of s.players) {
    const dares = Array.from({ length: 30 }, (_, i) =>
      ('बिस्तारै गाउनुहोस् ' + p.id + ' ' + i + ' ').padEnd(140, 'क'),
    )
    s = submit(s, p.id, { type: 'submitDares', dares })
  }
  s = hostAction(s, { type: 'start' }).state
  expect(s.deck).toHaveLength(300)
  for (let i = 0; i < 300; i++) {
    const active = s.turn.performer
    s = submit(s, active, { type: 'openBox', box: s.deck[0].id })
    s = hostAction(s, { type: 'tick', now: s.deadline! }).state
    s = submit(s, active, { type: 'finish' })
    for (const id of s.order) if (id !== active) s = submit(s, id, { type: 'vote', yes: true })
    for (const id of s.order) s = submit(s, id, { type: 'rate', yes: true })
    if (i === 299) {
      for (const id of s.order) {
        const board = liveView(s, id)
        expect(board.history).toHaveLength(1)
        expect(Buffer.byteLength(JSON.stringify(board))).toBeLessThan(8192)
      }
    }
    s = hostAction(s, { type: 'next' }).state
  }
  const ceremony = liveView(s, 'seat0')
  expect(ceremony.awards[0].boxes).toHaveLength(300)
  expect(ceremony.history.some((h) => 'author' in h)).toBe(false)
  for (let i = 0; i < 7; i++) s = hostAction(s, { type: 'next' }).state
  const v = liveView(s, 'seat0')
  expect(v.phase).toBe('finished')
  expect(v.history).toHaveLength(300)
  expect(v.history.every((h) => h.rating?.yes === 9 && h.bonus === 3)).toBe(true)
  expect(v.standings).toHaveLength(10)
  expect(v.standings.every((row) => row.score === 150 && row.rank === 1 && row.likes === 270)).toBe(true)
  expect(Buffer.byteLength(JSON.stringify(v))).toBeLessThan(900000)
}, 120000)
