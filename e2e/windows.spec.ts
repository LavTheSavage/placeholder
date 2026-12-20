import { expect, test } from '@playwright/test'
import { file, btn, fits } from './helpers'
import { createRelay } from './relay'
import { localIce } from './stun'

// Match the quick-start instructions. These three windows share a browser profile.
test('one laptop with three fresh windows can start a quick round from the standalone file', async ({
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox requires a routable ICE interface.',
  )
  const relay = createRelay(),
    ice = await localIce()
  try {
    await relay.attach(context)
    await ice.attach(context)
    const laptop = await context.newPage()
    await laptop.setViewportSize({ width: 1280, height: 720 })
    await laptop.goto(file)
    await btn(laptop, 'Host on laptop').click()
    await btn(laptop, 'Let’s play').click()
    await btn(laptop, 'Quick round').click()
    const code = await laptop.getByTestId('room-code').innerText()
    expect(code).toHaveLength(7)
    await expect(btn(laptop, 'Enlarge QR code')).toHaveCount(0)
    const seats = []
    for (const name of ['One', 'Two']) {
      const p = await context.newPage()
      seats.push(p)
      await p.goto(file)
      await p.getByPlaceholder('Your name').fill(name)
      await btn(p, 'Join with a code').click()
      await p.getByPlaceholder('7 characters').fill(code)
      await btn(p, 'Join room').click()
      if (await btn(p, 'Let’s play').isVisible()) await btn(p, 'Let’s play').click()
      await expect(p.locator('.controller')).toBeVisible({ timeout: 21000 })
    }
    await laptop.bringToFront()
    await laptop.getByRole('button', { name: /Start game · 2 ready/ }).click()
    await expect(laptop.locator('.board-scores .player')).toHaveCount(2)
    for (const p of seats) await expect(p.locator('.hand')).toBeVisible()
    await fits(laptop)
    await btn(laptop, 'Leave room').click()
    await btn(laptop, 'End room').click()
    for (const p of seats) await expect(p.getByText('Room closed')).toBeVisible()
  } finally {
    ice.close()
  }
})
