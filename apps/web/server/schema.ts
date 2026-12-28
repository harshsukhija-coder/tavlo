import {
  pgTable,
  pgEnum,
  text,
  integer,
  timestamp,
  uuid,
  boolean,
  jsonb,
  unique,
  bigint,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import type { Group, Line, PurchaseLine, RecipePart, Deal } from '../src/live/types'
const id = () => uuid('id').defaultRandom().primaryKey()
const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
export const organizationKind = pgEnum('organization_kind', ['root', 'general'])
export const role = pgEnum('staff_role', ['owner', 'manager', 'cashier', 'kitchen', 'buyer'])
export const orgs = pgTable(
  'organizations',
  {
    id: id(),
    kind: organizationKind('kind').notNull().default('general'),
    name: text('name').notNull(),
    active: boolean('active').default(true).notNull(),
    created: created(),
  },
  (t) => [
    uniqueIndex('single_root')
      .on(t.kind)
      .where(sql`kind = 'root'`),
  ],
).enableRLS()
const org = () =>
  uuid('org_id')
    .notNull()
    .references(() => orgs.id)
export const restaurants = pgTable('restaurants', {
  id: id(),
  orgId: org(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  tables: integer('table_count').notNull().default(12),
  open: boolean('open').notNull().default(true),
  rewardEvery: integer('reward_every').notNull().default(8),
  rewardItems: jsonb('reward_items').$type<string[]>().notNull().default([]),
  visitMinimum: integer('visit_minimum').notNull().default(0),
  redeemMinimum: integer('redeem_minimum').notNull().default(0),
  giftDays: integer('gift_days').notNull().default(30),
  rewardOn: boolean('reward_on').notNull().default(true),
  created: created(),
}).enableRLS()
const shop = () =>
  uuid('restaurant_id')
    .references(() => restaurants.id)
    .notNull()
export const users = pgTable('users', {
  id: id(),
  orgId: org(),
  restaurantId: uuid('restaurant_id').references(() => restaurants.id),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  hash: text('password_hash').notNull(),
  role: role('role').notNull(),
  active: boolean('active').default(true).notNull(),
  created: created(),
}).enableRLS()
export const sessions = pgTable('sessions', {
  key: text('token_hash').primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
}).enableRLS()
export const products = pgTable('products', {
  id: id(),
  name: text('name').notNull().unique(),
  category: text('category').notNull(),
  diet: text('diet').notNull(),
  description: text('description').notNull().default(''),
  photo: integer('photo'),
  price: integer('suggested_price').notNull(),
  starter: boolean('starter').default(true).notNull(),
  active: boolean('active').notNull().default(true),
}).enableRLS()
export const menu = pgTable(
  'menu_items',
  {
    restaurantId: shop(),
    localName: text('local_name'),
    localDescription: text('local_description'),
    localPhoto: integer('local_photo'),
    track: boolean('track').notNull().default(false),
    recipe: jsonb('recipe').$type<RecipePart[]>().notNull().default([]),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    price: integer('price').notNull(),
    available: boolean('available').notNull().default(true),
  },
  (t) => [unique().on(t.restaurantId, t.productId)],
).enableRLS()
export const combos = pgTable('combos', {
  id: id(),
  restaurantId: shop(),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  description: text('description').notNull(),
  available: boolean('available').notNull().default(true),
  groups: jsonb('groups').$type<Group[]>().notNull(),
}).enableRLS()
export const customers = pgTable(
  'customers',
  {
    id: id(),
    restaurantId: shop(),
    phone: text('phone').notNull(),
    name: text('name'),
    dob: text('dob'),
    firstDevice: text('first_device'),
    codeHash: text('code_hash'),
    codeUntil: timestamp('code_until', { withTimezone: true }),
    linkedDevice: text('linked_device'),
    linkedUntil: timestamp('linked_until', { withTimezone: true }),
    created: created(),
  },
  (t) => [unique().on(t.restaurantId, t.phone)],
).enableRLS()
export const offers = pgTable(
  'offers',
  {
    id: id(),
    restaurantId: shop(),
    name: text('name').notNull(),
    active: boolean('active').notNull().default(true),
    rule: jsonb('rule').$type<Deal>().notNull(),
    created: created(),
  },
  (t) => [index('offers_shop').on(t.restaurantId)],
).enableRLS()
export const gifts = pgTable(
  'gifts',
  {
    id: id(),
    restaurantId: shop(),
    customerId: uuid('customer_id')
      .references(() => customers.id)
      .notNull(),
    earned: integer('earned').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
    used: boolean('used').notNull().default(false),
    created: created(),
  },
  (t) => [unique().on(t.restaurantId, t.customerId, t.earned)],
).enableRLS()
export const orders = pgTable(
  'orders',
  {
    id: id(),
    requestId: uuid('request_id').notNull(),
    restaurantId: shop(),
    number: integer('number').notNull(),
    table: integer('table_no').notNull(),
    customerId: uuid('customer_id').references(() => customers.id),
    device: text('guest_device'),
    note: text('note').notNull(),
    lines: jsonb('lines').$type<Line[]>().notNull(),
    total: bigint('total', { mode: 'number' }).notNull(),
    stage: text('stage').notNull().default('New'),
    payment: text('payment'),
    reason: text('cancel_reason'),
    reward: text('reward'),
    giftId: uuid('gift_id').references(() => gifts.id),
    discount: bigint('discount', { mode: 'number' }).notNull().default(0),
    promotion: text('promotion'),
    visitMinimum: integer('visit_minimum').notNull().default(0),
    deals: jsonb('deals').$type<{ id: string; name: string; rule: Deal }[]>().notNull().default([]),
    additions: jsonb('additions').$type<string[]>().notNull().default([]),
    usage: jsonb('usage').$type<RecipePart[]>().notNull().default([]),
    visit: integer('visit'),
    completed: timestamp('completed_at', { withTimezone: true }),
    created: created(),
  },
  (t) => [
    unique().on(t.restaurantId, t.requestId),
    unique().on(t.restaurantId, t.number),
    index('guest_visits').on(t.restaurantId, t.customerId, t.completed),
  ],
).enableRLS()
export const suppliers = pgTable('suppliers', {
  id: id(),
  restaurantId: shop(),
  name: text('name').notNull(),
  contact: text('contact').notNull(),
}).enableRLS()
export const supplies = pgTable(
  'supplies',
  {
    id: id(),
    restaurantId: shop(),
    name: text('name').notNull(),
    unit: text('unit').notNull(),
    minimum: integer('minimum').notNull(),
    stock: integer('stock').notNull().default(0),
  },
  (t) => [unique().on(t.restaurantId, t.name)],
).enableRLS()
export const purchases = pgTable(
  'purchase_orders',
  {
    id: id(),
    requestId: uuid('request_id').notNull(),
    restaurantId: shop(),
    supplierId: uuid('supplier_id')
      .references(() => suppliers.id)
      .notNull(),
    lines: jsonb('lines').$type<PurchaseLine[]>().notNull(),
    total: bigint('total', { mode: 'number' }).notNull(),
    status: text('status').notNull().default('Ordered'),
    reference: text('reference'),
    created: created(),
  },
  (t) => [unique().on(t.restaurantId, t.requestId)],
).enableRLS()
export const ledger = pgTable('stock_movements', {
  id: id(),
  restaurantId: shop(),
  supplyId: uuid('supply_id')
    .notNull()
    .references(() => supplies.id),
  change: integer('change').notNull(),
  reason: text('reason').notNull(),
  created: created(),
}).enableRLS()
export const audit = pgTable('activity', {
  id: id(),
  restaurantId: shop(),
  by: text('actor').notNull(),
  action: text('action').notNull(),
  created: created(),
}).enableRLS()

// The original sprite slots occupy 0 through 15. Uploaded photos keep their
// number when a product changes so historical order lines can still render it.
export const productPhotos = pgTable('product_photos', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity({ startWith: 16 }),
  localWebp: text('local_webp'),
  restaurantId: uuid('restaurant_id').references(() => restaurants.id),
  created: created(),
}).enableRLS()

export const requestLimits = pgTable(
  'request_limits',
  {
    bucket: text('bucket').primaryKey(),
    hits: integer('hits').notNull(),
    expires: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('limits_expiry').on(t.expires)],
).enableRLS()
