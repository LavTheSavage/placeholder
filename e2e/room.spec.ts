import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { file, btn, photo, fits } from './helpers'

const lobby = async (p: Page) =>
  expect(p.getByText('Lobby', { exact: true })).toBeVisible({ timeout: 24000 })
async function finish(host: Page, friend: Page, info: TestInfo) {
  await btn(host, 'Start awards').click()
  for (const name of [
    'Most Loved Dare',
    'Chaos Writer',
    'Bravest',
    'Best Dare Writer',
    'Chicken of the Night',
    'Master Saboteur',
  ]) {
    for (const p of [host, friend]) {
      await expect(p.getByRole('heading', { name, exact: true })).toBeVisible()
      await fits(p)
    }
    if (name === 'Bravest') {
      await expect(host.locator('.finale')).toHaveCSS('display', 'grid')
      if (host.url().startsWith('https:')) {
        const crown = host.locator('.compact .medal')
        await expect(crown).toBeVisible()
        const frame = await crown.boundingBox()
        expect(frame!.width).toBeGreaterThan(65)
        expect(frame!.height).toBeGreaterThan(65)
      }
      await host.waitForTimeout(1200)
      await host.screenshot({ path: info.outputPath('award.png'), fullPage: true })
    }
    await btn(host, name === 'Master Saboteur' ? 'Reveal writers' : 'Next award').click()
  }
  await expect(friend.getByText('Who wrote it?')).toBeVisible()
  await expect(friend.locator('.replay li').first()).toBeVisible()
  await fits(friend)
  await host.screenshot({ path: info.outputPath('reveal.png'), fullPage: true })
  await btn(host, 'Final scores').click()
  await expect(host.locator('.leaders li')).toHaveCount(2)
  await expect(btn(host, 'Play again')).toBeEnabled()
  await expect(host.locator('.intro')).toHaveCSS('display', 'grid')
  const [intro, nav, list] = await Promise.all([
    host.locator('.intro').boundingBox(),
    host.locator('nav[aria-label="Game results"]').boundingBox(),
    host.locator('.leaders').boundingBox(),
  ])
  expect(nav!.y - (intro!.y + intro!.height)).toBeGreaterThan(12)
  expect(list!.y - (nav!.y + nav!.height)).toBeGreaterThan(12)
  await host.screenshot({ path: info.outputPath('leader.png'), fullPage: true })
  await btn(friend, 'Awards').click()
  await expect(friend.locator('.recap')).toHaveCount(6)
  await btn(friend, 'Replay').click()
  await expect(friend.getByText('Dare replay')).toBeVisible()
  await fits(friend)
  await friend.screenshot({ path: info.outputPath('replay.png'), fullPage: true })
}
test('two Trystero peers play through a rematch with a profile photo and refresh', async ({
  browser,
}, info) => {
  test.setTimeout(100000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox needs a routable interface to gather ICE candidates here.',
  )
  const relay = createRelay()
  const ice = await localIce()
  const a = await browser.newContext({
    reducedMotion: 'no-preference',
    viewport: { width: 390, height: 844 },
  })
  const b = await browser.newContext({ viewport: { width: 375, height: 750 } })
  try {
    for (const ctx of [a, b]) {
      await relay.attach(ctx)
      await ice.attach(ctx)
    }
    const host = await a.newPage(),
      guest = await b.newPage()
    const errors: string[] = []
    for (const p of [host, guest])
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.log(e.message)
      })
    await host.goto(file)
    await photo(host)
    await host.getByPlaceholder('Your name').fill('Mina')
    await btn(host, 'Create room').click()
    await btn(host, 'Let’s play').click()
    await lobby(host)
    const code = await host.getByTestId('room-code').innerText()
    await guest.goto(file)
    await guest.getByPlaceholder('Your name').fill('Sanu')
    await btn(guest, 'Join with a code').click()
    await guest.getByPlaceholder('7 characters').fill(code)
    await btn(guest, 'Join room').click()
    await btn(guest, 'Let’s play').click()
    await lobby(guest)
    await expect(host.locator('.roster-item')).toHaveCount(2)
    expect(relay.events).toBeGreaterThan(0)
    const avatar = guest.locator('.roster-item img').first()
    await expect(avatar).toBeVisible()
    await expect(avatar).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
    await expect.poll(() => avatar.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toEqual(160)
    await btn(host, 'Rules').click()
    await host.getByLabel('Rounds', { exact: true }).fill('1')
    await host.getByLabel('Dares per player').fill('1')
    await host.getByLabel('Preset count').fill('0')
    await btn(host, 'No cards').click()
    await host.getByLabel('Double Dare', { exact: true }).check()
    await host.getByLabel('Gold box chance').selectOption({ label: '100%' })
    await btn(host, 'Save rules').click()
    await expect(guest.getByText('At least 1 each.', { exact: false })).toBeVisible()
    for (const p of [host, guest]) {
      await p
        .getByLabel('Dare 1', { exact: true })
        .fill(p === host ? 'Do a robot dance' : 'Pretend to be a frog')
      await btn(p, 'Save dares').click()
      await expect(btn(p, 'Dares saved')).toBeVisible()
    }
    await expect(guest.getByText('Do a robot dance')).toHaveCount(0)
    await guest.reload()
    await lobby(guest)
    await expect(guest.getByLabel('Dare 1', { exact: true })).toHaveValue('Pretend to be a frog')
    await expect(avatar).toBeVisible()
    await host.reload()
    await lobby(host)
    await expect(btn(host, 'Start game')).toBeEnabled({ timeout: 24000 })
    await host.screenshot({ path: info.outputPath('lobby.png'), fullPage: true })
    await btn(host, 'Start game').click()
    await expect(host.locator('.sealed')).toHaveCount(2)
    await expect(guest.locator('.sealed')).toHaveCount(2)
    const [first, other] = (await host.locator('.sealed').first().isEnabled())
      ? [host, guest]
      : [guest, host]
    await expect(first.getByRole('button', { name: /Open gold box/ })).toHaveCount(2)
    await first.screenshot({ path: info.outputPath('boxes.png'), fullPage: true })
    await fits(first)
    await first.locator('.sealed').first().click()
    await btn(other, 'Double Dare').click()
    await expect(first.getByText('Double Dare!')).toBeVisible()
    await expect(first.locator('.flipped')).toBeVisible({ timeout: 9000 })
    await expect(other.locator('.flipped h2')).toHaveText(await first.locator('.flipped h2').innerText())
    await first.getByRole('button', { name: /Start \d+s timer/ }).click()
    await first.screenshot({ path: info.outputPath('turn.png'), fullPage: true })
    await btn(first, 'Vote now').click()
    await expect(btn(first, 'Done!')).toHaveCount(0)
    await btn(other, 'Done!').click()
    await btn(first, 'Like').click()
    await btn(other, 'Like').click()
    for (const p of [host, guest]) await expect(p.getByText('+4 pts')).toBeVisible()
    await expect(first.getByText(/earned a card/)).toBeVisible()
    await expect(first.locator('.pickup')).toContainText('Gold reward')
    await expect(other.locator('.pickup')).toHaveCount(0)
    await btn(host, 'Next turn').click()
    await other.locator('.sealed').first().click()
    await expect(btn(other, 'Skip (3 left)')).toBeEnabled({ timeout: 9000 })
    await btn(other, 'Skip (3 left)').click()
    await finish(host, guest, info)
    await expect(guest.locator('.replay li')).toHaveCount(2)
    await expect(guest.getByText('Written by Mina')).toBeVisible()
    await expect(guest.getByText('Written by Sanu')).toBeVisible()
    await expect(guest.getByText('1 like · 0 dislikes')).toBeVisible()
    await guest.getByLabel('Filter replay').selectOption('wrote')
    await expect(guest.locator('.replay li')).toHaveCount(1)
    await expect(guest.getByText('Written by Sanu')).toBeVisible()
    await guest.getByLabel('Filter replay').selectOption('mine')
    await expect(guest.locator('.replay li')).toHaveCount(1)
    await expect(guest.locator('.replay .performance')).toContainText('Sanu')
    await btn(guest, 'Scores').click()
    await btn(guest, 'Show point breakdown').click()
    await expect(guest.locator('.leaders li').filter({ hasText: '+1 from writing' })).toHaveCount(1)
    await expect(guest.locator('.leaders li').filter({ hasText: '4 from turns' })).toHaveCount(1)
    await fits(guest)
    await guest.screenshot({ path: info.outputPath('breakdown.png'), fullPage: true })
    await btn(guest, 'Show completions and likes').click()
    for (const p of [host, guest]) {
      await expect(p.locator('.leaders li')).toHaveCount(2)
      await expect(p.locator('.leaders img')).toHaveCount(1)
      await fits(p)
    }
    await btn(host, 'Play again').click()
    await lobby(guest)
    await expect(guest.getByTestId('room-code')).toHaveText(code)
    await btn(host, 'Edit profile').click()
    await btn(host, 'Remove').click()
    await btn(host, 'Done').click()
    await expect(guest.locator('.roster-item img')).toHaveCount(0)
    await btn(host, 'Leave room').click()
    await btn(host, 'End room').click()
    await expect(guest.getByText('Room closed')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await a.close()
    await b.close()
  }
})
test('hosted build handles duplicate names, a spectator, Block and reopening a timed-out vote', async ({
  browser,
}, info) => {
  test.setTimeout(105000)
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Firefox needs a routable interface to gather ICE candidates here.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const contexts = await Promise.all(
    [320, 420, 860].map((width) =>
      browser.newContext({ viewport: { width, height: 810 }, reducedMotion: 'reduce' }),
    ),
  )
  try {
    const errors: string[] = []
    const [host, friend, late] = await Promise.all(
      contexts.map(async (ctx) => {
        await relay.attach(ctx)
        await ice.attach(ctx)
        await ctx.route('https://darepop.test/**', (route) => {
          const path = new URL(route.request().url()).pathname
          if (path === '/') return route.fulfill({ path: 'dist/index.html', contentType: 'text/html' })
          if (path.startsWith('/assets/')) return route.fulfill({ path: 'dist' + path })
          return route.abort()
        })
        const page = await ctx.newPage()
        page.on('pageerror', (e) => errors.push(e.message))
        return page
      }),
    )
    await host.goto('https://darepop.test/')
    await host.getByPlaceholder('Your name').fill('Mina')
    await btn(host, 'Create room').click()
    await btn(host, 'Let’s play').click()
    await lobby(host)
    await btn(host, 'Rules').click()
    await host.getByLabel('Rounds', { exact: true }).fill('1')
    await host.getByLabel('Dares per player').fill('0')
    await host.getByLabel('Vote (sec)', { exact: true }).fill('2')
    await btn(host, 'No cards').click()
    await host.getByLabel('Block', { exact: true }).check()
    await btn(host, 'Save rules').click()
    async function follow(page: Page, name: string) {
      await page.goto(host.url())
      await page.getByPlaceholder('Your name').fill(name)
      await btn(page, 'Join room').click()
      await btn(page, 'Let’s play').click()
    }
    await follow(friend, 'mINa')
    await expect(friend.getByRole('alert')).toContainText('That name is taken', { timeout: 24000 })
    await friend.getByPlaceholder('Your name').fill('Raju')
    await btn(friend, 'Join room').click()
    await lobby(friend)
    await btn(host, 'Start game').click()
    await expect(friend.locator('.sealed')).toHaveCount(9)
    await follow(late, 'Nita')
    await expect(late.getByText(/You’re watching/)).toBeVisible({ timeout: 24000 })
    await expect(late.locator('.sealed').first()).toBeDisabled()
    await expect(late.locator('.hand')).toHaveCount(0)
    const [first, second] = (await host.locator('.sealed').first().isEnabled())
      ? [host, friend]
      : [friend, host]
    await btn(first, 'More boxes').click()
    await expect(first.locator('.sealed')).toHaveCount(1)
    await first.locator('.sealed').first().click()
    await btn(first, 'Block this dare').click()
    await expect(late.getByText('Blocked!')).toBeVisible()
    await btn(host, 'Next turn').click()
    await second.locator('.sealed').first().click()
    await expect(btn(second, 'Vote now')).toBeEnabled({ timeout: 9000 })
    const before = await second.locator('.flipped h2').innerText()
    await expect(first.getByRole('button', { name: /Discard/ })).toHaveCount(0)
    await btn(second, 'Vote now').click()
    await expect(btn(host, 'Reopen vote')).toBeVisible({ timeout: 6000 })
    await btn(host, 'Reopen vote').click()
    await btn(first, 'Nope').click()
    await expect(btn(late, 'Like')).toHaveCount(0)
    await Promise.all([host, friend].map((p) => btn(p, 'Dislike').click()))
    // Let the existing peers stay connected while the host loses the static site.
    let missing = 0
    await host.route('**/assets/AwardStage-*.js', (route) => {
      missing++
      return route.abort()
    })
    await finish(host, late, info)
    expect(missing).toBeGreaterThan(0)
    await expect(host.locator('.intro .medal')).toBeVisible()
    await expect(late.locator('.intro .mini')).toBeVisible()
    await expect(late.locator('option[value=mine]')).toHaveCount(0)
    await expect(late.locator('.replay li')).toHaveCount(2)
    await expect(late.getByText('0 likes · 2 dislikes')).toBeVisible()
    await expect(late.getByText(before, { exact: true })).toBeVisible()
    await btn(late, 'Scores').click()
    await expect(late.locator('.leaders li')).toHaveCount(2)
    await btn(host, 'Play again').click()
    await expect(late.locator('.roster-item')).toHaveCount(3)
    await expect(late.getByLabel('Dare 1', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    ice.close()
    await Promise.all(contexts.map((ctx) => ctx.close()))
  }
})
