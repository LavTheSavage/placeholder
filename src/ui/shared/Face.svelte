<script lang="ts">
  let { kind }: { kind: 'tiger' | 'frog' | 'bunny' } = $props()
  const black = '#231f20'
</script>

<svg
  viewBox="0 0 160 150"
  aria-hidden="true"
  stroke={black}
  stroke-linecap="round"
  stroke-linejoin="round"
  stroke-width="5"
  fill="none"
>
  {#if kind === 'tiger'}
    <g fill="#ffaf25">
      <circle cx="35" cy="47" r="24" /><circle cx="125" cy="47" r="24" />
      <g fill="#ff7558" stroke-width="4">
        <circle cx="35" cy="47" r="13" /><circle cx="125" cy="47" r="13" />
      </g>
      <path
        d="M80 24C43 24 13 48 10 89C7 125 37 141 80 141C123 141 153 125 150 89C147 48 117 24 80 24Z"
      />
    </g>
    <path
      d="M53 31q13 31 13-4M74 26q6 55 13 0M95 27q-2 34 12 4M14 74q40 13-2 14M12 97q39-4 5 14M146 74q-40 13 2 14M148 97q-39-4-5 14"
      fill={black}
      stroke-width="2"
    />
    <path
      d="M33 114c0-14 14-21 31-19q16-9 32 0c17-2 31 5 31 19 0 15-23 24-47 24s-47-9-47-24"
      fill="#fff6dc"
      stroke="none"
    />
    <path d="M42 62q6-5 12-5m52 0q6 0 12 5" stroke-width="4" />
  {:else if kind === 'frog'}
    <path
      d="M18 69C6 8 69 13 80 39C91 13 154 8 142 69C172 106 137 139 80 139S-12 106 18 69Z"
      fill="#62d69f"
    />
    <g fill="#fffae9" stroke-width="3">
      <circle cx="47" cy="58" r="21" /><circle cx="113" cy="58" r="21" />
    </g>
    <path d="M32 112Q80 76 128 112Q123 136 80 136T32 112" fill="#d8f1a6" stroke="none" />
    <path d="M75 83v1m10-1v1" stroke-width="4" />
  {:else}
    <path
      d="M42 61C6-2 65-18 69 52L92 52C99-18 153 0 119 61C176 99 137 141 80 141S-16 99 42 61Z"
      fill="#fff9ec"
    />
    <path d="M52 49Q35-1 59 46M108 49Q125-1 101 46" stroke="#ff94aa" fill="#ff94aa" />
    <path d="M64 57q11-15 19-5-2-10 10-5" fill="#fff9ec" stroke-width="4" />
  {/if}
  <g
    fill={black}
    stroke="none"
    transform={kind === 'frog' ? 'translate(-5 -20)' : kind === 'bunny' ? 'translate(0 6)' : ''}
  >
    <ellipse cx="52" cy="79" rx="7" ry="10" /><ellipse
      cx={kind === 'frog' ? 118 : 108}
      cy="79"
      rx="7"
      ry="10"
    />
    <g fill="white">
      <circle cx="50" cy="75" r="2.3" /><circle cx={kind === 'frog' ? 116 : 106} cy="75" r="2.3" />
    </g>
  </g>
  <g fill="#ff7866" stroke="none">
    <ellipse cx="37" cy="96" rx="11" ry="6" /><ellipse cx="123" cy="96" rx="11" ry="6" />
  </g>
  {#if kind !== 'frog'}
    <path d="M73 91Q80 89 87 91Q80 103 73 91Z" fill={black} stroke-width="3" />
    <path d="M80 97v6" stroke-width="4" />
  {/if}
  <path d="M64 104Q80 146 96 104Q85 110 80 102Q75 110 64 104Z" fill="#ff716b" stroke-width="4" />
  <path d="M71 115q8-8 18-2l6-8-10 2-5-4-5 4-10-2Z" fill={black} stroke="none" />
</svg>

<style>
  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
