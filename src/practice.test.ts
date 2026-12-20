import { expect, it } from 'vitest'
import { advance, apply, ballot, nextVoter, practice, select } from './practice'
import { standings } from './core/awards'

it('shows the exact voter whose ballot is taken, in every practice seat', () => {
  let s = practice(7)
  for (let i = 1; i <= 6; i++) {
    s = select(s, i)
    s = apply(s, { type: 'finish', actor: s.turn.performer })
    const [first, second] = s.order.filter((id) => id !== s.turn.performer)
    expect(nextVoter(s)).toBe(first)
    s = ballot(s, true)
    expect(s.turn.votes).toEqual({ [first]: true })
    expect(nextVoter(s)).toBe(second)
    s = ballot(s, false)
    for (const id of s.order) {
      expect(nextVoter(s)).toBe(id)
      s = ballot(s, true)
      expect(s.turn.rated).toContain(id)
    }
    expect(s.phase).toBe('result')
    s = advance(s)
  }
  expect(s.phase).toBe('finished')
  expect(standings(s).every((p) => p.score === 4 && p.rank === 1)).toBe(true)
})

import { savePractice, loadPractice } from './checkpoint'
it('rebuilds all six turns, both ballots, discards and final scores after refresh', () => {
  for (const seed of [7, 0, 0xffffffff]) {
    let s = practice(seed)
    function roundtrip() {
      const saved = savePractice(seed, s)
      const restored = loadPractice(saved)
      expect(restored).toEqual({ seed, room: s })
      s = restored!.room
    }
    for (let i = 6; i >= 1; i--) {
      roundtrip()
      s = select(s, i)
      roundtrip()
      const actor = s.turn.performer
      if (i === 5 || i === 2) s = apply(s, { type: 'skip', actor })
      else if (i === 3) s = apply(s, { type: 'flag', actor })
      else {
        s = apply(s, { type: 'finish', actor })
        roundtrip()
        for (const yes of [false, i % 2 === 0, true, false, true]) {
          s = ballot(s, yes)
          roundtrip()
        }
      }
      roundtrip()
      s = advance(s)
    }
    roundtrip()
  }
})

it('cannot reconstruct individual ratings from the saved preferences', () => {
  let s = select(practice(7), 1)
  s = apply(s, { type: 'finish', actor: s.turn.performer })
  s = ballot(ballot(s, true), true)
  const a = savePractice(7, ballot(ballot(s, true), false))
  const b = savePractice(7, ballot(ballot(s, false), true))
  expect(a).toBe(b)
  expect(a).not.toContain('rated')
  expect(a).not.toContain(s.turn.box!.text)
})
it('ignores damaged saves and keeps reloads bounded', () => {
  const original = JSON.parse(savePractice(7, select(practice(7), 1)))
  for (const raw of [
    null,
    '',
    '[',
    'x'.repeat(5000),
    'null',
    '{"version":1}',
    JSON.stringify({ ...original, phase: 'finished' }),
    JSON.stringify({ ...original, steps: Array(7).fill(original.steps[0]) }),
    JSON.stringify({
      ...original,
      steps: [{ ...original.steps[0], outcome: 'rating', completion: { yes: 1e9, no: 0 } }],
    }),
  ]) {
    expect(loadPractice(raw)).toBeNull()
  }
})
