import { describe, expect, it } from 'vitest'
import { resolveAccordionDefaultValue } from '../../src/composables/useAccordionLayout'

const values = ['company', 'contact', 'preferences']

describe('resolveAccordionDefaultValue', () => {
  it('opens the first panel by default', () => {
    expect(resolveAccordionDefaultValue(undefined, values, false)).toBe('company')
    expect(resolveAccordionDefaultValue('first', values, true)).toEqual(['company'])
  })

  it('opens every panel in multiple mode only', () => {
    expect(resolveAccordionDefaultValue('all', values, true)).toEqual(values)
    expect(resolveAccordionDefaultValue('all', values, false)).toBe('company')
  })

  it('can start fully collapsed', () => {
    expect(resolveAccordionDefaultValue('none', values, false)).toBeUndefined()
    expect(resolveAccordionDefaultValue('none', values, true)).toEqual([])
  })

  it('opens listed categories that exist', () => {
    expect(
      resolveAccordionDefaultValue(['preferences', 'missing', 'contact'], values, true),
    ).toEqual(['contact', 'preferences'])
    expect(resolveAccordionDefaultValue(['preferences', 'contact'], values, false)).toBe('contact')
    expect(resolveAccordionDefaultValue([2], ['0', '1', '2'], false)).toBe('2')
  })

  it('handles categorizations without visible categories', () => {
    expect(resolveAccordionDefaultValue(undefined, [], false)).toBeUndefined()
    expect(resolveAccordionDefaultValue('all', [], true)).toEqual([])
  })
})
