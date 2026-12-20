<script lang="ts">
  import { onMount } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import { games, type Attempt } from '../../core/bonus'
  import { powers } from '../../data/powerups'
  import { audio } from '../../audio/engine'
  import Icon from '../online/Icon.svelte'
  import Burst from '../online/Burst.svelte'
  import Portrait from '../online/Portrait.svelte'
  import Hand from '../online/Hand.svelte'
  import Circle from './Circle.svelte'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let b = $derived(v.bonus!)
  let done = $derived(v.phase === 'prize')
  let now = $state(Date.now())
  let elapsed = $derived(now - game.offset - b.start)
  let left = $derived(Math.max(0, Math.ceil(((v.deadline ?? now) + game.offset - now) / 1000)))
  let guess = $state<number | undefined>()
  let won = $derived(b.winners.includes(v.me?.id ?? ''))
  let hold = $state(true)
  let kind = $derived(b.kind)
  let ready = $derived(elapsed >= 0)
  let submitted = $derived(b.mine !== null)
  const rules = {
    dice: 'Highest roll wins. One roll each.',
    guess: 'Guess the secret number from 1 to 100. Closest wins.',
    tap: 'Tap when you see GO! An early tap is out.',
    circle: 'Draw one big circle. Close the loop where you started.',
    timer: 'Stop as close to the target as you can.',
    quiz: 'One answer each. Every correct answer wins.',
    group: 'Pick a leader. Any tied leader counts.',
  }
  const name = (id: string) => v.players.find((p) => p.id === id)?.name
  const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]
  onMount(() => {
    audio.play('power')
    const timer = setInterval(() => (now = Date.now()), kind === 'tap' || kind === 'timer' ? 20 : 200)
    return () => clearInterval(timer)
  })
  $effect(() => {
    if (done) {
      audio.play(b.winners.length ? 'success' : 'nope')
      const timer = setTimeout(() => (hold = false), 600)
      return () => clearTimeout(timer)
    }
    return
  })
  $effect(() => {
    if ((kind === 'timer' || kind === 'tap') && ready && !done) audio.play('reveal')
  })
  function send(value: Attempt) {
    if (done || submitted || game.pending) return
    audio.play('select')
    if (game.demo) game.demoEntry(value)
    else game.act({ type: 'attempt', value })
  }
</script>

<section class={['contest', 'sheet', { show: game.passive }]}>
  <div class="section-head">
    <div class="stamp"><Icon name="double" />Powerup round</div>
    {#if !done}<b class="time" role="timer"><Icon name="timer" />{left}s</b>{:else}<b>
        Turn {v.turn}
      </b>{/if}
  </div>
  <h1>{games[kind]}</h1>
  {#if done}
    {#if b.winners.length}<Burst />{/if}
    <h2>
      {won
        ? 'You won a card!'
        : b.winners.length > 2
          ? b.winners.length + ' players won a card!'
          : b.winners.length
            ? b.winners.map(name).join(' & ') + (b.winners.length === 1 ? ' wins!' : ' win!')
            : 'No winner this time'}
    </h2>
    {#if b.myCard}<div class="prize-card">
        <Icon name={b.myCard} /><b>{powers[b.myCard].name}</b><small>{powers[b.myCard].text}</small>
      </div>{/if}
    {#if kind === 'guess'}<strong>Secret number · {b.target}</strong>
    {:else if kind === 'timer'}<strong>Target · {b.target! / 1000} s</strong>
    {:else if b.answers.length}<strong>{b.question} · {b.answers.join(' / ')}</strong>{/if}
    <div class="entries">
      {#each [...b.results].sort((a, c) => c.score - a.score) as mark}
        <div class={['mark', { win: b.winners.includes(mark.id) }]}>
          <Portrait look={game.looks[mark.id]} size={40} />
          <b>{name(mark.id)}</b><strong>{mark.label}</strong>
          {#if b.winners.includes(mark.id)}<Icon name="crown" />{/if}
        </div>
      {/each}
    </div>
    {#if game.canManage}
      <button
        class="yellow wide"
        data-advance
        disabled={hold || game.managing || game.pending}
        onclick={() => game.admin({ type: 'next' })}
      >
        Back to boxes<Icon name="arrow" />
      </button>
    {:else}<p>The phone host resumes the turn.</p>{/if}
    {#if v.me && !game.passive}<div class="private"><Hand {game} /></div>{/if}
  {:else}
    <p>{rules[kind]}</p>
    {#if b.question}<h2>{b.question}</h2>{/if}
    {#if kind === 'timer'}<div class="target">Target · {b.target! / 1000}.00 s</div>{/if}
    {#if submitted}
      {#if kind === 'dice'}
        <div class="die">
          {#each Array(9) as _, i}<i class={{ dot: pips[Number(b.mine) - 1].includes(i) }}></i>{/each}
        </div>
      {/if}
      <div class="locked" role="status"><Icon name="check" />Your entry · {b.mine}</div>
      <p>Waiting for the others…</p>
    {:else if !b.playing}
      {#if kind === 'timer'}<strong class="timer">
          {ready ? (elapsed / 1000).toFixed(2) + ' s' : 'Get ready…'}
        </strong>
      {:else if kind === 'tap'}<h2 class="timer">{ready ? 'GO!' : 'Wait…'}</h2>
      {:else if b.choices.length}
        <div class="answers">
          {#each b.choices as answer}<b>{answer}</b>{/each}
        </div>
      {:else}<div class="emblem">
          <Icon name={kind === 'dice' ? 'dice' : kind === 'circle' ? 'edit' : 'help'} />
        </div>{/if}
      <p>Play on your phones.</p>
    {:else if kind === 'guess'}
      <form
        onsubmit={(e) => {
          e.preventDefault()
          if (guess !== undefined) send(guess)
        }}
      >
        <input
          aria-label="Your guess"
          required
          type="number"
          inputmode="numeric"
          min="1"
          max="100"
          step="1"
          placeholder="1–100"
          bind:value={guess}
        />
        <button class="mint wide" disabled={game.pending}>Lock in guess</button>
      </form>
    {:else if kind === 'circle'}
      <Circle {send} locked={game.pending} />
    {:else if kind === 'dice'}
      <button class="roll" disabled={game.pending} onclick={() => send(0)}>
        <Icon name="dice" />Roll dice
      </button>
    {:else if kind === 'tap'}
      <button
        class={['tap', { go: ready }]}
        disabled={game.pending}
        onclick={() => send(ready ? 0 : -1)}
      >
        {ready ? 'GO!' : 'Wait…'}
      </button>
    {:else if kind === 'timer'}
      <b class="timer">{ready ? (elapsed / 1000).toFixed(2) + ' s' : Math.ceil(-elapsed / 1000)}</b>
      <button class="mint wide" disabled={!ready || game.pending} onclick={() => send(0)}>Stop</button>
    {:else}
      <div class="answers">
        {#each b.choices as answer, i}<button disabled={game.pending} onclick={() => send(i)}>
            {answer}
          </button>{/each}
      </div>
    {/if}
    <div class="progress">
      <b>{b.entries} / {b.total} entered</b>
      <div class="ticks">
        {#each Array(b.total) as _, i}<span class={{ filled: i < b.entries }}></span>{/each}
      </div>
    </div>
  {/if}
</section>

<style>
  .prize-card {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 4px 12px;
    align-items: center;
    text-align: left;
    border: var(--outline);
    background: var(--marigold);
    padding: 12px 16px;
    border-radius: 18px;
    box-shadow: var(--button-shadow);
  }
  .prize-card :global(svg) {
    grid-row: 1/3;
    width: 40px;
    height: 40px;
  }
  .prize-card b {
    font: 800 1.4rem/1 var(--display);
  }
  .prize-card small {
    font-size: 0.91rem;
    line-height: 1.2;
  }
  .contest {
    margin: clamp(20px, 4vh, 44px) auto 32px;
    max-width: 600px;
    display: flex;
    flex-direction: column;
    text-align: center;
    align-items: center;
    gap: 17px;
    position: relative;
    isolation: isolate;
    box-shadow:
      5px 6px var(--ink),
      10px 11px var(--marigold),
      13px 14px var(--ink);
  }
  .contest > * {
    max-width: 100%;
  }
  .contest .section-head,
  .entries,
  .progress,
  form,
  .answers,
  .private {
    width: 100%;
  }
  .contest h1 {
    font-size: clamp(2.2rem, 7vw, 3.8rem);
    line-height: 1;
    color: var(--red-text);
  }
  .contest h2 {
    font-size: clamp(1.6rem, 5vw, 2.3rem);
  }
  .contest p {
    font-size: 1.12rem;
    font-weight: 650;
    max-width: 36ch;
  }
  .time,
  .locked,
  .mark,
  .ticks {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .mark,
  .locked {
    background: var(--cream);
    border-radius: 16px;
    padding: 9px 12px;
    line-height: 1.16;
    font-weight: 800;
  }
  .mark {
    flex-wrap: wrap;
    text-align: left;
  }
  .mark strong {
    margin-left: auto;
  }
  .mark.win,
  .locked {
    background: var(--mint);
    border: 2px solid var(--ink);
  }
  .mark :global(svg) {
    fill: var(--marigold);
  }
  .entries,
  form,
  .answers {
    display: grid;
    gap: 10px;
  }
  .private {
    text-align: left;
  }
  .roll,
  .tap,
  .die,
  .emblem {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    border: var(--outline);
    background: var(--marigold);
    box-shadow: var(--hard-shadow);
    border-radius: 24%;
    width: min(49vw, 200px);
    aspect-ratio: 1;
    rotate: -5deg;
    font-size: 1.55rem;
    margin: 16px 0;
  }
  .roll :global(svg),
  .emblem :global(svg) {
    width: 54%;
    height: auto;
    stroke-width: 3;
  }
  .die {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 9%;
    padding: 7%;
    animation: tumble 0.52s var(--spring);
  }
  .die i {
    border-radius: 50%;
    aspect-ratio: 1;
  }
  .dot {
    background: var(--ink);
  }
  .tap {
    background: #ff9d8b;
    rotate: 0deg;
    border-radius: 50%;
    font: 800 2.7rem var(--display);
  }
  .tap.go {
    background: var(--mint);
    transform: scale(1.07);
  }
  .timer {
    font: 800 clamp(3.3rem, 11vw, 5.5rem) var(--display);
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }
  .target {
    border-radius: 10px;
    background: var(--marigold);
    font-weight: 850;
    font-size: 1.33rem;
    padding: 7px 14px;
  }
  .contest form input[type='number'] {
    font: 800 2.5rem var(--display);
    text-align: center;
  }
  .answers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .answers button,
  .answers b {
    border-radius: 14px;
    min-height: 62px;
    background: var(--cream);
    padding: 10px;
  }
  .answers button:nth-child(3n + 1) {
    background: var(--marigold);
  }
  .answers button:nth-child(3n + 2) {
    background: var(--mint);
  }
  .progress {
    border-top: 2px dashed var(--rule);
    padding-top: 12px;
  }
  .ticks {
    margin: 9px 0;
  }
  .ticks span {
    height: 14px;
    flex: 1;
    border: 2px solid var(--ink);
    border-radius: 10px;
  }
  .filled {
    background: var(--mint);
  }
  .show {
    max-width: min(1050px, 96%);
    font-size: clamp(1.25rem, 2vw, 2rem);
  }
  .show h1 {
    font-size: clamp(3.6rem, 6vw, 6rem);
  }
  .show p {
    font-size: clamp(1.3rem, 2.3vw, 2.8rem);
  }
  .show .entries {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (min-width: 800px) {
    .contest.show {
      margin-block: 2vh;
      gap: clamp(8px, 1.5vh, 17px);
      padding: 2vh 2vw;
      font-size: clamp(1rem, 2.75vh, 1.8rem);
    }
    .show h1 {
      font-size: clamp(2.5rem, 7.6vh, 5rem);
    }
    .show .entries,
    .show .answers {
      gap: 7px 14px;
    }
    .show .mark {
      padding: 4px 10px;
      flex-wrap: nowrap;
    }
    .show .mark b,
    .show .mark strong {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .show .answers b {
      min-height: 42px;
      padding: 5px;
    }
    .show p {
      font-size: clamp(1.1rem, 3vh, 2rem);
    }
  }
  @keyframes tumble {
    from {
      transform: rotate(-180deg) scale(0.4);
    }
  }
  @media (max-width: 420px) {
    .prize-card {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      align-items: center;
      text-align: left;
      border: var(--outline);
      background: var(--marigold);
      padding: 12px 16px;
      border-radius: 18px;
      box-shadow: var(--button-shadow);
    }
    .prize-card :global(svg) {
      grid-row: 1/3;
      width: 40px;
      height: 40px;
    }
    .prize-card b {
      font: 800 1.4rem/1 var(--display);
    }
    .prize-card small {
      font-size: 0.91rem;
      line-height: 1.2;
    }
    .contest {
      padding: 18px 14px;
      gap: 14px;
      margin-right: 8px;
    }
    .contest .stamp {
      font-size: 0.72rem;
    }
    .contest .section-head {
      gap: 5px;
    }
  }
</style>
