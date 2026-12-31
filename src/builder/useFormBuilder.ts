import { computed, ref, type Ref } from 'vue'
import type { ControlElement } from '@jsonforms/core'
import type { UiText } from '../i18n/ui/messages'
import {
  addContainerToDefinition,
  addFieldToDefinition,
  createEmptyDefinition,
  removeFromDefinition,
  updateControlInDefinition,
  updatePropertyInDefinition,
  updateScopeInDefinition,
  type FormDefinition,
} from './definition'
import {
  getElementAt,
  isSamePath,
  isSchemaPropertyRequiredAtPath,
  moveElement,
  propertyPathFromScope,
  setSchemaPropertyRequiredAtPath,
  shiftElement,
  updateElementAt,
  type ElementPath,
  type SchemaFragment,
} from './tree'

export {
  collectReferencedProperties,
  createEmptyDefinition,
  listPropertyNames,
  type FormDefinition,
} from './definition'

const HISTORY_LIMIT = 50

/**
 * Builder state: the current definition, selection, and an undo/redo history.
 *
 * All mutations go through `commit`, ensuring no operation can bypass history — the
 * main source of bugs in this kind of editor.
 *
 * `t` resolves the default texts of new fields and containers (French by default).
 */
export const useFormBuilder = (initial?: Partial<FormDefinition>, t?: UiText) => {
  const empty = createEmptyDefinition()

  const definition = ref<FormDefinition>({
    schema: initial?.schema ?? empty.schema,
    uischema: initial?.uischema ?? empty.uischema,
  }) as Ref<FormDefinition>

  const selectedPath = ref<ElementPath | null>(null)

  const past = ref<FormDefinition[]>([])
  const future = ref<FormDefinition[]>([])

  const canUndo = computed(() => past.value.length > 0)
  const canRedo = computed(() => future.value.length > 0)

  const commit = (next: FormDefinition) => {
    past.value = [...past.value, definition.value].slice(-HISTORY_LIMIT)
    future.value = []
    definition.value = next
  }

  const undo = () => {
    const previous = past.value[past.value.length - 1]
    if (!previous) return

    past.value = past.value.slice(0, -1)
    future.value = [definition.value, ...future.value]
    definition.value = previous
  }

  const redo = () => {
    const next = future.value[0]
    if (!next) return

    future.value = future.value.slice(1)
    past.value = [...past.value, definition.value]
    definition.value = next
  }

  const selectedElement = computed(() =>
    selectedPath.value ? getElementAt(definition.value.uischema, selectedPath.value) : undefined,
  )

  const selectedPropertyPath = computed(() =>
    propertyPathFromScope((selectedElement.value as ControlElement | undefined)?.scope),
  )

  /** Leaf property name — kept for callers that only need the last segment. */
  const selectedProperty = computed(() => {
    const path = selectedPropertyPath.value
    return path?.[path.length - 1]
  })

  const select = (path: ElementPath | null) => {
    selectedPath.value = path
  }

  /** Adds a palette field: property in the schema + `Control` in the uischema. */
  const addField = (paletteKey: string, parentPath: ElementPath, index: number) => {
    const added = addFieldToDefinition(definition.value, paletteKey, parentPath, index, t)
    if (!added) return

    commit(added.definition)
    select(added.path)
  }

  /** Adds a container (layout, group, tabs, title). */
  const addContainer = (paletteKey: string, parentPath: ElementPath, index: number) => {
    const added = addContainerToDefinition(definition.value, paletteKey, parentPath, index, t)
    if (!added) return

    commit(added.definition)
    select(added.path)
  }

  /**
   * Removes an element and, with it, schema properties it alone referenced —
   * including those of its descendants.
   */
  const remove = (path: ElementPath) => {
    const next = removeFromDefinition(definition.value, path)
    if (!next) return

    commit(next)

    if (selectedPath.value && isSamePath(selectedPath.value, path)) {
      select(null)
    }
  }

  const shift = (path: ElementPath, delta: number) => {
    commit({
      schema: definition.value.schema,
      uischema: shiftElement(definition.value.uischema, path, delta),
    })
  }

  const move = (from: ElementPath, toParent: ElementPath, index: number) => {
    const uischema = moveElement(definition.value.uischema, from, toParent, index)

    if (uischema === definition.value.uischema) {
      return
    }

    commit({ schema: definition.value.schema, uischema })
    select(null)
  }

  /** Updates the selected uischema element (label, text, options…). */
  const updateElement = (path: ElementPath, patch: Record<string, unknown>) => {
    commit({
      schema: definition.value.schema,
      uischema: updateElementAt(definition.value.uischema, path, patch),
    })
  }

  /**
   * Updates the schema property behind a `Control` (title, bounds, enum…).
   *
   * A key set to `undefined` is removed: that is how the inspector clears a bound or
   * max length without leaving `"maximum": null` in the schema.
   */
  const updateProperty = (propertyPath: string[], patch: SchemaFragment) => {
    const next = updatePropertyInDefinition(definition.value, propertyPath, patch)
    if (next) commit(next)
  }

  /**
   * Atomically patches both the uischema element and its schema property
   * (e.g. WYSIWYG `contentType` + schema `type`).
   */
  const updateControl = (
    path: ElementPath,
    propertyPath: string[],
    elementPatch: Record<string, unknown>,
    propertyPatch: SchemaFragment,
  ) => {
    const next = updateControlInDefinition(
      definition.value,
      path,
      propertyPath,
      elementPatch,
      propertyPatch,
    )
    if (next) commit(next)
  }

  /**
   * Changes the control scope / schema path.
   * Moves the schema property when the previous path was valid.
   */
  const updateScope = (elementPath: ElementPath, rawPath: string) => {
    const next = updateScopeInDefinition(definition.value, elementPath, rawPath)
    if (next) commit(next)
  }

  const setRequired = (propertyPath: string[], required: boolean) => {
    commit({
      schema: setSchemaPropertyRequiredAtPath(definition.value.schema, propertyPath, required),
      uischema: definition.value.uischema,
    })
  }

  const isRequired = (propertyPath: string[]) =>
    isSchemaPropertyRequiredAtPath(definition.value.schema, propertyPath)

  const reset = (next?: Partial<FormDefinition>) => {
    const blank = createEmptyDefinition()

    past.value = []
    future.value = []
    selectedPath.value = null
    definition.value = {
      schema: next?.schema ?? blank.schema,
      uischema: next?.uischema ?? blank.uischema,
    }
  }

  return {
    definition,
    selectedPath,
    selectedElement,
    selectedProperty,
    selectedPropertyPath,
    canUndo,
    canRedo,
    select,
    addField,
    addContainer,
    remove,
    shift,
    move,
    updateElement,
    updateProperty,
    updateControl,
    updateScope,
    setRequired,
    isRequired,
    undo,
    redo,
    reset,
  }
}
