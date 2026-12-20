<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import { audio } from '../../audio/engine'
  import Portrait from './Portrait.svelte'
  import Icon from './Icon.svelte'
  import Burst from './Burst.svelte'
  import Replay from './Replay.svelte'
  import { onMount } from 'svelte'
  // The ceremony is lazy. Progress, credits and results must also work on a
  // live peer connection if the static site becomes unreachable after joining.
  let Stage = $state.raw<typeof import('./AwardStage.svelte').default>()
  onMount(() => {
    void import('./AwardStage.svelte')
      .then((m) => (Stage = m.default))
      .catch(() => {
        /* Keep the compact presentation. */
      })
  })
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let index = $derived(v.awards.length - 1)
  let award = $derived(v.awards[index])
  let key = $derived(v.phase + '-' + index)
  let tab = $state('Scores')
  let tiePage = $state<Record<number, number>>({})
  const pageFor = (i: number) => tiePage[i] ?? 0
  function move(i: number, dir: number, event: MouseEvent) {
    const section = (event.currentTarget as HTMLButtonElement).closest('.sheet')
    tiePage[i] = Math.max(0, pageFor(i) + dir)
    section?.scrollIntoView({ block: 'start' })
  }
  let breakdown = $state(false)
  const writerPoints = $derived.by(() => {
    const totals = new Map<string, number>()
    for (const h of v.history)
      if (h.author) totals.set(h.author, (totals.get(h.author) ?? 0) + (h.bonus ?? 0))
    return totals
  })
  const credit = (id: string) => writerPoints.get(id) ?? 0
  let hold = $state(true)
  const players = $derived(new Map(v.players.map((p) => [p.id, p.name])))
  const prompts = $derived(new Map(v.history.map((h) => [h.box, h])))
  const champions = $derived(v.standings.filter((row) => row.rank === 1))
  function author(box: number) {
    const id = prompts.get(box)?.author
    return id ? 'Written by ' + players.get(id) : 'DarePop preset'
  }
  // A wall display cannot be scrolled. Cycle tied prompts one at a time
  // and groups of four people, independently from each phone's replay pages.
  let boxCount = $derived(game.passive ? 1 : 6)
  let peopleCount = $derived(game.passive ? 4 : 10)
  let pages = $derived(
    Math.max(
      Math.ceil((award?.boxes.length ?? 0) / boxCount),
      Math.ceil((award?.players.length ?? 0) / peopleCount),
    ),
  )
  $effect(() => {
    const count = pages
    if (!game.passive || count <= 1) return
    const i = index
    const timer = setInterval(() => (tiePage[i] = (pageFor(i) + 1) % count), 4800)
    return () => clearInterval(timer)
  })
  const units = [
    ['like', 'likes'],
    ['dislike', 'dislikes'],
    ['dare completed', 'dares completed'],
    ['writer like', 'writer likes'],
    ['skip', 'skips'],
    ['attack played', 'attacks played'],
  ]
  const absent = [
    'No dares received a like.',
    'No dares received a dislike.',
    'No completed dares this time.',
    'No player-written dare received a like.',
    'Nobody skipped a dare!',
    'No attacks this game.',
  ]
  $effect(() => {
    const curtain = key.startsWith('awards')
    hold = true
    audio.play(curtain ? 'drum' : key.startsWith('finished') ? 'trophy' : 'reveal')
    const timer = setTimeout(
      () => {
        hold = false
        if (curtain) audio.play('trophy')
      },
      curtain ? 700 : 400,
    )
    return () => clearTimeout(timer)
  })
</script>

{#snippet winners(i: number, a: (typeof v.awards)[number])}
  {#if a.value > 0}
    <div class={['winners', { grouped: game.passive && a.players.length > 1 }]}>
      {#each a.players.slice(pageFor(i) * peopleCount, (pageFor(i) + 1) * peopleCount) as id}
        <span><Portrait look={game.looks[id]} size={56} /><strong>{players.get(id)}</strong></span>
      {/each}
      {#each a.boxes.slice(pageFor(i) * boxCount, (pageFor(i) + 1) * boxCount) as box}
        <blockquote>
          <small>Box {box}</small>“{prompts.get(box)?.text}”
          {#if v.phase === 'finished'}<small>{author(box)}</small>{/if}
        </blockquote>
      {/each}
    </div>
    {#if game.passive && pages > 1}
      <small class="cycle">Shared award · {pageFor(i) + 1} of {pages}</small>
    {/if}
    {#if a.boxes.length > 6 && !game.passive}
      <div class="button-row tied">
        <button
          class="round-button"
          aria-label="Previous tied dares"
          disabled={!pageFor(i)}
          onclick={(e) => move(i, -1, e)}
        >
          <span style="rotate:180deg"><Icon name="arrow" /></span>
        </button>
        <b aria-live="polite">
          {pageFor(i) * 6 + 1}–{Math.min(a.boxes.length, pageFor(i) * 6 + 6)} of {a.boxes.length}
        </b>
        <button
          class="round-button"
          aria-label="More tied dares"
          disabled={pageFor(i) * 6 + 6 >= a.boxes.length}
          onclick={(e) => move(i, 1, e)}
        >
          <Icon name="arrow" />
        </button>
      </div>
    {/if}
    <b class="badge">
      {a.value}
      {units[i][a.value === 1 ? 0 : 1]}{a.players.length + a.boxes.length > 1 ? ' each' : ''}
    </b>
  {:else}
    <p>{absent[i]}</p>
  {/if}
{/snippet}
{#snippet proceed(label: string)}
  {#if game.canManage}
    <button
      data-advance
      class="yellow wide"
      disabled={hold || game.managing}
      onclick={() => game.admin({ type: 'next' })}
    >
      {label}<Icon name="arrow" />
    </button>
  {:else}<p class="hint" role="status">Waiting for the host…</p>{/if}
{/snippet}
<div class={['finale', { wall: game.passive }]}>
  {#if v.phase === 'awards' && award}
    {#key index}
      {#snippet prize()}
        <h2>{award.name}</h2>
        <div class="prize">{@render winners(index, award)}</div>
      {/snippet}
      {#if Stage}
        <Stage {index}>{@render prize()}</Stage>
      {:else}
        <section class="sheet compact" aria-live="polite">
          <span class="stamp"><Icon name="star" />Award {index + 1} of 6</span>
          <span class="medal"><Icon name="crown" /></span>
          {@render prize()}
          <Burst />
        </section>
      {/if}
    {/key}
    {@render proceed(index === 5 ? 'Reveal writers' : 'Next award')}
  {:else if v.phase === 'reveal'}
    <div class="intro">
      <span class="stamp"><Icon name="book" />The big reveal</span>
      <h2>Who wrote it?</h2>
    </div>
    <Replay {game} revealing />
    {@render proceed('Final scores')}
  {:else if v.phase === 'finished'}
    <div class="intro">
      {#if Stage}<Stage index={6} />{:else}<span class="medal"><Icon name="crown" /></span>{/if}
      <h2>Final scores</h2>
      {#if champions.length && tab === 'Scores'}
        <b class="badge">
          {champions.length === 1
            ? players.get(champions[0].id) + ' wins!'
            : champions.length + ' players share first place!'}
        </b>
      {/if}
      <Burst />
    </div>
    <nav class="button-row" aria-label="Game results">
      {#each ['Scores', 'Awards', 'Replay'] as t}
        <button
          aria-pressed={tab === t}
          class={t === tab ? 'mint' : 'secondary'}
          onclick={() => (tab = t)}
        >
          {t}
        </button>
      {/each}
    </nav>
    {#if tab === 'Scores'}
      <ol class="leaders" id="rankings">
        {#each v.standings as row}
          <li class={{ champion: row.rank === 1 }}>
            <b class="rank">
              {#if row.rank === 1}<Icon name="crown" />{/if}#{row.rank}
            </b>
            <Portrait look={game.looks[row.id]} size={44} />
            <span>
              <strong>{players.get(row.id)}</strong><small>
                {#if breakdown}
                  {row.score - credit(row.id)} from turns · +{credit(row.id)} from writing
                {:else}
                  {row.completed} done · {row.likes} writer {row.likes === 1 ? 'like' : 'likes'}
                {/if}
              </small>
            </span>
            <strong class="points">
              {row.score} <small>{Math.abs(row.score) === 1 ? 'pt' : 'pts'}</small>
            </strong>
          </li>
        {/each}
      </ol>
      <button
        class="text-button breakdown"
        aria-pressed={breakdown}
        aria-controls="rankings"
        onclick={() => (breakdown = !breakdown)}
      >
        {breakdown ? 'Show completions and likes' : 'Show point breakdown'}
      </button>
      <p class="hint">
        Scores include writer bonuses. Ties go to more dares completed, then more writer likes.
      </p>
    {:else if tab === 'Awards'}
      {#each v.awards as a, i}
        <div class="sheet recap">
          {#if Stage}<Stage index={i} />{:else}<span class="stamp">Award {i + 1}</span>{/if}
          <h3>{a.name}</h3>
          {@render winners(i, a)}
        </div>
      {/each}
    {:else}
      <Replay {game} />
    {/if}
    {#if game.canManage}
      <button
        class="yellow wide"
        disabled={hold || game.managing}
        onclick={() => game.admin({ type: 'playAgain' })}
      >
        Play again<Icon name="arrow" />
      </button>
    {:else}<p class="hint">Stay here for a rematch in this room.</p>{/if}
  {/if}
</div>

<style>
  .finale,
  .compact,
  .intro,
  .prize,
  .recap,
  .winners,
  .leaders {
    display: grid;
    gap: 16px;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
  }
  .finale {
    width: min(100%, 690px);
    margin: 24px auto;
    text-align: center;
    gap: 22px;
  }
  .compact,
  .intro,
  .prize,
  .recap,
  .winners {
    justify-items: center;
    position: relative;
  }
  .medal {
    display: grid;
    place-items: center;
    padding: 16px;
    border: var(--outline);
    border-radius: 50%;
    background: var(--marigold);
    color: var(--ink);
    box-shadow: var(--button-shadow);
  }
  .medal :global(svg) {
    width: 46px;
    height: 46px;
  }
  h2 {
    font: 800 clamp(2.2rem, 6vw, 3.9rem)/1 var(--display);
    letter-spacing: -0.055em;
  }
  .finale.wall {
    max-width: min(96%, 1300px);
    width: 100%;
    margin: 2vh auto 0;
    gap: 1.5vh;
  }
  .wall :global(section.stage),
  .wall .compact {
    gap: 1.4vh;
    padding: 2.6vh 3vw;
    min-height: 67vh;
    align-content: center;
  }
  .wall :global(section.stage .cup) {
    width: min(20vh, 180px);
  }
  .wall .prize {
    gap: 1.7vh;
    width: 100%;
  }
  .wall .winners {
    width: 100%;
    gap: 1.5vh;
  }
  .wall .winners.grouped {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
  }
  .wall .winners.grouped span:last-child:nth-child(odd) {
    grid-column: 1/-1;
  }
  .wall .winners span {
    font-size: clamp(1.2rem, min(2vw, 3.9vh), 2rem);
  }
  .wall .winners span :global(.portrait) {
    width: min(7vh, 56px) !important;
  }
  .wall .winners blockquote {
    font-size: clamp(1.35rem, min(2.5vw, 4.5vh), 2.9rem);
    text-wrap: balance;
  }
  .wall .cycle {
    font-size: clamp(1rem, 2.4vh, 1.55rem);
    font-weight: 800;
    color: var(--secondary);
  }
  .wall .badge {
    font-size: clamp(1rem, 3vh, 1.75rem);
  }
  .prize {
    animation: rise 0.4s 0.6s var(--spring) both;
  }
  .intro :global(.confetti) {
    pointer-events: none;
  }
  .winners span {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 12px;
    max-width: 100%;
    margin: auto;
  }
  .winners,
  blockquote {
    font: 800 clamp(1.35rem, 4vw, 1.9rem)/1.12 var(--display);
    letter-spacing: -0.03em;
  }
  blockquote {
    margin: 0;
    display: grid;
    gap: 5px;
  }
  small {
    font: 700 0.92rem/1.35 var(--body);
    letter-spacing: 0;
  }
  .badge {
    color: var(--ink);
    background: var(--mint);
    border: 2px solid var(--ink);
    padding: 5px 14px;
    border-radius: 15px;
    rotate: -2deg;
  }
  nav.button-row {
    gap: 8px;
  }
  nav button {
    flex: 1;
    padding-inline: 6px;
    font-size: 1.04rem;
  }
  .tied.button-row {
    gap: 10px;
    font-size: 0.95rem;
  }
  .breakdown {
    justify-self: center;
    color: var(--text);
  }
  .leaders {
    list-style: none;
    text-align: left;
    padding: 0;
    margin: 0;
  }
  .leaders li {
    display: flex;
    align-items: center;
    gap: 12px;
    border: var(--outline);
    background: var(--sheet);
    box-shadow: var(--button-shadow);
    padding: 13px;
    border-radius: 17px;
  }
  .leaders li.champion {
    background: var(--marigold);
    color: var(--ink);
  }
  .leaders span,
  .rank,
  .points {
    display: grid;
  }
  .leaders span {
    min-width: 0;
  }
  .leaders strong,
  .rank {
    font: 800 1.45rem/1.12 var(--display);
    letter-spacing: -0.035em;
  }
  .rank,
  .points {
    justify-items: center;
    flex-shrink: 0;
  }
  .points {
    margin-left: auto;
  }
  .leaders strong.points {
    font-size: 1.95rem;
  }
  @media (max-width: 480px) {
    .leaders li {
      gap: 8px;
      padding: 10px;
    }
    .leaders strong,
    .rank {
      font-size: 1.2rem;
    }
    .leaders small {
      font-size: 0.84rem;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(20px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .prize {
      animation: none;
    }
  }
</style>
