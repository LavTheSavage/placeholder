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
    await laptop.goto(file.replace('DarePop.html', 'DarePop-Display.html'))
    await expect(laptop.locator('button')).toHaveCount(0)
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
    await btn(seats[0], 'Quick round').click()
    await btn(seats[0], 'Start game').click()
    await expect(laptop.locator('.board-scores .player')).toHaveCount(2)
    for (const p of seats) await expect(p.locator('.hand')).toBeVisible()
    await fits(laptop)
    await btn(seats[0], 'Leave room').click()
    await btn(seats[0], 'End room for everyone').click()
    for (const p of seats) await expect(p.getByText('Room closed')).toBeVisible()
  } finally {
    ice.close()
  }
})

test('host handoff during selection and after a prize never requires a laptop tap', async ({
  context,
  browserName,
}, info) => {
  test.setTimeout(78000)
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
    await laptop.goto(file.replace('DarePop.html', 'DarePop-Display.html'))
    const code = await laptop.getByTestId('room-code').innerText()
    const players = []
    for (const name of ['Asha', 'Jay', 'Nima']) {
      const phone = await context.newPage()
      players.push(phone)
      await phone.setViewportSize({ width: 320, height: 668 })
      await phone.goto(file)
      await phone.getByPlaceholder('Your name').fill(name)
      await btn(phone, 'Join with a code').click()
      await phone.getByPlaceholder('7 characters').fill(code)
      await btn(phone, 'Join room').click()
      if (await btn(phone, 'Let’s play').isVisible()) await btn(phone, 'Let’s play').click()
      await expect(phone.locator('.controller')).toBeVisible({ timeout: 21000 })
    }
    const [a, b, c] = players
    await btn(a, 'Quick round').click()
    await btn(a, 'Start game').click()
    await btn(a, 'Play a minigame').click()
    await expect(btn(a, 'Lucky roll')).toBeEnabled()
    await fits(a)
    await expect(b.getByText('Asha is choosing a minigame')).toBeVisible()
    await expect(c.locator('.sealed')).toHaveCount(0)
    await laptop.screenshot({ path: info.outputPath('waiting.png') })
    await btn(a, 'Leave room').click()
    await btn(a, 'Leave').click()
    await expect(btn(b, 'Lucky roll')).toBeEnabled({ timeout: 12000 })
    await expect(c.getByText('Jay is choosing a minigame')).toBeVisible()
    await b.screenshot({ path: info.outputPath('menu.png'), fullPage: true })
    await btn(b, 'Lucky roll').click()
    await btn(b, 'Roll dice').click()
    await btn(c, 'Roll dice').click()
    await expect(laptop.locator('.mark')).toHaveCount(2)
    await expect(laptop.locator('button, .hand, .prize-card')).toHaveCount(0)
    await btn(b, 'Leave room').click()
    await btn(b, 'Leave').click()
    await expect(btn(c, 'Back to boxes')).toBeEnabled({ timeout: 12000 })
    await btn(c, 'Back to boxes').click()
    await expect(c.locator('.sealed')).toHaveCount(9)
    await expect(btn(c, 'Play a minigame')).toHaveCount(0)
    await btn(c, 'Leave room').click()
    await expect(btn(c, 'Leave')).toHaveCount(0)
    await btn(c, 'End room for everyone').click()
    await expect(c.getByText('Room closed')).toBeVisible()
    await expect(laptop.getByTestId('room-code')).not.toHaveText(code)
    await expect(laptop.locator('button')).toHaveCount(0)
  } finally {
    ice.close()
  }
})
