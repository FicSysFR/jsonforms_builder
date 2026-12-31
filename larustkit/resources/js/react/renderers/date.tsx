import { useRef, useState } from 'react'
import { Button } from '../ui/components'
import { extraText } from '../ui/text'
import { CalendarGrid } from './CalendarGrid'
import { fromNative, isDateAllowed, resolveDateFormat, splitOffset, toNative } from './dateFormat'
import { UnsupportedNotice } from './unsupported'
import {
  asNumber,
  asString,
  type Control,
  type ControlRendererProps,
  Field,
  useControl,
} from './useControl'

const DateField = ({ control }: { control: Control }) => {
  const { data, options, inputProps, schema } = control
  const format = resolveDateFormat(schema.format ?? asString(options.format), options.pattern)
  const hasDate = format.inputType !== 'time'
  const isAllowed = (text: string) =>
    !hasDate || isDateAllowed(text.slice(0, format.native.length), options)

  // Text being edited: a partial or refused date is not written, and writing the stored one back
  // into the field would reset the segment under the cursor.
  const [draft, setDraft] = useState<string>()
  // Clearing one segment empties the field: its offset must survive until the date is complete again.
  const edited = useRef<unknown>(undefined)
  const refused = !!draft && fromNative(draft, format, undefined) !== undefined && !isAllowed(draft)
  const offset = format.offset && typeof data === 'string' ? splitOffset(data).offset : undefined

  const onChange = (text: string) => {
    setDraft(text)
    edited.current = data ?? edited.current
    if (!text) {
      control.setValue(undefined)
      return
    }
    const value = fromNative(text, format, edited.current, options)
    if (value !== undefined && isAllowed(text)) control.setValue(value)
  }

  // Native fields want bounds in their own format.
  const bound = (name: string, time: string) => {
    const day = asString(options[name])
    if (!hasDate || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined
    return format.inputType === 'datetime-local'
      ? `${day}T${time}`
      : day.slice(0, format.native.length)
  }

  return (
    <Field control={control} inside>
      <div className="flex items-center gap-2">
        <input
          {...inputProps}
          type={format.inputType}
          step={format.pattern.includes('s') ? 1 : undefined}
          min={bound('minDate', '00:00')}
          max={bound('maxDate', '23:59')}
          aria-invalid={refused || inputProps['aria-invalid']}
          value={draft ?? toNative(data, format)}
          onChange={({ target }) => onChange(target.value)}
          onBlur={() => {
            inputProps.onBlur()
            setDraft(undefined)
            edited.current = undefined
          }}
        />
        {offset && (
          <span className="shrink-0 text-xs text-jfb-muted">
            {offset === 'Z' ? 'UTC' : `UTC${offset}`}
          </span>
        )}
      </div>
    </Field>
  )
}

/** `date`, `time` and `date-time` strings, through the browser's own field. */
export const DateControl = (props: ControlRendererProps) => (
  <DateField control={useControl(props)} />
)

/** Inline calendar: one day, or a `{ start, end }` period with `options.range`. */
export const CalendarControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { data, options, locked, t } = control
  const range = !!options.range
  const format = resolveDateFormat('date', options.pattern)

  // A pattern without days (`YYYY-MM`, `YYYY`) leaves nothing to pick on a grid of days.
  if (format.inputType !== 'date') {
    return range ? (
      <UnsupportedNotice type={`calendar (range, ${format.pattern})`} />
    ) : (
      <DateField control={control} />
    )
  }

  const period = (range && data && typeof data === 'object' ? data : {}) as {
    start?: string
    end?: string
  }
  const start = toNative(range ? period.start : data, format)
  const end = range ? toNative(period.end, format) : start
  const store = (day: string) => fromNative(day, format, undefined)

  const onPick = (day: string) => {
    if (!range) control.setValue(store(day))
    else if (!start || end) control.setValue({ start: store(day) })
    else {
      const [first, last] = [start, day].sort()
      control.setValue({ start: store(first), end: store(last) })
    }
  }

  return (
    <Field control={control} group>
      <CalendarGrid
        start={start}
        end={end}
        months={asNumber(options.months) ?? (range ? 2 : 1)}
        weekNumbers={!!options.weekNumbers}
        locale={asString(options.locale) ?? t('jsonformsBuilder.locale')}
        isDisabled={(day) => locked || !isDateAllowed(day, options)}
        onPick={onPick}
        t={t}
      />
      {range && <p className="text-xs text-jfb-muted">{extraText(t, 'periodStart')}</p>}
      {start && !locked && (
        <Button variant="ghost" icon="i-lucide-x" onClick={() => control.setValue(undefined)}>
          {t('jsonformsBuilder.date.clear')}
        </Button>
      )}
    </Field>
  )
}
