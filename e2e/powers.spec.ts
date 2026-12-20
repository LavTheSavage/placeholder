import { test, expect, type Page } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { file, btn, fits } from './helpers'

test('real deal, private Peek, Reflect, Twist, Reroll, Steal, Swap and paginated replay', async ({
  browser,
}, info) => {
  test.setTimeout(170000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'No routable ICE candidates here.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const contexts = await Promise.all(
    [320, 375].map((width) => browser.newContext({ hasTouch: true, viewport: { width, height: 750 } })),
  )
  try {
    const errors: string[] = []
    const [host, guest] = await Promise.all(
      contexts.map(async (c) => {
        await relay.attach(c)
        await ice.attach(c)
        const p = await c.newPage()
        p.on('pageerror', (e) => {
          errors.push(e.message)
          console.log(e.message)
        })
        return p
      }),
    )
    await host.goto(file)
    await host.getByPlaceholder('Your name').fill('Mina')
    await btn(host, 'Create room').tap()
    await btn(host, 'Let’s play').tap()
    await btn(host, 'Rules').tap()
    await host.getByLabel('Dares per player').fill('0')
    await host.getByLabel('Bus / Travel').check()
    await host.getByLabel('Gold box chance').selectOption({ label: '100%' })
    await btn(host, 'Save rules').tap()
    await expect(btn(host, 'Rules')).toBeVisible()
    // Pin only the pre-deal RNG seed so that this sequence is reproducible. All cards
    // are dealt, spent and earned in-game through the production host and clients.
    await host.evaluate(() => {
      const key = 'dp:online:4'
      const saved = JSON.parse(sessionStorage.getItem(key)!)
      saved.room.seed = 6002744
      sessionStorage.setItem(key, JSON.stringify(saved))
    })
    await host.reload()
    await expect(btn(host, 'Rules')).toBeVisible()
    await guest.goto(host.url())
    await guest.getByPlaceholder('Your name').fill('Sanu')
    await btn(guest, 'Join room').tap()
    await btn(guest, 'Let’s play').tap()
    await expect(btn(host, 'Start game')).toBeEnabled({ timeout: 25000 })
    await btn(host, 'Start game').tap()
    await expect(btn(host, 'About Reflect')).toBeVisible()
    await expect(btn(guest, 'About Double Dare')).toBeVisible()
    await expect(btn(guest, 'About Reflect')).toHaveCount(0)
    const pick = async (p: Page) => p.locator('.sealed').first().tap()
    async function perform(player: Page, move = true) {
      const voter = player === host ? guest : host
      await expect(btn(player, 'Vote now')).toBeEnabled({ timeout: 11000 })
      await btn(player, 'Vote now').tap()
      await btn(voter, 'Done!').tap()
      await Promise.all([host, guest].map((p) => btn(p, 'Like').tap()))
      await expect(player.getByText(/earned a card/)).toBeVisible()
      if (move) await btn(host, 'Next turn').tap()
    }
    await pick(host)
    await btn(guest, 'Double Dare').tap()
    await btn(host, 'Reflect').tap()
    await expect(guest.getByText('Reflected to Sanu!')).toBeVisible()
    await expect(guest.getByText('Double the amount or time!')).toBeVisible()
    await perform(guest)

    await pick(guest)
    await expect(btn(guest, 'Twist')).toBeEnabled({ timeout: 10000 })
    await btn(guest, 'Twist').tap()
    await expect(btn(guest, 'While Standing on One Leg')).toHaveCount(0)
    await fits(guest)
    await guest.screenshot({ path: info.outputPath('twists.png'), fullPage: true })
    await btn(guest, 'In Slow Motion').tap()
    await expect(host.locator('.flipped .twist')).toContainText('In Slow Motion')
    await perform(guest)
    await expect(host.locator('.pickup')).toContainText('Catch-up · Peek')
    await btn(host, 'Peek').tap()
    await pick(host)
    const prompt = await host.locator('.secret h2').innerText()
    await expect(guest.getByText(prompt, { exact: true })).toHaveCount(0)
    await btn(host, 'Choose another').tap()
    await btn(host, 'View peek again').tap()
    await btn(host, 'Open this box').tap()
    await expect(guest.getByText(prompt, { exact: true })).toBeVisible({ timeout: 10000 })
    await perform(host)

    await pick(guest)
    await expect(btn(guest, 'Reroll (−1)')).toBeEnabled({ timeout: 10000 })
    const original = await guest.locator('.flipped h2').innerText()
    await btn(guest, 'Reroll (−1)').tap()
    await expect(host.locator('.sealed')).toHaveCount(0)
    await fits(guest)
    await pick(guest)
    await expect(host.locator('.flipped h2')).not.toHaveText(original)
    await expect(guest.locator('.current .score')).toHaveAttribute('aria-label', '5 points')
    await perform(guest)
    await pick(host)
    await btn(guest, 'Steal').tap()
    await expect(host.getByText('Sanu stole a card!')).toBeVisible({ timeout: 10000 })
    await expect(host.locator('.pickup')).toContainText('Sanu took your Twist')
    await expect(btn(guest, 'About Twist')).toBeVisible()
    await expect(btn(host, 'About Twist')).toHaveCount(0)
    await perform(host)
    await pick(guest)
    await btn(host, 'Swap').tap()
    await btn(host, 'Swap to Mina').tap()
    await expect(btn(host, 'Reroll (−1)')).toBeEnabled({ timeout: 10000 })
    await expect(host.getByText('Swapped to Mina')).toBeVisible()
    await btn(host, 'Reroll (−1)').tap()
    await pick(host)
    await expect(btn(host, 'Vote now')).toBeEnabled()
    const discarded = await guest.locator('.flipped h2').innerText()
    await btn(guest, 'Uncomfortable? Discard').tap()
    await expect(guest.locator('.flipped h2')).not.toHaveText(discarded)
    await perform(host, false)

    await btn(host, 'Start awards').tap()
    await expect(guest.locator('.winners blockquote')).toHaveCount(6)
    await fits(guest)
    for (let i = 0; i < 5; i++) await btn(host, 'Next award').tap()
    await btn(host, 'Reveal writers').tap()
    await expect(guest.locator('.replay li')).toHaveCount(8)
    await btn(host, 'Final scores').tap()
    await btn(guest, 'Replay').tap()
    await expect(guest.getByText('9 boxes')).toBeVisible()
    await expect(guest.getByText(discarded, { exact: true })).toHaveCount(0)
    await expect(guest.getByText(original, { exact: true })).toBeVisible()
    await btn(guest, 'More entries').tap()
    await expect(guest.locator('.replay li')).toHaveCount(1)
    await guest.getByLabel('Filter replay').selectOption('reroll')
    await expect(guest.locator('.replay li')).toHaveCount(2)
    await expect(guest.locator('.replay .outcome')).toHaveText(['Rerolled', 'Rerolled'])
    await guest.getByLabel('Filter replay').selectOption('wrote')
    await expect(guest.getByText('No boxes match this filter.')).toBeVisible()
    await btn(guest, 'Show all boxes').tap()
    await expect(guest.locator('.replay li')).toHaveCount(8)
    await expect(guest.getByText('Sanu played Double Dare')).toBeVisible()
    await expect(guest.getByText('Mina played Reflect')).toBeVisible()
    await expect(guest.getByText('Sanu played Steal')).toBeVisible()
    await expect(guest.getByText('Mina played Swap')).toBeVisible()
    await expect(guest.getByText('Sanu took your Twist')).toHaveCount(0)
    await guest.screenshot({ path: info.outputPath('card-log.png'), fullPage: true })
    await btn(guest, 'More entries').tap()
    await btn(guest, 'Previous entries').tap()
    await expect(guest.locator('.replay li')).toHaveCount(8)
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((c) => c.close()))
  }
})
