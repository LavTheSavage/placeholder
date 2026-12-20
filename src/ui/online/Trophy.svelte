<script lang="ts">
  let { index }: { index: number } = $props()
  const id = $props.id()
  const colors = ['#ff8472', '#41dbb4', '#ff9c65', '#65d9ce', '#fff0ac', '#fb775b', '#fff0ac']
</script>

<svg
  viewBox="0 0 260 198"
  aria-hidden="true"
  fill="none"
  stroke="#231f20"
  stroke-width="4.5"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <defs>
    <linearGradient {id}>
      <stop stop-color="#dd820a" /><stop offset=".16" stop-color="#ffc026" /><stop
        offset=".29"
        stop-color="#fff495"
      /><stop offset=".54" stop-color="#ffd538" /><stop offset=".83" stop-color="#ef9309" /><stop
        offset="1"
        stop-color="#ffd94c"
      />
    </linearGradient>
  </defs>
  <ellipse cx="131" cy="183" rx="80" ry="9" stroke="none" fill="#ceb16c" opacity=".42" />
  <g fill={'url(#' + id + ')'}>
    <path d="M117 116h26q-1 33 21 36H96q22-3 21-36Z" />
    {#each [false, true] as reverse}
      <g transform={reverse ? 'translate(260 0) scale(-1 1)' : undefined}>
        <path fill-rule="evenodd" d="M83 45Q34 29 44 65q12 38 57 37l-3-12Q65 89 57 64q-5-17 27-5Z" />
        <path fill="#f84934" d="M57 73 39 112l-3-14-16 1 28-35Z" />
        <path fill="#ffbc24" d="M48 59q-15-19-21-3-7 14 19 12-14 17 2 17 13 0 8-18Z" />
      </g>
    {/each}
    <path d="M71 34h118q-3 92-59 95-56-2-59-95Z" />
    <path d="M83 51q3 37 20 51" stroke="#fff8b3" stroke-width="7" />
    <rect x="63" y="20" width="134" height="20" rx="9" />
    <path d="M77 27h48" stroke="#fffddd" stroke-width="5" />
    <rect x="91" y="144" width="78" height="16" rx="7" />
    <path fill="#37302e" d="M85 156h90l9 24H76Z" />
    <rect x="96" y="161" width="68" height="15" rx="4" stroke-width="3" />
    <path d="M114 168h32" stroke-width="2.8" />
  </g>
  <g fill={colors[index]}>
    <circle cx="130" cy="79" r="31" fill="#402d1b" />
    <circle cx="130" cy="76" r="30" />
  </g>
  <g transform="translate(130 76)" stroke-width="3.6">
    {#if index === 0}
      <path fill="#fff9d9" d="M0 17C-34-6-11-22 0-10 11-22 34-6 0 17Z" />
    {:else if index === 1}
      <path fill="#fff9d9" d="m-8-16 8 8 12-8-3 11 11 6-12 4 2 14L-1 9l-13 8 4-13-10-7 12-2Z" />
      <path d="m-4-1 .1 1m8-1 .1 1m-7 4q3 4 6 0" stroke-width="2.4" />
    {:else if index === 2}
      <path fill="#fff9d9" d="M-1-20C3-7-22-6-14 10q12 17 26 0Q20 2 10-9l-2 6Q7-14-1-20Z" />
      <path fill="#ff6749" d="M0 16Q-10 11 0-1q11 13 0 17Z" />
    {:else if index === 3}
      <path fill="#fff9d9" d="m-16 16 5-18 18-10 6 6L4 12Z" />
      <path d="M-15 15-3 3m0 0a2 2 0 1 0 3-3 2 2 0 1 0-3 3M7-17l11 11" />
    {:else if index === 4}
      <path fill="#ff5a44" d="M-10-8q-6-13 4-8 6-11 10 2 11-4 6 9Z" />
      <path fill="#fff" d="M-16 8q4-3 4-11 2-13 15-8Q14-7 8 7q-4 11-24 1Z" />
      <path fill="#ffad0b" d="M9-4l9 5-10 4Z" /><path d="M3-4h.2" />
    {:else if index === 5}
      <path fill="#fff2a0" d="m5-20-19 23h11l-4 17L15-5H2Z" />
    {:else}
      <path fill="#ff6946" d="m0-20 6 12 14 2-10 10 2 14-12-7-13 7 3-14-10-10 14-2Z" />
    {/if}
  </g>
  <path
    fill="#ffce24"
    d="M28 8q1 15 13 17-12 3-13 17-3-14-14-17Q25 23 28 8Zm194 103q1 14 13 16-12 2-13 16-2-14-14-16 12-2 14-16Z"
    stroke-width="3.8"
  />
  <path d="m218 34 8-15m4 22 14-5M43 143l10 4m-20-10-6-3" stroke="#f34431" stroke-width="6" />
</svg>
