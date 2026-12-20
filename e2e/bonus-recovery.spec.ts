import { test, expect, type Page } from '@playwright/test'
import { btn, file, fits } from './helpers'
import type { Room } from '../src/core/types'

// Host checkpoints let even a browser without a routable ICE interface run
// the same production recovery and reward UI. There is no second live peer.
async function resume(page: Page, prize: boolean) {
  await page.setViewportSize({ width: 320, height: 710 })
  await page.routeWebSocket(/^wss:/, (socket) => socket.onMessage(() => {}))
  await page.goto(file)
  await page.getByPlaceholder('Your name').fill('Mina')
  await btn(page, 'Create room').click()
  await btn(page, 'Let’s play').click()
  await expect(btn(page, 'Rules')).toBeVisible()
  const key = 'dp:online:5.1'
  const room: Room = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!).room, key)
  const me = room.players[0],
    id = me.id
  room.players.push({ ...me, name: 'Bina', id: 'friend', avatar: 'frog', online: false })
  room.order = [id, 'friend']
  room.deck = Array.from({ length: 5 }, (_, i) => ({
    text: 'Perform a skit ' + i,
    wrap: i,
    id: i + 1,
    gold: false,
    author: null,
  }))
  room.turn.performer = room.turn.scheduled = id
  room.settings.rounds = 1
  room.phase = prize ? 'prize' : 'choosing'
  room.stage = prize ? 4 : 2
  me.hand = ['peek']
  if (prize) {
    me.hand = ['double', 'block', 'swap']
    me.offers = ['peek']
    room.bonus = {
      kind: 'guess',
      contestants: room.order,
      start: room.now - 3000,
      target: 42,
      question: '',
      choices: [],
      answers: [],
      marks: [
        { id, score: 100, label: '42' },
        { id: 'friend', score: 88, label: '30' },
      ],
      prizes: [{ id, card: 'peek' }],
      winners: [id],
    }
  }
  await page.evaluate(
    ({ key, room }: { key: string; room: Room }) => {
      const stored = JSON.parse(sessionStorage.getItem(key)!)
      if (room.phase === 'choosing') room.deadline = Date.now() + 4200
      sessionStorage.setItem(key, JSON.stringify({ ...stored, room }))
    },
    { key, room },
  )
  await page.reload()
}
test('a restored chooser with no other connected phone releases the original five boxes on timeout', async ({
  page,
}) => {
  await resume(page, false)
  await expect(btn(page, 'Lucky roll')).toBeDisabled()
  await expect(page.getByText('Waiting for a second player.', { exact: false })).toBeVisible()
  await expect(page.locator('.sealed')).toHaveCount(0)
  await fits(page)
  await expect(page.locator('.sealed')).toHaveCount(5, { timeout: 8500 })
  await expect(btn(page, 'Play a minigame')).toHaveCount(0)
  await expect(page.locator('.hand .row button')).toHaveCount(1)
})
test('a restored minigame prize remains private and can be claimed only once into a full hand', async ({
  page,
}) => {
  await resume(page, true)
  await expect(page.locator('.prize-card')).toContainText('Peek')
  await expect(page.locator('.offer')).toBeVisible()
  await btn(page, 'Replace Block in slot 2').click()
  await expect(page.locator('.offer')).toHaveCount(0)
  await page.reload()
  await expect(btn(page, 'About Peek')).toHaveCount(1)
  await expect(page.locator('.hand .row button')).toHaveCount(3)
  await expect(page.locator('.offer')).toHaveCount(0)
  await btn(page, 'Back to boxes').click()
  await expect(page.locator('.sealed')).toHaveCount(5)
  await expect(btn(page, 'About Peek')).toHaveCount(1)
  await fits(page)
})
