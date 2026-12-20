import type { Room as PeerRoom, UserIdentity } from 'trystero'
import { joinRoom } from 'trystero'
import type { HostAction, PlayerAction, Ticket } from '../core/types'
import type { Snapshot } from '../core/snapshots'

export type FaceKind = 'tiger' | 'frog' | 'bunny'
export type Look = { avatar: FaceKind; photo: string }
export type Profile = Look & { name: string }
export type Packet =
  | { kind: 'page'; page: number; turn: number }
  | { kind: 'hello'; profile: Profile }
  | { kind: 'action'; action: PlayerAction; ticket: Ticket }
  | { kind: 'look'; look: Look }
  | { kind: 'leave' | 'sync' | 'closed' }
  | { kind: 'ping'; at: number }
  | { kind: 'pong'; at: number; hostTime: number; rev: number }
  | { kind: 'picture'; id: string; look: Look }
  | { kind: 'view'; state: Snapshot; rev: number; captain: string; confirmed?: number }
  | { kind: 'manage'; rev: number; command: HostAction }
  | { kind: 'error' | 'denied'; message: string; forRev?: number }

export interface Transport {
  connect(code: string, identity: UserIdentity): Promise<void>
  send(id: string, packet: Packet): void
  broadcast(packet: Packet): void
  onMessage: (id: string, packet: Packet) => void
  onPeerJoin: (id: string) => void
  onPeerLeave: (id: string) => void
  onProblem: (message: string) => void
  close(): Promise<void>
}

// Use verified, tab-persistent Trystero user IDs, rather than changing peer endpoints.
export class TrysteroTransport implements Transport {
  onMessage: Transport['onMessage'] = () => {}
  onPeerJoin: Transport['onPeerJoin'] = () => {}
  onPeerLeave: Transport['onPeerLeave'] = () => {}
  onProblem: Transport['onProblem'] = () => {}
  private room?: PeerRoom
  private push?: (data: string, options?: { target: string }) => Promise<void>
  async connect(code: string, identity: UserIdentity) {
    const room = (this.room = joinRoom(
      {
        appId: 'darepop.party.v5.1',
        identity,
        password: code,
        maxReceiveBytes: 1024 * 1024,
        relayConfig: { redundancy: 4 },
      },
      'party-' + code,
    ))
    const action = room.makeAction<string>('game-v5.1')
    this.push = action.send
    action.onMessage((data, { userId }) => {
      if (typeof data !== 'string' || data.length > 900000) return
      let packet: Packet
      try {
        packet = JSON.parse(data)
      } catch {
        return
      }
      if (packet && typeof packet.kind === 'string') this.onMessage(userId, packet)
    })
    room.onUserJoin(({ userId }) => this.onPeerJoin(userId))
    room.onUserLeave(({ userId }) => this.onPeerLeave(userId))
    room.onError((e) => {
      if (e.code === 'relay-failed' || e.code === 'identity-failed')
        this.onProblem('Discovery is having trouble. Check your connection and retry.')
    })
    await room.ready
  }
  send(id: string, msg: Packet) {
    void this.push?.(JSON.stringify(msg), { target: id }).catch(() =>
      this.onProblem('Connection interrupted. Retrying…'),
    )
  }
  broadcast(msg: Packet) {
    void this.push?.(JSON.stringify(msg)).catch(() =>
      this.onProblem('Connection interrupted. Retrying…'),
    )
  }
  async close() {
    this.push = undefined
    this.onMessage = this.onPeerJoin = this.onPeerLeave = this.onProblem = () => {}
    const room = this.room
    this.room = undefined
    await room?.leave()
  }
}
export function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/I/g, '1')
}
export function roomCode(id: string) {
  return normalizeCode(id.slice(-7))
}
export const validPhoto = (photo: unknown): photo is string =>
  typeof photo === 'string' &&
  (!photo ||
    (photo.length <= 24576 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)))
export function safeLook(look: Look): Look | null {
  if (!look || !['tiger', 'frog', 'bunny'].includes(look.avatar) || !validPhoto(look.photo)) return null
  return { avatar: look.avatar, photo: look.photo }
}
