'use client'
import { useState } from 'react'
import { Plus, Percent, Gift, Trash2, Pencil, Tag } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useStudio } from './context'
import { Button, Field, Head, Save, Sheet, str, Find } from './shared'
import { Choice } from './choice'
import type { Offer, State } from './types'
import { weekdays, dayInIndia, describeOffer, todaysDeals } from './pricing'
import { paise } from '../money'

export function OfferStrip({ book }: { book: Pick<State, 'offers' | 'menu' | 'combos'> }) {
  const offers = todaysDeals(book.offers).filter(
    (o) =>
      o.rule.kind === 'percent' || book.menu.some((d) => d.id === o.rule.freeId && d.available && d.active),
  )
  if (!offers.length) return null
  return (
    <section className="offer-strip" aria-label="Today's offers">
      {offers.map((o) => (
        <div className="pulse-callout" key={o.id}>
          <b>
            <Tag size={16} /> {o.name}
          </b>
          <small>{describeOffer(o, [...book.menu, ...book.combos])}</small>
        </div>
      ))}
    </section>
  )
}

export function Offers() {
  const { data, write, toast } = useStudio()
  const [current, edit] = useState<Offer | 'new'>(),
    [remove, confirm] = useState<Offer>()
  return (
    <>
      <Head
        title="Offers"
        subtitle="The best percentage discount applies alongside all qualifying free dishes."
      >
        <Button onClick={() => edit('new')}>
          <Plus /> New offer
        </Button>
      </Head>
      <div className="cards-v">
        {data.offers.map((o) => (
          <article key={o.id} className="surface-v vstack">
            <div className="bill-line">
              <span className="pulse-tag">
                {o.rule.kind === 'free' ? <Gift size={18} /> : <Percent size={18} />}{' '}
                {!o.active ? 'Paused' : o.rule.days.includes(dayInIndia()) ? 'Today' : 'Scheduled'}
              </span>
              <Switch
                aria-label={'Enable ' + o.name}
                checked={o.active}
                onCheckedChange={(v) =>
                  write('/offers', { ...o, active: v }, 'PUT').catch((e) => toast(e.message))
                }
              />
            </div>
            <h2>{o.name}</h2>
            <p>{describeOffer(o, [...data.menu, ...data.combos])}</p>
            <small>{weekdays.filter((_, i) => o.rule.days.includes(i)).join(' · ')} IST</small>
            <div className="bill-line mt-auto">
              <Button variant="outline" onClick={() => edit(o)}>
                <Pencil />
                Edit offer
              </Button>
              <Button variant="outline" aria-label={'Delete ' + o.name} onClick={() => confirm(o)}>
                <Trash2 />
              </Button>
            </div>
          </article>
        ))}
      </div>
      {!data.offers.length && (
        <section className="surface-v pulse-intro vstack">
          <span className="pulse-tag">
            <Gift /> Offer studio
          </span>
          <h2>Give guests a reason to return.</h2>
          <p>
            Try a free drink with two pizzas on Fridays, or 10% off the lunch bill when guests spend ₹500.
          </p>
          <Button onClick={() => edit('new')}>Create your first offer</Button>
        </section>
      )}
      {current && <Editor offer={current === 'new' ? undefined : current} close={() => edit(undefined)} />}
      {remove && (
        <Sheet title={'Delete ' + remove.name + '?'} close={() => confirm(undefined)}>
          <Save
            label="Delete offer"
            save={async () => {
              await write('/offers/' + remove.id, {}, 'DELETE')
              confirm(undefined)
            }}
          >
            <p>Open tickets keep their original conditions.</p>
          </Save>
        </Sheet>
      )}
    </>
  )
}
function Editor({ offer, close }: { offer?: Offer; close: () => void }) {
  const { data, write } = useStudio()
  const r = offer?.rule
  const [kind, change] = useState(r?.kind ?? 'free')
  const [all, whole] = useState(!r?.items.length),
    [q, search] = useState('')
  const [selected, toggle] = useState(r?.items ?? [])
  const choices = [...data.menu, ...data.combos]
  return (
    <Sheet
      title={offer ? 'Edit offer' : 'New offer'}
      description="Rules run automatically at checkout, using Indian Standard Time."
      close={close}
    >
      <Save
        label="Save offer"
        save={async (f) => {
          const days = f.getAll('days').map(Number)
          if (!days.length) throw Error('Pick at least one day.')
          if (!all && !selected.length) throw Error('Select one or more menu items.')
          if (kind === 'free' && !str(f, 'freeId')) throw Error('Select a free dish.')
          await write(
            '/offers',
            {
              id: offer?.id,
              name: str(f, 'title'),
              active: f.has('active'),
              rule: {
                kind,
                days,
                items: all ? [] : selected,
                minimum: paise(str(f, 'minimum')),
                quantity: Number(f.get('quantity')),
                percent: Number(f.get('percent') || 10),
                freeId: str(f, 'freeId') || undefined,
                freeQty: Number(f.get('freeQty') || 1),
                repeat: f.has('repeat'),
              },
            },
            'PUT',
          )
          close()
        }}
      >
        <Field
          label="Offer name"
          name="title"
          defaultValue={offer?.name}
          placeholder="Friday favourites"
          maxLength={100}
        />
        <div className="pulse-pair">
          {(['free', 'percent'] as const).map((k) => (
            <button
              type="button"
              key={k}
              className="pulse-choice"
              aria-pressed={kind === k}
              onClick={() => change(k)}
            >
              {k === 'free' ? 'Buy & get free' : 'Percentage off'}
            </button>
          ))}
        </div>
        <fieldset>
          <legend>Available on</legend>
          <div className="pulse-week">
            {weekdays.map((day, i) => (
              <label key={day}>
                <input type="checkbox" name="days" value={i} defaultChecked={r?.days.includes(i) ?? true} />
                {day}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="bill-line">
          Whole menu
          <Switch checked={all} onCheckedChange={whole} />
        </label>
        {!all && (
          <>
            <Find q={q} set={search} placeholder="Search dishes and combos" />
            <div className="pick-list">
              {choices
                .filter((d) => d.name.toLowerCase().includes(q.toLowerCase()))
                .map((d) => (
                  <label key={d.id} className="pulse-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(d.id)}
                      onChange={(e) =>
                        toggle(e.target.checked ? [...selected, d.id] : selected.filter((i) => i !== d.id))
                      }
                    />
                    {d.name}
                  </label>
                ))}
            </div>
            <small>{selected.length} eligible products selected</small>
          </>
        )}
        <div className="pulse-pair">
          <Field
            label="Minimum items"
            type="number"
            name="quantity"
            min={1}
            max={500}
            defaultValue={r?.quantity ?? 2}
          />
          <Field
            label="Min. bill (₹)"
            name="minimum"
            type="number"
            min={0}
            step=".01"
            defaultValue={(r?.minimum ?? 0) / 100}
          />
        </div>
        {kind === 'percent' ? (
          <Field
            label="Discount (%)"
            name="percent"
            type="number"
            min={1}
            max={100}
            defaultValue={r?.percent ?? 10}
          />
        ) : (
          <>
            <label className="field-v">
              Free dish
              <Choice aria-label="Free dish" name="freeId" defaultValue={r?.freeId ?? ''}>
                <option value="">Choose dish</option>
                {data.menu.map((d) => (
                  <option key={d.id} value={d.id} disabled={!d.available || !d.active}>
                    {d.name}
                  </option>
                ))}
              </Choice>
            </label>
            <Field
              label="Free quantity"
              name="freeQty"
              type="number"
              min={1}
              max={50}
              defaultValue={r?.freeQty ?? 1}
            />
            <label className="bill-line">
              Repeat for each qualifying set <Switch name="repeat" defaultChecked={r?.repeat ?? false} />
            </label>
          </>
        )}
        <label className="bill-line">
          Enable offer
          <Switch name="active" defaultChecked={offer?.active ?? true} />
        </label>
      </Save>
    </Sheet>
  )
}
