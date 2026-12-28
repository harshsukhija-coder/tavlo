'use client'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  Tags,
  ShieldCheck,
  BookOpen,
  Boxes,
  Building2,
  ChefHat,
  ChevronRight,
  ChartColumn,
  Gift,
  Grid2x2,
  House,
  Monitor,
  Package,
  ReceiptText,
  Settings,
  ShoppingBasket,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import {
  Button,
  Field,
  Loading,
  Mark,
  request,
  Save,
  Head,
  Sheet,
  Credentials,
  SignUpFields,
} from './shared'
import { Shell, ThemeSwitch } from './shell'
import { Context } from './context'
import type { Profile, State } from './types'
import { Directory, OrderPad } from './order'
import { MenuPage, Combos, Rewards } from './catalogue'
import { Purchases, Team, Tenants, SettingsPage, Customers } from './office'
import { Dashboard } from './overview'
import { RoleGuide } from './roles'
import { owners, manage as lead, purchase as buy, billing as cash, prepare, platformOnly } from './access'
import { Offers } from './offers'
import { Queue, Tables } from './service'
type Route = [string, string, LucideIcon, string[]]
export const routes: Route[] = [
  ['dashboard', 'Overview', House, lead],
  ['pos', 'New order', Monitor, cash],
  ['orders', 'Orders', ReceiptText, cash],
  ['kitchen', 'Kitchen', ChefHat, prepare],
  ['tables', 'Tables & QR', Grid2x2, cash],
  ['menu', 'Menu', BookOpen, lead],
  ['combos', 'Combos', Boxes, lead],
  ['catalog', 'Global products', UtensilsCrossed, lead],
  ['purchases', 'Purchases', ShoppingBasket, buy],
  ['inventory', 'Inventory', Package, buy],
  ['offers', 'Offers', Tags, lead],
  ['customers', 'Customers', Users, cash],
  ['rewards', 'Surprise box', Gift, owners],
  ['reports', 'Reports', ChartColumn, lead],
  ['staff', 'Team', Users, owners],
  ['roles', 'Roles & privileges', ShieldCheck, owners],
  ['tenants', 'Organizations', Building2, platformOnly],
  ['settings', 'Settings', Settings, lead],
]
function Auth({ register }: { register: boolean }) {
  return (
    <div className="auth-v">
      <div className="auth-inner">
        <div className="bill-line">
          <Mark />
          <ThemeSwitch />
        </div>
        <div>
          <h1>
            {register ? (
              <>
                Open your <em>restaurant</em>
              </>
            ) : (
              <>
                Welcome <em>back</em>
              </>
            )}
          </h1>
          <p>
            {register
              ? 'Start with a ready-to-edit menu and 12 tables.'
              : 'Sign in to manage your restaurant.'}
          </p>
        </div>
        <Save
          label={register ? 'Create restaurant' : 'Sign in'}
          save={async (f) => {
            await request(register ? '/signup' : '/login', Object.fromEntries(f))
            sessionStorage.removeItem('outlet')
            location.assign('/dashboard')
          }}
        >
          {register && <SignUpFields />}
          <Credentials newUser={register} />
        </Save>
        <p>
          {register ? 'Already have an account? ' : 'New to Tavlo? '}
          <a href={register ? '/login' : '/signup'}>{register ? 'Sign in' : 'Create restaurant'}</a>
        </p>
        <a href="/restaurants" className="diner-entry">
          <UtensilsCrossed size={18} />
          Ordering food? Continue as a guest <ChevronRight size={17} />
        </a>
      </div>
    </div>
  )
}
export default function Live({ page }: { page: string }) {
  if (page === 'login' || page === 'signup') return <Auth register={page === 'signup'} />
  if (page === 'guest' || page === 'restaurants' || page === 'visits') return <Directory />
  if (page === 'welcome') return <LoadingHome />
  return <Workspace start={page} />
}
function LoadingHome() {
  useEffect(() => location.replace('/'), [])
  return <Loading scene="home" />
}
function Workspace({ start }: { start: string }) {
  const [profile, identify] = useState<Profile>(),
    [data, set] = useState<State>(),
    [id, select] = useState(''),
    [error, fail] = useState(''),
    [page, change] = useState(start),
    [notice, tell] = useState('')
  const [adding, add] = useState(false),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined),
    serial = useRef(0)
  const [pending, setPending] = useState(false)
  async function init() {
    try {
      const p = await request<Profile>('/me')
      const key = sessionStorage.getItem('outlet')
      const selected = p.restaurants.find((r) => r.id === key) || p.restaurants[0]
      const first = routes.find(([, , , roles]) => p.user.root || roles.includes(p.user.role))
      if (
        first &&
        !routes.some(([path, , , roles]) => path === start && (p.user.root || roles.includes(p.user.role)))
      ) {
        history.replaceState(null, '', '/' + first[0])
        change(first[0])
      }
      identify(p)
      if (selected) select(selected.id)
    } catch (e) {
      fail((e as Error).message)
    }
  }
  useEffect(() => {
    void init()
    function pop() {
      change(location.pathname.split('/')[1])
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  async function refresh() {
    if (!id) return
    const check = ++serial.current
    try {
      const fresh = await request<State>('/restaurants/' + id + '/workspace')
      if (check === serial.current) {
        set(fresh)
        fail('')
      }
    } catch (e) {
      if (check === serial.current) {
        fail((e as Error).message)
        set(undefined)
      }
    }
  }
  useEffect(() => {
    if (!id) return
    void refresh()
    const interval = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 6000)
    return () => {
      clearInterval(interval)
      serial.current++
    }
  }, [id])
  function toast(s: string) {
    tell(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => tell(''), 3500)
  }
  function go(path: string) {
    if (path === page) {
      window.scrollTo(0, 0)
      return
    }
    change(path.split('?')[0])
    history.pushState(null, '', '/' + path)
    window.scrollTo(0, 0)
  }
  async function write(route: string, body: unknown, method = 'POST') {
    if (pending) throw Error('Please wait for the previous change.')
    setPending(true)
    try {
      await request('/restaurants/' + id + route, body, method)
      await refresh()
      toast('Saved')
    } finally {
      setPending(false)
    }
  }
  function choose(value: string) {
    if (value === id) return
    sessionStorage.setItem('outlet', value)
    set(undefined)
    select(value)
    go('dashboard')
  }
  if (!profile || (id && !data)) return <Loading error={error} />
  const u = profile.user
  const allowed = routes.filter(([, , , roles]) => u.root || roles.includes(u.role))
  const here = allowed.find(([s]) => s === page)?.[0] || allowed[0][0]
  const signout = async () => {
    await request('/logout', {})
    sessionStorage.removeItem('outlet')
    location.assign('/login')
  }
  if (!data && u.root)
    return (
      <div className="studio">
        <main className="work-v vstack">
          <div className="bill-line">
            <Mark />
            <Button variant="outline" onClick={signout}>
              Sign out
            </Button>
          </div>
          <Tenants />
        </main>
      </div>
    )
  if (!data)
    return (
      <div className="load-v">
        <Mark />
        <Button onClick={() => add(true)}>Create first restaurant</Button>
        <Button variant="outline" onClick={signout}>
          Sign out
        </Button>
        {adding && <AddShop close={() => add(false)} />}
      </div>
    )
  const table = here === 'pos' ? Number(new URLSearchParams(location.search).get('table')) : 0
  const appending = here === 'pos' ? new URLSearchParams(location.search).get('append') : null
  const fromTable = Number.isInteger(table) && table > 0 && table <= data.restaurant.tables
  const pages: Record<string, React.ReactNode> = {
    dashboard: <Dashboard />,
    orders: <Queue />,
    kitchen: <Queue kitchen />,
    tables: <Tables />,
    catalog: <MenuPage key={'catalog' + id} global />,
    menu: <MenuPage key={'menu' + id} />,
    combos: <Combos />,
    purchases: <Purchases />,
    inventory: <Purchases stock />,
    offers: <Offers />,
    customers: <Customers />,
    reports: <Dashboard reports />,
    rewards: <Rewards />,
    tenants: <Tenants />,
    staff: <Team />,
    roles: <RoleGuide />,
    settings: <SettingsPage />,
    pos: (
      <>
        <Head
          title={
            appending ? (
              'Add items'
            ) : fromTable ? (
              <>
                New order · <em>Table {table}</em>
              </>
            ) : (
              <>
                New <em>order</em>
              </>
            )
          }
          subtitle={fromTable ? data.restaurant.name : 'Choose dishes, then assign a table in the cart.'}
        >
          <Button variant="outline" onClick={() => go(fromTable ? 'tables' + location.search : 'tables')}>
            <ArrowLeft /> {fromTable ? 'Back to table ' + table : 'View tables'}
          </Button>
        </Head>
        <OrderPad
          key={appending ?? 'pos'}
          book={data}
          after={async (servedTable) => {
            await refresh()
            go(
              appending
                ? 'orders'
                : fromTable
                  ? 'tables' + (Number(servedTable) === table ? location.search : '?table=' + servedTable)
                  : 'orders',
            )
          }}
        />
      </>
    ),
  }
  return (
    <Context.Provider value={{ data, profile, refresh, go, write, toast }}>
      <Shell items={allowed} here={here} choose={choose} add={() => add(true)} signout={signout}>
        {pages[here]}
      </Shell>
      {notice && (
        <div className="pop-v" role="status">
          {notice}
        </div>
      )}
      {adding && <AddShop orgId={data.restaurant.orgId} close={() => add(false)} />}
    </Context.Provider>
  )
}
function AddShop({ close, orgId }: { close: () => void; orgId?: string }) {
  return (
    <Sheet
      title="Add restaurant"
      description="This restaurant shares your organization but has its own menu and data."
      close={close}
    >
      <Save
        label="Create restaurant"
        save={async (f) => {
          const r = await request<{ id: string }>('/restaurants', { ...Object.fromEntries(f), orgId })
          sessionStorage.setItem('outlet', r.id)
          location.assign('/dashboard')
        }}
      >
        <Field name="name" label="Restaurant name" />
        <Field name="city" label="City" />
      </Save>
    </Sheet>
  )
}
