import { and, eq, asc, desc, sql, count, getTableColumns } from 'drizzle-orm'
import { randomBytes, scrypt, timingSafeEqual, createHash, randomInt } from 'node:crypto'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { db, type Tx } from './db'
import * as s from './schema'
import { selectionLine, availableCombo } from '../src/live/types'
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
export async function getMenu(conn: Conn, id: string, publicView = false) {
  const list = await conn
    .select({ ...getTableColumns(s.products), price: s.menu.price, available: s.menu.available })
    .from(s.menu)
    .innerJoin(s.products, eq(s.menu.productId, s.products.id))
    .where(eq(s.menu.restaurantId, id))
    .orderBy(asc(s.products.name))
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
}: typeof s.restaurants.$inferSelect) => ({ id, name, city, tables, open, rewardEvery, rewardOn })
export const orderInput = z.object({
  requestId: anyId,
  expectedTotal: z.int().nonnegative().optional(),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[ +()-]/g, '').replace(/^91(?=\d{10}$)/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$|^$/, 'Enter a valid Indian mobile number.')),
  table: z.int().min(1).max(500),
  note: z.string().trim().max(240).default(''),
  items: z
    .array(
      z.object({ id: anyId, qty: z.int().min(1).max(50), picks: z.array(z.array(anyId).max(12)).max(12) }),
    )
    .min(1)
    .max(80),
})
export async function visitCount(tx: Conn, restaurantId: string, customerId: string) {
  const [row] = await tx
    .select({ value: count() })
    .from(s.orders)
    .where(
      and(
        eq(s.orders.restaurantId, restaurantId),
        eq(s.orders.customerId, customerId),
        eq(s.orders.stage, 'Completed'),
      ),
    )
  return row.value
}
export async function placeOrder(
  restaurantId: string,
  input: z.infer<typeof orderInput>,
  device: string | null,
  actor: string,
) {
  return db.transaction(async (tx) => {
    // Serialize numbering, visit eligibility and duplicate submissions for this restaurant.
    const shop = await findShop(tx, restaurantId, true)
    const [existing] = await tx
      .select()
      .from(s.orders)
      .where(and(eq(s.orders.restaurantId, restaurantId), eq(s.orders.requestId, input.requestId)))
    if (existing) {
      if (existing.device !== device) reject('Duplicate order key.', 409)
      return existing.id
    }
    if (device && !input.phone) reject('Enter a phone number.')
    if (!shop.open || input.table > shop.tables) reject('This table is unavailable.')
    const { menu, combos } = await getMenu(tx, restaurantId, true)
    const lines = input.items.map((item) => {
      try {
        return selectionLine(item, menu, combos)
      } catch (e) {
        return reject((e as Error).message)
      }
    })
    const total = lines.reduce((n, l) => n + l.qty * l.price, 0)
    if (input.expectedTotal !== undefined && input.expectedTotal !== total)
      reject('Prices have changed. Review your total before ordering.', 409)
    let customerId: string | undefined, reward: string | undefined
    if (input.phone) {
      const [customer] = await tx
        .insert(s.customers)
        .values({ restaurantId, phone: input.phone })
        .onConflictDoUpdate({
          target: [s.customers.restaurantId, s.customers.phone],
          set: { phone: input.phone },
        })
        .returning()
      customerId = customer.id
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
      if (pending) reject('A visit is still open. Please settle it before starting another.', 409)
      const visits = await visitCount(tx, restaurantId, customer.id)
      if (shop.rewardOn && (visits + 1) % shop.rewardEvery === 0) {
        const options = menu.filter((m) => shop.rewardItems.includes(m.id))
        if (!options.length) reject('Your surprise is due. Ask the team to make a reward available.', 409)
        const dish = options[randomInt(options.length)]
        reward = dish.name
        lines.push({
          id: dish.id,
          price: 0,
          qty: 1,
          name: dish.name,
          photo: dish.photo,
          choices: ['Surprise box · free'],
        })
      }
    }
    const [prev] = await tx
      .select({ n: s.orders.number })
      .from(s.orders)
      .where(eq(s.orders.restaurantId, restaurantId))
      .orderBy(desc(s.orders.number))
      .limit(1)
    const number = (prev?.n ?? 1000) + 1
    const [order] = await tx
      .insert(s.orders)
      .values({
        restaurantId,
        device,
        requestId: input.requestId,
        customerId,
        note: input.note,
        number,
        table: input.table,
        lines,
        total,
        reward,
      })
      .returning()
    await tx.insert(s.audit).values({ restaurantId, by: actor, action: 'Placed #' + number })
    return order.id
  })
}
export function kitchenProjection(o: typeof s.orders.$inferSelect) {
  return {
    id: o.id,
    number: o.number,
    table: o.table,
    stage: o.stage,
    note: o.note,
    created: o.created,
    lines: o.lines.map(({ name, qty, choices }) => ({ name, qty, choices })),
  }
}
