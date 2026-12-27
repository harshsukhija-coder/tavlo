'use client'
import { getImageProps } from 'next/image'
import { useState, type ReactNode, type InputHTMLAttributes, type FormEvent } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  LoaderCircle,
  Utensils,
  Search,
  CupSoda,
  Coffee,
  GlassWater,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  IceCreamBowl,
  CakeSlice,
  Croissant,
} from 'lucide-react'
import { money } from '../money'
import { catalog } from '../seed'
export { Button, Input, money, catalog }
export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
export async function request<T = unknown>(
  path: string,
  body?: unknown,
  method = body ? 'POST' : 'GET',
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({ error: 'Unable to load the restaurant. Please retry.' }))
  if (!res.ok) {
    if (res.status === 401 && location.pathname !== '/login') location.assign('/login')
    throw Error(data.error)
  }
  return data
}
export function Mark() {
  return (
    <a href="/" className="wordmark" aria-label="Tavlo home">
      <svg width="37" height="37" viewBox="0 0 40 40" fill="currentColor">
        <path d="M1 7c0-1 .8-2 2-2h34c1.2 0 2 1 2 2a9 9 0 0 1-9 9H10a9 9 0 0 1-9-9Z" />
        <path d="M11 19h18l-4.5 13c-1 3-4 5-8 5h-4a2 2 0 0 1-2-2l3.5-10z" />
      </svg>
      Tavlo
    </a>
  )
}
const sprite = getImageProps({ src: '/dishes.png', width: 640, height: 640, alt: '' }).props
const foodBackground = sprite.srcSet
  ? 'image-set(' +
    sprite.srcSet
      .split(', ')
      .map((pair) => {
        const [src, scale] = pair.split(' ')
        return 'url("' + src + '") ' + scale
      })
      .join(', ') +
    ')'
  : 'url(' + sprite.src + ')'
const artwork = [
  [/Coca-Cola|Coke/i, CupSoda, '#ed5248'],
  [/Pepsi/i, CupSoda, '#478cff'],
  [/Campa/i, CupSoda, '#b867e4'],
  [/Soft drinks|energy drinks|mocktails|coolers|shakes/i, CupSoda, '#f2a338'],
  [/Tea|Coffee|Latte/i, Coffee, '#be7942'],
  [/Water|soda|juice|Lassi|dairy/i, GlassWater, '#3abab7'],
  [/Pizza/i, Pizza, '#f1884d'],
  [/Salad/i, Salad, '#53ab6d'],
  [/Sandwich|Rolls|Burger/i, Sandwich, '#ebb256'],
  [/ice cream/i, IceCreamBowl, '#bb87fa'],
  [/dessert/i, CakeSlice, '#e979ad'],
  [/Bread|Bakery/i, Croissant, '#d08945'],
  [/Soup|Rice|Biryani|main course|pasta/i, Soup, '#f2805a'],
] as const
export function DishPhoto({
  photo,
  name,
  category,
}: {
  photo?: number | null
  name?: string
  category?: string
}) {
  if (photo == null) {
    const match = artwork.find(([pattern]) => pattern.test((name || '') + ' ' + (category || '')))
    const Icon = match?.[1] ?? Utensils
    const color = match?.[2] ?? 'var(--lilac)'
    return (
      <span
        className="plate illustrated"
        role="img"
        aria-label={name || 'Dish'}
        style={{
          background:
            'linear-gradient(135deg,color-mix(in srgb,' + color + ' 25%, transparent),var(--tone))',
          color: 'color-mix(in srgb,' + color + ' 74%,var(--ink))',
        }}
      >
        <Icon strokeWidth={1.7} />
      </span>
    )
  }

  return (
    <span
      className="plate"
      role="img"
      aria-label={name ?? catalog[photo]}
      style={{
        backgroundImage: foodBackground,
        backgroundPosition: ((photo % 4) * 100) / 3 + '% ' + (Math.floor(photo / 4) * 100) / 3 + '%',
      }}
    />
  )
}
// Keep large menus inexpensive to mount. Filter changes start a fresh page.
export function useMenuWindow<T>(items: T[], filters: unknown[]) {
  const step = 36
  const key = JSON.stringify(filters)
  const [window, setWindow] = useState({ key, limit: step })
  const limit = window.key === key ? window.limit : step
  const more = items.length > limit && (
    <Button
      variant="outline"
      className="more-dishes"
      onClick={() => setWindow({ key, limit: limit + step })}
    >
      Show {Math.min(items.length - limit, step)} more dishes
    </Button>
  )
  return { visible: items.slice(0, limit), more }
}

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="field-v">
      {label}
      <Input required {...props} />
    </label>
  )
}
export function Find({
  q,
  set,
  placeholder = 'Search',
}: {
  q: string
  set: (s: string) => void
  placeholder?: string
}) {
  return (
    <label className="lookup">
      <Search size={17} />
      <Input type="search" placeholder={placeholder} value={q} onChange={(e) => set(e.target.value)} />
    </label>
  )
}
export function Sheet({
  title,
  description,
  close,
  children,
  className = '',
}: {
  className?: string
  title: string
  description?: string
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <DialogContent className={'paper-sheet ' + className}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={!description ? 'sr-only' : ''}>
            {description || title}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}
export function Save({
  save,
  children,
  label = 'Save changes',
  disabled = false,
}: {
  save: (f: FormData) => Promise<unknown>
  children?: ReactNode
  label?: string
  disabled?: boolean
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    fail('')
    set(true)
    try {
      await save(new FormData(e.currentTarget))
    } catch (err) {
      fail((err as Error).message)
    } finally {
      set(false)
    }
  }
  return (
    <form className="vstack" onSubmit={submit}>
      {children}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
      <Button disabled={busy || disabled} type="submit">
        {busy && <LoaderCircle className="animate-spin" />}
        {label}
      </Button>
    </form>
  )
}
export function Loading({ error }: { error?: string }) {
  return (
    <div className="load-v">
      <Mark />
      {error ? (
        <>
          <p className="problem">{error}</p>
          <Button onClick={() => location.reload()}>Try again</Button>
        </>
      ) : (
        <LoaderCircle className="animate-spin" />
      )}
    </div>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="blank-v">{children}</div>
}
export function when(date: string) {
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}
export function Head({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children?: ReactNode
}) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
export function Status({ value }: { value: string }) {
  return <span className={'flag-v ' + value.split(' ')[0]}>{value}</span>
}

export function SignUpFields() {
  return (
    <>
      <Field name="name" label="Owner name" autoComplete="name" />
      <div className="duo-v">
        <Field name="restaurant" label="Restaurant name" />
        <Field name="city" label="City" />
      </div>
    </>
  )
}
export function Credentials({ newUser }: { newUser: boolean }) {
  return (
    <>
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field
        label={newUser ? 'Password · 10 characters minimum' : 'Password'}
        name="password"
        type="password"
        minLength={newUser ? 10 : 1}
        autoComplete={newUser ? 'new-password' : 'current-password'}
      />
    </>
  )
}
