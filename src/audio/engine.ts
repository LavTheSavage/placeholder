// All sounds are synthesized on demand. Short voices share a compressor and a master gain.
import { read, write } from '../net/session.svelte'
type Note = [number, number, number, number, OscillatorType?]
const tunes = {
  tap: [[520, 300, 0, 0.06]],
  select: [
    [320, 560, 0, 0.12],
    [550, 850, 0.07, 0.14],
  ],
  shake: [
    [150, 50, 0, 0.08],
    [130, 50, 0.09, 0.08],
  ],
  open: [
    [180, 820, 0, 0.13],
    [1050, 1480, 0.07, 0.15],
    [1550, 1880, 0.16, 0.19],
  ],
  reveal: [
    [392, 392, 0, 0.13],
    [523, 523, 0.09, 0.14],
    [784, 784, 0.18, 0.28],
  ],
  gold: [
    [880, 880, 0, 0.15],
    [1320, 1320, 0.1, 0.22],
    [1760, 1760, 0.21, 0.24],
  ],
  power: [[160, 850, 0, 0.23, 'triangle']],
  block: [
    [220, 68, 0, 0.13, 'square'],
    [93, 46, 0.06, 0.16],
  ],
  reflect: [
    [700, 1300, 0, 0.1],
    [1300, 650, 0.12, 0.12],
  ],
  steal: [[850, 130, 0, 0.17, 'triangle']],
  tick: [[550, 500, 0, 0.055]],
  urgent: [[990, 760, 0, 0.1]],
  vote: [
    [400, 800, 0, 0.065],
    [880, 900, 0.07, 0.1],
  ],
  success: [
    [523, 523, 0, 0.15],
    [659, 659, 0.1, 0.14],
    [784, 784, 0.2, 0.15],
    [1047, 1047, 0.3, 0.28],
  ],
  nope: [
    [280, 220, 0, 0.16, 'triangle'],
    [220, 105, 0.16, 0.35, 'triangle'],
  ],
  score: [[950, 1100, 0, 0.07]],
  turn: [[240, 600, 0, 0.17]],
  drum: [
    [82, 64, 0, 0.08],
    [82, 60, 0.09, 0.08],
    [82, 60, 0.18, 0.08],
  ],
  trophy: [
    [392, 392, 0, 0.12],
    [523, 523, 0.13, 0.18],
    [659, 659, 0.26, 0.19],
    [784, 784, 0.39, 0.35],
    [1047, 1047, 0.52, 0.4],
  ],
  error: [
    [160, 112, 0, 0.12, 'square'],
    [140, 102, 0.13, 0.12, 'square'],
  ],
} satisfies Record<string, Note[]>
export type Cue = keyof typeof tunes
export class AudioDesk {
  volume = Math.min(1, Math.max(0, read<number>('dp:volume', true) ?? 0.55))
  muted = read<boolean>('dp:mute', true) ?? false
  private ctx?: AudioContext
  private master?: GainNode
  private bus?: DynamicsCompressorNode
  unlock() {
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext())
        this.bus = c.createDynamicsCompressor()
        this.master = c.createGain()
        this.bus.connect(this.master).connect(c.destination)
        this.master.gain.value = this.muted ? 0 : this.volume
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    } catch {
      /* Sound is optional. */
    }
  }
  set(level: number, mute: boolean) {
    this.volume = level
    this.muted = mute
    write('dp:volume', level, true)
    write('dp:mute', mute, true)
    if (this.master && this.ctx)
      this.master.gain.setTargetAtTime(mute ? 0 : level, this.ctx.currentTime, 0.012)
  }
  play(cue: Cue) {
    const c = this.ctx,
      bus = this.bus
    if (!c || !bus || this.muted || !this.volume) return
    const loud = ['success', 'open', 'trophy', 'reveal', 'error'].includes(cue)
    const notes: Note[] = tunes[cue]
    for (const [a, b, offset, duration, wave] of notes) {
      const voice = c.createOscillator(),
        gain = c.createGain(),
        start = c.currentTime + offset
      voice.type = wave ?? 'sine'
      voice.frequency.setValueAtTime(a, start)
      voice.frequency.exponentialRampToValueAtTime(b, start + duration)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(
        wave === 'square' ? 0.045 : loud ? 0.22 : 0.12,
        start + 0.008,
      )
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      voice.connect(gain).connect(bus)
      voice.start(start)
      voice.stop(start + duration + 0.02)
    }
    if (['power', 'shake', 'open', 'steal', 'turn', 'drum'].includes(cue)) {
      const n = c.createBufferSource(),
        g = c.createGain(),
        filter = c.createBiquadFilter()
      const buf = c.createBuffer(1, Math.floor(0.16 * c.sampleRate), c.sampleRate),
        samples = buf.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      n.buffer = buf
      filter.frequency.value = 1450
      g.gain.setValueAtTime(0.16, c.currentTime)
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.16)
      n.connect(filter).connect(g).connect(bus)
      n.start()
    }
    if (['vote', 'open', 'block', 'power', 'success', 'error'].includes(cue)) {
      try {
        navigator.vibrate?.(cue === 'vote' ? 16 : 30)
      } catch {
        /* Unsupported on some phones. */
      }
    }
  }
}
export const audio = new AudioDesk()
