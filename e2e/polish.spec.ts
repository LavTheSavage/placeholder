import { test, expect, type Page } from '@playwright/test'
import type { Room, Player } from '../src/core/types'
import { btn, file, fits } from './helpers'

// Isolated saved rooms cover rare situations without a test mode inside the game.
// Other specs exercise the same controls with native WebRTC peers and real deals.
async function restore(p: Page, scenario: 'offers' | 'ties' | 'private') {
  await p.setViewportSize({ width: 320, height: 710 })
  await p.routeWebSocket(/^wss:/, (ws) => ws.onMessage(() => {}))
  await p.goto(file)
  await p.getByPlaceholder('Your name').fill('Mina')
  await btn(p, 'Create room').click()
  await btn(p, 'Let’s play').click()
  await expect(btn(p, 'Rules')).toBeVisible()
  await p.evaluate((which) => {
    const key = 'dp:online:5.1'
    const saved = JSON.parse(sessionStorage.getItem(key)!)
    const s: Room = saved.room
    const host = s.players[0]
    const guest: Player = {
      ...host,
      name: 'LongPlayerNameInTheRoom',
      id: 'other',
      avatar: 'frog',
      online: false,
    }
    s.players.push(guest)
    s.order = [host.id, guest.id]
    s.turn.performer = s.turn.scheduled = host.id
    s.settings.rounds = 7
    s.deck = Array.from({ length: 16 }, (_, i) => ({
      text: 'Do a small dance ' + (i + 1),
      gold: false,
      wrap: i % 12,
      id: i + 1,
      author: guest.id,
    }))
    if (which === 'offers') {
      host.hand = ['double', 'double', 'double']
      host.offers = ['reroll', 'reflect']
      guest.hand = []
      guest.attacks = 1
      s.turn.box = s.deck.shift()!
      s.turn.attack = { actor: guest.id, card: 'steal' }
      s.phase = 'reaction'
      // A reload after the deadline must resolve the pending Steal exactly once.
      s.deadline = Date.now() - 10
    } else if (which === 'private') {
      s.phase = 'pick'
      s.turn.peekUsed = true
      s.turn.peek = 1
    } else {
      s.phase = 'awards'
      s.index = 13
      s.awardIndex = 0
      s.history = s.deck.splice(0, 14).map((box, i) => ({
        turn: i + 1,
        box: box.id,
        text: box.text,
        author: guest.id,
        performer: s.order[i % 2],
        points: 2,
        bonus: 1,
        outcome: 'done',
        twist: null,
        multiplier: 1,
        gold: false,
        completion: { yes: 1, no: 0 },
        rating: { yes: 1, no: 0 },
      }))
      host.points = guest.points = 14
      host.completed = guest.completed = 7
      guest.likes = guest.bonus = 14
    }
    sessionStorage.setItem(key, JSON.stringify(saved))
  }, scenario)
  await p.reload()
}

test('a recovered Steal frees one slot, preserves two offers and ignores a rapid second tap', async ({
  page,
}, info) => {
  await restore(page, 'offers')
  await expect(btn(page, 'About Double Dare')).toHaveCount(2)
  await expect(page.locator('.offer')).toContainText('2 cards waiting')
  await expect(page.locator('.offer')).not.toContainText('Your hand is full')
  await expect(btn(page, 'Keep Reroll')).toBeEnabled()
  await fits(page)
  await page.screenshot({ path: info.outputPath('free-slot.png'), fullPage: true })
  await btn(page, 'Keep Reroll').evaluate((el) => (el as HTMLButtonElement).click())
  await page
    .locator('.offer')
    .evaluate((el) => (el.querySelector('button') as HTMLButtonElement)?.click())
  await expect(btn(page, 'About Reroll')).toHaveCount(1)
  await expect(page.locator('.offer')).toContainText('New card · Reflect')
  await expect(page.locator('.offer')).toContainText('Your hand is full')
  await btn(page, 'Replace Double Dare in slot 1').click()
  await expect(btn(page, 'About Double Dare')).toHaveCount(1)
  await expect(btn(page, 'About Reflect')).toHaveCount(1)
  await expect(btn(page, 'About Reroll')).toHaveCount(1)
  await expect(page.locator('.offer')).toHaveCount(0)
  await page.reload()
  await expect(btn(page, 'About Reflect')).toHaveCount(1)
  await expect(btn(page, 'About Reroll')).toHaveCount(1)
  await expect(btn(page, 'About Double Dare')).toHaveCount(1)
})

test('returning to a hidden tab conceals the preview until the owner asks to see it again', async ({
  page,
}) => {
  await restore(page, 'private')
  await expect(page.locator('.secret h2')).toHaveText('Do a small dance 1')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('.secret h2')).toHaveCount(0)
  await btn(page, 'View peek again').click()
  await expect(page.locator('.secret h2')).toHaveText('Do a small dance 1')
  await btn(page, 'Choose another').click()
  await expect(page.locator('.sealed').first()).toBeEnabled()
  await expect(btn(page, 'Peek')).toHaveCount(0)
})

test('fourteen tied prompts stay navigable, a reload resumes awards, and credits appear only at reveal', async ({
  page,
}, info) => {
  await restore(page, 'ties')
  await expect(page.locator('.stage .cup')).toBeVisible()
  const list = page.locator('.winners blockquote')
  await expect(list).toHaveCount(6)
  await expect(page.getByText(/Written by/)).toHaveCount(0)
  await btn(page, 'More tied dares').click()
  await expect(list.first()).toContainText('Box 7')
  await btn(page, 'More tied dares').click()
  await expect(list).toHaveCount(2)
  await expect(list.last()).toContainText('Box 14')
  await expect(btn(page, 'More tied dares')).toBeDisabled()
  await fits(page)
  await page.screenshot({ path: info.outputPath('tie.png'), fullPage: true })
  await btn(page, 'Previous tied dares').click()
  await expect(list.first()).toContainText('Box 7')
  await btn(page, 'Next award').click()
  await expect(page.getByRole('heading', { name: 'Chaos Writer' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Chaos Writer' })).toBeVisible()
  for (let i = 0; i < 4; i++) await btn(page, 'Next award').click()
  await btn(page, 'Reveal writers').click()
  await expect(page.getByText('Written by LongPlayerNameInTheRoom')).toHaveCount(8)
  await fits(page)
  await btn(page, 'Final scores').click()
  await btn(page, 'Show point breakdown').click()
  await expect(page.locator('.leaders li').first()).toContainText('14 from turns · +14 from writing')
  await fits(page)
  await btn(page, 'Awards').click()
  await expect(
    page.locator('.recap').first().getByText('Written by LongPlayerNameInTheRoom'),
  ).toHaveCount(6)
  await btn(page, 'Replay').click()
  await btn(page, 'More entries').click()
  await expect(page.locator('.filter b')).toHaveCSS('white-space', 'nowrap')
  await page.getByLabel('Filter replay').selectOption('mine')
  await page.screenshot({ path: info.outputPath('filtered.png'), fullPage: true })
  await expect(page.locator('.replay li')).toHaveCount(7)
  await expect(page.locator('.replay li').first()).toContainText('Box 1')
  await fits(page)
})
