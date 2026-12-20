import home from '../data/packs/home.json'
import travel from '../data/packs/travel.json'
import sleepover from '../data/packs/sleepover.json'
import classroom from '../data/packs/classroom.json'
import party from '../data/packs/party.json'
import { random, shuffled } from './random'
import { ensure, normalized } from './validation'
import type { Room, Settings, Box } from './types'

export const packs = { home, travel, sleepover, party, classroom }
const levels = ['chill', 'normal', 'wild']
export function available(settings: Settings) {
  return settings.packs
    .flatMap((id) => packs[id])
    .filter((d) => levels.indexOf(d.intensity) <= levels.indexOf(settings.intensity))
}
export const promptKey = (text: string) => normalized(text).trim() || text.normalize('NFKC')
export function buildDeck(s: Room): Box[] {
  // Each player gets the same chance of credit for a shared prompt, even if they
  // submitted it repeatedly. A discard can never bring the same wording back.
  const custom = new Map<string, { text: string; author: string }>()
  for (const p of shuffled(
    s,
    s.players.filter((p) => !p.spectator && p.submissions.length),
  )) {
    for (const text of p.submissions) custom.set(promptKey(text), { text, author: p.id })
  }
  const pool = available(s.settings).filter((d) => !custom.has(promptKey(d.text)))
  ensure(
    pool.length >= s.settings.presets,
    `Only ${pool.length} distinct presets fit. Add a pack or lower the count.`,
  )
  const presets = shuffled(s, pool)
    .slice(0, s.settings.presets)
    .map((d) => ({ text: d.text, author: null }))
  const mixed = shuffled(s, [...custom.values(), ...presets])
  ensure(
    mixed.length >= s.order.length * s.settings.rounds,
    'Add more distinct dares or reduce the round count.',
  )
  return mixed.map((d, i) => ({
    ...d,
    id: i + 1,
    wrap: i % 12,
    gold: s.settings.powers.length > 0 && random(s) < s.settings.goldChance,
  }))
}
export function spare(s: Room) {
  // The current box is already out of the deck. Reserve one for each future turn.
  return s.deck.length > s.settings.rounds * s.order.length - s.index - 1
}
export function take(s: Room, id: number) {
  const i = s.deck.findIndex((b) => b.id === id)
  ensure(i >= 0, 'Pick a sealed box.')
  return s.deck.splice(i, 1)[0]
}
