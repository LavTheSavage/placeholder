import { createSocket } from 'node:dgram'
import type { BrowserContext } from '@playwright/test'

// Loopback-only binding responder. Each browser still performs ICE, DTLS and SCTP itself.
export async function localIce() {
  const socket = createSocket('udp4')
  socket.on('message', (msg, remote) => {
    if (msg.length < 20 || msg.readUInt16BE() !== 1 || msg.readUInt32BE(4) !== 0x2112a442) return
    const out = Buffer.alloc(32)
    out.writeUInt16BE(0x0101, 0)
    out.writeUInt16BE(12, 2)
    msg.copy(out, 4, 4, 20)
    out.writeUInt16BE(0x0020, 20)
    out.writeUInt16BE(8, 22)
    out[25] = 1
    out.writeUInt16BE(remote.port ^ 0x2112, 26)
    out.writeUInt32BE(0x7f000001 ^ 0x2112a442, 28)
    socket.send(out, remote.port, remote.address)
  })
  await new Promise<void>((done, reject) => {
    socket.once('error', reject)
    socket.bind(0, '127.0.0.1', done)
  })
  return {
    close: () => socket.close(),
    attach: (ctx: BrowserContext) =>
      ctx.addInitScript((port) => {
        const Peer = window.RTCPeerConnection
        window.RTCPeerConnection = class extends Peer {
          constructor(opts?: RTCConfiguration) {
            super({ ...opts, iceServers: [{ urls: 'stun:127.0.0.1:' + port }] })
          }
        }
      }, socket.address().port),
  }
}
