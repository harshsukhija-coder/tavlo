import { MenuEditor } from './menu-editor'
import { SkeletonRows } from '../loading'
import { Choice } from './choice'
import { useState, useEffect, useMemo } from 'react'
import {
  Plus,
  Trash2,
  Pencil,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  CupSoda,
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useStudio } from './context'
import {
  Button,
  Empty,
  Field,
  Find,
  Head,
  Save,
  Sheet,
  Input,
  request,
  str,
  money,
  DishPhoto,
  catalog,
  Status,
} from './shared'
import { paise } from '../money'
import { availableCombo, type Combo, type Product, type Group } from './types'
import { VisitCard } from './order'
type PageResult = { items: Product[]; page: number; total: number; categories: string[]; limit: number }
function Pagination({
  page,
  total,
  size,
  go,
}: {
  page: number
  total: number
  size: number
  go: (n: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages === 1) return null
  return (
    <nav aria-label="Product pages" className="pagination">
      <button aria-label="Previous page" disabled={page <= 1} onClick={() => go(page - 1)}>
        <ChevronLeft size={18} />
      </button>
      {[...new Set([1, page - 1, page, page + 1, pages])]
        .filter((i) => i >= 1 && i <= pages)
        .map((i, index, arr) => (
          <span key={i}>
            {index > 0 && i > arr[index - 1] + 1 && <span>…</span>}
            <button
              aria-current={i === page ? 'page' : undefined}
              aria-label={'Page ' + i}
              onClick={() => go(i)}
            >
              {i}
            </button>
          </span>
        ))}
      <button aria-label="Next page" disabled={page >= pages} onClick={() => go(page + 1)}>
        <ChevronRight size={18} />
      </button>
    </nav>
  )
}
export function MenuPage({ global = false }: { global?: boolean }) {
  const { data: d, profile, go, write, refresh, toast } = useStudio(),
    [search, set] = useState(''),
    [category, filter] = useState(''),
    [editing, edit] = useState<Product | 'new'>(),
    [local, pick] = useState<Product>()

  const [page, turn] = useState(1),
    [size, resize] = useState(20),
    [sort, order] = useState('name'),
    [diet, restrict] = useState('')
  const [remote, receive] = useState<PageResult>(),
    [busy, loading] = useState(global),
    [error, fail] = useState(''),
    [revision, reload] = useState(0)
  const [selected, choose] = useState<Product[]>([]),
    [confirm, review] = useState(false)
  const owned = useMemo(() => new Map(d.menu.map((m) => [m.id, m])), [d.menu])
  function reset() {
    turn(1)
  }
  const localRows = useMemo(
    () =>
      global
        ? []
        : d.menu
            .filter(
              (p) =>
                (!category || category === p.category) &&
                (!diet || diet === p.diet) &&
                search
                  .toLowerCase()
                  .trim()
                  .split(/\s+/)
                  .every((t) => (p.name + ' ' + p.category).toLowerCase().includes(t)),
            )
            .sort((a, b) =>
              sort === 'name'
                ? a.name.localeCompare(b.name)
                : sort === 'low'
                  ? a.price - b.price
                  : b.price - a.price,
            ),
    [global, category, diet, search, sort, d.menu],
  )
  useEffect(() => {
    if (!global) return
    const controller = new AbortController()
    loading(true)
    fail('')
    const params = new URLSearchParams({
      q: search.trim(),
      category,
      diet,
      sort,
      page: String(page),
      limit: String(size),
    })
    const timer = setTimeout(
      async () => {
        try {
          const result = await request<PageResult>(
            '/products?' + params,
            undefined,
            'GET',
            controller.signal,
          )
          if (!controller.signal.aborted) receive(result)
        } catch (e) {
          if (!controller.signal.aborted) fail((e as Error).message)
        } finally {
          if (!controller.signal.aborted) loading(false)
        }
      },
      search ? 180 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [global, page, size, sort, search, category, diet, revision])
  const total = global ? (remote?.total ?? 0) : localRows.length
  const categories = global
    ? (remote?.categories ?? [])
    : [...new Set(d.menu.map((m) => m.category))].sort()
  const rows = global ? (remote?.items ?? []) : localRows.slice((page - 1) * size, page * size)
  const options = rows.filter((m) => m.active && !owned.has(m.id))
  const chosen = new Set(selected.map((m) => m.id))
  const allHere = options.length > 0 && options.every((o) => chosen.has(o.id))
  function toggle(products: Product[], include: boolean) {
    const ids = new Set(products.map((p) => p.id))
    const next = selected.filter((p) => !ids.has(p.id))
    if (include) next.push(...products)
    if (next.length > 100) return toast('Add up to 100 products at a time.')
    choose(next)
  }
  function jump(n: number) {
    turn(n)
    document.querySelector('.product-browser')?.scrollIntoView({ block: 'start' })
  }
  const product = editing === 'new' ? undefined : editing
  const entry = d.menu.find((m) => m.id === local?.id)
  return (
    <>
      <Head
        title={
          global ? (
            <>
              Global <em>products</em>
            </>
          ) : (
            <>
              Restaurant <em>menu</em>
            </>
          )
        }
        subtitle={
          global
            ? 'Shared dishes and suggested prices. Each restaurant sets its own menu.'
            : d.restaurant.name +
              ' · ' +
              d.menu.filter((i) => i.available && i.active).length +
              ' available dishes'
        }
      >
        {global ? (
          profile.user.root && (
            <Button onClick={() => edit('new')}>
              <Plus />
              New product
            </Button>
          )
        ) : (
          <>
            <Button variant="outline" onClick={() => go('combos')}>
              Combos
            </Button>
            <Button onClick={() => go('catalog')}>
              <Plus />
              Add from catalogue
            </Button>
          </>
        )}
      </Head>
      <div className="surface-v product-browser">
        <div className="catalog-tools">
          <Find
            q={search}
            set={(s) => {
              set(s)
              reset()
            }}
            placeholder="Search products and categories"
          />
          <Choice
            value={category}
            aria-label="Filter by category"
            onValueChange={(v) => {
              filter(v)
              reset()
            }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Choice>
          <Choice
            aria-label="Diet filter"
            value={diet}
            onValueChange={(v) => {
              restrict(v)
              reset()
            }}
          >
            <option value="">All diets</option>
            <option>Veg</option>
            <option>Egg</option>
            <option>Non-veg</option>
          </Choice>
          <Choice
            aria-label="Sort products"
            value={sort}
            onValueChange={(v) => {
              order(v)
              reset()
            }}
          >
            <option value="name">Name A–Z</option>
            <option value="low">Price ↑</option>
            <option value="high">Price ↓</option>
          </Choice>
        </div>
        {global && (
          <div className="library-links">
            <CupSoda size={17} />
            {['Coke', 'Pepsi', 'Campa', 'Soft drinks', 'Coffee', 'Biryani', 'Desserts'].map((q) => (
              <button
                key={q}
                aria-pressed={search === q}
                onClick={() => {
                  set(search === q ? '' : q)
                  filter('')
                  restrict('')
                  reset()
                }}
              >
                {q}
              </button>
            ))}
          </div>
        )}
        <div className="library-head">
          <span aria-live="polite">
            {busy
              ? 'Loading products…'
              : error
                ? ''
                : (total ? (page - 1) * size + 1 + '–' + Math.min(page * size, total) + ' of ' : '') +
                  total +
                  ' products'}
          </span>
          <Choice
            aria-label="Products per page"
            value={size}
            onValueChange={(s) => {
              resize(+s)
              reset()
            }}
          >
            {[10, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} per page
              </option>
            ))}
          </Choice>
        </div>
        {global && (
          <div className="bulk-products">
            <button disabled={busy || !!error || !options.length} onClick={() => toggle(options, !allHere)}>
              {allHere ? 'Unselect page' : 'Select new on page'}
            </button>
            {!!selected.length && (
              <>
                <button aria-label="Clear selection" onClick={() => choose([])}>
                  <X size={17} />
                </button>
                <Button onClick={() => review(true)}>Review {selected.length} selected</Button>
              </>
            )}
          </div>
        )}
        {error ? (
          <p role="alert" className="problem">
            {error} <button onClick={() => reload((n) => n + 1)}>Retry</button>
          </p>
        ) : (
          <>
            <div className="rows-v" aria-busy={busy}>
              {busy ? (
                <SkeletonRows count={Math.min(size, 10)} />
              ) : (
                rows.map((m) => {
                  const own = owned.get(m.id)
                  return (
                    <div key={m.id} className="row-v menu-row">
                      <div className="product-art">
                        {global && m.active && !own && (
                          <input
                            type="checkbox"
                            aria-label={'Select ' + m.name}
                            checked={chosen.has(m.id)}
                            onChange={(e) => toggle([m], e.target.checked)}
                          />
                        )}
                        <DishPhoto photo={m.photo} name={m.name} category={m.category} />
                      </div>
                      <div className="grow">
                        <strong>{m.name}</strong>
                        <small>
                          {m.category} · {m.diet} {m.active ? '' : '· Disabled globally'}
                          {!global && own?.track ? ' · Stock tracked' : ''}
                        </small>
                      </div>
                      <b>{money(m.price)}</b>
                      <div className="menu-actions">
                        {global ? (
                          <>
                            <Button variant="outline" disabled={!m.active} onClick={() => pick(m)}>
                              {own ? (
                                <>
                                  <Check />
                                  On menu
                                </>
                              ) : (
                                'Add to menu'
                              )}
                            </Button>
                            {profile.user.root && (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={'Edit product ' + m.name}
                                onClick={() => edit(m)}
                              >
                                <Pencil />
                              </Button>
                            )}
                          </>
                        ) : (
                          <>
                            <Switch
                              aria-label={'Available ' + m.name}
                              disabled={!m.active}
                              checked={own?.available ?? false}
                              onCheckedChange={(available) =>
                                write('/menu', { productId: m.id, price: m.price, available }, 'PUT').catch(
                                  (e) => toast(e.message),
                                )
                              }
                            />
                            <Button variant="outline" onClick={() => pick(m)} aria-label={'Edit ' + m.name}>
                              <Pencil size={15} /> <span>Edit</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
              {!busy && !rows.length && (
                <Empty>
                  No matching products.{' '}
                  <button
                    className="text-link"
                    onClick={() => {
                      set('')
                      filter('')
                      restrict('')
                      reset()
                    }}
                  >
                    Reset filters
                  </button>
                </Empty>
              )}
            </div>
            {!busy && <Pagination page={page} total={total} size={size} go={jump} />}
          </>
        )}
      </div>
      {confirm && (
        <Sheet
          title="Add to restaurant menu"
          description={
            'New products will be available at ' +
            d.restaurant.name +
            ' at their suggested prices. Existing menu entries stay unchanged.'
          }
          close={() => review(false)}
        >
          <Save
            label={'Add ' + selected.length + ' to menu'}
            disabled={!selected.length}
            save={async () => {
              const result = await request<{ added: number }>(
                '/restaurants/' + d.restaurant.id + '/menu/batch',
                { ids: selected.map((p) => p.id) },
              )
              choose([])
              review(false)
              await refresh()
              toast(result.added + ' added to ' + d.restaurant.name)
            }}
          >
            <div className="pick-list">
              {selected.map((p) => (
                <div key={p.id} className="bill-line">
                  <span className="grow">{p.name}</span>
                  <b>{money(p.price)}</b>
                  <button
                    type="button"
                    aria-label={'Remove ' + p.name}
                    onClick={() => {
                      toggle([p], false)
                      if (selected.length === 1) review(false)
                    }}
                  >
                    <X size={17} />
                  </button>
                </div>
              ))}
            </div>
          </Save>
        </Sheet>
      )}
      {local && <MenuEditor product={local} entry={entry} close={() => pick(undefined)} />}
      {editing && (
        <Sheet title={product ? 'Edit global product' : 'New global product'} close={() => edit(undefined)}>
          <Save
            save={async (f) => {
              const fields = {
                name: str(f, 'name'),
                category: str(f, 'category'),
                description: str(f, 'description'),
                diet: str(f, 'diet'),
                price: paise(str(f, 'price')),
                photo: str(f, 'photo') === '' ? null : Number(str(f, 'photo')),
                active: f.has('active'),
                starter: f.has('starter'),
              }
              const image = f.get('image')
              let body: typeof fields | FormData = fields
              if (image instanceof File && image.size) {
                if (image.size > 4 * 1024 * 1024) throw Error('Choose a photo up to 4 MB.')
                body = new FormData()
                body.append('image', image)
                body.append('fields', JSON.stringify(fields))
              }
              await request(
                '/products' + (product ? '/' + product.id : ''),
                body,
                product ? 'PATCH' : 'POST',
              )
              await refresh()
              reload((n) => n + 1)
              edit(undefined)
            }}
          >
            <Field name="name" label="Dish name" defaultValue={product?.name} />
            <div className="duo-v">
              <Field name="category" label="Category" defaultValue={product?.category} />
              <Field
                name="price"
                type="number"
                label="Suggested price (₹)"
                min=".01"
                step=".01"
                defaultValue={product ? product.price / 100 : ''}
              />
            </div>
            <Field
              name="description"
              label="Description & allergens"
              required={false}
              defaultValue={product?.description}
            />
            <div className="duo-v">
              <label className="field-v">
                Diet
                <Choice aria-label="Diet" name="diet" defaultValue={product?.diet}>
                  {['Veg', 'Non-veg', 'Egg'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Choice>
              </label>
              <label className="field-v">
                Photo
                <Choice aria-label="Photo" name="photo" defaultValue={product?.photo ?? ''}>
                  <option value="">No image</option>
                  {product?.photo != null && product.photo >= 16 && (
                    <option value={product.photo}>Uploaded photo</option>
                  )}
                  {catalog.map((n, i) => (
                    <option key={n} value={i}>
                      {n}
                    </option>
                  ))}
                </Choice>
              </label>
            </div>
            {
              <label className="field-v">
                Upload a product photo
                <input
                  type="file"
                  accept="image/jpeg,image/webp,image/png"
                  name="image"
                  className="product-file"
                />
                <small>A new JPG, PNG or WebP replaces the selection above. Up to 4 MB.</small>
              </label>
            }
            <label className="row-v justify-between">
              Include on new restaurant menus
              <Switch name="starter" defaultChecked={product?.starter ?? false} />
            </label>
            <label className="row-v justify-between">
              Active globally
              <Switch name="active" defaultChecked={product?.active ?? true} />
            </label>
          </Save>
        </Sheet>
      )}
    </>
  )
}
const blank = (): Group => ({ name: '', min: 1, max: 1, options: [] })
function ComboGuide({ open = false }: { open?: boolean }) {
  return (
    <details className="combo-guide" open={open}>
      <summary>
        <BookOpen size={18} />
        How to build a combo
        <ChevronDown size={17} />
      </summary>
      <ol>
        <li>
          <strong>Set a price for the whole meal.</strong> For example, name it Lunch for two and set ₹699.
          Menu prices won’t be added separately.
        </li>
        <li>
          <strong>Create a group for each part of the meal.</strong> Set Mains to 2–2 and tick the dishes
          guests can mix or repeat. To include two naans automatically, create a separate 2–2 group with
          only naan.
        </li>
        <li>
          <strong>Offer an upgrade.</strong> Add a Dessert group with limits 0–1. Tick a dessert and enter
          ₹60 extra. The meal now costs ₹699 or ₹759 with dessert.
        </li>
        <li>
          <strong>Save and try it.</strong> Turn on availability and save. Open the table menu to check the
          choices. Each required group needs a dish in stock.
        </li>
      </ol>
    </details>
  )
}
function Builder({ combo, close }: { combo?: Combo; close: () => void }) {
  const { data, write } = useStudio()
  const [groups, set] = useState(combo?.groups || [blank()])
  const [queries, query] = useState<Record<number, string>>({})
  const [keys, keyGroups] = useState(groups.map((_, i) => i))
  function patch(i: number, p: Partial<Group>) {
    set(groups.map((g, j) => (i === j ? { ...g, ...p } : g)))
  }
  return (
    <Sheet
      title={combo ? 'Edit combo' : 'Build a combo'}
      description="Set one base price. Guests can repeat choices within each group’s limits."
      close={close}
    >
      <Save
        label="Save combo"
        save={async (f) => {
          const value = groups.map((g, i) => ({
            ...g,
            options: g.options.map((o) => ({
              ...o,
              extra: paise(str(f, 'extra-' + i + '-' + o.id) || '0'),
            })),
          }))
          if (value.some((g) => !g.options.length)) throw Error('Select at least one dish per group.')
          if (value.some((g) => g.min > g.max))
            throw Error('Minimum picks must be within the maximum for each group.')
          if (!value.some((g) => g.min)) throw Error('Require at least one item in your meal.')
          await write(
            '/combos',
            {
              id: combo?.id,
              name: str(f, 'name'),
              price: paise(str(f, 'price')),
              description: str(f, 'description'),
              available: f.has('available'),
              groups: value,
            },
            'PUT',
          )
          close()
        }}
      >
        <ComboGuide />
        <div className="duo-v">
          <Field label="Combo name" name="name" defaultValue={combo?.name} />
          <Field
            label="Base price (₹)"
            type="number"
            min=".01"
            step=".01"
            name="price"
            defaultValue={combo ? combo.price / 100 : ''}
          />
        </div>
        <Field label="Description" name="description" required={false} defaultValue={combo?.description} />
        {groups.map((g, i) => (
          <div className="group-v" key={keys[i]}>
            <div className="bill-line">
              <b>
                Group {i + 1} · {g.options.length} {g.options.length === 1 ? 'dish' : 'dishes'} selected
              </b>
              {groups.length > 1 && (
                <button
                  type="button"
                  aria-label="Remove group"
                  onClick={() => {
                    keyGroups(keys.filter((_, j) => i !== j))
                    set(groups.filter((_, j) => i !== j))
                  }}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
            <Field
              label="Group name"
              placeholder="Choose a drink"
              value={g.name}
              onChange={(e) => patch(i, { name: e.target.value })}
            />
            <div className="combo-presets">
              {[
                [1, 1, 'Pick one'],
                [2, 2, 'Pick two'],
                [0, 1, 'Optional'],
              ].map(([min, max, label]) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={g.min === min && g.max === max}
                  onClick={() => patch(i, { min: Number(min), max: Number(max) })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="duo-v">
              <Field
                label="Minimum picks"
                type="number"
                min={0}
                max={12}
                value={g.min}
                onChange={(e) => patch(i, { min: Number(e.target.value) })}
              />
              <Field
                label="Maximum picks"
                type="number"
                min={1}
                max={12}
                value={g.max}
                onChange={(e) => patch(i, { max: Number(e.target.value) })}
              />
            </div>
            <small>
              {g.min > g.max
                ? 'Increase the maximum to match your minimum.'
                : g.options.length === 1 && g.min === g.max
                  ? 'Included automatically × ' + g.min + '. Select more dishes to let guests choose.'
                  : g.min === 0
                    ? 'Guests can skip this group or pick up to ' + g.max + '.'
                    : g.max === 1
                      ? 'Select the dishes guests can choose from.'
                      : 'Guests choose ' +
                        (g.min === g.max ? g.min : g.min + ' to ' + g.max) +
                        '. Repeats are allowed.'}{' '}
              Extra ₹ applies to each pick.
            </small>
            {data.menu.length > 6 && (
              <Input
                type="search"
                aria-label={'Search group ' + (i + 1) + ' dishes'}
                placeholder="Find a dish to include"
                value={queries[keys[i]] || ''}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault()
                }}
                onChange={(e) => query({ ...queries, [keys[i]]: e.target.value })}
              />
            )}
            <div className="pick-list">
              {queries[keys[i]] &&
                !data.menu.some((m) =>
                  m.name.toLowerCase().includes(queries[keys[i]].trim().toLowerCase()),
                ) && <small>No matching dishes.</small>}
              {data.menu.map((m) => {
                const option = g.options.find((o) => o.id === m.id)
                return (
                  <div
                    key={m.id}
                    className="bill-line"
                    hidden={!m.name.toLowerCase().includes((queries[keys[i]] || '').trim().toLowerCase())}
                  >
                    <label className="flex gap-2 items-center">
                      <input
                        type="checkbox"
                        checked={!!option}
                        onChange={(e) =>
                          patch(i, {
                            options: e.target.checked
                              ? [...g.options, { id: m.id, extra: 0 }]
                              : g.options.filter((o) => o !== option),
                          })
                        }
                      />
                      {m.name}
                      {(!m.active || !m.available) && ' · Unavailable'}
                    </label>
                    {option && (
                      <Input
                        className="extra-v"
                        aria-label={'Extra rupees for ' + m.name}
                        name={'extra-' + i + '-' + m.id}
                        type="number"
                        min="0"
                        step=".01"
                        defaultValue={option.extra / 100}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
        <Button
          type="button"
          disabled={groups.length >= 12}
          variant="outline"
          onClick={() => {
            keyGroups([...keys, Math.max(...keys) + 1])
            set([...groups, blank()])
          }}
        >
          <Plus />
          Add choice group
        </Button>
        <label className="bill-line">
          Available to order
          <Switch name="available" defaultChecked={combo?.available ?? true} />
        </label>
      </Save>
    </Sheet>
  )
}
export function Combos() {
  const { data, write, go } = useStudio(),
    [removing, remove] = useState<Combo>(),
    [current, set] = useState<Combo | 'new'>()
  return (
    <>
      <Head title="Combos" subtitle="Bundle fixed items, guest choices and paid upgrades.">
        <Button onClick={() => (data.menu.length ? set('new') : go('menu'))}>
          <Plus />
          {data.menu.length ? 'Build a combo' : 'Add menu items'}
        </Button>
      </Head>
      <ComboGuide open={!data.combos.length} />
      <div className="cards-v">
        {data.combos.map((c) => (
          <section key={c.id} className="surface-v vstack bundle-v">
            <div className="bundle-cover" aria-hidden>
              {c.groups.slice(0, 4).map((g, i) => (
                <DishPhoto key={i} photo={data.menu.find((d) => d.id === g.options[0]?.id)?.photo} />
              ))}
            </div>
            <div className="bill-line">
              <h3>{c.name}</h3>
              <b>{money(c.price)}</b>
            </div>
            <p>{c.description}</p>
            <div className="combo-actions">
              <Button variant="outline" onClick={() => remove(c)}>
                <Trash2 />
                Delete
              </Button>
              <Button variant="outline" onClick={() => set(c)}>
                <Pencil />
                Edit combo
              </Button>
            </div>
            {c.groups.map((g, i) => (
              <div key={i} className="bundle-choice">
                <strong>
                  {g.name}
                  <span>
                    {g.min === g.max
                      ? 'Choose ' + g.min
                      : g.min
                        ? 'Choose ' + g.min + '–' + g.max
                        : 'Up to ' + g.max}
                  </span>
                </strong>
                <small>{g.options.map((o) => data.menu.find((m) => m.id === o.id)?.name).join(', ')}</small>
              </div>
            ))}
            <Status value={availableCombo(c, data.menu) ? 'Available' : 'Unavailable'} />
          </section>
        ))}
      </div>
      {!data.combos.length && (
        <Empty>No combos yet. Start with a main, a drink and an optional dessert.</Empty>
      )}
      {removing && (
        <Sheet title="Delete this combo?" description={removing.name} close={() => remove(undefined)}>
          <p>
            This permanently removes the combo from this restaurant’s menu. Existing orders and receipts
            will keep their details.
          </p>
          <Save
            label="Delete combo"
            save={async () => {
              await write('/combos/' + removing.id, {}, 'DELETE')
              remove(undefined)
            }}
          >
            <Button type="button" variant="outline" onClick={() => remove(undefined)}>
              Keep combo
            </Button>
          </Save>
        </Sheet>
      )}
      {current && <Builder combo={current === 'new' ? undefined : current} close={() => set(undefined)} />}
    </>
  )
}
export function Rewards() {
  const { data, write } = useStudio(),
    r = data.restaurant
  const [every, set] = useState(r.rewardEvery),
    [enabled, toggle] = useState(r.rewardOn)
  return (
    <>
      <Head
        title={
          <>
            Surprise <em>box</em>
          </>
        }
        subtitle="Turn a regular visit into a complimentary dish."
      />
      <div className="split-v">
        <section className="surface-v">
          <Save
            save={async (f) =>
              write(
                '',
                {
                  rewardEvery: every,
                  rewardOn: enabled,
                  rewardItems: f.getAll('item'),
                  visitMinimum: paise(str(f, 'visitMinimum')),
                  redeemMinimum: paise(str(f, 'redeemMinimum')),
                  giftDays: Number(f.get('giftDays')),
                },
                'PATCH',
              )
            }
          >
            <label className="bill-line">
              <b>Enable rewards</b>
              <Switch checked={enabled} onCheckedChange={toggle} />
            </label>
            <Field
              type="number"
              min={2}
              max={100}
              value={every || ''}
              onChange={(e) => set(Number(e.target.value))}
              label="Give a free item every (visits)"
            />
            <Field
              label="Minimum for a visit (₹)"
              type="number"
              min="0"
              step=".01"
              name="visitMinimum"
              defaultValue={r.visitMinimum / 100}
            />
            <Field
              label="Minimum to redeem (₹)"
              type="number"
              min="0"
              step=".01"
              name="redeemMinimum"
              defaultValue={r.redeemMinimum / 100}
            />
            <Field
              label="Gift validity (days)"
              type="number"
              min="1"
              max="3650"
              name="giftDays"
              defaultValue={r.giftDays}
            />
            <h3>Surprise selection</h3>
            <p>One available dish will be picked at random. Guests pay nothing for this item.</p>
            <div className="pick-list">
              {data.menu.map((m) => (
                <label key={m.id} className="flex gap-3 items-center">
                  <input
                    name="item"
                    value={m.id}
                    defaultChecked={r.rewardItems.includes(m.id)}
                    type="checkbox"
                  />
                  {m.name}
                  {(!m.active || !m.available) && ' · unavailable'}
                </label>
              ))}
            </div>
          </Save>
        </section>
        <div className="vstack">
          <h3>Guest preview</h3>
          {every >= 2 && every <= 100 && <VisitCard visits={every - 1} every={every} />}
          <p>
            After {Math.max(every - 1, 1)} qualifying visits, the guest can redeem on the next order or save
            the gift. Minimums use the total after discounts. Expiry changes apply to new gifts.
          </p>
        </div>
      </div>
    </>
  )
}
