<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import Gift from '../shared/Gift.svelte'
  import Icon from '../online/Icon.svelte'
  let { game }: { game: Session } = $props()
  let deck = $derived(game.view!.deck)
  let start = $derived(game.boxPage * 9)
  let visible = $derived(deck.slice(start, start + 9))
</script>

<div class="screen-deck">
  <h2>{game.demo ? 'Pick a box!' : 'Pick on your phone!'}</h2>
  <p>
    {game.demo
      ? 'Click a gift or press its number.'
      : deck.length +
        ' sealed' +
        (deck.length > 9 ? ' · Page ' + (game.boxPage + 1) + ' of ' + Math.ceil(deck.length / 9) : '')}
  </p>
  <div
    class={[
      'parcels',
      { few: visible.length <= 3, pair: visible.length === 2, solo: visible.length === 1 },
    ]}
  >
    {#each visible as box (box.id)}
      {#if game.demo}
        <button
          aria-label={'Open ' + (box.gold ? 'gold ' : '') + 'box ' + box.id}
          data-box={box.id}
          onclick={() => game.simulate({ type: 'openBox', box: box.id })}
        >
          <Gift number={box.id} gold={box.gold} />
        </button>
      {:else}
        <div aria-label={(box.gold ? 'Gold box ' : 'Box ') + box.id} role="img">
          <Gift number={box.id} gold={box.gold} />
        </div>
      {/if}
    {/each}
  </div>
  {#if visible.some((b) => b.gold)}<strong>
      <Icon name="crown" /> Finish a gold dare for a card
    </strong>{/if}
</div>

<style>
  .screen-deck {
    display: grid;
    justify-items: center;
    width: 100%;
    gap: 6px;
  }
  .screen-deck h2 {
    font-size: clamp(2.25rem, min(4.3vw, 6.6vh), 5.3rem);
  }
  p,
  strong {
    font-size: clamp(1rem, min(1.6vw, 2.7vh), 1.65rem);
    font-weight: 750;
  }
  strong {
    display: flex;
    align-items: center;
    gap: 0.5em;
  }
  strong :global(svg) {
    fill: var(--marigold);
  }
  .parcels {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    justify-content: center;
    align-items: center;
    gap: 1.4vh 5%;
    margin: 1.3vh 0;
    width: min(95%, 63vh);
  }
  .parcels.few {
    width: min(97%, 102vh);
    margin-block: 5vh;
  }
  .parcels.pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: min(95%, 72vh);
  }
  .parcels.solo {
    grid-template-columns: 1fr;
    width: min(65%, 40vh);
  }
  .parcels > * {
    rotate: -4deg;
    animation: drop 0.42s var(--spring);
    min-width: 0;
  }
  .parcels > *:nth-child(even) {
    rotate: 4deg;
  }
  button {
    border: 0;
    box-shadow: none;
    padding: 0;
    background: none;
    border-radius: 22%;
  }
  button:hover {
    transform: scale(1.06) rotate(5deg);
  }
  button :global(svg) {
    width: 100%;
    height: auto;
  }
  @keyframes drop {
    from {
      transform: translateY(-20px) scale(0.86);
      opacity: 0;
    }
  }
</style>
