import type { Challenge, Game, Attempt } from './bonus'
import type { Power } from '../data/powerups'
import type { Avatar } from '../data/avatars'

export type { Power, Avatar }
export type Pack = 'home' | 'travel' | 'sleepover' | 'party' | 'classroom'
export type Intensity = 'chill' | 'normal' | 'wild'
export interface Settings {
  rounds: number
  minimum: number
  presets: number
  packs: Pack[]
  intensity: Intensity
  powers: Power[]
  goldChance: number
  voteSeconds: number
  ratingSeconds: number
  performanceSeconds: number
}
export interface Player {
  id: string
  name: string
  avatar: Avatar
  online: boolean
  spectator: boolean
  submissions: string[]
  sequence: number
  hand: Power[]
  offers: Power[]
  points: number
  bonus: number
  completed: number
  likes: number
  skips: number
  attacks: number
}

export interface Box {
  id: number
  text: string
  author: string | null
  gold: boolean
  wrap: number
}
export type Phase =
  | 'lobby'
  | 'pick'
  | 'choosing'
  | 'mini'
  | 'prize'
  | 'reaction'
  | 'perform'
  | 'completion'
  | 'decision'
  | 'rating'
  | 'result'
  | 'awards'
  | 'reveal'
  | 'finished'
  | 'ended'
export type Outcome = 'done' | 'nope' | 'skipped' | 'blocked' | 'void' | 'rerolled' | 'absent'
export interface Tally {
  yes: number
  no: number
}
export interface Entry {
  turn: number
  box: number
  performer: string
  text: string | null
  author: string | null
  gold: boolean
  multiplier: 1 | 2
  twist: string | null
  completion: Tally
  rating: Tally
  attack?: Attack
  reflectedBy?: string
  outcome: Outcome
  points: number
  bonus: number
}
export interface Attack {
  actor: string
  card: 'swap' | 'double' | 'twist' | 'steal'
}
export interface Turn {
  scheduled: string
  performer: string
  box: Box | null
  peek: number | null
  peekUsed: boolean
  reflected: boolean
  reflectedBy?: string
  multiplier: 1 | 2
  twist: string | null
  attack: Attack | null
  votes: Record<string, boolean>
  done: boolean | null
  rated: string[]
  rating: Tally
  timerUsed: boolean
}
export interface Room {
  seed: number
  now: number
  deadline: number | null
  settings: Settings
  phase: Phase
  players: Player[]
  order: string[]
  index: number
  deck: Box[]
  turn: Turn
  history: Entry[]
  previousLikes: { id: string; likes: number }[]
  bonus: Challenge | null
  awardIndex: number
  stage: number
}
export type HostAction =
  | { type: 'join'; id: string; name: string; avatar: Avatar }
  | { type: 'presence'; id: string; online: boolean }
  | { type: 'remove'; id: string }
  | { type: 'configure'; settings: Partial<Settings> }
  | { type: 'tick'; now: number }
  | { type: 'chooseBonus' | 'cancelBonus' }
  | { type: 'bonus'; kind: Game | 'random' }
  | { type: 'resolve'; decision: 'void' | 'reopen' }
  | { type: 'start' | 'next' | 'playAgain' | 'end' | 'forfeitAbsent' }
export type PlayerAction =
  | { type: 'submitDares'; dares: string[] }
  | { type: 'openBox'; box: number }
  | { type: 'playPowerup'; card: Power; target?: string; box?: number; twist?: string }
  | { type: 'offer'; replace: number | null }
  | { type: 'vote' | 'rate'; yes: boolean }
  | { type: 'attempt'; value: Attempt }
  | { type: 'startTimer' | 'finish' | 'skip' }
// The host issues a fresh ticket each phase and after each accepted command from that seat.
export interface Ticket {
  stage: number
  sequence: number
}
export type Action = HostAction | (PlayerAction & { actor: string })
export type GameEvent =
  | { type: 'phase'; phase: Phase }
  | { type: 'score'; player: string; delta: number }
  | { type: 'power'; player: string; card: Power }
  | { type: 'reward'; player: string; reason: 'gold' | 'catchup' | 'bonus' }
  | { type: 'recorded'; outcome: Outcome }
  | { type: 'turn'; player: string }
  | { type: 'revealBox'; box: number; gold: boolean }
  | { type: 'award'; index: number }
export interface Context {
  state: Room
  events: GameEvent[]
}
export type Result = (Context & { ok: true }) | (Context & { ok: false; error: string })
