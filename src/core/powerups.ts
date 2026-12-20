import twists from '../data/twists.json'
import { draw } from './random'
import { ensure, phase, player, integer } from './validation'
import { enter, reveal, score, record, handLimit, giveCard } from './turns'
import { take, spare } from './boxes'
import type { Context, Player, PlayerAction } from './types'

type Play = Extract<PlayerAction, { type: 'playPowerup' }>
export function acceptOffer(p: Player, replace: number | null) {
  ensure(p.offers.length, 'No cards waiting.')
  const card = p.offers.shift()!
  if (replace === null) return
  if (p.hand.length < handLimit) p.hand.push(card)
  else {
    ensure(integer(replace, 0, handLimit - 1), 'Choose a card to replace.')
    p.hand[replace] = card
  }
}

export function replaceBox(ctx: Context, cause: 'flagged' | 'rerolled', choice?: number) {
  const s = ctx.state
  const t = s.turn
  const extra = spare(s)
  if (cause === 'rerolled') {
    ensure(extra, 'Every remaining box is reserved for a turn.')
    score(ctx, player(s, t.performer), -1)
  }
  record(ctx, cause, cause === 'rerolled' ? -1 : 0)
  t.timerUsed = false
  // An uncomfortable modifier can be the reason for flagging.
  if (cause === 'flagged') {
    t.attack = null
    t.reflected = false
    delete t.reflectedBy
    t.twist = null
    t.multiplier = 1
  }
  if (!extra) {
    enter(ctx, 'result')
    return
  }
  t.box = take(s, choice ?? draw(s, s.deck).id)
  reveal(ctx)
}

export function play(ctx: Context, p: Player, a: Play) {
  const s = ctx.state
  const t = s.turn
  const card = a.card
  const slot = p.hand.indexOf(card)
  ensure(slot >= 0 && s.settings.powers.includes(card), 'That card is unavailable.')
  // Invalid commands roll back the entire draft, including this tentative spend.
  p.hand.splice(slot, 1)
  p.offers = [] // Playing instead of replacing declines pending offers. No reserve hand.
  const mine = p.id === t.performer
  if (card === 'peek') {
    phase(s, 'pick')
    ensure(
      mine && !t.peekUsed && s.deck.some((b) => b.id === a.box),
      'Choose one sealed box on your turn.',
    )
    t.peek = a.box!
    t.peekUsed = true
    return // no public event for private information
  }
  if (card === 'twist') {
    ensure(!t.twist && twists.some((twist) => twist.id === a.twist), 'Choose a valid Twist.')
    if (a.twist === 'balance')
      ensure(!s.settings.packs.includes('travel'), 'Choose a seated Twist for travel.')
    t.twist = a.twist!
  }
  ctx.events.push({ type: 'power', player: p.id, card })
  if (card === 'reroll' || (card === 'twist' && mine)) {
    phase(s, 'perform')
    ensure(mine, 'Only the performer can do that.')
    if (card === 'reroll') replaceBox(ctx, 'rerolled', a.box)
    return
  }

  phase(s, 'reaction')
  if (card === 'block' || card === 'reflect') {
    ensure(mine, 'Only the target can defend.')
    if (card === 'block') {
      record(ctx, 'blocked')
      enter(ctx, 'result')
    } else {
      ensure(
        t.attack?.card === 'swap' || t.attack?.card === 'double',
        'Reflect needs a Swap or Double Dare.',
      )
      ensure(t.attack.actor !== p.id, 'You cannot reflect your own Swap.')
      t.reflected = true
      t.reflectedBy = p.id
      t.performer = t.attack.actor
      reveal(ctx)
    }
    return
  }
  ensure(!mine && !t.attack, 'Only one attack per turn.')
  if (card === 'swap') {
    ensure(
      a.target && a.target !== t.performer && s.order.includes(a.target),
      'Choose a different player.',
    )
    ensure(player(s, a.target).online, 'Choose a connected player.')
    t.performer = a.target
  }
  if (card === 'double') t.multiplier = 2
  if (card === 'steal') ensure(player(s, t.performer).hand.length, 'No card to steal.')
  t.attack = { actor: p.id, card }
  p.attacks++
  // The target always gets at least two seconds after a late attack.
  s.deadline = Math.max(s.deadline!, s.now + 2000)
}
export function closeReaction(ctx: Context) {
  const s = ctx.state
  const { attack, performer } = s.turn
  // A Block can still stop a pending Steal until the window closes.
  if (attack?.card === 'steal') {
    const target = player(s, performer)
    const stolen = draw(s, target.hand)
    target.hand.splice(target.hand.indexOf(stolen), 1)
    giveCard(player(s, attack.actor), stolen)
  }
  reveal(ctx)
}
