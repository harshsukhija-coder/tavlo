import { eq, and } from 'drizzle-orm'
import { writeFileSync, existsSync } from 'node:fs'
import { db, pool } from './db'
import * as s from './schema'
import { productLibrary } from './catalogue'
import { createRestaurant, encode, key } from './service'
async function seed() {
  const creds: string[] = []
  const demo = process.env.TAVLO_SEED_DEMO === 'yes'
  if (!demo && !process.env.TAVLO_ROOT_PASSWORD)
    throw Error('Set TAVLO_ROOT_PASSWORD or explicitly enable TAVLO_SEED_DEMO=yes.')
  await db.transaction(async (tx) => {
    const entries = productLibrary()
    await tx.insert(s.products).values(entries).onConflictDoNothing()
    if ((await tx.select().from(s.orgs).where(eq(s.orgs.kind, 'root'))).length) return
    if (demo && existsSync('.env.accounts')) throw Error('Choose a fresh credentials destination first.')
    async function account(
      orgId: string,
      restaurantId: string | null,
      role: 'owner' | 'kitchen' | 'buyer' | 'cashier',
      label: string,
      email: string,
      password = key().slice(0, 18),
    ) {
      if (password.length < 10) throw Error('Use at least 10 characters.')
      await tx
        .insert(s.users)
        .values({ orgId, restaurantId, role, name: label, email, hash: await encode(password) })
      if (demo) creds.push(label + ' · ' + email + ' · ' + password)
    }
    const [root] = await tx.insert(s.orgs).values({ kind: 'root', name: 'Tavlo' }).returning()
    await account(
      root.id,
      null,
      'owner',
      'Platform admin',
      process.env.TAVLO_ROOT_EMAIL || 'root@tavlo.test',
      process.env.TAVLO_ROOT_PASSWORD,
    )
    if (!demo) return
    const catalog = await tx.select().from(s.products)
    const product = (photo: number) => catalog.find((d) => d.photo === photo)!.id
    for (const [name, city, tag] of [
      ['Spice Garden', 'Bengaluru', 'spice'],
      ['Chai & Co.', 'Mumbai', 'chai'],
    ]) {
      const [org] = await tx.insert(s.orgs).values({ name }).returning()
      const shop = await createRestaurant(tx, org.id, name, city)
      await account(org.id, null, 'owner', name + ' owner', tag + '@tavlo.test')
      if (tag === 'spice') {
        for (const role of ['kitchen', 'cashier', 'buyer'] as const)
          await account(org.id, shop.id, role, 'Spice Garden ' + role, role + '@tavlo.test')
        await tx.insert(s.combos).values({
          restaurantId: shop.id,
          name: 'Garden lunch for two',
          description: 'Two mains, garlic naan and a drink to share.',
          price: 69900,
          groups: [
            {
              name: 'Mains',
              min: 2,
              max: 2,
              options: [
                { id: product(0), extra: 5000 },
                { id: product(10), extra: 0 },
                { id: product(5), extra: 0 },
              ],
            },
            { name: 'Bread', min: 1, max: 1, options: [{ id: product(3), extra: 0 }] },
            {
              name: 'Drink',
              min: 1,
              max: 1,
              options: [
                { id: product(4), extra: 0 },
                { id: product(12), extra: 0 },
              ],
            },
          ],
        })
      } else
        for (const p of catalog.filter((d) => d.diet !== 'Veg' || [2, 5, 10, 11].includes(d.photo!)))
          await tx.delete(s.menu).where(and(eq(s.menu.restaurantId, shop.id), eq(s.menu.productId, p.id)))
      await tx.insert(s.suppliers).values({ restaurantId: shop.id, name: 'Fresh Fields', contact: '' })
      await tx.insert(s.supplies).values(
        ['Basmati rice', 'Paneer', 'Onions'].map((name) => ({
          name,
          restaurantId: shop.id,
          unit: 'kg',
          minimum: 4,
        })),
      )
    }
  })
  if (creds.length) writeFileSync('.env.accounts', creds.join('\n') + '\n', { mode: 0o600, flag: 'wx' })
  console.log('Catalogue and organizations ready.')
}
seed().finally(() => pool.end())
