import { and, eq, asc, desc, sql, count, getTableColumns } from 'drizzle-orm'
import { randomBytes, scrypt, timingSafeEqual, createHash, randomInt } from 'node:crypto'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { db, type Tx } from './db'
import * as s from './schema'
import { priceTicket, todaysDeals, istDate } from '../src/live/pricing'
import { selectionLine, availableCombo, type Line, type RecipePart } from '../src/live/types'
export function reject(message: string, status: 400 | 401 | 403 | 404 | 409 | 429 = 400): never {
  throw new HTTPException(status, { message })
}
export const anyId = z.uuid()
export const name = z.string().trim().min(1).max(100)
export const email = z
  .email()
  .max(240)
  .transform((x) => x.toLowerCase())
export const password = z.string().min(10).max(120)
export const price = z.int().min(1).max(10000000)
export const key = () => randomBytes(32).toString('base64url')
export const digest = (s: string) => createHash('sha256').update(s).digest('hex')
async function derive(raw: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(raw, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 }, (err, buf) =>
      err ? reject(err) : resolve(buf),
    ),
  )
}
export async function encode(raw: string) {
  const salt = key()
  return salt + ':' + (await derive(raw, salt)).toString('hex')
}
export async function check(raw: string, hash: string) {
  const [salt, expected] = hash.split(':')
  return timingSafeEqual(await derive(raw, salt), Buffer.from(expected, 'hex'))
}
type Conn = Tx | typeof db
export async function createRestaurant(tx: Tx, orgId: string, name: string, city: string) {
  const catalog = await tx
    .select()
    .from(s.products)
    .where(and(eq(s.products.active, true), eq(s.products.starter, true)))
    .orderBy(asc(s.products.name))
  const reward = catalog.find((d) => d.category === 'Desserts') || catalog[0]
  const [restaurant] = await tx
    .insert(s.restaurants)
    .values({ orgId, name, city, rewardItems: reward ? [reward.id] : [], rewardOn: !!reward })
    .returning()
  const restaurantId = restaurant.id
  if (catalog.length)
    await tx.insert(s.menu).values(catalog.map((d) => ({ restaurantId, productId: d.id, price: d.price })))
  return restaurant
}
export async function getMenu(conn: Conn, id: string, publicView = false, includeRecipe = false) {
  const rows = await conn
    .select({
      ...getTableColumns(s.products),
      price: s.menu.price,
      available: s.menu.available,
      localName: s.menu.localName,
      localDescription: s.menu.localDescription,
      localPhoto: s.menu.localPhoto,
      ...(includeRecipe ? { recipe: s.menu.recipe, track: s.menu.track } : {}),
    })
    .from(s.menu)
    .innerJoin(s.products, eq(s.menu.productId, s.products.id))
    .where(eq(s.menu.restaurantId, id))
    .orderBy(asc(s.products.name))
  const list = rows.map(({ localName, localDescription, localPhoto, ...product }) => ({
    ...product,
    name: localName ?? product.name,
    description: localDescription ?? product.description,
    photo: localPhoto ?? product.photo,
    ...(publicView ? {} : { globalName: product.name, localName, localDescription, localPhoto }),
  }))
  const all = await conn
    .select()
    .from(s.combos)
    .where(eq(s.combos.restaurantId, id))
    .orderBy(asc(s.combos.name))
  if (!publicView) return { menu: list, combos: all }
  const menu = list.filter((i) => i.available && i.active)
  return {
    menu,
    combos: all
      .filter((c) => availableCombo(c, menu))
      .map((c) => ({
        ...c,
        groups: c.groups.map((g) => ({
          ...g,
          options: g.options.filter((i) => menu.some((d) => d.id === i.id)),
        })),
      })),
  }
}
export const signupSchema = z.object({ name, email, password, restaurant: name, city: name })
export async function createOrg(input: z.infer<typeof signupSchema>) {
  const hash = await encode(input.password)
  return db.transaction(async (tx) => {
    const [org] = await tx.insert(s.orgs).values({ name: input.restaurant }).returning()
    const shop = await createRestaurant(tx, org.id, input.restaurant, input.city)
    const [user] = await tx
      .insert(s.users)
      .values({ orgId: org.id, name: input.name, email: input.email, role: 'owner', hash })
      .returning()
    return { userId: user.id, restaurantId: shop.id }
  })
}
export async function findShop(conn: Conn, id: string, lock = false) {
  const q = conn
    .select(getTableColumns(s.restaurants))
    .from(s.restaurants)
    .innerJoin(s.orgs, eq(s.orgs.id, s.restaurants.orgId))
    .where(and(eq(s.restaurants.id, id), eq(s.orgs.active, true)))
  return (
    (await (lock ? q.for('update', { of: s.restaurants }) : q))[0] ?? reject('Restaurant not found.', 404)
  )
}
export const publicRestaurant = ({
  id,
  name,
  city,
  tables,
  open,
  rewardEvery,
  rewardOn,
  visitMinimum,
  redeemMinimum,
  giftDays,
}: typeof s.restaurants.$inferSelect) => ({
  id,
  name,
  city,
  tables,
  open,
  rewardEvery,
  rewardOn,
  visitMinimum,
  redeemMinimum,
  giftDays,
})
export const mobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[ +()-]/g, '').replace(/^91(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$|^$/, 'Enter a valid Indian mobile number.'))
export const orderInput = z.object({
  requestId: anyId,
  expectedTotal: z.int().nonnegative().optional(),
  phone: mobile,
  name: name.optional(),
  dob: z.iso
    .date()
    .refine((d) => d >= '1900-01-01' && d <= istDate(), 'Check the birth date.')
    .optional(),
  redeem: z.boolean().default(false),
  table: z.int().min(1).max(500),
  note: z.string().trim().max(240).default(''),
  items: z
    .array(
      z.object({ id: anyId, qty: z.int().min(1).max(50), picks: z.array(z.array(anyId).max(12)).max(12) }),
    )
    .min(1)
    .max(80),
})
// A redemption on an open ticket is a kitchen addition with no new paid lines.
export const additionInput = orderInput
  .extend({ phone: mobile.default(''), items: orderInput.shape.items.element.array().max(80).default([]) })
  .refine((x) => x.items.length > 0 || x.redeem, 'Choose a dish or redeem a gift.')
export async function visitCount(tx: Conn, restaurantId: string, customerId: string) {
  const [row] = await tx
    .select({ value: count() })
    .from(s.orders)
    .where(
      and(
        eq(s.orders.restaurantId, restaurantId),
        eq(s.orders.customerId, customerId),
        sql`${s.orders.visit} is not null`,
      ),
    )
  return row.value
}
export async function placeOrder(
  restaurantId: string,
  input: z.infer<typeof orderInput>,
  device: string | null,
  actor: string,
  appendId?: string,
) {
  return db.transaction(async (tx) => {
    const shop = await findShop(tx, restaurantId, true)
    const [existing] = await tx
      .select()
      .from(s.orders)
      .where(
        and(
          eq(s.orders.restaurantId, restaurantId),
          appendId ? eq(s.orders.id, appendId) : eq(s.orders.requestId, input.requestId),
        ),
      )
      .for('update')
    if (existing && !appendId) {
      if (existing.device !== device) reject('Duplicate order key.', 409)
      return existing.id
    }
    if (appendId && !existing) reject('Ticket not found.', 404)
    if (!shop.open || input.table > shop.tables) reject('This table is unavailable.')
    const { menu, combos } = await getMenu(tx, restaurantId, true)
    const round = existing ? existing.additions.length + 1 : 0
    const added = input.items.map((item) => {
      try {
        return { ...selectionLine(item, menu, combos), round }
      } catch (err) {
        return reject((err as Error).message)
      }
    })
    let customer = input.phone
      ? (
          await tx
            .select()
            .from(s.customers)
            .where(and(eq(s.customers.restaurantId, restaurantId), eq(s.customers.phone, input.phone)))
        )[0]
      : undefined
    if (existing) {
      customer = existing.customerId
        ? (
            await tx
              .select()
              .from(s.customers)
              .where(
                and(eq(s.customers.id, existing.customerId), eq(s.customers.restaurantId, restaurantId)),
              )
          )[0]
        : undefined
      if (device && existing.device !== device && !(customer && trusted(customer, device)))
        reject('Ticket not found.', 404)
      if (existing.additions.includes(input.requestId)) return existing.id
      if (!['New', 'Preparing', 'Ready'].includes(existing.stage))
        reject('This order has already been served or closed.', 409)
      if (existing.table !== input.table || existing.lines.length + input.items.length > 200 || round > 30)
        reject('Check the table or start a separate ticket.')
    } else {
      if (device && !input.phone) reject('Enter a phone number.')
      if (!input.phone && (input.name || input.dob))
        reject('Enter a phone number to save customer details.')
      if (input.phone) {
        const details = { name: input.name, dob: input.dob }
        if (!customer) {
          ;[customer] = await tx
            .insert(s.customers)
            .values({ restaurantId, phone: input.phone, ...details, firstDevice: device })
            .returning()
        } else if ((!device || trusted(customer, device)) && (input.name || input.dob)) {
          await tx.update(s.customers).set(details).where(eq(s.customers.id, customer.id))
        }
        const [pending] = await tx
          .select({ id: s.orders.id })
          .from(s.orders)
          .where(
            and(
              eq(s.orders.restaurantId, restaurantId),
              eq(s.orders.customerId, customer.id),
              sql`${s.orders.stage} NOT IN ('Cancelled','Completed')`,
            ),
          )
        if (pending) reject('A visit is still open. Add items from Orders or settle it first.', 409)
      }
    }
    const previous = existing?.lines ?? []
    const deals = existing?.deals ?? todaysDeals(await listOffers(tx, restaurantId))
    const { total, bonus, discount, promotion } = priceTicket(
      [...previous.filter((l) => l.price > 0), ...added],
      deals,
      menu,
      previous,
      round,
    )
    if (input.expectedTotal !== undefined && input.expectedTotal !== total)
      reject('Prices have changed. Review your total before ordering.', 409)
    let reward = existing?.reward ?? null,
      giftId = existing?.giftId ?? null
    const more: Line[] = [...added, ...bonus]
    if (input.redeem && reward) reject('This order already has a gift.', 409)
    if (input.redeem) {
      if (
        !customer ||
        !shop.rewardOn ||
        total < shop.redeemMinimum ||
        (device && !trusted(customer, device))
      )
        reject('Check your gift, mobile number and redemption minimum.', 409)
      const gift = (await availableGifts(tx, restaurantId, customer.id))[0]
      if (!gift) reject('No unexpired gift is available.', 409)
      const options = menu.filter((m) => shop.rewardItems.includes(m.id))
      if (!options.length) reject('No gift dishes available. Save the gift for later.', 409)
      const dish = options[randomInt(options.length)]
      reward = dish.name
      giftId = gift.id
      await tx.update(s.gifts).set({ used: true }).where(eq(s.gifts.id, gift.id))
      more.push({
        id: dish.id,
        price: 0,
        qty: 1,
        name: dish.name,
        photo: dish.photo,
        choices: ['Surprise box · free'],
        gift: true,
        round,
      })
    }
    const number =
      existing?.number ??
      ((
        await tx
          .select({ n: s.orders.number })
          .from(s.orders)
          .where(eq(s.orders.restaurantId, restaurantId))
          .orderBy(desc(s.orders.number))
          .limit(1)
      )[0]?.n ?? 1000) + 1
    const deductions = await consume(tx, restaurantId, more, number)
    const common = {
      lines: [...previous, ...more],
      total,
      discount,
      promotion,
      reward,
      giftId,
      usage: mergeUsage([...(existing?.usage ?? []), ...deductions]),
    }
    if (existing) {
      await tx
        .update(s.orders)
        .set({
          ...common,
          stage: existing.stage === 'Ready' ? 'Preparing' : existing.stage,
          note: [existing.note, input.note].filter(Boolean).join(' · '),
          additions: [...existing.additions, input.requestId],
        })
        .where(eq(s.orders.id, existing.id))
      await tx.insert(s.audit).values({ restaurantId, by: actor, action: 'Added items to #' + number })
      return existing.id
    }
    const [order] = await tx
      .insert(s.orders)
      .values({
        ...common,
        restaurantId,
        device,
        requestId: input.requestId,
        customerId: customer?.id,
        note: input.note,
        number,
        table: input.table,
        deals,
        visitMinimum: shop.visitMinimum,
      })
      .returning()
    await tx.insert(s.audit).values({ restaurantId, by: actor, action: 'Placed #' + number })
    return order.id
  })
}

export function trusted(c: typeof s.customers.$inferSelect, device: string) {
  return (
    c.firstDevice === device || !!(c.linkedDevice === device && c.linkedUntil && c.linkedUntil > new Date())
  )
}
export async function listOffers(conn: Conn, id: string) {
  return conn
    .select({ id: s.offers.id, name: s.offers.name, rule: s.offers.rule, active: s.offers.active })
    .from(s.offers)
    .where(eq(s.offers.restaurantId, id))
    .orderBy(asc(s.offers.created), asc(s.offers.id))
}
export async function availableGifts(conn: Conn, id: string, customerId?: string) {
  return conn
    .select({ id: s.gifts.id, customerId: s.gifts.customerId, expires: s.gifts.expires })
    .from(s.gifts)
    .where(
      and(
        eq(s.gifts.restaurantId, id),
        customerId ? eq(s.gifts.customerId, customerId) : undefined,
        eq(s.gifts.used, false),
        sql`${s.gifts.expires}>now()`,
      ),
    )
    .orderBy(asc(s.gifts.expires))
}

export async function move(tx: Tx, id: string, supplyId: string, change: number, reason: string) {
  const [item] = await tx
    .update(s.supplies)
    .set({ stock: sql`${s.supplies.stock}+${change}` })
    .where(
      and(
        eq(s.supplies.restaurantId, id),
        eq(s.supplies.id, supplyId),
        sql`${s.supplies.stock}::bigint+${change} BETWEEN 0 AND 2147483647`,
      ),
    )
    .returning()
  if (!item) reject('Insufficient stock or invalid quantity. Check the ingredients.', 409)
  await tx.insert(s.ledger).values({ restaurantId: id, supplyId, change, reason })
}
function mergeUsage(parts: RecipePart[]) {
  const quantities = new Map<string, number>()
  for (const { id, qty } of parts) quantities.set(id, (quantities.get(id) ?? 0) + qty)
  return [...quantities].sort(([a], [b]) => a.localeCompare(b)).map(([id, qty]) => ({ id, qty }))
}
async function consume(tx: Tx, id: string, lines: Line[], number: number) {
  const recipes = await tx
    .select({ id: s.menu.productId, recipe: s.menu.recipe })
    .from(s.menu)
    .where(and(eq(s.menu.restaurantId, id), eq(s.menu.track, true)))
  const map = new Map(recipes.map((d) => [d.id, d.recipe]))
  const usage = mergeUsage(
    lines.flatMap((l) =>
      (l.parts ?? [l.id]).flatMap((product) =>
        (map.get(product) ?? []).map((p) => ({ id: p.id, qty: p.qty * l.qty })),
      ),
    ),
  )
  for (const p of usage) await move(tx, id, p.id, -p.qty, 'Order #' + number)
  return usage
}

export function kitchenProjection(o: typeof s.orders.$inferSelect) {
  return {
    id: o.id,
    number: o.number,
    table: o.table,
    stage: o.stage,
    note: o.note,
    created: o.created,
    lines: o.lines.map(({ name, qty, choices, round }) => ({ name, qty, choices, round })),
  }
}
