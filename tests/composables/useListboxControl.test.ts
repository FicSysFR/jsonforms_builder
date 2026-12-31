import { describe, expect, it } from 'vitest'
import {
  LISTBOX_FILTER_THRESHOLD,
  diffSelection,
  hasEnumItems,
  hasOneOfEnumItems,
  isEnumArraySchema,
  isIgnoredListboxClear,
  resolveListboxFilter,
  toSelectionArray,
  withOneOfDescriptions,
} from '../../src/composables/useListboxControl'

describe('enum array detection', () => {
  it('recognises enum and oneOf items', () => {
    expect(hasEnumItems({ type: 'string', enum: ['a'] })).toBe(true)
    expect(hasEnumItems({ type: 'number', enum: [1] })).toBe(false)
    expect(hasOneOfEnumItems({ oneOf: [{ const: 'a' }, { const: 'b' }] })).toBe(true)
    expect(hasOneOfEnumItems({ oneOf: [{ const: 'a' }, { type: 'string' }] })).toBe(false)
  })

  it('accepts arrays of closed-list values only', () => {
    expect(isEnumArraySchema({ type: 'array', items: { type: 'string', enum: ['a'] } })).toBe(true)
    expect(isEnumArraySchema({ type: 'array', items: { oneOf: [{ const: 1 }] } })).toBe(true)
    expect(isEnumArraySchema({ type: 'array', items: { type: 'string' } })).toBe(false)
    expect(isEnumArraySchema({ type: 'array', items: [{ type: 'string', enum: ['a'] }] })).toBe(
      false,
    )
    expect(isEnumArraySchema({ type: 'array' })).toBe(false)
    expect(isEnumArraySchema({ type: 'string', enum: ['a'] })).toBe(false)
  })
})

describe('resolveListboxFilter', () => {
  it('honours explicit settings', () => {
    expect(resolveListboxFilter(true, 2)).toBe(true)
    expect(resolveListboxFilter(false, 50)).toBe(false)
    expect(resolveListboxFilter({ placeholder: 'Find' }, 2)).toEqual({ placeholder: 'Find' })
  })

  it('shows the filter on long lists only by default', () => {
    expect(resolveListboxFilter(undefined, LISTBOX_FILTER_THRESHOLD)).toBe(false)
    expect(resolveListboxFilter(undefined, LISTBOX_FILTER_THRESHOLD + 1)).toBe(true)
    expect(resolveListboxFilter(null, 50)).toBe(true)
  })
})

describe('diffSelection', () => {
  it('splits a new selection into additions and removals', () => {
    expect(diffSelection(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] })
    expect(diffSelection([], ['a'])).toEqual({ added: ['a'], removed: [] })
    expect(diffSelection(['a'], [])).toEqual({ added: [], removed: ['a'] })
  })
})

describe('toSelectionArray', () => {
  it('normalises non-arrays to an empty selection', () => {
    expect(toSelectionArray(['a'])).toEqual(['a'])
    expect(toSelectionArray(undefined)).toEqual([])
    expect(toSelectionArray('a')).toEqual([])
  })
})

describe('withOneOfDescriptions', () => {
  const options = [
    { label: 'Solo', value: 'solo' },
    { label: 'Team', value: 'team' },
  ]

  it('adds oneOf descriptions on single enums', () => {
    expect(
      withOneOfDescriptions(options, {
        oneOf: [
          { const: 'solo', title: 'Solo', description: 'One user' },
          { const: 'team', title: 'Team', description: '' },
        ],
      }),
    ).toEqual([{ label: 'Solo', value: 'solo', description: 'One user' }, options[1]])
  })

  it('reads them from items on enum arrays', () => {
    expect(
      withOneOfDescriptions(options, {
        type: 'array',
        items: { oneOf: [{ const: 'team', description: 'Shared' }, { const: 'solo' }] },
      }),
    ).toEqual([options[0], { label: 'Team', value: 'team', description: 'Shared' }])
  })

  it('leaves plain enums untouched', () => {
    expect(withOneOfDescriptions(options, { type: 'string', enum: ['solo', 'team'] })).toEqual(
      options,
    )
    expect(withOneOfDescriptions(options, undefined)).toEqual(options)
  })
})

describe('isIgnoredListboxClear', () => {
  it('blocks emptying a required single choice', () => {
    expect(isIgnoredListboxClear(undefined, true)).toBe(true)
    expect(isIgnoredListboxClear(null, true)).toBe(true)
  })

  it('lets optional fields clear and every field change', () => {
    expect(isIgnoredListboxClear(undefined, false)).toBe(false)
    expect(isIgnoredListboxClear(undefined, undefined)).toBe(false)
    expect(isIgnoredListboxClear('team', true)).toBe(false)
  })
})
