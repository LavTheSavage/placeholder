import { test, expect } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { btn, photo, fits, file, selectPhoto } from './helpers'
test('profile photo is opt-in, cropped and removable, with illustrated fallback', async ({ page }) => {
  await page.goto(file)
  await page.setViewportSize({ width: 320, height: 640 })
  await fits(page)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
  await expect(page.getByRole('alert')).toContainText('Try a JPG or PNG')
  await photo(page)
  const image = page.locator('.pic img')
  await expect(image).toBeVisible()
  expect((await image.getAttribute('src'))!.length).toBeLessThanOrEqual(24576)
  await expect
    .poll(() =>
      image.evaluate((e) => {
        const c = document.createElement('canvas')
        const b = c.getContext('2d')!
        b.drawImage(e as HTMLImageElement, 0, 0)
        const [r, , blue] = b.getImageData(80, 70, 1, 1).data
        const [red, green, cornerBlue] = b.getImageData(3, 3, 1, 1).data
        return (
          red > 230 &&
          green > 225 &&
          cornerBlue > 195 &&
          blue > r &&
          (e as HTMLImageElement).naturalHeight === 160
        )
      }),
    )
    .toBe(true)
  await page.reload()
  await expect(btn(page, 'Add photo')).toBeVisible()
  await photo(page)
  await page.getByPlaceholder('Your name').fill('Alisa')
  await page.getByLabel('Remember me on this device').check()
  await page.reload()
  await expect(image).toBeVisible()
  await expect(page.getByPlaceholder('Your name')).toHaveValue('Alisa')
  await btn(page, 'Remove').click()
  await page.reload()
  await expect(image).toHaveCount(0)
  await btn(page, 'frog').click()
  await expect(btn(page, 'frog')).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Remember me on this device').uncheck()
  await btn(page, 'Sound settings').click()
  await btn(page, 'Mute').click()
  await btn(page, 'Done').click()
  await page.reload()
  await expect(page.getByPlaceholder('Your name')).toHaveValue('')
  await btn(page, 'Sound settings').click()
  await expect(btn(page, 'Unmute')).toBeVisible()
})
test('hosted QR, room link, safe submissions and screen sizes', async ({ page, context }, info) => {
  const ice = await localIce()
  try {
    await createRelay().attach(context)
    await ice.attach(context)
    await context.route('https://darepop.test/**', (route) =>
      route.fulfill({ path: 'dist/DarePop.html', contentType: 'text/html' }),
    )
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('https://darepop.test/play/')
    await page.setViewportSize({ width: 1280, height: 810 })
    await page.screenshot({ path: info.outputPath('home.png') })
    await page.getByPlaceholder('Your name').fill('आदित्य')
    await btn(page, 'Create room').click()
    await btn(page, 'Let’s play').click()
    await btn(page, 'Enlarge QR code').click()
    await expect(page.locator('.scan svg')).toBeVisible()
    await btn(page, 'Shrink QR code').click()
    const code = await page.getByTestId('room-code').innerText()
    const friend = await context.newPage()
    await friend.goto(page.url())
    await expect(friend.getByPlaceholder('7 characters')).toHaveValue(code)
    await expect(btn(friend, 'Join room')).toBeVisible()
    await friend.close()
    for (const width of [1280, 800, 414, 360, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await fits(page)
    }
    await page.screenshot({ path: info.outputPath('qr.png'), fullPage: true })
    await page.getByLabel('Dare 1', { exact: true }).fill('Shoplift')
    await btn(page, 'Save dares').click()
    await expect(page.locator('form [role=alert]')).toBeVisible()
    await page.getByLabel('Dare 1', { exact: true }).fill('x'.repeat(141))
    await btn(page, 'Save dares').click()
    await expect(page.locator('form [role=alert]')).toContainText('140')
    await btn(page, 'Edit profile').click()
    await photo(page)
    await btn(page, 'Done').click()
    await expect(page.locator('.roster-item img')).toBeVisible()
    await btn(page, 'Rules').click()
    await page.getByLabel('Dares per player').fill('0')
    await btn(page, 'Save rules').click()
    await expect(page.getByText(/Custom dares are optional/)).toBeVisible()
    await expect(btn(page, 'Start game')).toBeDisabled()
    expect(errors).toEqual([])
  } finally {
    ice.close()
  }
})

test('drag the crop, cancel a replacement, and keep the original selection', async ({ page }) => {
  await page.goto(file)
  await page.setViewportSize({ width: 360, height: 728 })
  await selectPhoto(page)
  const b = (await page.locator('.crop canvas').boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + 2, b.y + b.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByLabel('Left to right')).toHaveValue('100')
  await btn(page, 'Use photo').click()
  const src = await page.locator('.pic img').getAttribute('src')
  await selectPhoto(page)
  await btn(page, 'Cancel').click()
  await expect(page.locator('.pic img')).toHaveAttribute('src', src!)
})
test('hosted invite only shares the game path and room details', async ({ page, context }) => {
  await createRelay().attach(context)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        document.title = data.url ?? ''
      },
    })
  })
  await page.route('https://darepop.test/**', (r) =>
    r.fulfill({ path: 'dist/DarePop.html', contentType: 'text/html' }),
  )
  await page.goto('https://darepop.test/play/?source=phone')
  await page.getByPlaceholder('Your name').fill('Kriti')
  await btn(page, 'Create room').click()
  await btn(page, 'Let’s play').click()
  await btn(page, 'Share invite').click()
  const url = new URL(await page.title())
  expect(url.pathname).toBe('/play/')
  expect(url.search).toBe('')
  expect(url.hash).toBe(new URL(page.url()).hash)
  expect(url.hash).toMatch(/^#room=[A-Z0-9]{7}&host=[a-zA-Z0-9]{22}$/)
})
