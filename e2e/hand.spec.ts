import { test, expect } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { file, btn, fits } from './helpers'

test('three-card limit, replace, decline, reconnect to a private Peek and discard it', async ({
  browser,
}, info) => {
  test.setTimeout(135000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'No routable ICE candidates here.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const errors: string[] = []
  const contexts = await Promise.all(
    [320, 390].map((width) => browser.newContext({ viewport: { width, height: 730 }, hasTouch: true })),
  )
  try {
    const [host, guest] = await Promise.all(
      contexts.map(async (c) => {
        await relay.attach(c)
        await ice.attach(c)
        const page = await c.newPage()
        page.on('pageerror', (e) => errors.push(e.message))
        return page
      }),
    )
    await host.goto(file)
    await host.getByPlaceholder('Your name').fill('Nima')
    await btn(host, 'Create room').tap()
    await btn(host, 'Let’s play').tap()
    await btn(host, 'Rules').tap()
    await host.getByLabel('Dares per player').fill('0')
    await btn(host, 'No cards').tap()
    await expect(host.getByLabel('Gold box chance')).toBeDisabled()
    await host.getByLabel('Peek', { exact: true }).check()
    await host.getByLabel('Gold box chance').selectOption({ label: '100%' })
    await btn(host, 'Save rules').tap()
    await guest.goto(host.url())
    await guest.getByPlaceholder('Your name').fill('Sarita')
    await btn(guest, 'Join room').tap()
    await btn(guest, 'Let’s play').tap()
    await expect(btn(host, 'Start game')).toBeEnabled({ timeout: 25000 })
    await btn(host, 'Start game').tap()
    await expect(host.locator('.sealed')).toHaveCount(9)
    const [first, second] = (await host.locator('.sealed').first().isEnabled())
      ? [host, guest]
      : [guest, host]
    for (let turn = 1; turn <= 4; turn++) {
      const [p, q] = turn % 2 ? [first, second] : [second, first]
      await p.locator('.sealed').first().tap()
      await expect(btn(p, 'Vote now')).toBeEnabled({ timeout: 12000 })
      await btn(p, 'Vote now').tap()
      await btn(q, 'Done!').tap()
      await Promise.all([host, guest].map((page) => btn(page, 'Like').tap()))
      if (turn >= 3) {
        await expect(p.locator('.offer')).toBeVisible()
        await expect(q.locator('.offer')).toHaveCount(0)
        await fits(p)
        if (turn === 3) await p.screenshot({ path: info.outputPath('offer.png'), fullPage: true })
        await btn(p, turn === 3 ? 'Replace Peek in slot 2' : 'Decline').tap()
        await expect(p.locator('.offer')).toHaveCount(0)
        await expect(btn(p, 'About Peek')).toHaveCount(3)
      }
      await btn(host, 'Next turn').tap()
    }
    await expect(first.locator('.offer')).toBeVisible()
    await btn(first, 'Peek').tap()
    await first.locator('.sealed').first().tap()
    const secret = await first.locator('.secret h2').innerText()
    await expect(first.locator('.offer')).toHaveCount(0)
    await expect(btn(first, 'About Peek')).toHaveCount(2)
    await first.reload()
    await expect(first.locator('.secret h2')).toHaveText(secret, { timeout: 30000 })
    await expect(second.locator('.sealed')).toHaveCount(6, { timeout: 30000 })
    await expect(second.getByText(secret, { exact: true })).toHaveCount(0)
    await btn(first, 'Uncomfortable? Discard privately').tap()
    await expect(first.locator('.sealed')).toHaveCount(5)
    await expect(btn(first, 'Peek')).toHaveCount(0)
    await expect(second.locator('.sealed')).toHaveCount(5, { timeout: 30000 })
    for (const p of [first, second]) {
      await p.locator('.sealed').first().tap()
      await expect(btn(p, 'Skip (free)')).toBeEnabled({ timeout: 12000 })
      await btn(p, 'Skip (free)').tap()
      await btn(host, p === first ? 'Next turn' : 'Start awards').tap()
    }
    for (let i = 0; i < 5; i++) await btn(host, 'Next award').tap()
    await btn(host, 'Reveal writers').tap()
    await expect(guest.locator('.replay li')).toHaveCount(6)
    await btn(host, 'Final scores').tap()
    await btn(guest, 'Replay').tap()
    await expect(guest.locator('.replay li')).toHaveCount(7)
    await expect(guest.getByText(secret, { exact: true })).toHaveCount(0)
    await expect(guest.getByText('Discarded', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
