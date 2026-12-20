import { chooseBonus, beginBonus, submitBonus, finishBonus } from './bonus'
import { avatars } from '../data/avatars'
import { powerIds } from '../data/powerups'
import { awardNames } from './awards'
import { buildDeck, take } from './boxes'
import { acceptOffer, closeReaction, play } from './powerups'
import { draw, shuffled } from './random'
import { blankTurn, enter, nextTurn, reactionMs, record, skip, startTurn } from './turns'
import type { Action, Context, HostAction, PlayerAction, Result, Room, Settings, Ticket } from './types'
import {
  clean,
  ensure,
  integer,
  phase,
  player,
  RuleError,
  validateDare,
  validSettings,
} from './validation'
import { closeVote, rate, settle, startVote, vote } from './voting'

export function defaults(): Settings {
  return {
    rounds: 3,
    minimum: 3,
    presets: 10,
    packs: ['home'],
    intensity: 'normal',
    powers: [...powerIds],
    goldChance: 0.2,
    voteSeconds: 10,
    ratingSeconds: 8,
    performanceSeconds: 30,
  }
}

function settings(base: Settings, patch: Partial<Settings>) {
  ensure(
    patch && typeof patch === 'object' && Object.keys(patch).every((k) => Object.hasOwn(base, k)),
    'Unknown setting.',
  )
  const result = { ...base, ...patch }
  validSettings(result)
  return structuredClone(result)
}
export function createRoom(seed: number, options: Partial<Settings> = {}): Room {
  ensure(integer(seed, 0, 0xffffffff), 'Supply a 32-bit seed.')
  return {
    seed,
    now: 0,
    deadline: null,
    settings: settings(defaults(), options),
    phase: 'lobby',
    players: [],
    order: [],
    index: 0,
    deck: [],
    turn: blankTurn(),
    history: [],
    previousLikes: [],
    bonus: null,
    awardIndex: 0,
    stage: 0,
  }
}
function join(s: Room, a: Extract<HostAction, { type: 'join' }>) {
  ensure(
    typeof a.id === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(a.id) &&
      !Object.hasOwn(Object.prototype, a.id) &&
      !s.players.some((p) => p.id === a.id),
    'Use a unique player ID.',
  )
  const name = clean(a.name, 24)
  const key = (n: string) =>
    n
      .normalize('NFKC')
      .replace(/\p{Cf}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  ensure(!s.players.some((p) => key(p.name) === key(name)), 'That name is taken. Pick another.')
  ensure(avatars.includes(a.avatar), 'Choose an avatar.')
  ensure(s.players.length < 10, 'This room has ten seats.')
  s.players.push({
    id: a.id,
    name,
    avatar: a.avatar,
    online: true,
    spectator: s.phase !== 'lobby',
    submissions: [],
    sequence: 0,
    hand: [],
    offers: [],
    points: 0,
    bonus: 0,
    completed: 0,
    likes: 0,
    skips: 0,
    attacks: 0,
  })
}
function start(ctx: Context) {
  const s = ctx.state
  phase(s, 'lobby')
  ensure(s.players.length >= 2, 'Invite at least one more player.')
  ensure(
    s.players.every((p) => p.online && p.submissions.length >= s.settings.minimum),
    'Waiting for players or dares.',
  )
  s.order = shuffled(
    s,
    s.players.map((p) => p.id),
  )
  s.deck = buildDeck(s)
  for (const p of s.players) {
    if (s.settings.powers.length) p.hand.push(draw(s, s.settings.powers))
    p.submissions = []
  }
  startTurn(ctx)
}
function advance(ctx: Context) {
  const s = ctx.state
  if (s.phase === 'prize') return enter(ctx, 'pick')
  phase(s, 'result', 'awards', 'reveal')
  if (s.phase === 'result') nextTurn(ctx)
  else if (s.phase === 'reveal') enter(ctx, 'finished')
  else if (s.awardIndex + 1 < awardNames.length)
    ctx.events.push({ type: 'award', index: ++s.awardIndex })
  else enter(ctx, 'reveal')
}
function host(ctx: Context, a: HostAction) {
  const s = ctx.state
  switch (a.type) {
    case 'join':
      return join(s, a)
    case 'presence':
      ensure(typeof a.online === 'boolean', 'Invalid connection status.')
      player(s, a.id).online = a.online
      return
    case 'remove':
      phase(s, 'lobby')
      player(s, a.id)
      s.players = s.players.filter((p) => p.id !== a.id)
      return
    case 'configure':
      phase(s, 'lobby')
      s.settings = settings(s.settings, a.settings)
      return
    case 'start':
      return start(ctx)
    case 'chooseBonus':
      return chooseBonus(ctx)
    case 'cancelBonus':
      phase(s, 'choosing')
      return enter(ctx, 'pick')
    case 'bonus':
      return beginBonus(ctx, a.kind)
    case 'tick':
      ensure(integer(a.now, s.now, Number.MAX_SAFE_INTEGER - 1000000), 'The clock cannot go backwards.')
      s.now = a.now
      if (s.deadline === null || s.now < s.deadline) return
      // A delayed callback must not skip a newly opened voting window.
      if (s.phase === 'reaction') closeReaction(ctx)
      else if (s.phase === 'choosing') enter(ctx, 'pick')
      else if (s.phase === 'mini') finishBonus(ctx)
      else if (s.phase === 'perform') startVote(ctx)
      else if (s.phase === 'completion') closeVote(ctx)
      else if (s.phase === 'rating') settle(ctx)
      else throw new Error('Invalid checkpoint: deadline outside a timed phase.')
      return
    case 'resolve':
      phase(s, 'decision')
      ensure(['reopen', 'void'].includes(a.decision), 'Choose how to settle the vote.')
      if (a.decision === 'reopen') startVote(ctx)
      else {
        record(ctx, 'void')
        enter(ctx, 'result')
      }
      return
    case 'forfeitAbsent':
      phase(s, 'pick', 'perform')
      ensure(!player(s, s.turn.performer).online, 'The performer is connected.')
      if (!s.turn.box) s.turn.box = take(s, s.deck[0].id)
      recordAbsence(ctx)
      return
    case 'next':
      return advance(ctx)
    case 'end':
      ensure(!['ended', 'finished'].includes(s.phase), 'Game already closed.')
      // Once published, final scores must survive a host closing the room.
      enter(ctx, s.phase === 'reveal' ? 'finished' : 'ended')
      return
    case 'playAgain': {
      phase(s, 'finished', 'ended')
      const fresh = createRoom(s.seed, s.settings)
      // Only previously revealed totals can become a crew question.
      if (s.phase === 'finished')
        fresh.previousLikes = s.players
          .filter((p) => p.online && !p.spectator)
          .map(({ id, likes }) => ({ id, likes }))
      fresh.now = s.now
      fresh.stage = s.stage
      for (const p of s.players.filter((p) => p.online))
        join(fresh, { type: 'join', id: p.id, name: p.name, avatar: p.avatar })
      ctx.state = fresh
      enter(ctx, 'lobby')
      return
    }
    default:
      throw new RuleError('Unknown host command.')
  }
}
function recordAbsence(ctx: Context) {
  // Missing a connection is neither a voluntary skip nor a failed dare.
  record(ctx, 'absent')
  enter(ctx, 'result')
}
function act(ctx: Context, id: string, a: PlayerAction) {
  const s = ctx.state
  const p = player(s, id)
  ensure(!p.spectator && p.online, 'Only connected players can act.')
  const mine = s.turn.performer === id
  switch (a.type) {
    case 'submitDares':
      phase(s, 'lobby')
      ensure(Array.isArray(a.dares) && a.dares.length <= 100, 'Submit up to 100 dares at once.')
      p.submissions = Array.from(a.dares, validateDare)
      return
    case 'openBox':
      phase(s, 'pick')
      ensure(mine, 'Wait for your turn.')
      s.turn.box = take(s, a.box)
      s.turn.peek = null
      enter(ctx, 'reaction', reactionMs)
      return
    case 'playPowerup':
      return play(ctx, p, a)
    case 'offer':
      phase(s, 'pick', 'reaction', 'perform', 'completion', 'rating', 'decision', 'result', 'prize')
      return acceptOffer(p, a.replace)
    case 'startTimer':
      phase(s, 'perform')
      ensure(mine && !s.turn.timerUsed && s.settings.performanceSeconds > 0, 'Timer unavailable.')
      s.turn.timerUsed = true
      s.deadline = s.now + s.settings.performanceSeconds * 1000 * s.turn.multiplier
      return
    case 'finish':
    case 'skip':
      phase(s, 'perform')
      ensure(mine, 'Only the performer can do that.')
      if (a.type === 'skip') skip(ctx)
      else startVote(ctx)
      return
    case 'attempt':
      return submitBonus(ctx, id, a.value)
    case 'vote':
    case 'rate':
      ensure(typeof a.yes === 'boolean', 'Pick a voting option.')
      return a.type === 'vote' ? vote(ctx, id, a.yes) : rate(ctx, id, a.yes)
    default:
      throw new RuleError('Unknown player command.')
  }
}

// Work on a private draft. Rejection preserves the exact input, including RNG state.
function apply(state: Room, change: (ctx: Context) => void): Result {
  const ctx: Context = { state: structuredClone(state), events: [] }
  try {
    change(ctx)
    return { ...ctx, ok: true }
  } catch (error) {
    if (!(error instanceof RuleError)) throw error
    return { ok: false, state, events: [], error: error.message }
  }
}
/** Trusted host commands and deterministic replay. Never pass arbitrary packets here. */
export function dispatch(state: Room, action: Action): Result {
  return apply(state, (ctx) => ('actor' in action ? act(ctx, action.actor, action) : host(ctx, action)))
}
/** Bind actor to the authenticated peer outside this module. Host commands never run here. */
export function dispatchPlayer(
  state: Room,
  actor: string,
  action: PlayerAction,
  ticket: Ticket,
): Result {
  return apply(state, (ctx) => {
    ensure(action && typeof action === 'object', 'Invalid command.')
    const seat = player(ctx.state, actor)
    ensure(
      ticket?.stage === state.stage && ticket.sequence === seat.sequence,
      'That action is out of date. Refresh your view.',
    )
    act(ctx, actor, action)
    seat.sequence++
  })
}
