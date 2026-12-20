import { ensure, player, phase } from './validation'
import { completion, record, enter, reward, score } from './turns'
import type { Context } from './types'

export function startVote(ctx: Context) {
  enter(ctx, 'completion', ctx.state.settings.voteSeconds * 1000)
}
export function startRating(ctx: Context, done: boolean) {
  ctx.state.turn.done = done
  enter(ctx, 'rating', ctx.state.settings.ratingSeconds * 1000)
}
export function closeVote(ctx: Context) {
  const { yes, no } = completion(ctx.state)
  if (yes + no === 0) enter(ctx, 'decision')
  else startRating(ctx, yes >= no)
}
export function vote(ctx: Context, id: string, yes: boolean) {
  const s = ctx.state
  phase(s, 'completion')
  ensure(s.turn.performer !== id, 'The performer sits this one out.')
  ensure(!Object.hasOwn(s.turn.votes, id), 'Vote already counted.')
  s.turn.votes[id] = yes
  if (Object.keys(s.turn.votes).length === s.order.length - 1) closeVote(ctx)
}
export function rate(ctx: Context, id: string, yes: boolean) {
  const s = ctx.state
  phase(s, 'rating')
  const t = s.turn
  ensure(!t.rated.includes(id), 'Already rated.')
  // Acknowledge everyone identically. Store no mapping from voters to preferences.
  t.rated.push(id)
  if (id !== t.box!.author) t.rating[yes ? 'yes' : 'no']++
  if (t.rated.length === s.order.length) settle(ctx)
}
export function settle(ctx: Context) {
  const s = ctx.state
  const t = s.turn
  const box = t.box!
  const performer = player(s, t.performer)
  const delta = t.done ? 2 * t.multiplier : 0
  if (t.done) {
    performer.completed++
    score(ctx, performer, delta)
    if (box.gold) reward(ctx, performer, 'gold')
  }
  const bonus = box.author ? Math.min(t.rating.yes, 3) : 0
  if (box.author) {
    const author = player(s, box.author)
    author.bonus += bonus
    author.likes += t.rating.yes
  }
  record(ctx, t.done ? 'done' : 'nope', delta, bonus)
  enter(ctx, 'result')
}
