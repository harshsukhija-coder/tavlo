import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { istDate } from '../src/live/pricing'

test('Pulse order preview can move forward and back', async ({ page }) => {
  await page.goto('/')
  if (process.env.PULSE_PREVIEWS) {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 880 })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1050)
      await page.screenshot({ path: '/tmp/pulse-' + width + '.png' })
      await page.getByRole('button', { name: 'Use light theme' }).click()
      await page.waitForTimeout(800)
      await page.screenshot({ path: '/tmp/pulse-light-' + width + '.png' })
      await page.getByRole('button', { name: 'Use dark theme' }).click()
      await page.waitForTimeout(600)
    }
  }
  await page.getByLabel('Next order stage').click()
  await expect(page.locator('.pulse-deck')).toContainText('Ready to serve')
  await expect(page.locator('.pulse-seek [data-played=true]')).toHaveCount(3)
  await page.getByLabel('Previous order stage').click()
  await expect(page.locator('.pulse-deck')).toContainText('In the kitchen')
})
test('mobile restaurant menu, discounts, profile, additions and archive', async ({ page, browser }) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Needs the test catalogue')
  test.setTimeout(65000)
  await page.setViewportSize({ width: 390, height: 844 })
  const created = await page.request.post('/api/signup', {
    data: {
      name: 'Owner',
      email: randomUUID() + '@pulse.test',
      password: randomUUID(),
      restaurant: 'Green Room',
      city: 'Mumbai',
    },
  })
  expect(created.ok()).toBeTruthy()
  const {
    restaurants: [{ id }],
  } = await (await page.request.get('/api/me')).json()
  const path = '/api/restaurants/' + id
  await page.request.post(path + '/supplies', { data: { name: 'Pizza base', unit: 'pcs', minimum: 2 } })
  const data = await (await page.request.get(path + '/workspace')).json()
  await page.request.post(path + '/stock', {
    data: { id: data.supplies[0].id, change: 12, reason: 'Prepared' },
  })
  if (process.env.PULSE_PREVIEWS) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dashboard')
    await page.locator('.net-card').waitFor()
    await page.waitForTimeout(600)
    await page.screenshot({ path: '/tmp/pulse-dashboard.png' })
    await page.getByRole('button', { name: 'Use light theme' }).click()
    await page.waitForTimeout(800)
    await page.screenshot({ path: '/tmp/pulse-dashboard-light.png' })
    await page.setViewportSize({ width: 390, height: 844 })
  }
  await page.goto('/menu')
  await page
    .getByRole('button', { name: 'Edit ' + data.menu[0].name, exact: true })
    .first()
    .click()
  await page.getByLabel('Menu name').fill('Pulse pizza')
  await page.getByLabel('Restaurant price').fill('200')
  await page.locator('input[name=image]').setInputFiles('public/tavlo-192.png')
  await page.getByText('Track inventory', { exact: true }).click()
  await page.getByRole('button', { name: 'Add ingredient to recipe' }).click()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const local = (await (await page.request.get(path + '/workspace')).json()).menu.find(
    (d: { name: string }) => d.name === 'Pulse pizza',
  )
  expect(local.photo).toBeGreaterThanOrEqual(16)
  expect(
    (await page.request.get('/media/products/' + local.photo + '.webp')).headers()['content-type'],
  ).toBe('image/webp')
  await page.goto('/offers')
  await page.getByRole('button', { name: 'New offer' }).click()
  await page.getByLabel('Offer name').fill('Pulse lunch')
  await page.getByRole('button', { name: 'Percentage off' }).click()
  await page.getByRole('button', { name: 'Save offer' }).click()
  await expect(page.getByRole('heading', { name: 'Pulse lunch' })).toBeVisible()
  const guest = await browser.newPage({ viewport: { width: 360, height: 780 } })
  try {
    await guest.goto('/dine/' + id + '?table=2')
    await expect(guest.getByText('Pulse lunch')).toBeVisible()
    if (process.env.PULSE_PREVIEWS) {
      await guest.waitForTimeout(600)
      await guest.screenshot({ path: '/tmp/pulse-guest.png' })
    }
    await guest.getByRole('button', { name: 'Add Pulse pizza' }).click()
    await guest.getByRole('button', { name: /View cart/ }).click()
    await guest.getByLabel('Mobile number').fill('9451234567')
    await guest.getByLabel('Name (optional)', { exact: true }).fill('Neel')
    await guest.getByLabel('Date of birth').fill('1996' + istDate().slice(4))
    await guest.getByRole('button', { name: 'Place order · ₹200' }).click()
    await guest.getByRole('button', { name: 'Add items' }).click()
    await guest.getByRole('button', { name: 'Add Pulse pizza' }).click()
    await guest.getByRole('button', { name: /View cart/ }).click()
    await guest.getByRole('button', { name: 'Add items · New total ₹360' }).click()
    await expect(guest.locator('.guest-ticket')).toContainText('₹360')
    const updated = await (await page.request.get(path + '/workspace')).json()
    expect(updated.supplies[0].stock).toBe(10)
    expect(updated.orders).toHaveLength(1)
    await page.goto('/customers')
    await page.getByRole('button', { name: /Birthdays today/ }).click()
    await expect(page.getByText('Neel', { exact: true })).toBeVisible()
    for (const stage of ['Preparing', 'Ready', 'Served', 'Completed'])
      expect(
        (
          await page.request.patch(path + '/orders/' + updated.orders[0].id, {
            data: { stage, payment: 'UPI' },
          })
        ).ok(),
      ).toBeTruthy()
    await guest.reload()
    await guest.getByRole('button', { name: /Archive/ }).click()
    await expect(guest.getByText('Paid · UPI')).toBeVisible()
    await expect(guest.getByRole('button', { name: 'Add items' })).toHaveCount(0)
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  } finally {
    await guest.close()
  }
})

test('action guide exposes the steps to search and check permissions', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/guide')
  await expect(page.getByRole('heading', { name: 'Action guide' })).toBeVisible()
  await page.getByRole('searchbox').fill('recipe tracking')
  await page.getByText('Enable recipe tracking', { exact: true }).click()
  await expect(page.getByText(/160 grams/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
