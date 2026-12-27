import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { Guest, Profile, Product, State } from '../src/live/types'

test('PostgreSQL restaurant lifecycle', async (t) => {
  const url = process.env.TEST_DATABASE_URL
  if (!url || !new URL(url).pathname.endsWith('_test'))
    throw Error('Set TEST_DATABASE_URL to a migrated database ending in _test.')
  process.env.DATABASE_URL = url
  const { db, pool } = await import('../server/db')
  t.after(() => pool.end())
  const { default: api } = await import('../server/api')
  const { orgs, users, sessions, products } = await import('../server/schema')
  const { digest, encode } = await import('../server/service')
  const sid = randomUUID()
  const password = randomUUID()
  function client(cookie = '') {
    return async function send<T = unknown>(
      path: string,
      body?: unknown,
      method = body ? 'POST' : 'GET',
      status?: number,
    ): Promise<T> {
      const response = await api.request('/api' + path, {
        method,
        headers: { cookie, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      const value = await response.json()
      if (status !== undefined ? response.status !== status : !response.ok)
        assert.fail(
          method + ' ' + path + ' returned ' + response.status + ' ' + JSON.stringify(value).slice(0, 150),
        )
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
      return value as T
    }
  }
  await db.insert(orgs).values({ name: 'Test platform', kind: 'root' }).onConflictDoNothing()
  const [rootOrg] = await db.select().from(orgs).where(eq(orgs.kind, 'root'))
  const [admin] = await db
    .insert(users)
    .values({
      name: 'Test root',
      orgId: rootOrg.id,
      email: sid + '@platform.test',
      role: 'owner',
      hash: await encode(password),
    })
    .returning()
  const token = randomUUID()
  await db
    .insert(sessions)
    .values({ userId: admin.id, key: digest(token), expires: new Date(Date.now() + 60000) })
  const root = client('tavlo=' + token),
    owner = client(),
    other = client(),
    kitchen = client(),
    buyer = client(),
    guest = client()
  const product = await root<Product>('/products', {
    name: 'Dish ' + sid,
    category: 'Mains',
    diet: 'Veg',
    price: 9900,
    photo: null,
    description: '',
    active: true,
  })
  const { productLibrary } = await import('../server/catalogue')
  await t.test('catalogue uploads validate the file and save only a resized WebP', async (t) => {
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3')
    const { default: sharp } = await import('sharp')
    const { productImageName } = await import('../server/storage')
    assert.equal(productImageName('../other.webp'), false)
    const path = '/products/' + product.id
    await root(path, { ...product, photo: 2147483647 }, 'PATCH', 400)
    const config = {
      TAVLO_S3_BUCKET: 'test',
      TAVLO_S3_ENDPOINT: 'http://127.0.0.1',
      TAVLO_S3_REGION: 'test',
      TAVLO_S3_ACCESS_KEY_ID: 'test',
      TAVLO_S3_SECRET_ACCESS_KEY: 'test',
    }
    for (const [key, value] of Object.entries(config)) {
      const original = process.env[key]
      t.after(() => {
        if (original === undefined) delete process.env[key]
        else process.env[key] = original
      })
      process.env[key] = value
    }
    let saved: InstanceType<typeof PutObjectCommand>['input'] | undefined
    t.mock.method(S3Client.prototype, 'send', async (cmd: InstanceType<typeof PutObjectCommand>) => {
      assert.equal(cmd.constructor.name, 'PutObjectCommand')
      saved = cmd.input
      return {}
    })
    const upload = (image: Uint8Array<ArrayBuffer>) => {
      const body = new FormData()
      body.set('fields', JSON.stringify(product))
      body.set('image', new Blob([image]), 'dish.png')
      return api.request('/api' + path, { method: 'PATCH', headers: { cookie: 'tavlo=' + token }, body })
    }
    assert.equal((await upload(new Uint8Array([1, 2]))).status, 400)
    const bytes = await sharp({ create: { width: 32, height: 16, channels: 3, background: '#34345d' } })
      .png()
      .toBuffer()
    const res = await upload(new Uint8Array(bytes))
    assert.equal(res.status, 200)
    const updated = (await res.json()) as Product
    assert.ok(updated.photo !== null && updated.photo >= 16)
    assert.equal(saved?.Key, 'catalogue/v1/' + updated.photo + '.webp')
    const metadata = await sharp(saved?.Body as Buffer).metadata()
    assert.deepEqual([metadata.format, metadata.width, metadata.height], ['webp', 640, 640])
    await root(path, product, 'PATCH')
  })
  const globalEntries = productLibrary().filter((p) => !p.starter)
  assert.equal(new Set(globalEntries.map((p) => p.name)).size, globalEntries.length)
  await db.insert(products).values(globalEntries).onConflictDoNothing()
  const signup = { name: 'Owner', restaurant: 'My restaurant', city: 'Delhi', password }
  await owner('/signup', { ...signup, email: sid + '@one.test', kind: 'root' })
  await other('/signup', { ...signup, email: sid + '@two.test' })
  const profile = await owner<Profile>('/me'),
    id = profile.restaurants[0].id,
    otherId = (await other<Profile>('/me')).restaurants[0].id
  const path = '/restaurants/' + id,
    publicPath = '/public' + path
  const state = () => owner<State>(path + '/workspace'),
    view = () => guest<Guest>(publicPath)
  const dish = { id: product.id, qty: 1, picks: [], price: 1 }
  const order = () => ({ requestId: randomUUID(), phone: '+91 90000 12345', table: 2, items: [dish] })
  await t.test('general tenants, role limits and global menu isolation', async () => {
    assert.equal(profile.user.root, false)
    assert.equal(profile.restaurants.length, 1)
    await client()(path + '/workspace', undefined, 'GET', 401)
    await other(path + '/workspace', undefined, 'GET', 404)
    await other(path + '/menu', {}, 'PUT', 404)
    await owner('/organizations', undefined, 'GET', 403)
    await owner('/products', {}, 'POST', 403)
    assert.ok((await root<Profile>('/me')).restaurants.some((r) => r.id === otherId))
    await root(path + '/workspace')
    await owner(path + '/menu', { productId: product.id, price: 18000, available: true }, 'PUT')
    assert.equal((await view()).menu.find((d) => d.id === product.id)?.price, 18000)
    assert.equal(
      (await other<State>('/restaurants/' + otherId + '/workspace')).menu.find((d) => d.id === product.id)
        ?.price,
      9900,
    )
    for (const [role, user] of [
      ['kitchen', kitchen],
      ['buyer', buyer],
    ] as const) {
      const email = sid + '@' + role + '.test'
      await owner(path + '/staff', { email, password, name: 'Team member', role })
      await user('/login', { email, password })
      await user(path, { rewardOn: false }, 'PATCH', 403)
    }
    await kitchen(path + '/stock', {}, 'POST', 403)
    await buyer(path + '/orders', {}, 'POST', 403)
  })
  await t.test(
    'paginated global products and isolated bulk additions preserve restaurant prices',
    async () => {
      type List = { total: number; items: Product[]; categories: string[] }
      const first = await owner<List>('/products?page=1&limit=10')
      const second = await owner<List>('/products?page=2&limit=10')
      assert.ok(first.total >= globalEntries.length)
      assert.equal(first.items.length, 10)
      assert.equal(new Set([...first.items, ...second.items].map((p) => p.id)).size, 20)
      assert.ok(first.categories.includes('Soft drinks'))
      assert.deepEqual((await state()).catalog, [])
      await kitchen('/products?limit=10', undefined, 'GET', 403)
      await owner('/products?page=0', undefined, 'GET', 400)
      await owner('/products?limit=301', undefined, 'GET', 400)
      const drinks = await Promise.all(
        ['Coke', 'Pepsi', 'Campa'].map(async (name) => {
          const list = await owner<List>(
            '/products?category=Soft%20drinks&diet=Veg&sort=low&q=' + name + '+250+ml',
          )
          assert.ok(list.items.some((p) => p.name.includes(name)))
          return list.items[0].id
        }),
      )
      const batch = path + '/menu/batch'
      const ids = [...drinks, product.id]
      assert.ok(!(await view()).menu.some((p) => drinks.includes(p.id)))
      await other(batch, { ids }, 'POST', 404)
      await buyer(batch, { ids }, 'POST', 403)
      await owner(batch, { ids: [...ids, randomUUID()] }, 'POST', 409)
      assert.deepEqual(await owner(batch, { ids }), { added: 3 })
      assert.deepEqual(await owner(batch, { ids }), { added: 0 })
      assert.equal((await view()).menu.find((m) => m.id === product.id)?.price, 18000)
      assert.ok(
        !(await guest<Guest>('/public/restaurants/' + otherId)).menu.some((p) => drinks.includes(p.id)),
      )
    },
  )
  await t.test('server prices combos, validates quantity and ignores client pricing', async () => {
    await owner(
      path + '/combos',
      {
        name: 'Meal',
        description: '',
        price: 30000,
        available: true,
        groups: [{ name: 'Two mains', min: 2, max: 2, options: [{ id: product.id, extra: 1000 }] }],
      },
      'PUT',
    )
    const combo = (await view()).combos[0]
    const payload = { ...order(), items: [{ id: combo.id, qty: 1, picks: [[product.id]] }] }
    await owner(path + '/orders', payload, 'POST', 400)
    payload.items[0].picks[0].push(product.id)
    await owner(path + '/orders', { ...payload, expectedTotal: 30000 }, 'POST', 409)
    const { id } = await owner<{ id: string }>(path + '/orders', payload)
    assert.equal((await state()).orders[0].total, 32000)
    const remove = path + '/combos/' + combo.id
    await other(remove, {}, 'DELETE', 404)
    await other('/restaurants/' + otherId + '/combos/' + combo.id, {}, 'DELETE', 404)
    await kitchen(remove, {}, 'DELETE', 403)
    await buyer(remove, {}, 'DELETE', 403)
    assert.equal((await view()).combos.length, 1)
    await owner(remove, {}, 'DELETE')
    await owner(remove, {}, 'DELETE', 404)
    assert.equal((await view()).combos.length, 0)
    await owner(path + '/orders', { ...payload, requestId: randomUUID() }, 'POST', 400)
    const previous = (await state()).orders[0]
    assert.equal(previous.lines[0].name, 'Meal')
    assert.equal(previous.total, 32000)
    await owner(path + '/orders/' + id, { stage: 'Cancelled', reason: 'Mistake' }, 'PATCH')
    assert.equal((await state()).customers[0].visits, 0)
  })
  await t.test('guest orders, kitchen redaction, concurrent retries and free visits 8 and 16', async () => {
    await owner(path, { rewardEvery: 8, rewardItems: [product.id], rewardOn: true }, 'PATCH')
    await guest(publicPath + '/orders', { ...order(), phone: '' }, 'POST', 400)
    for (let visit = 1; visit <= 16; visit++) {
      const body = order()
      const place = () => guest<{ id: string }>(publicPath + '/orders', body)
      const [{ id }, retry] = await Promise.all([place(), visit === 1 ? place() : undefined])
      if (retry) assert.equal(retry.id, id)
      const current = await view(),
        o = current.history[0]
      assert.equal(o.total, 18000)
      assert.equal(current.visits, visit - 1)
      assert.equal(o.lines.length, visit % 8 === 0 ? 2 : 1)
      if (visit % 8 === 0) {
        assert.equal(o.reward, product.name)
        assert.equal(o.lines[1].price, 0)
      }
      const ticket = path + '/orders/' + id
      if (visit === 1) {
        await guest(publicPath + '/orders', order(), 'POST', 409)
        const k = await kitchen<State>(path + '/workspace')
        assert.equal(k.orders.length, 1)
        assert.equal(k.menu.length, 0)
        assert.doesNotMatch(
          JSON.stringify(k.orders),
          /phone|customer|price|total|payment|requestId|device/i,
        )
        assert.equal((await client()<Guest>(publicPath)).history.length, 0)
        await kitchen(ticket, { stage: 'Completed', payment: 'Cash' }, 'PATCH', 403)
        await owner(ticket, { stage: 'Completed', payment: 'Cash' }, 'PATCH', 409)
      }
      for (const stage of ['Preparing', 'Ready', 'Served']) await kitchen(ticket, { stage }, 'PATCH')
      await owner(ticket, { stage: 'Completed', payment: 'UPI' }, 'PATCH')
      await owner(ticket, { stage: 'Completed', payment: 'UPI' }, 'PATCH')
      assert.equal((await view()).visits, visit)
    }
  })
  await t.test('purchase receipts, returns and tenant-scoped stock', async () => {
    await buyer(path + '/suppliers', { name: 'Vendor', contact: '' })
    await buyer(path + '/supplies', { name: 'Rice', unit: 'kg', minimum: 2 })
    const data = await buyer<State>(path + '/workspace')
    assert.equal(data.orders.length, 0)
    const item = data.supplies[0].id
    const po = {
      supplierId: data.suppliers[0].id,
      requestId: randomUUID(),
      lines: [{ id: item, price: 4500, qty: 10 }],
    }
    await other('/restaurants/' + otherId + '/purchases', po, 'POST', 400)
    await buyer(path + '/purchases', po)
    await buyer(path + '/purchases', po)
    const purchases = (await state()).purchases
    assert.equal(purchases.length, 1)
    for (const status of ['Received', 'Returned']) {
      const update = () =>
        buyer(path + '/purchases/' + purchases[0].id, { status, reference: 'Receipt 1' }, 'PATCH')
      await Promise.all([update(), update()])
      assert.equal((await state()).supplies[0].stock, status === 'Received' ? 10 : 0)
    }
    assert.equal((await state()).ledger.length, 2)
  })
  await t.test('suspended organization loses staff access and public visibility', async () => {
    await root('/organizations/' + profile.user.orgId, { active: false }, 'PATCH')
    await owner('/me', undefined, 'GET', 401)
    await kitchen(path + '/workspace', undefined, 'GET', 401)
    await guest(publicPath, undefined, 'GET', 404)
  })
})
