<script lang="ts">
  let { number, gold = false }: { number: number; gold?: boolean } = $props()
  const uid = $props.id()
  const papers = [
    ['#fb4938', '#fc8270', '#ffcd36', '#f3930f'],
    ['#42d0ae', '#f6ffe1', '#ff5b49', '#df2a24'],
    ['#ffcb37', '#f49223', '#40d8bc', '#148d80'],
    ['#ff9fbc', '#fffbdd', '#fa4538', '#cf251c'],
    ['#ff6639', '#fff3cd', '#49d9bf', '#139b89'],
    ['#68ddca', '#1abb9d', '#ffcf3d', '#ed9319'],
    ['#ffbb37', '#ffeeb8', '#f44330', '#c42622'],
    ['#ff88a4', '#ffddcf', '#48d9b8', '#0da386'],
    ['#f6482e', '#ff9a59', '#ffda54', '#ffae23'],
    ['#4ddaba', '#fffbe7', '#ff85a1', '#ed546f'],
    ['#ffb226', '#fff9d8', '#42d3c2', '#128d7d'],
    ['#ff8d81', '#f54c34', '#ffda48', '#ec9813'],
  ]
  let pattern = $derived(((number - 1) % 6) + 1)
  let palette = $derived(
    gold ? ['#ffbf25', '#fff2aa', '#ff5541', '#c53325'] : papers[(number - 1) % papers.length],
  )
  const metal = uid + '-gold'
  const edge = uid + '-edge'
  const wrap = $derived('url(#' + (gold ? metal : uid) + ')')
  let ink = '#231f20'
</script>

<svg
  class={['gift', { gold }]}
  viewBox="0 0 186 174"
  aria-hidden="true"
  fill="none"
  stroke={ink}
  stroke-width="3.7"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <defs>
    {#if gold}
      <linearGradient id={metal} x1="0" x2="1" y1="0" y2=".38">
        <stop stop-color="#dc8310" /><stop offset=".19" stop-color="#ffcc22" /><stop
          offset=".33"
          stop-color="#fff7ae"
        />
        <stop offset=".49" stop-color="#ffc51a" /><stop offset=".7" stop-color="#e78c04" /><stop
          offset=".89"
          stop-color="#ffed76"
        />
        <stop offset="1" stop-color="#ffb309" />
      </linearGradient>
      <clipPath id={edge}><rect x="32" y="90" width="122" height="60" rx="5" /></clipPath>
    {/if}
    <pattern id={uid} patternUnits="userSpaceOnUse" width="32" height="32">
      <rect width="32" height="32" stroke="none" fill={palette[0]} />
      {#if pattern === 1}
        <path d="M-10 10 10-10M-10 42 42-10M22 42 42 22" stroke={palette[1]} stroke-width="9" />
      {:else if pattern === 2}
        <g fill={palette[1]} stroke="none">
          <circle cx="7" cy="8" r="4.8" /><circle cx="23" cy="24" r="4.8" />
        </g>
      {:else if pattern === 3}
        <path
          d="m-1 1 9 7 16-10 9 7M-1 17l9 7 16-10 9 7m-34 12 9 7 16-10 9 7"
          stroke={palette[1]}
          stroke-width="5"
        />
      {:else if pattern === 4}
        <path
          fill={palette[1]}
          stroke="none"
          d="m10 2 2 6 7 1-5 4 1 7-5-4-6 4 2-7-5-4 7-1ZM25 17l2 5 5 1-4 3 1 5-4-3-5 3 1-5-4-3 6-1Z"
        />
      {:else if pattern === 5}
        <path stroke={palette[1]} stroke-width="4.8" d="M6 4l6 6m14-6-2 7M6 22l-2 5m13-6 7 3" />
      {:else}
        <path fill={palette[1]} stroke="none" d="M0 0h16v16H0zm16 16h16v16H16z" />
      {/if}
    </pattern>
  </defs>
  <ellipse cx="96" cy="154" rx="77" ry="9" fill="#dccdad" opacity=".62" stroke="none" />
  <path d="M32 77h129v73q0 7-7 7H39q-7 0-7-7Z" fill={ink} />
  <rect x="29" y="74" width="128" height="79" rx="6" fill={wrap} />
  <path d="M29 81h128v12L29 88Z" fill={ink} opacity=".18" stroke="none" />
  {#if gold}
    <g clip-path={'url(#' + edge + ')'} stroke="none">
      <path class="shine" d="m-30 154 33-69h15l-33 69zm24 0 33-69h6L0 154Z" fill="#fff" opacity=".72" />
      <path d="M36 133h35m45-36h34m-34 11h19" stroke="#fff4a3" opacity=".82" />
    </g>
    <path d="m41 101 10 8 6-12 6 12 10-8-4 22H45Z" fill="#ffef8c" stroke-width="3" />
  {/if}
  <path d="M78 76h30v77H78z" fill={palette[2]} />
  <path d="M102 86v65" stroke={palette[3]} stroke-width="7" stroke-linecap="butt" />
  <path d="M85 94v29" stroke="white" opacity=".54" stroke-width="4.5" />
  <g class="lid">
    <g class="bow">
      <path d="M92 56Q62-5 36 24Q10 57 92 62Z" fill={palette[2]} />
      <path d="M94 56Q123-4 149 23Q176 55 94 62Z" fill={palette[2]} />
      <path
        d="M44 43Q48 27 85 55Q53 58 44 43ZM142 42Q132 30 101 55Q136 57 142 42Z"
        fill={palette[3]}
        stroke-width="3"
      />
      <path d="M43 32Q49 20 62 29M120 29Q131 19 141 29" stroke="#fff" opacity=".72" stroke-width="4.4" />
      <rect x="79" y="38" width="28" height="25" rx="10" fill={palette[2]} />
      <path d="M88 45h6" stroke="white" opacity=".65" stroke-width="4" />
    </g>
    <rect x="22" y="58" width="146" height="29" rx="6" fill={ink} />
    <rect x="20" y="55" width="146" height="29" rx="6" fill={wrap} />
    <path d="M29 61h127" opacity=".44" stroke="white" />
    <path d="M76 55h34v29H76Z" fill={palette[2]} />
    <path d="M84 61v14" stroke="white" opacity=".58" />
  </g>
  {#if gold}
    <g stroke-width="2.6" fill="#fff199">
      <path class="sparkle" d="M19 13q1 16 14 17-13 2-14 17Q17 32 5 30q12-1 14-17Z" />
      <path class="sparkle other" d="M162 14q1 12 12 14-11 1-12 13-2-12-12-13 10-2 12-14Z" />
      <path class="sparkle other" d="M20 111q1 9 9 11-8 1-9 10-2-9-9-10 7-2 9-11Z" />
    </g>
  {/if}
  <g transform="rotate(8 144 134)">
    <circle cx="146" cy="137" r="21" fill={ink} stroke-width="2.5" />
    <circle cx="144" cy="134" r="21" fill="#fffbed" stroke-width="3" />
    <text
      x="144"
      y="143"
      fill={ink}
      font-family="Bricolage, sans-serif"
      font-weight="800"
      font-size={number > 99 ? 15 : number > 9 ? 21 : 26}
      stroke="none"
      text-anchor="middle"
    >
      {number}
    </text>
  </g>
</svg>

<style>
  .shine {
    animation: sheen 2.9s ease-in-out infinite;
  }
  .sparkle {
    transform-origin: center;
    transform-box: fill-box;
    animation: glint 1.7s ease-in-out infinite alternate;
  }
  .sparkle.other {
    animation-delay: -0.9s;
  }
  @keyframes sheen {
    0%,
    60% {
      transform: translateX(-45px);
    }
    100% {
      transform: translateX(200px);
    }
  }
  @keyframes glint {
    0%,
    38% {
      transform: scale(0.64) rotate(-9deg);
      opacity: 0.75;
    }
    65%,
    100% {
      transform: scale(1.1) rotate(8deg);
    }
  }

  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
    transition: transform var(--quick) var(--spring);
  }
  .lid {
    transform-origin: 50% 44%;
    transition: transform var(--quick) var(--spring);
  }
  @media (hover: hover) {
    :global(button:hover) .lid {
      transform: rotate(-5deg) translateY(-5px);
    }
  }
  :global(button:active) svg {
    transform: scale(1.06, 0.9);
  }
</style>
