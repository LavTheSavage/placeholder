import type { Context, Room, Power } from './types'
import { enter, reward } from './turns'
import { ensure, integer, phase, player } from './validation'
import { draw, random, shuffled } from './random'

export const games = {
  dice: 'Lucky roll',
  guess: 'Closest number',
  tap: 'Quick tap',
  circle: 'Perfect circle',
  quiz: 'Trivia rush',
  group: 'Know your crew',
  timer: 'Stop the clock',
}
export type Game = keyof typeof games
export type Stroke = [number, number][]
export type Attempt = number | Stroke
type Mark = { id: string; score: number; label: string }
export interface Challenge {
  kind: Game
  contestants: string[]
  start: number
  target: number
  question: string
  choices: string[]
  answers: number[]
  marks: Mark[]
  winners: string[]
  prizes: { id: string; card: Power }[]
}

const trivia = [
  ['How many sides does a hexagon have?', '6', '5', '7', '8'],
  ['Which planet is called the red planet?', 'Mars', 'Venus', 'Jupiter', 'Earth'],
  ['What is the capital of Nepal?', 'Kathmandu', 'Pokhara', 'Bhaktapur', 'Dharan'],
  ['How many minutes are in three hours?', '180', '120', '210', '300'],
  ['What do bees make from nectar?', 'Honey', 'Silk', 'Milk', 'Salt'],
  ['Which is the largest ocean?', 'Pacific', 'Atlantic', 'Indian', 'Arctic'],
  ['What is 12 × 8?', '96', '92', '86', '104'],
  ['How many hearts does an octopus have?', '3', '1', '2', '4'],
  ['What is the square root of 144?', '12', '14', '16', '11'],
  ['Which of these is a mammal?', 'Dolphin', 'Shark', 'Trout', 'Seahorse'],
  ['How many strings does a standard violin have?', '4', '5', '6', '7'],
  ['Which is the only even prime number?', '2', '4', '0', '8'],
]

export const menuSeconds = 25

export function canOfferBonus(s: Room) {
  return (
    s.phase === 'pick' &&
    !s.bonus &&
    s.settings.powers.length > 0 &&
    s.players.filter((p) => p.online && !p.spectator).length >= 2
  )
}

export function chooseBonus(ctx: Context) {
  ensure(canOfferBonus(ctx.state), 'Wait for a new turn with cards and two connected players.')
  // Changing stage invalidates any gift pick already in transit. Only a real
  // challenge uses up the one opportunity for this turn.
  enter(ctx, 'choosing', menuSeconds * 1000)
}
export function beginBonus(ctx: Context, kind: Game | 'random') {
  const s = ctx.state
  phase(s, 'choosing')
  ensure(!s.bonus && s.settings.powers.length, 'Play one minigame per turn with cards enabled.')
  const people = s.order.map((id) => player(s, id))
  const contestants = people.filter((p) => p.online).map((p) => p.id)
  ensure(contestants.length >= 2, 'Wait for two connected players.')
  ensure(
    typeof kind === 'string' && (kind === 'random' || Object.hasOwn(games, kind)),
    'Unknown minigame.',
  )
  const eligible = (Object.keys(games) as Game[]).filter((k) => k !== 'group' || s.index > 0)
  if (kind === 'random') kind = draw(s, eligible)
  const b: Challenge = {
    kind,
    contestants,
    start: s.now,
    target: 0,
    question: '',
    choices: [],
    answers: [],
    marks: [],
    winners: [],
    prizes: [],
  }
  if (kind === 'guess') b.target = 1 + Math.floor(random(s) * 100)
  if (kind === 'timer') {
    b.target = draw(s, [3000, 4000, 5000, 6000, 7000])
    b.start += 3000
  }
  if (kind === 'tap') b.start += 2400 + Math.floor(random(s) * 2600)
  if (kind === 'quiz') {
    const [question, ...choices] = draw(s, trivia)
    b.question = question
    b.choices = shuffled(s, choices)
    b.answers = [b.choices.indexOf(choices[0])]
  }
  if (kind === 'group') {
    ensure(s.index > 0, 'Finish one turn to unlock crew questions.')
    // Ask only about public records. Secret writer likes stay out of the question pool.
    const categories = [
      { text: 'Who has the most points?', values: people.map((p) => p.points) },
      { text: 'Who has completed the most dares?', values: people.map((p) => p.completed) },
      { text: 'Who has used the most skips?', values: people.map((p) => p.skips) },
      {
        text: 'Who got the most Done votes in total?',
        values: people.map((p) =>
          s.history.filter((h) => h.performer === p.id).reduce((sum, h) => sum + h.completion.yes, 0),
        ),
      },
    ]
    if (s.previousLikes.length && people.every((p) => s.previousLikes.some((row) => row.id === p.id))) {
      categories.push({
        text: 'Who earned the most writer likes last game?',
        values: people.map((p) => s.previousLikes.find((row) => row.id === p.id)!.likes),
      })
    }
    const varied = categories.filter((c) => new Set(c.values).size > 1)
    const q = varied.length ? draw(s, varied) : categories[0]
    b.question = q.text
    b.choices = people.map((p) => p.name)
    b.answers = q.values.flatMap((value, i) => (value === Math.max(...q.values) ? [i] : []))
  }
  s.bonus = b
  enter(ctx, 'mini', b.start - s.now + (kind === 'circle' ? 25000 : kind === 'tap' ? 8000 : 16000))
}

// Normalize by path length so the input device's sampling rate does not score extra points.
export function roundness(points: Stroke) {
  ensure(
    Array.isArray(points) &&
      points.length >= 10 &&
      points.length <= 400 &&
      points.every((pt) => Array.isArray(pt) && pt.length === 2 && pt.every((n) => integer(n, 0, 1000))),
    'Draw one complete circle.',
  )
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2,
    cy = (Math.max(...ys) + Math.min(...ys)) / 2
  const r = (Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys)) / 4
  ensure(r >= 65, 'Try a bigger circle.')
  let length = 0,
    error = 0,
    sweep = 0,
    travel = 0
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    const d = Math.hypot(x - u, y - v)
    length += d
    const delta = Math.atan2(
      (x - cx) * (v - cy) - (y - cy) * (u - cx),
      (x - cx) * (u - cx) + (y - cy) * (v - cy),
    )
    sweep += delta
    travel += Math.abs(delta)
    for (const f of [0.25, 0.75])
      error += (d * Math.abs(Math.hypot(x + (u - x) * f - cx, y + (v - y) * f - cy) - r)) / 2
  }
  const gap = Math.hypot(xs[0] - xs.at(-1)!, ys[0] - ys.at(-1)!)
  const tau = Math.PI * 2
  const penalty =
    (2 * error) / (length * r) +
    gap / (4 * r) +
    Math.abs(length / (tau * r) - 1) * 0.55 +
    Math.abs(Math.abs(sweep) / tau - 1) +
    Math.abs(travel / tau - 1) * 0.5
  return Math.max(0, Math.round(1000 * (1 - penalty)))
}

export function submitBonus(ctx: Context, id: string, value: Attempt) {
  const s = ctx.state
  phase(s, 'mini')
  const b = s.bonus!
  ensure(b.contestants.includes(id) && !b.marks.some((m) => m.id === id), 'One entry per player.')
  const elapsed = s.now - b.start
  let score = 0,
    label = ''
  if (b.kind === 'circle') {
    ensure(Array.isArray(value), 'Draw a circle.')
    score = roundness(value)
    label = (score / 10).toFixed(1) + '%'
  } else {
    ensure(typeof value === 'number' && Number.isSafeInteger(value), 'Invalid entry.')
    if (b.kind === 'dice') {
      score = 1 + Math.floor(random(s) * 6)
      label = String(score)
    } else if (b.kind === 'guess') {
      ensure(integer(value, 1, 100), 'Choose a number from 1 to 100.')
      score = 100 - Math.abs(value - b.target)
      label = String(value)
    } else if (b.kind === 'tap' || b.kind === 'timer') {
      // The host clock determines elapsed time. No client-supplied score is accepted.
      // A phone that tapped during Wait stays out even if the tap arrived after GO.
      if (elapsed < 0 || (b.kind === 'tap' && value === -1)) label = 'Too soon'
      else {
        score = 20000 - Math.abs(elapsed - b.target)
        label = b.kind === 'tap' ? elapsed + ' ms' : (elapsed / 1000).toFixed(3) + ' s'
      }
    } else {
      ensure(integer(value, 0, b.choices.length - 1), 'Choose one answer.')
      score = b.answers.includes(value) ? 1 : 0
      label = b.choices[value]
    }
  }
  b.marks.push({ id, score, label })
  if (b.marks.length === b.contestants.length) finishBonus(ctx)
}

export function finishBonus(ctx: Context) {
  const b = ctx.state.bonus!
  const best = Math.max(0, ...b.marks.map((m) => m.score))
  b.winners = b.marks.filter((m) => best > 0 && m.score === best).map((m) => m.id)
  // Keep cards separate from the public result rows.
  b.prizes = b.winners.map((id) => ({ id, card: reward(ctx, player(ctx.state, id), 'bonus')! }))
  enter(ctx, 'prize')
}

export function bonusView(s: Room, viewer?: string) {
  const b = s.bonus
  if (!b || !['mini', 'prize'].includes(s.phase)) return null
  const done = s.phase === 'prize'
  return {
    kind: b.kind,
    start: b.start,
    question: b.question,
    choices: b.choices,
    target: done || b.kind === 'timer' ? b.target : null,
    answers: done ? b.answers.map((index) => b.choices[index]) : [],
    entries: b.marks.length,
    total: b.contestants.length,
    playing: b.contestants.some((id) => id === viewer),
    mine: b.marks.find((m) => m.id === viewer)?.label ?? null,
    results: done ? b.marks : [],
    winners: done ? b.winners : [],
    myCard: b.prizes.find((prize) => prize.id === viewer)?.card ?? null,
  }
}
