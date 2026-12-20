import { test, expect } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { btn, photo, file } from './helpers'

test('WebKit guest keeps the last scores after an abrupt Chromium host loss', async ({
  browser,
  playwright,
}) => {
  test.setTimeout(85000)
  const safariEngine = await playwright.webkit.launch({
    args: [],
    executablePath: process.env.DAREPOP_WEBKIT,
  })
  const relay = createRelay(),
    ice = await localIce()
  const a = await browser.newContext({ viewport: { width: 412, height: 871 }, hasTouch: true })
  const b = await safariEngine.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true })
  try {
    for (const ctx of [a, b]) {
      await relay.attach(ctx)
      await ice.attach(ctx)
    }
    const host = await a.newPage(),
      guest = await b.newPage()
    await host.goto(file)
    await host.getByPlaceholder('Your name').fill('Aayu')
    await btn(host, 'Create room').tap()
    await btn(host, 'Let’s play').tap()
    await btn(host, 'Rules').tap()
    await host.getByLabel('Dares per player').fill('1')
    await btn(host, 'Save rules').tap()
    await guest.goto(file)
    await guest.getByPlaceholder('Your name').fill('Kriti')
    await btn(guest, 'Join with a code').tap()
    await guest.getByPlaceholder('7 characters').fill(await host.getByTestId('room-code').innerText())
    await btn(guest, 'Join room').tap()
    await btn(guest, 'Let’s play').tap()
    await expect(guest.locator('.roster-item')).toHaveCount(2, { timeout: 24000 })
    for (const p of [host, guest]) {
      await p
        .getByLabel('Dare 1', { exact: true })
        .fill(p === host ? 'Mime a\nphone call' : 'Act like a puppy')
      await btn(p, 'Save dares').tap()
      await expect(btn(p, 'Dares saved')).toBeVisible()
    }
    await btn(host, 'Start game').tap()
    await expect(guest.locator('.sealed')).toHaveCount(9)
    await btn(guest, 'Edit profile').tap()
    await photo(guest)
    await btn(guest, 'Done').tap()
    await expect(host.locator('.board-scores img')).toHaveCount(1)
    const [player, voter] = (await host.locator('.sealed').first().isEnabled())
      ? [host, guest]
      : [guest, host]
    await player.locator('.sealed').first().tap()
    await expect(btn(player, 'Vote now')).toBeEnabled({ timeout: 9000 })
    await btn(player, 'Vote now').tap()
    await btn(voter, 'Done!').tap()
    await Promise.all([player, voter].map((p) => btn(p, 'Like').tap()))
    await expect(guest.getByText('+2 pts')).toBeVisible()
    await host.close()
    await expect(guest.getByText('Last saved scores')).toBeVisible({ timeout: 30000 })
    expect((await guest.locator('.section-head b').allTextContents()).sort()).toEqual(['0', '2'])
    await btn(guest, 'Retry connection').click()
    await expect(guest.getByText('Last saved scores')).toBeVisible()
    await guest.reload()
    await expect(guest.getByText('Last saved scores')).toBeVisible()
    expect((await guest.locator('.section-head b').allTextContents()).sort()).toEqual(['0', '2'])
  } finally {
    ice.close()
    await a.close()
    await safariEngine.close()
  }
})
