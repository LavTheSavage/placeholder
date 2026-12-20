<script lang="ts">
  import type { Stroke } from '../../core/bonus'
  let { send, locked }: { send: (points: Stroke) => void; locked: boolean } = $props()
  let points = $state<Stroke>([])
  let pointer = $state<number | null>(null)
  let pad: SVGSVGElement
  function append(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    const r = pad.getBoundingClientRect()
    const position = (n: number) => Math.max(0, Math.min(1000, Math.round((n * 1000) / r.width)))
    const x = position(e.clientX - r.left),
      y = position(e.clientY - r.top)
    const last = points.at(-1)
    if (last && Math.hypot(x - last[0], y - last[1]) < 4) return
    if (points.length >= 400) points = points.filter((_, i) => i % 2 === 0)
    points.push([x, y])
  }
  function begin(e: PointerEvent) {
    if (pointer !== null || locked) return
    points = []
    pad.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    append(e)
  }
  function end(e: PointerEvent) {
    if (e.pointerId === pointer) {
      append(e)
      pointer = null
    }
  }
</script>

<svg
  bind:this={pad}
  role="img"
  aria-label="Draw a circle in one stroke"
  viewBox="0 0 1000 1000"
  onpointerdown={begin}
  onpointermove={append}
  onpointerup={end}
  onlostpointercapture={() => (pointer = null)}
  onpointercancel={() => (pointer = null)}
>
  {#if points.length}
    <polyline
      fill="none"
      stroke="var(--ink)"
      stroke-width="17"
      stroke-linecap="round"
      stroke-linejoin="round"
      points={points.map((p) => p.join(',')).join(' ')}
    />
    <circle cx={points[0][0]} cy={points[0][1]} r="19" fill="var(--tomato)" />
  {:else}
    <text x="500" y="510" text-anchor="middle" font-weight="800" font-size="67" fill="var(--secondary)">
      Draw here
    </text>
  {/if}
</svg>
<div class="button-row">
  <button disabled={locked || !points.length} onclick={() => (points = [])}>Clear</button>
  <button
    class="mint"
    disabled={locked || pointer !== null || points.length < 10}
    onclick={() => send($state.snapshot(points))}
  >
    Submit circle
  </button>
</div>

<style>
  svg {
    width: min(100%, 37vh, 350px);
    aspect-ratio: 1;
    touch-action: none;
    user-select: none;
    cursor: crosshair;
    border: var(--outline);
    border-radius: 20px;
    background:
      radial-gradient(#bcae94 1px, transparent 1.8px) 0 0/19px 19px,
      var(--cream);
    box-shadow: var(--button-shadow);
  }
</style>
