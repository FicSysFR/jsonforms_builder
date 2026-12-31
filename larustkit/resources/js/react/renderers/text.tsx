import { type ChangeEvent, useState } from 'react'
import { Button, cx } from '../ui/components'
import { asNumber, type Control, type ControlRendererProps, Field, useControl } from './useControl'

/** String value, `restrict` limit and counter shared by the text widgets. */
const useText = (control: Control) => {
  const value = control.data === undefined || control.data === null ? '' : String(control.data)
  const maxLength = control.options.restrict ? control.schema.maxLength : undefined

  return {
    props: {
      ...control.inputProps,
      value,
      maxLength,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        control.setValue(event.target.value || undefined),
    },
    counter: maxLength !== undefined && (
      <p className="text-end text-xs text-jfb-muted tabular-nums">
        {value.length} / {maxLength}
      </p>
    ),
  }
}

export const TextControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const text = useText(control)

  return (
    <Field control={control} inside>
      <input type="text" {...text.props} />
      {text.counter}
    </Field>
  )
}

const DEFAULT_ROWS = 4

export const TextareaControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const text = useText(control)
  const maxRows = asNumber(control.options.rows)
  const minRows = asNumber(control.options.minRows) ?? Math.min(DEFAULT_ROWS, maxRows ?? Infinity)

  return (
    <Field control={control} inside>
      <textarea
        {...text.props}
        rows={minRows}
        className={cx(text.props.className, 'field-sizing-content')}
        style={{
          minHeight: `calc(${minRows}lh + 0.875rem)`,
          maxHeight: maxRows && `calc(${maxRows}lh + 0.875rem)`,
        }}
      />
      {text.counter}
    </Field>
  )
}

export const PasswordControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const text = useText(control)
  const [shown, setShown] = useState(false)

  return (
    <Field control={control} inside>
      <div className="flex gap-1">
        <input
          type={shown ? 'text' : 'password'}
          autoComplete="new-password"
          {...text.props}
          className={text.props.className}
        />
        <Button
          variant="ghost"
          icon={shown ? 'i-lucide-eye-off' : 'i-lucide-eye'}
          aria-pressed={shown}
          label={control.t(
            shown ? 'jsonformsBuilder.password.hide' : 'jsonformsBuilder.password.show',
          )}
          onClick={() => setShown(!shown)}
        />
      </div>
      {text.counter}
    </Field>
  )
}

/** A property fixed by `const`, such as the discriminant of a variant. */
export const ConstControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const value = control.schema.const

  return (
    <Field control={control} inside>
      <input
        type="text"
        {...control.inputProps}
        readOnly
        value={typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')}
      />
    </Field>
  )
}

/** Cells of a code: `options.length`, else what the schema allows, else 5. */
export const resolvePinLength = (
  option: unknown,
  schema: { maxLength?: number; minLength?: number; pattern?: string },
): number => {
  const fromOption = Number(option)
  if (Number.isInteger(fromOption) && fromOption > 0) return fromOption

  const range = schema.pattern?.match(/\{(\d+)(?:,(\d+))?\}/)
  return schema.maxLength || schema.minLength || Number(range?.[2] ?? range?.[1]) || 5
}

/** Whether a code only takes digits: `options.type`, else a pattern made of `\d` / `[0-9]`. */
export const isNumericPin = (option: unknown, pattern = ''): boolean =>
  option === 'number' ||
  (option !== 'text' &&
    /^\^?(?:\\d|\[0-9\])/.test(pattern) &&
    !/[a-z]/i.test(pattern.replace(/\\d/g, '')))

/** One-time or confidential code, as a single field: easier to fill, paste into and announce. */
export const PinControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { options, schema } = control
  const length = resolvePinLength(options.length, schema)
  const numeric = isNumericPin(options.type, schema.pattern)

  return (
    <Field control={control} inside>
      <input
        {...control.inputProps}
        type={options.mask ? 'password' : 'text'}
        inputMode={numeric ? 'numeric' : 'text'}
        autoComplete={options.otp ? 'one-time-code' : 'off'}
        maxLength={length}
        className={cx(control.inputProps.className, 'font-mono tracking-widest')}
        style={{ maxWidth: `calc(${length * 2}ch + 5rem)` }}
        value={String(control.data ?? '')}
        onChange={({ target }) =>
          control.setValue((numeric ? target.value.replace(/\D/g, '') : target.value) || undefined)
        }
      />
    </Field>
  )
}
