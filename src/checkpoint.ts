import { practice, advance, apply, ballot, select } from './practice'
import type { Room, Tally } from './core/types'
import { completion } from './core/turns'

export const storageKey = 'darepop:practice:v2'

// Keep only the original seed and decisions. No raw Room or per-person rating log.
// The program replays validated inputs so stale or malformed storage can't inject
// a prompt, an arbitrary score, extra turns, or invalid terminal state.
type Step = {
  box: number
  outcome: string
  completion: Tally
  rating: Tally
}
export function savePractice(seed: number, s: Room) {
  const steps: Step[] = s.history.map(({ box, outcome, completion, rating }) => ({
    box,
    outcome,
    completion,
    rating,
  }))
  if (['perform', 'completion', 'rating'].includes(s.phase)) {
    steps.push({
      box: s.turn.box!.id,
      outcome: s.phase,
      completion: completion(s),
      rating: s.turn.rating,
    })
  }
  const currentVote = Object.values(s.turn.votes)
  return JSON.stringify({ version: 2, seed, steps, phase: s.phase, currentVote })
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid practice checkpoint')
}
export function loadPractice(raw: string | null) {
  if (!raw || raw.length > 4096) return null
  try {
    const { version, seed, steps, phase, currentVote } = JSON.parse(raw)
    check(version === 2 && Array.isArray(steps) && steps.length <= 6)
    let s = practice(seed)
    for (const [i, step] of steps.entries()) {
      s = select(s, step.box)
      if (step.outcome === 'skipped' || step.outcome === 'flagged') {
        s = apply(s, { type: step.outcome === 'skipped' ? 'skip' : 'flag', actor: s.turn.performer })
      } else if (step.outcome !== 'perform') {
        s = apply(s, { type: 'finish', actor: s.turn.performer })
        const tally = (value: Tally, limit: number) => {
          const { yes, no } = value
          check(
            Number.isInteger(yes) && Number.isInteger(no) && yes >= 0 && no >= 0 && yes + no <= limit,
          )
          for (let n = 0; n < yes + no; n++) s = ballot(s, n < yes)
        }
        if (step.outcome === 'completion') {
          check(Array.isArray(currentVote) && currentVote.length < 2)
          for (const yes of currentVote) s = ballot(s, yes)
        } else {
          if (i === steps.length - 1 && phase !== 'pick') {
            check(Array.isArray(currentVote) && currentVote.length === 2)
            for (const yes of currentVote) s = ballot(s, yes)
          } else tally(step.completion, 2)
          check(s.phase === 'rating')
          tally(step.rating, 3)
        }
      }
      if (i < steps.length - 1 || phase === 'pick' || phase === 'finished') {
        check(s.phase === 'result')
        s = advance(s)
      }
    }
    check(savePractice(seed, s) === raw)
    return { seed: seed as number, room: s }
  } catch {
    return null
  }
}
