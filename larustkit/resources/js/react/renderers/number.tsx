// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import { cx } from '../ui/components'
import { Icon } from '../ui/icons'
import { formatNumber, parseNumber, useDraft } from '../ui/useDraft'
import {
  asNumber,
  asString,
  type ControlRendererProps,
  Field,
  type Options,
  useControl,
} from './useControl'

export const NumberControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, options } = control
  const data = asNumber(control.data)

  const [draft, setDraft] = useDraft(data, parseNumber, formatNumber)

  return (
    <Field control={control} inside>
      <input
        type="number"
        {...control.inputProps}
        min={schema.minimum}
        max={schema.maximum}
        step={asNumber(options.step) ?? (schema.type === 'integer' ? 1 : 0.1)}
        value={draft}
        onChange={({ target }) => {
          setDraft(target.value)
          control.setValue(parseNumber(target.value))
        }}
      />
    </Field>
  )
}

export const SliderControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, options } = control
  const min = schema.minimum ?? 0
  const value = asNumber(control.data) ?? min
  const { readOnly: _, placeholder: __, className: ___, ...inputProps } = control.inputProps

  return (
    <Field control={control}>
      <div className="flex items-center gap-4">
        <input
          type="range"
          {...inputProps}
          disabled={control.locked}
          min={min}
          max={schema.maximum ?? 100}
          step={asNumber(options.step) ?? schema.multipleOf ?? 1}
          value={value}
          className="min-w-0 flex-1 cursor-pointer accent-jfb-primary disabled:cursor-not-allowed disabled:opacity-60"
          onChange={({ target }) => control.setValue(Number(target.value))}
        />
        {options.hideValue !== true && (
          <output
            htmlFor={control.id}
            className="w-12 text-end text-sm text-jfb-muted tabular-nums"
          >
            {value}
          </output>
        )}
      </div>
    </Field>
  )
}

/** Icons of a rating: `options.length`, else the schema `maximum`, else 5. */
export const resolveRatingLength = (option: unknown, maximum?: number): number => {
  const fromOption = Number(option)
  if (Number.isInteger(fromOption) && fromOption > 0) return fromOption
  return maximum && maximum > 0 ? Math.round(maximum) : 5
}

/** Values one icon stands for: `multipleOf: 0.5` makes two of them. */
export const resolveRatingStep = (multipleOf?: number): number =>
  multipleOf && multipleOf > 0 && multipleOf < 1 ? Math.round(1 / multipleOf) : 1

const ratingIcon = (options: Options, name: string) => asString(options[name]) ?? 'i-lucide-star'

export const RatingControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, options, id, locked } = control
  const value = asNumber(control.data) ?? 0
  const length = resolveRatingLength(options.length, schema.maximum)
  const steps = resolveRatingStep(schema.multipleOf)
  const clearable = options.clearable === undefined ? !control.required : !!options.clearable

  return (
    <Field control={control} group>
      <div className="flex items-center gap-3">
        <div className="flex">
          {Array.from({ length }, (_, index) => (
            <span
              key={index}
              className="relative rounded-sm p-0.5 has-focus-visible:outline-2 has-focus-visible:outline-jfb-primary"
            >
              <Icon
                name={ratingIcon(options, options.emptyIcon ? 'emptyIcon' : 'icon')}
                className="size-6 text-jfb-muted"
              />
              <span
                className="absolute inset-y-0.5 start-0.5 overflow-hidden"
                style={{ width: `calc(${Math.min(Math.max(value - index, 0), 1)} * 1.5rem)` }}
              >
                <Icon
                  name={ratingIcon(options, 'icon')}
                  className={cx('size-6 text-jfb-primary', !options.emptyIcon && 'fill-current')}
                />
              </span>
              {Array.from({ length: steps }, (_, step) => {
                const note = index + (step + 1) / steps
                return (
                  <input
                    key={note}
                    type="radio"
                    name={id}
                    aria-label={`${note} / ${length}`}
                    checked={value === note}
                    disabled={locked}
                    className="absolute inset-y-0 m-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    style={{
                      width: `${100 / steps}%`,
                      insetInlineStart: `${(step * 100) / steps}%`,
                    }}
                    onChange={() => control.setValue(note)}
                    // Picking the current note again clears it.
                    onClick={() => {
                      if (clearable && value === note) control.setValue(undefined)
                    }}
                  />
                )
              })}
            </span>
          ))}
        </div>
        {options.hideValue !== true && (
          <span className="shrink-0 text-sm text-jfb-muted tabular-nums">
            {asNumber(control.data) === undefined ? '—' : `${value} / ${length}`}
          </span>
        )}
      </div>
    </Field>
  )
}
