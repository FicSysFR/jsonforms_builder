// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import {
  defaultTranslator,
  type EnumOption,
  enumToEnumOptionMapper,
  getI18nKeyPrefix,
  type JsonSchema,
  oneOfToEnumOptionMapper,
} from '@jsonforms/core'
import { useJsonForms } from '@jsonforms/react'
import { type ClipboardEvent, type KeyboardEvent, useState } from 'react'
import { Button, cx, FOCUS_RING } from '../ui/components'
import { extraText } from '../ui/text'
import { asString, type Control, type ControlRendererProps, Field, useControl } from './useControl'

const CHECK_CLASS = cx(
  'size-4 shrink-0 cursor-pointer accent-jfb-primary disabled:cursor-not-allowed disabled:opacity-60',
  FOCUS_RING,
)

export const BooleanControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { readOnly: _, placeholder: __, className: ___, ...inputProps } = control.inputProps
  const toggle = !!control.options.toggle

  return (
    <Field control={control} ownLabel>
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          {...inputProps}
          role={toggle ? 'switch' : undefined}
          checked={control.data === true}
          disabled={control.locked}
          className={cx(
            toggle
              ? 'relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-jfb-muted transition-colors before:absolute before:start-0.5 before:top-0.5 before:size-4 before:rounded-full before:bg-jfb-surface before:transition-transform checked:bg-jfb-primary checked:before:translate-x-4 disabled:cursor-not-allowed disabled:opacity-60'
              : CHECK_CLASS,
            toggle && FOCUS_RING,
          )}
          onChange={({ target }) => control.setValue(target.checked)}
        />
        {control.label}
      </label>
    </Field>
  )
}

/** Values of `enum` or `oneOf: [{ const, title }]`, labelled through the translator. */
const useChoices = (control: Control, schema: JsonSchema): EnumOption[] => {
  const translate = useJsonForms().i18n?.translate ?? defaultTranslator
  const prefix = getI18nKeyPrefix(schema, control.uischema, control.path)

  if (schema.oneOf) {
    return schema.oneOf.map((entry) => oneOfToEnumOptionMapper(entry, translate, prefix))
  }

  return (schema.enum ?? []).map((value) => enumToEnumOptionMapper(value, translate, prefix))
}

/** Native menu; the option rank stands for the value, which may be of any type. */
export const SelectControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { suggestion, placeholder } = control.options
  const choices = useChoices(
    control,
    Array.isArray(suggestion) ? { enum: suggestion.map(String) } : control.schema,
  )
  const selected = choices.findIndex(({ value }) => Object.is(value, control.data))
  const { readOnly: _, placeholder: __, ...inputProps } = control.inputProps

  return (
    <Field control={control} inside>
      <select
        {...inputProps}
        disabled={control.locked}
        value={selected < 0 ? '' : String(selected)}
        onChange={({ target }) =>
          control.setValue(target.value === '' ? undefined : choices[Number(target.value)].value)
        }
      >
        <option value="">
          {asString(placeholder) ?? control.t('jsonformsBuilder.select.placeholder')}
        </option>
        {choices.map(({ label }, index) => (
          <option key={index} value={index}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  )
}

const isHorizontal = ({ options }: Control) =>
  options.orientation === 'horizontal' ||
  (options.orientation !== 'vertical' && options.vertical === false)

const ChoiceList = ({
  control,
  choices,
  type,
  isChecked,
  onToggle,
}: {
  control: Control
  choices: EnumOption[]
  type: 'radio' | 'checkbox'
  isChecked: (value: unknown) => boolean
  onToggle: (value: unknown, checked: boolean) => void
}) => (
  <div
    className={cx('flex gap-2', isHorizontal(control) ? 'flex-row flex-wrap gap-x-4' : 'flex-col')}
  >
    {choices.map(({ label, value }, index) => (
      <label key={index} className="inline-flex items-center gap-2 text-sm">
        <input
          type={type}
          name={control.id}
          checked={isChecked(value)}
          disabled={control.locked}
          className={CHECK_CLASS}
          onChange={({ target }) => onToggle(value, target.checked)}
        />
        {label}
      </label>
    ))}
  </div>
)

export const RadioControl = (props: ControlRendererProps) => {
  const control = useControl(props)

  return (
    <Field control={control} group>
      <ChoiceList
        control={control}
        choices={useChoices(control, control.schema)}
        type="radio"
        isChecked={(value) => Object.is(value, control.data)}
        onToggle={(value) => control.setValue(value)}
      />
    </Field>
  )
}

const asList = (data: unknown): unknown[] => (Array.isArray(data) ? data : [])

/** `undefined` rather than `[]`: an emptied list must not fail `minItems` when optional. */
const orUndefined = (list: unknown[]) => (list.length ? list : undefined)

/** Choices of `items.enum` or `items.oneOf`, or the `suggestion` option of a list of values. */
export const MultiEnumControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, options, required } = control
  const items = (schema.items ?? {}) as JsonSchema
  const suggestions = Array.isArray(options.suggestion) ? options.suggestion : undefined
  const choices = useChoices(
    control,
    suggestions && !items.enum && !items.oneOf
      ? { enum: items.type === 'string' ? suggestions.map(String) : suggestions }
      : items,
  )
  const selected = asList(control.data)

  return (
    <Field control={control} group>
      <ChoiceList
        control={control}
        choices={choices}
        type="checkbox"
        isChecked={(value) => selected.includes(value)}
        onToggle={(value, checked) => {
          const next = checked ? [...selected, value] : selected.filter((item) => item !== value)
          // An empty list is a valid answer to a required field, an absent one is not.
          control.setValue(required ? next : orUndefined(next))
        }}
      />
    </Field>
  )
}

export const TagsControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, options, locked, inputProps } = control
  const [draft, setDraft] = useState('')
  const tags = asList(control.data).map((tag) => String(tag ?? ''))
  const delimiter = typeof options.delimiter === 'string' ? options.delimiter : ','
  const items = schema.items as JsonSchema | undefined

  const add = (texts: string[]) => {
    const next = [...tags]
    for (const text of texts.map((entry) => entry.trim())) {
      const full = schema.maxItems !== undefined && next.length >= schema.maxItems
      if (text && !full && !(schema.uniqueItems && next.includes(text))) next.push(text)
    }
    setDraft('')
    if (next.length > tags.length) control.setValue(next)
  }

  const removeAt = (index: number) =>
    control.setValue(orUndefined(tags.filter((_, i) => i !== index)))

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' || event.key === delimiter) {
      event.preventDefault()
      add([draft])
    } else if (event.key === 'Backspace' && !draft && tags.length) {
      removeAt(tags.length - 1)
    }
  }

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text')
    if (!delimiter || !pasted.includes(delimiter)) return
    event.preventDefault()
    add((draft + pasted).split(delimiter))
  }

  return (
    <Field control={control} inside>
      {tags.length > 0 && (
        <ul className="mb-1 flex flex-wrap gap-1">
          {tags.map((tag, index) => (
            <li
              key={`${index}-${tag}`}
              className="inline-flex max-w-full items-center gap-1 rounded-md bg-jfb-raised ps-2 text-sm"
            >
              <span className="truncate">{tag}</span>
              <Button
                variant="ghost"
                icon="i-lucide-x"
                label={extraText(control.t, 'removeTag', { label: tag })}
                disabled={locked}
                onClick={() => removeAt(index)}
              />
            </li>
          ))}
        </ul>
      )}
      <input
        type="text"
        {...inputProps}
        maxLength={items?.maxLength}
        value={draft}
        onChange={({ target }) => setDraft(target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={() => {
          inputProps.onBlur()
          if (draft) add([draft])
        }}
      />
    </Field>
  )
}
