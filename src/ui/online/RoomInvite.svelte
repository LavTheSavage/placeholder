<script lang="ts">
  import qr from 'qrcode-generator'
  import type { Session } from '../../net/session.svelte'
  import Icon from './Icon.svelte'
  let { game }: { game: Session } = $props()
  const hosted = $derived(
    !game.isFile && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname),
  )
  const matrix = $derived.by(() => {
    if (!hosted) return null
    if (game.link.length > 1800) return null
    const q = qr(0, 'M')
    q.addData(game.link)
    q.make()
    const n = q.getModuleCount()
    let path = ''
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) if (q.isDark(i, j)) path += 'M' + (j + 4) + ' ' + (i + 4) + 'h1v1h-1z'
    return { path, size: n + 8 }
  })
  let copied = $state(false),
    manual = $state(false),
    expanded = $state(false)
  const canShare = typeof navigator.share === 'function'
  async function share() {
    try {
      await navigator.share({
        title: 'DarePop!',
        text: 'Join my DarePop room · ' + game.code,
        url: game.link,
      })
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') manual = true
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(hosted ? game.link : game.code)
      copied = true
      setTimeout(() => (copied = false), 2200)
    } catch {
      manual = true
    }
  }
</script>

<div class={['ticket', { expanded }]}>
  <div>
    <span class="eyebrow">Room code</span>
    <strong data-testid="room-code">{game.code}</strong>
    {#if !game.passive}
      {#if hosted && canShare}
        <button class="send" onclick={share}>Share invite<Icon name="arrow" /></button>
      {/if}
      <button class="text-button" onclick={copy}>
        <Icon name="copy" />{copied ? 'Copied!' : hosted ? 'Copy join link' : 'Copy code'}
      </button>
    {/if}
  </div>
  {#if matrix && game.passive}<div class="scan">
      <svg
        viewBox={'0 0 ' + matrix.size + ' ' + matrix.size}
        role="img"
        aria-label="Scan to join this room"
        shape-rendering="crispEdges"
      >
        <path d={matrix.path} />
      </svg>
    </div>
  {:else if matrix}
    <button
      class="scan"
      aria-label={expanded ? 'Shrink QR code' : 'Enlarge QR code'}
      aria-expanded={expanded}
      onclick={() => (expanded = !expanded)}
    >
      <svg
        viewBox={'0 0 ' + matrix.size + ' ' + matrix.size}
        role="img"
        aria-label="Scan to join this room"
        shape-rendering="crispEdges"
      >
        <path d={matrix.path} />
      </svg>
    </button>
  {/if}
</div>
{#if !hosted}<p class="hint">
    For another device, open the same game there and enter this code. A hosted link also gives you a QR
    code.
  </p>{/if}
{#if manual}<input
    readonly
    aria-label="Invite"
    value={hosted ? game.link : game.code}
    onclick={(e) => e.currentTarget.select()}
  />{/if}

<style>
  .ticket {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    background: var(--marigold);
    border: var(--outline);
    border-radius: 18px;
    padding: 14px 18px;
    color: var(--ink);
    flex-wrap: wrap;
  }
  strong {
    display: block;
    font: 800 clamp(1.8rem, 3vw, 2.7rem) var(--display);
    letter-spacing: 0.055em;
    user-select: all;
  }
  .send {
    display: flex;
    min-height: 42px;
    background: var(--sheet);
    font-size: 1rem;
    padding: 6px 12px;
    margin-top: 6px;
  }
  .send + button {
    display: flex;
  }
  .scan {
    background: white;
    padding: 0;
    box-shadow: none;
    max-width: 100%;
    width: 142px;
    height: auto;
    aspect-ratio: 1;
    border: 2px solid var(--ink);
    border-radius: 8px;
    overflow: hidden;
    transform: none;
  }
  .scan svg {
    width: 100%;
    height: auto;
  }
  .ticket.expanded .scan {
    width: min(100%, 325px);
    margin: auto;
  }
  .ticket.expanded {
    flex-direction: column;
    text-align: center;
  }
  @media (max-width: 480px) {
    .ticket {
      padding: 10px 12px;
      gap: 6px;
    }
    .scan {
      width: 112px;
    }
    .ticket strong {
      font-size: 1.58rem;
    }
    .ticket .text-button {
      font-size: 0.9rem;
    }
  }
</style>
