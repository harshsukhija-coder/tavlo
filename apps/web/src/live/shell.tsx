'use client'
import { Choice } from './choice'
import { useState, useEffect, useRef, type ReactNode, type KeyboardEvent } from 'react'
import { Dialog } from 'radix-ui'
import {
  ArrowUpRight,
  ChevronRight,
  ChevronsUpDown,
  Command,
  BookOpen,
  LogOut,
  Menu,
  Moon,
  Plus,
  QrCode,
  Search,
  Store,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useStudio } from './context'
import { Mark, Sheet, Input } from './shared'

type NavItem = [string, string, LucideIcon, string[]]
const groups = [
  ['Service', ['dashboard', 'pos', 'orders', 'kitchen', 'tables']],
  ['Menu', ['menu', 'combos', 'offers', 'catalog']],
  ['Business', ['purchases', 'inventory', 'customers', 'rewards', 'reports']],
  ['Workspace', ['staff', 'roles', 'tenants', 'settings']],
] as const
const aliases: Record<string, string> = {
  pos: 'point of sale billing counter',
  orders: 'bills payments receipts',
  staff: 'roles employees',
  roles: 'access permissions team rights staff guide',
  tenants: 'organization restaurants',
  inventory: 'stock ingredients',
  purchases: 'supplier procurement',
  catalog: 'catalogue items',
  offers: 'deals buy get free percentage promotion discounts',
  customers: 'birthdays visits history',
  rewards: 'loyalty free gifts visits',
  tables: 'qr dine in',
  dashboard: 'home dashboard',
}
export function ThemeSwitch() {
  const [light, set] = useState(false)
  useEffect(() => {
    function sync() {
      try {
        const current = localStorage.getItem('tavlo-appearance') === 'pearl'
        document.documentElement.classList.toggle('pearl', current)
        set(current)
      } catch {}
    }
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener('pageshow', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [])
  return (
    <button
      className="round-key"
      aria-label={light ? 'Use dark theme' : 'Use light theme'}
      title={light ? 'Dark theme' : 'Light theme'}
      onClick={() => {
        const newValue = !light
        document.documentElement.classList.toggle('pearl', newValue)
        set(newValue)
        try {
          localStorage.setItem('tavlo-appearance', newValue ? 'pearl' : 'night')
        } catch {}
      }}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  )
}
export function Shell({
  items,
  here,
  choose,
  add,
  signout,
  children,
}: {
  items: NavItem[]
  here: string
  choose: (id: string) => void
  add: () => void
  signout: () => void
  children: ReactNode
}) {
  const { profile, data, go } = useStudio()
  const u = profile.user,
    r = data.restaurant
  const [mobile, toggle] = useState(false),
    [query, search] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const active = data.orders.filter((o) => !['Completed', 'Cancelled'].includes(o.stage)).length
  const canServe = u.role !== 'buyer' && u.role !== 'kitchen'
  const quick = (
    canServe ? ['dashboard', 'orders', 'pos', 'tables'] : ['kitchen', 'purchases', 'inventory']
  )
    .map((k) => items.find(([p]) => p === k))
    .filter((a): a is NavItem => !!a)
  const results = items.filter(([path, n]) =>
    (n + ' ' + (aliases[path] || '')).toLowerCase().includes(query?.trim().toLowerCase() || ''),
  )
  const title = items.find(([p]) => p === here)?.[1]
  function navigate(path: string) {
    toggle(false)
    search(null)
    go(path)
  }
  useEffect(() => {
    document.title = title + ' · ' + r.name + ' | Tavlo'
  }, [title, r.name])
  useEffect(() => {
    const breakpoint = matchMedia('(min-width: 961px)')
    function close() {
      toggle(false)
      search(null)
    }
    function shortcut(e: globalThis.KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (document.querySelector('[role=dialog]')) return
        search('')
      }
    }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('popstate', close)
    breakpoint.addEventListener('change', close)
    return () => {
      window.removeEventListener('keydown', shortcut)
      window.removeEventListener('popstate', close)
      breakpoint.removeEventListener('change', close)
    }
  }, [])
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && results[0]) navigate(results[0][0])
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const buttons = Array.from(e.currentTarget.querySelectorAll('input,button')) as HTMLElement[]
    const i = buttons.indexOf(e.target as HTMLElement)
    buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
  }
  const rail = (
    <>
      <div className="rail-logo">
        <Mark />
        {mobile && (
          <Dialog.Close className="round-key" aria-label="Close menu">
            <X />
          </Dialog.Close>
        )}
      </div>
      <div className="outlet-bar">
        <label className="switcher">
          <span
            className="store-indicator"
            data-open={r.open}
            title={r.open ? 'Open for orders' : 'Ordering paused'}
          >
            <Store size={18} />
          </span>
          <span>
            <b>{r.name}</b>
            <small>{r.city}</small>
          </span>
          <ChevronsUpDown size={16} />
          <Choice
            aria-label="Restaurant"
            value={r.id}
            onValueChange={(v) => {
              toggle(false)
              choose(v)
            }}
          >
            {profile.restaurants.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.id === r.id ? r.name : shop.name} · {shop.id === r.id ? r.city : shop.city}
              </option>
            ))}
          </Choice>
        </label>
        {u.role === 'owner' && (
          <button
            aria-label="Add restaurant"
            title="Add restaurant"
            onClick={() => {
              toggle(false)
              add()
            }}
          >
            <Plus size={17} />
          </button>
        )}
      </div>
      <nav className="rail-links" aria-label="Workspace">
        {groups.map(([name, paths]) => {
          const group = items.filter(([p]) => paths.some((s) => s === p))
          if (!group.length) return null
          return (
            <section key={name}>
              <p>{name}</p>
              {group.map(([path, label, Icon]) => (
                <button
                  key={path}
                  onClick={() => navigate(path)}
                  aria-current={path === here ? 'page' : undefined}
                >
                  <Icon />
                  {label}
                  {path === 'orders' && !!active && <b>{active}</b>}
                </button>
              ))}
            </section>
          )
        })}
        {canServe && (
          <a href={'/dine/' + r.id} target="_blank" rel="noreferrer" className="mobile-link">
            <QrCode />
            Guest menu
            <ArrowUpRight />
          </a>
        )}
        <a className="mobile-link" href="/guide" target="_blank" rel="noreferrer">
          <BookOpen />
          Action guide
          <ArrowUpRight />
        </a>
      </nav>
      <div className="account-line">
        <span>{u.name.slice(0, 1).toUpperCase()}</span>
        <div>
          <b>{u.name}</b>
          <small>{u.root ? 'Root admin' : u.role}</small>
        </div>
        <button aria-label="Sign out" onClick={signout}>
          <LogOut size={18} />
        </button>
      </div>
    </>
  )
  return (
    <div className="studio">
      {!mobile && <aside className="desk-rail">{rail}</aside>}
      <Dialog.Root open={mobile} onOpenChange={toggle}>
        <Dialog.Portal>
          <Dialog.Overlay className="veil" />
          <Dialog.Content
            className="drawer-v"
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              trigger.current?.focus({ preventScroll: true })
            }}
          >
            <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
            {rail}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <main className="office-v">
        <header className="utility-v">
          <button
            ref={trigger}
            className="round-key menu-key"
            aria-label="Open menu"
            aria-expanded={mobile}
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <div className="mobile-shop" data-open={r.open}>
            <b>{r.name}</b>
            <small>{r.city}</small>
          </div>
          <div className="location-path">
            <Store size={16} />
            {r.name}
            <ChevronRight size={14} />
            <b>{title}</b>
          </div>
          <div className="toolset">
            <button className="jump-key" aria-label="Search pages" onClick={() => search('')}>
              <Search />
              <span>Search</span>
              <kbd>
                <Command size={11} />K
              </kbd>
            </button>
            {canServe && (
              <a href={'/dine/' + r.id} target="_blank" rel="noreferrer" className="guest-key">
                <QrCode size={17} />
                Guest menu
                <ArrowUpRight size={15} />
              </a>
            )}
            <ThemeSwitch />
          </div>
        </header>
        <div className="work-v" key={here} data-page={here}>
          {children}
        </div>
      </main>
      <nav aria-label="Quick navigation" className="quick-v">
        {quick.map(([path, label, Icon]) => (
          <button
            key={path}
            aria-label={label}
            aria-current={path === here ? 'page' : undefined}
            className={path === 'pos' ? 'quick-create' : ''}
            onClick={() => navigate(path)}
          >
            {path === 'pos' ? (
              <span>
                <Plus />
              </span>
            ) : (
              <Icon />
            )}
            {path === 'pos' ? 'New order' : path === 'tables' ? 'Tables' : label}
          </button>
        ))}
        <button
          onClick={() => toggle(true)}
          aria-expanded={mobile}
          aria-current={!quick.some(([p]) => p === here) ? 'page' : undefined}
        >
          <Menu />
          More
        </button>
      </nav>
      {query !== null && (
        <Sheet title="Jump to a page" close={() => search(null)}>
          <div className="jump-v" onKeyDown={onKey}>
            <Input
              autoFocus
              type="search"
              placeholder="Search pages or tasks…"
              aria-label="Search pages or tasks"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div>
              {results.map(([path, label, Icon]) => (
                <button key={path} onClick={() => navigate(path)}>
                  <Icon size={18} />
                  {label}
                  <ChevronRight size={16} />
                </button>
              ))}
              {!results.length && <p>No matching pages</p>}
            </div>
          </div>
        </Sheet>
      )}
    </div>
  )
}
