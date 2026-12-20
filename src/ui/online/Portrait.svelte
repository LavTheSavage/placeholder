<script lang="ts">
  import Face from '../shared/Face.svelte'
  import type { Look } from '../../net/Transport'
  let { look, size = 48 }: { look?: Look; size?: number } = $props()
  let failed = $state('')
</script>

<span class="portrait" style:width={size + 'px'} aria-hidden="true">
  {#if look?.photo && failed !== look.photo}
    <img
      alt=""
      src={look.photo}
      onerror={() => {
        failed = look?.photo ?? ''
      }}
    />
  {:else}
    <Face kind={look?.avatar ?? 'tiger'} />
  {/if}
</span>

<style>
  .portrait {
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    max-width: 100%;
    flex-shrink: 0;
  }
  .portrait img {
    display: block;
    width: 100%;
    height: 100%;
    border: 2.5px solid var(--ink);
    object-fit: cover;
    border-radius: 50%;
    background: var(--cream);
  }
</style>
