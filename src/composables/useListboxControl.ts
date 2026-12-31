import {
  and,
  hasType,
  isEnumControl,
  isOneOfEnumControl,
  optionIs,
  or,
  schemaMatches,
  uiTypeIs,
  type JsonSchema,
  type Tester,
} from '@jsonforms/core'

/** `items: { oneOf: [{ const: 'foo' }, …] }` — the "rich" enum form, with titles. */
export const hasOneOfEnumItems = (schema: JsonSchema): boolean =>
  Array.isArray(schema.oneOf) && schema.oneOf.every((entry) => entry.const !== undefined)

/** `items: { type: 'string', enum: [...] }` — the simple enum form. */
export const hasEnumItems = (schema: JsonSchema): boolean =>
  schema.type === 'string' && Array.isArray(schema.enum)

/**
 * An array whose values come from a closed list (`items.enum` or `items.oneOf` of
 * constants): the multi-select contract shared by `multi-enum` and `listbox`.
 */
export const isEnumArraySchema = (schema: JsonSchema): boolean => {
  if (!hasType(schema, 'array') || Array.isArray(schema.items)) {
    return false
  }

  const items = schema.items ?? {}

  return hasOneOfEnumItems(items) || hasEnumItems(items)
}

/** One value from a closed list (`enum` or `oneOf` of constants). */
export const isSingleListboxControl: Tester = and(
  or(isEnumControl, isOneOfEnumControl),
  optionIs('format', 'listbox'),
)

/** Several values from a closed list (`array` + `items.enum` / `items.oneOf`). */
export const isMultipleListboxControl: Tester = and(
  uiTypeIs('Control'),
  optionIs('format', 'listbox'),
  schemaMatches(isEnumArraySchema),
)

export const isListboxControl: Tester = or(isSingleListboxControl, isMultipleListboxControl)

/** Above this many options, the listbox shows its filter field unless told otherwise. */
export const LISTBOX_FILTER_THRESHOLD = 7

/**
 * `options.filter`: `true` / `false` force it, an object is passed to the filter
 * `UInput` (placeholder, icon, …). Unset, the filter appears for long lists only — on
 * five options it is one more field to read, on fifty it is the fastest way in.
 */
export const resolveListboxFilter = (
  option: unknown,
  optionCount: number,
): boolean | Record<string, unknown> => {
  if (typeof option === 'boolean') {
    return option
  }

  if (typeof option === 'object' && option !== null) {
    return option as Record<string, unknown>
  }

  return optionCount > LISTBOX_FILTER_THRESHOLD
}

/**
 * Translates a new multiple selection into JSON Forms `addItem` / `removeItem` calls,
 * which is all `useJsonFormsMultiEnumControl` exposes. Values already checked keep their
 * stored order; new ones are appended in selection order.
 */
export const diffSelection = (
  before: readonly unknown[],
  next: readonly unknown[],
): { added: unknown[]; removed: unknown[] } => ({
  added: next.filter((value) => !before.includes(value)),
  removed: before.filter((value) => !next.includes(value)),
})

/** `UListbox` emits an array in multiple mode; anything else means "nothing selected". */
export const toSelectionArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

type EnumOption = { label: string; value: unknown }

/**
 * `oneOf` constants may carry a `description`: `UListbox` shows it under the label, which
 * the dropdown renderers cannot. Plain `enum` options are returned unchanged.
 */
export const withOneOfDescriptions = <T extends EnumOption>(
  options: readonly T[],
  schema: JsonSchema | undefined,
): (T & { description?: string })[] => {
  const source = isEnumArraySchema(schema ?? {}) ? (schema?.items as JsonSchema) : schema
  const entries = Array.isArray(source?.oneOf) ? source.oneOf : []

  return options.map((option) => {
    const description = entries.find((entry) => entry.const === option.value)?.description

    return typeof description === 'string' && description !== ''
      ? { ...option, description }
      : option
  })
}

/**
 * In single mode, `UListbox` deselects the current option when it is clicked again. On a
 * required field that click would only produce a "required" error, so it is ignored — the
 * radio-group contract: a required choice can be changed, not emptied.
 */
export const isIgnoredListboxClear = (value: unknown, required: boolean | undefined): boolean =>
  required === true && (value === undefined || value === null)
