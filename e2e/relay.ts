import type { BrowserContext, WebSocketRoute } from '@playwright/test'

// Test fixture for signalling only. All gameplay travels through real WebRTC data channels.
// Emulates ephemeral Nostr subscriptions without contacting a public relay from CI.
export function createRelay() {
  const peers = new Map<WebSocketRoute, Map<string, string[]>>()
  let events = 0
  return {
    get events() {
      return events
    },
    async attach(ctx: BrowserContext) {
      await ctx.routeWebSocket(/^wss:\/\//, (socket) => {
        const subscriptions = new Map<string, string[]>()
        peers.set(socket, subscriptions)
        socket.onClose(() => {
          peers.delete(socket)
        })
        socket.onMessage((raw) => {
          const [type, id, filter] = JSON.parse(raw.toString())
          if (type === 'REQ') {
            subscriptions.set(id, filter['#x'])
            socket.send(JSON.stringify(['EOSE', id]))
          } else if (type === 'CLOSE') subscriptions.delete(id)
          else if (type === 'EVENT') {
            events++
            socket.send(JSON.stringify(['OK', id.id, true, '']))
            const topic = id.tags[0][1]
            for (const [peer, filters] of peers)
              if (peer.url() === socket.url() && peer !== socket)
                for (const [sub, topics] of filters)
                  if (topics.includes(topic)) peer.send(JSON.stringify(['EVENT', sub, id]))
          }
        })
      })
    },
  }
}
