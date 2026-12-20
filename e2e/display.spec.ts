import { test, expect } from '@playwright/test'
import type { Room } from '../src/core/types'
import { btn, file, fits } from './helpers'
import { createRelay } from './relay'
import { localIce } from './stun'

// Restore a long tie, with space for a live phone to take over the ceremony.
test('a recovered laptop fits long tied dares and player awards without scrolling or clicking', async ({
  context,
  browserName,
}, info) => {
  test.setTimeout(65000)
  test.skip(
    browserName === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox requires a routable ICE interface.',
  )
  const relay = createRelay(),
    ice = await localIce()
  try {
    await relay.attach(context)
    await ice.attach(context)
    const screen = await context.newPage()
    await screen.setViewportSize({ width: 1280, height: 720 })
    await screen.goto(file.replace('DarePop.html', 'DarePop-Display.html'))
    const code = await screen.getByTestId('room-code').innerText()
    await screen.evaluate(() => {
      const key = 'dp:online:5.1'
      const saved = JSON.parse(sessionStorage.getItem(key)!)
      const s: Room = saved.room
      s.phase = 'awards'
      s.settings.rounds = 1
      for (let i = 1; i <= 9; i++) {
        const id = 'p' + i
        s.order.push(id)
        s.players.push({
          id,
          name: 'VeryLongParticipantName' + i,
          avatar: 'frog',
          online: false,
          spectator: false,
          submissions: [],
          sequence: 0,
          hand: [],
          offers: [],
          points: 2,
          bonus: 2,
          completed: 1,
          likes: 2,
          skips: 0,
          attacks: 0,
        })
        s.history.push({
          turn: i,
          performer: id,
          box: i,
          text:
            'Challenge ' +
            i +
            ' · Give an excited but very quiet sports commentary on two sleepy mountain goats competing for the best patch of shade on a hill.',
          author: id,
          gold: false,
          multiplier: 1,
          twist: null,
          completion: { yes: 1, no: 0 },
          rating: { yes: 2, no: 0 },
          points: 2,
          bonus: 2,
          outcome: 'done',
        })
      }
      s.turn.performer = s.turn.scheduled = s.order[8]
      s.index = 8
      sessionStorage.setItem(key, JSON.stringify(saved))
    })
    await screen.reload()
    await expect(screen.getByText('Waiting for phones', { exact: true }).last()).toBeVisible()
    await expect(screen.locator('button')).toHaveCount(0)
    const phone = await context.newPage()
    await phone.goto(file)
    await phone.getByPlaceholder('Your name').fill('Bina')
    await btn(phone, 'Join with a code').click()
    await phone.getByPlaceholder('7 characters').fill(code)
    await btn(phone, 'Join room').click()
    await btn(phone, 'Let’s play').click()
    await expect(btn(phone, 'Next award')).toBeEnabled({ timeout: 23000 })
    await expect(screen.locator('.winners blockquote').first()).toBeVisible()
    await screen.screenshot({ path: info.outputPath('long-tie.png'), fullPage: true })
    await expect(screen.locator('.badge')).toBeInViewport({ ratio: 0.99, timeout: 2000 })
    await expect(screen.locator('.winners blockquote')).toHaveCount(1)
    await expect(screen.locator('.winners blockquote')).toContainText('Challenge 2', { timeout: 7000 })
    await expect(phone.locator('.winners blockquote')).toHaveCount(6)
    await btn(phone, 'Next award').click()
    await btn(phone, 'Next award').click()
    await expect(screen.getByText('Bravest', { exact: true })).toBeVisible()
    await expect(screen.locator('.badge')).toBeInViewport({ ratio: 0.99 })
    await screen.screenshot({ path: info.outputPath('players.png'), fullPage: true })
    await expect(screen.locator('.winners strong').first()).toContainText('Name5', { timeout: 7500 })
    await expect(screen.locator('button')).toHaveCount(0)
    await fits(screen)
  } finally {
    ice.close()
  }
})
