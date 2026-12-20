import { draw } from './random'
import { ensure, player } from './validation'
import type { Context, Phase, Player, Room, Turn, Outcome, Power } from './types'

export const handLimit = 3
export const reactionMs = 5000
export function blankTurn(id = ''): Turn {
  return {
    scheduled: id,
    performer: id,
    box: null,
    peek: null,
    peekUsed: false,
    reflected: false,
    multiplier: 1,
    twist: null,
    attack: null,
    votes: {},
    done: null,
    rated: [],
    rating: { yes: 0, no: 0 },
    timerUsed: false,
  }
}
export function enter(ctx: Context, phase: Phase, duration?: number) {
  ctx.state.stage++
  ctx.state.phase = phase
  ctx.state.deadline = duration === undefined ? null : ctx.state.now + duration
  ctx.events.push({ type: 'phase', phase })
}
export function startTurn(ctx: Context) {
  const s = ctx.state
  const id = s.order[s.index % s.order.length]
  s.bonus = null
  s.turn = blankTurn(id)
  enter(ctx, 'pick')
  ctx.events.push({ type: 'turn', player: id })
}
export function score(ctx: Context, p: Player, delta: number) {
  p.points += delta
  ctx.events.push({ type: 'score', player: p.id, delta })
}
export function giveCard(p: Player, card: Power) {
  if (p.hand.length < handLimit) p.hand.push(card)
  else p.offers.push(card)
}
export function reward(ctx: Context, p: Player, reason: 'gold' | 'catchup' | 'bonus') {
  const pool = ctx.state.settings.powers
  if (!pool.length) return
  const card = draw(ctx.state, pool)
  giveCard(p, card)
  ctx.events.push({ type: 'reward', player: p.id, reason })
  return card
}
export function reveal(ctx: Context) {
  const box = ctx.state.turn.box!
  enter(ctx, 'perform')
  ctx.events.push({ type: 'revealBox', box: box.id, gold: box.gold })
}
export function completion(s: Room) {
  const values = Object.values(s.turn.votes)
  const yes = values.filter(Boolean).length
  return { yes, no: values.length - yes }
}
export function record(ctx: Context, outcome: Outcome, delta = 0, bonus = 0) {
  const s = ctx.state
  const t = s.turn
  const b = t.box!
  const hidden = outcome === 'absent' || outcome === 'void' || outcome === 'blocked'
  s.history.push({
    turn: s.index + 1,
    box: b.id,
    performer: t.performer,
    text: hidden ? null : b.text,
    author: hidden ? null : b.author,
    gold: b.gold,
    multiplier: hidden ? 1 : t.multiplier,
    twist: hidden ? null : t.twist,
    completion: completion(s),
    rating: { ...t.rating },
    // Only retain public plays on visible dares. Never store the card stolen,
    // any private Peek, or the details of an uncomfortable prompt.
    ...(!hidden && t.attack ? { attack: { card: t.attack.card, actor: t.attack.actor } } : {}),
    ...(!hidden && t.reflectedBy ? { reflectedBy: t.reflectedBy } : {}),
    outcome,
    points: delta,
    bonus,
  })
  ctx.events.push({ type: 'recorded', outcome })
  if (hidden) t.box = null
}
export function skip(ctx: Context) {
  const p = player(ctx.state, ctx.state.turn.performer)
  ensure(p.skips < 3, 'All three skips are used. You can always decline and go to a vote.')
  p.skips++
  record(ctx, 'skipped')
  enter(ctx, 'result')
}
export function nextTurn(ctx: Context) {
  const s = ctx.state
  if (s.index + 1 === s.order.length * s.settings.rounds) {
    enter(ctx, 'awards')
    ctx.events.push({ type: 'award', index: 0 })
    return
  }
  s.index++
  if (s.index % s.order.length === 0) {
    // Use visible scores so a catch-up card can't leak a writer's secret points.
    const players = s.order.map((id) => player(s, id))
    const last = Math.min(...players.map((p) => p.points))
    for (const p of players) if (p.points === last) reward(ctx, p, 'catchup')
  }
  startTurn(ctx)
}
