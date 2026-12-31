import {
  Actions,
  type ControlElement,
  defaultErrorTranslator,
  defaultTranslator,
  errorAt,
  getCombinedErrorMessage,
  type JsonFormsSubStates,
  type OwnPropsOfControl,
  type StatePropsOfControl,
} from '@jsonforms/core'
import { ctxToControlProps, useJsonForms } from '@jsonforms/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { cx, INPUT_CLASS } from '../ui/components'
import { Icon } from '../ui/icons'
import { useUiText } from '../ui/text'

export type Options = Record<string, unknown>

/** Props the JSON Forms dispatcher gives to the renderer of a `Control`. */
export type ControlRendererProps = OwnPropsOfControl & { uischema: ControlElement; path: string }

/** Errors given by the host (`additionalErrors`): never delayed, typing cannot fix them. */
const hostErrors = (
  { core, i18n }: JsonFormsSubStates,
  { schema, uischema, path }: StatePropsOfControl,
): string => {
  const additional = core?.additionalErrors ?? []
  if (!core || !additional.length) return ''

  const errors = errorAt(path, schema)(core).filter((error) => additional.includes(error))
  return errors.length
    ? getCombinedErrorMessage(
        errors,
        i18n?.translateError ?? defaultErrorTranslator,
        i18n?.translate ?? defaultTranslator,
        schema,
        uischema,
        path,
      )
    : ''
}

/** State shared by every control: resolved options, lock, errors, ARIA wiring and writes. */
export const useControl = (props: ControlRendererProps) => {
  const context = useJsonForms()
  const control = ctxToControlProps(context, props)
  const { schema, path, data, visible, required, label } = control
  const t = useUiText()
  const id = useId()
  const [touched, setTouched] = useState(false)

  const options: Options = { ...control.config, ...control.uischema.options }
  const readonly =
    control.readonly === true ||
    options.readonly === true ||
    (schema as { readOnly?: boolean }).readOnly === true
  const locked = !control.enabled || readonly

  const write = (value: unknown) => {
    context.dispatch?.(Actions.update(path, () => value))
  }

  /** A user edit; `undefined` removes the property. Ignored when the control is locked. */
  const setValue = (value: unknown) => {
    if (locked) return
    setTouched(true)
    write(value)
  }

  // A control hidden by a rule goes back to its default value, unless `clearOnHide` is false.
  const wasVisible = useRef(visible)
  useEffect(() => {
    const justHidden = wasVisible.current && !visible
    wasVisible.current = visible
    if (justHidden && options.clearOnHide !== false && !Object.is(data, schema.default)) {
      write(schema.default)
    }
  })

  const errors =
    touched || !options.enableFilterErrorsBeforeTouch
      ? control.errors
      : hostErrors(context, control)
  const description = options.hideDescription === true ? undefined : control.description
  const describedBy = cx(description && `${id}-description`, errors && `${id}-errors`) || undefined

  // Rows of a list of values have no label: name them after their position.
  const rank = /\.(\d+)$/.exec(path)?.[1]
  const ariaLabel = label
    ? undefined
    : rank === undefined
      ? path
      : t('jsonformsBuilder.array.item', { index: Number(rank) + 1 })

  const text = (name: string) =>
    typeof options[name] === 'string' ? (options[name] as string) : undefined
  const iconsInside = options.iconPlacement === 'inside'
  const leadingIcon = text('leadingIcon')
  const trailingIcon = text('trailingIcon')

  return {
    ...control,
    t,
    id,
    options,
    readonly,
    locked,
    setValue,
    errors,
    description,
    describedBy,
    ariaLabel,
    showAsterisk: !!required && options.hideRequiredAsterisk !== true,
    leadingIcon,
    trailingIcon,
    iconsInside,
    /** Props of the single native field of a control. */
    inputProps: {
      id,
      'aria-label': ariaLabel,
      'aria-invalid': errors ? true : undefined,
      'aria-required': required || undefined,
      'aria-describedby': describedBy,
      placeholder: text('placeholder'),
      autoFocus: options.focus === true,
      disabled: !control.enabled && !readonly,
      readOnly: readonly,
      onBlur: () => setTouched(true),
      className: cx(
        INPUT_CLASS,
        iconsInside && leadingIcon && 'ps-9',
        iconsInside && trailingIcon && 'pe-9',
      ),
    },
  }
}

export type Control = ReturnType<typeof useControl>

const ControlLabel = ({ control }: { control: Control }) => (
  <>
    {control.label}
    {control.showAsterisk && (
      <span aria-hidden="true" className="text-jfb-danger">
        {' '}
        *
      </span>
    )}
  </>
)

const LABEL_CLASS = 'block text-sm font-medium'

/** Help and errors shown under a control. */
export const ControlNotes = ({ control }: { control: Control }) => (
  <>
    {control.description && (
      <p id={`${control.id}-description`} className="text-xs text-jfb-muted">
        {control.description}
      </p>
    )}
    {control.errors && (
      <p id={`${control.id}-errors`} className="text-xs whitespace-pre-line text-jfb-danger">
        {control.errors}
      </p>
    )}
  </>
)

export interface FieldProps {
  control: Control
  children: ReactNode
  /** Several widgets share the label: they are grouped instead of labelled one by one. */
  group?: boolean
  /** The widget shows the label itself (checkbox). */
  ownLabel?: boolean
  /** The widget leaves room for `iconPlacement: 'inside'`. */
  inside?: boolean
}

/** Label, icons, help and errors around a widget. */
export const Field = ({ control, children, group, ownLabel, inside }: FieldProps) => {
  if (!control.visible) return null

  const { leadingIcon, trailingIcon } = control
  const overlay = inside && control.iconsInside
  const iconClass = 'size-4 shrink-0 text-jfb-muted'

  const widget =
    leadingIcon || trailingIcon ? (
      <div className={overlay ? 'relative' : 'flex items-center gap-2'}>
        {leadingIcon && (
          <Icon
            name={leadingIcon}
            className={cx(
              iconClass,
              overlay && 'pointer-events-none absolute start-3 top-1/2 -translate-y-1/2',
            )}
          />
        )}
        <div className="min-w-0 flex-1">{children}</div>
        {trailingIcon && (
          <Icon
            name={trailingIcon}
            className={cx(
              iconClass,
              overlay && 'pointer-events-none absolute end-3 top-1/2 -translate-y-1/2',
            )}
          />
        )}
      </div>
    ) : (
      children
    )

  if (group) {
    return (
      <fieldset
        aria-label={control.ariaLabel}
        aria-describedby={control.describedBy}
        className="min-w-0 space-y-1"
      >
        {control.label && (
          <legend className={cx(LABEL_CLASS, 'mb-1')}>
            <ControlLabel control={control} />
          </legend>
        )}
        {widget}
        <ControlNotes control={control} />
      </fieldset>
    )
  }

  return (
    <div className="min-w-0 space-y-1">
      {control.label && !ownLabel && (
        <label htmlFor={control.id} className={LABEL_CLASS}>
          <ControlLabel control={control} />
        </label>
      )}
      {widget}
      <ControlNotes control={control} />
    </div>
  )
}

/** A finite number, else `undefined`. */
export const asNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

export const asString = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined
