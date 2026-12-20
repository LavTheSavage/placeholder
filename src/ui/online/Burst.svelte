<script lang="ts"></script>

<div class="confetti" aria-hidden="true">
  {#each Array(24) as _, i}
    <i
      style:--dx={Math.cos((i * 137.5 * Math.PI) / 180) * (90 + 27 * (i % 4)) + 'px'}
      style:--dy={Math.sin((i * 137.5 * Math.PI) / 180) * (92 + 19 * (i % 6)) - 22 + 'px'}
      style:background={['var(--tomato)', 'var(--mint)', 'var(--marigold)', 'var(--ink)'][i % 4]}
      style:animation-delay={(i % 4) * 35 + 'ms'}
    ></i>
  {/each}
</div>

<style>
  .confetti {
    pointer-events: none;
    position: absolute;
    inset: 0;
    overflow: hidden;
    border-radius: inherit;
  }
  i {
    position: absolute;
    top: 50%;
    left: 50%;
    display: block;
    width: 10px;
    height: 17px;
    border-radius: 2px;
    animation: burst 0.95s cubic-bezier(0.16, 0.7, 0.35, 1) both;
  }
  i:nth-child(3n) {
    height: 10px;
    border-radius: 50%;
  }
  @keyframes burst {
    0% {
      opacity: 0;
      transform: scale(0.3);
    }
    15% {
      opacity: 1;
    }
    100% {
      transform: translate(var(--dx), var(--dy)) rotate(420deg);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .confetti {
      display: none;
    }
  }
</style>
