import { test, expect } from '@playwright/test'
import { btn, file, fits, photo } from './helpers'
import { createRelay } from './relay'
import { localIce } from './stun'

test('offline screen demo plays all three turns, awards and rematch using keyboard or mouse', async ({
  page,
}, info) => {
  test.setTimeout(75000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1366, height: 768 })
  // WebKit's emulated offline mode also rejects the initial file: navigation.
  // Block and record network attempts before loading, then go offline for play.
  const network: string[] = []
  await page.route(/^https?:/, (route) => {
    network.push(route.request().url())
    return route.abort()
  })
  await page.routeWebSocket(/^wss?:/, (socket) => {
    network.push(socket.url())
    void socket.close()
  })
  if (info.project.name !== 'webkit') await page.context().setOffline(true)
  await page.goto(file)
  if (info.project.name === 'webkit') await page.context().setOffline(true)
  await page.screenshot({ path: info.outputPath('home.png'), fullPage: true })
  await btn(page, 'Try screen demo').click()
  await btn(page, 'Let’s play').click()
  await expect(page.locator('.demo')).toHaveText('Offline demo')
  await expect(page.locator('.parcels button')).toHaveCount(3)
  await expect(page.locator('.board-scores .player')).toHaveCount(3)
  await expect(page.locator('.hand')).toHaveCount(0)
  await fits(page)
  await page.screenshot({ path: info.outputPath('screen.png'), fullPage: true })
  await btn(page, 'How to play').click()
  await page.keyboard.press('1')
  await btn(page, 'Done').click()
  await page.keyboard.press('1')
  await expect(page.getByText('Double Dare!', { exact: true })).toBeVisible()
  await expect(btn(page, 'Vote now')).toBeEnabled({ timeout: 9000 })
  await page.screenshot({ path: info.outputPath('prompt.png'), fullPage: true })
  await btn(page, 'Vote now').click()
  await expect(page.getByText('Demo players are voting…')).toBeVisible()
  await expect(page.getByText('+4 pts')).toBeVisible({ timeout: 8000 })
  await expect(btn(page, 'Next turn')).toBeEnabled()
  await page.keyboard.press('n')
  await page.locator('.parcels button').first().click()
  await expect(page.getByText(/Twist · Sillier/)).toBeVisible({ timeout: 9000 })
  await btn(page, 'Skip (free)').click()
  await btn(page, 'Next turn').click()
  await page.locator('.parcels button').click()
  await expect(btn(page, 'Vote now')).toBeEnabled({ timeout: 9000 })
  await btn(page, 'Vote now').click()
  await expect(btn(page, 'Start awards')).toBeEnabled({ timeout: 8500 })
  await btn(page, 'Start awards').click()
  for (let i = 0; i < 5; i++) await btn(page, 'Next award').click()
  await btn(page, 'Reveal writers').click()
  await expect(page.locator('.replay li')).toHaveCount(3)
  await btn(page, 'Final scores').click()
  await expect(page.locator('.leaders li')).toHaveCount(3)
  await btn(page, 'Play again').click()
  await expect(page.locator('.parcels button')).toHaveCount(3)
  await btn(page, 'Leave demo').click()
  await btn(page, 'Back home').click()
  await expect(btn(page, 'Host on laptop')).toBeVisible()
  expect(errors).toEqual([])
  expect(network).toEqual([])
})

test('laptop mirrors the active controller page and reveal, keeps Peek private, and hosts a rematch', async ({
  browser,
}, info) => {
  test.setTimeout(105000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox requires a routable ICE interface.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const contexts = await Promise.all(
    [1366, 390, 375].map((width) =>
      browser.newContext({ viewport: { width, height: 768 }, reducedMotion: 'reduce' }),
    ),
  )
  const errors: string[] = []
  try {
    const [host, a, b] = await Promise.all(
      contexts.map(async (ctx) => {
        await relay.attach(ctx)
        await ice.attach(ctx)
        await ctx.route('https://darepop.test/**', (route) => {
          const path = new URL(route.request().url()).pathname
          if (path === '/') return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' })
          if (path.startsWith('/assets/')) return route.fulfill({ path: 'dist' + path })
          return route.abort()
        })
        const p = await ctx.newPage()
        p.on('pageerror', (e) => errors.push(e.message))
        return p
      }),
    )
    await host.goto('https://darepop.test/')
    await btn(host, 'Host on laptop').click()
    await btn(host, 'Let’s play').click()
    await expect(btn(host, 'Edit profile')).toHaveCount(0)
    await expect(btn(host, 'Enlarge QR code')).toBeVisible()
    const code = await host.getByTestId('room-code').innerText()
    await expect(host.locator('.person')).toHaveCount(0)
    await btn(host, 'Quick round').click()
    await expect(host.getByRole('button', { name: /Start game/ })).toBeDisabled()
    await host.screenshot({ path: info.outputPath('invite.png'), fullPage: true })
    for (const p of [a, b]) {
      await p.goto(p === a ? host.url() : 'https://darepop.test/')
      await p.getByPlaceholder('Your name').fill(p === a ? 'Asha' : 'Sam')
      if (p === a) await photo(p)
      else {
        await btn(p, 'Join with a code').click()
        await p.getByPlaceholder('7 characters').fill(code)
      }
      await btn(p, 'Join room').click()
      await btn(p, 'Let’s play').click()
      await expect(p.locator('.controller')).toContainText('Phone controller', { timeout: 22000 })
      await fits(p)
    }
    await expect(host.locator('.person')).toHaveCount(2)
    await expect(host.locator('.person img')).toBeVisible()
    await host.reload()
    const start = host.getByRole('button', { name: /Start game/ })
    await expect(start).toBeEnabled({ timeout: 25000 })
    await expect(host.getByTestId('room-code')).toHaveText(code)
    await expect(host.locator('.person img')).toBeVisible()
    await btn(host, 'Rules').click()
    await btn(host, 'No cards').click()
    await host.getByLabel('Peek', { exact: true }).check()
    await btn(host, 'Save rules').click()
    await host.screenshot({ path: info.outputPath('laptop.png'), fullPage: true })
    await start.click()
    for (const p of [a, b]) await expect(p.locator('.sealed')).toHaveCount(9)
    await expect(host.locator('.parcels [role=img]')).toHaveCount(9)
    await expect(host.locator('.hand, .parcels button')).toHaveCount(0)
    await host.screenshot({ path: info.outputPath('board.png'), fullPage: true })
    await fits(host)
    const [first, other] = (await a.locator('.sealed').first().isEnabled()) ? [a, b] : [b, a]
    await btn(other, 'More boxes').click()
    await btn(first, 'More boxes').click()
    await expect(host.locator('.parcels [role=img]')).toHaveCount(1)
    await btn(first, 'Peek').click()
    await first.locator('.sealed').click()
    const secret = await first.locator('.secret h2').innerText()
    for (const p of [host, other]) await expect(p.getByText(secret)).toHaveCount(0)
    await btn(first, 'Open this box').click()
    await expect(host.locator('.reaction')).toBeVisible()
    await expect(host.getByText(secret)).toHaveCount(0)
    await expect(host.locator('.flipped h2')).toHaveText(secret, { timeout: 9000 })
    await expect(btn(host, 'Vote now')).toHaveCount(0)
    await btn(first, 'Vote now').click()
    await expect(host.getByText('Vote on your phones.')).toBeVisible()
    await btn(other, 'Done!').click()
    await expect(host.getByText('Rate privately on your phones.')).toBeVisible()
    await btn(first, 'Like').click()
    await btn(other, 'Like').click()
    await expect(host.getByText('+2 pts')).toBeVisible()
    await btn(host, 'Next turn').click()
    await expect(host.locator('.parcels [role=img]')).toHaveCount(9)
    await other.locator('.sealed').first().click()
    await expect(btn(other, 'Skip (free)')).toBeEnabled({ timeout: 9500 })
    await btn(other, 'Skip (free)').click()
    await btn(host, 'Start awards').click()
    for (let i = 0; i < 5; i++) await btn(host, 'Next award').click()
    await btn(host, 'Reveal writers').click()
    await btn(host, 'Final scores').click()
    await expect(host.locator('.leaders li')).toHaveCount(2)
    await btn(host, 'Play again').click()
    await expect(host.locator('.person')).toHaveCount(2)
    await expect(host.getByTestId('room-code')).toHaveText(code)
    await btn(host, 'Leave room').click()
    await btn(host, 'End room').click()
    for (const p of [a, b]) await expect(p.getByText('Room closed')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
