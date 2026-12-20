import { test, expect } from '@playwright/test'
import { file, btn, fits } from './helpers'
test('all seven minigame controls support a full entry, result and return to boxes', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto(file)
  for (const kind of [
    'Lucky roll',
    'Closest number',
    'Quick tap',
    'Perfect circle',
    'Trivia rush',
    'Stop the clock',
    'Know your crew',
  ]) {
    await btn(page, 'Try screen demo').click()
    if (await btn(page, 'Let’s play').isVisible()) await btn(page, 'Let’s play').click()
    if (kind === 'Know your crew') {
      await page.locator('.parcels button').first().click()
      await expect(btn(page, 'Skip (3 left)')).toBeEnabled({ timeout: 9000 })
      await btn(page, 'Skip (3 left)').click()
      await btn(page, 'Next turn').click()
    }
    await btn(page, 'Play a minigame').click()
    await expect(btn(page, kind)).toBeEnabled()
    await fits(page)
    if (kind === 'Lucky roll') await page.screenshot({ path: info.outputPath('choices.png') })
    await btn(page, kind).click()
    await expect(page.locator('.contest h1')).toHaveText(kind)
    await fits(page)
    if (kind === 'Lucky roll') await btn(page, 'Roll dice').click()
    else if (kind === 'Closest number') {
      await page.getByLabel('Your guess').fill('42')
      await btn(page, 'Lock in guess').click()
    } else if (kind === 'Quick tap') await btn(page, 'GO!').click({ timeout: 9000 })
    else if (kind === 'Stop the clock') {
      await expect(btn(page, 'Stop')).toBeEnabled({ timeout: 6000 })
      await btn(page, 'Stop').click()
    } else if (kind === 'Perfect circle') {
      const pad = page.getByRole('img', { name: 'Draw a circle in one stroke' })
      await pad.scrollIntoViewIfNeeded()
      const box = (await pad.boundingBox())!
      for (let i = 0; i <= 40; i++) {
        const t = (i * Math.PI) / 20
        await page.mouse.move(
          box.x + box.width * (0.5 + 0.38 * Math.cos(t)),
          box.y + box.height * (0.5 + 0.38 * Math.sin(t)),
        )
        if (i === 0) await page.mouse.down()
      }
      await page.mouse.up()
      await page.screenshot({ path: info.outputPath('circle.png') })
      await btn(page, 'Submit circle').click()
    } else await page.locator('.answers button').first().click()
    await expect(page.locator('.mark')).toHaveCount(3, { timeout: 14500 })
    if (kind === 'Perfect circle') await expect(page.locator('.mark.win')).toHaveCount(1)
    await fits(page)
    await btn(page, 'Back to boxes').click()
    await expect(btn(page, 'Play a minigame')).toHaveCount(0)
    await btn(page, 'Leave demo').click()
    await btn(page, 'Back home').click()
  }
  expect(errors).toEqual([])
})
