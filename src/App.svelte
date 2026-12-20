<script lang="ts">
  import { tick, onDestroy } from 'svelte'
  import { loadPractice, savePractice, storageKey } from './checkpoint'
  import Face from './ui/shared/Face.svelte'
  import Gift from './ui/shared/Gift.svelte'
  import Star from './ui/shared/Star.svelte'
  import { practice, seats, apply, select, ballot, advance, nextVoter } from './practice'
  import { snapshot } from './core/snapshots'
  import type { Room } from './core/types'

  function resume() {
    try {
      return loadPractice(sessionStorage.getItem(storageKey))
    } catch {
      return null
    }
  }
  const saved = resume()
  let seed = saved?.seed ?? 7
  let room = $state.raw(saved?.room ?? practice(seed))
  let waiting = $state(false)
  let unlock: ReturnType<typeof setTimeout>
  onDestroy(() => clearTimeout(unlock))
  function restart() {
    seed = crypto.getRandomValues(new Uint32Array(1))[0]
    update(practice(seed))
  }
  let view = $derived(snapshot(room))
  let active = $derived(seats.find((seat) => seat.id === view.performer)!)
  let last = $derived(view.history.at(-1))
  let winners = $derived(
    view.standings.filter((p) => p.rank === 1).map((p) => seats.find((s) => s.id === p.id)!.name),
  )
  let completion = $derived(view.phase === 'completion')
  let voter = $derived(seats.find((p) => p.id === nextVoter(room)))
  let voting = $derived(completion || view.phase === 'rating')
  let spotlight = $derived(
    view.phase === 'finished' ? seats.find((s) => s.name === winners[0])! : voting ? voter! : active,
  )
  let position = $derived(completion ? view.tally.yes + view.tally.no + 1 : room.turn.rated.length + 1)
  let modal: HTMLDialogElement
  let board: HTMLElement
  function needsGuide() {
    try {
      return localStorage.getItem('darepop:guide') !== 'read'
    } catch {
      return true
    }
  }
  let first = $state(needsGuide())
  let pickLater = $state(0)
  let resetting = $state(false)

  async function update(s: Room) {
    // The controls can change owner in place. Ignore accidental second taps during handoff.
    clearTimeout(unlock)
    waiting = true
    unlock = setTimeout(() => {
      waiting = false
    }, 430)
    room = s
    try {
      sessionStorage.setItem(storageKey, savePractice(seed, s))
    } catch {
      /* Storage is optional, including when content opens in a private browser. */
    }
    await tick()
    board.focus({ preventScroll: true })
    board.scrollIntoView({ block: 'nearest' })
  }
  function discard() {
    update(apply(room, { type: 'flag', actor: voting ? voter!.id : active.id }))
  }
  function choose(id: number) {
    if (first) {
      pickLater = id
      resetting = false
      modal.showModal()
    } else update(select(room, id))
  }
  function confirm() {
    modal.close()
    if (resetting) restart()
    else {
      try {
        localStorage.setItem('darepop:guide', 'read')
      } catch {
        /* Play still works when the browser disables storage. */
      }
      first = false
      if (pickLater) update(select(room, pickLater))
    }
    pickLater = 0
  }
  function help(reset = false) {
    pickLater = 0
    resetting = reset
    modal.showModal()
  }
</script>

<div class="page">
  <header>
    <div class="brand" aria-label="DarePop!"><span>Dare</span><span>Pop!</span><i><Star /></i></div>
    <div class="practice">Local practice</div>
    <nav aria-label="Practice controls">
      <button class="rules" onclick={() => help()}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.3"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9.7" /><path
            d="M9.4 9q0-2.3 2.6-2.3c3.4 0 3.5 3.7 1 5q-1 .6-1 1.6m0 3.6v.1"
          />
        </svg>
        How to play
      </button>
      <button class="reset" onclick={() => help(true)} aria-label="Restart practice">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 10a8 8 0 1 1 1.8 7M4 3v7h7" />
        </svg>
      </button>
    </nav>
  </header>

  <div class="layout">
    <section class="turn" aria-live="polite" aria-atomic="true">
      <div class="mascot">
        <div class="sun"></div>
        <i class="star a"><Star /></i><i class="star b"><Star /></i>
        <svg
          class="doodle"
          viewBox="0 0 60 50"
          fill="none"
          stroke="var(--text)"
          stroke-width="5.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M9 37l21 4M20 14l17 14M43 5l5 15" />
        </svg>
        {#key spotlight.id}<div class="face"><Face kind={spotlight.avatar} /></div>{/key}
      </div>
      <div class="turn-text">
        <div class="round">Round {view.round} <span>/</span> 2</div>
        <h1>
          {#if view.phase === 'finished'}All done!{:else if voting}Pass to <em>
              {spotlight.name}
            </em>{:else}{active.name}’s <em>turn!</em>{/if}
        </h1>
      </div>
    </section>

    <section class="board" tabindex="-1" bind:this={board} aria-label="Practice board">
      {#if view.phase === 'pick'}
        <div class="headline">
          <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 20h22M16 5l13 8m-13 22 13-8" /></svg>
          <h2>Pick a box!</h2>
          <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 20h22M16 5l13 8m-13 22 13-8" /></svg>
        </div>
        <div class="gifts">
          {#each [1, 2, 3, 4, 5, 6] as n}
            {#if view.deck.some((b) => b.id === n)}
              <button
                class="gift-button"
                disabled={waiting}
                aria-label={'Open box ' + n}
                onclick={() => choose(n)}
              >
                <Gift number={n} />
              </button>
            {:else}
              <div class="used" aria-label={'Box ' + n + ' opened'}>{n}</div>
            {/if}
          {/each}
        </div>
      {:else}
        <div class="panel" aria-live="polite">
          {#if view.phase === 'perform'}
            <p class="tag">Box {view.selected?.id} • Your dare</p>
            <h2>{view.dare}</h2>
            <div class="actions">
              <button
                disabled={waiting}
                onclick={() => update(apply(room, { type: 'skip', actor: active.id }))}
              >
                Skip {view.players.find((p) => p.id === active.id)?.skips ? '(−1)' : '(free)'}
              </button>
              <button
                class="primary"
                disabled={waiting}
                onclick={() => update(apply(room, { type: 'finish', actor: active.id }))}
              >
                Vote now
              </button>
            </div>
          {:else if view.phase === 'completion' || view.phase === 'rating'}
            <p class="tag vote-label">
              {voter?.name} · {completion ? 'Vote' : 'Private rating'}
              {position} of {completion ? 2 : 3}
            </p>
            <h2>{completion ? 'Did ' + active.name + ' do it?' : 'Did you like this dare?'}</h2>
            <p class="prompt">{view.dare}</p>
            <div class="actions ballots">
              <button disabled={waiting} onclick={() => update(ballot(room, false))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
                {completion ? 'Nope' : 'Dislike'}
              </button>
              <button class="primary" disabled={waiting} onclick={() => update(ballot(room, true))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5 11-11" /></svg>
                {completion ? 'Done!' : 'Like'}
              </button>
            </div>
            {#if completion}<div class="tally">
                <span>{view.tally.yes} Done</span><span>{view.tally.no} Nope</span>
              </div>
            {:else}<p class="quiet">Only the group total is saved.</p>{/if}
          {:else if view.phase === 'result' && last}
            <p class="tag">Box {last.box} • {active.name}</p>
            <h2>
              {last.outcome === 'done'
                ? 'Nailed it! +2'
                : last.outcome === 'nope'
                  ? 'Close one!'
                  : last.outcome === 'flagged'
                    ? 'Dare discarded'
                    : last.points
                      ? 'Skipped. −1'
                      : 'Free skip!'}
            </h2>
            {#if last.outcome === 'done' || last.outcome === 'nope'}
              <p>{last.completion.yes} Done · {last.completion.no} Nope</p>
            {/if}
            <button disabled={waiting} class="primary" onclick={() => update(advance(room))}>
              {view.turn === 6 ? 'Final scores' : 'Next turn'}
            </button>
          {:else if view.phase === 'finished'}
            <p class="tag">Final scores</p>
            <h2>{winners.join(' & ')} {winners.length > 1 ? 'tie' : 'wins'}!</h2>
            <ol class="results" aria-label="Final standings">
              {#each view.standings as row}
                {@render rankRow(row.id, row.rank, row.score)}
              {/each}
            </ol>
            <button class="primary" disabled={waiting} onclick={restart}> Play again </button>
          {/if}
          {#if voting || view.phase === 'perform'}
            <button class="flag" disabled={waiting} onclick={discard}>Uncomfortable? Discard</button>
          {/if}
        </div>
      {/if}
    </section>

    {#if view.phase !== 'finished'}
      <section class="scores" aria-label="Scoreboard">
        <h3>Scores</h3>
        {#each seats as seat}
          <div class={['seat', { current: seat.id === spotlight.id }]}>
            <div class="tiny"><Face kind={seat.avatar} /></div>
            <span>{seat.name}</span>
            <strong>{view.players.find((p) => p.id === seat.id)?.score}</strong>
          </div>
        {/each}
      </section>
    {/if}
  </div>
</div>

{#snippet rankRow(id: string, rank: number, points: number)}
  <li class={rank === 1 ? 'winner' : ''}>
    <strong>#{rank}</strong>
    <div class="tiny"><Face kind={seats.find((s) => s.id === id)!.avatar} /></div>
    <span>{seats.find((s) => s.id === id)?.name}</span>
    <strong>{points} {points === 1 ? 'pt' : 'pts'}</strong>
  </li>
{/snippet}

<dialog bind:this={modal} aria-labelledby="guide">
  <h2 id="guide">{resetting ? 'Start over?' : 'Play it safe!'}</h2>
  {#if resetting}
    <p>This clears your practice scores and deals six fresh dares.</p>
  {:else}
    <p>
      Keep dares safe, legal and respectful. Stay seated on buses and give people around you space.
      Anyone can say no.
    </p>
    <p>
      Share one device between three seats. Each player gets two turns. Pick a box and try the dare. Skip
      once for free, then pay one point per skip. Discard anything uncomfortable for free.
    </p>
    <p>
      Pass the device for votes. A majority or tie earns two points. Then everyone rates the dare. In
      practice, all dares are presets and the clock waits for you.
    </p>
  {/if}
  <div class="actions">
    <button onclick={() => modal.close()}>Back</button>
    <button class="primary" onclick={confirm}>
      {resetting ? 'Restart' : pickLater ? 'Open box ' + pickLater : 'Got it'}
    </button>
  </div>
</dialog>

<style>
  .face,
  .panel {
    animation: arrive var(--pop) var(--spring);
  }
  @keyframes arrive {
    from {
      opacity: 0;
      translate: 0 6px;
      scale: 0.97;
    }
    to {
      opacity: 1;
      translate: 0 0;
      scale: 1;
    }
  }
  .panel .prompt {
    max-width: 32ch;
    text-wrap: pretty;
  }
  .panel p.quiet {
    font-size: 1rem;
    color: var(--secondary);
  }
  .ballots svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 3.3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ballots button {
    font-size: 1.1rem;
    min-width: 130px;
    min-height: 58px;
  }
  .ballots button:first-child {
    background: #ff9685;
  }
  .ballots button:disabled {
    opacity: 0.64;
  }
  .vote-label {
    color: var(--ink);
    background: var(--marigold);
    padding: 5px 12px;
    border-radius: 6px;
    transform: rotate(-2deg);
  }
  .tally {
    display: flex;
    gap: 24px;
    font-weight: 800;
  }
  .tally span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .tally span::before {
    content: '';
    width: 11px;
    height: 11px;
    background: var(--mint);
    border: 2px solid var(--ink);
    border-radius: 50%;
  }
  .tally span + span::before {
    background: var(--tomato);
  }
  .results {
    padding: 0;
    width: min(100%, 390px);
    font-weight: 800;
    font-size: var(--lead);
  }
  .results li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border: 2px solid transparent;
  }
  .results li.winner {
    border-color: var(--ink);
    border-radius: 15px;
    background: var(--marigold);
    color: var(--ink);
  }
  .results strong:last-child {
    margin-left: auto;
  }
  .results .tiny {
    width: 38px;
  }
  .board {
    scroll-margin-block: 16px;
  }
  .board .panel > * {
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  .results li {
    flex-wrap: wrap;
  }
  .headline h2 {
    min-width: 0;
    overflow-wrap: anywhere;
    text-align: center;
  }
  .turn-text,
  .turn {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .seat span {
    overflow-wrap: anywhere;
  }
  .panel button {
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  header {
    flex-wrap: wrap;
  }
  .tag.vote-label {
    text-wrap: balance;
  }
  .page {
    width: min(1200px, 92%);
    margin: auto;
    padding: clamp(22px, 4vh, 54px) 0 var(--safe-bottom);
  }
  header,
  nav,
  .turn,
  .scores,
  .seat,
  .headline,
  .actions,
  .panel {
    display: flex;
    align-items: center;
  }
  header {
    gap: 36px;
    min-height: 70px;
    padding: 0 0 24px;
    border-bottom: 2px dashed var(--rule);
  }
  .brand {
    position: relative;
    font: 800 clamp(2.2rem, 4vw, 3.65rem)/0.95 var(--display);
    letter-spacing: -0.085em;
    transform: rotate(-5deg);
    color: #fffcf0;
    paint-order: stroke fill;
    -webkit-text-stroke: 5px var(--ink);
    text-shadow: 1px 4px 0 var(--ink);
    white-space: nowrap;
  }
  .brand span + span {
    color: var(--tomato);
  }
  .brand i {
    position: absolute;
    right: -0.36em;
    top: -0.08em;
    width: 0.38em;
    height: 0.38em;
    color: var(--marigold);
  }
  .practice,
  .round,
  .tag {
    text-transform: uppercase;
    font-weight: 900;
    letter-spacing: 0.09em;
    font-size: var(--small);
  }
  .practice {
    color: var(--secondary);
    letter-spacing: 0.07em;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .practice:before {
    content: '';
    height: 9px;
    width: 9px;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: var(--mint);
  }
  nav {
    margin-left: auto;
    gap: 14px;
  }
  .reset {
    padding: 0;
    background: var(--marigold);
  }
  .rules {
    background: var(--sheet);
    color: var(--text);
  }
  .layout {
    display: grid;
    grid-template-columns: 36% minmax(0, 1fr);
    gap: 0 4%;
    align-items: center;
    padding-top: clamp(26px, 6vh, 72px);
  }
  .turn {
    flex-direction: column;
    gap: 18px;
    text-align: center;
    padding: 10px 0 26px;
  }
  .mascot {
    position: relative;
    width: min(72%, 29vh, 270px);
    aspect-ratio: 1;
    isolation: isolate;
  }
  .sun {
    position: absolute;
    inset: 0;
    background: var(--marigold);
    transform: rotate(-8deg);
    clip-path: polygon(
      50% 0,
      58% 11%,
      71% 3%,
      73% 18%,
      87% 14%,
      85% 30%,
      99% 32%,
      91% 45%,
      100% 55%,
      88% 61%,
      94% 76%,
      79% 76%,
      79% 91%,
      65% 87%,
      58% 100%,
      48% 90%,
      35% 99%,
      31% 86%,
      16% 90%,
      17% 75%,
      2% 73%,
      10% 60%,
      0 52%,
      10% 44%,
      1% 31%,
      17% 29%,
      13% 14%,
      27% 17%,
      30% 3%,
      42% 11%
    );
  }
  .star,
  .doodle {
    position: absolute;
  }
  .a {
    width: 18%;
    height: 18%;
    right: -6%;
    top: 6%;
    color: var(--mint);
    transform: rotate(12deg);
  }
  .b {
    width: 14%;
    height: 14%;
    left: -4%;
    bottom: 10%;
    color: var(--tomato);
  }
  .doodle {
    width: 23%;
    left: -4%;
    top: 4%;
    transform: rotate(8deg);
  }
  .face {
    position: absolute;
    inset: 9%;
    transform: rotate(-8deg);
    filter: drop-shadow(1px 4px 0 #231f20);
  }
  .round {
    display: inline-block;
    background: var(--ink);
    color: var(--cream);
    padding: 5px 15px;
    border-radius: 7px;
    transform: rotate(-3deg);
  }
  .round span {
    color: var(--marigold);
  }
  h1 {
    margin: 14px 0 0;
    font-size: clamp(2.3rem, 5vw, 4.25rem);
    letter-spacing: -0.07em;
  }
  em {
    font-style: normal;
    color: var(--red-text);
  }
  .board {
    border: var(--outline);
    background: var(--sheet);
    border-radius: var(--radius);
    box-shadow: var(--hard-shadow);
    padding: clamp(22px, 3.3vw, 52px);
    outline: 0;
    position: relative;
  }
  .headline {
    gap: 14px;
    justify-content: center;
    margin-bottom: clamp(16px, 2.4vw, 32px);
  }
  .headline svg {
    width: clamp(22px, 3.5vw, 44px);
    stroke: var(--tomato);
    stroke-width: 4.5;
    stroke-linecap: round;
  }
  .headline svg:last-child {
    transform: scaleX(-1);
  }
  .gifts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(12px, 2.6vw, 40px) 4%;
    justify-items: center;
    align-items: center;
  }
  .gift-button {
    width: 100%;
    max-width: 192px;
    aspect-ratio: 186/174;
    background: none;
    border: 0;
    padding: 0;
    box-shadow: none;
    border-radius: 12%;
  }
  .gift-button:nth-child(3n + 1) {
    rotate: -5deg;
  }
  .gift-button:nth-child(3n + 2) {
    rotate: 3deg;
  }
  .gift-button:nth-child(3n) {
    rotate: -2deg;
  }
  .gift-button:nth-child(4) {
    rotate: 4deg;
  }
  .gift-button:nth-child(5) {
    rotate: -3deg;
  }
  .gift-button:nth-child(6) {
    rotate: 5deg;
  }
  .used {
    display: grid;
    place-items: center;
    width: 100%;
    max-width: 192px;
    aspect-ratio: 186/174;
    color: var(--secondary);
    font: 800 2rem var(--display);
  }
  .used:before {
    content: '';
    width: 1.8em;
    height: 1.8em;
    position: absolute;
    border: 2px dashed var(--rule);
    border-radius: 50%;
  }
  .scores {
    flex-wrap: wrap;
    grid-column: 1/-1;
    gap: 3%;
    margin-top: clamp(34px, 6.2vh, 70px);
    padding: 24px 0 10px;
    border-top: 2px dashed var(--rule);
  }
  .scores h3 {
    font-size: clamp(1.45rem, 2.5vw, 2rem);
    padding-right: 2%;
  }
  .seat {
    flex: 1;
    gap: 12px;
    border: 2.5px solid transparent;
    border-radius: 100px;
    padding: 6px 20px 6px 10px;
    font-size: var(--lead);
    font-weight: 800;
  }
  .current {
    background: var(--marigold);
    border-color: var(--ink);
    box-shadow: var(--button-shadow);
    color: var(--ink);
  }
  .tiny {
    width: 48px;
    flex-shrink: 0;
  }
  .seat strong {
    margin-left: auto;
    font: 800 1.6rem var(--display);
  }
  .panel {
    min-height: clamp(330px, 34vw, 450px);
    flex-direction: column;
    justify-content: center;
    text-align: center;
    gap: 24px;
  }
  .panel p:not(.tag) {
    font-size: var(--lead);
  }
  .panel h2 {
    font-size: clamp(1.7rem, 3.2vw, 2.9rem);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .tag {
    color: var(--red-text);
  }
  .actions {
    gap: 16px;
    justify-content: center;
    flex-wrap: wrap;
  }
  .primary {
    background: var(--mint);
  }
  .flag {
    background: none;
    border: 0;
    color: var(--secondary);
    box-shadow: none;
    text-decoration: underline;
    text-underline-offset: 3px;
    font-size: 0.95rem;
  }
  dialog {
    width: min(480px, 92%);
    color: var(--text);
    background: var(--sheet);
    padding: clamp(18px, 4vw, 34px);
    border: var(--outline);
    border-radius: var(--radius);
    box-shadow: var(--hard-shadow);
  }
  dialog h2 {
    font-size: 2.2rem;
  }
  dialog p {
    margin: 16px 0;
  }
  dialog::backdrop {
    background: #231f2077;
  }
  @media (min-width: 731px) and (max-height: 910px) {
    .face,
    .panel {
      animation: arrive var(--pop) var(--spring);
    }
    @keyframes arrive {
      from {
        opacity: 0;
        translate: 0 6px;
        scale: 0.97;
      }
      to {
        opacity: 1;
        translate: 0 0;
        scale: 1;
      }
    }
    .panel .prompt {
      max-width: 32ch;
      text-wrap: pretty;
    }
    .panel p.quiet {
      font-size: 1rem;
      color: var(--secondary);
    }
    .ballots svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 3.3;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ballots button {
      font-size: 1.1rem;
      min-width: 130px;
      min-height: 58px;
    }
    .ballots button:first-child {
      background: #ff9685;
    }
    .ballots button:disabled {
      opacity: 0.64;
    }
    .vote-label {
      color: var(--ink);
      background: var(--marigold);
      padding: 5px 12px;
      border-radius: 6px;
      transform: rotate(-2deg);
    }
    .tally {
      display: flex;
      gap: 24px;
      font-weight: 800;
    }
    .tally span {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    .tally span::before {
      content: '';
      width: 11px;
      height: 11px;
      background: var(--mint);
      border: 2px solid var(--ink);
      border-radius: 50%;
    }
    .tally span + span::before {
      background: var(--tomato);
    }
    .results {
      padding: 0;
      width: min(100%, 390px);
      font-weight: 800;
      font-size: var(--lead);
    }
    .results li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 12px;
      border: 2px solid transparent;
    }
    .results li.winner {
      border-color: var(--ink);
      border-radius: 15px;
      background: var(--marigold);
      color: var(--ink);
    }
    .results strong:last-child {
      margin-left: auto;
    }
    .results .tiny {
      width: 38px;
    }
    .board {
      scroll-margin-block: 16px;
    }
    .board .panel > * {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    .results li {
      flex-wrap: wrap;
    }
    .headline h2 {
      min-width: 0;
      overflow-wrap: anywhere;
      text-align: center;
    }
    .turn-text,
    .turn {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .seat span {
      overflow-wrap: anywhere;
    }
    .panel button {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    header {
      flex-wrap: wrap;
    }
    .tag.vote-label {
      text-wrap: balance;
    }
    .page {
      padding-top: 24px;
    }
    header {
      padding-bottom: 14px;
      min-height: 60px;
    }
    .layout {
      padding-top: clamp(20px, 4vh, 36px);
    }
    .scores {
      margin-top: clamp(22px, 4vh, 36px);
      padding: 16px 0 0;
    }
    .board {
      padding-block: clamp(20px, 3.5vh, 32px);
    }
    .headline {
      margin-bottom: 2vh;
    }
    .gifts {
      row-gap: 2vh;
    }
    .gift-button,
    .used {
      max-width: min(192px, 22vh);
    }
    .panel {
      min-height: 45vh;
    }
  }
  @media (max-width: 900px) {
    .seat {
      gap: 6px;
      padding: 5px 13px 5px 6px;
    }
    .tiny {
      width: 40px;
    }
    .layout {
      grid-template-columns: 34% 62%;
    }
    .practice {
      font-size: 0.75rem;
    }
    .turn h1 {
      max-width: 5em;
    }
  }
  @media (max-width: 730px) {
    .face,
    .panel {
      animation: arrive var(--pop) var(--spring);
    }
    @keyframes arrive {
      from {
        opacity: 0;
        translate: 0 6px;
        scale: 0.97;
      }
      to {
        opacity: 1;
        translate: 0 0;
        scale: 1;
      }
    }
    .panel .prompt {
      max-width: 32ch;
      text-wrap: pretty;
    }
    .panel p.quiet {
      font-size: 1rem;
      color: var(--secondary);
    }
    .ballots svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 3.3;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ballots button {
      font-size: 1.1rem;
      min-width: 130px;
      min-height: 58px;
    }
    .ballots button:first-child {
      background: #ff9685;
    }
    .ballots button:disabled {
      opacity: 0.64;
    }
    .vote-label {
      color: var(--ink);
      background: var(--marigold);
      padding: 5px 12px;
      border-radius: 6px;
      transform: rotate(-2deg);
    }
    .tally {
      display: flex;
      gap: 24px;
      font-weight: 800;
    }
    .tally span {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    .tally span::before {
      content: '';
      width: 11px;
      height: 11px;
      background: var(--mint);
      border: 2px solid var(--ink);
      border-radius: 50%;
    }
    .tally span + span::before {
      background: var(--tomato);
    }
    .results {
      padding: 0;
      width: min(100%, 390px);
      font-weight: 800;
      font-size: var(--lead);
    }
    .results li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 12px;
      border: 2px solid transparent;
    }
    .results li.winner {
      border-color: var(--ink);
      border-radius: 15px;
      background: var(--marigold);
      color: var(--ink);
    }
    .results strong:last-child {
      margin-left: auto;
    }
    .results .tiny {
      width: 38px;
    }
    .board {
      scroll-margin-block: 16px;
    }
    .board .panel > * {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    .results li {
      flex-wrap: wrap;
    }
    .headline h2 {
      min-width: 0;
      overflow-wrap: anywhere;
      text-align: center;
    }
    .turn-text,
    .turn {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .seat span {
      overflow-wrap: anywhere;
    }
    .panel button {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    header {
      flex-wrap: wrap;
    }
    .tag.vote-label {
      text-wrap: balance;
    }
    .page {
      width: min(92%, 510px);
      padding-top: max(22px, env(safe-area-inset-top));
    }
    header {
      gap: 8px;
      padding-bottom: 16px;
      flex-wrap: wrap;
    }
    nav {
      gap: 9px;
    }
    nav button {
      font-size: 0.875rem;
      min-height: 44px;
      min-width: 44px;
    }
    .rules {
      border: none;
      box-shadow: none;
      background: none;
      padding: 0 6px;
      gap: 5px;
    }
    .practice {
      order: 3;
      width: 100%;
      font-size: 0.72rem;
      margin-top: 6px;
      gap: 6px;
    }
    .practice:before {
      width: 7px;
      height: 7px;
    }
    .layout {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      padding-top: 0;
    }
    .turn {
      flex-direction: row;
      justify-content: center;
      text-align: left;
      padding: 20px 0;
      gap: 6%;
    }
    .mascot {
      width: 26%;
    }
    .turn h1 {
      font-size: clamp(1.95rem, 9.3vw, 3.4rem);
      max-width: none;
      margin-top: 6px;
    }
    .round,
    .tag {
      font-size: 0.78rem;
    }
    .round {
      padding: 3px 10px;
    }
    .board {
      margin-right: 4px;
      padding: 24px 12px 17px;
      border-radius: 21px;
      box-shadow: 4px 5px var(--ink);
    }
    .headline {
      gap: 9px;
    }
    .headline h2 {
      font-size: clamp(1.9rem, 8vw, 2.45rem);
    }
    .headline svg {
      width: 27px;
    }
    .gifts {
      gap: 20px 2%;
    }
    .scores {
      margin-top: 30px;
      padding-top: 15px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.7rem), 1fr));
      gap: 12px 2%;
    }
    .scores {
      container-type: inline-size;
    }
    .scores h3 {
      grid-column: 1/-1;
      font-size: 1.35rem;
    }
    .seat {
      font-size: 1rem;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 2px 5px;
      padding: 4px 8px 7px;
      border-radius: 16px;
    }
    .tiny {
      grid-column: 1/-1;
      justify-self: center;
      width: 42px;
    }
    .seat strong {
      font-size: 1.25rem;
    }
    .panel {
      min-height: 280px;
      gap: 16px;
    }
    .panel button {
      padding-inline: 13px;
    }
    .ballots button {
      min-width: min(120px, 35vw);
      min-height: 52px;
      gap: 4px;
    }
    .panel .prompt {
      font-size: 1rem;
    }
    .panel:has(.ballots) {
      gap: 13px;
    }
    .turn-text {
      min-width: 0;
    }
    .turn h1 {
      overflow-wrap: anywhere;
    }
    .mascot {
      flex-shrink: 0;
    }
    .actions {
      gap: 12px;
    }
  }
  @media (max-width: 730px) and (max-height: 750px) {
    .face,
    .panel {
      animation: arrive var(--pop) var(--spring);
    }
    @keyframes arrive {
      from {
        opacity: 0;
        translate: 0 6px;
        scale: 0.97;
      }
      to {
        opacity: 1;
        translate: 0 0;
        scale: 1;
      }
    }
    .panel .prompt {
      max-width: 32ch;
      text-wrap: pretty;
    }
    .panel p.quiet {
      font-size: 1rem;
      color: var(--secondary);
    }
    .ballots svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 3.3;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .ballots button {
      font-size: 1.1rem;
      min-width: 130px;
      min-height: 58px;
    }
    .ballots button:first-child {
      background: #ff9685;
    }
    .ballots button:disabled {
      opacity: 0.64;
    }
    .vote-label {
      color: var(--ink);
      background: var(--marigold);
      padding: 5px 12px;
      border-radius: 6px;
      transform: rotate(-2deg);
    }
    .tally {
      display: flex;
      gap: 24px;
      font-weight: 800;
    }
    .tally span {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    .tally span::before {
      content: '';
      width: 11px;
      height: 11px;
      background: var(--mint);
      border: 2px solid var(--ink);
      border-radius: 50%;
    }
    .tally span + span::before {
      background: var(--tomato);
    }
    .results {
      padding: 0;
      width: min(100%, 390px);
      font-weight: 800;
      font-size: var(--lead);
    }
    .results li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 12px;
      border: 2px solid transparent;
    }
    .results li.winner {
      border-color: var(--ink);
      border-radius: 15px;
      background: var(--marigold);
      color: var(--ink);
    }
    .results strong:last-child {
      margin-left: auto;
    }
    .results .tiny {
      width: 38px;
    }
    .board {
      scroll-margin-block: 16px;
    }
    .board .panel > * {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    .results li {
      flex-wrap: wrap;
    }
    .headline h2 {
      min-width: 0;
      overflow-wrap: anywhere;
      text-align: center;
    }
    .turn-text,
    .turn {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .seat span {
      overflow-wrap: anywhere;
    }
    .panel button {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    header {
      flex-wrap: wrap;
    }
    .tag.vote-label {
      text-wrap: balance;
    }
    .page {
      padding-top: 16px;
    }
    .practice {
      margin-top: 0;
    }
    .turn {
      padding: 12px 0;
    }
    .mascot {
      width: 21%;
    }
    .scores {
      margin-top: 20px;
      padding-top: 10px;
      gap: 6px;
    }
    .gifts {
      row-gap: 12px;
    }
  }
  @container (width < 17.5rem) {
    .scores .seat {
      display: flex;
      gap: 6px;
      padding: 4px 10px;
    }
    .scores .seat .tiny {
      width: 34px;
    }
    .scores .seat strong {
      margin-left: auto;
    }
  }
  @media (max-width: 730px) and (max-aspect-ratio: 1/1) {
    .page {
      padding-inline: max(0px, env(safe-area-inset-left));
    }
  }
  @media (max-height: 510px) and (orientation: landscape) {
    .page {
      padding-top: max(10px, env(safe-area-inset-top));
      width: min(94%, calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right) - 24px));
    }
    .layout {
      display: grid;
      grid-template-columns: 31% minmax(0, 1fr);
      padding-top: 12px;
    }
    .turn {
      flex-direction: column;
      gap: 10px;
      text-align: center;
    }
    .mascot {
      width: min(90px, 22vh);
    }
    .turn h1 {
      font-size: 1.9rem;
      max-width: 6em;
    }
    .round {
      font-size: 0.75rem;
    }
    .gifts {
      gap: 6px;
    }
    .gift-button,
    .used {
      max-width: 26vh;
    }
    .board {
      padding: 12px 10px 8px;
    }
    .headline {
      margin-bottom: 6px;
    }
    .headline h2 {
      font-size: 1.7rem;
    }
    .headline svg {
      width: 22px;
    }
    .panel {
      min-height: 44vh;
      gap: 12px;
    }
    .panel h2 {
      font-size: 1.4rem;
    }
    .panel p:not(.tag) {
      font-size: 1rem;
    }
    header {
      min-height: 44px;
      padding-bottom: 8px;
      gap: 16px;
    }
    .brand {
      font-size: 2rem;
    }
    .practice {
      display: none;
    }
    .scores {
      margin-top: 18px;
      padding-top: 10px;
    }
  }
  @media (max-width: 370px) {
    .rules svg {
      display: none;
    }
    .brand {
      font-size: 1.85rem;
    }
    .seat {
      padding-inline: 4px;
      font-size: 0.9rem;
    }
    .panel button {
      padding-inline: 10px;
    }
  }
</style>
