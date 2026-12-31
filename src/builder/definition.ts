import type { ControlElement, JsonSchema, UISchemaElement } from '@jsonforms/core'
import type { UiText } from '../i18n/ui/messages'
import { createControl, findPaletteContainer, findPaletteField } from './palette'
import {
  addSchemaProperty,
  getElementAt,
  getSchemaPropertyAtPath,
  insertElementAt,
  moveSchemaPropertyPath,
  parsePropertyPathInput,
  propertyPathFromScope,
  propertyPathKey,
  removeElementAt,
  removeSchemaPropertyAtPath,
  scopeFromPropertyPath,
  setSchemaPropertyAtPath,
  slugifyPropertyName,
  updateElementAt,
  type ElementPath,
  type SchemaFragment,
} from './tree'

/*
 * Form definition and its edits as pure functions, without Vue: shared by `useFormBuilder` and by
 * the React builder of the Larustkit module.
 */

export interface FormDefinition {
  schema: JsonSchema
  uischema: UISchemaElement
}

export const createEmptyDefinition = (): FormDefinition => ({
  schema: { type: 'object', properties: {} },
  uischema: { type: 'VerticalLayout', elements: [] } as UISchemaElement,
})

/** All properties declared at the root of the schema. */
export const listPropertyNames = (schema: JsonSchema): string[] =>
  Object.keys(schema.properties ?? {})

/**
 * Collects property paths still referenced by at least one `Control` in the tree.
 *
 * Keys are `propertyPathKey` values (`a`, `a/b`, …). Used to find orphaned properties
 * after removing a container: removing a group takes its fields, and leaving their
 * properties in the schema would produce data the form can no longer display.
 */
export const collectReferencedProperties = (element: UISchemaElement | undefined): string[] => {
  if (!element) {
    return []
  }

  const path = propertyPathFromScope((element as ControlElement).scope)
  const children = (element as { elements?: UISchemaElement[] }).elements ?? []

  return [
    ...(path ? [propertyPathKey(path)] : []),
    ...children.flatMap(collectReferencedProperties),
  ]
}

/** Result of adding an element: the new definition and the path of the element added. */
export interface InsertedElement {
  definition: FormDefinition
  path: ElementPath
}

/** Merges `patch` into `current`; a key set to `undefined` is removed. */
const mergeProperty = (current: SchemaFragment, patch: SchemaFragment): SchemaFragment => {
  const merged: SchemaFragment = { ...current, ...patch }

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) {
      delete merged[key]
    }
  }

  return merged
}

/** Adds a palette field: property in the schema + `Control` in the uischema. */
export const addFieldToDefinition = (
  definition: FormDefinition,
  paletteKey: string,
  parentPath: ElementPath,
  index: number,
  t?: UiText,
): InsertedElement | undefined => {
  const field = findPaletteField(paletteKey, t)
  if (!field) return undefined

  const name = slugifyPropertyName(field.label, listPropertyNames(definition.schema))
  const property = { title: field.label, ...field.schema() }
  const element = field.createElement?.(name) ?? createControl(name, field.options?.())

  return {
    definition: {
      schema: addSchemaProperty(definition.schema, name, property),
      uischema: insertElementAt(definition.uischema, parentPath, index, element),
    },
    path: [...parentPath, index],
  }
}

/** Adds a container (layout, group, tabs, title). */
export const addContainerToDefinition = (
  definition: FormDefinition,
  paletteKey: string,
  parentPath: ElementPath,
  index: number,
  t?: UiText,
): InsertedElement | undefined => {
  const container = findPaletteContainer(paletteKey, t)
  if (!container) return undefined

  return {
    definition: {
      schema: definition.schema,
      uischema: insertElementAt(definition.uischema, parentPath, index, container.create()),
    },
    path: [...parentPath, index],
  }
}

/**
 * Removes an element and, with it, schema properties it alone referenced —
 * including those of its descendants.
 */
export const removeFromDefinition = (
  definition: FormDefinition,
  path: ElementPath,
): FormDefinition | undefined => {
  const element = getElementAt(definition.uischema, path)
  if (!element) return undefined

  const uischema = removeElementAt(definition.uischema, path)
  const stillReferenced = new Set(collectReferencedProperties(uischema))

  let schema = definition.schema
  for (const key of new Set(collectReferencedProperties(element))) {
    if (!stillReferenced.has(key)) {
      schema = removeSchemaPropertyAtPath(schema, key.split('/'))
    }
  }

  return { schema, uischema }
}

/** Updates the schema property at `propertyPath`; `undefined` when it does not exist. */
export const updatePropertyInDefinition = (
  definition: FormDefinition,
  propertyPath: string[],
  patch: SchemaFragment,
): FormDefinition | undefined => {
  const current = getSchemaPropertyAtPath(definition.schema, propertyPath)
  if (!current) return undefined

  return {
    schema: setSchemaPropertyAtPath(
      definition.schema,
      propertyPath,
      mergeProperty(current as SchemaFragment, patch),
    ),
    uischema: definition.uischema,
  }
}

/** Patches both the uischema element and its schema property in one step. */
export const updateControlInDefinition = (
  definition: FormDefinition,
  path: ElementPath,
  propertyPath: string[],
  elementPatch: Record<string, unknown>,
  propertyPatch: SchemaFragment,
): FormDefinition | undefined => {
  const next = updatePropertyInDefinition(definition, propertyPath, propertyPatch)

  return next && { ...next, uischema: updateElementAt(next.uischema, path, elementPatch) }
}

/**
 * Changes the control scope / schema path; moves the schema property when the previous path
 * was valid. `undefined` when nothing changes.
 */
export const updateScopeInDefinition = (
  definition: FormDefinition,
  elementPath: ElementPath,
  rawPath: string,
): FormDefinition | undefined => {
  const nextPath = parsePropertyPathInput(rawPath)
  if (!nextPath) return undefined

  const element = getElementAt(definition.uischema, elementPath) as ControlElement | undefined
  if (!element || typeof (element as { scope?: string }).scope !== 'string') return undefined

  const previousPath = propertyPathFromScope(element.scope)
  const nextScope = scopeFromPropertyPath(nextPath)
  if (element.scope === nextScope) return undefined

  let schema = definition.schema
  if (previousPath) {
    schema = moveSchemaPropertyPath(schema, previousPath, nextPath)
  } else if (!getSchemaPropertyAtPath(schema, nextPath)) {
    schema = setSchemaPropertyAtPath(schema, nextPath, { type: 'string' })
  }

  return {
    schema,
    uischema: updateElementAt(definition.uischema, elementPath, { scope: nextScope }),
  }
}
