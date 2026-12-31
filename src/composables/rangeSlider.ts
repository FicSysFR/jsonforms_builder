import {
  and,
  schemaMatches,
  uiTypeIs,
  type JsonSchema,
  type Tester,
  type UISchemaElement,
} from '@jsonforms/core'
import { isSliderOption } from './sliderOptions'

/** Thumb count when the schema does not pin the array length. */
export const DEFAULT_RANGE_THUMBS = 2

/** `items` of a non-tuple array, when it describes numbers. */
export const getRangeItemsSchema = (schema: JsonSchema | undefined): JsonSchema | undefined => {
  const items = schema?.items
  if (!items || Array.isArray(items)) {
    return undefined
  }

  return items.type === 'number' || items.type === 'integer' ? items : undefined
}

/**
 * An array of numbers marked `options.slider`: `{ type: "array", items: { type: "number",
 * minimum, maximum } }`. Unlike the scalar slider, bounds are optional here (0–100 by
 * default): they live on `items`, where JSON Schema authors rarely think to put them.
 */
export const isRangeSliderControl: Tester = and(
  uiTypeIs('Control'),
  (uischema: UISchemaElement) => isSliderOption(uischema),
  schemaMatches((schema: JsonSchema) => schema.type === 'array' && !!getRangeItemsSchema(schema)),
)

/**
 * `minItems === maxItems` pins the number of thumbs (three handles for a
 * low / target / high triple); anything else gives the classic two-thumb range.
 */
export const resolveRangeThumbCount = (schema: JsonSchema | undefined): number => {
  const minItems = schema?.minItems
  const maxItems = schema?.maxItems

  if (Number.isInteger(minItems) && minItems === maxItems && (minItems as number) >= 2) {
    return minItems as number
  }

  return DEFAULT_RANGE_THUMBS
}

/** Evenly spread thumbs across `[min, max]`: `[min, max]` for two thumbs. */
export const createDefaultRange = (min: number, max: number, count: number): number[] => {
  if (count <= 1) {
    return [min]
  }

  const span = max - min

  return Array.from({ length: count }, (_, index) => min + (span * index) / (count - 1))
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

/**
 * Value shown by `USlider`: stored data when it is a full array of finite numbers
 * (sorted and clamped to the bounds), otherwise an evenly spread default.
 */
export const normalizeRangeValue = (
  data: unknown,
  min: number,
  max: number,
  count: number,
): number[] => {
  if (
    Array.isArray(data) &&
    data.length === count &&
    data.every((value) => typeof value === 'number' && Number.isFinite(value))
  ) {
    return [...(data as number[])].map((value) => clamp(value, min, max)).sort((a, b) => a - b)
  }

  return createDefaultRange(min, max, count)
}

/** `USlider` emits `number[]`; anything else clears the value. */
export const createRangeSliderAdaptTarget = (clearValue: unknown) => {
  return (value: unknown): unknown => {
    if (!Array.isArray(value) || value.length === 0) {
      return clearValue
    }

    const numbers = value.map(Number)
    if (numbers.some((entry) => !Number.isFinite(entry))) {
      return clearValue
    }

    return numbers.sort((a, b) => a - b)
  }
}

/** `20 – 80`, with an optional unit suffix (`20 – 80 €`). */
export const formatRangeLabel = (values: number[], unit?: unknown): string => {
  const label = values.join(' – ')

  return typeof unit === 'string' && unit !== '' ? `${label} ${unit}` : label
}

/** Minimum gap between two thumbs, in steps (`options.minStepsBetweenThumbs`). */
export const resolveMinStepsBetweenThumbs = (option: unknown): number => {
  const steps = Number(option)

  return Number.isInteger(steps) && steps > 0 ? steps : 0
}
