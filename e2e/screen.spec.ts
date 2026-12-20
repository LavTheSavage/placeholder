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
  await btn(page, 'Skip (3 left)').click()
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

test('hands-free laptop follows phones through a card tie, private Peek, empty votes, rematch and handoff', async ({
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
    await host.goto('https://darepop.test/?screen')
    await expect(host.locator('.scan')).toBeVisible()
    await expect(host.locator('button')).toHaveCount(0)
    const code = await host.getByTestId('room-code').innerText()
    await expect(host.locator('.person')).toHaveCount(0)
    await host.screenshot({ path: info.outputPath('invite.png'), fullPage: true })
    for (const p of [a, b]) {
      await p.goto(p === a ? host.url() : 'https://darepop.test/')
      if (p === a) {
        await p.reload()
        await expect(p.getByPlaceholder('7 characters')).toHaveValue(code)
      }
      await p.getByPlaceholder('Your name').fill(p === a ? 'Asha' : 'Sam')
      if (p === a) await photo(p)
      else {
        await btn(p, 'Join with a code').click()
        await p.getByPlaceholder('7 characters').fill(code)
      }
      await btn(p, 'Join room').click()
      await btn(p, 'Let’s play').click()
      await expect(p.locator('.controller')).toContainText(
        p === a ? 'You control' : 'Phone controller',
        { timeout: 22000 },
      )
      await fits(p)
    }
    await expect(host.locator('.person')).toHaveCount(2)
    await expect(host.locator('.person img')).toBeVisible()
    await btn(a, 'Quick round').click()
    await expect(btn(a, 'Start game')).toBeEnabled({ timeout: 20000 })
    await expect(btn(b, 'Rules')).toHaveCount(0)
    await btn(a, 'Rules').click()
    await btn(a, 'No cards').click()
    await a.getByLabel('Peek', { exact: true }).check()
    await a.getByLabel('Vote (sec)', { exact: true }).fill('3')
    await btn(a, 'Save rules').click()
    await expect(b.getByText('1 powerup enabled')).toBeVisible()
    const start = btn(a, 'Start game')
    await host.screenshot({ path: info.outputPath('laptop.png'), fullPage: true })
    await start.click()
    for (const p of [a, b]) await expect(p.locator('.sealed')).toHaveCount(9)
    await expect(host.locator('.parcels [role=img]')).toHaveCount(9)
    await expect(host.locator('.hand, .parcels button')).toHaveCount(0)
    await host.screenshot({ path: info.outputPath('board.png'), fullPage: true })
    await fits(host)
    await a.screenshot({ path: info.outputPath('phone.png'), fullPage: true })
    await a.getByRole('button', { name: /Scores ·/ }).click()
    await expect(a.locator('.board-scores')).toBeInViewport()
    await a.getByRole('button', { name: /Cards ·/ }).click()
    await expect(a.locator('.hand')).toBeInViewport()
    await btn(a, 'Play').click()
    await expect(a.locator('.turn-info')).toBeInViewport()
    await btn(a, 'Play a minigame').click()
    await expect(btn(a, 'Closest number')).toBeVisible()
    for (const p of [b, host]) {
      await expect(p.locator('.sealed, .parcels [role=img]')).toHaveCount(0)
      await expect(p.getByText('Asha is choosing a minigame')).toBeVisible()
    }
    await expect(host.locator('button')).toHaveCount(0)
    await btn(a, 'Back to boxes').click()
    await expect(b.locator('.sealed')).toHaveCount(9)
    await btn(a, 'Play a minigame').click()
    await btn(a, 'Closest number').click()
    await expect(host.getByText('Play on your phones.')).toBeVisible()
    await expect(host.locator('button')).toHaveCount(0)
    await a.getByLabel('Your guess').fill('53')
    await btn(a, 'Lock in guess').click()
    await expect(a.locator('.locked')).toBeVisible()
    await expect(host.locator('.contest')).not.toContainText('53')
    await b.getByLabel('Your guess').fill('53')
    await btn(b, 'Lock in guess').click()
    await expect(host.locator('.mark.win')).toHaveCount(2)
    await expect(host.locator('.prize-card')).toHaveCount(0)
    for (const phone of [a, b]) await expect(phone.locator('.prize-card')).toContainText('Peek')
    await a.screenshot({ path: info.outputPath('private-card.png'), fullPage: true })
    for (const phone of [a, b]) await expect(btn(phone, 'About Peek')).toHaveCount(2)
    await btn(a, 'Back to boxes').click()
    await expect(a.locator('.sealed')).toHaveCount(9)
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
    await btn(a, 'Next turn').click()
    await expect(host.locator('.parcels [role=img]')).toHaveCount(9)
    await other.locator('.sealed').first().click()
    await expect(btn(other, 'Vote now')).toBeEnabled({ timeout: 9500 })
    await btn(other, 'Vote now').click()
    await expect(btn(a, 'Reopen vote')).toBeVisible({ timeout: 7000 })
    await expect(host.locator('button')).toHaveCount(0)
    await expect(btn(b, 'Discard vote')).toHaveCount(0)
    await btn(a, 'Reopen vote').click()
    await expect(host.getByText('Vote on your phones.')).toBeVisible()
    await btn(a, 'Discard vote').click()
    await expect(host.getByText('Vote discarded')).toBeVisible()
    await btn(a, 'Start awards').click()
    for (let i = 0; i < 5; i++) await btn(a, 'Next award').click()
    await expect(host.locator('button')).toHaveCount(0)
    await btn(a, 'Reveal writers').click()
    await expect(host.getByText('Who wrote it?')).toBeVisible()
    await btn(a, 'Final scores').click()
    await expect(host.locator('.leaders li')).toHaveCount(2)
    await expect(host.locator('button')).toHaveCount(0)
    await btn(a, 'Play again').click()
    await expect(host.locator('.person')).toHaveCount(2)
    await expect(host.getByTestId('room-code')).toHaveText(code)
    await btn(a, 'Leave room').click()
    await btn(a, 'Leave').click()
    await expect(btn(b, 'Rules')).toBeVisible()
    await btn(b, 'Leave room').click()
    await btn(b, 'End room for everyone').click()
    await expect(b.getByText('Room closed')).toBeVisible()
    await expect(host.getByTestId('room-code')).not.toHaveText(code)
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
