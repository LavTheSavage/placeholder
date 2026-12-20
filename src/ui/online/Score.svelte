<script lang="ts">
  import { untrack } from 'svelte'
  import { audio } from '../../audio/engine'
  let { points }: { points: number } = $props()
  let count = $state(untrack(() => points))
  let delta = $state(0)
  $effect(() => {
    const to = points,
      from = untrack(() => count)
    if (from === to) return
    delta = to - from
    const start = performance.now()
    let id = 0
    const frame = () => {
      const t = Math.min(1, (performance.now() - start) / 360)
      const value = Math.round(from + (to - from) * (1 - (1 - t) ** 3))
      if (untrack(() => count) !== value) {
        audio.play('score')
        count = value
      }
      if (t < 1) id = requestAnimationFrame(frame)
    }
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) count = to
    else frame()
    const timeout = setTimeout(() => (delta = 0), 560)
    return () => {
      cancelAnimationFrame(id)
      clearTimeout(timeout)
    }
  })
</script>

<span class="score" aria-label={points + ' points'}>
  {#key points}<b>{count}</b>{/key}
  {#if delta}<i>{delta > 0 ? '+' : ''}{delta}</i>{/if}
</span>

<style>
  .score {
    position: relative;
    font: 800 1.65rem var(--display);
    margin-left: auto;
  }
  b {
    display: inline-block;
    animation: pop 0.36s var(--spring);
  }
  i {
    position: absolute;
    bottom: 65%;
    left: -8px;
    padding: 2px 9px;
    font: 800 1.1rem var(--body);
    border: 2px solid var(--ink);
    background: var(--mint);
    border-radius: 20px;
    animation: rise 0.55s ease-out both;
  }
  @keyframes rise {
    to {
      transform: translateY(-30px) rotate(-14deg);
      opacity: 0;
    }
  }
  @keyframes pop {
    50% {
      transform: scale(1.34);
    }
  }
</style>
