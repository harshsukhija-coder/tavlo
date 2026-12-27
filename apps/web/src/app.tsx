'use client'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ArrowRight,
  Bell,
  Building2,
  CalendarCheck,
  ChefHat,
  ChevronDown,
  ChevronsUpDown,
  CircleHelp,
  Command,
  ContactRound,
  HandPlatter,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  Moon,
  Package,
  PanelLeft,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Sun,
  Users,
  Utensils,
  ChartColumn,
  Monitor,
  BookOpen,
  Plug,
  Clock,
  House,
  Ellipsis,
  OctagonAlert,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  AppContext,
  Logo,
  MenuBox,
  Modal,
  Find,
  Empty,
  initials,
  Form,
  Input,
  Select,
  Toggle,
  field,
  useApp,
} from './ui'
import { seed, tenants as examples } from './seed'
import {
  type Tenant,
  type Outlet,
  type Data,
  type Employee,
  type Ticket,
  commit,
  storageKey,
  quantity,
  scoped,
  scopeOf,
  isActive,
  uid,
} from './model'
import { screens, allowed, home, type Screen } from './routes'
import Dashboard from './dashboard'
import { POS, Detail, Orders, Kitchen, Tables, Reservations, Day, Tokens } from './operations'
import { MenuPage, Inventory, People, Reports, Campaigns } from './management'
import { Tenants, SettingsPage, Public, Support, Integrations } from './platform'

type Nav = [Screen, string, LucideIcon]
const groups: [string, Nav[]][] = [
  [
    'Operations',
    [
      ['dashboard', 'Dashboard', LayoutDashboard],
      ['pos', 'Point of sale', Monitor],
      ['orders', 'Orders', ReceiptText],
      ['tables', 'Tables', LayoutGrid],
      ['kitchen', 'Kitchen', ChefHat],
    ],
  ],
  [
    'Management',
    [
      ['menu', 'Menu', BookOpen],
      ['inventory', 'Inventory', Package],
      ['customers', 'Customers', Users],
      ['staff', 'Staff', ContactRound],
      ['reports', 'Reports', ChartColumn],
    ],
  ],
  [
    'Administration',
    [
      ['tenants', 'Tenants', Building2],
      ['settings', 'Settings', Settings],
    ],
  ],
]
const extra: Nav[] = [
  ['reservations', 'Reservations', CalendarCheck],
  ['day', 'Day & cash', Clock],
  ['purchases', 'Purchases', ShoppingBag],
  ['campaigns', 'Campaigns', HandPlatter],
  ['integrations', 'Integrations', Plug],
  ['support', 'Help & support', CircleHelp],
  ['guest', 'Guest ordering', Utensils],
  ['tokens', 'Token display', Monitor],
]
const paths: Partial<Record<Screen, Screen>> = {
  purchases: 'inventory',
  campaigns: 'customers',
  integrations: 'settings',
  reservations: 'tables',
  tokens: 'kitchen',
}
const nav = [...groups.flatMap(([, g]) => g), ...extra]
const registry = 'tavlo.tenants.v1'
type Session = { list: Tenant[]; tenant: Tenant; outlet: Outlet; data: Data; user: Employee }
function load(list: Tenant[], tenant: Tenant, outlet: Outlet, userId = 'owner'): Session {
  const scope = { org_id: tenant.id, outlet_id: outlet.id }
  const saved = localStorage.getItem(storageKey(scope))
  const data: Data = saved
    ? JSON.parse(saved)
    : seed(
        scope,
        examples.some((t) => t.outlets.some((o) => o.id === outlet.id)),
      )
  if (!scoped(data, scope) || [...data.orders, ...data.stock, ...data.audit].some((t) => !scoped(t, scope)))
    throw Error('Outlet data mismatch')
  const user = data.staff.find((s) => s.id === userId) || data.staff[0]
  return { list, tenant, outlet, data, user }
}
function current() {
  const key = window.location.pathname.split('/')[2] as Screen
  return screens.includes(key) ? key : 'dashboard'
}
function Shell({
  children,
  search,
  menu,
  setMenu,
}: {
  children: React.ReactNode
  search: () => void
  menu: boolean
  setMenu: (s: boolean) => void
}) {
  const {
    tenant,
    outlet,
    tenants,
    switchTo,
    user,
    go,
    order,
    data,
    newTenant,
    addOutlet,
    screen,
    theme,
    toggleTheme,
    logout,
    offline,
  } = useApp()
  const [collapsed, collapse] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!menu) return
    const trigger = document.activeElement as HTMLElement
    const media = window.matchMedia('(min-width: 1001px)')
    const close = () => setMenu(false)
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    closeRef.current?.focus({ preventScroll: true })
    window.addEventListener('keydown', onKey)
    media.addEventListener('change', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      media.removeEventListener('change', close)
      trigger?.focus({ preventScroll: true })
    }
  }, [menu, setMenu])
  const can = (s: Screen) => allowed(user.role, s)
  const count = data.orders.filter(isActive).length
  const low = data.materials.filter((m) => quantity(data, m.id) <= m.min)
  const ready = data.orders.filter((o) => o.stage === 'Ready' && !o.void)
  const admin = can('tenants')
  return (
    <div className={'shell ' + (collapsed ? 'compact ' : '') + (menu ? 'mobile-open' : '')}>
      {menu && <button className="shade" aria-label="Dismiss menu" onClick={() => setMenu(false)} />}
      <aside>
        <div className="brand">
          <button aria-label="Home" onClick={() => go(home(user.role))}>
            <Logo />
          </button>
          <button
            className="icon-btn desktop-only"
            aria-label="Toggle sidebar"
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft size={18} />
          </button>
          <button
            className="mobile-only icon-btn"
            aria-label="Close navigation"
            ref={closeRef}
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {groups.map(
            ([title, items]) =>
              items.some(([s]) => can(s)) && (
                <div key={title} className="nav-section">
                  <p>{title}</p>
                  {items.map(
                    ([s, label, Icon]) =>
                      can(s) && (
                        <button
                          key={s}
                          title={label}
                          aria-label={label}
                          aria-current={s === (paths[screen] || screen) ? 'page' : undefined}
                          onClick={() => go(s)}
                        >
                          <Icon size={19} />
                          <span>{label}</span>
                          {s === 'orders' && count > 0 && <b>{count}</b>}
                        </button>
                      ),
                  )}
                </div>
              ),
          )}
          <div className="nav-section">
            <p>More tools</p>
            {extra
              .filter(([s]) => can(s))
              .map(([s, label, Icon]) => (
                <button
                  key={s}
                  title={label}
                  aria-label={'Go to ' + label}
                  aria-current={screen === s ? 'page' : undefined}
                  onClick={() => go(s)}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                </button>
              ))}
          </div>
        </nav>
        {can('day') && (
          <button className="drawer-day" onClick={() => go('day')}>
            <Clock size={17} />
            {data.day.open ? 'Day open' : 'Day closed'}
            <ArrowRight size={16} />
          </button>
        )}
        <div className="profile">
          <MenuBox
            name="Profile"
            className="account"
            align="up"
            trigger={
              <>
                <span className="avatar">{initials(user.name)}</span>
                <span>
                  <b>{user.name}</b>
                  <small>{user.role} · Demo</small>
                </span>
                <ChevronsUpDown size={16} />
              </>
            }
          >
            <button onClick={() => go('support')}>
              <CircleHelp />
              Help & support
            </button>
            <button onClick={() => go('welcome')}>
              <Store />
              About Tavlo
            </button>
            <button onClick={logout}>
              <LogOut />
              Switch user / sign out
            </button>
          </MenuBox>
        </div>
      </aside>
      <div className="workspace" inert={menu}>
        <header>
          <button
            aria-label="Open navigation"
            aria-expanded={menu}
            className="mobile-only mobile-brand"
            onClick={() => setMenu(true)}
          >
            <Logo />
          </button>
          <div className="restaurant-switch">
            <MenuBox
              name="Switch tenant"
              align="left"
              className="tenant-button"
              trigger={
                <>
                  <span className="shop">
                    <Store size={19} />
                  </span>
                  <b>{tenant.name}</b>
                  <ChevronDown size={15} />
                </>
              }
            >
              <p>Switch tenant</p>
              {(admin ? tenants : [tenant])
                .filter((t) => t.status !== 'Suspended')
                .map((t) => (
                  <button key={t.id} onClick={() => t.id !== tenant.id && switchTo(t, t.outlets[0])}>
                    {t.name}
                    {tenant.id === t.id && <Check className="ml-auto" />}
                  </button>
                ))}
              {admin && (
                <>
                  <hr />
                  <button onClick={newTenant}>
                    <Plus />
                    Add tenant
                  </button>
                  <button onClick={() => go('tenants')}>
                    <Building2 />
                    Manage tenants
                  </button>
                </>
              )}
            </MenuBox>
            <span className="slash">/</span>
            <MenuBox
              name="Switch outlet"
              align="left outlet-menu"
              className="outlet-button"
              trigger={
                <>
                  <MapPin size={16} />
                  <span>{outlet.name}</span>
                  <ChevronDown size={15} />
                </>
              }
            >
              <p>Switch outlet</p>
              {(admin ? tenant.outlets : [outlet]).map((o) => (
                <button key={o.id} onClick={() => o.id !== outlet.id && switchTo(tenant, o)}>
                  {o.name}
                  {o.id === outlet.id && <Check className="ml-auto" />}
                </button>
              ))}
              {admin && (
                <button onClick={addOutlet}>
                  <Plus />
                  Add outlet
                </button>
              )}
            </MenuBox>
          </div>
          <div className="tools">
            <button className="global-search" onClick={search} aria-label="Search">
              <Search size={17} />
              <span>Search...</span>
              <kbd>
                <Command size={11} /> K
              </kbd>
            </button>
            {can('day') && (
              <button className={'day-status ' + (data.day.open ? '' : 'closed')} onClick={() => go('day')}>
                <i />
                {data.day.open ? 'Day open' : 'Day closed'}
              </button>
            )}
            <span className="divide" />
            <button className="icon-btn theme" aria-label="Toggle theme" onClick={toggleTheme}>
              {theme === 'light' ? <Moon /> : <Sun />}
            </button>
            <MenuBox
              name="Notifications"
              className="icon-btn"
              trigger={
                <>
                  <Bell />
                  {!!(low.length + ready.length) && <i className="alert-dot" />}
                </>
              }
            >
              <p>Notifications</p>
              {low.length > 0 && can('inventory') && (
                <button onClick={() => go('inventory')}>
                  <Package />
                  {low.length} low stock items
                </button>
              )}
              {ready.length > 0 && can('orders') && (
                <button onClick={() => go('orders')}>
                  <ChefHat />
                  {ready.length} orders ready
                </button>
              )}
              <button onClick={() => go('support')}>
                <CircleHelp />
                Help & support
              </button>
            </MenuBox>
          </div>
        </header>
        {offline && (
          <div className="notice">
            <WifiOff size={16} />
            Offline · changes are saved on this browser
          </div>
        )}
        <main key={screen}>{children}</main>
        <div className="dock" role="navigation" aria-label="Quick actions">
          {(
            [
              ['dashboard', 'Home', House],
              ['orders', 'Orders', ReceiptText],
              ['pos', 'New order', Plus],
              ['tables', 'Tables', LayoutGrid],
              ['kitchen', 'Kitchen', ChefHat],
            ] as Nav[]
          )
            .filter(([s]) => can(s) && !(s === 'kitchen' && can('pos')))
            .map(([s, label, Icon]) => (
              <button
                key={s}
                aria-label={label}
                aria-current={s === screen ? 'page' : undefined}
                className={s === 'pos' ? 'create' : ''}
                onClick={() => (s === 'pos' ? order() : go(s))}
              >
                <Icon size={s === 'pos' ? 27 : 22} />
                {s !== 'pos' && <span>{label}</span>}
              </button>
            ))}
          <button aria-label="More" aria-expanded={menu} onClick={() => setMenu(true)}>
            <Ellipsis size={22} />
            <span>More</span>
          </button>
        </div>
      </div>
    </div>
  )
}
function SearchDialog({ close }: { close: () => void }) {
  const { data, user, go, inspect } = useApp(),
    [query, set] = useState('')
  const match = (s: string) => s.toLowerCase().includes(query.toLowerCase())
  const results = nav.filter(([s, name]) => allowed(user.role, s) && match(name))
  const orders =
    query && allowed(user.role, 'orders')
      ? data.orders.filter((o) => match('#' + o.no + ' ' + o.table + ' ' + (o.invoice || ''))).slice(0, 6)
      : []
  return (
    <Modal title="Search workspace" close={close}>
      <Find value={query} set={set} placeholder="Find a page, table or order number" />
      <div className="results">
        {orders.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              close()
              inspect(t)
            }}
          >
            <ReceiptText />#{t.no} · {t.type} {t.table}
          </button>
        ))}
        {results.map(([s, label, Icon]) => (
          <button key={s} onClick={() => go(s)}>
            <Icon />
            {label}
            <ArrowRight className="ml-auto" />
          </button>
        ))}
        {!results.length && !orders.length && <Empty />}
      </div>
    </Modal>
  )
}
function AddDialog({ close, org }: { close: () => void; org: boolean }) {
  const { tenant, tenants, switchTo, saveTenants, user } = useApp()
  return (
    <Modal title={org ? 'Add tenant' : 'Add outlet'} close={close}>
      <Form
        label={org ? 'Create tenant' : 'Create outlet'}
        save={(f) => {
          const name = field(f, 'name')
          if (org && tenants.some((t) => t.name.toLowerCase() === name.toLowerCase()))
            throw Error('Tenant name already exists.')
          const o = { id: uid(), name: field(f, 'outlet'), city: field(f, 'city') }
          if (!org && tenant.outlets.some((a) => a.name.toLowerCase() === o.name.toLowerCase()))
            throw Error('Outlet already exists.')
          const t = org
            ? {
                id: uid(),
                name,
                plan: field(f, 'plan'),
                status: 'Trial',
                outlets: [o],
                email: field(f, 'email'),
              }
            : { ...tenant, outlets: [...tenant.outlets, o] }
          const d = seed({ org_id: t.id, outlet_id: o.id }, false, f.has('sample'))
          d.staff[0].name = org ? field(f, 'owner') || 'Restaurant Owner' : user.name
          localStorage.setItem(storageKey(d), JSON.stringify(d))
          if (!saveTenants(org ? [...tenants, t] : tenants.map((b) => (b.id === t.id ? t : b))))
            return false
          close()
          switchTo(t, o)
        }}
      >
        {org && (
          <>
            <Input label="Restaurant or business name" name="name" placeholder="e.g. Amber Kitchen" />
            <Input label="Owner name" name="owner" required={false} />
            <Input label="Owner email" name="email" type="email" required={false} />
            <Select label="Trial plan" name="plan" items={['Starter', 'Growth', 'Chain']} />
          </>
        )}
        <div className="pair">
          <Input label="Outlet name" name="outlet" placeholder="e.g. Downtown" />
          <Input label="City" name="city" />
        </div>
        <Toggle name="sample" label="Start with the sample menu" defaultChecked />
        <p className="muted">This creates a local demo workspace and opens it immediately.</p>
      </Form>
    </Modal>
  )
}
export default function App() {
  const [session, setSession] = useState<Session>(),
    ref = useRef<Session | null>(null)
  const [screen, setScreen] = useState<Screen>('dashboard'),
    [error, setError] = useState('')
  const [dialog, setDialog] = useState(''),
    [info, setInfo] = useState(''),
    timeout = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [offline, setOffline] = useState(false),
    [menu, setMenu] = useState(false),
    [theme, setTheme] = useState('dark'),
    [low, setLow] = useState(false)
  const [detail, setDetail] = useState(''),
    [edit, setEdit] = useState<{ ticket?: Ticket; table?: string; key: string }>()
  function update(s: Session) {
    ref.current = s
    setSession(s)
  }
  function notify(s: string) {
    clearTimeout(timeout.current)
    setInfo(s)
    timeout.current = setTimeout(() => setInfo(''), 3500)
  }
  function close() {
    setDialog('')
    setMenu(false)
    setDetail('')
  }
  function go(page: Screen) {
    close()
    if (page !== 'pos') setEdit(undefined)
    setScreen(page)
    if (current() !== page)
      history.pushState(null, '', page === 'dashboard' ? '/training' : '/training/' + page)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    function init() {
      try {
        const list: Tenant[] = JSON.parse(localStorage.getItem(registry) || 'null') || examples
        const query = new URLSearchParams(location.search)
        const fromLink = current() === 'guest' && query.has('tenant')
        const [id, out, user] = fromLink
          ? [query.get('tenant'), query.get('outlet'), 'owner']
          : JSON.parse(sessionStorage.getItem('active') || '[]')
        const t =
          list.find((l) => l.id === id && l.status !== 'Suspended') ||
          list.find((l) => l.status !== 'Suspended')!
        const o = t.outlets.find((o) => o.id === out) || t.outlets[0]
        if (fromLink && (id !== t.id || out !== o.id))
          throw Error('This menu is unavailable in this browser.')
        update(load(list, t, o, user))
        setTheme(localStorage.getItem('tavlo-appearance') === 'pearl' ? 'light' : 'dark')
        setLow(localStorage.getItem('low') === 'true')
        setScreen(
          sessionStorage.getItem('locked') &&
            !['welcome', 'pricing', 'signup', 'guest', 'demo'].includes(current())
            ? 'login'
            : current(),
        )
      } catch (e) {
        setError((e as Error).message)
      }
    }
    function network() {
      setOffline(!navigator.onLine)
    }
    function sync(e: StorageEvent) {
      if (e.key === registry || (ref.current && e.key === storageKey(ref.current.data))) init()
    }
    function pop() {
      setEdit(undefined)
      setScreen(current())
      close()
    }
    function keys(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !['guest', 'login', 'signup', 'welcome', 'demo', 'pricing'].includes(current()) &&
        !document.querySelector('dialog') &&
        !sessionStorage.getItem('locked')
      ) {
        e.preventDefault()
        setDialog('search')
      }
    }
    init()
    network()
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker
        .register('/sw.js', { scope: '/training' })
        .catch(() => notify('Offline reload unavailable'))
    window.addEventListener('online', network)
    window.addEventListener('offline', network)
    window.addEventListener('popstate', pop)
    window.addEventListener('keydown', keys)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('online', network)
      window.removeEventListener('offline', network)
      window.removeEventListener('popstate', pop)
      window.removeEventListener('keydown', keys)
      window.removeEventListener('storage', sync)
    }
  }, [])
  if (error)
    return (
      <div className="loading">
        <OctagonAlert />
        {error}
        <a href="/training">Return home</a>
      </div>
    )
  if (!session)
    return (
      <div className="loading">
        <Logo />
        Opening workspace…
      </div>
    )
  const { list, tenant, outlet, data, user } = session
  const isPublic = ['welcome', 'pricing', 'signup', 'login', 'demo'].includes(screen)
  const locked = !!sessionStorage.getItem('locked')
  const route =
    locked && !isPublic && screen !== 'guest'
      ? 'login'
      : allowed(user.role, screen)
        ? screen
        : home(user.role)
  const manager = ['Owner', 'Outlet manager', 'Platform admin'].includes(user.role)
  function write(message: string, fn: (copy: Data) => void, key?: string) {
    try {
      const s = ref.current!
      if (!scoped(s.data, data)) throw Error('Outlet changed. Try again.')
      const dbKey = storageKey(s.data)
      const saved = localStorage.getItem(dbKey)
      if (saved && JSON.parse(saved).version !== s.data.version)
        throw Error('Data changed in another tab. Refresh to continue.')
      const next = commit(s.data, scopeOf(data), user.name, message, fn, key)
      localStorage.setItem(dbKey, JSON.stringify(next))
      update({ ...s, data: next, user: next.staff.find((u) => u.id === s.user.id) || s.user })
      return true
    } catch (e) {
      notify((e as Error).message)
      return false
    }
  }
  function switchTo(t: Tenant, o: Outlet) {
    const next = load(ref.current!.list, t, o)
    update(next)
    sessionStorage.setItem('active', JSON.stringify([t.id, o.id, 'owner']))
    sessionStorage.removeItem('locked')
    setEdit(undefined)
    go('dashboard')
    notify('Switched to ' + t.name + ' · ' + o.name)
  }
  function saveTenants(items: Tenant[]) {
    try {
      localStorage.setItem(registry, JSON.stringify(items))
      const t = items.find((t) => t.id === tenant.id)!
      update({
        ...ref.current!,
        list: items,
        tenant: t,
        outlet: t.outlets.find((o) => o.id === outlet.id)!,
      })
      return true
    } catch {
      notify('Could not save tenant details')
      return false
    }
  }
  function order(ticket?: Ticket, table?: string) {
    setEdit({ ticket, table, key: uid() })
    go('pos')
  }
  const selected = data.orders.find((t) => t.id === detail)
  const pages: Record<Screen, React.ReactNode> = {
    dashboard: <Dashboard />,
    pos: <POS key={edit?.key} initial={edit?.ticket} table={edit?.table} />,
    orders: <Orders />,
    tables: <Tables />,
    kitchen: <Kitchen />,
    reservations: <Reservations />,
    day: <Day />,
    tokens: <Tokens />,
    guest: <POS guest />,
    menu: <MenuPage />,
    inventory: <Inventory />,
    purchases: <Inventory purchases />,
    staff: <People staff />,
    customers: <People />,
    campaigns: <Campaigns />,
    reports: <Reports />,
    tenants: <Tenants />,
    settings: <SettingsPage />,
    integrations: <Integrations />,
    support: <Support />,
    login: <Public />,
    welcome: <Public />,
    pricing: <Public />,
    signup: <Public />,
    demo: <Public />,
  }
  return (
    <AppContext.Provider
      value={{
        data,
        tenant,
        outlet,
        tenants: list,
        user,
        manager,
        screen: route,
        offline,
        write,
        notify,
        switchTo,
        saveTenants,
        order,
        inspect: (t) => setDetail(t.id),
        go,
        newTenant: () => setDialog('tenant'),
        addOutlet: () => setDialog('outlet'),
        login: (u) => {
          sessionStorage.removeItem('locked')
          sessionStorage.setItem('active', JSON.stringify([tenant.id, outlet.id, u.id]))
          update({ ...session, user: u })
          setEdit(undefined)
          go(home(u.role))
        },
        logout: () => {
          sessionStorage.setItem('locked', '1')
          go('login')
        },
        theme,
        toggleTheme: () => {
          const v = theme === 'dark' ? 'light' : 'dark'
          setTheme(v)
          localStorage.setItem('tavlo-appearance', v === 'light' ? 'pearl' : 'night')
          document.documentElement.classList.toggle('pearl', v === 'light')
        },
        low,
        toggleLow: () => {
          localStorage.setItem('low', String(!low))
          setLow(!low)
        },
      }}
    >
      <div className={'app ' + theme + (low ? ' low' : '')} key={outlet.id + user.id}>
        {isPublic || route === 'login' || route === 'guest' ? (
          <main className="public">{pages[route]}</main>
        ) : (
          <Shell search={() => setDialog('search')} menu={menu} setMenu={setMenu}>
            {pages[route]}
          </Shell>
        )}
        {dialog === 'search' && <SearchDialog close={close} />}
        {(dialog === 'tenant' || dialog === 'outlet') && (
          <AddDialog org={dialog === 'tenant'} close={close} />
        )}
        {selected && <Detail ticket={selected} close={() => setDetail('')} />}
        {info && (
          <div className="toast" role="status">
            {info}
          </div>
        )}
      </div>
    </AppContext.Provider>
  )
}
