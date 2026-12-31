// biome-ignore-all lint/suspicious/noArrayIndexKey: rows have no identity besides their rank

import { Generate, type JsonSchema, type UISchemaElement } from '@jsonforms/core'
import { JsonFormsDispatch } from '@jsonforms/react'
import { useMemo, useState } from 'react'
import {
  createVariantValue,
  detectOneOfVariant,
  resolveCombinatorBranches,
} from '../../../../../src/composables/useOneOfControl'
import { ControlNotes, type ControlRendererProps, Field, useControl } from './useControl'

/**
 * Whether a generated layout has a control below the object itself. Without usable `properties` it
 * only describes the object, and dispatching it again would never end.
 */
const hasRenderableControl = (element: unknown): boolean => {
  const { type, scope, elements } = (element ?? {}) as {
    type?: string
    scope?: string
    elements?: unknown[]
  }
  return type === 'Control'
    ? !!scope && scope !== '#' && scope !== '#/'
    : !!elements?.some(hasRenderableControl)
}

export const ObjectControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, rootSchema, options, data, t } = control

  const detail = useMemo(() => {
    if (options.detail && typeof options.detail === 'object')
      return options.detail as UISchemaElement
    const generated = Generate.uiSchema(schema, 'VerticalLayout', undefined, rootSchema)
    return hasRenderableControl(generated) ? generated : undefined
  }, [options.detail, schema, rootSchema])

  if (!control.visible) return null

  // Shown read-only: hiding them would suggest that the form shows everything.
  const extras =
    data && typeof data === 'object' && !Array.isArray(data)
      ? Object.entries(data as Record<string, unknown>).filter(
          ([key]) => !Object.hasOwn(schema.properties ?? {}, key),
        )
      : []

  return (
    <fieldset aria-describedby={control.describedBy} className="min-w-0 space-y-3">
      {control.label && (
        <legend className="mb-2 text-sm font-semibold">
          {control.label}
          {control.showAsterisk && (
            <span aria-hidden="true" className="text-jfb-danger">
              {' '}
              *
            </span>
          )}
        </legend>
      )}
      {detail && (
        <JsonFormsDispatch
          schema={schema}
          uischema={detail}
          path={control.path}
          enabled={!control.locked}
          renderers={props.renderers}
          cells={props.cells}
        />
      )}
      {extras.length > 0 && (
        <div className="space-y-1 text-xs">
          <p className="font-semibold text-jfb-muted">
            {t('jsonformsBuilder.object.additionalProperties')}
          </p>
          <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {extras.map(([key, value]) => (
              <div key={key} className="flex gap-2">
                <dt className="font-medium text-jfb-muted">{key}</dt>
                <dd className="min-w-0 truncate">
                  {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <ControlNotes control={control} />
    </fieldset>
  )
}

/** `oneOf` / `anyOf` of objects: a variant menu, then the form of that variant. */
export const CombinatorControl = (props: ControlRendererProps) => {
  const control = useControl(props)
  const { schema, rootSchema, data, locked, t } = control
  const [choice, setChoice] = useState(0)

  const variants = useMemo(
    () => resolveCombinatorBranches(schema, rootSchema),
    [schema, rootSchema],
  )
  // Data that clearly belongs to a variant wins; otherwise the last choice stays.
  const detected = detectOneOfVariant(data, variants)
  const selected = detected < 0 ? choice : detected
  const variant: JsonSchema | undefined = variants[selected]
  const detail = useMemo(
    () => variant && Generate.uiSchema(variant, 'VerticalLayout', undefined, rootSchema),
    [variant, rootSchema],
  )

  if (!control.visible) return null

  const declared = schema.oneOf ?? schema.anyOf ?? []
  const { readOnly: _, placeholder: __, ...inputProps } = control.inputProps

  return (
    <div className="space-y-4">
      <Field control={control}>
        <select
          {...inputProps}
          disabled={locked}
          value={selected}
          onChange={({ target }) => {
            const index = Number(target.value)
            setChoice(index)
            // Variants exclude each other: their data does not carry over.
            control.setValue(createVariantValue(variants[index], rootSchema))
          }}
        >
          {variants.map(({ title }, index) => (
            <option key={index} value={index}>
              {declared[index]?.title ??
                title ??
                t('jsonformsBuilder.combinator.option', { index: index + 1 })}
            </option>
          ))}
        </select>
      </Field>
      {variant && detail && (
        <JsonFormsDispatch
          key={selected}
          schema={variant}
          uischema={detail}
          path={control.path}
          enabled={!locked}
          renderers={props.renderers}
          cells={props.cells}
        />
      )}
    </div>
  )
}
