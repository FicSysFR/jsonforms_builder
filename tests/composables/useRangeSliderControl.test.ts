import { describe, expect, it } from 'vitest'
import type { JsonSchema, UISchemaElement } from '@jsonforms/core'
import {
  DEFAULT_RANGE_THUMBS,
  createDefaultRange,
  createRangeSliderAdaptTarget,
  formatRangeLabel,
  getRangeItemsSchema,
  isRangeSliderControl,
  normalizeRangeValue,
  resolveRangeThumbCount,
  useRangeSliderControl,
} from '../../src/composables/useRangeSliderControl'
import { mountControl } from '../helpers/controlHarness'

const rootWith = (value: JsonSchema): JsonSchema => ({
  type: 'object',
  properties: { value },
})

const control = (options?: Record<string, unknown>): UISchemaElement =>
  ({ type: 'Control', scope: '#/properties/value', options }) as UISchemaElement

const test = (value: JsonSchema, options?: Record<string, unknown>): boolean => {
  const rootSchema = rootWith(value)

  return isRangeSliderControl(control(options), rootSchema, { rootSchema, config: undefined })
}

describe('isRangeSliderControl', () => {
  const numbers: JsonSchema = { type: 'array', items: { type: 'number' } }

  it('matches an array of numbers or integers marked options.slider', () => {
    expect(test(numbers, { slider: true })).toBe(true)
    expect(
      test({ type: 'array', items: { type: 'integer' } }, { slider: { color: 'neutral' } }),
    ).toBe(true)
  })

  it('stays opt-in', () => {
    expect(test(numbers)).toBe(false)
    expect(test(numbers, { slider: false })).toBe(false)
  })

  it('ignores scalars, tuples and non-numeric items', () => {
    expect(test({ type: 'number', minimum: 0, maximum: 10 }, { slider: true })).toBe(false)
    expect(
      test({ type: 'array', items: [{ type: 'number' }, { type: 'number' }] }, { slider: true }),
    ).toBe(false)
    expect(test({ type: 'array', items: { type: 'string' } }, { slider: true })).toBe(false)
    expect(test({ type: 'array' }, { slider: true })).toBe(false)
  })
})

describe('getRangeItemsSchema', () => {
  it('returns numeric items only', () => {
    expect(getRangeItemsSchema({ type: 'array', items: { type: 'integer', minimum: 1 } })).toEqual({
      type: 'integer',
      minimum: 1,
    })
    expect(getRangeItemsSchema(undefined)).toBeUndefined()
    expect(getRangeItemsSchema({ type: 'array', items: { type: 'boolean' } })).toBeUndefined()
  })
})

describe('resolveRangeThumbCount', () => {
  it('uses a pinned array length', () => {
    expect(resolveRangeThumbCount({ minItems: 3, maxItems: 3 })).toBe(3)
  })

  it('defaults to two thumbs otherwise', () => {
    expect(resolveRangeThumbCount({ minItems: 2, maxItems: 4 })).toBe(DEFAULT_RANGE_THUMBS)
    expect(resolveRangeThumbCount({ minItems: 1, maxItems: 1 })).toBe(DEFAULT_RANGE_THUMBS)
    expect(resolveRangeThumbCount(undefined)).toBe(DEFAULT_RANGE_THUMBS)
  })
})

describe('createDefaultRange', () => {
  it('spreads thumbs evenly across the bounds', () => {
    expect(createDefaultRange(0, 100, 2)).toEqual([0, 100])
    expect(createDefaultRange(10, 30, 3)).toEqual([10, 20, 30])
    expect(createDefaultRange(5, 9, 1)).toEqual([5])
  })
})

describe('normalizeRangeValue', () => {
  it('sorts and clamps stored data', () => {
    expect(normalizeRangeValue([80, 20], 0, 100, 2)).toEqual([20, 80])
    expect(normalizeRangeValue([-5, 120], 0, 100, 2)).toEqual([0, 100])
  })

  it('falls back to the default range for missing or malformed data', () => {
    expect(normalizeRangeValue(undefined, 0, 10, 2)).toEqual([0, 10])
    expect(normalizeRangeValue([1, 2, 3], 0, 10, 2)).toEqual([0, 10])
    expect(normalizeRangeValue([1, 'x'], 0, 10, 2)).toEqual([0, 10])
    expect(normalizeRangeValue([1, Number.NaN], 0, 10, 2)).toEqual([0, 10])
  })
})

describe('createRangeSliderAdaptTarget', () => {
  it('stores sorted numbers', () => {
    expect(createRangeSliderAdaptTarget(undefined)([70, '30'])).toEqual([30, 70])
  })

  it('clears on empty or invalid values', () => {
    const adapt = createRangeSliderAdaptTarget(null)

    expect(adapt(undefined)).toBeNull()
    expect(adapt([])).toBeNull()
    expect(adapt(42)).toBeNull()
    expect(adapt([1, 'abc'])).toBeNull()
  })
})

describe('formatRangeLabel', () => {
  it('joins bounds with an optional unit', () => {
    expect(formatRangeLabel([20, 80])).toBe('20 – 80')
    expect(formatRangeLabel([20, 80], '€')).toBe('20 – 80 €')
    expect(formatRangeLabel([1, 2, 3], '')).toBe('1 – 2 – 3')
  })
})

describe('useRangeSliderControl', () => {
  it('reads bounds from items and writes sorted ranges', () => {
    const mounted = mountControl(
      (jsonFormsControl) => useRangeSliderControl({ jsonFormsControl, clearValue: undefined }),
      {
        schema: {
          type: 'array',
          items: { type: 'number', minimum: 0, maximum: 1000, multipleOf: 50 },
        },
        uischema: {
          type: 'Control',
          scope: '#/properties/value',
          options: { slider: true, unit: '€', minStepsBetweenThumbs: 2 },
        },
        data: [750, 250],
      },
    )

    expect(mounted.result.min.value).toBe(0)
    expect(mounted.result.max.value).toBe(1000)
    expect(mounted.result.step.value).toBe(50)
    expect(mounted.result.thumbs.value).toBe(2)
    expect(mounted.result.minStepsBetweenThumbs.value).toBe(2)
    expect(mounted.result.modelValue.value).toEqual([250, 750])
    expect(mounted.result.valueLabel.value).toBe('250 – 750 €')
    expect(mounted.result.showValue.value).toBe(true)

    mounted.result.onChange([900, 100])
    expect(mounted.handleChange).toHaveBeenCalledWith('value', [100, 900])
    mounted.stop()
  })

  it('defaults bounds, step and gap when the schema is bare', () => {
    const mounted = mountControl(
      (jsonFormsControl) => useRangeSliderControl({ jsonFormsControl, clearValue: undefined }),
      {
        schema: { type: 'array', items: { type: 'integer' } },
        uischema: {
          type: 'Control',
          scope: '#/properties/value',
          options: { slider: true, hideValue: true, minStepsBetweenThumbs: -1 },
        },
        data: undefined,
      },
    )

    expect(mounted.result.modelValue.value).toEqual([0, 100])
    expect(mounted.result.step.value).toBe(1)
    expect(mounted.result.minStepsBetweenThumbs.value).toBe(0)
    expect(mounted.result.showValue.value).toBe(false)
    mounted.stop()
  })
})
