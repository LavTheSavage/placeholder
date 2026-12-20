<script lang="ts">
  import { onMount } from 'svelte'
  import { games, menuSeconds, type Game } from '../../core/bonus'
  import type { Session } from '../../net/session.svelte'
  import Icon from '../online/Icon.svelte'
  import Portrait from '../online/Portrait.svelte'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let captain = $derived(v.players.find((p) => p.id === game.captain))
  let online = $derived(v.players.filter((p) => p.online && !p.spectator).length)
  let now = $state(Date.now())
  let left = $derived(
    Math.max(0, Math.min(menuSeconds, Math.ceil(((v.deadline ?? now) + game.offset - now) / 1000))),
  )
  let guard = $state(true)
  onMount(() => {
    const tick = setInterval(() => (now = Date.now()), 200)
    const tap = setTimeout(() => (guard = false), 260)
    return () => {
      clearInterval(tick)
      clearTimeout(tap)
    }
  })
  const choice = {
    dice: ['dice', 'Highest die wins'],
    guess: ['help', 'Guess from 1 to 100'],
    tap: ['double', 'Tap first after GO'],
    circle: ['edit', 'Draw one smooth loop'],
    timer: ['timer', 'Stop on the target'],
    group: ['group', 'Who leads the group?'],
    quiz: ['book', 'Answer a quiz question'],
  } as const
  const list = Object.keys(games) as Game[]
  const locked = (k: Game) => k === 'group' && v.turn === 1
  function back() {
    if (game.canManage && !game.managing) game.admin({ type: 'cancelBonus' })
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) back()
  }}
/>
<section aria-labelledby="bonus-title" class={['sheet', 'chooser', { watch: !game.canManage }]}>
  <div class="section-head">
    <span class="stamp"><Icon name="double" />Powerup round</span>
    <b class="left" role="timer"><Icon name="timer" />{left}s</b>
  </div>
  {#if game.canManage}
    <h1 id="bonus-title">Win a powerup!</h1>
    <p>Pick one game. Tied winners each get a card.</p>
    {#if online < 2}<p role="status">Waiting for a second player. You can still go back.</p>{/if}
    <div class="options">
      {#each list as k}
        <button
          aria-label={games[k]}
          disabled={guard || game.managing || locked(k) || online < 2}
          onclick={() => game.admin({ type: 'bonus', kind: k })}
        >
          <Icon name={choice[k][0]} /><strong>{games[k]}</strong><small>
            {locked(k) ? 'After the first turn' : choice[k][1]}
          </small>
        </button>
      {/each}
      <button
        class="yellow"
        aria-label="Surprise me"
        disabled={guard || game.managing || online < 2}
        onclick={() => game.admin({ type: 'bonus', kind: 'random' })}
      >
        <Icon name="star" /><strong>Surprise me</strong><small>Play a random game</small>
      </button>
    </div>
    <button class="wide secondary" disabled={guard || game.managing} onclick={back}>
      Back to boxes
    </button>
  {:else}
    <div class="host-pic"><Portrait look={game.looks[game.captain]} size={115} /></div>
    <h1 id="bonus-title" aria-live="polite">
      {captain ? captain.name + ' is choosing a minigame' : 'Waiting for a phone host'}
    </h1>
    <p>
      {game.passive
        ? 'Get your phones ready!'
        : v.me
          ? 'Get ready to play for a powerup!'
          : 'Watch the group play for a powerup.'}
    </p>
    <div class="track" aria-hidden="true">
      <i style:transform={'scaleX(' + left / menuSeconds + ')'}></i>
    </div>
    <small>Boxes reopen if time runs out.</small>
  {/if}
</section>

<style>
  .chooser {
    width: min(100%, 530px);
    margin: clamp(14px, 3vh, 38px) auto;
    display: grid;
    gap: 12px;
    padding: clamp(14px, 3vw, 26px);
    text-align: center;
    box-shadow:
      5px 6px var(--ink),
      10px 11px var(--marigold),
      13px 14px var(--ink);
  }
  .chooser .section-head {
    gap: 6px;
  }
  .chooser h1 {
    font-size: clamp(2.15rem, 7vw, 3.35rem);
    color: var(--red-text);
  }
  .chooser .left,
  .chooser .stamp {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .chooser .stamp {
    font-size: 0.78rem;
  }
  .chooser p {
    font-size: 1rem;
    font-weight: 650;
    line-height: 1.25;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
    margin: 2px 0 7px;
  }
  .options button {
    min-height: clamp(78px, 11vh, 104px);
    border-radius: 18px;
    flex-direction: column;
    padding: 8px 4px;
    font-size: 1rem;
    line-height: 1.05;
    gap: 4px;
  }
  .options button:nth-child(3n + 2):not(:last-child) {
    background: #ffb4c6;
  }
  .options button:nth-child(3n) {
    background: var(--mint);
  }
  .options :global(svg) {
    width: 26px;
    height: 26px;
  }
  .options small {
    font-weight: 600;
    color: var(--ink);
    font-size: 0.79rem;
    line-height: 1.1;
  }
  .options button:disabled {
    opacity: 1;
  }
  .options button:nth-child(6):disabled {
    background: var(--cream);
    color: var(--secondary);
    box-shadow: none;
    border-style: dashed;
  }
  .chooser.watch {
    width: min(100%, 800px);
    margin-top: 6vh;
    gap: 22px;
  }
  .watch p {
    font-size: clamp(1.15rem, 3vw, 2rem);
  }
  .host-pic {
    margin: auto;
    transform: rotate(-6deg);
  }
  .track {
    border: var(--outline);
    border-radius: 20px;
    overflow: hidden;
    height: 20px;
    background: var(--cream);
    width: 92%;
    margin: auto;
  }
  .track i {
    height: 100%;
    display: block;
    transform-origin: left;
    background: var(--mint);
    transition: transform 1s linear;
  }
  @media (max-width: 500px) {
    .chooser {
      margin-left: 0;
      width: calc(100% - 8px);
    }
  }
  @media (max-width: 375px) {
    .options button {
      font-size: 0.94rem;
    }
    .chooser .stamp {
      font-size: 0.69rem;
    }
  }
</style>
