<script lang="ts">
  import type { Session } from '../../net/session.svelte'
  import RoomInvite from '../online/RoomInvite.svelte'
  import Portrait from '../online/Portrait.svelte'
  import Settings from '../online/Settings.svelte'
  import Icon from '../online/Icon.svelte'
  import Gift from '../shared/Gift.svelte'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let list = $derived(v.players)
  let ready = $derived(list.filter((p) => p.online && p.ready).length)
  let options = $derived(v.settings)
  let quick = $derived(
    options.rounds === 1 &&
      !options.minimum &&
      options.presets === 10 &&
      options.packs.length === 1 &&
      options.packs[0] === 'home' &&
      options.intensity === 'normal',
  )
  let rules: HTMLDialogElement
  let editing = $state(false)
  function quickRound() {
    game.admin({
      type: 'configure',
      settings: { minimum: 0, rounds: 1, presets: 10, packs: ['home'], intensity: 'normal' },
    })
  }
</script>

<div class="laptop-lobby">
  <section class="column invite">
    <div class="headline">
      <div>
        <span class="stamp"><Icon name="screen" />Shared screen</span>
        <h1>Grab your <em>phones!</em></h1>
      </div>
      <div class="gift"><Gift number={3} /></div>
    </div>
    <p>Each player joins on a phone. Keep this screen open for the whole game.</p>
    <RoomInvite {game} />
  </section>
  <section class="sheet column crew">
    <div class="section-head">
      <h2>Players · {list.length}/10</h2>
      <button
        onclick={() => {
          editing = true
          rules.showModal()
        }}
      >
        <Icon name="settings" />Rules
      </button>
    </div>
    <div class={['arrivals', { crowded: list.length > 5 }]} aria-live="polite">
      {#each list as player (player.id)}
        <div class="person">
          <Portrait look={game.looks[player.id]} size={list.length > 5 ? 44 : 58} />
          <div>
            <strong>{player.name}</strong>
            <small>{!player.online ? 'Away' : player.ready ? 'Ready' : 'Writing'}</small>
          </div>
          {#if !player.online}
            <button
              class="round-button"
              aria-label={'Remove ' + player.name}
              onclick={() => game.admin({ type: 'remove', id: player.id })}
            >
              <Icon name="x" />
            </button>
          {:else if player.ready}<b><Icon name="check" /></b>{/if}
        </div>
      {:else}
        <div class="empty">
          <div class="pals">
            <Portrait look={{ avatar: 'tiger', photo: '' }} size={76} /><Portrait
              look={{ avatar: 'frog', photo: '' }}
              size={76}
            />
          </div>
          <h3>Waiting for players…</h3>
          <p>
            {game.isFile
              ? 'Testing alone? Open this file in two more windows and join by code.'
              : 'Join with a code on at least two phones.'}
          </p>
        </div>
      {/each}
    </div>
    <div class="summary">
      <strong>
        {options.rounds}
        {options.rounds === 1 ? 'round' : 'rounds'} · {options.minimum
          ? options.minimum + (options.minimum === 1 ? ' dare each' : ' dares each')
          : 'Optional dares'} · {options.presets}
        {options.presets === 1 ? 'preset' : 'presets'}
      </strong>
      <div class="quick">
        <button class="secondary" disabled={quick} onclick={quickRound}>
          <Icon name="double" />Quick round
        </button>
        <span>
          {quick ? 'Ready for a quick game.' : 'Try one round with 10 presets and no writing required.'}
        </span>
      </div>
      <button
        class="yellow wide"
        disabled={list.length < 2 || ready !== list.length}
        onclick={() => game.admin({ type: 'start' })}
      >
        Start game · {ready} ready <Icon name="arrow" />
      </button>
    </div>
  </section>
</div>
<dialog class="dp-modal" aria-label="House rules" bind:this={rules} onclose={() => (editing = false)}>
  {#if editing}<Settings {game} close={() => rules.close()} />{/if}
</dialog>

<style>
  .laptop-lobby {
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
    gap: clamp(26px, 4.8vw, 90px);
    margin: clamp(28px, 5vh, 60px) 0;
    align-items: center;
  }
  .invite {
    padding-inline: 1%;
  }
  .headline,
  .quick,
  .person,
  .pals {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .headline {
    justify-content: space-between;
  }
  .headline h1 {
    font-size: clamp(3.25rem, 6.4vw, 7.4rem);
    line-height: 0.93;
    letter-spacing: -0.073em;
    margin-top: 18px;
  }
  em {
    color: var(--red-text);
    font-style: normal;
    display: block;
  }
  .gift {
    width: 30%;
    transform: rotate(12deg);
    filter: drop-shadow(3px 4px var(--ink));
    flex: none;
  }
  .invite p {
    max-width: 43ch;
    font: 650 clamp(1.1rem, 1.6vw, 1.65rem)/1.28 var(--body);
  }
  .invite :global(.ticket) {
    margin: 8px 0 0;
    box-shadow: var(--hard-shadow);
    padding: clamp(14px, 1.65vw, 32px);
    gap: 12px;
  }
  .invite :global(.ticket strong) {
    font-size: clamp(2rem, 4vw, 5rem);
    letter-spacing: 0.04em;
  }
  .invite :global(.ticket:not(.expanded) .scan) {
    width: 35%;
    min-width: 120px;
  }
  .invite :global(.ticket.expanded .scan) {
    width: min(100%, 430px);
  }
  .invite :global(.hint) {
    font-size: 1.04rem;
    margin-top: 8px;
  }
  .crew {
    box-shadow:
      5px 6px var(--ink),
      12px 13px var(--mint),
      15px 16px var(--ink);
    margin-right: 14px;
    padding: clamp(20px, 2.15vw, 44px);
  }
  .arrivals {
    display: grid;
    align-content: center;
    gap: 10px;
    min-height: clamp(150px, 26vh, 340px);
  }
  .arrivals.crowded {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .empty {
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 6px;
  }
  .empty p {
    color: var(--secondary);
  }
  .pals {
    gap: 0;
  }
  .pals :global(.portrait:first-child) {
    rotate: -12deg;
    margin-right: -8px;
  }
  .pals :global(.portrait:last-child) {
    rotate: 12deg;
  }
  .person {
    line-height: 1.15;
    animation: arrive 0.36s var(--spring);
  }
  .person strong {
    font: 800 clamp(1.1rem, 1.7vw, 2rem) var(--display);
  }
  .person small {
    display: block;
    font-weight: 700;
    color: var(--secondary);
    font-size: 0.98rem;
  }
  .person b {
    background: var(--mint);
    border: 2px solid var(--ink);
    border-radius: 50%;
    padding: 3px;
    margin-left: auto;
  }
  .summary {
    border-top: 2px dashed var(--rule);
    padding-top: 16px;
    display: grid;
    gap: 14px;
  }
  .summary strong {
    font-size: clamp(1rem, 1.3vw, 1.4rem);
  }
  .summary .wide {
    font-size: clamp(1.15rem, 1.65vw, 1.8rem);
  }
  .quick span {
    font-size: 0.95rem;
    line-height: 1.3;
    color: var(--secondary);
    font-weight: 650;
  }
  .quick button {
    flex: none;
    padding-inline: 14px;
  }
  @keyframes arrive {
    from {
      transform: translateY(10px) scale(0.95);
      opacity: 0;
    }
  }
  @media (max-width: 1060px) {
    .invite :global(.ticket:not(.expanded)) {
      justify-content: center;
      text-align: center;
    }
    .crew {
      margin-right: 10px;
    }
    .crowded .person {
      gap: 6px;
    }
    .crowded .person b {
      display: none;
    }
  }
  @media (max-width: 780px) {
    .laptop-lobby {
      grid-template-columns: 1fr;
      margin: 22px auto;
      max-width: 585px;
    }
    .headline h1 {
      font-size: clamp(2.65rem, 10vw, 4.4rem);
    }
    .quick {
      flex-wrap: wrap;
    }
  }
  @media (max-width: 500px) {
    .arrivals.crowded {
      grid-template-columns: 1fr;
    }
    .crew .section-head {
      gap: 12px;
    }
    .crew .section-head h2 {
      font-size: 1.5rem;
    }
    .crew .section-head button {
      padding-inline: 10px;
    }
  }
</style>
