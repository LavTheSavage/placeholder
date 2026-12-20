<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import type { Power } from '../../core/types'
  import { powers } from '../../data/powerups'
  import twists from '../../data/twists.json'
  import Icon from './Icon.svelte'
  import Portrait from './Portrait.svelte'
  import Boxes from './Boxes.svelte'
  let { game, locked }: { game: Session; locked: boolean } = $props()
  let v = $derived(game.view!)
  let me = $derived(v.me)
  let mine = $derived(me?.id === v.performer)
  let hand = $derived(me?.hand ?? [])
  let reaction = $derived(v.phase === 'reaction')
  let choosing = $state<'swap' | 'twist' | 'reroll' | null>(null)
  let switching = $state(false)
  let guard: ReturnType<typeof setTimeout>
  function select(next: 'swap' | 'twist' | 'reroll' | null) {
    choosing = next
    switching = true
    clearTimeout(guard)
    guard = setTimeout(() => (switching = false), 230)
  }
  onDestroy(() => clearTimeout(guard))
  const attacks: Power[] = ['double', 'swap', 'steal', 'twist']
  const defenses: Power[] = ['block', 'reflect']
  const utility: Power[] = ['reroll', 'twist']
  let options = $derived.by(() => {
    if (!me) return []
    const pool = reaction ? (mine ? defenses : v.attack ? [] : attacks) : mine ? utility : []
    return pool.filter((card) => {
      if (!hand.includes(card)) return false
      if (card === 'twist') return !v.twist
      if (card === 'reflect')
        return v.attack && ['double', 'swap'].includes(v.attack.card) && v.attack.actor !== me.id
      return true
    })
  })
  $effect(() => {
    if (choosing && !options.includes(choosing)) select(null)
  })
  function play(card: Power) {
    if (card === 'swap' || card === 'twist' || card === 'reroll') {
      select(card)
      return
    }
    game.act({ type: 'playPowerup', card })
  }
</script>

{#if choosing === 'reroll' && me?.canReroll}
  <Boxes {game} mine reroll cancel={() => select(null)} locked={switching} />
{:else if choosing && options.includes(choosing)}
  <div class="choices">
    <div class="section-head">
      <b>{choosing === 'swap' ? 'Pass it to…' : 'Pick a Twist'}</b>
      <button class="text-button" onclick={() => select(null)}>Cancel</button>
    </div>
    <div class="menu">
      {#if choosing === 'swap'}
        {#each v.players.filter((p) => p.online && !p.spectator && p.id !== v.performer) as target (target.id)}
          <button
            disabled={game.pending || switching}
            aria-label={'Swap to ' + target.name}
            onclick={() => game.act({ type: 'playPowerup', card: 'swap', target: target.id })}
          >
            <Portrait look={game.looks[target.id]} size={33} /><span>
              {target.name}{target.id === game.id ? ' (you)' : ''}
            </span>
          </button>
        {/each}
      {:else}
        {#each twists.filter((t) => t.id !== 'balance' || !v.settings.packs.includes('travel')) as twist}
          <button
            disabled={game.pending || switching}
            onclick={() => game.act({ type: 'playPowerup', card: 'twist', twist: twist.id })}
          >
            {twist.label}
          </button>
        {/each}
      {/if}
    </div>
  </div>
{:else if options.length}
  <div class="cards-live">
    {#each options as card}
      <button
        class={[
          'play-card',
          {
            guard: powers[card].kind === 'defense',
            extra: powers[card].kind === 'utility' || card === 'twist',
          },
        ]}
        disabled={game.pending || locked || switching || (card === 'reroll' && !me?.canReroll)}
        onclick={() => play(card)}
      >
        <Icon name={card} />{card === 'block'
          ? 'Block this dare'
          : card === 'reroll'
            ? 'Reroll (−1)'
            : powers[card].name}
      </button>
    {/each}
  </div>
  {#if options.includes('reroll') && !me?.canReroll}<small>No spare boxes left.</small>{/if}
{:else if reaction}
  <p class="hint">{v.attack ? 'Waiting for the box to open…' : 'Opening when the countdown ends…'}</p>
{/if}

<style>
  .cards-live {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    width: 100%;
    justify-content: center;
  }
  .play-card {
    background: var(--marigold);
    border-radius: 14px;
    flex: 1 1 auto;
    padding: 12px 14px;
    font-size: 1.08rem;
  }
  .guard {
    background: var(--mint);
  }
  .extra {
    background: #ffb69a;
  }
  .choices {
    width: 100%;
    text-align: left;
  }
  .menu {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .menu button {
    padding: 7px;
    border-radius: 14px;
    gap: 5px;
    font-size: 0.96rem;
    line-height: 1.1;
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .menu span {
    min-width: 0;
  }
  .menu button:nth-child(4n + 1),
  .menu button:nth-child(4n) {
    background: #bff1df;
  }
  .menu button:nth-child(4n + 3) {
    background: #ffe695;
  }
  .menu button:nth-child(4n + 2) {
    background: #ffc6b7;
  }
  @media (max-width: 350px) {
    .menu {
      gap: 8px;
    }
    .menu button {
      font-size: 0.89rem;
    }
  }
</style>
