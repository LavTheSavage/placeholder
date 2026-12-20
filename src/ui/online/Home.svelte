<script lang="ts">
  import { untrack } from 'svelte'
  import { invite, read, write, type Session } from '../../net/session.svelte'
  import { normalizeCode, safeLook, type Profile as Person } from '../../net/Transport'
  import Profile from './Profile.svelte'
  import Icon from './Icon.svelte'
  import Face from '../shared/Face.svelte'
  import Gift from '../shared/Gift.svelte'
  import Star from '../shared/Star.svelte'
  let { game, practice }: { game: Session; practice: () => void } = $props()
  const stored = read<Person>('dp:remember', true)
  const fallback = untrack(() => game.profile)
  const prior = stored && safeLook(stored) && typeof stored.name === 'string' ? stored : fallback
  let name = $state(prior.name)
  let look = $state.raw(safeLook(prior)!)
  let remember = $state(!!stored)
  let code = $state(invite().code)
  let joining = $state(!!invite().code)
  let acknowledged = $state(!!read('dp:safe', true))
  let safety: HTMLDialogElement
  let intent = $state<'player' | 'screen' | 'demo'>('player')
  function begin(mode: 'player' | 'screen' | 'demo' = 'player') {
    game.notice = ''
    intent = mode
    if (mode !== 'player') {
      if (mode === 'demo' && !acknowledged) return safety.showModal()
      if (mode === 'demo') game.startDemo()
      else void game.startScreen()
      return
    }
    if (!name.trim()) {
      game.notice = 'Give your player a name.'
      return
    }
    if (joining && !/^[A-Z0-9]{7}$/.test(normalizeCode(code))) {
      game.notice = 'Enter the seven characters from the host.'
      return
    }
    if (!acknowledged) {
      safety.showModal()
      return
    }
    const profile = { ...look, name: name.trim() }
    write('dp:remember', remember ? profile : null, true)
    void game.start(profile, joining ? code : '')
  }
</script>

<div class="home">
  <div class="poster">
    <div class="poster-copy">
      <div class="stamp"><Icon name="group" />2–10 players</div>
      <h1>Pick a box.<br /><em>Take the dare!</em></h1>
      <p>Write secret dares, unwrap a surprise and let your friends decide who nailed it.</p>
    </div>
    <div class="art" aria-hidden="true">
      <div class="burst"></div>
      <div class="hero-gift"><Gift number={1} /></div>
      <div class="pals pal1"><Face kind="tiger" /></div>
      <div class="pals pal2"><Face kind="frog" /></div>
      <div class="spark one"><Star /></div>
      <div class="spark two"><Star /></div>
      <svg viewBox="0 0 400 230" fill="none" stroke-width="7" stroke-linecap="round" class="scraps">
        <path stroke="#f44832" d="M60 57q28 6 21-11t-7 17q-1 11 20 7M316 168l15 8m-203 25-20 13" />
        <path stroke="#16967c" d="m110 17 9 19m239 87 13-6M62 156l-11 8" />
        <path
          stroke="#231f20"
          stroke-width="5"
          d="m294 26 7-15m3 23 16-9m-10 18 14-2M47 98 28 91m18 17-17 3"
        />
      </svg>
    </div>
  </div>
  {#if !joining}
    <div class="screen-choices">
      <button class="mint" onclick={() => begin('screen')}><Icon name="screen" />Host on laptop</button>
      <button class="text-button" onclick={() => begin('demo')}>
        <Icon name="play" />Try screen demo
      </button>
    </div>
  {/if}
  <form
    class="sheet create"
    onsubmit={(e) => {
      e.preventDefault()
      begin()
    }}
  >
    <h2>{joining ? 'Join the party' : 'Your player'}</h2>
    <Profile
      initial={look}
      save={(v, r) => {
        look = v
        remember = r
        if (r) write('dp:remember', { ...look, name }, true)
      }}
    />
    <label class="field">
      Player name<input
        autocomplete="nickname"
        maxlength="24"
        placeholder="Your name"
        bind:value={name}
      />
    </label>
    {#if joining}
      <label class="field">
        Room code<input
          class="code-input"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          maxlength="9"
          placeholder="7 characters"
          bind:value={code}
        />
      </label>
    {/if}
    <button class="yellow wide" type="submit">
      {joining ? 'Join room' : 'Create room'}<Icon name="arrow" />
    </button>
    <button
      class="wide secondary"
      type="button"
      onclick={() => {
        joining = !joining
        game.notice = ''
      }}
    >
      {joining ? 'Create a room instead' : 'Join with a code'}
    </button>
    <button class="text-button try" type="button" onclick={practice}>Try one-device practice</button>
  </form>
</div>
<dialog class="dp-modal" bind:this={safety} aria-labelledby="safe-title">
  <h2 id="safe-title">Fun for everyone.</h2>
  <p>
    Keep dares safe, legal and respectful. Stay seated on buses and give people around you space. Only
    use photos you have permission to share.
  </p>
  <p>You have three free skips per match. You can always decline a dare and go to a vote.</p>
  <div class="button-row">
    <button onclick={() => safety.close()}>Back</button><button
      class="mint"
      onclick={() => {
        acknowledged = true
        write('dp:safe', true, true)
        safety.close()
        begin(intent)
      }}
    >
      Let’s play
    </button>
  </div>
</dialog>

<style>
  .home {
    display: grid;
    grid-template-columns: 1.19fr 1fr;
    gap: clamp(32px, 7vw, 112px);
    align-items: center;
    padding: clamp(30px, 6vh, 85px) 1.6% 25px;
  }
  .screen-choices {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px 24px;
    justify-content: center;
  }
  @media (min-width: 781px) {
    .home {
      row-gap: 12px;
      padding-top: clamp(18px, 4vh, 60px);
    }
    .screen-choices {
      grid-column: 1;
      grid-row: 2;
      justify-content: flex-start;
    }
    .create {
      grid-column: 2;
      grid-row: 1/3;
      align-self: center;
    }
  }
  .poster {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }
  h1 {
    font-size: clamp(3.1rem, 6.2vw, 5.8rem);
    line-height: 0.97;
    letter-spacing: -0.076em;
    margin: 22px 0 16px;
  }
  em {
    font-style: normal;
    color: var(--red-text);
  }
  .poster p {
    font-size: clamp(1rem, 1.6vw, 1.35rem);
    max-width: 36ch;
    font-weight: 600;
  }
  .art {
    position: relative;
    isolation: isolate;
    width: min(98%, 460px);
    aspect-ratio: 400/230;
  }
  .art > * {
    position: absolute;
  }
  .burst {
    inset: 4% 10%;
    background: var(--marigold);
    clip-path: polygon(
      0 47%,
      16% 39%,
      5% 13%,
      30% 22%,
      35% 1%,
      50% 16%,
      65% 0,
      73% 24%,
      97% 12%,
      84% 41%,
      100% 63%,
      79% 66%,
      92% 97%,
      64% 81%,
      55% 100%,
      37% 86%,
      12% 98%,
      19% 72%
    );
  }
  .hero-gift {
    width: 53%;
    left: 23%;
    top: 4%;
    transform: rotate(-9deg);
    filter: drop-shadow(3px 4px var(--ink));
  }
  .pals {
    width: 27%;
    filter: drop-shadow(2px 3px var(--ink));
  }
  .pal1 {
    left: 10%;
    top: 35%;
    transform: rotate(-16deg);
  }
  .pal2 {
    right: 9%;
    top: 22%;
    transform: rotate(14deg);
  }
  .spark {
    width: 10%;
    color: var(--mint);
  }
  .one {
    top: 2%;
    left: 31%;
  }
  .two {
    bottom: 4%;
    right: 24%;
    color: var(--tomato);
  }
  .scraps {
    width: 100%;
    inset: 0;
    pointer-events: none;
  }
  .create {
    display: grid;
    gap: 16px;
    transform: rotate(0.35deg);
    box-shadow:
      6px 7px var(--ink),
      13px 14px var(--mint),
      16px 17px var(--ink);
  }
  .create h2 {
    font-size: clamp(2.1rem, 3.4vw, 3rem);
  }
  .try {
    justify-self: center;
  }
  .code-input {
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }
  @media (max-width: 780px) {
    .screen-choices {
      order: 3;
      padding: 10px 0 0;
    }
    .home {
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding: 22px 8px 10px 0;
      align-items: stretch;
      margin: auto;
      max-width: 490px;
    }
    .poster {
      flex-direction: row;
      align-items: center;
      gap: 0;
      position: relative;
    }
    .art {
      width: 40%;
      position: absolute;
      right: -3%;
      top: 4%;
    }
    .poster p {
      font-size: 1rem;
      margin-top: 12px;
    }
    .poster h1 {
      font-size: clamp(1.9rem, 8.3vw, 2.9rem);
      margin: 0;
    }
    .stamp {
      display: none;
    }
    .create {
      gap: 12px;
      transform: none;
      box-shadow:
        4px 5px var(--ink),
        9px 10px var(--mint),
        11px 12px var(--ink);
    }
    .create h2 {
      font-size: 1.85rem;
    }
  }
  @media (max-width: 450px) {
    .poster p {
      display: none;
    }
    .art {
      right: -5%;
      width: 38%;
      top: 1%;
    }
    .home {
      padding-top: 18px;
    }
  }
</style>
