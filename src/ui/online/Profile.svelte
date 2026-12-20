<script lang="ts">
  import { untrack, onDestroy } from 'svelte'
  import { read, write } from '../../net/session.svelte'
  import type { Look, FaceKind } from '../../net/Transport'
  import Portrait from './Portrait.svelte'
  import Icon from './Icon.svelte'
  let {
    initial,
    save,
    editing = false,
  }: { initial: Look; save: (look: Look, remember: boolean) => void; editing?: boolean } = $props()
  const first = untrack(() => initial)
  let look = $state.raw<Look>({ avatar: first.avatar, photo: first.photo })
  let remember = $state(!!read('dp:remember', true))
  let file: HTMLInputElement
  let crop: HTMLDialogElement
  let canvas: HTMLCanvasElement
  let source: HTMLImageElement | null = null
  let zoom = $state(1),
    x = $state(50),
    y = $state(50)
  let error = $state(''),
    busy = $state(false)
  const faces: FaceKind[] = ['tiger', 'frog', 'bunny']
  function commit(value: Look) {
    look = value
    if (!remember) write('dp:remember', null, true)
    save(value, remember)
  }
  let drag: { id: number; px: number; py: number; x: number; y: number; dx: number; dy: number } | null =
    null
  function beginDrag(e: PointerEvent) {
    if (!source || !e.isPrimary || e.button !== 0) return
    const w = source.naturalWidth,
      h = source.naturalHeight
    const side = Math.min(w, h) / zoom,
      pixels = canvas.clientWidth
    canvas.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      px: e.clientX,
      py: e.clientY,
      x,
      y,
      dx: w > side ? (100 * side) / ((w - side) * pixels) : 0,
      dy: h > side ? (100 * side) / ((h - side) * pixels) : 0,
    }
  }
  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const clamp = (n: number) => Math.min(100, Math.max(0, n))
    x = clamp(drag.x + (drag.px - e.clientX) * drag.dx)
    y = clamp(drag.y + (drag.py - e.clientY) * drag.dy)
    paint()
  }
  function clear() {
    drag = null
    if (source) URL.revokeObjectURL(source.src)
    source = null
  }
  onDestroy(clear)
  function paint() {
    if (!source || !canvas) return
    const w = source.naturalWidth,
      h = source.naturalHeight
    const side = Math.min(w, h) / zoom
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff4dc'
    ctx.fillRect(0, 0, 160, 160)
    ctx.imageSmoothingQuality = 'high'
    // Do not transmit the unseen corners of the circular crop.
    ctx.save()
    ctx.beginPath()
    ctx.arc(80, 80, 80, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(source, ((w - side) * x) / 100, ((h - side) * y) / 100, side, side, 0, 0, 160, 160)
    ctx.restore()
  }
  async function choose() {
    const image = file.files?.[0]
    file.value = ''
    if (!image) return
    error = ''
    if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(image.type) || image.size > 20 * 1024 * 1024) {
      error = 'Choose a supported photo under 20 MB.'
      return
    }
    busy = true
    try {
      clear()
      source = new Image()
      source.src = URL.createObjectURL(image)
      await source.decode()
      if (!source || !source.naturalWidth || source.naturalWidth * source.naturalHeight > 65000000)
        throw Error()
      zoom = 1
      x = y = 50
      paint()
      crop.showModal()
    } catch {
      clear()
      error = 'Couldn’t open that photo. Try a JPG or PNG.'
    } finally {
      busy = false
    }
  }
  function usePhoto() {
    paint()
    for (const quality of [0.82, 0.68, 0.52, 0.35]) {
      const photo = canvas.toDataURL('image/jpeg', quality)
      if (photo.startsWith('data:image/jpeg;') && photo.length <= 24576) {
        commit({ avatar: look.avatar, photo })
        crop.close()
        return
      }
    }
    error = 'Try another photo.'
    crop.close()
  }
</script>

<div class="profile-picker">
  <div class="pick-row">
    <button
      class={['pic', { selected: !!look.photo }]}
      type="button"
      aria-label={look.photo ? 'Choose a different photo' : 'Add photo'}
      onclick={() => file.click()}
      disabled={busy}
    >
      {#if look.photo}<Portrait {look} size={70} />{:else}<Icon name="camera" />{/if}
    </button>
    {#each faces as avatar}
      <button
        class="avatar-choice"
        type="button"
        aria-label={avatar}
        aria-pressed={!look.photo && look.avatar === avatar}
        onclick={() => {
          error = ''
          commit({ avatar, photo: '' })
        }}
      >
        <Portrait look={{ avatar, photo: '' }} size={54} />
      </button>
    {/each}
  </div>
  <input
    hidden
    type="file"
    accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
    bind:this={file}
    onchange={choose}
  />
  <div class="pic-actions">
    <button type="button" class="text-button" onclick={() => file.click()} disabled={busy}>
      {busy ? 'Opening…' : look.photo ? 'Change photo' : 'Use my photo'}
    </button>
    {#if look.photo}<button
        type="button"
        class="text-button"
        onclick={() => commit({ avatar: look.avatar, photo: '' })}
      >
        Remove
      </button>{/if}
  </div>
  {#if look.photo}<p class="hint">Everyone in the room can see this thumbnail.</p>{/if}
  <label class="remember">
    <input
      type="checkbox"
      checked={remember}
      onchange={(e) => {
        remember = e.currentTarget.checked
        commit(look)
      }}
    />Remember {editing ? 'profile' : 'me'} on this device
  </label>
  {#if error}<p role="alert">{error}</p>{/if}
</div>
<dialog class="dp-modal crop" bind:this={crop} onclose={clear} aria-label="Crop your photo">
  <h2>Frame your face</h2>
  <p class="hint">Drag to move or use the sliders. Only the area inside the circle is shared.</p>
  <canvas
    width="160"
    height="160"
    bind:this={canvas}
    aria-label="Photo preview"
    onpointerdown={beginDrag}
    onpointermove={move}
    onlostpointercapture={() => (drag = null)}
  ></canvas>
  {#each ['Zoom', 'Left to right', 'Top to bottom'] as label, i}
    <label>
      {label}<input
        type="range"
        aria-label={label}
        min={i === 0 ? 1 : 0}
        max={i === 0 ? 3 : 100}
        step={i === 0 ? 0.05 : 1}
        value={[zoom, x, y][i]}
        oninput={(e) => {
          const n = e.currentTarget.valueAsNumber
          if (!i) zoom = n
          else if (i === 1) x = n
          else y = n
          paint()
        }}
      />
    </label>
  {/each}
  <div class="button-row">
    <button type="button" onclick={() => crop.close()}>Cancel</button><button
      type="button"
      class="mint"
      onclick={usePhoto}
    >
      Use photo
    </button>
  </div>
</dialog>

<style>
  .pick-row {
    display: flex;
    gap: clamp(8px, 2.7vw, 16px);
    align-items: center;
    justify-content: space-between;
  }
  .pick-row button {
    border: 2.5px solid transparent;
    box-shadow: none;
    padding: 4px;
    width: 22%;
    min-width: 0;
    aspect-ratio: 1;
    max-width: 76px;
    background: var(--cream);
    border-radius: 50%;
  }
  .pick-row button[aria-pressed='true'],
  .pick-row .pic.selected {
    border-color: var(--ink);
    box-shadow: 2px 3px var(--ink);
    background: var(--marigold);
  }
  .pick-row .pic {
    border: 2px dashed var(--ink);
    background: var(--sheet);
  }
  .pic :global(svg) {
    width: 28px;
    height: 28px;
  }
  .pic-actions {
    display: flex;
    gap: 18px;
  }
  .remember {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 0.94rem;
    font-weight: 650;
    min-height: 40px;
  }
  .crop canvas:active {
    cursor: grabbing;
  }
  .crop canvas {
    cursor: grab;
    touch-action: none;
    user-select: none;
    display: block;
    border-radius: 50%;
    border: 3px solid var(--ink);
    margin: 20px auto;
    width: min(200px, 75%, 31dvh);
  }
  .crop label {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 10px;
    align-items: center;
    min-height: 45px;
  }
  .crop input {
    width: 100%;
    min-width: 0;
  }
  .crop .button-row {
    margin-top: 16px;
  }
</style>
