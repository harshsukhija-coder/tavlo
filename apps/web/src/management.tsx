import { useState } from 'react'
import { ArrowRight, CalendarDays, Download, Edit3, Plus, Printer, QrCode, Upload } from 'lucide-react'
import {
  type Data,
  type Item,
  type Employee,
  type Person,
  type Ticket,
  quantity,
  movement,
  uid,
  dateLabel,
  clock,
  amount,
  byItem,
  methods,
  isSale,
  revenue,
  dateKey,
  storageKey,
} from './model'
import { paise, money } from './money'
import { roles, type Role } from './routes'
import { catalog, seed } from './seed'
import {
  Modal,
  Form,
  field,
  Input,
  Toggle,
  Select,
  Grid,
  Heading,
  Photo,
  Find,
  Tabs,
  Options,
  Pill,
  useApp,
} from './ui'
import { filterDay, Recent } from './dashboard'
import { spreadsheet, menuColumns, importMenu } from './sheets'
export function MenuPage() {
  const { data, write, notify, tenant, outlet } = useApp()
  const [q, set] = useState(''),
    [category, filter] = useState('All items'),
    [modal, show] = useState(''),
    [edit, pick] = useState<Item>(),
    [url, qr] = useState(''),
    [table, choose] = useState('')
  const items = data.menu.filter(
    (i) =>
      (i.category === category || category === 'All items') &&
      (i.name + ' ' + i.code).toLowerCase().includes(q.toLowerCase()),
  )
  function close() {
    show('')
    pick(undefined)
  }
  const link =
    location.origin +
    '/training/guest?tenant=' +
    tenant.id +
    '&outlet=' +
    outlet.id +
    (table ? '&table=' + encodeURIComponent(table) : '')
  return (
    <>
      <Heading title="Menu">
        <button
          className="btn"
          onClick={() => {
            qr('')
            show('qr')
          }}
        >
          <QrCode size={16} />
          Guest menu
        </button>
        <button className="btn" onClick={() => show('import')}>
          <Upload size={16} />
          Import
        </button>
        <button
          className="btn"
          onClick={() =>
            spreadsheet(
              'menu',
              menuColumns,
              data.menu.map((i) => [i.code, i.name, i.category, i.price / 100, i.veg, i.station]),
            ).catch(() => notify('Export unavailable'))
          }
        >
          <Download size={16} />
          Excel
        </button>
        <button className="btn primary" onClick={() => show('edit')}>
          <Plus size={17} />
          Add item
        </button>
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <Find value={q} set={set} placeholder="Search items or codes" />
          <Select
            items={['All items', ...new Set(data.menu.map((i) => i.category))]}
            value={category}
            onChange={(e) => filter(e.target.value)}
          />
        </div>
        <Grid
          headers={['Menu item', 'Code', 'Category', 'Price', 'Availability', '']}
          rows={items.map((m) => [
            <div className="with-photo">
              <Photo i={m.photo} />
              <b>
                <i className={'veg ' + m.veg} />
                {m.name}
              </b>
            </div>,
            m.code,
            m.category,
            money(m.price),
            <button
              onClick={() =>
                write('Availability · ' + m.name, (d) => {
                  d.menu.find((i) => i.id === m.id)!.available = !m.available
                })
              }
            >
              <Pill>{m.available ? 'Available' : 'Unavailable'}</Pill>
            </button>,
            <button
              className="btn ml-auto"
              onClick={() => {
                pick(m)
                show('edit')
              }}
            >
              <Edit3 size={15} />
              Edit
            </button>,
          ])}
        />
      </section>
      {modal === 'qr' && (
        <Modal title="Guest ordering" close={close}>
          <div className="stack">
            <Select
              label="Table"
              value={table}
              onChange={(e) => {
                qr('')
                choose(e.target.value)
              }}
            >
              <option value="">General menu</option>
              {data.tables.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </Select>
            <p className="muted">
              Demo orders work in this browser only. A shared server is required for other devices.
            </p>
            {url ? (
              <img className="mx-auto" alt="Menu QR code" src={url} />
            ) : (
              <button
                className="btn"
                onClick={async () => qr(await (await import('qrcode')).toDataURL(link, { width: 240 }))}
              >
                Generate QR code
              </button>
            )}
            <a className="btn primary" href={link} target="_blank" rel="noreferrer">
              Open guest menu <ArrowRight size={16} />
            </a>
          </div>
        </Modal>
      )}
      {modal === 'import' && (
        <Modal title="Import menu" close={close}>
          <div className="stack">
            <p>
              Export your menu to get the XLSX template. Matching codes update existing items. Other codes
              add new items.
            </p>
            <input
              type="file"
              accept=".xlsx"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                try {
                  const incoming = await importMenu(file, data.menu)
                  if (
                    write('Menu import · ' + incoming.length, (d) => {
                      d.menu = [
                        ...d.menu.filter((i) => !incoming.some((m) => m.code === i.code)),
                        ...incoming,
                      ]
                    })
                  )
                    notify('Imported ' + incoming.length + ' items')
                } catch (err) {
                  notify((err as Error).message)
                }
                close()
              }}
            />
          </div>
        </Modal>
      )}
      {modal === 'edit' && (
        <Modal wide title={edit ? 'Edit item' : 'Add menu item'} close={close}>
          <Form
            save={(f) => {
              const code = field(f, 'code')
              if (data.menu.some((m) => m.code === code && m.id !== edit?.id))
                throw Error('Item code already in use.')
              const item: Item = {
                id: edit?.id || uid(),
                name: field(f, 'name'),
                price: paise(field(f, 'price')),
                code,
                category: field(f, 'category'),
                station: field(f, 'station'),
                available: f.has('available'),
                veg: field(f, 'diet'),
                allergens: field(f, 'allergens'),
                photo: field(f, 'photo') !== '' ? Number(field(f, 'photo')) : undefined,
                favorite: f.has('favorite'),
                variant: field(f, 'variant'),
                extra: field(f, 'extra'),
                extraPrice: paise(field(f, 'extraPrice') || '0'),
                deliveryPrice: field(f, 'delivery') ? paise(field(f, 'delivery')) : undefined,
                areaPrice: field(f, 'area') ? paise(field(f, 'area')) : undefined,
                recipe: Object.fromEntries(
                  data.materials.map((m) => [m.id, Number(field(f, m.id))]).filter((a) => a[1]),
                ),
              }
              if (
                write('Menu item · ' + item.name, (d) => {
                  if (edit) d.menu[d.menu.findIndex((i) => i.id === edit.id)] = item
                  else d.menu.push(item)
                })
              ) {
                filter('All items')
                close()
              }
            }}
          >
            <div className="pair">
              <Input name="name" label="Name" defaultValue={edit?.name} />
              <Input name="code" label="Short code / barcode" defaultValue={edit?.code} />
              <Input name="category" label="Category" list="categories" defaultValue={edit?.category} />
              <Input
                name="price"
                type="number"
                step=".01"
                min="0"
                label="Price (₹)"
                defaultValue={edit && edit.price / 100}
              />
              <Input
                name="delivery"
                type="number"
                step=".01"
                min="0"
                label="Online / delivery (₹)"
                required={false}
                defaultValue={edit?.deliveryPrice != null ? edit.deliveryPrice / 100 : ''}
              />
              <Input
                name="area"
                type="number"
                step=".01"
                min="0"
                label="Terrace price (₹)"
                required={false}
                defaultValue={edit?.areaPrice != null ? edit.areaPrice / 100 : ''}
              />
              <Select label="Diet" name="diet" items={['Veg', 'Non-veg', 'Egg']} defaultValue={edit?.veg} />
              <Input label="Kitchen station" name="station" defaultValue={edit?.station || 'Kitchen'} />
              <Select name="photo" label="Photo" defaultValue={edit?.photo ?? ''}>
                <option value="">None</option>
                {catalog.map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </Select>
              <Input name="allergens" label="Allergens" required={false} defaultValue={edit?.allergens} />
              <Toggle name="available" label="Available" defaultChecked={edit?.available ?? true} />
              <Toggle name="favorite" label="Favourite" defaultChecked={edit?.favorite} />
            </div>
            <datalist id="categories">
              {[...new Set(data.menu.map((m) => m.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            <details>
              <summary>Variants, add-ons and recipe</summary>
              <div className="pair mt-4">
                <Input
                  name="variant"
                  label="Larger variant (+50%)"
                  required={false}
                  defaultValue={edit?.variant}
                />
                <span />
                <Input name="extra" label="Add-on" required={false} defaultValue={edit?.extra} />
                <Input
                  label="Add-on price (₹)"
                  type="number"
                  min="0"
                  step=".01"
                  name="extraPrice"
                  required={false}
                  defaultValue={(edit?.extraPrice || 0) / 100}
                />
                {data.materials.map((m) => (
                  <Input
                    key={m.id}
                    label={m.name + ' (' + m.unit + ')'}
                    type="number"
                    min="0"
                    name={m.id}
                    required={false}
                    defaultValue={edit?.recipe?.[m.id]}
                  />
                ))}
              </div>
            </details>
          </Form>
        </Modal>
      )}
    </>
  )
}
export function Inventory({ purchases = false }: { purchases?: boolean }) {
  const { data, write } = useApp()
  const [tab, set] = useState(purchases ? 'Purchases' : 'Materials'),
    [action, show] = useState(''),
    [id, pick] = useState(''),
    [q, search] = useState('')
  const close = () => show('')
  const material = (id: string) => data.materials.find((a) => a.id === id)!
  const stock = material(id)
  const products = data.materials.filter((m) => m.name.toLowerCase().includes(q.toLowerCase()))
  const add =
    tab === 'Materials'
      ? 'Add material'
      : tab === 'Purchases'
        ? 'New purchase'
        : tab === 'Vendors'
          ? 'Add vendor'
          : ''
  const rows: Record<string, { headers: string[]; rows: React.ReactNode[][] }> = {
    Materials: {
      headers: ['Ingredient', 'In stock', 'Minimum', 'Suggested purchase', 'Status', ''],
      rows: products.map((m) => {
        const n = quantity(data, m.id)
        return [
          <b>{m.name}</b>,
          n + ' ' + m.unit,
          m.min + ' ' + m.unit,
          Math.max(0, 2 * m.min - n) + ' ' + m.unit,
          <Pill>{n <= m.min ? 'Low stock' : 'Available'}</Pill>,
          <button
            className="btn ml-auto"
            onClick={() => {
              pick(m.id)
              show('Adjust stock')
            }}
          >
            Adjust
          </button>,
        ]
      }),
    },
    Purchases: {
      headers: ['Vendor', 'Material', 'Quantity', 'Invoice total', 'Status', ''],
      rows: data.purchases.map((p) => [
        p.vendor,
        material(p.item).name,
        p.quantity + ' ' + material(p.item).unit,
        money(p.amount),
        <Pill>{p.status}</Pill>,
        p.status !== 'Returned' && (
          <button
            className="btn ml-auto"
            onClick={() => {
              pick(p.id)
              show(p.status === 'Received' ? 'Return goods' : 'Receive goods')
            }}
          >
            {p.status === 'Received' ? 'Return' : 'Receive'}
          </button>
        ),
      ]),
    },
    Vendors: {
      headers: ['Vendor', 'Phone', 'Purchase orders'],
      rows: data.vendors.map((v) => [
        v.name,
        v.phone,
        data.purchases.filter((p) => p.vendor === v.name).length,
      ]),
    },
    'Stock ledger': {
      headers: ['Date', 'Ingredient', 'Reason', 'Change'],
      rows: [...data.stock]
        .reverse()
        .map((s) => [
          dateLabel(s.time) + ' · ' + clock(s.time),
          material(s.material)?.name,
          s.reason,
          (s.change > 0 ? '+' : '') + s.change + ' ' + material(s.material)?.unit,
        ]),
    },
  }
  return (
    <>
      <Heading title="Inventory">
        {add && (
          <button className="btn primary" onClick={() => show(add)}>
            <Plus size={17} />
            {add}
          </button>
        )}
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <Tabs items={Object.keys(rows)} value={tab} set={set} />
          {tab === 'Materials' && <Find value={q} set={search} placeholder="Find ingredient" />}
        </div>
        <Grid {...rows[tab]} />
      </section>
      {action && (
        <Modal title={action} close={close}>
          <Form
            label={action}
            save={(f) => {
              const name = field(f, 'name'),
                n = Number(field(f, 'n')),
                kind = field(f, 'kind'),
                reason = field(f, 'reason')
              if (action === 'New purchase' && (!field(f, 'item') || !field(f, 'vendor')))
                throw Error('Add a material and a vendor first.')
              if (action === 'Adjust stock' && kind === 'Stock count' && n === quantity(data, id))
                throw Error('Count matches stock. No adjustment needed.')
              const ok = write(action + ' ' + name + ' ' + reason, (d) => {
                if (action === 'Add material') {
                  const item = {
                    id: uid(),
                    name,
                    unit: field(f, 'unit'),
                    min: Number(field(f, 'min')),
                    price: paise(field(f, 'price')),
                  }
                  d.materials.push(item)
                  if (n) movement(d, item.id, n, 'Opening count')
                } else if (action === 'Add vendor')
                  d.vendors.push({ id: uid(), name, phone: field(f, 'phone') })
                else if (action === 'Adjust stock')
                  movement(
                    d,
                    id,
                    kind === 'Stock count' ? n - quantity(d, id) : kind === 'Stock in' ? n : -n,
                    kind + ' · ' + reason,
                  )
                else if (action === 'New purchase')
                  d.purchases.unshift({
                    id: uid(),
                    vendor: field(f, 'vendor'),
                    item: field(f, 'item'),
                    quantity: n,
                    amount: paise(field(f, 'amount')),
                    status: 'Ordered',
                  })
                else {
                  const p = d.purchases.find((p) => p.id === id)!
                  p.status = action === 'Return goods' ? 'Returned' : 'Received'
                  p.reference = reason
                  movement(
                    d,
                    p.item,
                    (p.status === 'Returned' ? -1 : 1) * p.quantity,
                    p.status + ' · ' + reason,
                  )
                }
              })
              if (ok) close()
              return ok
            }}
          >
            {action === 'Add material' ? (
              <>
                <Input label="Ingredient" name="name" />
                <div className="pair">
                  <Select label="Base unit" name="unit" items={['g', 'ml', 'pcs', 'kg', 'litre']} />
                  <Input type="number" label="Cost per unit (₹)" name="price" step=".01" min="0" />
                  <Input label="Opening count" type="number" min="0" name="n" />
                  <Input label="Minimum stock" type="number" name="min" min="0" />
                </div>
              </>
            ) : action === 'Adjust stock' ? (
              <>
                <h3>{stock.name}</h3>
                <Select
                  label="Adjustment"
                  name="kind"
                  items={['Stock in', 'Stock count', 'Wastage', 'Stock out']}
                />
                <Input name="n" label={'Quantity (' + stock.unit + ')'} type="number" min="0" />
                <Input label="Reason" name="reason" />
              </>
            ) : action === 'Add vendor' ? (
              <>
                <Input name="name" label="Vendor" />
                <Input name="phone" label="Phone" type="tel" />
              </>
            ) : action === 'New purchase' ? (
              <>
                <Select name="vendor" label="Vendor" items={data.vendors.map((v) => v.name)} />
                <Select name="item" label="Ingredient">
                  {data.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.unit}
                    </option>
                  ))}
                </Select>
                <Input name="n" label="Quantity" type="number" min="1" />
                <Input name="amount" label="Invoice total (₹)" type="number" min="0" step=".01" />
              </>
            ) : (
              <Input
                label={action === 'Return goods' ? 'Return reason' : 'Invoice reference'}
                name="reason"
              />
            )}
          </Form>
        </Modal>
      )}
    </>
  )
}
export function People({ staff = false }: { staff?: boolean }) {
  const { data, write, go, manager } = useApp()
  const [q, set] = useState(''),
    [id, pick] = useState(''),
    [history, view] = useState('')
  const people = staff ? data.staff : data.customers
  const person = people.find((p) => p.id === id)
  const customer = person as Person | undefined
  const member = person as Employee | undefined
  const filtered = people.filter((p) => (p.name + ' ' + p.phone).toLowerCase().includes(q.toLowerCase()))
  const label = staff ? 'staff member' : 'customer'
  const close = () => pick('')
  return (
    <>
      <Heading title={staff ? 'Staff' : 'Customers'}>
        {!staff && manager && (
          <button className="btn" onClick={() => go('campaigns')}>
            Campaigns
          </button>
        )}
        <button className="btn primary" onClick={() => pick('new')}>
          <Plus size={17} />
          Add {label}
        </button>
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <Find value={q} set={set} placeholder="Search name or phone" />
        </div>
        <Grid
          headers={
            staff
              ? ['Name', 'Role', 'Phone', 'Attendance', '']
              : ['Customer', 'Phone', 'Consent', 'Points', 'Orders', '']
          }
          rows={filtered.map((p) => {
            const edit = (
              <button className="btn ml-auto" onClick={() => pick(p.id)}>
                Edit
              </button>
            )
            if ('role' in p)
              return [
                p.name,
                p.role,
                p.phone || '—',
                <button
                  onClick={() =>
                    write(
                      (p.present ? 'Clock out · ' : 'Clock in · ') + p.name,
                      (d) => (d.staff.find((a) => a.id === p.id)!.present = !p.present),
                    )
                  }
                >
                  <Pill>{p.present ? 'Present' : 'Away'}</Pill>
                </button>,
                edit,
              ]
            return [
              p.name,
              p.phone || '—',
              p.consent ? 'Opted in' : 'No',
              p.points,
              <button className="link" onClick={() => view(p.id)}>
                {data.orders.filter((t) => t.customer === p.id).length} orders
              </button>,
              edit,
            ]
          })}
        />
      </section>
      {history && (
        <Modal title="Customer orders" wide close={() => view('')}>
          <Recent orders={data.orders.filter((o) => o.customer === history)} />
        </Modal>
      )}
      {id && (
        <Modal title={(person ? 'Edit ' : 'Add ') + label} close={close}>
          <Form
            save={(f) => {
              const base = { id: person?.id || uid(), name: field(f, 'name'), phone: field(f, 'phone') }
              if (
                write('Saved ' + label, (d) => {
                  if (staff) {
                    const next = {
                      ...base,
                      role: field(f, 'role') as Role,
                      present: member?.present ?? false,
                    }
                    if (member) d.staff[d.staff.findIndex((s) => s.id === id)] = next
                    else d.staff.push(next)
                  } else {
                    const next = {
                      ...base,
                      address: field(f, 'address'),
                      consent: f.has('consent'),
                      points: customer?.points || 0,
                    }
                    if (customer) d.customers[d.customers.findIndex((c) => c.id === id)] = next
                    else d.customers.push(next)
                  }
                })
              )
                close()
            }}
          >
            <Input label="Name" name="name" defaultValue={person?.name} />
            <Input label="Phone" name="phone" type="tel" required={false} defaultValue={person?.phone} />
            {staff ? (
              <Select
                label="Role"
                name="role"
                items={
                  id === 'owner' ? ['Owner'] : roles.filter((r) => !['Platform admin', 'Owner'].includes(r))
                }
                defaultValue={member?.role || 'Cashier'}
              />
            ) : (
              <>
                <Input label="Address" name="address" required={false} defaultValue={customer?.address} />
                <Toggle
                  name="consent"
                  label="Customer opted in to messages"
                  defaultChecked={customer?.consent}
                />
              </>
            )}
          </Form>
          {person && !staff && manager && (
            <button
              className="link red mt-4"
              onClick={() => {
                if (confirm('Remove this profile and detach its order history?')) {
                  write('Customer data removed', (d) => {
                    d.customers = d.customers.filter((p) => p.id !== id)
                    d.orders.forEach((o) => {
                      if (o.customer === id) {
                        o.customer = ''
                        o.details = ''
                      }
                    })
                  })
                  close()
                }
              }}
            >
              Remove customer data
            </button>
          )}
        </Modal>
      )}
    </>
  )
}
export function Campaigns() {
  const { data, write } = useApp(),
    [add, set] = useState(false)
  const count = data.customers.filter((c) => c.consent && c.phone).length
  return (
    <>
      <Heading title="Campaigns" sub={count + ' opted-in contacts · Local drafts only'}>
        <button className="btn primary" onClick={() => set(true)}>
          New campaign
        </button>
      </Heading>
      <div className="panel">
        <Grid
          headers={['Name', 'Opt-ins', 'Message', 'Coupon', 'Discount']}
          rows={data.campaigns.map((c) => [c.name, c.count, c.body, c.code || '—', money(c.value)])}
        />
      </div>
      {add && (
        <Modal title="New campaign" close={() => set(false)}>
          <Form
            label="Save draft"
            save={(f) => {
              const code = field(f, 'code')
              if (code && data.campaigns.some((c) => c.code === code)) throw Error('This coupon exists.')
              if (
                write('Campaign draft', (d) =>
                  d.campaigns.unshift({
                    code,
                    count,
                    name: field(f, 'name'),
                    body: field(f, 'body'),
                    value: paise(field(f, 'value') || '0'),
                  }),
                )
              )
                set(false)
            }}
          >
            <Input label="Campaign name" name="name" />
            <Input name="body" label="Message" />
            <div className="pair">
              <Input label="Coupon code" name="code" required={false} />
              <Input type="number" min="0" step=".01" label="Discount (₹)" name="value" required={false} />
            </div>
            <small>Saving activates the coupon at checkout. No messages are sent.</small>
          </Form>
        </Modal>
      )}
    </>
  )
}

export function Reports() {
  const { data, tenant, notify, user } = useApp(),
    [tab, set] = useState('Channels'),
    [range, change] = useState('Today')
  const orders = filterDay(data.orders, range),
    sales = orders.filter((t) => isSale(t) && !t.refund)
  const sum = (list: Ticket[]) => list.reduce((n, t) => n + revenue(t), 0)
  const total = sum(sales)
  const gst = (key: 'gst' | 'sgst' | 'cgst' | 'igst' | 'taxable' | 'discount' | 'itemDiscount' | 'tip') =>
    sales.reduce((n, t) => n + (t.totals?.[key] || 0), 0)
  const items = byItem(sales)
  const costed = sales.filter(
    (t) => t.foodCost !== undefined && t.lines.every((l) => Object.keys(l.recipe || {}).length),
  )
  const cost = costed.reduce((n, t) => n + t.foodCost!, 0)
  const netOfTax = costed.reduce((n, t) => n + t.totals!.taxable, 0)
  const group = (key: (t: Ticket) => string) => {
    const labels = [...new Set(sales.map(key))].sort()
    return labels.map((label) => {
      const list = sales.filter((o) => key(o) === label)
      return [label, list.length, money(sum(list))]
    })
  }
  const reports: Record<string, [string[], (string | number)[][]]> = {
    Channels: [['Channel', 'Orders', 'Sales'], group((o) => o.type)],
    Payments: [
      ['Method', 'Received'],
      methods.map((m) => [
        m,
        money(
          sales.reduce(
            (n, o) => n + (o.payments || []).reduce((n, p) => n + (p.mode === m ? p.amount : 0), 0),
            0,
          ),
        ),
      ]),
    ],
    Items: [
      ['Item', 'Category', 'Quantity', 'Before bill discount & tax adjustments'],
      items.map((i) => [i.name, i.category, i.sold, money(i.sales)]),
    ],
    Categories: [
      ['Category', 'Quantity', 'Item sales'],
      [...new Set(items.map((i) => i.category))].map((c) => {
        const matched = items.filter((i) => i.category === c)
        return [c, matched.reduce((s, i) => s + i.sold, 0), money(matched.reduce((s, i) => s + i.sales, 0))]
      }),
    ],
    Staff: [['Staff', 'Orders', 'Sales'], group((o) => o.staff)],
    Hourly: [
      ['Hour (IST)', 'Orders', 'Sales'],
      group((o) => new Date(o.settled! + 19800000).toISOString().slice(11, 13) + ':00'),
    ],
    Daily: [['Day', 'Orders', 'Sales'], group((o) => o.day)],
    GST: [
      ['Description', 'Amount'],
      [
        [
          'Taxable (outlet)',
          money(gst('taxable') - sales.reduce((s, t) => s + (t.tax.aggregator ? t.totals!.taxable : 0), 0)),
        ],
        ['CGST', money(gst('cgst'))],
        ['SGST', money(gst('sgst'))],
        ['IGST', money(gst('igst'))],
        ['Aggregator · section 9(5)', money(sum(sales.filter((o) => o.tax.aggregator)))],
        ['Tips', money(gst('tip'))],
      ],
    ],
    'Food cost': [
      ['Complete recipes only', 'Value'],
      [
        ['Costed bills', costed.length],
        ['Excluded bills (missing recipe or cost snapshot)', sales.length - costed.length],
        ['Taxable sales', money(netOfTax)],
        ['Ingredient cost', money(cost)],
        ['Gross margin', money(netOfTax - cost)],
      ],
    ],
    Exceptions: [
      ['Order', 'Reason', 'Adjustment', 'Value'],
      orders
        .filter(
          (o) => o.void || o.refund || o.stage === 'Cancelled' || o.discount || o.totals?.itemDiscount,
        )
        .map((o) => [
          '#' + o.no,
          o.void || o.reason || o.lines.find((l) => l.reason)?.reason || '',
          o.void ? 'Void' : o.refund ? 'Refund' : o.stage === 'Cancelled' ? 'Cancelled' : 'Discount',
          money(
            o.void || o.refund || o.stage === 'Cancelled'
              ? amount(o)
              : o.discount + (o.totals?.itemDiscount || 0),
          ),
        ]),
    ],
    Invoices: [
      ['Invoice', 'Date', 'Tax', 'Status', 'Net received'],
      orders
        .filter((t) => t.invoice)
        .map((t) => [
          t.invoice!,
          t.day,
          money(t.totals!.gst),
          t.void ? 'Voided' : t.refund ? 'Refunded' : 'Paid',
          money(revenue(t)),
        ]),
    ],
    'Activity log': [
      ['Time', 'User', 'Activity'],
      data.audit
        .filter((e) => filterDay([{ day: dateKey(e.time) }], range).length)
        .map((e) => [dateLabel(e.time) + ' ' + clock(e.time), e.by, e.message]),
    ],
  }
  if (user.role === 'Owner' || user.role === 'Platform admin')
    reports.Outlets = [
      ['Outlet', 'Paid orders', 'Sales'],
      tenant.outlets.map((o) => {
        const scope = { org_id: tenant.id, outlet_id: o.id }
        const raw = localStorage.getItem(storageKey(scope))
        const d: Data =
          scope.outlet_id === data.outlet_id ? data : raw ? JSON.parse(raw) : seed(scope, true)
        const list = filterDay(d.orders, range).filter((t) => isSale(t) && !t.refund)
        return [o.name, list.length, money(sum(list))]
      }),
    ]
  const [headers, rows] = reports[tab]
  return (
    <>
      <Heading title="Reports">
        <Options
          name="Reporting period"
          value={range}
          set={change}
          icon={<CalendarDays size={16} />}
          items={['Today', 'Yesterday', 'Last 7 days']}
        />
        <button className="btn" onClick={() => window.print()}>
          <Printer size={16} />
          Print / PDF
        </button>
        <button
          className="btn primary"
          onClick={() =>
            spreadsheet('tavlo-' + tab, headers, rows).catch(() => notify('Excel export unavailable'))
          }
        >
          <Download size={16} />
          Excel
        </button>
      </Heading>
      <div className="stats mb-6">
        {[
          ['Net sales', money(total)],
          ['Paid bills', sales.length],
          ['GST collected', money(gst('gst'))],
          ['Discounts', money(gst('discount') + gst('itemDiscount'))],
        ].map(([k, v]) => (
          <section key={k} className="panel pad stack">
            <span className="muted">{k}</span>
            <h2>{v}</h2>
          </section>
        ))}
      </div>
      <section className="panel">
        <div className="toolbar">
          <Tabs items={Object.keys(reports)} value={tab} set={set} />
        </div>
        <div className="panel-head">
          <h2>
            {tab} · {range}
          </h2>
        </div>
        <Grid headers={headers} rows={rows} />
      </section>
    </>
  )
}
