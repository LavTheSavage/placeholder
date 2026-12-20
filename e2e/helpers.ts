import { expect, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
export const file = pathToFileURL(resolve('dist/DarePop.html')).href
export const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
export async function selectPhoto(p: Page) {
  const data = await p.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 200
    const brush = c.getContext('2d')!
    brush.fillStyle = '#f43'
    brush.fillRect(0, 0, 160, 200)
    brush.fillStyle = '#28c'
    brush.fillRect(160, 0, 160, 200)
    return c.toDataURL().split(',')[1]
  })
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
  await expect(p.getByLabel('Zoom', { exact: true })).toBeVisible()
}
export async function photo(p: Page) {
  await selectPhoto(p)
  await p.getByLabel('Zoom', { exact: true }).press('ArrowRight')
  await p.getByLabel('Left to right', { exact: true }).press('End')
  await btn(p, 'Use photo').click()
}
export async function fits(p: Page) {
  const size = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(size).toBeLessThanOrEqual(1)
}
