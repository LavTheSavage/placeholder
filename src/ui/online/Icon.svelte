<script lang="ts">
  const shapes = {
    dice: 'M3 3h18v18H3z M7 7h.2m9.6 0h.2M12 12h.2M7 17h.2m9.6 0h.2',
    screen: 'M3 4h18v13H3zM12 17v4m-5 0h10',
    full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    shrink: 'M3 9h6V3m6 0v6h6m0 6h-6v6M9 21v-6H3',
    play: 'M6 3l14 9L6 21z',
    sound: 'M4 9h4l5-4v14l-5-4H4z M16 9q3 3 0 6 M19 5q7 7 0 14',
    mute: 'M4 9h4l5-4v14l-5-4H4z M17 10l5 5m0-5-5 5',
    help: 'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M9 9q0-3 3-3c3.6 0 4 4 1.4 5.4Q12 12 12 14m0 3v.2',
    camera: 'M3 7h4l2-3h6l2 3h4v13H3z M8 13a4 4 0 1 0 8 0 4 4 0 0 0-8 0',
    arrow: 'M3 12h17m-7-7 7 7-7 7',
    check: 'M4 12l5 5L20 6',
    x: 'M5 5l14 14M5 19 19 5',
    copy: 'M8 8h12v13H8z M4 16V3h12',
    settings: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 4h4v6H8zM13 14h4v6h-4z',
    leave: 'M11 4H4v16h7M9 12h12m-5-5 5 5-5 5',
    add: 'M4 12h16m-8-8v16',
    timer: 'M4 14a8 8 0 1 0 16 0 8 8 0 0 0-16 0M10 2h4m-2 4V2m0 8v4l3 1',
    block: 'M12 2l8 4v5q0 7-8 11-8-4-8-11V6zM8 12l3 3 5-6',
    double: 'M13 2 4 14h7l-1 8 10-13h-8z',
    swap: 'M3 7h17l-4-4m4 4-4 4M21 17H4l4 4m-4-4 4-4',
    steal: 'M2 8q4 0 10 2 5-2 10-2-1 13-10 8Q3 21 2 8Zm5 4 2 1m6 0 2-1',
    reflect: 'M8 4 3 9l5 5M4 9h10q7 0 7 6 0 5-6 5H9M15 2v4m-2-2h4',
    peek: 'M2 12Q12-3 22 12 12 27 2 12Zm7 0a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
    reroll: 'M20 8a9 9 0 1 0 0 8M20 3v6h-6M9 10h.1m3 2h.1m3 2h.1',
    twist: 'm3 21 13-13 2 2L5 23ZM6 2v6M3 5h6M19 15v6m-3-3h6M17 1v3m-1.5-1.5h3',
    star: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    book: 'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14',
    thumb: 'M7 10H3v11h4zm0 0 4-5V2q5 0 3 7h5q3 0 2 4l-2 6q0 2-3 2H7',
    edit: 'm4 15 12-12 5 5-12 12-6 1z M13 6l5 5',
    group: 'M5 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M2 20q0-5 7-5t7 5M16 5q6 3 0 7m2 3q4 1 4 5',
    crown: 'M3 7l5 4 4-7 4 7 5-4-2 11H5zM6 21h12',
  }
  let { name, flip = false }: { name: keyof typeof shapes; flip?: boolean } = $props()
</script>

<svg
  width="22"
  height="22"
  viewBox="0 0 24 24"
  aria-hidden="true"
  fill="none"
  stroke="currentColor"
  stroke-width="2.35"
  stroke-linejoin="round"
  stroke-linecap="round"
>
  <path transform={flip ? 'rotate(180 12 12)' : undefined} d={shapes[name]} />
</svg>
