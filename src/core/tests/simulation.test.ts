import { it, expect } from 'vitest'
import { draw, random } from '../random'
import { dispatch } from '../engine'
import { standings } from '../awards'
import { player } from '../validation'
import { lobby, go, start, next, power, expire } from './helpers'
import type { Action } from '../types'

// The test's choice generator is separate from the room's shuffle. Only cards
// actually dealt by the engine are played. Report a reproducible seed on failure.
it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])(
  'accounts for every point across 12 mixed games with %i seats',
  (n) => {
    for (let seed = 1; seed <= 12; seed++) {
      const rng = { seed: seed * 101 + n }
      const roll = (chance: number) => random(rng) < chance
      let s = lobby(
        n,
        { rounds: 3, presets: seed % 3 === 0 ? 0 : 5, minimum: 3, goldChance: seed % 2 ? 1 : 0.2 },
        seed,
      )
      for (const p of s.players)
        s = go(s, {
          type: 'submitDares',
          actor: p.id,
          dares: [1, 2, 3].map((i) => 'Draw ' + p.id + ' as cartoon number ' + i),
        })
      s = go(s, start)
      const count = s.deck.length
      function attempt(action: Action) {
        const result = dispatch(s, action)
        if (result.ok) s = result.state
        return result.ok
      }
      for (let turn = 0; turn < 3 * n; turn++) {
        expect(s.phase).toBe('pick')
        const id = s.turn.scheduled
        expect(id).toBe(s.order[turn % n])
        for (const p of s.players) {
          if (p.offers.length) s = go(s, { type: 'offer', actor: p.id, replace: roll(0.75) ? 1 : null })
        }
        if (player(s, id).hand.includes('peek'))
          attempt(power(id, 'peek', { box: draw(rng, s.deck).id }))
        s = go(s, { type: 'openBox', actor: id, box: draw(rng, s.deck).id })
        for (const attacker of s.players) {
          if (attacker.id === id || s.turn.attack) continue
          for (const card of attacker.hand) {
            if (attempt(power(attacker.id, card, { target: draw(rng, s.order), twist: 'silly' }))) break
          }
        }
        const defender = s.turn.performer
        for (const card of player(s, defender).hand) {
          if ((card === 'reflect' || card === 'block') && attempt(power(defender, card))) break
        }
        if (s.phase === 'reaction') s = expire(s)
        const who = s.turn.performer
        if (s.phase === 'perform') {
          if (player(s, who).hand.includes('reroll')) attempt(power(who, 'reroll'))
          if (roll(0.12)) s = go(s, { type: 'flag', actor: draw(rng, s.order) })
        }
        if (s.phase === 'perform') {
          s = go(s, { type: roll(0.13) ? 'skip' : 'finish', actor: who })
        }
        if (s.phase === 'completion') {
          for (const actor of s.order)
            if (actor !== who) s = go(s, { type: 'vote', actor, yes: roll(0.53) })
          for (const actor of s.order) s = go(s, { type: 'rate', actor, yes: roll(0.68) })
        }
        expect(s.phase).toBe('result')
        expect(s.players.every((p) => p.hand.length <= 3)).toBe(true)
        expect(s.deck.length + s.history.length).toBe(count)
        s = go(s, next)
      }
      expect(s.phase).toBe('awards')
      expect(new Set(s.history.map((h) => h.box)).size).toBe(s.history.length)
      for (const row of standings(s)) {
        const performed = s.history.filter((h) => h.performer === row.id)
        const wins = performed.filter((h) => h.outcome === 'done')
        const earned = wins.reduce((v, h) => v + 2 * h.multiplier, 0)
        const penalties =
          performed.filter((h) => h.outcome === 'rerolled').length +
          Math.max(0, performed.filter((h) => h.outcome === 'skipped').length - 1)
        const written = s.history.filter((h) => h.author === row.id)
        const bonus = written.reduce((v, h) => v + Math.min(3, h.rating.yes), 0)
        expect(row.score, 'seed ' + seed).toBe(earned + bonus - penalties)
        expect(row.completed).toBe(wins.length)
        expect(row.likes).toBe(written.reduce((v, h) => v + h.rating.yes, 0))
      }
    }
  },
  15000,
)
