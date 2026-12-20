import { test, expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const url = pathToFileURL(resolve('dist/DarePop-Practice.html')).href
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function open(page: Page) {
  await page.goto(url)
  await page.locator('.gift-button').first().focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.locator('dialog .primary').tap()
  await expect(button(page, 'Vote now')).toBeEnabled()
}

test('fast second tap cannot cast the next vote, even after a reload', async ({ page }) => {
  await open(page)
  await button(page, 'Vote now').tap()
  await expect(page.locator('h1')).toHaveText('Pass to Bibu')
  await button(page, 'Done!').dblclick()
  await expect(page.locator('h1')).toHaveText('Pass to Mina')
  await expect(page.locator('.tally')).toContainText('1 Done')
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Pass to Mina')
  await button(page, 'Nope').tap()
  await button(page, 'Like').dblclick()
  await expect(page.locator('.vote-label')).toContainText('2 of 3')
  await page.reload()
  await expect(page.locator('.vote-label')).toContainText('2 of 3')
  await button(page, 'Uncomfortable? Discard').tap()
  await expect(page.locator('.panel h2')).toHaveText('Dare discarded')
  await expect(page.locator('.scores strong')).toHaveText(['0', '0', '0'])
})

test('six turns, skips, discard, ties, rating, final scoreboard and rematch work offline', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await open(page)
  for (let i = 1; i <= 6; i++) {
    if (i > 1) await button(page, 'Open box ' + i).tap()
    if (i === 1 || i === 4) await button(page, i === 1 ? 'Skip (free)' : 'Skip (−1)').tap()
    else if (i === 2) await button(page, 'Uncomfortable? Discard').tap()
    else {
      for (const name of ['Vote now', 'Done!', 'Nope', 'Like', 'Dislike', 'Like'])
        await button(page, name).tap()
      await expect(page.locator('.panel h2')).toHaveText('Nailed it! +2')
    }
    await button(page, i === 6 ? 'Final scores' : 'Next turn').tap()
  }
  await expect(page.locator('li.winner')).toContainText('Mina')
  await expect(page.locator('.results strong:last-child')).toHaveText(['4 pts', '2 pts', '-1 pts'])
  await page.reload()
  await expect(page.locator('li.winner')).toContainText('Mina')
  await button(page, 'Play again').tap()
  await expect(page.locator('.gift-button')).toHaveCount(6)
  await expect(page.locator('.scores strong')).toHaveText(['0', '0', '0'])
  await button(page, 'Restart practice').tap()
  await button(page, 'Restart').tap()
  await button(page, 'How to play').tap()
  await button(page, 'Got it').tap()
  expect(errors).toEqual([])
})

test('keyboard and touch continue working with unavailable browser storage', async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ['sessionStorage', 'localStorage'])
      Object.defineProperty(window, key, {
        get() {
          throw Error('Storage unavailable')
        },
      })
  })
  await open(page)
  await button(page, 'Vote now').tap()
  await button(page, 'Nope').tap()
  await button(page, 'Nope').tap()
  await expect(page.locator('.vote-label')).toContainText('1 of 3')
  await button(page, 'Uncomfortable? Discard').tap()
  await expect(page.locator('.panel h2')).toHaveText('Dare discarded')
})

test('box grid fits narrow, landscape and desktop screens', async ({ page }) => {
  await page.goto(url)
  await expect(page.locator('.gift-button')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [375, 667],
    [390, 844],
    [412, 915],
    [667, 375],
    [844, 390],
    [760, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    expect(await page.evaluate(() => document.body.scrollWidth), String(width)).toBeLessThanOrEqual(
      width,
    )
    const min = await page
      .locator('.gift-button')
      .evaluateAll((nodes) => Math.min(...nodes.map((b) => b.clientWidth)))
    expect(min).toBeGreaterThanOrEqual(44)
  }
})

test('enlarged text reflows at 320px through a full vote', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '30px'
  })
  for (const name of ['Vote now', 'Done!', 'Nope', 'Like', 'Dislike', 'Like', 'Next turn']) {
    expect(await page.evaluate(() => document.body.scrollWidth), name).toBeLessThanOrEqual(320)
    await button(page, name).tap()
  }
  await expect(page.locator('.gift-button')).toHaveCount(5)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(320)
})
