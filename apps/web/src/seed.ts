import {
  type Tenant,
  type Data,
  type Item,
  type Ticket,
  type Scope,
  channels,
  methods,
  dateKey,
  financialYear,
} from './model'
import { bill, standardTax, type Line } from './money'
export const tenants: Tenant[] = [
  {
    id: 'spice',
    name: 'Spice Garden',
    plan: 'Growth',
    status: 'Active',
    outlets: [
      { id: 'blr', name: 'Koramangala', city: 'Bengaluru' },
      { id: 'ind', name: 'Indiranagar', city: 'Bengaluru' },
      { id: 'hsr', name: 'HSR Layout', city: 'Bengaluru' },
    ],
  },
  {
    id: 'chai',
    name: 'Chai & Co.',
    plan: 'Starter',
    status: 'Trial',
    outlets: [{ id: 'mum', name: 'Bandra West', city: 'Mumbai' }],
  },
]
export const catalog = [
  'Butter Chicken',
  'Chicken Biryani',
  'Paneer Tikka',
  'Garlic Naan',
  'Virgin Mojito',
  'Dal Makhani',
  'Masala Dosa',
  'Tandoori Chicken',
  'Punjabi Samosa',
  'Chilli Chicken',
  'Paneer Butter Masala',
  'Gobi Manchurian',
  'Mango Lassi',
  'Masala Chai',
  'Gulab Jamun',
  'Brownie Sundae',
]
const prices = [360, 320, 260, 80, 150, 280, 160, 340, 110, 240, 290, 210, 140, 70, 120, 180]
const category = [
  'Main course',
  'Biryani',
  'Starters',
  'Breads',
  'Drinks',
  'Main course',
  'Breakfast',
  'Starters',
  'Starters',
  'Starters',
  'Main course',
  'Starters',
  'Drinks',
  'Drinks',
  'Desserts',
  'Desserts',
]
const people = [
  'Aarav Sharma',
  'Priya Nair',
  'Karan Malhotra',
  'Isha Rao',
  'Aditya Kapoor',
  'Meera Singh',
  'Vikas Kumar',
  'Sana Khan',
  'Neha Jain',
  'Ananya Roy',
  'Arjun Desai',
  'Riya Patel',
]
export function lineOf(m: Item, qty = 1): Line {
  return {
    id: m.id,
    name: m.name,
    price: m.price,
    qty,
    category: m.category,
    station: m.station,
    photo: m.photo,
    ...(m.recipe && { recipe: m.recipe }),
  }
}
export function sampleMenu(cafe = false): Item[] {
  return catalog
    .map((name, i) => ({
      id: 'm' + i,
      name,
      category: category[i],
      price: prices[i] * 100,
      available: true,
      photo: i,
      code: String(101 + i),
      veg: [0, 1, 7, 9].includes(i) ? 'Non-veg' : i === 15 ? 'Egg' : 'Veg',
      favorite: i < 5,
      station:
        category[i] === 'Drinks' ? 'Bar' : category[i] === 'Starters' || i === 3 ? 'Tandoor' : 'Kitchen',
      allergens: [0, 2, 3, 5, 10, 12, 13, 14, 15].includes(i) ? 'Dairy' : '',
      recipe: [0, 1, 7, 9].includes(i)
        ? ({ chicken: 180 } as Record<string, number>)
        : i === 2 || i === 10
          ? ({ paneer: 120 } as Record<string, number>)
          : undefined,
      ...(i < 3 && { variant: 'Large', extra: 'Extra raita', extraPrice: 4000 }),
    }))
    .filter((_, i) => !cafe || [3, 4, 6, 8, 12, 13, 14, 15].includes(i))
}
export function seed(scope: Scope, demo = true, sample = true): Data {
  const cafe = scope.org_id === 'chai'
  const menu = sample ? sampleMenu(cafe) : []
  const day = dateKey()
  const midnight = new Date(day + 'T00:00:00+05:30').getTime()
  const key = scope.outlet_id
  const series = key.toUpperCase().slice(0, 5)
  const d: Data = {
    ...scope,
    version: 0,
    menu,
    orders: [],
    tables: Array.from({ length: 16 }, (_, i) => ({
      name: 'T' + String(i + 1).padStart(2, '0'),
      seats: [2, 4, 4, 6][i % 4],
      area: i >= 10 ? 'Terrace' : 'Main hall',
    })),
    bookings: [],
    customers: [],
    staff: [{ id: 'owner', role: 'Owner', name: 'Aarav Mehta', present: true, phone: '' }],
    stock: [],
    materials: sample
      ? [
          { id: 'chicken', name: 'Chicken', min: 3000, unit: 'g', price: 24 },
          { id: 'paneer', name: 'Paneer', min: 2000, unit: 'g', price: 32 },
          { id: 'rice', name: 'Basmati rice', min: 5000, unit: 'g', price: 14 },
          { id: 'milk', name: 'Whole milk', min: 5000, unit: 'ml', price: 6 },
          { id: 'oil', name: 'Cooking oil', min: 2000, unit: 'ml', price: 15 },
          { id: 'onion', name: 'Onion', min: 2000, unit: 'g', price: 4 },
        ]
      : [],
    purchases: [],
    vendors: [],
    campaigns: [],
    audit: [],
    day: { open: true, since: midnight, opening: demo ? 200000 : 0, events: [], closes: [] },
    settings: {
      tax: standardTax,
      gstin: '',
      fssai: '',
      sac: '996331',
      series,
      printer: '80 mm',
      sound: false,
      address: '',
    },
    support: [],
  }
  if (!demo) return d
  d.customers = people.map((name, i) => ({
    id: 'p' + i,
    name,
    phone: '',
    address: '',
    consent: i % 3 === 0,
    points: 0,
  }))
  d.staff.push(
    { id: 'c1', role: 'Cashier', name: 'Anita Reddy', present: true, phone: '' },
    { id: 'k1', role: 'Kitchen staff', name: 'Kabir Das', present: true, phone: '' },
    { id: 'c2', role: 'Captain', name: 'Sahil Shah', present: false, phone: '' },
  )
  d.vendors = [
    { id: '1', name: 'Fresh Fields', phone: '' },
    { id: '2', name: 'Metro Wholesale', phone: '' },
  ]
  d.stock = d.materials.map((m, i) => ({
    ...scope,
    id: m.id,
    material: m.id,
    change: [4800, 1650, 8500, 7100, 1200, 3200][i],
    reason: 'Stock count',
    time: midnight,
  }))
  let seq = 0
  const idx = ['blr', 'ind', 'hsr', 'mum'].indexOf(key)
  const pick = (i: number) => menu[i % menu.length]
  const counts = [
    [2, 4, 3, 6, 11, 17, 12, 8, 5, 7, 10, 14, 20, 14, 9],
    [1, 2, 5, 4, 7, 10, 9, 5, 6, 4, 8, 11, 13, 11, 8],
  ]
  for (let back = 6; back >= 0; back--) {
    const dayStart = midnight - back * 86400000
    const date = dateKey(dayStart)
    const base = counts[back % 2]
    base.forEach((count, h) => {
      const n = Math.max(1, Math.round(count * (back > 1 ? 0.3 : 1) * (1 - idx * 0.18)))
      for (let j = 0; j < n; j++) {
        seq++
        const time = dayStart + ((8 + h) * 60 + Math.floor((j * 58) / n)) * 60000
        const pattern = [
          0, 1, 2, 3, 4, 0, 5, 6, 1, 7, 8, 9, 2, 10, 11, 12, 0, 13, 14, 15, 1, 2, 3, 0, 1, 2, 3, 4, 5, 4,
        ]
        const lines = [lineOf(pick(pattern[(seq * 7) % 30]))]
        if (seq % 3 !== 1) lines.push(lineOf(pick([0, 1, 2, 3, 0, 4, 1, 5, 0, 2, 3][seq % 11])))
        const totals = bill(lines, standardTax)
        const type = channels[[0, 1, 0, 2, 0, 3, 1][seq % 7]]
        const customer = seq % 4 ? 'p' + (seq % 12) : ''
        const t: Ticket = {
          ...scope,
          id: 'seed' + seq,
          no: 1000 + seq,
          day: date,
          staff: seq % 3 ? 'Anita Reddy' : 'Aarav Mehta',
          time,
          type,
          table: type === 'Dine-in' ? d.tables[seq % 16].name : '',
          customer,
          lines,
          stage: 'Served',
          tax: standardTax,
          discount: 0,
          totals,
          settled: time,
          payments: [{ mode: methods[seq % 4], amount: totals.total }],
          invoice:
            series + '-' + String(financialYear(date)).slice(-2) + '-' + String(seq).padStart(5, '0'),
        }
        if (customer) d.customers[seq % 12].points += Math.floor(totals.total / 10000)
        d.orders.unshift(t)
      }
    })
  }
  const open: Ticket['stage'][] = [
    'Preparing',
    'Ready',
    'New',
    'Preparing',
    'On hold',
    'Ready',
    'Preparing',
    'New',
  ]
  open
    .slice(0, 8 - idx)
    .reverse()
    .forEach((stage, i) => {
      const type = channels[[0, 0, 2, 0, 1, 0, 3, 0][i]]
      const time = Date.now() - (16 - i * 2) * 60000
      d.orders.unshift({
        ...scope,
        id: 'open' + i,
        no: 1000 + ++seq,
        time,
        day,
        staff: 'Anita Reddy',
        type,
        table: type === 'Dine-in' ? d.tables[[0, 7, 3, 1, 8, 6, 2, 3][i]].name : '',
        lines: [lineOf(pick(i), 2), lineOf(pick(i + 3))],
        stage,
        customer: '',
        tax: standardTax,
        discount: 0,
      })
    })
  return d
}
