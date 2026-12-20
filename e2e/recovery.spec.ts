import { test, expect, type Page } from '@playwright/test'
import { file, btn, fits, photo } from './helpers'
import { createRelay } from './relay'
import { localIce } from './stun'

async function hostRoom(p: Page) {
  await p.goto(file)
  await p.getByPlaceholder('Your name').fill('Mina')
  await btn(p, 'Create room').click()
  await btn(p, 'Let’s play').click()
  await expect(p.getByTestId('room-code')).toBeVisible()
}
test.beforeEach(async ({ context }) => {
  await createRelay().attach(context)
})
test('refresh keeps private drafts separate from saved dares', async ({ page }) => {
  await hostRoom(page)
  const first = page.getByLabel('Dare 1', { exact: true })
  await first.fill('Mime a phone call')
  await page.reload()
  await expect(first).toHaveValue('Mime a phone call')
  await expect(page.getByText('Writing', { exact: true })).toBeVisible()
  await page.getByLabel('Dare 2', { exact: true }).fill('Give your best wave')
  await page.getByLabel('Dare 3', { exact: true }).fill('Be a puppy')
  await btn(page, 'Save dares').click()
  await expect(btn(page, 'Dares saved')).toBeVisible()
  await first.fill('Pretend to be a bear')
  await page.reload()
  await expect(first).toHaveValue('Pretend to be a bear')
  await btn(page, 'Undo edits').click()
  await expect(first).toHaveValue('Mime a phone call')
  await expect(btn(page, 'Dares saved')).toBeVisible()
  await first.fill('Secret draft')
  await btn(page, 'Leave room').click()
  await btn(page, 'End room').click()
  await page.getByPlaceholder('Your name').fill('New player')
  await btn(page, 'Create room').click()
  await expect(first).toHaveValue('')
})
test('unremembered photo and name leave the home screen after room closure', async ({ page }) => {
  await hostRoom(page)
  await btn(page, 'Edit profile').click()
  await photo(page)
  await btn(page, 'Done').click()
  await expect(page.locator('.roster-item img')).toHaveCount(1)
  await btn(page, 'Leave room').click()
  await btn(page, 'End room').click()
  await expect(page.locator('.pic img')).toHaveCount(0)
  await expect(page.getByPlaceholder('Your name')).toHaveValue('')
})
test('correct a room code without re-entering the profile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(file)
  await page.getByPlaceholder('Your name').fill('Sanu')
  await btn(page, 'Join with a code').click()
  await page.getByPlaceholder('7 characters').fill('gg1-4ooo')
  await btn(page, 'Join room').click()
  await btn(page, 'Let’s play').click()
  await expect(page.getByText('Room GG14000', { exact: true })).toBeVisible()
  await fits(page)
  await btn(page, 'Edit room code').click()
  await expect(page.getByPlaceholder('7 characters')).toHaveValue('GG14000')
  await expect(page.getByPlaceholder('Your name')).toHaveValue('Sanu')
})
test('a guest leaving mid-match withdraws the photo from the scoreboard', async ({ browser }, info) => {
  test.skip(
    info.project.name === 'firefox' && process.env.DAREPOP_LOOPBACK_ONLY === '1',
    'Loopback-only Firefox cannot gather ICE candidates in this runner.',
  )
  const relay = createRelay(),
    ice = await localIce()
  const a = await browser.newContext(),
    b = await browser.newContext()
  try {
    for (const context of [a, b]) {
      await relay.attach(context)
      await ice.attach(context)
    }
    const host = await a.newPage(),
      guest = await b.newPage()
    await hostRoom(host)
    await btn(host, 'Rules').click()
    await host.getByLabel('Dares per player').fill('0')
    await btn(host, 'Save rules').click()
    await guest.goto(host.url())
    await photo(guest)
    await guest.getByPlaceholder('Your name').fill('Sanu')
    await btn(guest, 'Join room').click()
    await btn(guest, 'Let’s play').click()
    await expect(host.locator('.roster-item img')).toHaveCount(1, { timeout: 24000 })
    await btn(host, 'Start game').click()
    await expect(guest.locator('.sealed').first()).toBeVisible()
    await expect(host.locator('.board-scores img')).toHaveCount(1)
    await btn(guest, 'Leave room').click()
    await btn(guest, 'Leave').click()
    await expect(host.getByText(/Sanu · away/)).toBeVisible()
    await expect(host.locator('.board-scores img')).toHaveCount(0)
    await host.reload()
    await expect(host.getByText(/Sanu · away/)).toBeVisible()
    await expect(host.locator('.board-scores img')).toHaveCount(0)
  } finally {
    ice.close()
    await a.close()
    await b.close()
  }
})

test('the writer sees the duplicate submission before another player is needed', async ({ page }) => {
  await hostRoom(page)
  await page.getByLabel('Dare 1', { exact: true }).fill('Pretend to sing')
  await page.getByLabel('Dare 2', { exact: true }).fill('PRETEND to sing!')
  await page.getByLabel('Dare 3', { exact: true }).fill('Imitate a frog')
  await expect(page.locator('.count')).toHaveText('2 / 3')
  await btn(page, 'Save dares').click()
  await expect(page.getByRole('alert')).toContainText('matches dare 1')
  await expect(page.getByLabel('Dare 2', { exact: true })).toBeFocused()
  await page.getByLabel('Dare 2', { exact: true }).fill('Wave like royalty')
  await expect(page.locator('.count')).toHaveText('3 / 3')
  await btn(page, 'Save dares').click()
  await expect(btn(page, 'Dares saved')).toBeVisible()
})
