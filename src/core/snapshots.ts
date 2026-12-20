import { bonusView, canOfferBonus } from './bonus'
import { awards, standings } from './awards'
import { spare } from './boxes'
import { completion } from './turns'
import type { Room } from './types'

/** Build from an allowlist. No room seed, private ballot, hidden owner or raw deck leaves the host. */
export function snapshot(s: Room, viewer?: string, historyMode: 'full' | 'live' = 'full') {
  const t = s.turn
  const me = s.players.find((p) => p.id === viewer && !p.spectator)
  const final = s.phase === 'reveal' || s.phase === 'finished'
  const shown = ['perform', 'completion', 'decision', 'rating', 'result'].includes(s.phase)
  const peek =
    me && t.performer === me.id && s.phase === 'pick' ? s.deck.find((b) => b.id === t.peek) : null
  const canReroll =
    !!me && s.phase === 'perform' && t.performer === me.id && spare(s) && me.hand.includes('reroll')
  const deck =
    s.phase === 'pick' || canReroll ? s.deck.map(({ id, gold, wrap }) => ({ id, gold, wrap })) : []
  const prizes = final || s.phase === 'awards' ? awards(s).slice(0, s.awardIndex + 1) : []
  // Trim the network log before mapping and cloning. A live ballot should
  // never require copying the full replay separately for each device.
  let visible = s.history
  if (historyMode === 'live' && !final) {
    if (s.phase === 'awards') {
      const announced = new Set(prizes.flatMap((a) => a.boxes))
      visible = s.history.filter((h) => announced.has(h.box))
    } else visible = s.phase === 'result' ? s.history.slice(-1) : []
  }
  const log = visible.map((h) => ({
    turn: h.turn,
    box: h.box,
    performer: h.performer,
    text: h.text,
    gold: h.gold,
    multiplier: h.multiplier,
    twist: h.twist,
    completion: h.completion,
    outcome: h.outcome,
    points: h.points,
    ...(final
      ? {
          author: h.author,
          bonus: h.bonus,
          rating: h.rating,
          ...(h.attack ? { attack: { card: h.attack.card, actor: h.attack.actor } } : {}),
          ...(h.reflectedBy ? { reflectedBy: h.reflectedBy } : {}),
        }
      : {}),
  }))
  return structuredClone({
    phase: s.phase,
    bonus: bonusView(s, viewer),
    canBonus: canOfferBonus(s),
    now: s.now,
    deadline: s.deadline,
    settings: s.settings,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      online: p.online,
      spectator: p.spectator,
      ready: s.phase !== 'lobby' || p.submissions.length >= s.settings.minimum,
      score: p.points + (final ? p.bonus : 0),
      completed: p.completed,
      skips: p.skips,
    })),
    order: s.order,
    round: s.order.length ? 1 + Math.floor(s.index / s.order.length) : 0,
    turn: s.index + 1,
    scheduled: t.scheduled,
    performer: t.performer,
    deck,
    selected:
      t.box && (shown || s.phase === 'reaction')
        ? { id: t.box.id, wrap: t.box.wrap, gold: t.box.gold }
        : null,
    dare: shown && t.box ? t.box.text : null,
    twist: t.twist,
    multiplier: t.multiplier,
    attack: t.attack,
    reflected: t.reflected,
    done: t.done,
    tally: completion(s),
    history: log,
    awards: prizes,
    standings: final ? standings(s) : [],
    me: me
      ? {
          id: me.id,
          ticket: { stage: s.stage, sequence: me.sequence },
          hand: me.hand,
          offers: me.offers,
          submissions: me.submissions,
          peek: peek ? { id: peek.id, text: peek.text } : null,
          voted: Object.hasOwn(t.votes, me.id),
          rated: t.rated.includes(me.id),
          canReroll,
          canPeek:
            s.phase === 'pick' && t.performer === me.id && !t.peekUsed && me.hand.includes('peek'),
          canTime:
            s.phase === 'perform' &&
            t.performer === me.id &&
            !t.timerUsed &&
            s.settings.performanceSeconds > 0,
        }
      : null,
  })
}
export type Snapshot = ReturnType<typeof snapshot>
