<script lang="ts">
  import { untrack } from 'svelte'
  import type { Session } from '../../net/session.svelte'
  import { available } from '../../core/boxes'
  import type { Pack, Settings } from '../../core/types'
  import Icon from './Icon.svelte'
  import { powers, powerIds } from '../../data/powerups'
  let { game, close }: { game: Session; close: () => void } = $props()
  let options = $state<Settings>(untrack(() => structuredClone(game.view!.settings)))
  const packs: Record<Pack, string> = {
    home: 'Home',
    travel: 'Bus / Travel',
    sleepover: 'Sleepover',
    party: 'Party',
    classroom: 'Classroom / Hostel',
  }
  const count = $derived(available(options).length)
  let message = $state('')
  let saving = $state(false)
  $effect(() => {
    if (saving && !game.managing) {
      saving = false
      if (game.notice) message = game.notice
      else close()
    }
  })
  function submit() {
    if (saving || game.managing || !game.canManage) return
    message = ''
    if (options.presets > count) {
      message = 'Only ' + count + ' eligible presets. Choose more packs or lower the count.'
      return
    }
    game.admin({ type: 'configure', settings: $state.snapshot(options) })
    if (game.managing) saving = true
    else if (!game.notice) close()
    else message = game.notice
  }
</script>

<form
  onsubmit={(e) => {
    e.preventDefault()
    submit()
  }}
>
  <h2>House rules</h2>
  <div inert={saving}>
    <div class="pair">
      <label class="field">
        Rounds<input required type="number" min="1" max="30" bind:value={options.rounds} />
      </label>
      <label class="field">
        Dares per player<input required type="number" min="0" max="10" bind:value={options.minimum} />
      </label>
    </div>
    <fieldset>
      <legend>Preset packs</legend>
      {#each Object.entries(packs) as [key, title]}<label>
          <input type="checkbox" value={key} bind:group={options.packs} />{title}
        </label>{/each}
    </fieldset>
    <div class="pair">
      <label class="field">
        Intensity<select bind:value={options.intensity}>
          <option value="chill">Chill</option><option value="normal">Normal</option><option value="wild">
            Wild
          </option>
        </select>
      </label>
      <label class="field">
        Preset count<input required type="number" min="0" max="125" bind:value={options.presets} />
      </label>
    </div>
    <p class="hint">{count} eligible presets. Player dares stay unfiltered by intensity.</p>
    <fieldset>
      <legend>Powerups</legend>
      <div class="cards">
        {#each powerIds as card}
          <label title={powers[card].text}>
            <input type="checkbox" value={card} bind:group={options.powers} /><Icon
              name={card}
            />{powers[card].name}
          </label>
        {/each}
      </div>
      <div class="button-row">
        <button type="button" class="text-button" onclick={() => (options.powers = [...powerIds])}>
          All cards
        </button>
        <button type="button" class="text-button" onclick={() => (options.powers = [])}>No cards</button>
      </div>
    </fieldset>
    <label class="field">
      Gold box chance
      <select bind:value={options.goldChance} disabled={!options.powers.length}>
        {#each [0, 0.1, 0.2, 0.3, 0.5, 1] as chance}<option value={chance}>
            {chance * 100}%
          </option>{/each}
      </select>
    </label>
    <p class="hint">
      {options.powers.length
        ? 'Complete a gold dare to draw one of the enabled cards.'
        : 'Gold boxes are off while cards are disabled.'}
    </p>
    <div class="pair">
      <label class="field">
        Vote (sec)<input required type="number" min="1" max="120" bind:value={options.voteSeconds} />
      </label>
      <label class="field">
        Rating (sec)<input required type="number" min="1" max="120" bind:value={options.ratingSeconds} />
      </label>
    </div>
    <label class="field">
      Optional dare timer (0–600 sec)<input
        required
        type="number"
        min="0"
        max="600"
        bind:value={options.performanceSeconds}
      />
    </label>
  </div>
  {#if message}<p role="alert">{message}</p>{/if}
  <div class="button-row">
    <button type="button" disabled={saving} onclick={close}>Cancel</button><button
      class="mint"
      disabled={saving || game.managing}
      type="submit"
    >
      {saving ? 'Saving…' : 'Save rules'}
    </button>
  </div>
</form>

<style>
  form > div[inert],
  form > div:first-of-type {
    display: grid;
    gap: 14px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(145px, 100%), 1fr));
    gap: 5px;
  }
  .cards label {
    font-size: 0.97rem;
    font-weight: 750;
    margin-right: 0;
  }
  .cards label:has(input:checked) :global(svg) {
    color: var(--red-text);
  }

  form {
    display: grid;
    gap: 16px;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  fieldset {
    min-width: 0;
    border: 2px dashed var(--rule);
    border-radius: 12px;
    padding: 6px 10px;
  }
  legend {
    font-weight: 800;
  }
  fieldset label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-right: 14px;
    min-height: 40px;
  }
</style>
