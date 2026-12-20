<script lang="ts">
  import type { Snippet } from 'svelte'
  import Trophy from './Trophy.svelte'
  import Burst from './Burst.svelte'
  import Icon from './Icon.svelte'
  let { index, children }: { index: number; children?: Snippet } = $props()
</script>

{#if children}
  <section class="sheet stage" aria-live="polite">
    <span class="stamp"><Icon name="star" />Award {index + 1} of 6</span>
    <div class="cup"><Trophy {index} /></div>
    {@render children()}
    <Burst />
    <div class="curtain" aria-hidden="true"></div>
    <div class="curtain right" aria-hidden="true"></div>
  </section>
{:else}
  <div class={['mini', { cup: index === 6 }]}><Trophy {index} /></div>
{/if}

<style>
  .stage {
    display: grid;
    gap: 16px;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    position: relative;
  }
  .stage {
    overflow: hidden;
    isolation: isolate;
    background: radial-gradient(ellipse at center 31%, #fff7bc, transparent 68%), var(--sheet);
    padding: 26px clamp(25px, 6vw, 54px) 32px;
  }
  .cup {
    width: min(80%, 245px);
    animation: drop 0.84s 0.18s var(--spring) both;
  }
  .cup :global(svg),
  .mini :global(svg) {
    display: block;
    width: 100%;
  }
  .mini {
    width: 114px;
    animation-delay: 0s;
  }
  .curtain {
    position: absolute;
    inset: 0 auto 0 0;
    width: 51%;
    background: repeating-linear-gradient(to right, #ba261d 0%, #fc513b 11%, #ff7761 15%, #d73227 20%);
    border-right: 6px solid var(--marigold);
    box-shadow: 3px 0 var(--ink);
    animation: draw 0.78s 0.15s cubic-bezier(0.65, 0, 0.18, 1) both;
    pointer-events: none;
  }
  .right {
    left: auto;
    right: 0;
    scale: -1 1;
  }
  .stage :global(.confetti) {
    top: 17%;
    height: 60%;
  }
  .stage :global(.confetti i) {
    animation-delay: 0.66s !important;
  }
  @keyframes draw {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(-96%);
    }
  }
  @keyframes drop {
    0% {
      transform: translateY(-160%) rotate(-12deg);
    }
    60% {
      transform: translateY(7%) scale(1.1, 0.9);
    }
    82% {
      transform: translateY(-6%) rotate(5deg);
    }
    100% {
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .curtain {
      display: none;
    }
    .cup {
      animation: none;
    }
  }
</style>
