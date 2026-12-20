import { createUserIdentity, exportUserIdentity, importUserIdentity } from 'trystero'
import type { Room, HostAction, PlayerAction, Result } from '../core/types'
import type { Snapshot } from '../core/snapshots'
import { createRoom, dispatch } from '../core/engine'
import { demoRoom, nextDemoAction } from './screenDemo'
import { clean } from '../core/validation'
import { join, liveView, hostAction, playerAction, newMatch } from './match'
import {
  TrysteroTransport,
  roomCode,
  safeLook,
  normalizeCode,
  type Packet,
  type Profile,
  type Look,
  type Transport,
} from './Transport'

const roomKey = 'dp:online:5.1'
const scoreKey = 'dp:lastscores:5'
const draftKey = 'dp:lobby-draft:5.1'
type Draft = { code: string; id: string; stage: number; fields: string[] }
export const blank: Profile = { name: '', avatar: 'tiger', photo: '' }
export function read<T>(key: string, local = false): T | null {
  try {
    return JSON.parse((local ? localStorage : sessionStorage).getItem(key) ?? 'null')
  } catch {
    return null
  }
}
export function write(key: string, data: unknown, local = false) {
  try {
    const store = local ? localStorage : sessionStorage
    if (data === null) store.removeItem(key)
    else store.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function invite() {
  const url = new URL(location.href)
  const args = new URLSearchParams(url.hash.slice(1))
  return { code: normalizeCode(args.get('room') ?? ''), host: args.get('host') ?? '' }
}
type Scores = { name: string; score: number }[]
type Saved = {
  screen?: boolean
  secret: string
  code: string
  host: string
  profile: Profile
  room: Room | null
  looks: Record<string, Look>
  rev: number
}
const now = () => Date.now()
export class Session {
  constructor(private readonly makeTransport: () => Transport = () => new TrysteroTransport()) {}
  view = $state.raw<Snapshot | null>(null)
  looks = $state.raw<Record<string, Look>>({})
  profile = $state.raw<Profile>({ ...blank })
  code = $state('')
  id = $state('')
  host = $state('')
  status = $state<'home' | 'connecting' | 'playing' | 'lost' | 'closed'>('home')
  notice = $state('')
  warning = $state('')
  savedScores = $state.raw<Scores>(read<Scores>(scoreKey) ?? [])
  pending = $state(false)
  offset = $state(0)
  isHost = $derived(Boolean(this.id) && this.id === this.host)
  screen = $state(false)
  demo = $state(false)
  captain = $state('')
  passive = $derived(this.screen && !this.demo)
  canManage = $derived(this.demo || (!this.screen && !!this.id && this.captain === this.id))
  managing = $state(false)
  private requestedAt = 0
  private requestedRev = -1
  private confirmedRev = -1
  private controlFloor = 0
  controller = $derived(
    !this.isHost && !!this.view && !this.view.players.some((p) => p.id === this.host),
  )
  boxPage = $state(0)
  // Keep concealed Peek text covered across the chooser, prizes and reconnect.
  coveredPeek = $state(false)
  private autoAt = 0
  private room: Room | null = null
  // Room, seat and lobby stage must all match before unsent text is restored.
  draft(): string[] | null {
    const draft = read<Draft>(draftKey)
    if (
      !draft ||
      draft.code !== this.code ||
      draft.id !== this.id ||
      this.view?.phase !== 'lobby' ||
      draft.stage !== this.view.me?.ticket.stage ||
      !Array.isArray(draft.fields) ||
      draft.fields.length > 100 ||
      !draft.fields.every((d) => typeof d === 'string')
    )
      return null
    return draft.fields
  }
  keepDraft(fields: string[] | null) {
    const stage = this.view?.me?.ticket.stage
    if (stage === undefined || this.view?.phase !== 'lobby') return false
    return write(draftKey, fields ? { code: this.code, id: this.id, stage, fields } : null)
  }
  private wire: Transport | null = null
  private rev = 0
  private secret = ''
  private heartbeat = 0
  private since = 0
  private pendingAt = 0
  // A timeout preserves the transport handshake. A deliberate leave or a new
  // connection requires hello before queued traffic can revive a seat.
  private attached = new Set<string>()
  private lastSeen = new Map<string, number>()
  private interval: ReturnType<typeof setInterval> | undefined
  private generation = 0
  private closing = Promise.resolve()
  retrying = $state(false)
  private connected = false
  private lastSync = 0
  private measuredOffset: number | null = null
  private sampleTime = 0
  get link() {
    const url = new URL(location.href)
    url.search = ''
    url.hash = 'room=' + this.code + '&host=' + this.host
    return url.href
  }
  get isFile() {
    return location.protocol === 'file:'
  }
  private stamp() {
    if (!this.secret || !this.code) return
    const saved: Saved = {
      screen: this.screen,
      secret: this.secret,
      code: this.code,
      host: this.host,
      profile: this.profile,
      room: this.room,
      looks: this.room ? this.looks : {},
      rev: this.rev,
    }
    if (!write(roomKey, saved)) this.warning = 'Tab storage is unavailable. Keep this page open.'
  }
  resume() {
    const saved = read<Saved>(roomKey)
    const link = invite()
    const reloading = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined
    if (
      saved?.secret &&
      saved.code === link.code &&
      (!link.host || saved.host === link.host) &&
      reloading?.type === 'reload'
    ) {
      void this.start(saved.profile, saved.code, saved)
    } else if (
      document.body?.dataset.screen ||
      (new URL(location.href).searchParams.has('screen') && !link.code)
    ) {
      // A copied address with a room fragment is an invitation on another device, even on reload.
      void this.startScreen()
    }
  }
  startScreen() {
    return this.start({ ...blank, name: 'DarePop Screen' }, '', undefined, true)
  }
  startDemo() {
    if (this.status !== 'home' && !this.demo) return
    clearInterval(this.interval)
    this.screen = this.demo = true
    this.id = this.host = 'demo-screen'
    this.code = 'DEMO'
    this.notice = this.warning = ''
    this.autoAt = 0
    const { room, looks } = demoRoom()
    this.room = room
    this.looks = looks
    this.clock()
    this.publish()
    this.interval = setInterval(() => this.pulse(), 200)
  }
  demoEntry(value: import('../core/bonus').Attempt) {
    if (this.demo && this.room?.phase === 'mini') {
      this.clock()
      this.commit(dispatch(this.room, { type: 'attempt', value, actor: this.room.order[0] }))
    }
  }
  simulate(
    action: Extract<PlayerAction, { type: 'openBox' }> | { type: 'finish' | 'skip' | 'startTimer' },
  ) {
    if (!this.demo || !this.room) return
    this.clock()
    this.notice = ''
    this.autoAt = now() + 650
    this.commit(dispatch(this.room, { ...action, actor: this.room.turn.performer }))
  }
  showPage(page: number) {
    if (this.controller && this.view?.phase === 'pick' && this.view.performer === this.id)
      this.wire?.send(this.host, { kind: 'page', page, turn: this.view.turn })
  }
  async start(input: Profile, requested = '', resume?: Saved, screen = false) {
    this.screen = resume?.screen ?? screen
    const generation = ++this.generation
    this.notice = ''
    this.warning = ''
    try {
      if (!window.isSecureContext || !crypto.subtle || !window.RTCPeerConnection)
        throw Error('Online rooms need HTTPS or localhost and a browser with WebRTC.')
      const name = clean(input.name, 24)
      const appearance = safeLook(input)
      if (!appearance) throw Error('Choose a photo or character first.')
      this.profile = { name, ...appearance }
      this.status = 'connecting'
      this.since = now()
      if (!resume) {
        this.savedScores = []
        write(scoreKey, null)
        write(draftKey, null)
      }
      const identity = resume ? await importUserIdentity(resume.secret) : await createUserIdentity()
      if (generation !== this.generation) return
      this.id = identity.userId
      this.secret = exportUserIdentity(identity)
      this.code = normalizeCode(requested) || roomCode(this.id)
      if (!/^[A-Z0-9]{7}$/.test(this.code))
        throw Error('Enter the seven characters on the host’s screen.')
      const pinned = invite()
      this.host = resume?.host || (!requested ? this.id : pinned.code === this.code ? pinned.host : '')
      if (this.host && (!/^[A-Za-z0-9]{22}$/.test(this.host) || roomCode(this.host) !== this.code))
        throw Error('This link is incomplete. Ask for a new one.')
      this.rev = resume?.rev ?? 0
      this.room = resume?.room ?? null
      this.looks = { [this.id]: appearance }
      if (this.room && this.host !== this.id) throw Error('Could not recover this room.')
      if (this.isHost) {
        if (!this.room) {
          const seed = crypto.getRandomValues(new Uint32Array(1))[0]
          this.room = this.screen ? createRoom(seed) : newMatch(seed, this.id, this.profile)
        }
        this.looks = resume?.looks ?? (this.screen ? {} : { [this.id]: appearance })
        for (const p of this.room.players) p.online = p.id === this.id
        this.clock()
      }
      this.rememberLink()
      this.stamp()
      await this.connect()
    } catch (e) {
      if (generation !== this.generation) return
      this.stop(false)
      this.notice = e instanceof Error ? e.message : 'Could not open a room. Please retry.'
    }
  }
  private rememberLink() {
    try {
      history.replaceState(null, '', '#room=' + this.code + (this.host ? '&host=' + this.host : ''))
    } catch {
      /* local file preview */
    }
  }
  private async connect() {
    const wire = (this.wire = this.makeTransport())
    this.since = now()
    this.heartbeat = 0
    this.connected = false
    this.lastSync = 0
    this.measuredOffset = null
    this.lastSeen.clear()
    this.attached.clear()
    wire.onPeerJoin = (id) => {
      if (this.wire !== wire) return
      if (!this.room && this.acceptHost(id)) {
        this.host = id
        this.connected = true
        this.since = now()
        this.heartbeat = this.since
        this.rememberLink()
        this.stamp()
        wire.send(id, { kind: 'hello', profile: this.profile })
      }
    }
    wire.onPeerLeave = (id) => {
      if (this.wire !== wire) return
      if (this.room) {
        this.attached.delete(id)
        this.offline(id)
      } else if (id === this.host) {
        this.connected = false
        this.disconnected()
      }
    }
    wire.onMessage = (id, msg) => {
      if (this.wire === wire) this.receive(id, msg)
    }
    wire.onProblem = (message) => {
      if (this.wire === wire) this.warning = message
    }
    const identity = await importUserIdentity(this.secret)
    await this.closing
    if (this.wire !== wire) return
    try {
      await wire.connect(this.code, identity)
    } catch (error) {
      if (this.wire !== wire) return
      throw error
    }
    if (this.wire !== wire) {
      await wire.close()
      return
    }
    if (this.room) this.publish()
    clearInterval(this.interval)
    this.interval = setInterval(() => this.pulse(), 200)
  }
  private acceptHost(id: string) {
    return this.host ? this.host === id : roomCode(id) === this.code
  }
  private offline(id: string) {
    if (!this.room?.players.some((p) => p.id === id && p.online)) return
    this.clock()
    this.lastSeen.delete(id)
    this.commit(hostAction(this.room, { type: 'presence', id, online: false }))
  }
  private disconnected() {
    if (this.status === 'playing') {
      this.status = 'lost'
      this.managing = false
      this.measuredOffset = null
      this.pending = false
      this.since = now()
    }
  }
  private receive(id: string, msg: Packet) {
    if (this.room) {
      this.clock()
      if (msg.kind === 'hello') {
        const look = safeLook(msg.profile)
        const r = join(this.room, id, msg.profile)
        if (!r.ok || !look) {
          this.wire?.send(id, { kind: 'denied', message: r.ok ? 'Invalid profile.' : r.error })
          return
        }
        this.attached.add(id)
        this.lastSeen.set(id, now())
        this.looks = { ...this.looks, [id]: look }
        this.commit(r)
        this.sendLooks(id)
        this.shareLook(id)
        return
      }
      const member = this.room.players.find((p) => p.id === id)
      if (!member) return
      if (msg.kind === 'leave') {
        this.attached.delete(id)
        // Keep the score for the seat, but drop its photo on an intentional exit.
        const previous = this.looks[id]
        if (previous?.photo) {
          this.looks = { ...this.looks, [id]: { avatar: previous.avatar, photo: '' } }
          this.shareLook(id)
          this.stamp()
        }
        this.offline(id)
        if (this.room.phase === 'lobby') this.admin({ type: 'remove', id })
        return
      }
      if (!this.attached.has(id)) return
      this.lastSeen.set(id, now())
      if (!member.online) this.commit(hostAction(this.room, { type: 'presence', id, online: true }))
      if (msg.kind === 'manage') {
        const command = msg.command
        // Only the elected phone can send room commands. Never expose join,
        // presence, the clock or an arbitrary actor over the control channel.
        if (
          !this.passive ||
          this.captain !== id ||
          !Number.isSafeInteger(msg.rev) ||
          msg.rev < this.controlFloor ||
          msg.rev > this.rev ||
          !command ||
          typeof command !== 'object' ||
          'actor' in command ||
          ![
            'start',
            'next',
            'playAgain',
            'configure',
            'resolve',
            'remove',
            'forfeitAbsent',
            'chooseBonus',
            'cancelBonus',
            'bonus',
            'end',
          ].includes(command.type) ||
          (command.type === 'remove' && !this.room.players.some((p) => p.id === command.id && !p.online))
        ) {
          this.wire?.send(id, {
            kind: 'error',
            forRev: msg.rev,
            message: 'The room changed. Check the current host and try again.',
          })
          this.sendView(id)
          return
        }
        if (command.type === 'end') {
          this.stop()
          void this.startScreen()
          return
        }
        this.admin(command, msg.rev)
        if (this.notice) {
          this.wire?.send(id, { kind: 'error', message: this.notice, forRev: msg.rev })
          this.notice = ''
        }
        return
      }
      if (msg.kind === 'page') {
        // A controller may mirror a page of sealed gifts, never its preview or choice.
        if (
          this.screen &&
          this.room.phase === 'pick' &&
          this.room.turn.performer === id &&
          msg.turn === this.room.index + 1 &&
          Number.isSafeInteger(msg.page) &&
          msg.page >= 0 &&
          msg.page * 9 < this.room.deck.length
        )
          this.boxPage = msg.page
        return
      }
      if (msg.kind === 'ping') {
        this.wire?.send(id, { kind: 'pong', rev: this.rev, at: msg.at, hostTime: now() })
        return
      }
      if (msg.kind === 'sync') {
        this.sendView(id)
        this.sendLooks(id)
        return
      }
      if (msg.kind === 'look') {
        const look = safeLook(msg.look)
        if (look) {
          this.looks = { ...this.looks, [id]: look }
          this.shareLook(id)
          this.stamp()
        }
        return
      }
      if (msg.kind === 'action') {
        const r = playerAction(this.room, id, msg.action, msg.ticket)
        if (!r.ok) {
          this.wire?.send(id, { kind: 'error', message: r.error })
          this.sendView(id)
        } else this.commit(r, msg.action.type === 'offer' || msg.action.type === 'submitDares')
      }
      return
    }
    if (id !== this.host) return
    this.since = now()
    if (msg.kind === 'denied') {
      const message = msg.message,
        link = this.link
      this.stop(false)
      try {
        history.replaceState(null, '', link)
      } catch {
        /* local preview */
      }
      this.notice = message
    } else if (msg.kind === 'error') {
      if (msg.forRev !== undefined) {
        if (!this.managing || msg.forRev !== this.requestedRev) return
        this.managing = false
      } else this.pending = false
      this.notice = msg.message
    } else if (msg.kind === 'closed') this.finishSession()
    else if (msg.kind === 'picture') {
      const look = safeLook(msg.look)
      if (look && msg.id !== this.id && /^[a-zA-Z0-9]{22}$/.test(msg.id))
        this.looks = { ...this.looks, [msg.id]: look }
    } else if (msg.kind === 'view' && msg.rev >= this.rev) {
      if (!msg.state?.players?.some((p) => p.id === this.id)) return
      const before = this.view?.me?.ticket
      const after = msg.state.me?.ticket
      this.captain = msg.captain
      if (msg.confirmed === this.requestedRev || !this.canManage) this.managing = false
      this.rev = msg.rev
      if (before?.sequence !== after?.sequence || before?.stage !== after?.stage) this.pending = false
      this.display(msg.state)
      this.stamp()
    } else if (msg.kind === 'pong') {
      const received = now()
      const lag = received - msg.at
      if (lag >= 0 && lag < 1800 && Number.isFinite(msg.hostTime)) {
        // Host deadlines use its own clock. The midpoint removes most one-way lag.
        const offset = received - lag / 2 - msg.hostTime
        this.measuredOffset = offset
        this.sampleTime = received
        this.offset = offset
      }
      if ((this.status !== 'playing' || msg.rev > this.rev) && received - this.lastSync > 2000) {
        this.lastSync = received
        this.wire?.send(id, { kind: 'sync' })
      }
    }
  }
  private sendView(id: string) {
    if (this.room)
      this.wire?.send(id, {
        kind: 'view',
        state: liveView(this.room, id),
        rev: this.rev,
        captain: this.captain,
        ...(id === this.captain && this.confirmedRev >= 0 ? { confirmed: this.confirmedRev } : {}),
      })
  }
  private sendLooks(to: string) {
    for (const p of this.room?.players ?? [])
      if (p.id !== to && this.looks[p.id])
        this.wire?.send(to, { kind: 'picture', id: p.id, look: this.looks[p.id] })
  }
  private shareLook(id: string) {
    for (const p of this.room?.players ?? [])
      if (p.online && p.id !== this.id && p.id !== id)
        this.wire?.send(p.id, { kind: 'picture', id, look: this.looks[id] })
  }
  changeLook(value: Look) {
    const look = safeLook(value)
    if (!look) return
    this.profile = { ...this.profile, ...look }
    this.looks = { ...this.looks, [this.id]: look }
    if (this.room) this.shareLook(this.id)
    else this.wire?.send(this.host, { kind: 'look', look })
    this.stamp()
  }
  private display(v: Snapshot) {
    if (this.screen && (this.view?.turn !== v.turn || v.phase !== 'pick')) this.boxPage = 0
    if (!['pick', 'choosing', 'prize', 'mini'].includes(v.phase)) this.coveredPeek = false
    if (!this.demo && v.phase !== 'lobby' && (!this.view || this.view.phase === 'lobby'))
      write(draftKey, null)
    if (!this.room) {
      const ids = new Set(v.players.map((p) => p.id))
      if (Object.keys(this.looks).some((id) => !ids.has(id)))
        this.looks = Object.fromEntries(Object.entries(this.looks).filter(([id]) => ids.has(id)))
    }
    const entering = this.status !== 'playing'
    this.view = v
    this.status = 'playing'
    this.warning = ''
    const time = now()
    this.offset = this.room
      ? 0
      : this.measuredOffset !== null && time - this.sampleTime < 12000
        ? this.measuredOffset
        : time - v.now
    if (!this.room && entering) this.wire?.send(this.host, { kind: 'ping', at: time })
    if (this.demo) return
    if (v.phase === 'lobby' && this.savedScores.length) {
      this.savedScores = []
      write(scoreKey, null)
    } else if (v.phase !== 'lobby') {
      this.savedScores = v.players
        .filter((p) => !p.spectator)
        .map(({ name, score }) => ({ name, score }))
      write(scoreKey, this.savedScores)
    }
  }
  private publish(personalOnly = false) {
    if (!this.room) return
    this.rev++
    // A private hand decision or saved draft should not invalidate an
    // unrelated command from the phone host. Transitions still close the gate.
    if (!personalOnly) this.controlFloor = this.rev
    if (this.passive) {
      const online = this.room.players.filter((p) => p.online)
      const active = online.filter((p) => !p.spectator)
      const pool = active.length ? active : online
      if (!pool.some((p) => p.id === this.captain)) this.captain = pool[0]?.id ?? ''
    } else this.captain = this.id
    const testing = this.demo && ['mini', 'prize'].includes(this.room.phase)
    this.display(liveView(this.room, testing ? this.room.order[0] : this.id))
    this.stamp()
    for (const p of this.room.players) if (p.online && p.id !== this.id) this.sendView(p.id)
  }
  private commit(r: Result, personalOnly = false, confirmed?: number) {
    if (!r.ok) {
      this.notice = r.error
      return false
    }
    this.room = r.state
    if (confirmed !== undefined) this.confirmedRev = confirmed
    this.publish(personalOnly)
    return true
  }
  private clock() {
    const s = this.room
    if (!s) return
    const time = Math.max(s.now, now())
    if (s.deadline !== null && time >= s.deadline)
      this.commit(hostAction(s, { type: 'tick', now: time }))
    else this.room = { ...s, now: time }
  }
  admin(action: HostAction, confirmed?: number) {
    if (!this.room) {
      if (!this.canManage || this.managing || this.status !== 'playing') return
      this.managing = true
      this.requestedAt = now()
      this.requestedRev = this.rev
      this.notice = ''
      this.wire?.send(this.host, { kind: 'manage', rev: this.rev, command: action })
      return
    }
    this.notice = ''
    this.clock()
    const outcome = hostAction(this.room, action)
    if (!outcome.ok) {
      this.notice = outcome.error
      return
    }
    if (action.type === 'remove') {
      this.attached.delete(action.id)
      this.lastSeen.delete(action.id)
      this.wire?.send(action.id, { kind: 'denied', message: 'Your seat was removed by the host.' })
      const rest = { ...this.looks }
      delete rest[action.id]
      this.looks = rest
    }
    if (action.type === 'playAgain') {
      if (this.demo && this.room.phase === 'finished') return this.startDemo()
      const keep = this.room.players.filter((p) => p.online)
      for (const id of this.attached) if (!keep.some((p) => p.id === id)) this.attached.delete(id)
      this.looks = Object.fromEntries(keep.map((p) => [p.id, this.looks[p.id]]))
    }
    this.commit(outcome, false, confirmed)
  }
  act(action: PlayerAction) {
    const ticket = this.view?.me?.ticket
    if (!ticket || this.pending || this.status !== 'playing') return
    this.notice = ''
    if (this.room) {
      this.clock()
      this.commit(playerAction(this.room, this.demo ? this.room.order[0] : this.id, action, ticket))
    } else {
      this.pending = true
      this.pendingAt = now()
      this.wire?.send(this.host, { kind: 'action', action, ticket })
    }
  }
  private pulse() {
    const time = now()
    if (this.room?.deadline && time >= this.room.deadline) this.clock()
    if (this.demo && this.room) {
      if (time >= this.autoAt) {
        this.clock()
        const action = nextDemoAction(this.room)
        if (action) this.commit(dispatch(this.room, action))
        this.autoAt = time + 650
      }
      return
    }
    if (this.managing && time - this.requestedAt > 5500) {
      this.managing = false
      this.notice = 'Waiting for a room update. Check the screen before retrying.'
      this.wire?.send(this.host, { kind: 'sync' })
    }
    if (this.pending && time - this.pendingAt > 5500) {
      this.pending = false
      this.notice = 'No confirmation yet. Check the board before trying again.'
      this.wire?.send(this.host, { kind: 'sync' })
    }
    if (time - this.heartbeat < 4000) return
    this.heartbeat = time
    if (this.room) {
      for (const [id, last] of this.lastSeen) if (time - last > 26000) this.offline(id)
    } else if (this.host && this.connected) {
      if (this.status === 'playing') {
        this.wire?.send(this.host, { kind: 'ping', at: time })
        if (time - this.since > 18000) this.disconnected()
      } else if (this.status === 'lost' || this.status === 'connecting') {
        this.wire?.send(this.host, { kind: 'hello', profile: this.profile })
      }
    }
    if (
      (this.status === 'connecting' || this.status === 'lost') &&
      time - this.since > 16000 &&
      !this.warning
    ) {
      this.warning = !navigator.onLine
        ? 'You appear to be offline. Reconnect to the internet and retry.'
        : this.status === 'lost'
          ? 'No response from the host. Keep this tab open and ask the host to return to the game.'
          : this.connected
            ? 'The host has not confirmed your seat. Retry the connection.'
            : 'No connection yet. Check all seven characters and ask the host to keep the room open. Try another network if needed.'
    }
  }
  async retry() {
    if (this.retrying || !this.secret) return
    const gen = this.generation
    this.retrying = true
    clearInterval(this.interval)
    const old = this.wire
    this.wire = null
    this.status = 'connecting'
    this.warning = ''
    this.pending = false
    await old?.close().catch(() => {})
    try {
      if (gen === this.generation) await this.connect()
    } catch {
      if (gen === this.generation) this.warning = 'Could not connect. Check your network and try again.'
    } finally {
      this.retrying = false
    }
  }
  editCode() {
    if (this.isHost || this.status !== 'connecting' || this.view || this.savedScores.length) return
    const code = this.code
    const profile = this.profile
    this.stop()
    this.profile = profile
    try {
      history.replaceState(null, '', '#room=' + code)
    } catch {
      /* local preview */
    }
  }
  private finishSession() {
    this.status = 'closed'
    this.profile = { ...blank }
    write(draftKey, null)
    this.pending = false
    this.looks = {}
    this.view = null
    this.secret = ''
    clearInterval(this.interval)
    write(roomKey, null)
    void this.wire?.close().catch(() => {})
    this.wire = null
  }
  stop(announce = true) {
    ++this.generation
    const wire = this.wire
    this.wire = null
    if (wire && announce) {
      if (this.room) wire.broadcast({ kind: 'closed' })
      else if (this.host) wire.send(this.host, { kind: 'leave' })
    }
    // A quick name correction may rejoin the same Trystero room immediately.
    if (wire) {
      const flush = announce ? new Promise<void>((done) => setTimeout(done, 250)) : Promise.resolve()
      this.closing = flush.then(() => wire.close()).catch(() => {})
    }
    clearInterval(this.interval)
    this.id = this.host = this.code = this.secret = ''
    this.room = null
    this.captain = ''
    this.requestedRev = this.confirmedRev = -1
    this.controlFloor = 0
    this.coveredPeek = false
    this.managing = false
    this.screen = this.demo = false
    this.boxPage = 0
    this.connected = false
    this.savedScores = []
    write(scoreKey, null)
    write(draftKey, null)
    if (announce) this.profile = { ...blank }
    this.view = null
    this.looks = {}
    this.status = 'home'
    this.rev = 0
    this.pending = false
    this.warning = this.notice = ''
    write(roomKey, null)
    try {
      history.replaceState(null, '', location.pathname + location.search)
    } catch {
      /* file preview */
    }
  }
}
