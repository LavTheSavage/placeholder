// Mulberry32. Only the host's checkpoint contains the generator state.
export function random(source: { seed: number }): number {
  let x = (source.seed = (source.seed + 0x6d2b79f5) >>> 0)
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}
export function draw<T>(source: { seed: number }, items: readonly T[]): T {
  if (!items.length) throw new Error('Empty draw pool')
  return items[Math.floor(random(source) * items.length)]
}
export function shuffled<T>(source: { seed: number }, items: readonly T[]): T[] {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random(source) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
