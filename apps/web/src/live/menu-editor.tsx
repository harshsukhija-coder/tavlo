'use client'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useStudio } from './context'
import { Choice } from './choice'
import { Button, Field, Save, Sheet, str, catalog } from './shared'
import { paise } from '../money'
import type { Dish, Product } from './types'

export function MenuEditor({
  product,
  entry,
  close,
}: {
  product: Product
  entry?: Dish
  close: () => void
}) {
  const { data, write } = useStudio()
  const [track, toggle] = useState(entry?.track ?? false)
  const [parts, set] = useState(entry?.recipe ?? [])
  return (
    <Sheet
      title={entry?.name ?? product.name}
      description={
        'Global product · ' +
        (entry?.globalName ?? product.name) +
        ' · Changes apply only to ' +
        data.restaurant.name +
        '.'
      }
      close={close}
    >
      <Save
        label={entry ? 'Save changes' : 'Add to menu'}
        save={async (f) => {
          if (track && !parts.length) throw Error('Add at least one ingredient to track.')
          const fields = {
            productId: product.id,
            price: paise(str(f, 'price')),
            available: f.has('available'),
            localName: str(f, 'menuTitle') || null,
            localDescription: str(f, 'localDescription') || null,
            localPhoto: str(f, 'photo') ? Number(str(f, 'photo')) : null,
            track,
            recipe: parts,
          }
          const image = f.get('image')
          if (image instanceof File && image.size) {
            if (image.size > 4 * 1024 * 1024) throw Error('Choose a photo up to 4 MB.')
            const form = new FormData()
            form.set('fields', JSON.stringify(fields))
            form.set('image', image)
            await write('/menu', form, 'PUT')
          } else await write('/menu', fields, 'PUT')
          close()
        }}
      >
        <Field
          label="Restaurant price (₹)"
          name="price"
          type="number"
          min=".01"
          step=".01"
          defaultValue={(entry?.price ?? product.price) / 100}
        />
        <label className="bill-line">
          Available to order
          <Switch name="available" defaultChecked={entry?.available ?? true} />
        </label>
        <h3>Menu details</h3>
        <small>Leave fields blank to follow the global product.</small>
        <Field
          label="Menu name"
          name="menuTitle"
          defaultValue={entry?.localName ?? ''}
          required={false}
          maxLength={100}
          placeholder={entry?.globalName ?? product.name}
        />
        <Field
          label="Description"
          name="localDescription"
          defaultValue={entry?.localDescription ?? ''}
          required={false}
          maxLength={360}
        />
        <label className="field-v">
          Menu photo
          <Choice aria-label="Menu photo" name="photo" defaultValue={entry?.localPhoto ?? ''}>
            <option value="">Use global photo</option>
            {entry?.localPhoto != null && entry.localPhoto >= 16 && (
              <option value={entry.localPhoto}>Current upload</option>
            )}
            {catalog.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </Choice>
        </label>
        <label className="field-v">
          Upload a photo
          <input
            type="file"
            className="product-file"
            name="image"
            accept="image/jpeg,image/webp,image/png"
          />
          <small>JPG, PNG or WebP up to 4 MB. Replaces the selected image.</small>
        </label>
        <label className="bill-line">
          <b>Track inventory</b>
          <Switch checked={track} onCheckedChange={toggle} />
        </label>
        <p>
          Quantities per serving. Use whole units such as 1 base, 80 g cheese and 25 ml sauce. Turning
          tracking off keeps the recipe.
        </p>
        {track && (
          <>
            {!data.supplies.length && <p>Add ingredients in Inventory before enabling tracking.</p>}
            {parts.map((p, i) => (
              <div key={i} className="pulse-part">
                <label className="field-v">
                  Ingredient
                  <Choice
                    aria-label={'Ingredient ' + (i + 1)}
                    value={p.id}
                    onValueChange={(id) => set(parts.map((x, n) => (n === i ? { ...p, id } : x)))}
                  >
                    {data.supplies.map((d) => (
                      <option
                        key={d.id}
                        value={d.id}
                        disabled={parts.some((other, n) => n !== i && other.id === d.id)}
                      >
                        {d.name + ' · ' + d.unit}
                      </option>
                    ))}
                  </Choice>
                </label>
                <Field
                  label="Units"
                  type="number"
                  min={1}
                  max={1000000}
                  value={p.qty || ''}
                  onChange={(e) =>
                    set(parts.map((x, n) => (n === i ? { ...p, qty: Number(e.target.value) } : x)))
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-label="Remove ingredient"
                  onClick={() => set(parts.filter((_, n) => i !== n))}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={parts.length >= Math.min(data.supplies.length, 100)}
              onClick={() => {
                const d = data.supplies.find((d) => !parts.some((p) => p.id === d.id))
                if (d) set([...parts, { id: d.id, qty: 1 }])
              }}
            >
              <Plus />
              Add ingredient to recipe
            </Button>
          </>
        )}
      </Save>
    </Sheet>
  )
}
