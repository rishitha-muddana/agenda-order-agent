import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const heading = (page: Page) => page.getByRole('region', { name: 'The agent’s decision' }).getByRole('heading')
const deposit = (page: Page) => page.getByRole('button', { name: 'Pay $105 deposit' })
const audit = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([])

test('an order goes from message to paid, with nothing to set up', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  await page.goto('/')
  await expect(heading(page)).toHaveText('Offer Sunday instead. You keep $117.28.')
  await audit(page)
  await deposit(page).click()
  for (const day of ['Friday', 'Saturday', 'Sunday']) await page.getByRole('button', { name: `Go to ${day}` }).click()
  await page.getByRole('button', { name: 'Pay the last $105' }).click()
  await expect(heading(page)).toHaveText('Done and paid. You kept $117.28.')
  expect(problems).toEqual([])
})

test('breaking the oven asks the owner, and approving saves the order', async ({ page }) => {
  await page.goto('/')
  await deposit(page).click()
  await page.getByRole('button', { name: 'Break the oven' }).click()
  await expect(page.getByText('Spend $95 to save this order?')).toBeVisible()
  await audit(page)
  await page.getByRole('button', { name: 'Approve and fix it' }).click()
  await expect(heading(page)).toHaveText('Still on for Sunday. You keep $22.28.')
  await expect(page.getByRole('log')).toContainText('already sorted')
})

test('rewinding to the decision sends a different answer', async ({ page }) => {
  await page.goto('/')
  await expect(deposit(page)).toBeVisible()
  await page.getByRole('button', { name: 'Compared 4 ways to do it' }).click()
  await page.getByRole('listitem').filter({ hasText: 'Offer 24 cupcakes' }).getByRole('button').click()
  await expect(page.getByRole('button', { name: 'Pay $42 deposit' })).toBeVisible()
})

test('the spending limit is respected', async ({ page }) => {
  await page.goto('/')
  await expect(deposit(page)).toBeVisible()
  const limit = page.getByLabel('Agenda may spend')
  await limit.focus()
  await page.keyboard.press('Home')
  await expect(limit).toHaveAttribute('aria-valuetext', '$0')
  await page.getByRole('button', { name: 'A birthday cake for Tuesday' }).click()
  await expect(page.getByText('That’s over your $0 limit')).toBeVisible()
})

test('a phone and a laptop run the same shop', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use your phone' }).click()
  const link = await page.getByRole('link', { name: 'Open the customer view' }).getAttribute('href')
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  const replies: string[] = []
  phone.on('response', async (r) => r.url().includes('/api/rooms/') && replies.push(await r.text().catch(() => '')))
  await phone.goto(new URL(link!).pathname)
  await phone.getByLabel('Your message').fill('60 cupcakes for Saturday')
  await phone.getByRole('button', { name: 'Send' }).click()
  await expect(heading(page)).toHaveText('Offer Sunday instead. You keep $117.28.')
  await expect(deposit(phone)).toBeVisible()
  await audit(phone)
  await deposit(phone).click()
  await expect(heading(page)).toHaveText('Booked for Sunday. You keep $117.28.')
  expect(replies.join()).not.toContain('117.28')
  const id = new URL(link!).pathname.split('/').pop()
  expect((await phone.request.get(`/api/rooms/${id}`)).status()).toBe(403)
  expect((await phone.request.post(`/api/rooms/${id}?customer=stranger1`, { data: { type: 'tomorrow' } })).status()).toBe(400)
})

for (const width of [320, 390, 768, 1024, 1440])
  test(`nothing spills sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/method']) {
      await page.goto(path)
      if (path === '/') await expect(deposit(page)).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    await audit(page)
  })

test('two open offers each show what they are for', async ({ page }) => {
  await page.goto('/')
  await expect(deposit(page)).toBeVisible()
  await page.getByLabel('Your message').fill('a birthday cake for my 7 year old on Tuesday')
  await page.getByRole('button', { name: 'Send' }).click()
  const cake = page.getByRole('group', { name: '1 cake for Tuesday' })
  await expect(cake).toBeVisible()
  await audit(page)
  await cake.getByRole('button', { name: 'Pay $36 deposit' }).click()
  await expect(page.getByText('Deposit of $36 received')).toBeVisible()
  await expect(deposit(page)).toBeVisible()
})
