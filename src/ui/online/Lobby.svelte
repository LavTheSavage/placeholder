<script lang="ts">
  import { untrack } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import { promptKey } from '../../core/boxes'
  import { validateDare } from '../../core/validation'
  import Portrait from './Portrait.svelte'
  import Icon from './Icon.svelte'
  import Settings from './Settings.svelte'
  import RoomInvite from './RoomInvite.svelte'
  let { game }: { game: Session } = $props()
  let v = $derived(game.view!)
  let options = $derived(v.settings)
  let list = $derived(v.players.filter((p) => !p.spectator))
  let ready = $derived(list.filter((p) => p.ready && p.online).length)
  let submitted = $derived(v.me?.submissions ?? [])
  let fields = $state<string[]>(untrack(() => game.draft() ?? [...submitted]))
  let stored = $state(false)
  let error = $state('')
  let invalid = $state(-1)
  let progress = $derived.by(() => {
    const unique = new Set<string>()
    for (const text of fields)
      if (text.trim()) {
        try {
          unique.add(promptKey(validateDare(text)))
        } catch {
          /* incomplete draft */
        }
      }
    return unique.size
  })
  function drafts() {
    return fields.filter((d) => d.trim()).map(validateDare)
  }
  let saved = $derived.by(() => {
    if (!submitted.length) return false
    try {
      return JSON.stringify(drafts()) === JSON.stringify(submitted)
    } catch {
      return false
    }
  })
  let changed = $derived(!saved && (submitted.length > 0 || fields.some((d) => d.trim())))
  let rules: HTMLDialogElement
  let editing = $state(false)
  $effect(() => {
    while (fields.length < Math.max(options.minimum, 1)) fields.push('')
  })
  // A private draft is never sent until the player explicitly submits it.
  $effect(() => {
    const text = changed ? [...fields] : null
    stored = untrack(() => game.keepDraft(text))
  })
  $effect(() => {
    if (editing && !game.canManage) rules.close()
  })
  function undo() {
    invalid = -1
    error = ''
    fields = [...submitted]
  }
  function submit() {
    error = ''
    invalid = -1
    const dares: string[] = []
    const seen = new Map<string, number>()
    for (const [i, text] of fields.entries()) {
      if (!text.trim()) continue
      try {
        const value = validateDare(text)
        const key = promptKey(value)
        const first = seen.get(key)
        if (first !== undefined) throw Error('This matches dare ' + (first + 1) + '. Try another idea.')
        seen.set(key, i)
        dares.push(value)
      } catch (e) {
        invalid = i
        error = 'Dare ' + (i + 1) + ' · ' + (e as Error).message
        document.getElementById('prompt-' + i)?.focus()
        return
      }
    }
    try {
      if (dares.length < options.minimum) {
        error = 'Write at least ' + options.minimum + ' dares.'
        return
      }
      if (!dares.length && !submitted.length) {
        error = 'Write a dare first, or wait for the host.'
        return
      }
      game.act({ type: 'submitDares', dares })
    } catch (e) {
      error = (e as Error).message
    }
  }
</script>

<div class="split">
  <div class="column">
    <div class="section-head">
      <h1>Lobby</h1>
      {#if game.canManage}<button
          disabled={game.managing}
          onclick={() => {
            editing = true
            rules.showModal()
          }}
        >
          <Icon name="settings" />Rules
        </button>{/if}
    </div>
    {#if game.canManage}
      <div class="quick">
        <button
          class="mint"
          disabled={game.managing}
          onclick={() =>
            game.admin({
              type: 'configure',
              settings: { minimum: 0, rounds: 1, presets: 10, packs: ['home'], intensity: 'normal' },
            })}
        >
          <Icon name="double" />Quick round
        </button>
        <span>One round, 10 presets, no writing required.</span>
      </div>
    {/if}
    {#if game.controller}
      <div class="controller">
        <Icon name="screen" />{game.canManage ? 'You control the shared screen' : 'Phone controller'} · {options.minimum
          ? 'Save your dares below.'
          : 'Ready to play! Dares are optional.'}
      </div>
    {:else}<RoomInvite {game} />{/if}
    <div class="section-head">
      <h3>Players · {list.length}/10</h3>
      <b>{ready} ready</b>
    </div>
    <div class="roster">
      {#each list as p}
        <div class="roster-item">
          <Portrait look={game.looks[p.id]} />
          <div class="player-name">
            <strong>{p.name}</strong>{p.id === game.id ? ' (you)' : ''}{#if p.id === game.captain}<small>
                Host
              </small>{/if}
          </div>
          <span class={['chip', { ready: p.online && p.ready }]}>
            {!p.online ? 'Away' : p.ready ? 'Ready' : 'Writing'}
          </span>
          {#if game.canManage && p.id !== game.id && !p.online}<button
              class="round-button"
              aria-label={'Remove ' + p.name}
              onclick={() => game.admin({ type: 'remove', id: p.id })}
            >
              <Icon name="x" />
            </button>{/if}
        </div>
      {/each}
    </div>
    <p class="hint">
      {options.rounds}
      {options.rounds === 1 ? 'round' : 'rounds'} · {options.presets} presets · {options.voteSeconds}s
      vote · {options.powers.length}
      {options.powers.length === 1 ? 'powerup' : 'powerups'} enabled
      {#if options.powers.length}
        · {Math.round(options.goldChance * 100)}% gold chance{/if}
    </p>
  </div>
  <section class="sheet column">
    <div class="eyebrow">Only you can see these here</div>
    <div class="section-head">
      <h2>Write your dares</h2>
      {#if options.minimum}
        <b
          class={['count', { enough: progress >= options.minimum }]}
          aria-label={progress + ' distinct dares, ' + options.minimum + ' required'}
        >
          {progress} / {options.minimum}
        </b>
      {/if}
    </div>
    <p>
      {options.minimum ? 'At least ' + options.minimum + ' each.' : 'Custom dares are optional.'} Keep it kind
      and safe. No names or hints.
    </p>
    <form
      onsubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {#each fields as value, i}
        {#if invalid === i}<p role="alert" id="prompt-error">{error}</p>{/if}
        <label class="dare-field">
          <span>{i + 1}</span><textarea
            aria-label={'Dare ' + (i + 1)}
            rows="2"
            placeholder={i === 0 ? 'Do your best robot dance…' : 'Write a dare…'}
            id={'prompt-' + i}
            aria-invalid={i === invalid}
            aria-describedby={i === invalid ? 'prompt-error' : undefined}
            oninput={() => {
              error = ''
              invalid = -1
            }}
            bind:value={fields[i]}></textarea>
          <small class={{ long: [...value].length > 140 }}>{[...value].length}/140</small>
        </label>
      {/each}
      {#if fields.length < 100}<button type="button" class="text-button" onclick={() => fields.push('')}>
          <Icon name="add" />Add a dare
        </button>{/if}
      {#if error && invalid === -1}<p role="alert">{error}</p>{/if}
      {#if changed && !game.pending}
        <div class="draft">
          <p class="hint">
            {stored ? 'Private draft in this tab.' : 'Keep this tab open. Draft storage unavailable.'}
            {submitted.length ? 'Your previous list is still in the room.' : 'Save to submit.'}
          </p>
          {#if submitted.length}<button type="button" class="text-button" onclick={undo}>
              Undo edits
            </button>{/if}
        </div>
      {/if}
      <button class="wide mint" type="submit" disabled={game.pending || saved}>
        {saved ? 'Dares saved' : submitted.length ? 'Update dares' : 'Save dares'}<Icon name="check" />
      </button>
    </form>
    {#if game.canManage}
      <button
        class="wide yellow"
        disabled={game.managing || list.length < 2 || ready !== list.length || changed}
        onclick={() => game.admin({ type: 'start' })}
      >
        Start game<Icon name="arrow" />
      </button>
      {#if list.length < 2}<p class="hint">
          Invite at least one friend to start.
        </p>{:else if ready !== list.length}<p class="hint">
          Waiting for everyone to be ready.
        </p>{:else if changed}<p class="hint">Save your changes before starting.</p>{/if}
    {:else}<p class="hint">Your host starts the game when everyone’s ready.</p>{/if}
  </section>
</div>
<dialog class="dp-modal" aria-label="House rules" bind:this={rules} onclose={() => (editing = false)}>
  {#if editing}<Settings {game} close={() => rules.close()} />{/if}
</dialog>

<style>
  .quick {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }
  .quick span {
    font-size: 0.95rem;
    flex: 1;
    min-width: 130px;
    font-weight: 650;
  }

  .controller {
    background: var(--mint);
    padding: 12px 16px;
    border: var(--outline);
    border-radius: 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 800;
  }
  .count {
    white-space: nowrap;
    padding: 4px 12px;
    border-radius: 99px;
    background: var(--marigold);
    color: var(--ink);
    border: 2px solid var(--ink);
    rotate: 3deg;
  }
  .count.enough {
    background: var(--mint);
  }
  .dare-field textarea[aria-invalid='true'] {
    border-color: var(--red-text);
    background: #fff1ef;
  }
  .draft {
    padding: 9px 12px;
    background: var(--cream);
    border-radius: 12px;
    border-left: 4px solid var(--marigold);
  }
  .dare-field {
    display: flex;
    position: relative;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }
  .dare-field span {
    font-family: var(--display);
    font-weight: 800;
    min-width: 20px;
  }
  .dare-field textarea {
    scroll-margin-top: 96px;
    padding-bottom: 24px;
    resize: vertical;
  }
  .dare-field small {
    position: absolute;
    bottom: 5px;
    right: 17px;
    color: var(--secondary);
    font-weight: 700;
  }
  .dare-field small.long {
    color: var(--red-text);
  }
  .roster-item {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 60px;
    border-bottom: 1.5px dashed var(--rule);
    padding: 5px 0;
  }
  .player-name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .player-name small {
    display: block;
    font-weight: bold;
  }
  .chip {
    font-weight: 800;
    font-size: 0.87rem;
    border-radius: 24px;
    background: var(--paper-shadow);
    padding: 5px 12px;
  }
  .chip.ready {
    background: var(--mint);
  }
  form .wide {
    margin-top: 10px;
  }
</style>
