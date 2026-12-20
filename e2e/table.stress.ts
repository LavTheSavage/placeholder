import { test, expect } from '@playwright/test'
import { createRelay } from './relay'
import { localIce } from './stun'
import { file, btn, photo, fits } from './helpers'

// Ten independent identities and storage partitions. Use a separate process for this heavier check.
for (const screen of [false, true])
  test(
    (screen ? 'Laptop and ten phones' : 'Ten players') +
      ' receive simultaneous votes and advance on every tab',
    async ({ browser }, info) => {
      const relay = createRelay(),
        ice = await localIce()
      const errors: string[] = []
      const contexts = await Promise.all(
        Array.from({ length: screen ? 11 : 10 }, (_, i) =>
          browser.newContext({
            viewport: { width: [390, 320, 375, 410, 820][i % 5], height: 782 },
            reducedMotion: 'reduce',
          }),
        ),
      )
      try {
        const devices = await Promise.all(
          contexts.map(async (ctx) => {
            await relay.attach(ctx)
            await ice.attach(ctx)
            const p = await ctx.newPage()
            p.on('pageerror', (e) => errors.push(e.message))
            return p
          }),
        )
        const host = devices[0]
        const pages = screen ? devices.slice(1) : devices
        if (screen) await host.setViewportSize({ width: 1366, height: 768 })
        await host.goto(file)
        if (screen) await btn(host, 'Host on laptop').click()
        else {
          await host.getByPlaceholder('Your name').fill('Asha')
          await btn(host, 'Create room').click()
        }
        await btn(host, 'Let’s play').click()
        await btn(host, 'Rules').click()
        await host.getByLabel('Rounds', { exact: true }).fill('1')
        await host.getByLabel('Dares per player').fill('0')
        await host.getByLabel('Vote (sec)', { exact: true }).fill('60')
        await host.getByLabel('Rating (sec)', { exact: true }).fill('60')
        await btn(host, 'Save rules').click()
        const link = host.url()
        const peers = devices.slice(1)
        for (let start = 0; start < peers.length; start += 3) {
          await Promise.all(
            peers.slice(start, start + 3).map(async (p, j) => {
              await p.goto(link)
              if (j === 0 && start < 9) await photo(p)
              await p.getByPlaceholder('Your name').fill('Player ' + (start + j + 2))
              await btn(p, 'Join room').click()
              await btn(p, 'Let’s play').click()
              await expect(p.getByRole('heading', { name: 'Lobby' })).toBeVisible({ timeout: 45000 })
            }),
          )
        }
        await Promise.all(
          pages.map(async (p) => {
            await expect(p.locator('.roster-item')).toHaveCount(10, { timeout: 15000 })
            await expect(p.locator('.roster-item img')).toHaveCount(3, { timeout: 12000 })
          }),
        )
        if (screen) {
          await expect(host.locator('.person')).toHaveCount(10)
          await expect(host.locator('.person img')).toHaveCount(3)
          await host.screenshot({ path: info.outputPath('ten-lobby.png'), fullPage: true })
        }
        await host.getByRole('button', { name: /^Start game/ }).click()
        if (screen) {
          await expect(host.locator('.board-scores .player')).toHaveCount(10)
          await fits(host)
          await host.screenshot({ path: info.outputPath('ten-screen.png'), fullPage: true })
        }
        await Promise.all(
          pages.map((p) => expect(p.locator('.sealed')).toHaveCount(9, { timeout: 12000 })),
        )
        const active = async () =>
          (
            await Promise.all(
              pages.map(async (p) => ((await p.locator('.sealed').first().isEnabled()) ? p : null)),
            )
          ).filter(Boolean)
        const picking = await active()
        expect(picking).toHaveLength(1)
        const performer = picking[0]!
        await performer.locator('.sealed').first().click()
        await expect(btn(performer, 'Vote now')).toBeEnabled({ timeout: 16000 })
        await btn(performer, 'Vote now').click()
        const voters = pages.filter((p) => p !== performer)
        await Promise.all(
          voters.map((p, i) => btn(p, i < 5 ? 'Done!' : 'Nope').click({ timeout: 14000 })),
        )
        await Promise.all(pages.map((p) => btn(p, 'Like').click({ timeout: 14000 })))
        await Promise.all(
          devices.map(async (p) => {
            await expect(p.getByText('5 Done · 4 Nope')).toBeVisible({ timeout: 15000 })
            await expect(p.locator('.current .score')).toHaveAttribute('aria-label', '2 points')
            await fits(p)
          }),
        )
        await btn(host, 'Next turn').click()
        await Promise.all(
          pages.map((p) => expect(p.locator('.sealed')).toHaveCount(9, { timeout: 15000 })),
        )
        const next = await active()
        expect(next).toHaveLength(1)
        expect(next[0] === performer).toBe(false)
        expect(errors).toEqual([])
      } finally {
        ice.close()
        await Promise.all(contexts.map((ctx) => ctx.close()))
      }
    },
  )
