import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('slow connections show rotating tips and skeletons until content is ready', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 })
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/public/restaurants', async (route) => {
    await ready
    await route.fulfill({ json: [] })
  })
  await page.goto('/restaurants', { waitUntil: 'domcontentloaded' })
  const screen = page.locator('.wait-scene[data-view=directory]')
  try {
    await expect(screen.locator('.skeleton-rows')).toBeVisible()
    await expect(screen.locator('.wait-message')).toHaveText('Finding restaurants')
    await expect(screen.locator('.wait-tip')).toContainText('Search by restaurant name', { timeout: 7000 })
    await expect(screen.locator('.wait-message')).toHaveText('Setting the tables')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  } finally {
    release()
  }
  await expect(page.getByText('No restaurants have joined yet.', { exact: false })).toBeVisible()
  await expect(screen).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/public/restaurants/*', () => {})
  await page.goto('/dine/' + randomUUID(), { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.wait-dishes')).toBeVisible()
  await expect(page.locator('.wait-message i').first()).toHaveCSS('animation-name', 'none')
})

test('animated landing supports pause and reduced motion on a phone', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const particles = page.locator('canvas.flavour')
  const snapshot = () => particles.evaluate((el: HTMLCanvasElement) => el.toDataURL())
  const animated = await snapshot()
  await page.mouse.move(120, 240)
  await expect.poll(async () => (await snapshot()) !== animated).toBe(true)
  await page.getByRole('button', { name: 'Pause animation' }).click()
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible()
  await page.waitForTimeout(200)
  await expect(page.locator('.pulse-vinyl')).toHaveCSS('animation-play-state', 'paused')
  const paused = await snapshot()
  await page.waitForTimeout(180)
  expect((await snapshot()) === paused).toBe(true)
  await page.getByRole('button', { name: 'Play animation' }).click()
  await expect.poll(async () => (await snapshot()) !== paused).toBe(true)
  await page.setViewportSize({ width: 360, height: 780 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  for (const target of ['.pulse-vinyl', '.pulse-orbit', '.pulse-sleeve', '.sync-mark svg']) {
    await expect(page.locator(target)).toHaveCSS('animation-name', 'none')
  }
  await expect(page.locator('.pause-v')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.getByRole('link', { name: 'Find a restaurant' }).click()
  await expect(page).toHaveURL(/restaurants$/)
})

test('Tavlo branding and theme follow a guest from the homepage to sign-in and training', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  const logo = page.locator('.tavlo-symbol:visible').first()
  const checkLogo = async () => {
    await expect(logo).toBeVisible()
    await expect(logo).toHaveAttribute('src', '/icon.svg')
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  }
  await checkLogo()
  const titleStyle = () =>
    page
      .locator('h1')
      .first()
      .evaluate((el) => {
        const { color, fontFamily } = getComputedStyle(el)
        return { color, fontFamily }
      })
  const dark = await titleStyle()
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await expect.poll(titleStyle).toEqual({ ...dark, color: 'rgb(0, 0, 0)' })
  const light = await titleStyle()
  expect(dark.color).toBe('rgb(255, 255, 255)')
  for (const path of ['/login', '/signup', '/training']) {
    await page.goto(path)
    await checkLogo()
    await expect.poll(titleStyle).toEqual(light)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  }
  await expect(page.locator('.mobile-brand .tavlo-symbol')).toBeInViewport()
})

test('owner creates combo, phone guest orders, kitchen prepares and owner settles', async ({
  page,
  browser,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires a dedicated migrated test database with products')
  const name = 'Garden ' + randomUUID().slice(0, 8),
    password = randomUUID()
  await page.goto('/signup')
  await page.getByLabel('Owner name').fill('Owner')
  await page.getByLabel('Restaurant name').fill(name)
  await page.getByLabel('City').fill('Mumbai')
  await page.getByLabel('Email').fill(randomUUID() + '@example.test')
  await page.getByLabel(/Password/).fill(password)
  await page.getByRole('button', { name: 'Create restaurant' }).click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  const {
    restaurants: [{ id }],
  } = await (await page.request.get('/api/me')).json()
  const email = randomUUID() + '@tavlo.test'
  const staff = await page.request.post('/api/restaurants/' + id + '/staff', {
    data: { name: 'Chef', email, password, role: 'kitchen' },
  })
  expect(staff.ok()).toBeTruthy()
  await page.getByRole('button', { name: 'Combos', exact: true }).click()
  await page.getByRole('button', { name: 'Build a combo' }).click()
  await page.getByLabel('Combo name').fill('The special')
  await page.getByLabel(/Base price/).fill('199')
  await page.getByLabel('Group name').fill('Main')
  await page.locator('.pick-list input[type=checkbox]').first().check()
  await page.getByRole('button', { name: 'Save combo' }).click()
  await expect(page.getByText('The special')).toBeVisible()
  const guest = await browser.newPage({ viewport: { width: 375, height: 762 }, hasTouch: true })
  await guest.goto('/dine/' + id + '?table=3')
  await guest.getByText('The special').click()
  await guest.getByRole('button', { name: /Add combo/ }).click()
  await guest.getByRole('button', { name: /View cart/ }).click()
  const dialog = guest.getByRole('dialog')
  await expect(dialog).toBeInViewport({ ratio: 0.98 })
  await expect(dialog.getByRole('combobox', { name: 'Table' })).toHaveText('Table 3')
  await guest.getByLabel('Mobile number').fill('9000011111')
  await guest.getByLabel(/Kitchen note/).fill('No chilli')
  await guest.getByRole('button', { name: /Place order/ }).click()
  await expect(guest.getByText('#1001 · Table 3')).toBeVisible()
  const chef = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await chef.goto('/login')
  await chef.getByLabel('Email').fill(email)
  await chef.getByLabel('Password').fill(password)
  await chef.getByRole('button', { name: 'Sign in' }).click()
  await expect(chef.getByText('No chilli')).toBeVisible()
  await expect(chef).toHaveURL(/kitchen$/)
  await expect(chef.locator('body')).not.toContainText('₹')
  for (const name of ['Start preparing', 'Mark ready']) await chef.getByRole('button', { name }).click()
  await expect(chef.getByRole('button', { name: 'Mark served' })).toHaveCount(0)
  await expect(chef.getByText(/Cashier marks served/)).toBeVisible()
  await chef.goto('/roles')
  await expect(chef).toHaveURL(/kitchen$/)
  await expect(chef.getByRole('heading', { name: 'Roles & privileges' })).toHaveCount(0)
  await page
    .getByRole('button', { name: /^Orders/ })
    .first()
    .click()
  await page.getByRole('button', { name: 'Mark served' }).click()
  await page.getByRole('button', { name: 'Settle bill' }).click()
  await page.getByRole('button', { name: /Confirm payment/ }).click()
  await expect(page.getByText('No orders in this queue.')).toBeVisible()
  await guest.reload()
  await guest.getByRole('tab', { name: 'My visits' }).click()
  await expect(guest.getByText(/1 completed visit/)).toBeVisible()
  await expect(guest.getByText('Paid · Cash')).toBeVisible()
  await guest.getByRole('button', { name: 'View receipt' }).click()
  await guest.emulateMedia({ media: 'print' })
  await expect(guest.getByText('Receipt #1001', { exact: false })).toBeVisible()
  await expect(guest.getByRole('button', { name: 'Print or save' })).toBeHidden()
  await chef.close()
  await guest.close()
})

test('purchasing and stock receipt work from the mobile workspace', async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires a dedicated migrated test database')
  const response = await page.request.post('/api/signup', {
    data: {
      name: 'Owner',
      email: randomUUID() + '@example.test',
      password: randomUUID(),
      restaurant: 'Pantry',
      city: 'Mumbai',
    },
  })
  expect(response.ok()).toBeTruthy()
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/purchases')
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  const save = (name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
  await button('Add supplier').click()
  await page.getByLabel('Supplier name').fill('Market')
  await save('Add supplier')
  await expect(page.getByText('Market')).toBeVisible()
  await button('Inventory').click()
  await button('Add ingredient').click()
  await page.getByLabel('Ingredient', { exact: true }).fill('Flour')
  await page.getByLabel('Unit').fill('kg')
  await page.getByLabel('Low stock threshold').fill('2')
  await save('Add ingredient')
  await expect(page.getByText('Flour')).toBeVisible()
  await button('Purchases').click()
  await button('New purchase').click()
  await page.getByLabel('Quantity').fill('6')
  await page.getByLabel(/Unit cost/).fill('70')
  await save('Create purchase order')
  await button('Receive').click()
  await page.getByLabel('Invoice reference').fill('Invoice 1')
  await save('Receive goods')
  await expect(page.getByText('Received', { exact: true })).toBeVisible()
  await button('Inventory').click()
  await expect(page.getByText('6 kg · Min 2')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('homepage stays usable without canvas, including after visiting offline training', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && /hydration|server rendered/i.test(m.text())) errors.push(m.text())
  })
  await page.goto('/training')
  const trainingScope = await page.evaluate(() =>
    navigator.serviceWorker.ready.then((worker) => new URL(worker.scope).pathname),
  )
  expect(trainingScope).toBe('/training')
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type === '2d' ? null : Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  await page.setViewportSize({ width: 375, height: 812 })
  for (let i = 0; i < 2; i++) {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('perfect sync.')
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('link', { name: 'FAQs' }).click()
    await expect(page.getByText('Can diners order without an account?')).toBeInViewport()
    await expect(page.locator('.faq-v details').first()).toHaveCSS('opacity', '1')
  }
  await page.getByRole('link', { name: 'Get started free' }).click()
  await expect(page.getByLabel('Owner name')).toBeVisible()
  expect(errors).toEqual([])
})
test('mobile navigation, quick search, theme and desktop resize', async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires the test database')
  const signup = await page.request.post('/api/signup', {
    data: {
      name: 'Cafe owner',
      email: randomUUID() + '@example.test',
      password: randomUUID(),
      restaurant: 'Areca',
      city: 'Delhi',
    },
  })
  expect(signup.ok()).toBe(true)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/dashboard')
  await expect(page.getByText('Net sales')).toBeVisible()
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await page.getByRole('button', { name: 'More' }).click()
  const drawer = page.getByRole('dialog', { name: 'Workspace navigation' })
  await drawer.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Restaurant menu' })).toBeVisible()
  await page.getByRole('button', { name: 'Open menu', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await page.getByRole('button', { name: 'Search pages' }).click()
  await page.getByLabel('Search pages or tasks').fill('loyalty')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Surprise box', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Restaurant menu' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible()
  await page.getByRole('button', { name: 'More' }).click()
  await page.setViewportSize({ width: 1260, height: 850 })
  await expect(drawer).toBeHidden()
  await page.getByRole('button', { name: 'Reports' }).click()
  await expect(page.getByRole('heading', { name: 'Reports', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('table navigation, QR photo, guest draft, live tracking and the eighth visit', async ({
  page,
  browser,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires a dedicated migrated test database')
  const created = await page.request.post('/api/signup', {
    data: {
      name: 'Owner',
      email: randomUUID() + '@example.test',
      password: randomUUID(),
      restaurant: 'Cinnamon',
      city: 'Delhi',
    },
  })
  expect(created.ok()).toBeTruthy()
  const {
    restaurants: [{ id }],
  } = await (await page.request.get('/api/me')).json()
  const path = '/api/restaurants/' + id
  const pub = '/api/public/restaurants/' + id
  const guest = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true })
  const {
    menu: [dish],
  } = await (await guest.request.get(pub)).json()
  expect(
    (
      await page.request.patch(path, { data: { rewardOn: true, rewardEvery: 8, rewardItems: [dish.id] } })
    ).ok(),
  ).toBeTruthy()
  const phone = '9123456789'
  expect(
    (
      await page.request.put(path + '/combos', {
        data: {
          name: 'Lunch tray',
          description: 'Lunch with an optional extra',
          price: 24900,
          available: true,
          groups: [
            { name: 'Main', min: 1, max: 2, options: [{ id: dish.id, extra: 0 }] },
            { name: 'Extra', min: 0, max: 1, options: [{ id: dish.id, extra: 3000 }] },
          ],
        },
      })
    ).ok(),
  ).toBe(true)
  for (let i = 0; i < 7; i++) {
    const ticket = await guest.request.post(pub + '/orders', {
      data: { requestId: randomUUID(), phone, table: 4, items: [{ id: dish.id, qty: 1, picks: [] }] },
    })
    expect(ticket.ok()).toBeTruthy()
    const { id: order } = await ticket.json()
    for (const stage of ['Preparing', 'Ready', 'Served', 'Completed']) {
      expect(
        (
          await page.request.patch(path + '/orders/' + order, {
            data: { stage, payment: stage === 'Completed' ? 'Cash' : undefined },
          })
        ).ok(),
      ).toBe(true)
    }
  }
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/tables')
  await page.getByRole('button', { name: 'List view' }).click()
  await page.getByRole('button', { name: 'QR for table 3', exact: true }).click()
  await page.getByLabel('Next table').click()
  await expect(page).toHaveURL(/tables\?table=4/)
  const panel = page.getByRole('dialog')
  await expect(panel.getByRole('link', { name: 'Open menu' })).toHaveAttribute(
    'href',
    new RegExp('/dine/' + id + '[?]table=4$'),
  )
  const src = await panel.getByAltText('Table 4 QR code').getAttribute('src')
  await panel.getByRole('button', { name: 'New order' }).click()
  await expect(page.getByRole('heading', { name: 'New order · Table 4' })).toBeVisible()
  await page.locator('.add-circle').first().click()
  await page.getByRole('button', { name: /View cart/ }).click()
  await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Table' })).toHaveText('Table 4')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Back to table 4' }).click()
  await expect(panel.getByLabel('Jump to table')).toContainText('Table 4')
  await panel.getByLabel('Jump to table').click()
  await page.getByRole('option', { name: 'Table 3 · Available' }).click()
  await expect(panel.getByLabel('Jump to table')).toContainText('Table 3')
  await page.keyboard.press('Escape')
  await expect(page.locator('.floor-grid')).toHaveClass(/as-list/)
  await guest.goto('/restaurants')
  await guest.getByRole('button', { name: 'Scan table QR' }).click()
  await guest.locator('input[type=file]').setInputFiles({
    name: 'table.png',
    mimeType: 'image/png',
    buffer: Buffer.from(src!.split(',')[1], 'base64'),
  })
  await expect(guest).toHaveURL('/dine/' + id + '?table=4')
  await guest.locator('.favorite-dish').first().click()
  await guest.getByRole('tab', { name: 'Saved' }).click()
  await expect(guest.locator('.menu-dish')).toHaveCount(1)
  await guest.getByRole('tab', { name: 'My visits' }).click()
  await expect(guest.getByText('7 completed visits')).toBeVisible()
  await guest.getByRole('tab', { name: 'Menu' }).click()
  await guest.getByText('Lunch tray').click()
  await guest.getByLabel('Increase').click()
  await guest.getByRole('button', { name: /Next/ }).click()
  await guest.locator('.pick-option').click()
  await guest.getByRole('button', { name: /Add combo · ₹279/ }).click()
  await guest.reload()
  await guest.getByRole('button', { name: /View cart/ }).click()
  await guest.getByRole('button', { name: 'Edit combo' }).click()
  await guest.getByRole('button', { name: /Next/ }).click()
  await guest.locator('.pick-option').click()
  await guest.getByRole('button', { name: /Update combo · ₹249/ }).click()
  await guest.getByLabel('Mobile number').fill(phone)
  await guest.getByLabel('Redeem surprise gift').check()
  await guest.getByRole('button', { name: /Place order · ₹249/ }).click()
  await expect(guest.getByText('#1008 · Table 4')).toBeVisible()
  await guest.getByRole('button', { name: 'Open your surprise box' }).click()
  await expect(guest.getByText('Your free ' + dish.name)).toBeVisible()
  await expect(guest.locator('.tracker [aria-current=step]')).toHaveText('Ordered')
  await expect(page.getByRole('button', { name: 'View orders for table 4' })).toBeVisible({ timeout: 9000 })
  await page.getByRole('button', { name: 'View orders for table 4' }).click()
  await panel.getByRole('button', { name: 'Start preparing' }).click()
  await expect(guest.locator('.tracker [aria-current=step]')).toHaveText('Cooking', { timeout: 9000 })
  await guest.reload()
  await expect(guest.getByText('Your free ' + dish.name)).toBeVisible()
  await expect(guest.locator('.guest-ticket').first()).toContainText('₹249')
  expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.goto('/combos')
  await page.getByText('How to build a combo').click()
  await expect(page.getByText('Offer an upgrade.')).toBeVisible()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('button', { name: 'Delete combo' }).click()
  await expect(page.getByText('Lunch tray')).toHaveCount(0)
  await guest.reload()
  await expect(guest.locator('.guest-ticket').first()).toContainText('Lunch tray')
  await guest.close()
})

test('shared theme, paginated catalogue, bulk selection and owner privileges on mobile', async ({
  page,
}) => {
  test.skip(!process.env.TEST_DATABASE_URL, 'Requires the migrated test database and API fixtures')
  const owner = await page.request.post('/api/signup', {
    data: {
      name: 'Owner',
      email: randomUUID() + '@example.test',
      password: randomUUID(),
      restaurant: 'Sunrise',
      city: 'Chennai',
    },
  })
  expect(owner.ok()).toBeTruthy()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 375, height: 810 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  await page.goto('/dashboard')
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Period' }).click()
  await page.getByRole('option', { name: 'Last 7 days' }).click()
  await expect(page.getByRole('combobox', { name: 'Period' })).toHaveText('Last 7 days')
  await page.goto('/catalog')
  await expect(page.locator('.menu-row')).toHaveCount(20)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText(/21–40 of/)).toBeVisible()
  await page.getByRole('button', { name: 'Coke', exact: true }).click()
  await page
    .getByRole('checkbox', { name: /Select Coca-Cola/ })
    .first()
    .check()
  await page.getByRole('button', { name: 'Campa', exact: true }).click()
  await page
    .getByRole('checkbox', { name: /Select Campa/ })
    .first()
    .check()
  await page.getByRole('button', { name: 'Review 2 selected' }).click()
  await page.getByRole('button', { name: 'Add 2 to menu' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByText('On menu').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.goto('/roles')
  await page.getByRole('combobox', { name: 'First role' }).click()
  await page.getByRole('option', { name: 'Kitchen' }).click()
  await page.getByRole('button', { name: 'Differences only' }).click()
  await expect(page.getByText(/record payments/)).toBeVisible()
  await expect(page.getByText('Add or disable staff accounts')).toBeHidden()
  await page.getByRole('button', { name: 'Manage team' }).click()
  await expect(page.getByRole('heading', { name: 'Team', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add staff', exact: true }).click()
  await page.getByRole('combobox', { name: 'Role', exact: true }).click()
  await page.getByRole('option', { name: 'buyer', exact: true }).click()
  await expect(page.getByRole('dialog').locator('input[name=role]')).toHaveValue('buyer')
  expect(errors).toEqual([])
})
