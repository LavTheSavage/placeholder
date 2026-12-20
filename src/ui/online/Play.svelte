<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import { audio } from '../../audio/engine'
  import Gift from '../shared/Gift.svelte'
  import Portrait from './Portrait.svelte'
  import Clock from './Clock.svelte'
  import Score from './Score.svelte'
  import Icon from './Icon.svelte'
  import Burst from './Burst.svelte'
  import Dock from '../phone/Dock.svelte'
  import ScreenDeck from '../screen/ScreenDeck.svelte'
  import Boxes from './Boxes.svelte'
  import twists from '../../data/twists.json'
  import Hand from './Hand.svelte'
  import CardActions from './CardActions.svelte'
  import { powers } from '../../data/powerups'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let phase = $derived(v.phase)
  let me = $derived(v.me)
  let active = $derived(v.players.find((p) => p.id === v.performer)!)
  let mine = $derived(me?.id === active.id)
  let players = $derived(v.players.filter((p) => !p.spectator))
  let next = $derived(
    v.turn < v.order.length * v.settings.rounds
      ? v.players.find((p) => p.id === v.order[v.turn % v.order.length])
      : null,
  )
  let last = $derived(v.history.at(-1))
  let vote = $derived(phase === 'completion')
  let modifier = $derived(twists.find((t) => t.id === v.twist))
  let attacker = $derived(v.players.find((p) => p.id === v.attack?.actor)?.name)
  let story = $derived(
    v.attack
      ? {
          double: attacker + ' doubled the dare and the points!',
          swap: attacker + ' passed this dare to ' + active.name + '!',
          steal: attacker + ' is after one of ' + active.name + '’s cards!',
          twist: attacker + ' picked ' + modifier?.label + '!',
        }[v.attack.card]
      : '',
  )
  let pickup = $state('')
  let beforeHand: string[] = []
  let wasPending = false
  let oldHand = -1,
    oldRound = 0,
    lastBox = 0,
    lastTwist: string | null = null
  let pending = $derived(game.pending)
  let opening = $state(false)
  let duration = $derived(
    phase === 'reaction'
      ? 5
      : phase === 'perform'
        ? v.multiplier * v.settings.performanceSeconds
        : vote
          ? v.settings.voteSeconds
          : v.settings.ratingSeconds,
  )
  let previous = '',
    attack = ''
  let animation: ReturnType<typeof setTimeout>
  let sound: ReturnType<typeof setTimeout>
  function reset() {
    clearTimeout(animation)
    clearTimeout(sound)
    opening = false
  }
  let hold = $state(false)
  let guard: ReturnType<typeof setTimeout>
  onDestroy(() => {
    reset()
    clearTimeout(guard)
  })
  $effect(() => {
    const wasReaction = previous.startsWith('reaction')
    const key = phase + '-' + v.turn + '-' + (v.selected?.id ?? '')
    if (previous !== key) {
      reset()
      if (['completion', 'rating', 'reaction', 'perform', 'result'].includes(phase)) {
        clearTimeout(guard)
        hold = true
        guard = setTimeout(() => (hold = false), 350)
      }
      pickup = ''
      if (phase === 'pick') audio.play('turn')
      if (phase === 'reaction') {
        audio.play(v.selected?.gold ? 'gold' : 'select')
        sound = setTimeout(() => audio.play('shake'), 350)
      }
      if (phase === 'perform') {
        opening = true
        if (v.reflected && previous.startsWith('reaction')) audio.play('reflect')
        else if (v.attack?.card === 'steal' && previous.startsWith('reaction')) audio.play('steal')
        else if (previous.startsWith('perform') && lastBox !== v.selected?.id) audio.play('power')
        audio.play('open')
        sound = setTimeout(() => audio.play(v.selected?.gold ? 'gold' : 'reveal'), 420)
        animation = setTimeout(() => (opening = false), 900)
      }
      if (phase === 'result')
        audio.play(last?.outcome === 'blocked' ? 'block' : last?.outcome === 'done' ? 'success' : 'nope')
      previous = key
    }
    const count = me ? me.hand.length + me.offers.length : 0
    if (me && oldHand >= 0 && count > oldHand) {
      const prize = me.offers.at(-1) ?? me.hand.at(-1)
      if (prize) {
        const reason =
          phase === 'pick' && oldRound !== v.round
            ? 'Catch-up'
            : phase === 'result'
              ? 'Gold reward'
              : 'Stolen card'
        pickup = reason + ' · ' + powers[prize].name
        if (phase === 'result') audio.play('gold')
      }
    }
    // Report a stolen card to its owner only. The room sees the public play.
    if (
      me &&
      wasReaction &&
      phase === 'perform' &&
      v.attack?.card === 'steal' &&
      mine &&
      me.hand.length < beforeHand.length
    ) {
      const missing = beforeHand.slice()
      for (const card of me.hand) {
        const i = missing.indexOf(card)
        if (i >= 0) missing.splice(i, 1)
      }
      const lost = missing[0] as keyof typeof powers
      if (lost) pickup = attacker + ' took your ' + powers[lost].name
    } else if (wasPending && me && !me.offers.length && count <= oldHand) pickup = ''
    beforeHand = me?.hand ?? []
    wasPending = !!me?.offers.length
    oldHand = count
    oldRound = v.round
    if (phase === 'perform' && v.twist && lastBox === v.selected?.id && !lastTwist) audio.play('power')
    lastTwist = v.twist
    lastBox = v.selected?.id ?? 0
    const tag = v.attack?.actor ?? ''
    if (attack !== tag && tag) audio.play('power')
    attack = tag
  })
  function cast(yes: boolean) {
    audio.play('vote')
    game.act({ type: vote ? 'vote' : 'rate', yes })
  }
</script>

<div class={['match', { crowded: players.length > 6, handset: !!me && !game.screen }]}>
  <div class="left column">
    {#key v.turn + '-' + active.id}
      <div class="turn-info">
        <div class="spot">
          <Portrait look={game.looks[active.id]} size={132} />
        </div>
        <div class="who">
          <div class="stamp">Round {v.round} / {v.settings.rounds}</div>
          <h1>{mine ? 'Your turn!' : active.name + '’s turn!'}</h1>
        </div>
      </div>
    {/key}
    {#if me && !game.screen}
      <div class="pocket">
        <b>
          {game.canManage
            ? 'You’re hosting'
            : game.controller
              ? 'Host · ' + (players.find((p) => p.id === game.captain)?.name ?? 'Connecting…')
              : game.profile.name}
        </b><span>
          {3 - (players.find((p) => p.id === game.id)?.skips ?? 0)}
          {(players.find((p) => p.id === game.id)?.skips ?? 0) === 2 ? 'skip' : 'skips'} left
        </span>
      </div>
    {/if}
    {#if game.canManage && v.canBonus}
      <button
        class="play-mini mint"
        disabled={game.managing || pending}
        onclick={() => game.admin({ type: 'chooseBonus' })}
      >
        <Icon name="dice" />Play a minigame<Icon name="star" />
      </button>
    {/if}
    {#if pickup}<b class="pickup" role="status"><Icon name="star" />{pickup}</b>{/if}
    {#if !me && !game.screen}<p class="hint">You’re watching. You’ll play in the next game.</p>{/if}
    {#if !active.online && ['pick', 'perform'].includes(phase)}
      <p>{active.name} is reconnecting…</p>
      {#if game.canManage}<button onclick={() => game.admin({ type: 'forfeitAbsent' })}>
          Pass this turn for free
        </button>{/if}
    {/if}
  </div>
  <section class="sheet stage" aria-live="polite">
    {#if phase === 'pick'}
      {#if game.screen}<ScreenDeck {game} />{:else}{#key v.me?.ticket.stage}<Boxes
            {game}
            {mine}
          />{/key}{/if}
    {:else if phase === 'reaction'}
      <div class="reaction">
        <div class="hop"><Gift number={v.selected!.id} gold={v.selected!.gold} /></div>
        {#if v.deadline}<Clock deadline={v.deadline} offset={game.offset} {duration} />{/if}
      </div>
      <h2>{v.attack ? powers[v.attack.card].name + '!' : 'Brave choice.'}</h2>
      {#if v.attack}<p class="flight"><Icon name={v.attack.card} />{story}</p>
      {:else}<p>
          {mine
            ? 'Get ready for the reveal.'
            : me && me.hand.some((c) => ['double', 'twist', 'swap', 'steal'].includes(c))
              ? 'Play a card before it opens.'
              : 'Watch the countdown.'}
        </p>{/if}
      {#if !game.screen}<CardActions {game} locked={hold} />{/if}
    {:else if phase === 'perform'}
      {#if opening}
        <div class="pop-box"><Gift number={v.selected!.id} gold={v.selected!.gold} /></div>
        <Burst />
      {/if}
      {#key v.selected?.id}
        <div class={['flipped column', { long: (v.dare?.length ?? 0) > 82 }]}>
          {#if v.selected?.gold}<b class="gold-ticket">
              <Icon name="crown" />Gold · Finish for a card
            </b>{/if}
          {#if v.reflected}<b class="shield double">
              <Icon name="reflect" />Reflected to {active.name}!
            </b>
          {:else if v.attack?.card === 'steal'}<b class="shield double">
              <Icon name="steal" />{attacker} stole a card!
            </b>
          {:else if v.attack?.card === 'swap'}<b class="shield double">
              <Icon name="swap" />Swapped to {active.name}
            </b>{/if}
          <div class="eyebrow">Box {v.selected?.id} · {v.multiplier * 2} points</div>
          {#if v.multiplier === 2}<strong class="double">
              <Icon name="double" />Double the amount or time!
            </strong>{/if}
          {#if modifier}<strong class="twist">
              <Icon name="twist" />Twist · {modifier.label}
            </strong>{#if modifier.hint}<small>{modifier.hint}</small>{/if}{/if}
          <h2>{v.dare}</h2>
        </div>
      {/key}
      {#if v.deadline}<Clock deadline={v.deadline} offset={game.offset} {duration} />{/if}
      {#if mine}
        {#key v.selected?.id}<CardActions {game} locked={opening} />{/key}
        {#if me?.canTime}<button
            class="text-button"
            disabled={pending || opening}
            onclick={() => game.act({ type: 'startTimer' })}
          >
            <Icon name="timer" />Start {duration}s timer
          </button>{/if}
        <div class="button-row">
          <button
            disabled={opening || pending || active.skips >= 3}
            onclick={() => game.act({ type: 'skip' })}
          >
            {active.skips >= 3 ? 'No skips left' : 'Skip (' + (3 - active.skips) + ' left)'}
          </button>
          <button
            disabled={opening || pending}
            class="mint"
            onclick={() => game.act({ type: 'finish' })}
          >
            Vote now<Icon name="check" />
          </button>
        </div>
        {#if active.skips >= 3}<p class="hint">You can always say no and tap Vote now.</p>{/if}
      {:else if game.demo}
        <div class="button-row">
          <button disabled={opening} onclick={() => game.simulate({ type: 'skip' })}>
            Skip (3 left)
          </button>
          <button class="mint" disabled={opening} onclick={() => game.simulate({ type: 'finish' })}>
            Vote now<Icon name="check" />
          </button>
        </div>
      {:else}<p>{active.name} will start the vote.</p>{/if}
    {:else if vote || phase === 'rating'}
      <p class="eyebrow">{vote ? 'Completion vote' : 'Private rating'}</p>
      <h2>{vote ? 'Did ' + active.name + ' do it?' : 'Did you like this dare?'}</h2>
      {#if v.multiplier === 2}<b class="double"><Icon name="double" />Double Dare</b>{/if}
      {#if modifier}<b class="twist"><Icon name="twist" />Twist · {modifier.label}</b>{/if}
      <p>{v.dare}</p>
      {#if v.deadline}<Clock deadline={v.deadline} offset={game.offset} {duration} />{/if}
      {#if !me || (vote && mine)}
        <p>
          {me
            ? 'Your friends decide this one.'
            : game.demo
              ? 'Demo players are voting…'
              : game.screen
                ? vote
                  ? 'Vote on your phones.'
                  : 'Rate privately on your phones.'
                : 'Voting in progress…'}
        </p>
      {:else if vote ? me.voted : me.rated}
        <p class="voted"><Icon name="check" />Vote in!</p>
      {:else}
        <div class="button-row ballots">
          <button class="no" disabled={hold || pending} onclick={() => cast(false)}>
            <Icon name={vote ? 'x' : 'thumb'} flip={!vote} />{vote ? 'Nope' : 'Dislike'}
          </button>
          <button class="mint" disabled={hold || pending} onclick={() => cast(true)}>
            <Icon name={vote ? 'check' : 'thumb'} />{vote ? 'Done!' : 'Like'}
          </button>
        </div>
      {/if}
      {#if vote}
        <div class="tallies">
          {#each ['yes', 'no'] as side}
            <div>
              <b>{side === 'yes' ? 'Done' : 'Nope'} {side === 'yes' ? v.tally.yes : v.tally.no}</b>
              <div class="tokens">
                {#each Array(side === 'yes' ? v.tally.yes : v.tally.no) as _}<i></i>{/each}
              </div>
            </div>
          {/each}
        </div>
      {:else}<p class="hint">Only the total counts. Your own dare earns no self-vote.</p>{/if}
    {:else if phase === 'decision'}
      <h2>No votes came in.</h2>
      {#if game.canManage}
        <button
          class="mint"
          disabled={game.managing}
          onclick={() => game.admin({ type: 'resolve', decision: 'reopen' })}
        >
          Reopen vote
        </button>
        <button
          disabled={game.managing}
          onclick={() => game.admin({ type: 'resolve', decision: 'void' })}
        >
          Discard vote
        </button>
        <p class="hint">End this turn without points or a skip.</p>
      {:else}<p>Waiting for the phone host to reopen or discard this vote.</p>{/if}
    {:else if phase === 'result' && last}
      {#if last.outcome === 'done'}<Burst />{/if}
      <p class="eyebrow">Box {last.box} · {active.name}</p>
      <h2>
        {last.outcome === 'done'
          ? 'Nailed it!'
          : last.outcome === 'nope'
            ? 'Better luck next time!'
            : last.outcome === 'void'
              ? 'Vote discarded'
              : last.outcome === 'blocked'
                ? 'Blocked!'
                : last.outcome === 'absent'
                  ? 'Turn passed'
                  : 'Skipped!'}
      </h2>
      {#if last.gold && last.outcome === 'done'}<b class="gold-ticket">
          <Icon name="crown" />{active.name} earned a card!
        </b>{/if}
      <strong class="points">{last.points > 0 ? '+' : ''}{last.points} pts</strong>
      {#if last.outcome === 'done' || last.outcome === 'nope'}
        <p>{last.completion.yes} Done · {last.completion.no} Nope</p>
      {/if}
      {#if game.canManage}
        <button
          data-advance
          class="yellow"
          disabled={hold || game.managing || pending}
          onclick={() => game.admin({ type: 'next' })}
        >
          {v.turn === v.settings.rounds * v.order.length ? 'Start awards' : 'Next turn'}<Icon
            name="arrow"
          />
        </button>
      {:else}<p>
          {v.turn === v.settings.rounds * v.order.length
            ? 'The host starts the awards.'
            : 'The host starts the next turn.'}
        </p>{/if}
    {/if}
  </section>
  <aside class="extras column">
    {#if me && v.settings.powers.length}<Hand {game} />{/if}
    {#if game.screen}
      <div class="section-head score-head">
        <h3><Icon name="crown" />Scores</h3>
        <b>Turn {v.turn} / {v.order.length * v.settings.rounds}</b>
      </div>
    {:else}<h3>Scores</h3>{/if}
    <div class="board-scores">
      {#each game.screen ? [...players].sort((a, b) => b.score - a.score) : players as p (p.id)}
        <div class={['player', { current: p.id === active.id }]}>
          <Portrait look={game.looks[p.id]} size={game.screen && players.length < 7 ? 56 : 44} /><strong>
            {p.name}{p.id === game.id ? ' · you' : ''}{p.online ? '' : ' · away'}
          </strong><Score points={p.score} />
        </div>
      {/each}
    </div>
    {#if game.screen}
      <div class="upnext">
        <Icon name="arrow" />{next ? 'Up next · ' + next.name : 'Last turn before awards'}
      </div>
    {:else}<small>Writer bonuses land at the end.</small>{/if}
  </aside>
</div>

{#if me && !game.screen}<Dock {game} />{/if}

<style>
  .play-mini {
    align-self: center;
    min-width: min(100%, 265px);
    font-size: 1.08rem;
    gap: 12px;
  }
  .play-mini :global(svg:last-child) {
    fill: var(--marigold);
  }
  .pocket {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-weight: 650;
  }
  .pocket span {
    background: var(--sheet);
    padding: 4px 12px;
    border: 2px solid;
    border-radius: 18px;
    font-size: 0.92rem;
    flex: none;
  }
  .pocket b {
    font-size: 1.05rem;
  }

  .score-head h3,
  .upnext {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .score-head h3 :global(svg) {
    fill: var(--marigold);
    width: 1em;
    height: 1em;
  }
  .upnext {
    font-weight: 800;
    color: var(--secondary);
    font-size: clamp(1rem, 1.4vw, 1.5rem);
  }

  .match {
    display: grid;
    grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.3fr);
    gap: 26px var(--gap);
    margin-top: var(--gap);
    grid-template-rows: auto 1fr;
    align-items: start;
  }
  .stage {
    grid-column: 2;
    grid-row: 1/3;
    min-height: 420px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 18px;
    position: relative;
    isolation: isolate;
    overflow: hidden;
  }
  .stage > * {
    max-width: 100%;
  }
  .turn-info {
    display: flex;
    align-items: center;
    gap: 6%;
    padding: 14px 0 12px;
  }
  .who {
    animation: slide 0.4s var(--spring);
    min-width: 0;
  }
  .who h1 {
    margin-top: 12px;
    font-size: clamp(2.4rem, 4.1vw, 3.7rem);
  }
  .spot {
    position: relative;
    width: 28%;
    flex: none;
    max-width: 132px;
  }
  .spot:before {
    content: '';
    inset: -13%;
    position: absolute;
    z-index: -1;
    background: var(--marigold);
    clip-path: polygon(
      50% 0,
      60% 16%,
      78% 6%,
      79% 26%,
      98% 30%,
      87% 47%,
      100% 62%,
      79% 68%,
      79% 90%,
      60% 82%,
      50% 100%,
      39% 82%,
      21% 91%,
      21% 70%,
      0 64%,
      12% 49%,
      1% 33%,
      21% 26%,
      20% 6%,
      40% 16%
    );
    animation: sweep 0.52s var(--spring);
  }
  .hop,
  .pop-box {
    width: min(155px, 48%);
    transform-origin: bottom center;
  }
  .hop {
    animation:
      hop 0.55s var(--spring),
      shake 0.38s 0.65s ease-in-out infinite alternate;
  }
  .pop-box {
    position: absolute;
    top: 22%;
    pointer-events: none;
    animation: pop 0.78s ease-out both;
    z-index: 2;
  }
  .pop-box :global(.bow) {
    transform-origin: 50% 28%;
    animation: unwind 0.46s ease-out both;
  }
  @keyframes unwind {
    30% {
      transform: scale(0.82, 1.15);
    }
    to {
      opacity: 0;
      transform: translateY(-24px) scale(1.8, 0.25) rotate(12deg);
    }
  }
  .pop-box :global(.lid) {
    transform-origin: 50% 40%;
    animation: lift 0.62s 0.12s ease-out both;
  }
  .flipped {
    animation: flip 0.53s 0.34s var(--spring) both;
    align-items: center;
  }
  .flipped h2 {
    line-height: 1.08;
    letter-spacing: -0.04em;
  }
  .double,
  .flight,
  .twist,
  .gold-ticket,
  .pickup,
  .voted {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 11px;
    border: 2px solid var(--ink);
    border-radius: 10px;
    font-weight: 850;
    color: var(--ink);
    background: var(--marigold);
    rotate: -2deg;
  }
  .flight {
    position: relative;
    animation: fly 0.5s var(--spring);
    box-shadow:
      -4px 3px var(--ink),
      -11px 5px var(--tomato),
      -18px 7px var(--marigold);
  }
  .points {
    font: 800 3.7rem/1 var(--display);
    rotate: -6deg;
    background: var(--marigold);
    border: var(--outline);
    padding: 10px 18px 12px;
    border-radius: 20px;
    box-shadow: var(--button-shadow);
    animation: hop 0.5s var(--spring);
    margin: 8px;
  }
  .shield,
  .voted {
    background: var(--mint);
    rotate: 2deg;
  }
  .player,
  .tallies,
  .tokens {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .twist {
    background: #ffb69a;
    rotate: 1deg;
  }
  .gold-ticket,
  .pickup {
    background: #ffdc6c;
    box-shadow: 2px 3px var(--ink);
    rotate: 2deg;
  }
  .pickup {
    width: fit-content;
    background: var(--mint);
    animation: drop 0.36s var(--spring);
  }
  .reaction {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 26px;
    width: 100%;
    max-width: 290px;
  }
  .reaction :global(.clock) {
    margin: 0;
  }
  .reaction .hop {
    width: min(123px, 44%);
  }
  .board-scores {
    display: grid;
    gap: 7px;
  }
  .player {
    padding: 7px 11px;
    border: 2px solid transparent;
    border-radius: 16px;
    line-height: 1.2;
  }
  .player strong {
    flex: 1;
    text-align: left;
    min-width: 0;
  }
  .player.current {
    border-color: var(--ink);
    background: var(--marigold);
    box-shadow: 2px 3px var(--ink);
  }
  .ballots {
    width: 100%;
  }
  .ballots button {
    flex: 1;
    min-height: 68px;
    font-size: clamp(1.15rem, 2.7vw, 1.5rem);
    padding: 10px;
    gap: 6px;
  }
  .no {
    background: #ffab99;
  }
  .tallies {
    width: 100%;
    justify-content: space-around;
  }
  .tallies > div {
    width: 46%;
  }
  .tokens {
    min-height: 19px;
    gap: 3px;
    margin: 5px auto 0;
    justify-content: center;
  }
  .tokens i {
    width: 15px;
    aspect-ratio: 1;
    display: block;
    border: 2px solid var(--ink);
    background: var(--mint);
    border-radius: 50%;
    animation: drop 0.3s var(--spring);
  }
  .tallies > div + div i {
    background: var(--tomato);
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-14px);
    }
  }
  @keyframes slide {
    from {
      opacity: 0.1;
      transform: translateX(-24px) rotate(-6deg);
    }
  }
  @keyframes sweep {
    from {
      opacity: 0.1;
      transform: rotate(-54deg) scale(0.4);
    }
  }
  @keyframes hop {
    0% {
      transform: scale(0.9);
    }
    25% {
      transform: scale(1.18, 0.78);
    }
    60% {
      transform: translateY(-22px) scale(0.85, 1.16);
    }
    85% {
      transform: scale(1.05, 0.94);
    }
  }
  @keyframes shake {
    from {
      transform: rotate(-4deg);
    }
    to {
      transform: rotate(4deg);
    }
  }
  @keyframes pop {
    0% {
      transform: scale(1);
    }
    18% {
      transform: scale(1.13, 0.85);
    }
    36% {
      transform: scale(0.95, 1.15);
    }
    65% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translateY(80px) scale(0.64);
    }
  }
  @keyframes lift {
    to {
      transform: translate(-42px, -195px) rotate(-40deg);
      opacity: 0;
    }
  }
  @keyframes flip {
    from {
      opacity: 0;
      transform: perspective(550px) rotateX(75deg) scale(0.45) translateY(75px);
    }
  }
  @keyframes fly {
    from {
      opacity: 0;
      transform: translate(-80%, 130%) scale(0.6) rotate(-15deg);
    }
  }
  @media (max-width: 780px) {
    .match {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .match > * {
      width: 100%;
    }
    .stage {
      min-height: 350px;
      gap: 14px;
      padding: 20px 16px;
    }
    .turn-info {
      padding: 4px 6px;
      gap: 17px;
    }
    .who h1 {
      font-size: clamp(1.86rem, 7.5vw, 2.55rem);
      margin-top: 7px;
    }
    .spot {
      width: min(20%, 74px);
    }
    .who .stamp {
      font-size: 0.78rem;
      padding: 4px 8px;
    }
    .extras {
      margin-top: 6px;
    }
    .stage .button-row {
      gap: 10px;
    }
    .stage .button-row button {
      padding-inline: 10px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pop-box {
      display: none;
    }
    .flipped {
      animation: none;
    }
  }
</style>
