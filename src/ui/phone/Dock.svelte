<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import Icon from '../online/Icon.svelte'
  let { game }: { game: Session } = $props()
  let me = $derived(game.view!.me!)
  let seat = $derived(game.view!.players.find((p) => p.id === game.id)!)
  function jump(where: string) {
    const el = document.querySelector<HTMLElement>('.match ' + where)
    if (el) {
      el.tabIndex = -1
      el.focus({ preventScroll: true })
      el.scrollIntoView({ block: 'start' })
    }
  }
</script>

<nav aria-label="Match shortcuts" class="dock">
  <button onclick={() => document.getElementById('app')?.scrollTo(0, 0)}>
    <Icon name="play" />Play
  </button>
  {#if game.view!.settings.powers.length}
    <button class="cards" onclick={() => jump('.hand')}>
      <Icon name="double" />Cards · {me.hand.length}{me.offers.length ? ' +' : ''}
    </button>
  {/if}
  <button onclick={() => jump('.board-scores')}><Icon name="crown" />Scores · {seat.score}</button>
</nav>

<style>
  .dock {
    display: none;
  }
  @media (max-width: 780px) {
    .dock {
      display: flex;
      gap: 4px;
      position: fixed;
      bottom: max(9px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translateX(-50%);
      width: min(96%, 500px);
      padding: 5px;
      background: var(--ink);
      border-radius: 22px;
      z-index: 4;
      box-shadow: 0 4px var(--paper-shadow);
    }
    .dock button {
      flex: 1;
      min-width: 0;
      background: var(--sheet);
      padding: 5px 2px;
      border: none;
      border-radius: 16px;
      gap: 3px;
      font-size: clamp(0.84rem, 3.6vw, 1rem);
      line-height: 1.15;
      box-shadow: none;
      transform: none;
    }
    .dock button:first-child {
      background: var(--mint);
      flex: 0.74;
    }
    .dock button:last-child {
      background: var(--marigold);
    }
    .dock button :global(svg) {
      width: 18px;
      height: 18px;
    }
    .dock button:active {
      transform: scale(0.94);
    }
  }
</style>
