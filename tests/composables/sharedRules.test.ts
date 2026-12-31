import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { JsonSchema, UISchemaElement } from '@jsonforms/core'
import { describe, expect, it } from 'vitest'
import {
  isAccordionCategorization,
  isListboxControl,
  resolveMinStepsBetweenThumbs,
} from '../../src/composables'

const composables = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/composables')

/** Packages imported at runtime by `file` and every local module it reaches. */
const runtimePackages = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s([^;]*?)from\s+'([^']+)'/gm)]
    .filter(([, clause]) => !clause.trimStart().startsWith('type '))
    .flatMap(([, , specifier]) =>
      specifier.startsWith('.')
        ? runtimePackages(`${resolve(dirname(file), specifier)}.ts`)
        : [specifier],
    )

// Interfaces written with another framework import these rules instead of copying them.
describe('rules shared across view frameworks', () => {
  it.each(['sliderOptions', 'rangeSlider', 'useListboxControl', 'useAccordionLayout'])(
    '%s reaches no view framework',
    (name) => {
      const packages = runtimePackages(`${composables}/${name}.ts`)
      expect(packages.filter((specifier) => specifier !== '@jsonforms/core')).toEqual([])
    },
  )

  it('activates the listbox on closed lists only', () => {
    const matches = (value: JsonSchema, format?: string) => {
      const rootSchema: JsonSchema = { type: 'object', properties: { value } }
      const uischema = {
        type: 'Control',
        scope: '#/properties/value',
        options: { format },
      } as UISchemaElement
      return isListboxControl(uischema, rootSchema, { rootSchema, config: undefined })
    }

    expect(matches({ type: 'string', enum: ['a'] }, 'listbox')).toBe(true)
    expect(matches({ type: 'string', oneOf: [{ const: 'a' }] }, 'listbox')).toBe(true)
    expect(matches({ type: 'array', items: { type: 'string', enum: ['a'] } }, 'listbox')).toBe(true)
    expect(matches({ type: 'string', enum: ['a'] })).toBe(false)
    expect(matches({ type: 'string' }, 'listbox')).toBe(false)
  })

  it('activates the accordion on a categorization with categories', () => {
    const matches = (elements: object[], variant?: string) =>
      isAccordionCategorization(
        { type: 'Categorization', elements, options: { variant } } as UISchemaElement,
        {},
        { rootSchema: {}, config: undefined },
      )

    expect(matches([{ type: 'Category', elements: [] }], 'accordion')).toBe(true)
    expect(matches([{ type: 'Category', elements: [] }])).toBe(false)
    expect(matches([], 'accordion')).toBe(false)
  })

  it('keeps positive integer gaps between thumbs', () => {
    expect([2, '3', 0, -1, 1.5, undefined].map(resolveMinStepsBetweenThumbs)).toEqual([
      2, 3, 0, 0, 0, 0,
    ])
  })
})
