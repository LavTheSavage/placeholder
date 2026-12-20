import { test, expect } from '@playwright/test'
import { btn, file } from './helpers'
import { createRelay } from './relay'
import { localIce } from './stun'

test('two players take three free skips each and can still decline on the fourth turn', async ({
  browser,
}, info) => {
  test.setTimeout(130000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox requires a routable ICE interface.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const contexts = await Promise.all(
    [360, 375].map((width) =>
      browser.newContext({ viewport: { width, height: 720 }, hasTouch: true, reducedMotion: 'reduce' }),
    ),
  )
  try {
    const phones = await Promise.all(
      contexts.map(async (ctx) => {
        await relay.attach(ctx)
        await ice.attach(ctx)
        return ctx.newPage()
      }),
    )
    const [host, guest] = phones
    for (const page of phones) {
      await page.goto(file)
      await page.getByPlaceholder('Your name').fill(page === host ? 'Mina' : 'Binu')
      if (page === guest) {
        await btn(page, 'Join with a code').tap()
        await page.getByPlaceholder('7 characters').fill(await host.getByTestId('room-code').innerText())
      }
      await btn(page, page === host ? 'Create room' : 'Join room').tap()
      await btn(page, 'Let’s play').tap()
      await expect(page.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 22000 })
    }
    await btn(host, 'Quick round').tap()
    await btn(host, 'Rules').tap()
    await host.getByLabel('Rounds', { exact: true }).fill('4')
    await btn(host, 'No cards').tap()
    await btn(host, 'Save rules').tap()
    await btn(host, 'Start game').tap()
    for (let turn = 0; turn < 8; turn++) {
      for (const p of phones) await expect(p.locator('.sealed').first()).toBeVisible({ timeout: 10000 })
      const [actor, voter] = (await host.locator('.sealed').first().isEnabled())
        ? [host, guest]
        : [guest, host]
      await actor.locator('.sealed').first().tap()
      await expect(btn(actor, 'Vote now')).toBeEnabled({ timeout: 12000 })
      await expect(actor.getByRole('button', { name: /discard/i })).toHaveCount(0)
      if (turn < 6) {
        await btn(actor, 'Skip (' + (3 - Math.floor(turn / 2)) + ' left)').tap()
      } else {
        await expect(btn(actor, 'No skips left')).toBeDisabled()
        await actor.screenshot({ path: info.outputPath('limit-' + turn + '.png') })
        await btn(actor, 'Vote now').tap()
        await btn(voter, 'Nope').tap()
        await Promise.all(phones.map((p) => btn(p, 'Like').tap()))
      }
      for (const phone of phones) await expect(phone.locator('.stage .points')).toHaveText('0 pts')
      if (turn < 7) await btn(host, 'Next turn').tap()
    }
    await expect(btn(host, 'Start awards')).toBeEnabled()
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
