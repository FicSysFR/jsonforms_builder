import {
  and,
  categorizationHasCategory,
  formatIs,
  hasOption,
  hasType,
  isAnyOfControl,
  isBooleanControl,
  isCategorization,
  isDateControl,
  isDateTimeControl,
  isEnumControl,
  isIntegerControl,
  isLayout,
  isMultiLineControl,
  isNumberControl,
  isObjectArrayControl,
  isObjectControl,
  isOneOfControl,
  isOneOfEnumControl,
  isPrimitiveArrayControl,
  isStringControl,
  isTimeControl,
  type JsonFormsRendererRegistryEntry,
  type JsonSchema,
  optionIs,
  or,
  rankWith,
  Resolve,
  schemaMatches,
  type Tester,
  uiTypeIs,
} from '@jsonforms/core'
import type { ComponentType } from 'react'
import { ArrayControl, ListWithDetailControl } from './array'
import {
  BooleanControl,
  MultiEnumControl,
  RadioControl,
  SelectControl,
  TagsControl,
} from './choice'
import { ColorControl } from './color'
import { CalendarControl, DateControl } from './date'
import { FileControl } from './file'
import { CategorizationElement, GroupElement, LabelView, LayoutElement } from './layouts'
import { NumberControl, RatingControl, SliderControl } from './number'
import { CombinatorControl, ObjectControl } from './object'
import { ConstControl, PasswordControl, PinControl, TextareaControl, TextControl } from './text'
import { UnsupportedElement } from './unsupported'
import { WysiwygControl } from './wysiwyg'

const isNumeric = or(isIntegerControl, isNumberControl)

const isSlider = and(
  isNumeric,
  ({ options }) => !!options?.slider,
  schemaMatches(({ minimum, maximum }) => minimum !== undefined && maximum !== undefined),
)

/** Schema of the items of a homogeneous array. */
const itemsOf = (schema: JsonSchema): JsonSchema | undefined =>
  hasType(schema, 'array') && !Array.isArray(schema.items) ? (schema.items ?? {}) : undefined

/** `undefined` for a broken reference: the resolver throws on some of them. */
const resolveRef = (ref: string, rootSchema: JsonSchema): JsonSchema | undefined => {
  try {
    return Resolve.schema(rootSchema, ref, rootSchema)
  } catch {
    return undefined
  }
}

const isTags = and(
  uiTypeIs('Control'),
  optionIs('format', 'tags'),
  schemaMatches((schema) => {
    const items = itemsOf(schema)
    return !!items && (items.type === undefined || hasType(items, 'string'))
  }),
)

const isMultiEnum = and(
  uiTypeIs('Control'),
  schemaMatches((schema) => {
    const items = itemsOf(schema)
    return !!items?.enum || !!items?.oneOf?.every((entry) => entry.const !== undefined)
  }),
)

const isFile = and(
  uiTypeIs('Control'),
  or(
    isStringControl,
    schemaMatches(({ type }) => type === 'array'),
  ),
  or(formatIs('data-url'), optionIs('format', 'file')),
)

const isCalendar = and(
  optionIs('format', 'calendar'),
  or(
    isDateControl,
    and(
      uiTypeIs('Control'),
      optionIs('range', true),
      schemaMatches(({ type }) => type === 'object'),
    ),
  ),
)

/** A union such as `['object', 'string']` without properties has nothing to expand. */
const isPlainObject = and(
  isObjectControl,
  schemaMatches(({ type, properties }) => !!properties || !Array.isArray(type)),
)

const isConst = and(
  uiTypeIs('Control'),
  schemaMatches((schema) => schema.const !== undefined && schema.enum === undefined),
)

const isCombinatorArray = and(
  uiTypeIs('Control'),
  schemaMatches((schema, rootSchema) => {
    const items = itemsOf(schema)
    const resolved = items?.$ref ? resolveRef(items.$ref, rootSchema) : items
    return !!(resolved?.oneOf ?? resolved?.anyOf)
  }),
)

const isEnumLike = or(isEnumControl, isOneOfEnumControl)

const entry = (
  rank: number,
  tester: Tester,
  // Each renderer narrows the props of the dispatcher to its own element.
  // biome-ignore lint/suspicious/noExplicitAny: heterogeneous registry
  renderer: ComponentType<any>,
): JsonFormsRendererRegistryEntry => ({ tester: rankWith(rank, tester), renderer })

/** Tailwind CSS renderers for `<JsonForms>`, with the ranks of the Vue ones. */
export const reactRenderers: JsonFormsRendererRegistryEntry[] = [
  entry(0, () => true, UnsupportedElement),

  entry(1, isStringControl, TextControl),
  entry(1, isNumeric, NumberControl),
  entry(1, isBooleanControl, BooleanControl),
  entry(1, isPrimitiveArrayControl, ArrayControl),
  entry(2, or(isObjectArrayControl, isCombinatorArray), ArrayControl),
  entry(2, and(isStringControl, isMultiLineControl), TextareaControl),
  entry(2, and(isStringControl, formatIs('password')), PasswordControl),
  entry(2, or(isDateControl, isDateTimeControl, isTimeControl), DateControl),
  entry(2, or(isEnumControl, and(isStringControl, hasOption('suggestion'))), SelectControl),
  entry(
    2,
    and(isPrimitiveArrayControl, ({ options }) => Array.isArray(options?.suggestion)),
    MultiEnumControl,
  ),
  entry(2, isPlainObject, ObjectControl),
  entry(3, isConst, ConstControl),
  entry(3, or(isOneOfControl, isAnyOfControl), CombinatorControl),
  entry(3, and(or(isStringControl, isObjectControl), optionIs('wysiwyg', true)), WysiwygControl),
  entry(4, isSlider, SliderControl),
  entry(5, isOneOfEnumControl, SelectControl),
  entry(5, isMultiEnum, MultiEnumControl),
  entry(20, and(isEnumLike, optionIs('format', 'select')), SelectControl),
  entry(20, and(isEnumLike, optionIs('format', 'radio')), RadioControl),
  entry(20, and(isStringControl, optionIs('format', 'pin')), PinControl),
  entry(20, and(isStringControl, or(formatIs('color'), optionIs('format', 'color'))), ColorControl),
  entry(20, and(isNumeric, optionIs('format', 'rating')), RatingControl),
  entry(20, isTags, TagsControl),
  entry(20, isFile, FileControl),
  entry(25, isCalendar, CalendarControl),

  entry(1, isLayout, LayoutElement),
  entry(1, uiTypeIs('Label'), LabelView),
  entry(2, uiTypeIs('Group'), GroupElement),
  entry(2, and(isCategorization, categorizationHasCategory), CategorizationElement),
  entry(4, uiTypeIs('ListWithDetail'), ListWithDetailControl),
]
