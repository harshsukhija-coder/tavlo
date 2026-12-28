import { SkeletonRows } from '../loading'
import { istDate, normalizePhone } from './pricing'
import { descriptions } from './access'
import { Choice } from './choice'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  ArrowRight,
  Plus,
  Trash2,
  Truck,
  Users,
  Store,
  Building2,
  Package,
  History,
  ShoppingBasket,
  UserRound,
} from 'lucide-react'
import { useStudio } from './context'
import { Button, Field, Find, Head, Empty, Save, Sheet, Status, request, str, when, money } from './shared'
import { Credentials, SignUpFields } from './shared'
import type { Org, State } from './types'
import { paise } from '../money'
export function Tenants() {
  const [list, set] = useState<Org[]>(),
    [dialog, open] = useState<Org | 'new'>(),
    [error, fail] = useState('')
  async function load() {
    try {
      set(await request<Org[]>('/organizations'))
    } catch (e) {
      fail((e as Error).message)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  return (
    <>
      <Head title="Organizations" subtitle="Root administrators can access every restaurant.">
        <Button onClick={() => open('new')}>
          <Plus />
          Add tenant
        </Button>
      </Head>
      {error && <p className="problem">{error}</p>}
      <div className="cards-v">
        {!list && !error && <SkeletonRows count={3} />}
        {list?.map((t) => (
          <div key={t.id} className="surface-v vstack">
            <div className="bill-line">
              <h3 className="title-icon">
                <Building2 />
                {t.name}
              </h3>
              <Badge variant="secondary">{t.kind} tenant</Badge>
            </div>
            <Status value={t.active ? 'Active' : 'Suspended'} />
            {t.restaurants.map((r) => (
              <button
                disabled={!t.active}
                className="bill-line text-left"
                key={r.id}
                onClick={() => {
                  sessionStorage.setItem('outlet', r.id)
                  location.assign('/dashboard')
                }}
              >
                {r.name} · {r.city}
                <ArrowRight size={17} />
              </button>
            ))}
            {t.kind === 'general' && (
              <Button variant="outline" onClick={() => open(t)} className="mt-auto">
                {t.active ? 'Suspend' : 'Reactivate'} tenant
              </Button>
            )}
          </div>
        ))}
      </div>
      {dialog && (
        <Sheet title={dialog === 'new' ? 'New general tenant' : dialog.name} close={() => open(undefined)}>
          {dialog === 'new' ? (
            <Save
              label="Create tenant"
              save={async (f) => {
                await request('/organizations', Object.fromEntries(f))
                location.reload()
              }}
            >
              <SignUpFields />
              <Credentials newUser />
            </Save>
          ) : (
            <Save
              label={dialog.active ? 'Suspend tenant' : 'Reactivate tenant'}
              save={async () => {
                await request('/organizations/' + dialog.id, { active: !dialog.active }, 'PATCH')
                sessionStorage.removeItem('outlet')
                location.reload()
              }}
            >
              <p>
                This changes access to all restaurants, staff accounts and guest menus in this organization.
              </p>
            </Save>
          )}
        </Sheet>
      )}
    </>
  )
}
export function Team() {
  const { data, write, toast, go } = useStudio(),
    [add, set] = useState(false),
    [member, selectMember] = useState<State['staff'][number]>()
  return (
    <>
      <Head title="Team" subtitle="Staff accounts are limited to the selected restaurant.">
        <Button onClick={() => set(true)}>
          <Plus />
          Add staff
        </Button>
      </Head>
      <div className="split-v">
        <div className="surface-v">
          <h2 className="title-icon">
            <Users />
            Team members
          </h2>
          <div className="rows-v">
            {data.staff.map((s) => (
              <div className="row-v" key={s.id}>
                <span className="member-avatar">{s.name.slice(0, 1)}</span>
                <div className="grow">
                  <b>{s.name}</b>
                  <small>{s.email}</small>
                </div>
                {s.role === 'owner' ? (
                  <Badge variant="secondary">{s.role}</Badge>
                ) : (
                  <button
                    className="text-link"
                    aria-label={'Edit role for ' + s.name}
                    onClick={() => selectMember(s)}
                  >
                    {s.role} · Edit
                  </button>
                )}
                {s.role !== 'owner' && (
                  <Switch
                    aria-label={'Active ' + s.name}
                    checked={s.active}
                    onCheckedChange={(v) =>
                      write('/staff/' + s.id, { active: v }, 'PATCH').catch((e) => toast(e.message))
                    }
                  />
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="surface-v vstack">
          <h2>Role access</h2>
          <button className="text-link" onClick={() => go('roles')}>
            Compare privileges <ArrowRight size={16} />
          </button>
          {Object.entries(descriptions).map(([role, text]) => (
            <div key={role}>
              <b className="capitalize">{role}</b>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
      {member && (
        <Sheet
          title={'Edit role · ' + member.name}
          description="Saving a role signs this staff member out on all devices."
          close={() => selectMember(undefined)}
        >
          <Save
            label="Update role"
            save={async (f) => {
              await write('/staff/' + member.id, { role: f.get('role') }, 'PATCH')
              selectMember(undefined)
            }}
          >
            <label className="field-v">
              Role
              <Choice aria-label="Role" name="role" defaultValue={member.role}>
                {Object.keys(descriptions)
                  .slice(1)
                  .map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
              </Choice>
            </label>
          </Save>
        </Sheet>
      )}
      {add && (
        <Sheet title="Add team member" close={() => set(false)}>
          <Save
            label="Create account"
            save={async (f) => {
              await write('/staff', Object.fromEntries(f))
              set(false)
            }}
          >
            <Field label="Full name" name="name" />
            <label className="field-v">
              Role
              <Choice aria-label="Role" name="role" defaultValue="kitchen">
                {Object.keys(descriptions)
                  .slice(1)
                  .map((role) => (
                    <option key={role}>{role}</option>
                  ))}
              </Choice>
            </label>
            <Credentials newUser />
          </Save>
        </Sheet>
      )}
    </>
  )
}
export function SettingsPage() {
  const { data, write, profile } = useStudio(),
    r = data.restaurant
  return (
    <>
      <Head title="Settings" subtitle="Changes apply to this restaurant only." />
      <div className="split-v">
        <section className="surface-v vstack">
          <h2 className="title-icon">
            <Store />
            Restaurant details
          </h2>
          <Save
            save={async (f) =>
              write(
                '',
                {
                  name: str(f, 'name'),
                  city: str(f, 'city'),
                  tables: Number(str(f, 'tables')),
                  open: f.has('open'),
                },
                'PATCH',
              )
            }
          >
            <Field name="name" label="Restaurant name" defaultValue={r.name} />
            <Field name="city" label="City" defaultValue={r.city} />
            <Field
              name="tables"
              label="Number of tables"
              type="number"
              min="1"
              max="500"
              defaultValue={r.tables}
            />
            <label className="bill-line">
              Accept new orders
              <Switch name="open" defaultChecked={r.open} />
            </label>
          </Save>
        </section>
        <div className="surface-v vstack">
          <h2 className="title-icon">
            <UserRound />
            My account
          </h2>
          <div className="row-v">
            <span className="member-avatar">{profile.user.name.slice(0, 1)}</span>
            <div className="grow">
              <strong>{profile.user.name}</strong>
              <small>{profile.user.email}</small>
            </div>
            <Badge variant="secondary">{profile.user.root ? 'Root admin' : profile.user.role}</Badge>
          </div>
          <p>
            {profile.user.root
              ? 'Access to all organizations and shared products.'
              : descriptions[profile.user.role]}
          </p>
          <a className="text-link" href="/training">
            Open training workspace <ArrowRight size={16} />
          </a>
        </div>
      </div>
    </>
  )
}
export function Customers() {
  const { data, profile } = useStudio()
  const [q, search] = useState(''),
    [birthday, filter] = useState(false),
    [current, select] = useState<string>(),
    [code, setCode] = useState('')
  const manager = profile.user.role !== 'cashier'
  const today = istDate().slice(5)
  const birthdays = data.customers.filter((p) => p.dob?.slice(5) === today)
  const list = (birthday ? birthdays : data.customers).filter(
    (p) => p.phone.includes(normalizePhone(q)) || (p.name || '').toLowerCase().includes(q.toLowerCase()),
  )
  const customer = data.customers.find((p) => p.id === current)
  return (
    <>
      <Head
        title="Customers"
        subtitle="Find past orders, visits and available gifts for this restaurant."
      />
      <div className="surface-v vstack">
        {manager && (
          <div className="food-filters">
            <button
              aria-pressed={!birthday}
              className={!birthday ? 'chosen' : ''}
              onClick={() => filter(false)}
            >
              All guests
            </button>
            <button
              aria-pressed={birthday}
              className={birthday ? 'chosen' : ''}
              onClick={() => filter(true)}
            >
              Birthdays today · {birthdays.length}
            </button>
          </div>
        )}
        <Find q={q} set={search} placeholder="Find by phone number or name" />
        <div className="rows-v">
          {list.map((c) => (
            <button
              key={c.id}
              className="row-v w-full text-left"
              onClick={() => {
                select(c.id)
                setCode('')
              }}
            >
              <span className="member-avatar">{c.name?.slice(0, 1) || '#'}</span>
              <span className="grow">
                <b>{c.name || '+91 ' + c.phone}</b>
                <small>
                  {c.name ? c.phone + ' · ' : ''}
                  {c.visits} visits · {c.gifts.length} gifts
                </small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
          {!list.length && (
            <p>
              {birthday
                ? 'No matching birthdays today.'
                : q
                  ? 'No matching customers.'
                  : 'Guests appear after ordering with a mobile number.'}
            </p>
          )}
        </div>
      </div>
      {customer && (
        <Sheet
          title={customer.name || 'Guest'}
          close={() => select(undefined)}
          description={'+91 ' + customer.phone + ' · ' + customer.visits + ' visits'}
        >
          {customer.dob && <p>Birthday · {customer.dob}</p>}
          {customer.gifts.map((g) => (
            <div key={g.id} className="pulse-callout">
              Gift expires {when(g.expires)} · Redeem from {money(data.restaurant.redeemMinimum)}
            </div>
          ))}
          <details className="pulse-callout">
            <summary>Link order history to a device</summary>
            <p>
              Verify the guest controls this number before sharing a code. It unlocks their orders and gifts
              for 12 hours.
            </p>
            {code ? (
              <strong>One-time code · {code} · valid for 10 minutes</strong>
            ) : (
              <Save
                label="Issue code"
                save={async () => {
                  const response = await request<{ code: string }>(
                    '/restaurants/' + data.restaurant.id + '/customers/' + customer.id + '/code',
                    {},
                  )
                  setCode(response.code)
                }}
              >
                <label className="pulse-check">
                  <input type="checkbox" required />I verified this guest’s mobile number.
                </label>
              </Save>
            )}
          </details>
          <h3>Order history</h3>
          {data.orders
            .filter((o) => o.customerId === customer.id)
            .map((o) => (
              <details key={o.id}>
                <summary>
                  #{o.number} · {o.stage} · {money(o.total)}
                </summary>
                <small>{when(o.created)}</small>
                {o.lines.map((l, i) => (
                  <p key={i}>
                    {l.qty} × {l.name}
                  </p>
                ))}
              </details>
            ))}
        </Sheet>
      )}
    </>
  )
}
export function Purchases({ stock = false }: { stock?: boolean }) {
  const { data, write, go } = useStudio()
  const [action, set] = useState(''),
    [target, select] = useState(''),
    [lines, change] = useState<number[]>([0]),
    [key, reset] = useState('')
  const supply = (id: string) => data.supplies.find((s) => s.id === id)!
  const order = data.purchases.find((o) => o.id === target)
  function show(label: string, id = '') {
    reset(crypto.randomUUID())
    change([0])
    select(id)
    set(label)
  }
  function close() {
    set('')
  }
  async function save(f: FormData) {
    if (action === 'Add supplier') await write('/suppliers', Object.fromEntries(f))
    else if (action === 'Add ingredient')
      await write('/supplies', { ...Object.fromEntries(f), minimum: Number(str(f, 'minimum')) })
    else if (action === 'Adjust stock')
      await write('/stock', {
        id: target,
        change: Number(str(f, 'qty')) * (str(f, 'kind') === 'Increase' ? 1 : -1),
        reason: str(f, 'kind') + ' · ' + str(f, 'reason'),
      })
    else if (action === 'Purchase order')
      await write('/purchases', {
        supplierId: str(f, 'supplier'),
        requestId: key,
        lines: lines.map((i) => ({
          id: str(f, 'item' + i),
          qty: Number(str(f, 'qty' + i)),
          price: paise(str(f, 'price' + i)),
        })),
      })
    else
      await write(
        '/purchases/' + target,
        {
          status:
            action === 'Receive goods' ? 'Received' : action === 'Return goods' ? 'Returned' : 'Cancelled',
          reference: str(f, 'reference'),
        },
        'PATCH',
      )
    close()
  }
  const ready = !!(data.supplies.length && data.suppliers.length)
  return (
    <>
      <Head
        title={stock ? 'Inventory' : 'Purchases'}
        subtitle={
          stock
            ? 'Record counts and wastage in the ingredient’s base unit.'
            : 'Manage suppliers, purchase orders and deliveries.'
        }
      >
        <Button variant="outline" onClick={() => go(stock ? 'purchases' : 'inventory')}>
          {stock ? 'Purchases' : 'Inventory'}
        </Button>
        {!stock && (
          <Button variant="outline" onClick={() => show('Add supplier')}>
            Add supplier
          </Button>
        )}
        <Button onClick={() => show(stock ? 'Add ingredient' : 'Purchase order')}>
          <Plus />
          {stock ? 'Add ingredient' : 'New purchase'}
        </Button>
      </Head>
      {stock ? (
        <div className="split-v">
          <div className="surface-v">
            <h2 className="title-icon">
              <Package />
              On hand
            </h2>
            <div className="rows-v">
              {data.supplies.map((m) => (
                <div className="row-v" key={m.id}>
                  <div className="grow">
                    <strong>{m.name}</strong>
                    <small>
                      {m.stock} {m.unit} · Min {m.minimum}
                    </small>
                  </div>
                  {m.stock <= m.minimum && <Status value="Low" />}
                  <Button variant="outline" onClick={() => show('Adjust stock', m.id)}>
                    Adjust
                  </Button>
                </div>
              ))}
              {!data.supplies.length && <Empty>Add your first ingredient.</Empty>}
            </div>
          </div>
          <div className="surface-v">
            <h2 className="title-icon">
              <History />
              Stock movements
            </h2>
            <div className="rows-v">
              {data.ledger.map((l) => (
                <div className="row-v" key={l.id}>
                  <div className="grow">
                    <b>{supply(l.supplyId).name}</b>
                    <small>
                      {l.reason} · {when(l.created)}
                    </small>
                  </div>
                  <strong>
                    {l.change > 0 ? '+' : ''}
                    {l.change}
                  </strong>
                </div>
              ))}
              {!data.ledger.length && <Empty>Receipts, returns and adjustments appear here.</Empty>}
            </div>
          </div>
        </div>
      ) : (
        <div className="split-v wide-v">
          <div className="vstack">
            {data.purchases.map((o) => (
              <div key={o.id} className="surface-v vstack">
                <div className="bill-line">
                  <h3>{data.suppliers.find((s) => s.id === o.supplierId)?.name}</h3>
                  <Status value={o.status} />
                </div>
                <small>
                  {when(o.created)} · {o.reference || 'PO ' + o.id.slice(0, 8)}
                </small>
                {o.lines.map((l, i) => (
                  <div key={i} className="bill-line">
                    {supply(l.id).name} · {l.qty} {supply(l.id).unit} × {money(l.price)}
                    <b>{money(l.qty * l.price)}</b>
                  </div>
                ))}
                <div className="bill-line">
                  <strong>{money(o.total)}</strong>
                  {o.status === 'Ordered' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => show('Cancel purchase', o.id)}>
                        Cancel
                      </Button>
                      <Button onClick={() => show('Receive goods', o.id)}>Receive</Button>
                    </div>
                  ) : o.status === 'Received' ? (
                    <Button variant="outline" onClick={() => show('Return goods', o.id)}>
                      Return
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
            {!data.purchases.length && (
              <section className="surface-v waiting-v">
                <div className="empty-art">
                  <ShoppingBasket />
                </div>
                <h2>No purchases yet</h2>
                <p>
                  {ready
                    ? 'Record a purchase to track deliveries and stock.'
                    : 'Add a supplier and an ingredient to start a purchase order.'}
                </p>
                <Button
                  variant="outline"
                  onClick={() =>
                    show(
                      ready ? 'Purchase order' : data.suppliers.length ? 'Add ingredient' : 'Add supplier',
                    )
                  }
                >
                  {ready
                    ? 'Create purchase order'
                    : data.suppliers.length
                      ? 'Add ingredient'
                      : 'Add supplier'}
                </Button>
              </section>
            )}
          </div>
          <div className="surface-v">
            <h2 className="title-icon">
              <Truck />
              Suppliers
            </h2>
            {!data.suppliers.length && <Empty>Add your first supplier to start purchasing.</Empty>}
            <div className="rows-v">
              {data.suppliers.map((s) => (
                <div key={s.id} className="row-v">
                  <div>
                    <strong>{s.name}</strong>
                    <small>{s.contact}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {action && (
        <Sheet title={action} close={close}>
          {action === 'Purchase order' && !ready ? (
            <>
              <p>Add a supplier and at least one ingredient first.</p>
              {!data.suppliers.length ? (
                <Button onClick={() => show('Add supplier')}>Add supplier</Button>
              ) : (
                <Button onClick={() => show('Add ingredient')}>Add ingredient</Button>
              )}
            </>
          ) : (
            <Save save={save} label={action === 'Purchase order' ? 'Create purchase order' : action}>
              {action === 'Purchase order' ? (
                <>
                  <label className="field-v">
                    Supplier
                    <Choice aria-label="Supplier" name="supplier">
                      {data.suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Choice>
                  </label>
                  {lines.map((i) => (
                    <div key={i} className="group-v">
                      <label className="field-v">
                        Ingredient
                        <Choice aria-label="Ingredient" name={'item' + i}>
                          {data.supplies.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} · {s.unit}
                            </option>
                          ))}
                        </Choice>
                      </label>
                      <div className="duo-v">
                        <Field label="Quantity" type="number" name={'qty' + i} min="1" />
                        <Field
                          type="number"
                          step=".01"
                          min=".01"
                          name={'price' + i}
                          label="Unit cost (₹)"
                        />
                      </div>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => change(lines.filter((l) => l !== i))}
                        >
                          <Trash2 size={14} />
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => change([...lines, Math.max(...lines) + 1])}
                  >
                    Add another line
                  </Button>
                </>
              ) : action === 'Add supplier' ? (
                <>
                  <Field name="name" label="Supplier name" />
                  <Field name="contact" label="Contact details" required={false} />
                </>
              ) : action === 'Add ingredient' ? (
                <>
                  <Field name="name" label="Ingredient" />
                  <Field name="unit" label="Unit" placeholder="kg, g, ml or each" />
                  <Field name="minimum" label="Low stock threshold" min="0" type="number" />
                </>
              ) : action === 'Adjust stock' ? (
                <>
                  <strong>{supply(target).name}</strong>
                  <Choice aria-label="Adjustment" name="kind">
                    <option>Increase</option>
                    <option>Decrease</option>
                    <option>Wastage</option>
                  </Choice>
                  <Field type="number" name="qty" min="1" label={'Quantity in ' + supply(target).unit} />
                  <Field name="reason" label="Reason" />
                </>
              ) : (
                <>
                  <p>
                    {order?.lines.length} lines · {money(order?.total || 0)}
                  </p>
                  <Field
                    name="reference"
                    label={action === 'Receive goods' ? 'Invoice reference' : 'Reason'}
                  />
                </>
              )}
            </Save>
          )}
        </Sheet>
      )}
    </>
  )
}
