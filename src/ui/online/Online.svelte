<script lang="ts">
  import { onMount } from 'svelte'
  import { Session, write } from '../../net/session.svelte'
  import { audio } from '../../audio/engine'
  import Icon from './Icon.svelte'
  import Profile from './Profile.svelte'
  import Portrait from './Portrait.svelte'
  import Star from '../shared/Star.svelte'
  import Gift from '../shared/Gift.svelte'
  import Home from './Home.svelte'
  import ScreenLobby from '../screen/ScreenLobby.svelte'
  import Showcase from '../screen/Showcase.svelte'
  import BonusMenu from '../phone/BonusMenu.svelte'
  import Bonus from '../phone/Bonus.svelte'
  import Lobby from './Lobby.svelte'
  import RoomInvite from './RoomInvite.svelte'
  import Play from './Play.svelte'
  import { powers, powerIds } from '../../data/powerups'
  import Finale from './Finale.svelte'
  let { practice }: { practice: () => void } = $props()
  const game = new Session()
  let panel = $state('')
  let modal = $state<HTMLDialogElement>()!
  let volume = $state(audio.volume)
  let muted = $state(audio.muted)
  let lastController = $derived(
    game.controller &&
      game.canManage &&
      game.view?.phase !== 'lobby' &&
      !game.view?.players.some((p) => p.online && p.id !== game.id),
  )
  let notice = $derived(game.notice || game.warning)
  function open(key: string) {
    panel = key
    modal.showModal()
  }
  function set(level: number, quiet: boolean) {
    volume = level
    muted = quiet
    audio.set(level, quiet)
  }
  function sound(target: EventTarget | null) {
    if (game.passive) return
    audio.unlock()
    if (target instanceof Element && target.closest('button')) audio.play('tap')
  }
  let full = $state(false)
  const canExpand = !!document.fullscreenEnabled
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (canExpand) await document.documentElement.requestFullscreen()
    } catch {
      game.notice = 'Fullscreen is unavailable here. Try maximizing this window.'
    }
  }
  function shortcut(e: KeyboardEvent) {
    if (
      !game.demo ||
      game.status !== 'playing' ||
      e.repeat ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      document.querySelector('dialog[open]')
    )
      return
    if (
      e.target instanceof HTMLElement &&
      (e.target.matches('input,textarea,select') || e.target.isContentEditable)
    )
      return
    const key = e.key.toLowerCase()
    if (key === 'f' && canExpand) void toggleFull()
    else if (key === 'm') set(volume || 0.55, !muted && volume > 0)
    else if (key === 'n')
      document.querySelector<HTMLButtonElement>('.screen-mode [data-advance]:enabled')?.click()
    else if (game.demo && /^[1-9]$/.test(key))
      document.querySelector<HTMLButtonElement>('.screen-mode [data-box="' + key + '"]')?.click()
    else return
    e.preventDefault()
    audio.unlock()
  }
  onMount(() => game.resume())
  let lastScreen = ''
  $effect(() => {
    const v = game.view
    const screen = [
      game.status,
      v?.phase,
      v?.turn,
      v?.awards.length,
      v?.selected?.id,
      v?.me?.peek?.id,
    ].join('-')
    if (screen !== lastScreen) {
      lastScreen = screen
      document.getElementById('app')?.scrollTo(0, 0)
      window.scrollTo(0, 0)
    }
    if (game.status !== 'playing' && modal?.open && ['profile', 'room', 'exit'].includes(panel))
      modal.close()
  })
  $effect(() => {
    if (game.notice) audio.play('error')
  })
</script>

<svelte:document onfullscreenchange={() => (full = !!document.fullscreenElement)} />
<svelte:window
  onpointerdown={(e) => sound(e.target)}
  onkeydown={(e) => {
    shortcut(e)
    if (e.key === 'Enter' || e.key === ' ') sound(e.target)
  }}
/>
<div class={['online', { 'screen-mode': game.screen }]}>
  <header class="top">
    <div class="logo">Dare<span>Pop!</span><i><Star /></i></div>
    {#if game.demo}
      <span class="stamp demo"><Icon name="screen" />Offline demo</span>
    {:else if game.passive}
      <span class="display-label">
        <Icon name="screen" />
        {game.view?.players.find((p) => p.id === game.captain)?.name ?? 'Waiting for phones'}
        {game.captain ? '· Phone host' : ''}
      </span>
      <strong class="stamp">{game.code}</strong>
    {:else if game.status === 'playing'}<button
        class="tiny-code"
        aria-label="Show room code"
        onclick={() => open('room')}
      >
        {game.code}
      </button>{/if}
    {#if !game.passive}<nav>
        {#if game.status === 'playing' && !game.screen}
          <button class="round-button my-face" aria-label="Edit profile" onclick={() => open('profile')}>
            <Portrait look={game.profile} size={38} />
          </button>
        {:else}
          <button class="guide" aria-label="How to play" onclick={() => open('guide')}>
            <Icon name="help" /><span>How to play</span>
          </button>
        {/if}
        {#if game.screen && canExpand}
          <button
            class="round-button"
            aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            title="Fullscreen (F)"
            onclick={toggleFull}
          >
            <Icon name={full ? 'shrink' : 'full'} />
          </button>
        {/if}
        <button class="round-button" aria-label="Sound settings" onclick={() => open('sound')}>
          <Icon name={muted || !volume ? 'mute' : 'sound'} />
        </button>
        {#if game.status === 'playing'}<button
            class="round-button"
            aria-label={game.demo ? 'Leave demo' : 'Leave room'}
            onclick={() => open('exit')}
          >
            <Icon name="leave" />
          </button>{/if}
      </nav>{/if}
  </header>
  {#if notice}<div class="notice" role="alert">
      {notice}{#if !game.passive}<button
          aria-label="Dismiss"
          onclick={() => (game.notice = game.warning = '')}
        >
          <Icon name="x" />
        </button>{/if}
    </div>{/if}
  {#if game.status === 'home'}
    <Home {game} {practice} />
  {:else if game.status === 'playing' && game.view}
    {#if game.view.phase === 'lobby'}
      {#if game.screen}<ScreenLobby {game} />{:else}<Lobby {game} />{/if}
    {:else if game.passive && !game.captain}
      <section class="sheet reconnect column">
        <span class="stamp"><Icon name="screen" />Shared screen</span>
        <h1>Waiting for phones</h1>
        <p>
          Reopen the game in your original tab to keep your seat. Timers still run while you reconnect.
        </p>
        <RoomInvite {game} />
        <p>
          {game.view.players.length < 10
            ? 'New players can watch until the next match.'
            : 'All ten seats are reserved for returning players.'}
        </p>
      </section>
    {:else if game.view.phase === 'choosing'}
      <BonusMenu {game} />
    {:else if game.view.bonus}
      <Bonus {game} />
    {:else if game.passive && ['reveal', 'finished'].includes(game.view.phase)}
      {#key game.view.phase}<Showcase {game} />{/key}
    {:else if ['awards', 'reveal', 'finished'].includes(game.view.phase)}
      <Finale {game} />
    {:else}
      <Play {game} />
    {/if}
  {:else}
    <div class="sheet wait column">
      <div class="wait-head">
        <div class={['parcel', { moving: game.status !== 'closed' }]}><Gift number={2} /></div>
        <span class="stamp">Room {game.code}</span>
      </div>
      <h2>
        {game.status === 'closed'
          ? 'Room closed'
          : game.status === 'lost'
            ? 'Finding your host…'
            : 'Connecting…'}
      </h2>
      {#if !game.passive && game.status !== 'closed'}
        <p>
          {game.status === 'lost' || game.savedScores.length
            ? 'Your place is saved in this tab. Ask the host to keep the game open.'
            : 'Keep the host’s tab open. Finding the room can take a few seconds.'}
        </p>
        <button class="mint" disabled={game.retrying || !game.id} onclick={() => game.retry()}>
          {game.retrying ? 'Retrying…' : 'Retry connection'}
        </button>
        {#if game.status === 'connecting' && !game.isHost && !game.view && game.code && !game.savedScores.length}
          <button class="text-button" onclick={() => game.editCode()}>Edit room code</button>
        {/if}
      {/if}
      {#if game.savedScores.length}
        <h3>Last saved scores</h3>
        {#each game.savedScores as row}<div class="section-head">
            {row.name}<b>{row.score}</b>
          </div>{/each}
      {/if}
      {#if !game.passive}<button onclick={() => game.stop()}>Back home</button>{/if}
    </div>
  {/if}
  {#if game.demo && game.status === 'playing'}
    <footer>
      {#if game.demo}<span>Demo players handle cards and votes.</span>{/if}
      <span><kbd>N</kbd> Continue</span><span><kbd>M</kbd> Sound</span>{#if canExpand}<span>
          <kbd>F</kbd> Fullscreen
        </span>{/if}
    </footer>
  {/if}
  {#if !game.passive}<dialog
      class="dp-modal"
      bind:this={modal}
      aria-label="Game menu"
      onclose={() => (panel = '')}
    >
      {#if panel === 'exit'}
        <h2>{game.demo ? 'Leave the demo?' : game.isHost ? 'Close the room?' : 'Leave the room?'}</h2>
        <p>
          {game.demo
            ? 'You can restart the demo from the home screen.'
            : game.isHost
              ? 'This ends play for everyone.'
              : lastController
                ? 'You’re the last phone connected. Stay to let others reconnect, or end the room and show a fresh code on the laptop.'
                : game.controller && game.canManage
                  ? 'Leave to pass the controls to another connected phone. Ending the room gives the laptop a fresh code.'
                  : 'Your seat stays marked away during the match. Reload this tab instead if you want to reconnect.'}
        </p>
        <div class="button-row">
          <button onclick={() => modal.close()}>Stay</button>{#if !lastController}<button
              class="yellow"
              onclick={() => {
                modal.close()
                if (game.screen && document.fullscreenElement) void toggleFull()
                game.stop()
              }}
            >
              {game.demo ? 'Back home' : game.isHost ? 'End room' : 'Leave'}
            </button>{/if}
          {#if game.controller && game.canManage}<button
              disabled={game.managing}
              class="mint"
              onclick={() => {
                modal.close()
                game.admin({ type: 'end' })
              }}
            >
              End room for everyone
            </button>{/if}
        </div>
      {:else}
        {#if panel === 'guide'}
          <h2>How to play</h2>
          <p>
            <b>Playing alone?</b> Choose Try screen demo. Pick a numbered gift and press Vote now after the
            reveal. The demo players handle the votes.
          </p>
          <p>
            <b>Playing with a laptop?</b> Choose Host on laptop. Join from 2–10 phones, then select Quick round
            and Start game on the first phone. Keep this laptop awake. If the phone host disconnects, another
            connected player gets the controls.
          </p>
          <h3>Playing on phones</h3>
          <p>
            Create a room, then send your code or join link to up to nine friends. Each person plays on
            their own device.
          </p>
          <p>
            Save your dares, then pick a gift on your turn. Friends get five seconds to attack. The
            target can defend once. Finish a gold dare for a new card. Last place gets a card at the
            start of each new round.
          </p>
          <p>
            Earn two points for a completed dare. Ties count as done. Rate each dare privately. Writers
            earn up to three points per dare at the end.
          </p>
          <p>
            You have three free skips per match. You can always decline a dare and go to a vote. If
            nobody votes, the phone host can reopen or discard that vote.
          </p>
          <p>
            Before a box opens, the phone host can start one minigame per turn. Win to get a powerup.
            Tied winners each draw a card.
          </p>
          <p>
            Hold up to three cards. If you’re full, replace a card or decline the new one. Playing a card
            also declines any waiting offers.
          </p>
          <p>
            After six awards, see who wrote each dare. Open Replay on the final scoreboard for votes,
            points and credits.
          </p>
          <h3>Card guide</h3>
          {#each powerIds as card}
            <div class="rule">
              <Icon name={card} />
              <div><b>{powers[card].name}</b> · {powers[card].text}</div>
            </div>
          {/each}
          <p class="hint">DarePop! · v0.5.1</p>
        {:else if panel === 'sound'}
          <h2>Sound</h2>
          <label class="field">
            Volume · {Math.round(volume * 100)}%<input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={volume}
              oninput={(e) => set(e.currentTarget.valueAsNumber, false)}
              onchange={() => audio.play('vote')}
            />
          </label>
          <button
            onclick={() => {
              set(volume || 0.55, !muted)
              audio.play('vote')
            }}
          >
            <Icon name={muted ? 'sound' : 'mute'} />{muted ? 'Unmute' : 'Mute'}
          </button>
        {:else if panel === 'profile'}
          <h2>{game.profile.name}</h2>
          <Profile
            initial={game.profile}
            editing
            save={(look, remember) => {
              game.changeLook(look)
              write('dp:remember', remember ? game.profile : null, true)
            }}
          />
          <p class="hint">Changes appear for everyone in this room.</p>
        {:else if panel === 'room'}
          <h2>Invite friends</h2>
          {#if game.controller}<b>
              Phone host · {game.view?.players.find((p) => p.id === game.captain)?.name}
            </b>{/if}
          <RoomInvite {game} />
          <p>Share this code with friends. Anyone joining during play watches until the next game.</p>
          {#if game.status === 'playing'}<button onclick={() => open('guide')}>How to play</button>{/if}
        {/if}
        <button class="mint wide" onclick={() => modal.close()}>Done</button>
      {/if}
    </dialog>{/if}
</div>

<style>
  .reconnect {
    max-width: 740px;
    margin: 4vh auto;
    font-size: clamp(1rem, 2.1vw, 1.65rem);
  }
  .reconnect h1 {
    font-size: clamp(2rem, 5vw, 4.5rem);
  }
  .reconnect .stamp {
    align-self: flex-start;
  }
  .display-label {
    display: flex;
    align-items: center;
    gap: 9px;
    font-weight: 800;
    font-size: clamp(1.1rem, 1.8vw, 2.4rem);
    margin-left: auto;
  }

  .demo {
    margin-left: auto;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 26px;
    color: var(--secondary);
    font-weight: 700;
    margin-top: 22px;
  }
  kbd {
    font: 800 0.9rem var(--body);
    background: var(--sheet);
    border: 1.5px solid;
    padding: 1px 6px;
    border-radius: 6px;
    margin-right: 3px;
  }

  .rule {
    display: flex;
    gap: 12px;
    align-items: center;
    margin: 14px 0;
  }
  .rule :global(svg) {
    color: var(--red-text);
  }
  .wait-head {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }
  .parcel {
    width: 78px;
    transform: rotate(-7deg);
    transform-origin: 50% 92%;
  }
  .parcel.moving {
    animation: rock 1.3s ease-in-out infinite alternate;
  }
  @keyframes rock {
    0%,
    25% {
      transform: rotate(-7deg);
    }
    45% {
      transform: translateY(-4px) rotate(7deg);
    }
    70%,
    100% {
      transform: rotate(3deg);
    }
  }
</style>
