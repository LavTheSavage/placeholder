import { test, expect } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { btn, file, fits } from './helpers'

test('a third phone can reflect Swap, then all three agree on the turn, award and replay', async ({
  browser,
}, info) => {
  test.setTimeout(110000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'No routable ICE candidates here.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const contexts = await Promise.all(
    [390, 375, 320].map((width) =>
      browser.newContext({ hasTouch: true, viewport: { width, height: 740 } }),
    ),
  )
  const errors: string[] = []
  try {
    const [host, attacker, defender] = await Promise.all(
      contexts.map(async (c) => {
        await relay.attach(c)
        await ice.attach(c)
        const page = await c.newPage()
        page.on('pageerror', (error) => errors.push(error.message))
        return page
      }),
    )
    await host.goto(file)
    await host.getByPlaceholder('Your name').fill('Raju')
    await btn(host, 'Create room').tap()
    await btn(host, 'Let’s play').tap()
    await btn(host, 'Rules').tap()
    await host.getByLabel('Dares per player').fill('0')
    await host.getByLabel('Rounds', { exact: true }).fill('1')
    await btn(host, 'Save rules').tap()
    // Choose only the seed. The real deal gives Block, Swap and Reflect respectively.
    await host.evaluate(() => {
      const key = 'dp:online:5.1'
      const saved = JSON.parse(sessionStorage.getItem(key)!)
      saved.room.seed = 2302
      sessionStorage.setItem(key, JSON.stringify(saved))
    })
    await host.reload()
    await expect(btn(host, 'Rules')).toBeVisible()
    for (const p of [attacker, defender]) {
      await p.goto(host.url())
      await p.getByPlaceholder('Your name').fill(p === attacker ? 'Nima' : 'Sita')
      await btn(p, 'Join room').tap()
      await btn(p, 'Let’s play').tap()
      await expect(p.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 24000 })
    }
    await expect(host.locator('.roster-item')).toHaveCount(3)
    await btn(host, 'Start game').tap()
    await expect(btn(host, 'About Block')).toBeVisible()
    await expect(btn(attacker, 'About Swap')).toBeVisible()
    await expect(btn(defender, 'About Reflect')).toBeVisible()
    await host.locator('.sealed').first().tap()
    await btn(attacker, 'Swap').tap()
    await btn(attacker, 'Swap to Sita').tap()
    await expect(btn(host, 'Block this dare')).toHaveCount(0)
    await btn(defender, 'Reflect').tap()
    await Promise.all(
      [host, defender, attacker].map(async (p) => {
        await expect(p.getByText('Reflected to Nima!')).toBeVisible()
        await fits(p)
      }),
    )
    await expect(btn(host, 'Vote now')).toHaveCount(0)
    await expect(btn(defender, 'Vote now')).toHaveCount(0)
    await btn(attacker, 'Vote now').tap()
    await Promise.all([btn(host, 'Done!').tap(), btn(defender, 'Nope').tap()])
    await Promise.all([host, attacker, defender].map((p) => btn(p, 'Like').tap()))
    await expect(host.getByText('+2 pts')).toBeVisible()
    await expect(host.getByText('1 Done · 1 Nope')).toBeVisible()
    for (const p of [attacker, defender]) {
      await btn(host, 'Next turn').tap()
      await p.locator('.sealed').first().tap()
      await expect(btn(p, 'Skip (3 left)')).toBeEnabled({ timeout: 10000 })
      await btn(p, 'Skip (3 left)').tap()
    }
    await btn(host, 'Start awards').tap()
    for (let i = 0; i < 5; i++) await btn(host, 'Next award').tap()
    await expect(defender.getByRole('heading', { name: 'Master Saboteur' })).toBeVisible()
    await expect(defender.locator('.winners strong')).toHaveText('Nima')
    await btn(host, 'Reveal writers').tap()
    await btn(host, 'Final scores').tap()
    await expect(defender.locator('.leaders li').first()).toContainText('Nima')
    await btn(defender, 'Replay').tap()
    const first = defender.locator('.replay li').first()
    await expect(first.getByText('Nima played Swap')).toBeVisible()
    await expect(first.getByText('Sita played Reflect')).toBeVisible()
    await expect(first.locator('.performance')).toContainText('Nima')
    await fits(defender)
    await defender.screenshot({ path: info.outputPath('reflect.png'), fullPage: true })
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
