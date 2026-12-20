import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { Session } from './session.svelte'
import { roomCode, type Packet, type Transport } from './Transport'

const hostProfile = { name: 'Asha', avatar: 'frog', photo: '' } as const
const guestProfile = { name: 'Jay', avatar: 'bunny', photo: '' } as const
// Controlled delivery for out-of-order, missing and delayed messages.
// The separate browser tests cover the real Trystero implementation.
class Link implements Transport {
  onPeerJoin: Transport['onPeerJoin'] = () => {}
  onPeerLeave: Transport['onPeerLeave'] = () => {}
  onProblem: Transport['onProblem'] = () => {}
  onMessage: Transport['onMessage'] = () => {}
  out: Packet[] = []
  async connect() {}
  async close() {}
  send(_id: string, p: Packet) {
    this.out.push(structuredClone(p))
  }
  broadcast(p: Packet) {
    this.send('', p)
  }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { isSecureContext: true, RTCPeerConnection: class {} })
  vi.stubGlobal('location', new URL('https://darepop.test/'))
  vi.stubGlobal('history', { replaceState: () => {} })
  vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
async function pair() {
  const a = new Link(),
    b = new Link()
  const host = new Session(() => a),
    guest = new Session(() => b)
  await host.start(hostProfile)
  expect(host.status).toBe('playing')
  await guest.start(guestProfile, roomCode(host.id))
  b.onPeerJoin(host.id)
  const toHost = () => {
    for (const p of b.out.splice(0)) a.onMessage(guest.id, p)
  }
  const toGuest = () => {
    for (const p of a.out.splice(0)) b.onMessage(host.id, p)
  }
  toHost()
  toGuest()
  toHost()
  toGuest()
  expect(guest.status).toBe('playing')
  return { a, b, host, guest, toGuest, toHost }
}
it('requests a missing host snapshot on the next heartbeat without repeating the action', async () => {
  const { a, b, host, guest, toHost, toGuest } = await pair()
  guest.act({ type: 'submitDares', dares: ['Sing a note', 'Be an owl', 'Wave'] })
  toHost()
  expect(guest.pending).toBe(true)
  a.out = [] // Simulate a lost acknowledgement.
  vi.advanceTimersByTime(4200)
  toHost()
  toGuest()
  expect(b.out.map((p) => p.kind)).toEqual(['sync'])
  toHost()
  toGuest()
  expect(guest.pending).toBe(false)
  expect(guest.view?.me?.ticket.sequence).toBe(1)
  expect(host.view?.players[1].ready).toBe(true)
  expect(guest.view?.me?.submissions).toHaveLength(3)
})
it('ignores a delayed board and does not accept an update from a different peer', async () => {
  const { a, b, host, guest, toGuest } = await pair()
  host.admin({ type: 'configure', settings: { rounds: 9 } })
  const delayed = a.out.pop()!
  host.admin({ type: 'configure', settings: { rounds: 2 } })
  toGuest()
  b.onMessage(host.id, delayed)
  expect(guest.view?.settings.rounds).toBe(2)
  b.onMessage('unknown', { kind: 'closed' })
  expect(guest.status).toBe('playing')
})
it('compensates for clock skew, ignores long stalls and rechecks on reconnect', async () => {
  const { host, guest, b } = await pair()
  const time = Date.now()
  b.onMessage(host.id, { kind: 'pong', at: time - 400, hostTime: time - 1700, rev: 0 })
  expect(guest.offset).toBe(1500)
  b.onMessage(host.id, { kind: 'pong', at: time - 3500, hostTime: time - 9000, rev: 0 })
  expect(guest.offset).toBe(1500)
  b.onPeerLeave(host.id)
  expect(guest.status).toBe('lost')
  vi.advanceTimersByTime(12000)
  expect(b.out).toHaveLength(0)
  b.onPeerJoin(host.id)
  expect(b.out.map((x) => x.kind)).toEqual(['hello'])
})
it('keeps the last scores through host loss, retry and graceful close', async () => {
  const { host, guest, b, toGuest } = await pair()
  host.admin({ type: 'configure', settings: { minimum: 0 } })
  host.admin({ type: 'start' })
  toGuest()
  b.onPeerLeave(host.id)
  expect(guest.savedScores.map((p) => p.name)).toEqual(['Asha', 'Jay'])
  await guest.retry()
  expect(guest.savedScores).toHaveLength(2)
  b.onMessage(host.id, { kind: 'closed' })
  expect(guest.status).toBe('closed')
  expect(guest.savedScores).toHaveLength(2)
  guest.stop()
  expect(guest.savedScores).toHaveLength(0)
})
it('bounds retries and never sends a profile to an unrelated code', async () => {
  const b = new Link(),
    guest = new Session(() => b)
  await guest.start(guestProfile, 'A123456')
  b.onPeerJoin('DifferentHost9999999')
  vi.advanceTimersByTime(22000)
  expect(b.out).toHaveLength(0)
  expect(guest.warning.length).toBeGreaterThan(0)
  guest.stop()
  expect(guest.profile.photo).toBe('')
})
it('does not bring a departed player back into the game on a delayed heartbeat or action', async () => {
  const { host, guest, a } = await pair()
  host.admin({ type: 'configure', settings: { minimum: 0, powers: ['peek'] } })
  host.admin({ type: 'start' })
  const id = guest.id
  const ticket = { stage: host.view!.me!.ticket.stage, sequence: 0 }
  a.onMessage(id, { kind: 'leave' })
  expect(host.view?.players[1].online).toBe(false)
  a.out = []
  a.onMessage(id, { kind: 'ping', at: Date.now() })
  a.onMessage(id, { kind: 'action', action: { type: 'openBox', box: 1 }, ticket })
  expect(host.view?.players[1].online).toBe(false)
  expect(host.view?.phase).toBe('pick')
  expect(a.out.filter((p) => p.kind === 'view')).toHaveLength(0)
  // A genuine reconnect still takes the original seat.
  a.onMessage(id, { kind: 'hello', profile: guestProfile })
  expect(host.view?.players).toHaveLength(2)
  expect(host.view?.players[1].online).toBe(true)
})
it('refreshes a returning guest after the inactivity timeout without losing their hand', async () => {
  const { host, guest, a, toGuest } = await pair()
  host.admin({ type: 'configure', settings: { minimum: 0, powers: ['reroll'] } })
  host.admin({ type: 'start' })
  toGuest()
  vi.advanceTimersByTime(32000)
  expect(host.view?.players[1].online).toBe(false)
  a.onMessage(guest.id, { kind: 'ping', at: Date.now() })
  toGuest()
  expect(host.view?.players[1].online).toBe(true)
  expect(guest.view?.me?.hand).toEqual(['reroll'])
})

it('keeps ten seats available, excludes private fields and accepts pages from only the current controller', async () => {
  const link = new Link(),
    laptop = new Session(() => link)
  await laptop.startScreen()
  expect(laptop.screen).toBe(true)
  expect(laptop.view?.players).toHaveLength(0)
  expect(laptop.view?.me).toBeNull()
  laptop.admin({ type: 'configure', settings: { rounds: 1, minimum: 0, presets: 10, powers: ['peek'] } })
  for (let i = 0; i < 10; i++)
    link.onMessage('p' + i, { kind: 'hello', profile: { ...guestProfile, name: 'Friend ' + i } })
  expect(laptop.view?.players).toHaveLength(10)
  link.onMessage('p10', { kind: 'hello', profile: { ...guestProfile, name: 'Extra' } })
  expect(link.out.at(-1)).toMatchObject({ kind: 'denied' })
  laptop.admin({ type: 'start' })
  expect(laptop.view?.phase).toBe('pick')
  const v = laptop.view!
  expect(v.me).toBeNull()
  expect(v.order).not.toContain(laptop.id)
  for (const p of v.players) expect(p).not.toHaveProperty('hand')
  for (const box of v.deck) expect(box).not.toHaveProperty('text')
  for (const [id, page, turn] of [
    [v.order[1], 1, 1],
    [v.performer, 1, 2],
    [v.performer, 1.2, 1],
    [v.performer, 2, 1],
    [v.performer, -1, 1],
  ] as const) {
    link.onMessage(id, { kind: 'page', page, turn })
    expect(laptop.boxPage).toBe(0)
  }
  link.onMessage(v.performer, { kind: 'page', page: 1, turn: 1 })
  expect(laptop.boxPage).toBe(1)
  laptop.simulate({ type: 'openBox', box: 10 })
  expect(laptop.view?.phase).toBe('pick')
  link.onMessage(v.performer, { kind: 'leave' })
  laptop.admin({ type: 'forfeitAbsent' })
  expect(laptop.boxPage).toBe(0)
  expect(laptop.view?.history[0].outcome).toBe('absent')
  laptop.stop()
  expect(laptop.screen).toBe(false)
})

it('runs an isolated demo with the normal timer, public scores, scripted votes and no transport', () => {
  const make = vi.fn(() => new Link())
  const demo = new Session(make)
  demo.startDemo()
  expect(demo.view?.me).toBeNull()
  expect(demo.view?.players).toHaveLength(3)
  demo.simulate({ type: 'openBox', box: 1 })
  vi.advanceTimersByTime(2500)
  expect(demo.view?.dare).toBeNull()
  expect(demo.view?.attack?.card).toBe('double')
  vi.advanceTimersByTime(2500)
  expect(demo.view?.dare).toBeTruthy()
  demo.simulate({ type: 'finish' })
  vi.advanceTimersByTime(5000)
  expect(demo.view?.phase).toBe('result')
  expect(demo.view?.history.at(-1)?.points).toBe(4)
  demo.admin({ type: 'next' })
  demo.simulate({ type: 'openBox', box: 2 })
  vi.advanceTimersByTime(5100)
  expect(demo.view?.twist).toBe('silly')
  demo.simulate({ type: 'skip' })
  expect(demo.view?.history.at(-1)?.points).toBe(0)
  demo.stop()
  expect(vi.getTimerCount()).toBe(0)
  expect(make).not.toHaveBeenCalled()
  expect(demo.status).toBe('home')
})

it('gives only one live phone room controls, hands off on disconnect and rejects stale or invalid commands', async () => {
  const link = new Link(),
    screen = new Session(() => link)
  await screen.startScreen()
  const hello = (id: string, name: string) =>
    link.onMessage(id, { kind: 'hello', profile: { ...guestProfile, name } })
  hello('alpha', 'Alpha')
  hello('beta', 'Beta')
  expect(screen.passive).toBe(true)
  expect(screen.captain).toBe('alpha')
  const rev = () => link.out.filter((m) => m.kind === 'view').at(-1)!.rev
  const manage = (
    id: string,
    command: Extract<Packet, { kind: 'manage' }>['command'],
    version = rev(),
  ) => link.onMessage(id, { kind: 'manage', rev: version, command })
  const initial = rev()
  const quick = { type: 'configure', settings: { rounds: 1, minimum: 0 } } as const
  manage('beta', quick)
  expect(screen.view!.settings.minimum).toBe(3)
  manage('alpha', { type: 'remove', id: 'beta' })
  manage('alpha', { type: 'presence', id: 'beta', online: false })
  expect(screen.view!.players[1].online).toBe(true)
  manage('alpha', quick)
  expect(screen.view!.settings.minimum).toBe(0)
  manage('alpha', { type: 'start' }, initial)
  expect(screen.view!.phase).toBe('lobby')
  manage('alpha', { type: 'start' })
  expect(screen.view!.phase).toBe('pick')
  link.onPeerLeave('alpha')
  expect(screen.captain).toBe('beta')
  hello('alpha', 'Alpha')
  expect(screen.captain).toBe('beta')
  manage('alpha', { type: 'bonus', kind: 'timer' })
  expect(screen.view!.phase).toBe('pick')
  manage('beta', { type: 'chooseBonus' })
  manage('beta', { type: 'bonus', kind: 'timer' })
  expect(screen.view!.phase).toBe('mini')
  vi.advanceTimersByTime(21000)
  expect(screen.view!.phase).toBe('prize')
  expect(screen.view!.bonus?.winners).toHaveLength(0)
  expect(screen.view!.me).toBeNull()
  manage('beta', { type: 'next' })
  expect(screen.view!.phase).toBe('pick')
  screen.stop()
})

it('accepts a phone control sent alongside a private draft, then rejects a duplicate across stages', async () => {
  const link = new Link(),
    laptop = new Session(() => link)
  await laptop.startScreen()
  for (const id of ['first', 'other'])
    link.onMessage(id, { kind: 'hello', profile: { ...guestProfile, name: id } })
  const latest = () => link.out.filter((m) => m.kind === 'view').at(-1)!
  const before = latest()
  link.onMessage('other', {
    kind: 'action',
    action: { type: 'submitDares', dares: ['Read a poem'] },
    ticket: before.state.me!.ticket,
  })
  expect(latest().rev).toBeGreaterThan(before.rev)
  const request = {
    kind: 'manage',
    rev: before.rev,
    command: { type: 'configure', settings: { minimum: 0 } },
  } as const
  link.onMessage('first', request)
  expect(laptop.view?.settings.minimum).toBe(0)
  expect(
    link.out
      .filter((m) => m.kind === 'view')
      .filter((m) => m.state.me?.id === 'first')
      .at(-1)?.confirmed,
  ).toBe(before.rev)
  expect(latest().confirmed).toBeUndefined()
  link.onMessage('first', { ...request, command: { type: 'start' } })
  expect(laptop.view?.phase).toBe('lobby')
  link.onMessage('first', { kind: 'manage', rev: latest().rev, command: { type: 'start' } })
  expect(laptop.view?.phase).toBe('pick')
  link.onMessage('first', { kind: 'manage', rev: latest().rev, command: { type: 'chooseBonus' } })
  expect(laptop.view?.phase).toBe('choosing')
  link.onPeerLeave('first')
  expect(laptop.captain).toBe('other')
  link.onMessage('first', { kind: 'manage', rev: latest().rev, command: { type: 'cancelBonus' } })
  expect(laptop.view?.phase).toBe('choosing')
  link.onMessage('other', { kind: 'manage', rev: latest().rev, command: { type: 'cancelBonus' } })
  expect(laptop.view?.phase).toBe('pick')
  expect(laptop.view?.canBonus).toBe(false)
  laptop.stop()
})

it('keeps the phone waiting for its own confirmation through unrelated updates, late errors and sync', async () => {
  const engine = new Link(),
    controller = new Link()
  const laptop = new Session(() => engine),
    phone = new Session(() => controller)
  await laptop.startScreen()
  await phone.start(hostProfile, laptop.code)
  controller.onPeerJoin(laptop.id)
  const sendView = () => {
    for (const m of engine.out.splice(0))
      if (m.kind === 'view' && m.state.me?.id === phone.id) controller.onMessage(laptop.id, m)
  }
  engine.onMessage(phone.id, controller.out.shift()!)
  engine.onMessage('other', { kind: 'hello', profile: guestProfile })
  sendView()
  phone.admin({ type: 'configure', settings: { minimum: 0 } })
  const request = controller.out.find((m) => m.kind === 'manage')!
  expect(phone.managing).toBe(true)
  engine.onMessage('other', {
    kind: 'action',
    action: { type: 'submitDares', dares: ['Wave'] },
    ticket: phone.view!.me!.ticket,
  })
  sendView()
  expect(phone.managing).toBe(true)
  engine.onMessage(phone.id, request)
  engine.out = []
  engine.onMessage(phone.id, { kind: 'sync' })
  sendView()
  expect(phone.managing).toBe(false)
  expect(phone.view?.settings.minimum).toBe(0)
  phone.admin({ type: 'start' })
  controller.onMessage(laptop.id, { kind: 'error', forRev: request.rev, message: 'Late error' })
  expect(phone.managing).toBe(true)
  expect(phone.notice).toBe('')
  engine.onMessage(phone.id, controller.out.at(-1)!)
  sendView()
  expect(phone.managing).toBe(false)
  expect(phone.view?.phase).toBe('pick')
  laptop.stop()
  phone.stop()
})
