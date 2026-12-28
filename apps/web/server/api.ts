import { owners, manage, purchase, billing, prepare, platformOnly } from '../src/live/access'
import { randomInt } from 'node:crypto'
import { dayInIndia } from '../src/live/pricing'
import { Hono, type Context } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { bodyLimit } from 'hono/body-limit'
import {
  eq,
  and,
  gt,
  asc,
  desc,
  sql,
  notInArray,
  getTableColumns,
  count,
  or,
  ilike,
  inArray,
} from 'drizzle-orm'
import { z } from 'zod'
import { db, type Tx } from './db'
import * as s from './schema'
import { stages, type User } from '../src/live/types'
import {
  availableGifts,
  listOffers,
  move,
  trusted,
  mobile,
  check,
  key,
  encode,
  digest,
  createOrg,
  createRestaurant,
  getMenu,
  reject,
  name,
  email,
  password,
  price,
  anyId,
  orderInput,
  additionInput,
  signupSchema,
  placeOrder,
  findShop,
  visitCount,
  publicRestaurant,
  kitchenProjection,
} from './service'
const api = new Hono().basePath('/api')
const ttl = 7 * 86400
const flags = {
  httpOnly: true,
  path: '/',
  sameSite: 'Lax' as const,
  secure: process.env.TAVLO_SECURE_COOKIES === 'true',
}
const staffColumns = {
  id: s.users.id,
  role: s.users.role,
  name: s.users.name,
  email: s.users.email,
  restaurantId: s.users.restaurantId,
  active: s.users.active,
}
// A single atomic counter per key works across all Vercel instances.
async function throttle(key: string, max = 12) {
  const limits = s.requestLimits
  const minute = sql`now() + interval '1 minute'`
  const [entry] = await db
    .insert(limits)
    .values({ bucket: digest(key), hits: 1, expires: minute })
    .onConflictDoUpdate({
      target: limits.bucket,
      set: {
        hits: sql`case when ${limits.expires} <= now() then 1 else ${limits.hits} + 1 end`,
        expires: sql`case when ${limits.expires} <= now() then ${minute} else ${limits.expires} end`,
      },
    })
    .returning({ hits: limits.hits })
  if (Math.random() < 0.02) await db.delete(limits).where(sql`${limits.expires} < now()`)
  if (entry.hits > max) reject('Too many attempts. Try again in a minute.', 429)
}
function isProductUpload(c: Context) {
  if (
    /^\/api\/restaurants\/[\da-f-]+\/menu$/i.test(c.req.path) &&
    c.req.method === 'PUT' &&
    c.req.header('content-type')?.startsWith('multipart/form-data;')
  )
    return true
  return (
    /^\/api\/products(?:\/[\da-f-]+)?$/i.test(c.req.path) &&
    ['POST', 'PATCH'].includes(c.req.method) &&
    c.req.header('content-type')?.startsWith('multipart/form-data;')
  )
}
const smallBody = bodyLimit({ maxSize: 131072 })
const photoBody = bodyLimit({ maxSize: 4 * 1024 * 1024 + 16384 })
api.use('*', (c, next) => (isProductUpload(c) ? photoBody : smallBody)(c, next))
api.use('*', async (c, next) => {
  c.header('Cache-Control', 'no-store')
  if (c.req.method !== 'GET') {
    const origin = c.req.header('origin')
    if (origin && (!/^https?:\/\//.test(origin) || new URL(origin).host !== c.req.header('host')))
      reject('Wrong request origin.', 403)
    if (!isProductUpload(c) && !c.req.header('content-type')?.includes('application/json'))
      reject('Use JSON.')
  }
  await next()
})
api.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
  if (err instanceof z.ZodError)
    return c.json({ error: err.issues[0].path.join(' ') + ' · ' + err.issues[0].message }, 400)
  if (err instanceof SyntaxError) return c.json({ error: 'Invalid JSON.' }, 400)
  if ((err.cause as { code?: string })?.code === '23505')
    return c.json({ error: 'An entry with these details already exists.' }, 409)
  console.error('Tavlo API error', err.name, (err.cause as { code?: string })?.code || '')
  return c.json({ error: 'Unable to save or load data. Please try again.' }, 500)
})
async function issue(c: Context, userId: string) {
  const token = key()
  await db
    .insert(s.sessions)
    .values({ key: digest(token), userId, expires: new Date(Date.now() + ttl * 1000) })
  setCookie(c, 'tavlo', token, { ...flags, maxAge: ttl })
}
async function auth(c: Context): Promise<User> {
  const token = getCookie(c, 'tavlo')
  if (!token) reject('Please sign in.', 401)
  const [u] = await db
    .select({ ...staffColumns, orgId: s.users.orgId, kind: s.orgs.kind })
    .from(s.sessions)
    .innerJoin(s.users, eq(s.sessions.userId, s.users.id))
    .innerJoin(s.orgs, eq(s.users.orgId, s.orgs.id))
    .where(
      and(
        eq(s.sessions.key, digest(token)),
        gt(s.sessions.expires, new Date()),
        eq(s.users.active, true),
        eq(s.orgs.active, true),
      ),
    )
  if (!u) reject('Please sign in again.', 401)
  return { ...u, root: u.kind === 'root' && u.role === 'owner' }
}
function permit(u: User, roles: string[]) {
  if (!u.root && !roles.includes(u.role)) reject('You do not have permission for this action.', 403)
}
async function access(c: Context, roles?: string[]) {
  const user = await auth(c)
  if (roles) permit(user, roles)
  const id = anyId.parse(c.req.param('restaurant'))
  const shop = await findShop(db, id)
  if (!user.root && (shop.orgId !== user.orgId || (user.restaurantId && user.restaurantId !== id)))
    reject('Restaurant not found.', 404)
  return { user, id, shop }
}
function record(tx: Tx, id: string, user: User, action: string) {
  return tx.insert(s.audit).values({ restaurantId: id, by: user.email, action })
}
api.post('/login', async (c) => {
  const body = z.object({ email, password: z.string().max(120) }).parse(await c.req.json())
  await throttle('login:' + body.email)
  const [u] = await db
    .select({ id: s.users.id, hash: s.users.hash })
    .from(s.users)
    .innerJoin(s.orgs, eq(s.users.orgId, s.orgs.id))
    .where(and(eq(s.users.email, body.email), eq(s.users.active, true), eq(s.orgs.active, true)))
  if (!u || !(await check(body.password, u.hash))) reject('Incorrect sign-in details.', 401)
  await issue(c, u.id)
  return c.json({ ok: true })
})
api.post('/logout', async (c) => {
  await db.delete(s.sessions).where(eq(s.sessions.key, digest(getCookie(c, 'tavlo') || '')))
  deleteCookie(c, 'tavlo', { path: '/' })
  return c.json({ ok: true })
})
api.post('/signup', async (c) => {
  const ip = process.env.VERCEL ? c.req.header('x-vercel-forwarded-for') : 'local'
  await throttle('signup:' + (ip || 'unknown'), 30)
  const { userId } = await createOrg(signupSchema.parse(await c.req.json()))
  await issue(c, userId)
  return c.json({ ok: true }, 201)
})
api.get('/me', async (c) => {
  const user = await auth(c)
  const restaurants = await db
    .select(getTableColumns(s.restaurants))
    .from(s.restaurants)
    .innerJoin(s.orgs, eq(s.orgs.id, s.restaurants.orgId))
    .where(
      and(
        eq(s.orgs.active, true),
        user.root ? undefined : eq(s.restaurants.orgId, user.orgId),
        user.restaurantId ? eq(s.restaurants.id, user.restaurantId) : undefined,
      ),
    )
    .orderBy(asc(s.restaurants.created))
  return c.json({
    user,
    restaurants: manage.includes(user.role) ? restaurants : restaurants.map(publicRestaurant),
  })
})
api.get('/organizations', async (c) => {
  permit(await auth(c), platformOnly)
  const orgs = await db.select().from(s.orgs).orderBy(asc(s.orgs.created))
  const shops = await db.select().from(s.restaurants)
  return c.json(orgs.map((org) => ({ ...org, restaurants: shops.filter((t) => t.orgId === org.id) })))
})
api.post('/organizations', async (c) => {
  permit(await auth(c), platformOnly)
  const result = await createOrg(signupSchema.parse(await c.req.json()))
  return c.json(result, 201)
})
api.patch('/organizations/:id', async (c) => {
  permit(await auth(c), platformOnly)
  const id = anyId.parse(c.req.param('id'))
  const { active } = z.object({ active: z.boolean() }).parse(await c.req.json())
  const [org] = await db
    .update(s.orgs)
    .set({ active })
    .where(and(eq(s.orgs.id, id), eq(s.orgs.kind, 'general')))
    .returning()
  if (!org) reject('General tenant not found.', 404)
  return c.json(org)
})
api.post('/restaurants', async (c) => {
  const u = await auth(c)
  permit(u, owners)
  const b = z.object({ name, city: name, orgId: anyId.optional() }).parse(await c.req.json())
  const restaurant = await db.transaction((tx) =>
    createRestaurant(tx, u.root && b.orgId ? b.orgId : u.orgId, b.name, b.city),
  )
  return c.json(restaurant, 201)
})
const productSchema = z.object({
  name,
  category: name,
  diet: z.enum(['Veg', 'Non-veg', 'Egg']),
  photo: z.int().min(0).max(2147483647).nullable(),
  starter: z.boolean().optional(),
  price,
  description: z.string().trim().max(360),
  active: z.boolean(),
})
api.get('/products', async (c) => {
  const u = await auth(c)
  permit(u, manage)
  const p = s.products
  const { page, limit, q, category, diet, sort } = z
    .object({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      q: z.string().trim().max(100).default(''),
      category: z.string().max(100).default(''),
      diet: z.enum(['', 'Veg', 'Non-veg', 'Egg']).default(''),
      sort: z.enum(['name', 'low', 'high']).default('name'),
    })
    .parse(c.req.query())
  const condition = and(
    category ? eq(p.category, category) : undefined,
    diet ? eq(p.diet, diet) : undefined,
    ...q
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const pattern = '%' + word.replace(/[\\%_]/g, '\\$&') + '%'
        return or(ilike(p.name, pattern), ilike(p.category, pattern))
      }),
  )
  const ordering =
    sort === 'name' ? [asc(p.name)] : [sort === 'low' ? asc(p.price) : desc(p.price), asc(p.name)]
  const [items, [{ total }], categories] = await Promise.all([
    db
      .select()
      .from(p)
      .where(condition)
      .orderBy(...ordering)
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ total: count() }).from(p).where(condition),
    db.selectDistinct({ category: p.category }).from(p).orderBy(asc(p.category)),
  ])
  return c.json({ items, total, page, limit, categories: categories.map((c) => c.category) })
})
async function uploadBytes(form?: FormData) {
  let bytes: Buffer | undefined
  if (form) {
    const file = form.get('image')
    if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024)
      reject('Choose a photo up to 4 MB.')
    const { default: sharp } = await import('sharp')
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20000000 })
      const { format } = await image.metadata()
      if (!['jpeg', 'webp', 'png'].includes(format)) throw Error()
      bytes = await image.rotate().resize(640, 640, { fit: 'cover' }).webp({ quality: 86 }).toBuffer()
    } catch {
      reject('Choose a valid JPG, PNG or WebP photo up to 20 megapixels.')
    }
  }

  return bytes
}
async function savePhoto(tx: Tx, bytes: Buffer, restaurantId?: string) {
  const remote = !!process.env.TAVLO_S3_BUCKET
  const [photo] = await tx
    .insert(s.productPhotos)
    .values({ restaurantId, localWebp: remote ? null : bytes.toString('base64') })
    .returning({ id: s.productPhotos.id })
  if (remote) {
    const { storeImage } = await import('./storage')
    await storeImage(photo.id + '.webp', bytes)
  }
  return photo.id
}
async function saveProduct(c: Context) {
  permit(await auth(c), platformOnly)
  const id = c.req.method === 'PATCH' ? anyId.parse(c.req.param('id')) : undefined
  const form = isProductUpload(c) ? await c.req.formData() : undefined
  const values = productSchema.parse(form ? JSON.parse(String(form.get('fields'))) : await c.req.json())
  let bytes: Buffer | undefined
  if (form) {
    if (!process.env.TAVLO_S3_BUCKET) reject('Product storage is not configured.')
    const file = form.get('image')
    if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024)
      reject('Choose a photo up to 4 MB.')
    const { default: sharp } = await import('sharp')
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20000000 })
      const { format } = await image.metadata()
      if (!['jpeg', 'webp', 'png'].includes(format)) throw Error()
      bytes = await image.rotate().resize(640, 640, { fit: 'cover' }).webp({ quality: 86 }).toBuffer()
    } catch {
      reject('Choose a valid JPG, PNG or WebP photo up to 20 megapixels.')
    }
  }
  const p = await db.transaction(async (tx) => {
    if (bytes) {
      values.photo = await savePhoto(tx, bytes)
    } else if (values.photo != null && values.photo >= 16) {
      const [found] = await tx.select().from(s.productPhotos).where(eq(s.productPhotos.id, values.photo))
      if (!found || found.restaurantId) reject('Unknown photo.')
    }
    const [row] = id
      ? await tx.update(s.products).set(values).where(eq(s.products.id, id)).returning()
      : await tx.insert(s.products).values(values).returning()
    if (!row) reject('Unknown product.', 404)

    return row
  })
  return c.json(p, id ? 200 : 201)
}
api.post('/products', saveProduct)
api.patch('/products/:id', saveProduct)
const path = '/restaurants/:restaurant'
api.get(path + '/workspace', async (c) => {
  const { user, id, shop } = await access(c)
  const manager = manage.includes(user.role),
    kitchen = user.role === 'kitchen',
    buyer = user.role === 'buyer'
  const basics = {
    restaurant: manager ? shop : publicRestaurant(shop),
    orders: [],
    menu: [],
    combos: [],
    supplies: [],
    suppliers: [],
    purchases: [],
    ledger: [],
    staff: [],
    catalog: [],
    offers: [],
    customers: [],
    audit: [],
  }
  const raw = buyer
    ? []
    : await db
        .select()
        .from(s.orders)
        .where(
          and(
            eq(s.orders.restaurantId, id),
            kitchen ? notInArray(s.orders.stage, ['Served', 'Completed', 'Cancelled']) : undefined,
          ),
        )
        .orderBy(desc(s.orders.number))
  if (kitchen) return c.json({ ...basics, orders: raw.map(kitchenProjection) })
  const data = buyer ? {} : { ...(await getMenu(db, id, false, manager)), offers: await listOffers(db, id) }
  const stock = purchase.includes(user.role)
    ? {
        supplies: await db.select().from(s.supplies).where(eq(s.supplies.restaurantId, id)),
        suppliers: await db.select().from(s.suppliers).where(eq(s.suppliers.restaurantId, id)),
        purchases: await db
          .select()
          .from(s.purchases)
          .where(eq(s.purchases.restaurantId, id))
          .orderBy(desc(s.purchases.created)),
        ledger: await db
          .select()
          .from(s.ledger)
          .where(eq(s.ledger.restaurantId, id))
          .orderBy(desc(s.ledger.created))
          .limit(200),
      }
    : {}
  const staff =
    user.role === 'owner'
      ? await db
          .select(staffColumns)
          .from(s.users)
          .where(
            and(
              eq(s.users.orgId, shop.orgId),
              sql`(${s.users.restaurantId} IS NULL OR ${s.users.restaurantId}=${id})`,
            ),
          )
      : []
  const visits = new Map<string, number>()
  for (const o of raw)
    if (o.customerId && o.visit) visits.set(o.customerId, Math.max(o.visit, visits.get(o.customerId) ?? 0))
  const wallets = buyer ? [] : await availableGifts(db, id)
  const customers = buyer
    ? []
    : (
        await db
          .select({
            id: s.customers.id,
            phone: s.customers.phone,
            name: s.customers.name,
            dob: s.customers.dob,
          })
          .from(s.customers)
          .where(eq(s.customers.restaurantId, id))
      ).map((p) => ({
        ...p,
        dob: manager ? p.dob : null,
        visits: visits.get(p.id) ?? 0,
        gifts: wallets.filter((g) => g.customerId === p.id),
      }))
  const management = manager
    ? {
        audit: await db
          .select()
          .from(s.audit)
          .where(eq(s.audit.restaurantId, id))
          .orderBy(desc(s.audit.created))
          .limit(100),
      }
    : {}
  return c.json({
    ...basics,
    ...data,
    ...stock,
    ...management,
    customers,
    staff,
    orders: raw.map(({ device, usage, additions, giftId, ...rest }) => rest),
  })
})
api.put(path + '/menu', async (c) => {
  const { id, user } = await access(c, manage)
  const form = isProductUpload(c) ? await c.req.formData() : undefined
  const body = z
    .object({
      productId: anyId,
      price,
      available: z.boolean(),
      localName: name.nullable().optional(),
      localDescription: z.string().trim().max(360).nullable().optional(),
      localPhoto: z.int().min(0).max(2147483647).nullable().optional(),
      track: z.boolean().optional(),
      recipe: z
        .array(z.object({ id: anyId, qty: z.int().positive().max(1000000) }))
        .max(100)
        .optional(),
    })
    .parse(form ? JSON.parse(String(form.get('fields'))) : await c.req.json())
  const bytes = await uploadBytes(form)
  await db.transaction(async (tx) => {
    await findShop(tx, id, true)
    if (bytes) body.localPhoto = await savePhoto(tx, bytes, id)
    else if (body.localPhoto != null && body.localPhoto >= 16) {
      const [image] = await tx
        .select({ id: s.productPhotos.id })
        .from(s.productPhotos)
        .where(and(eq(s.productPhotos.id, body.localPhoto), eq(s.productPhotos.restaurantId, id)))
      if (!image) reject('Unknown restaurant photo.')
    }
    if (body.track !== undefined || body.recipe !== undefined) {
      if (!body.recipe || body.track === undefined || (body.track && !body.recipe.length))
        reject('Choose ingredients for tracking.')
      const available = await tx
        .select({ id: s.supplies.id })
        .from(s.supplies)
        .where(eq(s.supplies.restaurantId, id))
      if (
        new Set(body.recipe.map((r) => r.id)).size !== body.recipe.length ||
        body.recipe.some((part) => !available.some((s) => s.id === part.id))
      )
        reject('Use a different local ingredient for each row.')
    }
    const [p] = await tx.select().from(s.products).where(eq(s.products.id, body.productId))
    if (!p || (!p.active && body.available)) reject('Choose an active global product.')
    await tx
      .insert(s.menu)
      .values({ ...body, restaurantId: id })
      .onConflictDoUpdate({
        target: [s.menu.restaurantId, s.menu.productId],
        set: body,
      })
    await record(tx, id, user, 'Updated menu · ' + p.name)
  })
  return c.json({ ok: true })
})
api.post(path + '/menu/batch', async (c) => {
  const { id, user } = await access(c, manage)
  const { ids } = z.object({ ids: z.array(anyId).min(1).max(100) }).parse(await c.req.json())
  const added = await db.transaction(async (tx) => {
    await findShop(tx, id, true)
    const products = await tx
      .select()
      .from(s.products)
      .where(and(inArray(s.products.id, ids), eq(s.products.active, true)))
      .for('share')
    if (products.length !== new Set(ids).size)
      reject('A selected product is no longer available. Refresh the catalogue.', 409)
    const rows = await tx
      .insert(s.menu)
      .values(products.map((p) => ({ restaurantId: id, productId: p.id, price: p.price, available: true })))
      .onConflictDoNothing()
      .returning({ id: s.menu.productId })
    if (rows.length) await record(tx, id, user, 'Added ' + rows.length + ' products from the catalogue')
    return rows.length
  })
  return c.json({ added })
})
const comboSchema = z.object({
  id: anyId.optional(),
  name,
  price,
  available: z.boolean(),
  description: z.string().trim().max(300),
  groups: z
    .array(
      z.object({
        name,
        min: z.int().min(0).max(12),
        max: z.int().min(1).max(12),
        options: z
          .array(z.object({ id: anyId, extra: price.or(z.literal(0)) }))
          .min(1)
          .max(150),
      }),
    )
    .min(1)
    .max(12),
})
api.put(path + '/combos', async (c) => {
  const { id, user } = await access(c, manage)
  const { id: comboId, ...b } = comboSchema.parse(await c.req.json())
  const { menu } = await getMenu(db, id)
  if (!b.groups.some((g) => g.min > 0)) reject('At least one selection must be required.')
  for (const g of b.groups) {
    if (
      g.min > g.max ||
      new Set(g.options.map((o) => o.id)).size !== g.options.length ||
      g.options.some((opt) => !menu.some((d) => d.id === opt.id))
    )
      reject('Check the quantities and dishes in ' + g.name + '.')
  }
  await db.transaction(async (tx) => {
    if (comboId) {
      const updated = await tx
        .update(s.combos)
        .set(b)
        .where(and(eq(s.combos.restaurantId, id), eq(s.combos.id, comboId)))
        .returning()
      if (!updated.length) reject('Combo not found.', 404)
    } else await tx.insert(s.combos).values({ ...b, restaurantId: id })
    await record(tx, id, user, 'Saved combo · ' + b.name)
  })
  return c.json({ ok: true })
})
api.delete(path + '/combos/:id', async (c) => {
  const { id, user } = await access(c, manage)
  const comboId = anyId.parse(c.req.param('id'))
  await db.transaction(async (tx) => {
    await findShop(tx, id, true)
    const [deleted] = await tx
      .delete(s.combos)
      .where(and(eq(s.combos.restaurantId, id), eq(s.combos.id, comboId)))
      .returning({ name: s.combos.name })
    if (!deleted) reject('Combo not found.', 404)
    await record(tx, id, user, 'Deleted combo · ' + deleted.name)
  })
  return c.json({ ok: true })
})
api.patch(path, async (c) => {
  const { id, user } = await access(c, manage)
  const body = z
    .object({
      name,
      city: name,
      tables: z.int().min(1).max(500),
      open: z.boolean(),
      rewardEvery: z.int().min(2).max(100),
      rewardItems: z.array(anyId).max(150),
      rewardOn: z.boolean(),
      visitMinimum: z.int().min(0).max(100000000),
      redeemMinimum: z.int().min(0).max(100000000),
      giftDays: z.int().min(1).max(3650),
    })
    .partial()
    .parse(await c.req.json())
  if (!Object.keys(body).length) reject('No settings supplied.')
  if (Object.keys(body).some((k) => !['name', 'city', 'tables', 'open'].includes(k))) permit(user, owners)
  await db.transaction(async (tx) => {
    const shop = await findShop(tx, id, true)
    const options = body.rewardItems ?? shop.rewardItems
    if (body.rewardItems || body.rewardOn) {
      const { menu } = await getMenu(tx, id)
      if (
        options.some((p) => !menu.some((i) => i.id === p)) ||
        ((body.rewardOn ?? shop.rewardOn) &&
          !options.some((p) => menu.some((i) => i.id === p && i.available && i.active)))
      )
        reject('Choose an available menu item as the surprise.')
    }
    await tx.update(s.restaurants).set(body).where(eq(s.restaurants.id, id))
    await record(tx, id, user, 'Updated restaurant settings')
  })
  return c.json({ ok: true })
})
api.post(path + '/staff', async (c) => {
  const { id, user, shop } = await access(c, owners)
  const b = z
    .object({ name, email, password, role: z.enum(['manager', 'cashier', 'buyer', 'kitchen']) })
    .parse(await c.req.json())
  const hash = await encode(b.password)
  await db.transaction(async (tx) => {
    await tx
      .insert(s.users)
      .values({ name: b.name, email: b.email, role: b.role, hash, orgId: shop.orgId, restaurantId: id })
    await record(tx, id, user, 'Added ' + b.role + ' · ' + b.email)
  })
  return c.json({ ok: true }, 201)
})
api.patch(path + '/staff/:id', async (c) => {
  const { id, user } = await access(c, owners)
  const changes = z
    .object({
      active: z.boolean().optional(),
      role: z.enum(['manager', 'kitchen', 'cashier', 'buyer']).optional(),
    })
    .parse(await c.req.json())
  if (!Object.keys(changes).length) reject('Select a role or access change.')
  const target = anyId.parse(c.req.param('id'))
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(s.users)
      .set(changes)
      .where(and(eq(s.users.restaurantId, id), eq(s.users.id, target), sql`${s.users.role}<>'owner'`))
      .returning()
    if (!updated) reject('Team member not found.', 404)
    if (changes.active === false || changes.role)
      await tx.delete(s.sessions).where(eq(s.sessions.userId, target))
    await record(
      tx,
      id,
      user,
      (changes.role ? 'Assigned ' + changes.role + ' · ' : changes.active ? 'Enabled ' : 'Disabled ') +
        updated.email,
    )
  })
  return c.json({ ok: true })
})
api.post(path + '/orders', async (c) => {
  const { user, id } = await access(c, billing)
  return c.json({ id: await placeOrder(id, orderInput.parse(await c.req.json()), null, user.email) }, 201)
})
api.post(path + '/orders/:id/items', async (c) => {
  const { user, id } = await access(c, billing)
  return c.json({
    id: await placeOrder(
      id,
      additionInput.parse(await c.req.json()),
      null,
      user.email,
      anyId.parse(c.req.param('id')),
    ),
  })
})
api.patch(path + '/orders/:id', async (c) => {
  const { user, id } = await access(c, prepare)
  const orderId = anyId.parse(c.req.param('id'))
  const b = z
    .object({
      stage: z.enum([...stages, 'Cancelled']),
      payment: z.enum(['Cash', 'UPI', 'Card']).optional(),
      reason: name.optional(),
    })
    .parse(await c.req.json())
  if (user.role === 'kitchen' && !['Preparing', 'Ready'].includes(b.stage))
    reject('Kitchen access only.', 403)
  await db.transaction(async (tx) => {
    const shop = await findShop(tx, id, true)
    const [o] = await tx
      .select()
      .from(s.orders)
      .where(and(eq(s.orders.restaurantId, id), eq(s.orders.id, orderId)))
      .for('update')
    if (!o) reject('Unknown order.', 404)
    if (o.stage === b.stage) return
    if (o.stage === 'Cancelled' || o.completed) reject('This order is closed.', 409)
    const done = b.stage === 'Completed'
    if (b.stage === 'Cancelled' && !b.reason) reject('Give a cancellation reason.')
    if (b.stage !== 'Cancelled' && b.stage !== stages[stages.findIndex((s) => s === o.stage) + 1])
      reject('Refresh and follow the order stages.', 409)
    if (done && !b.payment) reject('Select how the guest paid.')
    const visit =
      done && o.customerId && o.total >= o.visitMinimum
        ? (await visitCount(tx, id, o.customerId)) + 1
        : null
    if (visit && o.customerId && shop.rewardOn && (visit + 1) % shop.rewardEvery === 0) {
      await tx.insert(s.gifts).values({
        restaurantId: id,
        customerId: o.customerId,
        earned: visit,
        expires: new Date(Date.now() + shop.giftDays * 86400000),
      })
    }
    if (b.stage === 'Cancelled') {
      for (const part of o.usage) await move(tx, id, part.id, part.qty, 'Cancelled #' + o.number)
      if (o.giftId) await tx.update(s.gifts).set({ used: false }).where(eq(s.gifts.id, o.giftId))
    }
    await tx
      .update(s.orders)
      .set({
        stage: b.stage,
        payment: done ? b.payment : null,
        reason: b.stage === 'Cancelled' ? b.reason : null,
        visit,
        completed: done ? new Date() : null,
      })
      .where(and(eq(s.orders.restaurantId, id), eq(s.orders.id, o.id)))
    await record(tx, id, user, '#' + o.number + ' · ' + b.stage + (b.reason ? ' · ' + b.reason : ''))
  })
  return c.json({ ok: true })
})

const offerSchema = z.object({
  id: anyId.optional(),
  name,
  active: z.boolean(),
  rule: z.object({
    kind: z.enum(['percent', 'free']),
    items: z.array(anyId).max(500),
    days: z.array(z.int().min(0).max(6)).min(1).max(7),
    minimum: z.int().min(0).max(100000000),
    quantity: z.int().min(1).max(500),
    percent: z.int().min(1).max(100),
    freeId: anyId.optional(),
    freeQty: z.int().min(1).max(50),
    repeat: z.boolean(),
  }),
})
api.put(path + '/offers', async (c) => {
  const { id, user } = await access(c, manage)
  const { id: target, ...offer } = offerSchema.parse(await c.req.json())
  await db.transaction(async (tx) => {
    await findShop(tx, id, true)
    const { menu, combos } = await getMenu(tx, id)
    const r = offer.rule
    if (
      r.items.some((item) => ![...menu, ...combos].some((m) => m.id === item)) ||
      (r.kind === 'free' && !menu.some((m) => m.id === r.freeId))
    )
      reject('Choose items from this restaurant’s menu.')
    if (target) {
      const [row] = await tx
        .update(s.offers)
        .set(offer)
        .where(and(eq(s.offers.restaurantId, id), eq(s.offers.id, target)))
        .returning()
      if (!row) reject('Offer not found.', 404)
    } else {
      if ((await listOffers(tx, id)).length >= 50) reject('Remove an old offer first. Maximum 50 offers.')
      await tx.insert(s.offers).values({ ...offer, restaurantId: id })
    }
    await record(tx, id, user, 'Saved offer · ' + offer.name)
  })
  return c.json({ ok: true })
})
api.delete(path + '/offers/:offer', async (c) => {
  const { id, user } = await access(c, manage)
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(s.offers)
      .where(and(eq(s.offers.restaurantId, id), eq(s.offers.id, anyId.parse(c.req.param('offer')))))
      .returning()
    if (!removed) reject('Offer not found.', 404)
    await record(tx, id, user, 'Deleted offer · ' + removed.name)
  })
  return c.json({ ok: true })
})
api.post(path + '/customers/:customer/code', async (c) => {
  const { id, user } = await access(c, billing)
  const code = String(randomInt(100000, 1000000))
  await db.transaction(async (tx) => {
    const [found] = await tx
      .update(s.customers)
      .set({ codeHash: digest(code), codeUntil: new Date(Date.now() + 600000) })
      .where(
        and(eq(s.customers.restaurantId, id), eq(s.customers.id, anyId.parse(c.req.param('customer')))),
      )
      .returning({ id: s.customers.id })
    if (!found) reject('Customer not found.', 404)
    await record(tx, id, user, 'Issued a one-time order history code')
  })
  return c.json({ code })
})
api.post(path + '/suppliers', async (c) => {
  const { id, user } = await access(c, purchase)
  const b = z.object({ name, contact: z.string().trim().max(120) }).parse(await c.req.json())
  await db.transaction(async (tx) => {
    await tx.insert(s.suppliers).values({ ...b, restaurantId: id })
    await record(tx, id, user, 'Supplier · ' + b.name)
  })
  return c.json({ ok: true }, 201)
})
api.post(path + '/supplies', async (c) => {
  const { id, user } = await access(c, purchase)
  const b = z.object({ name, unit: name, minimum: z.int().min(0).max(1000000) }).parse(await c.req.json())
  await db.transaction(async (tx) => {
    await tx.insert(s.supplies).values({ ...b, restaurantId: id })
    await record(tx, id, user, 'Ingredient · ' + b.name)
  })
  return c.json({ ok: true }, 201)
})
api.post(path + '/stock', async (c) => {
  const { id, user } = await access(c, purchase)
  const b = z
    .object({
      id: anyId,
      change: z
        .int()
        .min(-1000000)
        .max(1000000)
        .refine((n) => n !== 0),
      reason: name,
    })
    .parse(await c.req.json())
  await db.transaction(async (tx) => {
    await move(tx, id, b.id, b.change, b.reason)
    await record(tx, id, user, 'Stock · ' + b.reason)
  })
  return c.json({ ok: true })
})
api.post(path + '/purchases', async (c) => {
  const { id, user } = await access(c, purchase)
  const b = z
    .object({
      requestId: anyId,
      supplierId: anyId,
      lines: z
        .array(z.object({ id: anyId, qty: z.int().min(1).max(1000000), price }))
        .min(1)
        .max(100),
    })
    .parse(await c.req.json())
  await db.transaction(async (tx) => {
    const [supplier] = await tx
      .select()
      .from(s.suppliers)
      .where(and(eq(s.suppliers.id, b.supplierId), eq(s.suppliers.restaurantId, id)))
    const items = await tx.select().from(s.supplies).where(eq(s.supplies.restaurantId, id))
    if (!supplier || b.lines.some((l) => !items.some((m) => m.id === l.id)))
      reject('Choose this restaurant’s supplier and ingredients.')
    const total = b.lines.reduce((n, l) => n + l.qty * l.price, 0)
    const result = await tx
      .insert(s.purchases)
      .values({ ...b, total, restaurantId: id })
      .onConflictDoNothing()
      .returning()
    if (result.length) await record(tx, id, user, 'Purchase order · ' + supplier.name)
  })
  return c.json({ ok: true }, 201)
})
api.patch(path + '/purchases/:id', async (c) => {
  const { id, user } = await access(c, purchase)
  const b = z
    .object({ status: z.enum(['Received', 'Returned', 'Cancelled']), reference: name })
    .parse(await c.req.json())
  const target = anyId.parse(c.req.param('id'))
  await db.transaction(async (tx) => {
    await findShop(tx, id, true)
    const [po] = await tx
      .select()
      .from(s.purchases)
      .where(and(eq(s.purchases.restaurantId, id), eq(s.purchases.id, target)))
      .for('update')
    if (!po) reject('Purchase not found.', 404)
    if (po.status === b.status) return
    if (po.status !== (b.status === 'Returned' ? 'Received' : 'Ordered'))
      reject('Invalid purchase status.', 409)
    if (b.status !== 'Cancelled')
      for (const l of po.lines)
        await move(tx, id, l.id, b.status === 'Received' ? l.qty : -l.qty, b.status + ' · ' + b.reference)
    await tx
      .update(s.purchases)
      .set(b)
      .where(and(eq(s.purchases.restaurantId, id), eq(s.purchases.id, target)))
    await record(tx, id, user, b.status + ' · ' + b.reference)
  })
  return c.json({ ok: true })
})
api.get('/public/restaurants', async (c) => {
  const list = await db
    .select(getTableColumns(s.restaurants))
    .from(s.restaurants)
    .innerJoin(s.orgs, eq(s.restaurants.orgId, s.orgs.id))
    .where(eq(s.orgs.active, true))
    .orderBy(asc(s.restaurants.name))
  return c.json(list.map(publicRestaurant))
})
function visitor(c: Context) {
  let device = getCookie(c, 'tavlo_guest')
  if (!device) {
    device = key()
    setCookie(c, 'tavlo_guest', device, { ...flags, maxAge: 31536000 })
  }
  return digest(device)
}
const guestPath = '/public/restaurants/:id'
const phoneSchema = z.object({ phone: mobile.refine((v) => !!v) })
async function customerByPhone(id: string, phone: string) {
  return (
    await db
      .select()
      .from(s.customers)
      .where(and(eq(s.customers.restaurantId, id), eq(s.customers.phone, phone)))
  )[0]
}
async function wallet(id: string, person: typeof s.customers.$inferSelect) {
  const gifts = (await availableGifts(db, id, person.id)).map(({ id, expires }) => ({ id, expires }))
  return { visits: await visitCount(db, id, person.id), gifts }
}
api.post(guestPath + '/wallet', async (c) => {
  const id = anyId.parse(c.req.param('id')),
    device = visitor(c)
  await findShop(db, id)
  await throttle('wallet:' + device, 60)
  const { phone } = phoneSchema.parse(await c.req.json())
  const person = await customerByPhone(id, phone)
  return c.json(person && trusted(person, device) ? await wallet(id, person) : null)
})
api.post(guestPath + '/history', async (c) => {
  const id = anyId.parse(c.req.param('id')),
    device = visitor(c)
  await findShop(db, id)
  const { phone, code } = phoneSchema
    .extend({
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
    })
    .parse(await c.req.json())
  await throttle('history:' + device, 12)
  await throttle('history:' + id + digest(phone), 8)
  const person = await customerByPhone(id, phone)
  const deny = () => reject('Ask the cashier for a new code and check the number.', 403)
  if (!person) return deny()
  if (!trusted(person, device)) {
    if (!code) return deny()
    const [ok] = await db
      .update(s.customers)
      .set({
        codeHash: null,
        codeUntil: null,
        linkedDevice: device,
        linkedUntil: new Date(Date.now() + 12 * 3600000),
      })
      .where(
        and(
          eq(s.customers.id, person.id),
          eq(s.customers.codeHash, digest(code)),
          gt(s.customers.codeUntil, new Date()),
        ),
      )
      .returning({ id: s.customers.id })
    if (!ok) return deny()
  }
  setCookie(c, 'tavlo_history_' + id, person.id, { ...flags, maxAge: 43200 })
  return c.json({ ok: true })
})
api.get(guestPath, async (c) => {
  const id = anyId.parse(c.req.param('id')),
    shop = await findShop(db, id),
    device = visitor(c)
  const selected = getCookie(c, 'tavlo_history_' + id)
  const [latest] = await db
    .select({ id: s.orders.customerId })
    .from(s.orders)
    .where(and(eq(s.orders.restaurantId, id), eq(s.orders.device, device)))
    .orderBy(desc(s.orders.number))
    .limit(1)
  const target = selected && anyId.safeParse(selected).success ? selected : latest?.id
  const [person] = target
    ? await db
        .select()
        .from(s.customers)
        .where(and(eq(s.customers.restaurantId, id), eq(s.customers.id, target)))
    : []
  const linked = person && trusted(person, device)
  const details = linked ? await wallet(id, person) : undefined
  const before = z.coerce.number().int().positive().max(2147483647).optional().parse(c.req.query('before'))
  const history = person
    ? await db
        .select()
        .from(s.orders)
        .where(
          and(
            eq(s.orders.restaurantId, id),
            eq(s.orders.customerId, person.id),
            linked ? undefined : eq(s.orders.device, device),
            before ? sql`${s.orders.number} < ${before}` : undefined,
          ),
        )
        .orderBy(desc(s.orders.number))
        .limit(51)
    : []
  const page = {
    hasOlder: history.length > 50,
    history: history
      .slice(0, 50)
      .map(({ device, customerId, requestId, giftId, usage, additions, ...o }) => ({
        ...o,
        deals: ['Completed', 'Served', 'Cancelled'].includes(o.stage) ? [] : o.deals,
      })),
  }
  if (before) return c.json(page)
  const offers = (await listOffers(db, id)).filter((o) => o.active && o.rule.days.includes(dayInIndia()))
  return c.json({
    restaurant: publicRestaurant(shop),
    ...(await getMenu(db, id, true)),
    offers,
    visits: details?.visits ?? 0,
    wallet: details,
    linked: !!linked,
    last4: history.length || linked ? person?.phone.slice(-4) : '',
    ...page,
  })
})
api.post(guestPath + '/orders/:order/items', async (c) => {
  const id = anyId.parse(c.req.param('id')),
    device = visitor(c),
    target = anyId.parse(c.req.param('order'))
  await throttle('append:' + device, 20)
  const input = additionInput.parse(await c.req.json())
  return c.json({ id: await placeOrder(id, input, device, 'Guest', target) })
})
api.post('/public/restaurants/:id/orders', async (c) => {
  const id = anyId.parse(c.req.param('id'))
  const device = visitor(c)
  await throttle('guest:' + device, 20)
  const body = orderInput.parse(await c.req.json())
  await throttle('order:' + id + digest(body.phone), 20)
  const order = await placeOrder(id, body, device, 'Guest')
  if (getCookie(c, 'tavlo_history_' + id)) deleteCookie(c, 'tavlo_history_' + id, { path: '/' })
  return c.json({ id: order }, 201)
})
export default api
