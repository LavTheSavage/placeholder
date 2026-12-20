<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import Gift from '../shared/Gift.svelte'
  import Icon from './Icon.svelte'
  import { audio } from '../../audio/engine'
  import { onDestroy } from 'svelte'
  let {
    game,
    mine,
    reroll = false,
    locked = false,
    cancel,
  }: { game: Session; mine: boolean; reroll?: boolean; locked?: boolean; cancel?: () => void } = $props()
  let peeking = $state(false)
  let me = $derived(game.view!.me)
  let peek = $derived(me?.peek)
  let hidden = $state(false)
  let lock = $state(false)
  let timer: ReturnType<typeof setTimeout>
  let shown = $derived(peek && !hidden)
  // A peer joining, voting or changing their hand must not restart the tap guard.
  let previewId = $derived(peek?.id)
  function pause() {
    lock = true
    clearTimeout(timer)
    timer = setTimeout(() => (lock = false), 340)
  }
  $effect(() => {
    if (previewId !== undefined) {
      peeking = false
      hidden = document.hidden
      pause()
    }
  })
  function hide(away: boolean) {
    hidden = away
    pause()
  }
  function onVisibility() {
    if (document.hidden && peek) hide(true)
  }
  onDestroy(() => clearTimeout(timer))
  function choose(id: number) {
    if (reroll) {
      game.act({ type: 'playPowerup', card: 'reroll', box: id })
      return
    }
    if (peeking) {
      audio.play('power')
      game.act({ type: 'playPowerup', card: 'peek', box: id })
    } else game.act({ type: 'openBox', box: id })
  }
  let boxes = $derived(game.view!.deck)
  let page = $state(0)
  let pages = $derived(Math.ceil(boxes.length / 9))
  $effect(() => {
    if (mine && !reroll && !peeking && !shown && game.controller) game.showPage(page)
  })
</script>

<svelte:document onvisibilitychange={onVisibility} />
<div class="selection">
  {#if shown && peek}
    <div class="secret column">
      <span class="stamp"><Icon name="peek" /> Only you · Box {peek.id}</span>
      <h2>{peek.text}</h2>
      <p class="hint">Keep it or pick a different box. Your friends haven’t seen it.</p>
      <button class="mint wide" disabled={game.pending || lock} onclick={() => choose(peek!.id)}>
        Open this box
      </button>
      <button disabled={game.pending || lock} onclick={() => hide(true)}>Choose another</button>
      <button
        class="text-button"
        disabled={game.pending || lock}
        onclick={() => game.act({ type: 'flag' })}
      >
        Uncomfortable? Discard privately
      </button>
    </div>
  {:else}
    <h2>
      {reroll
        ? 'Pick a replacement'
        : peeking
          ? 'Take a peek'
          : mine
            ? 'Pick a box!'
            : 'Which one will it be?'}
    </h2>
    <p class="hint">
      {reroll
        ? 'Choose a box to spend 1 point. It opens immediately.'
        : peeking
          ? 'Tap any gift for a private preview.'
          : boxes.length + ' sealed · ' + (mine ? 'Trust your gut.' : 'Waiting for the pick…')}
    </p>
    {#if boxes.some((b) => b.gold)}<small class="gold-tip">
        <Icon name="crown" /> Complete a gold dare for a card
      </small>{/if}
    {#if reroll}
      <button class="text-button" onclick={cancel}>Cancel reroll</button>
    {:else if mine && me?.canPeek}
      <button
        class="peek"
        aria-pressed={peeking}
        disabled={game.pending}
        onclick={() => (peeking = !peeking)}
      >
        <Icon name="peek" />{peeking ? 'Cancel peek' : 'Peek'}
      </button>
    {:else if peek}
      <button class="peek" disabled={game.pending || lock} onclick={() => hide(false)}>
        <Icon name="peek" />View peek again
      </button>
    {/if}
    <div class="grid">
      {#each boxes.slice(Math.min(page, pages - 1) * 9, Math.min(page, pages - 1) * 9 + 9) as box (box.id)}
        <button
          class={['sealed', { previewed: peek?.id === box.id }]}
          style:--delay={(box.id % 7) * -0.6 + 's'}
          disabled={!mine || game.pending || lock || locked}
          aria-label={(reroll ? 'Reroll with ' : peeking ? 'Peek inside ' : 'Open ') +
            (box.gold ? 'gold ' : '') +
            'box ' +
            box.id}
          onclick={() => choose(box.id)}
        >
          <Gift number={box.id} gold={box.gold} />
        </button>
      {/each}
    </div>
    {#if pages > 1}
      <div class="button-row">
        <button
          class="round-button"
          aria-label="Previous boxes"
          disabled={page === 0}
          onclick={() => page--}
        >
          <span style="transform:rotate(180deg)"><Icon name="arrow" /></span>
        </button>
        <b>{page + 1} / {pages}</b>
        <button
          class="round-button"
          aria-label="More boxes"
          disabled={page === pages - 1}
          onclick={() => page++}
        >
          <Icon name="arrow" />
        </button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .peek,
  .gold-tip {
    justify-self: center;
  }
  .gold-tip {
    display: flex;
    gap: 7px;
    align-items: center;
    font-size: 0.91rem;
    font-weight: 800;
  }
  .gold-tip :global(svg) {
    fill: var(--marigold);
  }
  .peek {
    background: var(--mint);
    min-height: 44px;
  }
  .peek[aria-pressed='true'] {
    background: var(--marigold);
  }
  .grid .sealed.previewed {
    outline: 2px dashed var(--ink);
  }
  .secret {
    align-items: center;
  }
  .secret h2 {
    margin: 12px 0;
  }

  .selection {
    width: 100%;
    display: grid;
    gap: 10px;
    text-align: center;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 4%;
    margin: 10px 0;
    justify-items: center;
  }
  .grid .sealed,
  .grid .sealed:disabled {
    background: none;
    border: none;
    box-shadow: none;
    opacity: 1;
    width: 100%;
    max-width: 145px;
    aspect-ratio: 186/174;
    min-width: 0;
    padding: 0;
    border-radius: 12%;
    rotate: -4deg;
  }
  .grid .sealed:nth-child(even) {
    rotate: 4deg;
  }
  .sealed:not(:disabled) :global(svg) {
    animation: wobble 3.4s var(--delay) ease-in-out infinite;
  }
  .sealed:not(:disabled):hover :global(svg) {
    animation: shake 0.32s ease both;
  }
  .sealed:active {
    transform: scale(0.95, 1.1) translateY(-4px);
  }
  @keyframes wobble {
    0%,
    82%,
    100% {
      transform: rotate(0);
    }
    87% {
      transform: rotate(-3deg);
    }
    93% {
      transform: rotate(4deg);
    }
  }
  @keyframes shake {
    25% {
      transform: rotate(-7deg);
    }
    75% {
      transform: rotate(6deg);
    }
  }
</style>
