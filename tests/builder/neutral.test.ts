import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import * as neutral from '../../src/builder/neutral'

const entry = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/builder/neutral.ts')

/** Packages imported at runtime by `file` and every local module it reaches. */
const runtimePackages = (file: string, seen = new Set<string>()): Set<string> => {
  const packages = new Set<string>()
  if (seen.has(file)) return packages
  seen.add(file)

  const source = readFileSync(file, 'utf8')
  for (const match of source.matchAll(/^(?:import|export)\s([^;]*?)from\s+'([^']+)'/gm)) {
    const [, clause, specifier] = match
    if (clause.trimStart().startsWith('type ')) continue

    if (!specifier.startsWith('.')) {
      packages.add(specifier)
      continue
    }
    for (const name of runtimePackages(`${resolve(dirname(file), specifier)}.ts`, seen)) {
      packages.add(name)
    }
  }

  return packages
}

describe('neutral builder entry', () => {
  it('reaches no view framework', () => {
    expect([...runtimePackages(entry)]).toEqual(['@jsonforms/core'])
  })

  it('edits a definition without a component', () => {
    const added = neutral.addFieldToDefinition(neutral.createEmptyDefinition(), 'text', [], 0)
    expect(added?.path).toEqual([0])

    const [name] = neutral.listPropertyNames(added!.definition.schema)
    const scoped = neutral.updateScopeInDefinition(added!.definition, [0], 'contact/email')
    expect(name).toBeDefined()
    expect(neutral.collectReferencedProperties(scoped!.uischema)).toEqual(['contact/email'])

    const removed = neutral.removeFromDefinition(scoped!, [0])
    expect(removed?.uischema).toMatchObject({ elements: [] })
  })

  it('leaves the definition untouched on an unknown target', () => {
    const empty = neutral.createEmptyDefinition()
    expect(neutral.addFieldToDefinition(empty, 'nope', [], 0)).toBeUndefined()
    expect(neutral.addContainerToDefinition(empty, 'nope', [], 0)).toBeUndefined()
    expect(neutral.removeFromDefinition(empty, [3])).toBeUndefined()
    expect(neutral.updatePropertyInDefinition(empty, ['nope'], {})).toBeUndefined()
    expect(neutral.updateControlInDefinition(empty, [0], ['nope'], {}, {})).toBeUndefined()
    expect(neutral.updateScopeInDefinition(empty, [0], 'a')).toBeUndefined()
  })
})
