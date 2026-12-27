import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { AlertCircle, Check, ChevronDown, Inbox, Search, Utensils, X } from 'lucide-react'
import type { Data, Tenant, Outlet, Ticket, Employee } from './model'
import type { Screen } from './routes'
type Context = {
  data: Data
  tenant: Tenant
  outlet: Outlet
  tenants: Tenant[]
  user: Employee
  manager: boolean
  screen: Screen
  offline: boolean
  go: (page: Screen) => void
  notify: (s: string) => void
  write: (message: string, fn: (copy: Data) => void, key?: string) => boolean
  switchTo: (t: Tenant, o: Outlet) => void
  saveTenants: (items: Tenant[]) => boolean
  newTenant: () => void
  addOutlet: () => void
  order: (o?: Ticket, table?: string) => void
  inspect: (o: Ticket) => void
  login: (u: Employee) => void
  logout: () => void
  theme: string
  toggleTheme: () => void
  low: boolean
  toggleLow: () => void
}
export const AppContext = createContext<Context | null>(null)
export const useApp = () => useContext(AppContext)!
export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
export const field = (f: FormData, name: string) => String(f.get(name) ?? '').trim()
export function Logo() {
  return (
    <div className="logo">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
        <path d="M1 7c0-1 .8-2 2-2h34c1.2 0 2 1 2 2a9 9 0 0 1-9 9H10a9 9 0 0 1-9-9Z" />
        <path d="M11 19h18l-4.5 13c-1 3-4 5-8 5h-4a2 2 0 0 1-2-2l3.5-10z" />
      </svg>
      Tavlo
    </div>
  )
}
export function Photo({ i }: { i?: number }) {
  return (
    <span
      aria-hidden="true"
      className={'photo ' + (i != null ? 'plated' : '')}
      style={
        i != null
          ? { backgroundPosition: ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%' }
          : undefined
      }
    >
      {i == null && <Utensils />}
    </span>
  )
}
export function Heading({
  title,
  children,
  sub,
}: {
  title: string
  children?: ReactNode
  sub?: ReactNode
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <div className="subtitle">{sub}</div>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function Pill({ children, color }: { children: ReactNode; color?: string }) {
  const value = String(children)
  const hue =
    color ||
    ([
      'Paid',
      'Active',
      'Open',
      'Available',
      'Present',
      'Ready',
      'Received',
      'Served',
      'Confirmed',
      'Online',
      'Completed',
    ].includes(value)
      ? 'green'
      : ['Voided', 'Refunded', 'Cancelled', 'Closed', 'Suspended', 'Low stock', 'Unavailable'].includes(
            value,
          )
        ? 'red'
        : ['Trial', 'New', 'Pending', 'Reserved'].includes(value)
          ? 'purple'
          : ['Preparing', 'Occupied', 'On hold', 'Away'].includes(value)
            ? 'orange'
            : '')
  return (
    <span className={'pill ' + hue}>
      <i />
      {children}
    </span>
  )
}
export function Empty({ children = 'No results found' }: { children?: ReactNode }) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  )
}
export function Find({
  value,
  set,
  placeholder = 'Search…',
}: {
  value: string
  set: (s: string) => void
  placeholder?: string
}) {
  return (
    <label className="find">
      <Search size={17} />
      <input placeholder={placeholder} value={value} onChange={(e) => set(e.target.value)} />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => set('')}>
          <X size={16} />
        </button>
      )}
    </label>
  )
}
export function Tabs<T extends string>({
  items,
  value,
  set,
}: {
  items: readonly T[]
  value: T
  set: (v: T) => void
}) {
  return (
    <div className="tabs">
      {items.map((k) => (
        <button type="button" className={k === value ? 'active' : ''} key={k} onClick={() => set(k)}>
          {k}
        </button>
      ))}
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const box = ref.current!
    box.showModal()
    return () => box.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="modal-body">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Form({
  children,
  save,
  label = 'Save changes',
  danger = false,
}: {
  children: ReactNode
  save: (f: FormData) => unknown
  label?: string
  danger?: boolean
}) {
  const [error, set] = useState('')
  function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      const f = new FormData(e.currentTarget)
      for (const el of e.currentTarget.querySelectorAll<HTMLInputElement>(
        'input[required],textarea[required]',
      ))
        if (!el.value.trim()) throw Error('Fill in all required fields.')
      if (save(f) === false) set('Unable to save. Check your entries and try again.')
    } catch (err) {
      set((err as Error).message)
    }
  }
  return (
    <form className="stack" onSubmit={handle}>
      {children}
      {error && (
        <p role="alert" className="error">
          <AlertCircle size={16} />
          {error}
        </p>
      )}
      <button className={'btn ' + (danger ? 'danger' : 'primary')}>{label}</button>
    </form>
  )
}
export function Input({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      {label}
      <input required {...rest} />
    </label>
  )
}
export function Select({
  label,
  items,
  children,
  ...rest
}: { label?: string; items?: readonly string[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="field">
      {label}
      <span className="selectbox">
        <select aria-label={label} {...rest}>
          {items?.map((i) => (
            <option key={i}>{i}</option>
          ))}
          {children}
        </select>
        <ChevronDown size={15} />
      </span>
    </label>
  )
}
export function Toggle({
  label,
  ...rest
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="toggle">
      <input type="checkbox" {...rest} />
      {label}
    </label>
  )
}
export function Grid({
  headers,
  rows,
  empty,
}: {
  headers: string[]
  rows: ReactNode[][]
  empty?: ReactNode
}) {
  return rows.length ? (
    <div className="scroll">
      <table className="data-grid">
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((c, j) => (
                <td key={j} data-label={headers[j]}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>{empty}</Empty>
  )
}
export function MenuBox({
  trigger,
  children,
  className = '',
  align = 'right',
  name,
}: {
  trigger: ReactNode
  children: ReactNode
  className?: string
  align?: string
  name: string
}) {
  const [open, set] = useState(false),
    ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') set(false)
    }
    if (open) {
      document.addEventListener('pointerdown', outside)
      document.addEventListener('keydown', key)
    }
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <div ref={ref} className="popup-host">
      <button aria-label={name} aria-expanded={open} onClick={() => set(!open)} className={className}>
        {trigger}
      </button>
      {open && (
        <div className={'popup ' + align} onClick={() => set(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
export function Options<T extends string>({
  name,
  icon,
  items,
  value,
  set,
}: {
  name: string
  icon?: ReactNode
  items: readonly T[]
  value: T
  set: (v: T) => void
}) {
  return (
    <MenuBox
      name={name}
      className="btn"
      trigger={
        <>
          {icon}
          {value}
          <ChevronDown size={15} />
        </>
      }
    >
      {items.map((o) => (
        <button key={o} onClick={() => set(o)}>
          {o}
          {value === o && <Check className="ml-auto" size={16} />}
        </button>
      ))}
    </MenuBox>
  )
}
