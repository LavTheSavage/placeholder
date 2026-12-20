import { describe, expect, it } from 'vitest'
import { createRoom, defaults, dispatchPlayer } from '../engine'
import { available, packs } from '../boxes'
import { draw } from '../random'
import { snapshot } from '../snapshots'
import { validateDare } from '../validation'
import { powerIds } from '../../data/powerups'
import twists from '../../data/twists.json'
import { game, go, lobby, rejects, start } from './helpers'
import type { Settings, Action, PlayerAction } from '../types'

describe('setup', () => {
  it('pins the announced defaults and data contracts', () => {
    expect(defaults()).toMatchObject({
      rounds: 3,
      minimum: 3,
      presets: 10,
      voteSeconds: 10,
      ratingSeconds: 8,
      performanceSeconds: 30,
      goldChance: 0.2,
      intensity: 'normal',
    })
    expect(powerIds).toHaveLength(8)
    expect(new Set(twists.map((t) => t.id)).size).toBe(8)
    expect(Object.keys(packs)).toHaveLength(5)
    const texts = new Set<string>()
    for (const pack of Object.values(packs)) {
      expect(pack).toHaveLength(25)
      for (const d of pack) {
        expect(['chill', 'normal', 'wild']).toContain(d.intensity)
        texts.add(validateDare(d.text))
      }
    }
    expect(texts.size).toBe(125)
    expect(() => draw({ seed: 1 }, [])).toThrow()
  })
  it('fits presets to the selected ceiling and leaves player writing untouched', () => {
    const s = lobby(2, { presets: 9, packs: ['travel'], intensity: 'chill' })
    expect(available(s.settings)).toHaveLength(9)
    expect(available({ ...s.settings, intensity: 'normal' })).toHaveLength(18)
    expect(available({ ...s.settings, intensity: 'wild' })).toHaveLength(25)
    const d = go(s, { type: 'submitDares', actor: 'p0', dares: ['  Invent a wild dance! '] }, start)
    expect(d.deck.filter((b) => b.author)).toMatchObject([
      { text: 'Invent a wild dance!', author: 'p0' },
    ])
    expect(
      d.deck
        .filter((b) => !b.author)
        .every((b) => packs.travel.some((p) => p.text === b.text && p.intensity === 'chill')),
    ).toBe(true)
  })
  it('checks minimum, replacement submissions, capacity, and deck size', () => {
    let s = lobby(2, { minimum: 1, presets: 0, rounds: 2 })
    rejects(s, start)
    s = go(
      s,
      { type: 'submitDares', actor: 'p0', dares: ['one', 'two', 'three'] },
      { type: 'submitDares', actor: 'p0', dares: ['one'] },
      { type: 'submitDares', actor: 'p1', dares: ['other'] },
    )
    rejects(s, start)
    s = go(s, { type: 'configure', settings: { presets: 2 } }, start)
    expect(s.deck).toHaveLength(4)
    expect(s.players.every((p) => p.submissions.length === 0)).toBe(true)
    rejects(
      s,
      { type: 'configure', settings: { rounds: 3 } },
      { type: 'submitDares', actor: 'p0', dares: [] },
      start,
    )
    rejects(lobby(2, { presets: 10, intensity: 'chill' }), start)
    rejects(lobby(2, { presets: 1, packs: [] }), start)
    rejects(lobby(1), start)
    rejects(lobby(10), { type: 'join', id: 'extra', name: 'Extra', avatar: 'bear' })
  })
  it('rejects ambiguous identities, unknown players and offline commands', () => {
    const add = { type: 'join', name: 'Other', avatar: 'frog', id: 'new' } as const
    let s = lobby()
    rejects(
      s,
      { ...add, name: ' PAL   0 ' },
      { ...add, name: '   ' },
      { ...add, id: 'p0' },
      { ...add, id: '__proto__' },
      { ...add, id: 'constructor' },
      { ...add, avatar: 'dino' } as unknown as Action,
      { type: 'remove', id: 'none' },
      { type: 'presence', id: 'p0', online: 1 } as unknown as Action,
    )
    s = go(s, { type: 'presence', id: 'p0', online: false })
    rejects(s, start, { type: 'submitDares', actor: 'p0', dares: ['wave'] })
    expect(go(s, { type: 'remove', id: 'p0' }, start).order).toHaveLength(2)
  })
  it('preserves identities on reconnect and promotes late joiners on rematch', () => {
    const s = game()
    const a = go(
      s,
      { type: 'join', id: 'late', name: 'Late', avatar: 'bear' },
      { type: 'presence', id: 'p0', online: false },
      { type: 'presence', id: 'p0', online: true },
    )
    expect(snapshot(a, 'p0').me?.hand).toEqual(s.players[0].hand)
    expect(snapshot(a, 'late').me).toBeNull()
    rejects(
      a,
      { type: 'openBox', actor: 'late', box: 1 },
      { type: 'remove', id: 'late' },
      { type: 'playAgain' },
    )
    const b = go(a, { type: 'presence', id: 'p1', online: false }, { type: 'end' })
    rejects(b, { type: 'end' })
    const c = go(b, { type: 'playAgain' })
    expect(c.phase).toBe('lobby')
    expect(c.players.map((p) => p.id)).toEqual(['p0', 'p2', 'late'])
    expect(c.players.every((p) => !p.spectator)).toBe(true)
    expect(c.settings).toEqual(s.settings)
  })
  it.each([
    { rounds: 0 },
    { minimum: 11 },
    { voteSeconds: -1 },
    { ratingSeconds: 1.5 },
    { performanceSeconds: 601 },
    { goldChance: 1.1 },
    { goldChance: NaN },
    { packs: ['travel', 'travel'] },
    { powers: ['fake'] },
    { intensity: 'extra' },
    { secret: 'oops' },
    { presets: 126 },
  ])('rejects invalid options %j', (patch) => {
    expect(() => createRoom(0, patch as Partial<Settings>)).toThrow()
  })
  it('restricts host control to the trusted API', () => {
    const s = lobby()
    const ticket = snapshot(s, 'p0').me!.ticket
    expect(dispatchPlayer(s, 'p0', start as unknown as PlayerAction, ticket).ok).toBe(false)
    expect(dispatchPlayer(s, 'p0', null as unknown as PlayerAction, ticket).ok).toBe(false)
    const a = dispatchPlayer(
      s,
      'p0',
      {
        type: 'submitDares',
        actor: 'p1',
        dares: ['Wave'],
      } as PlayerAction,
      ticket,
    )
    expect(a.state.players[0].submissions).toEqual(['Wave'])
    rejects(s, { type: 'bad' } as unknown as Action)
    expect(() => createRoom(-1)).toThrow()
  })
})
describe('safety', () => {
  it.each([
    '',
    '  ',
    'a'.repeat(141),
    'Go STEAL!',
    'sTeAl',
    'Self-harm',
    'hurt YOURSELF',
    'ＫＩＬＬ',
    'st\u200beal',
    'चोरी गर',
    'thappad hana',
    'Take drugs',
  ])('blocks unsafe or invalid input %j', (text) => {
    rejects(lobby(), { type: 'submitDares', actor: 'p0', dares: ['Wave', text] })
  })
  it('accepts Unicode and avoids substring matches', () => {
    for (const value of ['skillful', 'Show a robot doing karate', 'नमस्ते साथी', '🥟'.repeat(140)])
      expect(validateDare(value)).toBe(value)
    expect(() => validateDare(null as unknown as string)).toThrow()
    rejects(lobby(), { type: 'submitDares', actor: 'p0', dares: Array(101).fill('hey') })
  })
})
