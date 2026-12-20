<script lang="ts">
  import { onMount } from 'svelte'
  import { audio } from '../../audio/engine'
  let { deadline, offset, duration }: { deadline: number; offset: number; duration: number } = $props()
  let time = $state(Date.now())
  let remaining = $derived(Math.max(0, deadline + offset - time))
  let seconds = $derived(Math.ceil(remaining / 1000))
  let previous = -1
  $effect(() => {
    if (seconds !== previous && seconds > 0 && seconds <= 5) audio.play(seconds <= 3 ? 'urgent' : 'tick')
    previous = seconds
  })
  onMount(() => {
    const id = setInterval(() => (time = Date.now()), 100)
    return () => clearInterval(id)
  })
</script>

<div class={['clock', { urgent: seconds <= 3 }]} role="timer" aria-label={seconds + ' seconds left'}>
  <svg viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="40" r="34" fill="none" stroke="#e5dbc3" stroke-width="8" />
    <circle
      cx="40"
      cy="40"
      r="34"
      fill="none"
      stroke="currentColor"
      stroke-width="8"
      pathLength="100"
      stroke-dasharray="100"
      stroke-dashoffset={100 - 100 * Math.min(1, remaining / (duration * 1000))}
      stroke-linecap="round"
      transform="rotate(-90 40 40)"
    />
  </svg>
  <b>{seconds}s</b>
</div>

<style>
  .clock {
    display: grid;
    place-items: center;
    color: #0d7966;
    width: 86px;
    aspect-ratio: 1;
    position: relative;
    margin: auto;
  }
  svg {
    width: 100%;
    position: absolute;
    inset: 0;
  }
  b {
    font: 800 1.45rem var(--display);
    color: var(--text);
  }
  .urgent {
    color: var(--red-text);
    animation: pulse 0.48s ease-in-out alternate infinite;
  }
  @keyframes pulse {
    to {
      transform: scale(1.07);
    }
  }
</style>
