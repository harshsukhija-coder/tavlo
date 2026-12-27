'use client'
import { Children, isValidElement, useState, type ReactNode, type ComponentProps } from 'react'
import { Select } from 'radix-ui'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'

type Props = {
  'aria-label': string
  value?: string | number
  defaultValue?: string | number
  name?: string
  required?: boolean
  disabled?: boolean
  children: ReactNode
  onValueChange?: (value: string) => void
}

// Accept the same option markup across pages and submit the raw value through FormData.
export function Choice({ children, value, defaultValue, onValueChange, ...props }: Props) {
  const options = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<ComponentProps<'option'>>(child)) return []
    const { children: text, disabled, value } = child.props
    return [{ text, disabled, id: String(value ?? text) }]
  })
  const [internal, choose] = useState(defaultValue === undefined ? options[0]?.id : String(defaultValue))
  const selected = value === undefined ? internal : String(value)
  const blank = options.find((o) => !o.id)
  const emptyKey = '__tavlo_empty__'
  return (
    <>
      {props.name && (
        <input type="hidden" name={props.name} value={selected ?? ''} disabled={props.disabled} />
      )}
      <Select.Root
        value={selected === '' && !props.required ? emptyKey : selected}
        onValueChange={(v) => {
          const next = v === emptyKey ? '' : v
          choose(next)
          onValueChange?.(next)
        }}
        disabled={props.disabled}
        required={props.required}
      >
        <Select.Trigger className="choice-trigger" aria-label={props['aria-label']}>
          <Select.Value placeholder={blank?.text || 'Select'} />
          <Select.Icon>
            <ChevronDown size={16} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content position="popper" sideOffset={7} collisionPadding={12} className="choice-pop">
            <Select.ScrollUpButton>
              <ChevronUp size={16} />
            </Select.ScrollUpButton>
            <Select.Viewport className="choice-list">
              {options
                .filter((o) => o.id || !props.required)
                .map((o) => (
                  <Select.Item
                    key={o.id}
                    value={o.id || emptyKey}
                    disabled={o.disabled}
                    className="choice-item"
                  >
                    <Select.ItemText>{o.text}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={16} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
            </Select.Viewport>
            <Select.ScrollDownButton>
              <ChevronDown size={16} />
            </Select.ScrollDownButton>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </>
  )
}
