<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import type { Power } from '../../core/types'
  import { powers } from '../../data/powerups'
  import Icon from './Icon.svelte'
  let { game }: { game: Session } = $props()
  let me = $derived(game.view!.me!)
  let detail = $state<Power | null>(null)
  let offer = $derived(me.offers[0])
  let space = $derived(me.hand.length < 3)
  let cooling = $state(false)
  let timer: ReturnType<typeof setTimeout>
  function decide(replace: number | null) {
    if (cooling || game.pending) return
    cooling = true
    timer = setTimeout(() => (cooling = false), 360)
    game.act({ type: 'offer', replace })
  }
  onDestroy(() => clearTimeout(timer))
  const when: Record<Power, string> = {
    double: 'During a friend’s countdown.',
    swap: 'During a friend’s countdown. Choose a connected player, including yourself.',
    steal: 'During a friend’s countdown. The target needs a card to steal.',
    block: 'During your countdown, before the lid opens.',
    reflect: 'During your countdown, after a friend plays Swap or Double Dare on you.',
    peek: 'Before your pick. Only you will see the preview.',
    reroll: 'After your reveal, if a spare box remains.',
    twist: 'During a friend’s countdown or after your own reveal. Only one Twist per dare.',
  }
</script>

<div class="hand">
  <div class="section-head">
    <h3>Your cards</h3>
    <b>{me.hand.length} / 3</b>
  </div>
  <div class="row">
    {#each me.hand as card}
      <button
        class={powers[card].kind}
        aria-label={'About ' + powers[card].name}
        aria-expanded={detail === card}
        onclick={() => (detail = detail === card ? null : card)}
      >
        <Icon name={card} />{powers[card].name}
      </button>
    {:else}<p class="hint">Empty hand. Complete a gold dare for a card.</p>{/each}
  </div>
  {#if detail && me.hand.includes(detail)}
    <p class="explain">{powers[detail].text} {when[detail]}</p>
  {:else if me.hand.length}<p class="hint">Tap for tips. Play cards on the board.</p>{/if}
  {#if offer}
    <div class="offer" aria-live="polite">
      <b><Icon name={offer} /> New card · {powers[offer].name}</b>
      <p>
        {powers[offer].text}
        {space ? 'You have room to keep it.' : 'Your hand is full. Replace a card?'}
      </p>
      {#if me.offers.length > 1}<small>{me.offers.length} cards waiting</small>{/if}
      <div class="button-row">
        {#if space}
          <button class="mint" disabled={game.pending || cooling} onclick={() => decide(me.hand.length)}>
            Keep {powers[offer].name}
          </button>
        {:else}
          {#each me.hand as card, i}<button
              disabled={game.pending || cooling}
              aria-label={'Replace ' + powers[card].name + ' in slot ' + (i + 1)}
              onclick={() => decide(i)}
            >
              {powers[card].name}
            </button>{/each}
        {/if}
        <button class="text-button" disabled={game.pending || cooling} onclick={() => decide(null)}>
          Decline
        </button>
      </div>
      <small>Playing a card declines any waiting rewards.</small>
    </div>
  {/if}
</div>

<style>
  .hand {
    border-block: 2px dashed var(--rule);
    padding: 16px 0;
    display: grid;
    gap: 13px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 11px;
  }
  .row button {
    flex: 1;
    min-width: 80px;
    padding: 10px 4px;
    border-radius: 13px;
    background: var(--marigold);
    font-size: 0.91rem;
    line-height: 1.08;
    flex-direction: column;
    rotate: -2deg;
    gap: 7px;
  }
  .row button:nth-child(2) {
    rotate: 2deg;
  }
  .row button :global(svg) {
    width: 29px;
    height: 29px;
    stroke-width: 2.4;
  }
  .row .defense {
    background: var(--mint);
  }
  .row .utility,
  .row .both {
    background: #ffb69a;
  }
  .offer,
  .explain {
    display: grid;
    gap: 10px;
    border: 2px solid var(--ink);
    border-radius: 14px;
    background: var(--sheet);
    padding: 12px;
    font-weight: 650;
  }
  .offer b {
    display: flex;
    gap: 7px;
    align-items: center;
  }
  .offer .button-row {
    gap: 10px;
    justify-content: start;
  }
  .offer button {
    padding-inline: 11px;
  }
</style>
