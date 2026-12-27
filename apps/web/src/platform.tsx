import { useState } from 'react'
import { ArrowRight, Building2, CircleHelp, Plug, Plus, Store, Sun } from 'lucide-react'
import {
  useApp,
  Heading,
  Modal,
  Form,
  field,
  Input,
  Select,
  Toggle,
  Grid,
  Pill,
  Tabs,
  Logo,
  Photo,
} from './ui'
import { type Ticket, type Item, uid, newTicket, saveTicket } from './model'
import { lineOf } from './seed'
import { paise } from './money'
const plans = ['Starter', 'Growth', 'Chain']
export function Tenants() {
  const { tenants, tenant, saveTenants, outlet, switchTo, newTenant, addOutlet, go, offline, data } =
    useApp()
  const [id, set] = useState(''),
    [tab, filter] = useState('Tenants')
  const active = tenants.find((t) => t.id === id)
  return (
    <>
      <Heading title="Tenants">
        <button className="btn" onClick={addOutlet}>
          <Store size={16} />
          Add outlet
        </button>
        <button className="btn primary" onClick={newTenant}>
          <Plus size={17} />
          Add tenant
        </button>
      </Heading>
      <div className="stack">
        <Tabs items={['Tenants', 'Subscriptions', 'System health']} value={tab} set={filter} />
        {tab === 'System health' ? (
          <section className="panel pad stack">
            <div className="row">
              Browser connection<Pill>{offline ? 'Offline' : 'Online'}</Pill>
            </div>
            <div className="row">
              Local workspace
              <b>
                {tenant.name} · {outlet.name}
              </b>
            </div>
            <div className="row">
              Changes logged<b>{data.audit.length}</b>
            </div>
            <div className="row">
              Server sync<Pill>Not connected</Pill>
            </div>
            <button className="btn mr-auto" onClick={() => go('support')}>
              Support tickets
            </button>
          </section>
        ) : (
          <section className="panel">
            <Grid
              headers={['Restaurant', 'Outlets', 'Plan', 'Status', 'Actions']}
              rows={tenants.map((t) => [
                <div className="with-photo">
                  <span className="shop">
                    <Building2 size={17} />
                  </span>
                  <div>
                    <b>{t.name}</b>
                    <small className="block">{t.email}</small>
                  </div>
                </div>,
                t.outlets.length,
                t.plan,
                <Pill>{t.status}</Pill>,
                <div className="actions justify-end">
                  <button className="btn" onClick={() => set(t.id)}>
                    {tab === 'Subscriptions' ? 'Change plan' : 'Manage'}
                  </button>
                  {t.id === tenant.id ? (
                    <Pill color="green">Current</Pill>
                  ) : (
                    <button
                      className="link"
                      disabled={t.status === 'Suspended'}
                      onClick={() => switchTo(t, t.outlets[0])}
                    >
                      Switch <ArrowRight />
                    </button>
                  )}
                </div>,
              ])}
            />
          </section>
        )}
        {tab === 'Tenants' && (
          <section className="panel">
            <div className="panel-head">
              <h2>{tenant.name} · Outlets</h2>
            </div>
            <Grid
              headers={['Outlet', 'City', '']}
              rows={tenant.outlets.map((o) => [
                o.name,
                o.city,
                o.id === outlet.id ? (
                  <Pill color="green">Current</Pill>
                ) : (
                  <button className="link ml-auto" onClick={() => switchTo(tenant, o)}>
                    Open <ArrowRight />
                  </button>
                ),
              ])}
            />
          </section>
        )}
        <p className="muted">
          Training workspace · Tenants and subscriptions are local to this browser. Changing a plan does not
          create a charge.
        </p>
      </div>
      {active && (
        <Modal title="Manage tenant" close={() => set('')}>
          <Form
            save={(f) => {
              const name = field(f, 'name'),
                status = field(f, 'status')
              if (tenants.some((t) => t.id !== id && t.name.toLowerCase() === name.toLowerCase()))
                throw Error('This name is already in use.')
              if (status === 'Suspended' && id === tenant.id)
                throw Error('Switch to another tenant before suspending this one.')
              if (
                saveTenants(
                  tenants.map((t) =>
                    t.id === id
                      ? { ...t, name, status, plan: field(f, 'plan'), email: field(f, 'email') }
                      : t,
                  ),
                )
              )
                set('')
            }}
          >
            <Input label="Restaurant name" name="name" defaultValue={active.name} />
            <Input
              label="Owner email"
              name="email"
              defaultValue={active.email}
              type="email"
              required={false}
            />
            <Select label="Plan" items={plans} defaultValue={active.plan} name="plan" />
            <Select
              label="Subscription status"
              items={['Active', 'Trial', 'Suspended']}
              name="status"
              defaultValue={active.status}
            />
          </Form>
        </Modal>
      )}
    </>
  )
}
export function SettingsPage() {
  const {
    tenant,
    outlet,
    data,
    tenants,
    saveTenants,
    go,
    write,
    toggleTheme,
    theme,
    toggleLow,
    low,
    notify,
  } = useApp()
  const s = data.settings
  return (
    <>
      <Heading title="Settings">
        <button className="btn" onClick={() => go('integrations')}>
          <Plug size={17} />
          Integrations
        </button>
        <button className="btn" onClick={() => go('support')}>
          <CircleHelp size={17} />
          Help centre
        </button>
      </Heading>
      <div className="cols items-start">
        <section className="panel pad stack">
          <h2>Outlet & billing</h2>
          <Form
            save={(f) => {
              const series = field(f, 'series').toUpperCase()
              if (!/^[A-Z0-9]{1,6}$/.test(series))
                throw Error('Use one to six letters or digits for your series.')
              const ok = write(
                'Updated invoice settings',
                (d) =>
                  (d.settings = {
                    ...s,
                    gstin: field(f, 'gstin'),
                    fssai: field(f, 'fssai'),
                    sac: field(f, 'sac'),
                    address: field(f, 'address'),
                    series,
                    printer: field(f, 'printer'),
                    tax: {
                      rate: paise(field(f, 'tax')),
                      inclusive: f.has('inclusive'),
                      interstate: f.has('interstate'),
                    },
                  }),
              )
              if (
                ok &&
                saveTenants(
                  tenants.map((t) =>
                    t.id === tenant.id
                      ? {
                          ...t,
                          outlets: t.outlets.map((o) =>
                            o.id === outlet.id
                              ? { ...o, name: field(f, 'name'), city: field(f, 'city') }
                              : o,
                          ),
                        }
                      : t,
                  ),
                )
              )
                notify('Outlet settings saved')
              return ok
            }}
          >
            <div className="pair">
              <Input label="Outlet" name="name" defaultValue={outlet.name} />
              <Input label="City" name="city" defaultValue={outlet.city} />
            </div>
            <Input label="Address" name="address" defaultValue={s.address} required={false} />
            <div className="pair">
              <Input label="GSTIN" name="gstin" defaultValue={s.gstin} required={false} />
              <Input label="FSSAI number" name="fssai" defaultValue={s.fssai} required={false} />
              <Input label="SAC" name="sac" defaultValue={s.sac} />
              <Input
                label="GST rate (%)"
                type="number"
                name="tax"
                step="0.01"
                min="0"
                max="100"
                defaultValue={s.tax.rate / 100}
              />
              <Input label="Invoice series" name="series" maxLength={6} defaultValue={s.series} />
              <Select
                label="Print width"
                name="printer"
                items={['80 mm', '58 mm', 'A4']}
                defaultValue={s.printer}
              />
            </div>
            <Toggle label="Prices include GST" name="inclusive" defaultChecked={s.tax.inclusive} />
            <Toggle label="Interstate billing (IGST)" name="interstate" defaultChecked={s.tax.interstate} />
          </Form>
        </section>
        <div className="stack">
          <section className="panel pad stack">
            <h2>Appearance</h2>
            <div className="row">
              Theme
              <button className="btn" onClick={toggleTheme}>
                <Sun size={16} />
                {theme === 'dark' ? 'Light mode' : 'Dark mode'}
              </button>
            </div>
            <Toggle label="Low-power mode" checked={low} onChange={toggleLow} />
            <small>Disables background effects and blur.</small>
          </section>
          <section className="panel pad stack">
            <h2>Training mode</h2>
            <p className="muted">
              Orders, inventory and customer records are stored in this browser. Use sample data only.
              Printing opens your browser’s print dialog.
            </p>
            <button className="btn" onClick={() => go('day')}>
              Manage day & cash <ArrowRight size={16} />
            </button>
            <button className="btn" onClick={() => go('reports')}>
              Reports & activity log <ArrowRight size={16} />
            </button>
          </section>
        </div>
      </div>
    </>
  )
}
interface OrderAdapter {
  source: string
  receive: (item: Item, order: Ticket) => Ticket
}
function demoAdapter(source: string): OrderAdapter {
  return {
    source,
    receive: (item, order) => ({
      ...order,
      lines: [lineOf(item)],
      stage: 'Pending',
      tax: { ...order.tax, aggregator: true },
      source,
    }),
  }
}
export function Integrations() {
  const { data, write, go, user, notify } = useApp()
  return (
    <>
      <Heading title="Integrations" sub="Training mode · No external accounts connected" />
      <div className="cards">
        {['Swiggy', 'Zomato', 'UPI & cards', 'WhatsApp', 'Thermal printer', 'Accounting'].map((name, i) => (
          <section className="panel pad stack" key={name}>
            <div className="row">
              <h3>{name}</h3>
              <Pill>{i < 4 ? 'Mock' : 'Local'}</Pill>
            </div>
            <p className="muted">
              {
                [
                  'Create a simulated incoming order in the order inbox.',
                  'Create a simulated incoming order in the order inbox.',
                  'Record offline payments at the point of sale.',
                  'Prepare campaign drafts for opted-in guests.',
                  'Check receipt size before browser printing.',
                  'Export outlet reports as Excel workbooks.',
                ][i]
              }
            </p>
            <button
              className="btn mt-auto"
              onClick={() => {
                if (i > 1) {
                  go((['pos', 'campaigns', 'settings', 'reports'] as const)[i - 2])
                  return
                }
                const m = data.menu.find((m) => m.available)
                if (!m) {
                  notify('Add a menu item first.')
                  return
                }
                if (
                  write('Demo order · ' + name, (d) =>
                    saveTicket(d, demoAdapter(name).receive(m, newTicket(d, 'Online', user.name))),
                  )
                ) {
                  notify('Incoming ' + name + ' order')
                  go('orders')
                }
              }}
            >
              {i < 2 ? 'Simulate order' : 'Open ' + ['POS', 'campaigns', 'settings', 'reports'][i - 2]}
              <ArrowRight size={16} />
            </button>
          </section>
        ))}
      </div>
    </>
  )
}
export function Support() {
  const { data, write, manager } = useApp(),
    [add, set] = useState(false)
  return (
    <>
      <Heading title="Help centre">
        <button className="btn primary" onClick={() => set(true)}>
          New ticket
        </button>
      </Heading>
      <div className="stack">
        <section className="panel pad stack">
          <details open>
            <summary>How do I place an order?</summary>
            <p>
              Choose Point of sale, select the order type and add dishes. Use F2 for search. Select a cart
              item to add kitchen notes. Send KOT forwards the ticket to Kitchen. Open Orders to settle it,
              or press F8 in the cart.
            </p>
          </details>
          <details>
            <summary>Where can I switch restaurants?</summary>
            <p>
              Use the restaurant name at the top left to switch tenants. Each outlet has its own menu,
              tables, staff and bills.
            </p>
          </details>
          <details>
            <summary>How does local training work?</summary>
            <p>
              This browser holds sample records. The guest view and kitchen can run in additional tabs on
              this device. Payments and partner orders are simulated. The demo PIN for all staff is 1234.
            </p>
          </details>
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Support tickets</h2>
          </div>
          <Grid
            headers={['Subject', 'Details', 'Status', '']}
            rows={data.support.map((t) => [
              t.subject,
              t.body,
              <Pill>{t.closed ? 'Closed' : 'Open'}</Pill>,
              manager && !t.closed && (
                <button
                  className="link"
                  onClick={() =>
                    write(
                      'Closed support ticket',
                      (d) => (d.support.find((s) => s.id === t.id)!.closed = true),
                    )
                  }
                >
                  Resolve
                </button>
              ),
            ])}
          />
        </section>
      </div>
      {add && (
        <Modal title="New support ticket" close={() => set(false)}>
          <Form
            label="Save ticket locally"
            save={(f) => {
              if (
                write('Created support ticket', (d) =>
                  d.support.unshift({
                    id: uid(),
                    subject: field(f, 'subject'),
                    body: field(f, 'body'),
                    closed: false,
                  }),
                )
              )
                set(false)
            }}
          >
            <Input label="Subject" name="subject" />
            <textarea placeholder="What happened?" name="body" required />
            <small>Demo tickets stay in this browser.</small>
          </Form>
        </Modal>
      )}
    </>
  )
}
export function Public() {
  const { screen, newTenant, go, tenant, data, login } = useApp()
  const [saved, set] = useState(false)
  return (
    <>
      <div className="row flex-wrap">
        <button onClick={() => go('welcome')}>
          <Logo />
        </button>
        <div className="actions">
          <button className="btn" onClick={() => go('pricing')}>
            Plans
          </button>
          <button className="btn" onClick={() => go('demo')}>
            Book demo
          </button>
          <button className="btn primary" onClick={() => go('login')}>
            Sign in
          </button>
        </div>
      </div>
      {screen === 'welcome' ? (
        <div className="cols hero items-center">
          <div className="stack">
            <h1>From first order to closing time.</h1>
            <p>
              Run your restaurant with Tavlo. Take orders, keep the kitchen in sync and track each outlet’s
              sales.
            </p>
            <div className="actions">
              <button className="btn primary" onClick={() => go('signup')}>
                Start a trial <ArrowRight size={16} />
              </button>
              <button className="btn" onClick={() => go('login')}>
                Explore demo
              </button>
            </div>
          </div>
          <div className="pair">
            {[2, 4, 5, 3].map((i) => (
              <Photo i={i} key={i} />
            ))}
          </div>
        </div>
      ) : screen === 'pricing' ? (
        <div className="stack mt-20">
          <h1>Choose a plan</h1>
          <div className="cards">
            {plans.map((p, i) => (
              <section className="panel pad stack" key={p}>
                <h2>{p}</h2>
                <p>
                  {
                    [
                      'Single-outlet billing and kitchen',
                      'Inventory, loyalty and outlet reports',
                      'Multi-outlet operations and support',
                    ][i]
                  }
                </p>
                <p className="muted">Trial · Contact for pricing</p>
                <button className="btn" onClick={() => go('demo')}>
                  Request demo
                </button>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel stack pad mx-auto mt-16 max-w-md">
          {screen === 'login' ? (
            <>
              <h2>Sign in to {tenant.name}</h2>
              <Form
                label="Enter workspace"
                save={(f) => {
                  if (field(f, 'pin') !== '1234') throw Error('Incorrect training PIN')
                  login(data.staff.find((s) => s.id === field(f, 'user'))!)
                }}
              >
                <Select label="Team member" name="user">
                  {data.staff.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.role}
                    </option>
                  ))}
                </Select>
                <Input name="pin" label="PIN" type="password" inputMode="numeric" />
                <small>Training only · Demo PIN 1234</small>
              </Form>
              <button className="link" onClick={() => go('signup')}>
                Create a workspace
              </button>
            </>
          ) : screen === 'signup' ? (
            <>
              <h2>Set up your restaurant</h2>
              <p>Try Tavlo with a local trial workspace, a sample menu and an owner profile.</p>
              <button className="btn primary" onClick={newTenant}>
                Create tenant
              </button>
            </>
          ) : saved ? (
            <p>Demo request saved locally. No email was sent.</p>
          ) : (
            <>
              <h2>Request a demo</h2>
              <Form
                label="Save demo request"
                save={(f) => {
                  localStorage.setItem('tavlo.demo.' + uid(), JSON.stringify(Object.fromEntries(f)))
                  set(true)
                }}
              >
                <Input label="Name" name="name" />
                <Input name="email" label="Business email" type="email" />
                <small>Local demo only. This form is not connected to email.</small>
              </Form>
            </>
          )}
        </div>
      )}
    </>
  )
}
