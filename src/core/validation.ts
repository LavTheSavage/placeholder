import { powerIds } from '../data/powerups'
import blocklist from '../data/blocklist.json'
import type { Settings, Room, Player } from './types'

export class RuleError extends Error {}
export function ensure(value: unknown, message: string): asserts value {
  if (!value) throw new RuleError(message)
}
export function integer(n: number, min: number, max: number) {
  return Number.isSafeInteger(n) && n >= min && n <= max
}
export function player(s: Room, id: string): Player {
  const found = s.players.find((p) => p.id === id)
  ensure(found, 'Unknown player.')
  return found
}
export function phase(s: Room, ...allowed: Room['phase'][]) {
  ensure(allowed.includes(s.phase), 'That action is out of turn.')
}
export function validSettings(o: Settings) {
  ensure(
    integer(o.rounds, 1, 30) &&
      integer(o.minimum, 0, 10) &&
      integer(o.presets, 0, 125) &&
      integer(o.voteSeconds, 1, 120) &&
      integer(o.ratingSeconds, 1, 120) &&
      integer(o.performanceSeconds, 0, 600) &&
      Number.isFinite(o.goldChance) &&
      o.goldChance >= 0 &&
      o.goldChance <= 1,
    'Check the round, timer and deck settings.',
  )
  ensure(['chill', 'normal', 'wild'].includes(o.intensity), 'Choose a preset intensity.')
  for (const [items, pool] of [
    [o.packs, ['home', 'travel', 'sleepover', 'party', 'classroom']],
    [o.powers, powerIds],
  ] as const) {
    ensure(
      Array.isArray(items) &&
        new Set(items).size === items.length &&
        items.every((id) => (pool as readonly string[]).includes(id)),
      'Unknown or repeated pack or power.',
    )
  }
}

// Strip invisible formatting and normalize punctuation before matching whole phrases.
export function normalized(text: string) {
  return (
    ' ' +
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\p{Cf}/gu, '')
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
      .trim() +
    ' '
  )
}
const terms = blocklist.map(normalized)
export function clean(text: string, length: number) {
  ensure(typeof text === 'string', 'Use plain text.')
  const value = text
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/gu, ' ')
    .trim()
  ensure(
    value.replace(/[\p{Cf}\p{M}]/gu, '').trim() && [...value].length <= length,
    `Enter 1 to ${length} characters.`,
  )
  return value
}
export function validateDare(text: string) {
  const value = clean(text, 140)
  // A zero-width mark can sit inside a word or between two words.
  const words = normalized(text)
  const spaced = normalized(text.replace(/\p{Cf}/gu, ' '))
  ensure(
    !terms.some((term) => words.includes(term) || spaced.includes(term)),
    'Let’s keep it safe and kind. Try rewriting that dare.',
  )
  return value
}
