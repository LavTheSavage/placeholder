<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import Portrait from '../online/Portrait.svelte'
  import Burst from '../online/Burst.svelte'
  import Icon from '../online/Icon.svelte'
  import { audio } from '../../audio/engine'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let reveal = $derived(v.phase === 'reveal')
  let prompts = $derived(v.history.filter((row) => row.text))
  let total = $derived(reveal ? prompts.length : Math.ceil(v.standings.length / 5))
  let page = $state(0)
  let current = $derived(prompts[page])
  const name = (id: string) => v.players.find((p) => p.id === id)?.name
  $effect(() => {
    const size = total
    audio.play(reveal ? 'reveal' : 'trophy')
    page = 0
    if (size > 1) {
      const handle = setInterval(() => (page = (page + 1) % size), 5500)
      return () => clearInterval(handle)
    }
    return
  })
</script>

<div class="showcase sheet column">
  {#if reveal}
    <span class="stamp"><Icon name="book" /> Writer credits</span>
    <h2>Who wrote it?</h2>
    {#if current}
      {#key page}
        <p class="eyebrow">Box {current.box} · {page + 1} of {prompts.length}</p>
        <h3>{current.text}</h3>
        <div class="writer">
          {#if current.author}<Portrait look={game.looks[current.author]} size={70} />{name(
              current.author,
            )} · +{current.bonus} pts
          {:else}DarePop preset{/if}
        </div>
      {/key}
    {:else}<p>No credits this time.</p>{/if}
  {:else}
    <Burst />
    <span class="stamp"><Icon name="crown" />Game over</span>
    <h2>Final scores</h2>
    <ol class="leaders">
      {#each v.standings.slice(page * 5, page * 5 + 5) as row}
        <li>
          <b>#{row.rank}</b><Portrait look={game.looks[row.id]} size={54} /><strong>
            {name(row.id)}
          </strong><b>{row.score} pts</b>
        </li>
      {/each}
    </ol>
    <p>Open Replay on your phone to see every dare.</p>
  {/if}
</div>

<style>
  .showcase {
    max-width: 1080px;
    position: relative;
    isolation: isolate;
    text-align: center;
    align-items: center;
    justify-content: center;
    margin: 4vh auto;
    min-height: 68vh;
  }
  .showcase h2 {
    font-size: clamp(3rem, 6vw, 7rem);
  }
  .showcase h3 {
    font-size: clamp(2rem, 3.3vw, 4rem);
    text-wrap: balance;
  }
  .writer,
  .leaders li {
    display: flex;
    align-items: center;
    gap: 14px;
    font: 800 clamp(1.35rem, 2vw, 2.6rem) var(--display);
  }
  .writer {
    padding: 14px 26px;
    border: var(--outline);
    background: var(--mint);
    border-radius: 60px;
    rotate: -2deg;
  }
  .leaders {
    list-style: none;
    padding: 0;
    width: min(100%, 800px);
  }
  li {
    padding: 6px 18px;
    border-radius: 16px;
  }
  li:first-child {
    background: var(--marigold);
  }
  li strong {
    text-align: left;
    flex: 1;
  }
</style>
