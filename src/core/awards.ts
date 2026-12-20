import type { Room, Player } from './types'

export const awardNames = [
  'Most Loved Dare',
  'Chaos Writer',
  'Bravest',
  'Best Dare Writer',
  'Chicken of the Night',
  'Master Saboteur',
] as const
export function awards(s: Room) {
  const players = s.players.filter((p) => !p.spectator)
  function leaders(read: (p: Player) => number) {
    const value = Math.max(0, ...players.map(read))
    return {
      value,
      players: players.filter((p) => value > 0 && read(p) === value).map((p) => p.id),
      boxes: [] as number[],
    }
  }
  function dares(side: 'yes' | 'no') {
    const value = Math.max(0, ...s.history.map((h) => h.rating[side]))
    const boxes = s.history.filter((h) => value > 0 && h.rating[side] === value).map((h) => h.box)
    // A box can win even if it came from a preset. Writers stay hidden until reveal.
    return { value, players: [] as string[], boxes }
  }
  return [
    dares('yes'),
    dares('no'),
    leaders((p) => p.completed),
    leaders((p) => p.likes),
    leaders((p) => p.skips),
    leaders((p) => p.attacks),
  ].map((item, i) => ({ name: awardNames[i], ...item }))
}
export function standings(s: Room) {
  const rows = s.players
    .filter((p) => !p.spectator)
    .map((p) => ({
      id: p.id,
      score: p.points + p.bonus,
      completed: p.completed,
      likes: p.likes,
      rank: 0,
    }))
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    b.score - a.score || b.completed - a.completed || b.likes - a.likes
  rows.sort(compare)
  rows.forEach((row, i) => {
    row.rank = i && !compare(row, rows[i - 1]) ? rows[i - 1].rank : i + 1
  })
  return rows
}
