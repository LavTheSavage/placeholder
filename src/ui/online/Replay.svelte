<script lang="ts">
  import { tick } from 'svelte'
  import { powers } from '../../data/powerups'
  import type { Session } from '../../net/session.svelte'
  import type { Outcome } from '../../core/types'
  import twists from '../../data/twists.json'
  import Portrait from './Portrait.svelte'
  import Icon from './Icon.svelte'
  let { game, revealing = false }: { game: Session; revealing?: boolean } = $props()
  let v = $derived(game.view!)
  let filter = $state('all')
  let all = $derived(
    v.history.filter((row) => {
      if (revealing) return row.text !== null
      if (filter === 'mine') return row.performer === game.id
      if (filter === 'wrote') return row.author === game.id
      if (filter === 'gold') return row.gold
      if (filter === 'reroll') return row.outcome === 'rerolled'
      return true
    }),
  )
  // Rerolls can carry effects into another box without another attack.
  const firstBox = $derived.by(() => {
    const first = new Map<number, number>()
    for (const row of v.history) if (!first.has(row.turn)) first.set(row.turn, row.box)
    return first
  })
  let page = $state(0)
  let rows = $derived(all.slice(page * 8, page * 8 + 8))
  let pages = $derived(Math.ceil(all.length / 8))
  let head: HTMLElement
  const label: Record<Outcome, string> = {
    done: 'Done',
    nope: 'Nope',
    skipped: 'Skipped',
    blocked: 'Blocked',
    flagged: 'Discarded',
    rerolled: 'Rerolled',
    absent: 'Passed',
  }
  const name = (id: string) => v.players.find((p) => p.id === id)?.name
  async function move(dir: number) {
    page = Math.max(0, Math.min(pages - 1, page + dir))
    await tick()
    head.scrollIntoView({ block: 'start' })
  }
</script>

<section class="replay" bind:this={head}>
  <div class="section-head">
    <h3>{revealing ? 'Writer credits' : 'Dare replay'}</h3>
    <b aria-live="polite">{all.length} {all.length === 1 ? 'box' : 'boxes'}</b>
  </div>
  {#if revealing}<p>
      Each like from someone else earns the writer a point, up to three per dare. Presets have no writer
      bonus.
    </p>{/if}
  {#if !revealing}
    <label class="filter">
      <b>Show</b>
      <select aria-label="Filter replay" bind:value={filter} onchange={() => (page = 0)}>
        <option value="all">All boxes</option>
        {#if v.me}
          <option value="mine">My turns</option>
          <option value="wrote">Dares I wrote</option>
        {/if}
        <option value="gold">Gold boxes</option>
        <option value="reroll">Rerolled boxes</option>
      </select>
    </label>
  {/if}
  <ol start={page * 8 + 1}>
    {#each rows as row (row.box)}
      <li>
        <div class="meta">
          <b>Turn {row.turn} · Box {row.box}</b>
          {#if row.gold}<b class="gold"><Icon name="crown" />Gold</b>{/if}
          {#if !revealing}<span class="outcome">{label[row.outcome]}</span>{/if}
        </div>
        {#if row.text !== null}
          <p class="prompt">{row.text}</p>
          {#if row.multiplier === 2 || row.twist}
            <div class="effects">
              {#if row.multiplier === 2}<b><Icon name="double" /> Double Dare</b>{/if}
              {#if row.twist}<b>
                  <Icon name="twist" />
                  {twists.find((t) => t.id === row.twist)?.label}
                </b>{/if}
            </div>
          {/if}
          {#if !revealing && row.attack && firstBox.get(row.turn) === row.box}
            <div class="play-log">
              <span>
                <Icon name={row.attack.card} />{name(row.attack.actor)} played {powers[row.attack.card]
                  .name}
              </span>
              {#if row.reflectedBy}<span>
                  <Icon name="reflect" />{name(row.reflectedBy)} played Reflect
                </span>{/if}
            </div>
          {/if}
          <div class="credit">
            {#if row.author}
              <Portrait look={game.looks[row.author]} size={37} />
              <span>Written by <strong>{name(row.author)}</strong></span>
              <b class="plus">+{row.bonus} {row.bonus === 1 ? 'pt' : 'pts'}</b>
            {:else}<span class="preset"><Icon name="book" />DarePop preset</span>{/if}
          </div>
        {:else}
          <p class="hint">
            {row.outcome === 'flagged'
              ? 'Discarded for comfort. Text and writer hidden.'
              : 'This box has no public dare.'}
          </p>
        {/if}
        {#if !revealing}
          <div class="credit performance">
            <Portrait look={game.looks[row.performer]} size={34} /><strong>{name(row.performer)}</strong>
            <b>{row.points > 0 ? '+' : ''}{row.points} {Math.abs(row.points) === 1 ? 'pt' : 'pts'}</b>
          </div>
          {#if row.outcome === 'done' || row.outcome === 'nope'}
            <div class="meta results">
              <span>{row.completion.yes} Done · {row.completion.no} Nope</span>
              {#if row.completion.yes + row.completion.no === 0}<span>Host decision</span>{/if}
              <span>
                {row.rating?.yes}
                {row.rating?.yes === 1 ? 'like' : 'likes'} · {row.rating?.no}
                {row.rating?.no === 1 ? 'dislike' : 'dislikes'}
              </span>
            </div>
          {:else}<small>No vote</small>{/if}
        {:else if row.rating && ['done', 'nope'].includes(row.outcome)}
          <small>
            {row.rating.yes}
            {row.rating.yes === 1 ? 'like' : 'likes'} · {row.rating.no}
            {row.rating.no === 1 ? 'dislike' : 'dislikes'}
          </small>
        {/if}
      </li>
    {:else}
      <li>
        <p>
          {revealing
            ? 'No dares were shown this game. Sealed and discarded prompts stay private.'
            : filter !== 'all'
              ? 'No boxes match this filter.'
              : 'No boxes played.'}
          {#if !revealing && filter !== 'all'}<button
              class="text-button reset"
              onclick={() => {
                filter = 'all'
                page = 0
              }}
            >
              Show all boxes
            </button>{/if}
        </p>
      </li>
    {/each}
  </ol>
  {#if pages > 1}
    <div class="button-row">
      <button
        class="round-button"
        disabled={!page}
        aria-label="Previous entries"
        onclick={() => move(-1)}
      >
        <span style="rotate:180deg"><Icon name="arrow" /></span>
      </button>
      <b aria-live="polite">{page + 1} / {pages}</b>
      <button
        class="round-button"
        disabled={page + 1 >= pages}
        aria-label="More entries"
        onclick={() => move(1)}
      >
        <Icon name="arrow" />
      </button>
    </div>
  {/if}
</section>

<style>
  .filter,
  .play-log span {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .filter {
    margin-bottom: 3px;
  }
  .filter b {
    flex: none;
    white-space: nowrap;
  }
  .play-log {
    display: grid;
    gap: 5px;
    font-weight: 740;
    font-size: 0.93rem;
  }
  .play-log :global(svg) {
    color: var(--red-text);
  }
  .reset {
    color: var(--text);
  }
  .replay {
    display: grid;
    gap: 14px;
    text-align: left;
    scroll-margin-top: 18px;
  }
  ol {
    display: grid;
    gap: 16px;
    list-style: none;
    padding: 0;
  }
  li {
    display: grid;
    gap: 11px;
    min-width: 0;
    background: var(--sheet);
    border: var(--outline);
    box-shadow: 3px 4px var(--ink);
    border-radius: 17px;
    padding: 16px;
  }
  .meta,
  .credit,
  .effects,
  .effects b,
  .gold,
  .preset {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .meta,
  .effects {
    flex-wrap: wrap;
  }
  .meta {
    font-size: 0.93rem;
    font-weight: 730;
  }
  .gold,
  .plus,
  .outcome,
  .effects b,
  .preset {
    border-radius: 8px;
    padding: 3px 8px;
    color: var(--ink);
    background: var(--marigold);
  }
  .outcome,
  .credit > b {
    margin-left: auto;
    flex: none;
  }
  .credit span,
  .credit strong {
    min-width: 0;
  }
  .plus {
    background: var(--mint);
  }
  .effects b {
    background: #ffc8b7;
  }
  .preset {
    background: var(--cream);
    font-weight: 740;
  }
  .performance {
    padding-top: 10px;
    border-top: 2px dashed var(--rule);
  }
  .results {
    justify-content: space-between;
  }
  .prompt {
    font: 800 clamp(1.24rem, 3vw, 1.62rem)/1.13 var(--display);
    letter-spacing: -0.03em;
  }
  .credit {
    animation: credit 0.44s var(--spring);
  }
  small {
    font-size: 0.94rem;
  }
  @keyframes credit {
    from {
      opacity: 0;
      transform: translateY(10px) rotate(-2deg);
    }
  }
</style>
