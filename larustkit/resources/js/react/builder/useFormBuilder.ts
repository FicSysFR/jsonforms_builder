import { useEffect, useRef, useState } from 'react'
import {
  addContainerToDefinition,
  addFieldToDefinition,
  adjustPathAfterRemoval,
  createEmptyDefinition,
  type DropEvent,
  type ElementPath,
  type FormDefinition,
  getBrowserFormDraftStorage,
  type InsertedElement,
  isAncestorPath,
  isMeaningfulDefinition,
  moveElement,
  readFormDraft,
  removeFromDefinition,
  resolveFormBuilderStorageKey,
  type SchemaFragment,
  setSchemaPropertyRequiredAtPath,
  shiftElement,
  type UiText,
  updateControlInDefinition,
  updateElementAt,
  updatePropertyInDefinition,
  updateScopeInDefinition,
  writeFormDraft,
} from '../../../../../src/builder/neutral'

const HISTORY_LIMIT = 50

interface BuilderState {
  definition: FormDefinition
  selectedPath: ElementPath | null
  past: FormDefinition[]
  future: FormDefinition[]
  /** Data typed in the preview. */
  data: unknown
  /** Changes with the definition; the preview starts again from `data` at each step. */
  revision: number
}

const complete = (value?: Partial<FormDefinition>): FormDefinition => {
  const empty = createEmptyDefinition()
  return { schema: value?.schema ?? empty.schema, uischema: value?.uischema ?? empty.uischema }
}

const initialState = (value?: Partial<FormDefinition>, data: unknown = {}): BuilderState => ({
  definition: complete(value),
  selectedPath: null,
  past: [],
  future: [],
  data,
  revision: 0,
})

export interface UseFormBuilderOptions {
  value?: Partial<FormDefinition>
  onChange?: (definition: FormDefinition) => void
  storageKey?: string | boolean
  t: UiText
}

/**
 * Definition being edited, selection and undo history.
 *
 * Edits are computed from the latest state when they happen, so that `onChange` and the draft are
 * written by the event itself, once, and never while rendering.
 */
export const useFormBuilder = ({ value, onChange, storageKey, t }: UseFormBuilderOptions) => {
  const [state, setState] = useState(() => initialState(value))
  const latest = useRef(state)
  // Definitions given to `onChange` that `value` has not echoed yet.
  const emitted = useRef<FormDefinition[]>([])
  const key = resolveFormBuilderStorageKey(storageKey)

  const update = (patch: Partial<BuilderState>, saveDraft = true) => {
    const previous = latest.current
    const changed = !!patch.definition && patch.definition !== previous.definition
    const next = { ...previous, ...patch, revision: previous.revision + Number(changed) }
    latest.current = next
    setState(next)

    const storage = key && saveDraft ? getBrowserFormDraftStorage() : undefined
    if (key && storage && (changed || next.data !== previous.data)) {
      writeFormDraft(storage, key, { ...next.definition, data: next.data })
    }
    if (changed) {
      emitted.current = [...emitted.current, next.definition].slice(-HISTORY_LIMIT)
      onChange?.(next.definition)
    }
  }

  // The host replaced the value. Its echo of our own `onChange`, even a late one, does not.
  const seenValue = useRef(JSON.stringify(value))
  useEffect(() => {
    const serialized = JSON.stringify(value)
    if (serialized === seenValue.current) return
    seenValue.current = serialized

    const received = JSON.stringify(complete(value))
    const matches = (definition: FormDefinition) =>
      JSON.stringify(complete(definition)) === received
    const echo = emitted.current.findIndex(matches)
    // Echoes come in order: an older definition given later on is a replacement.
    emitted.current = echo < 0 ? [] : emitted.current.slice(echo + 1)
    if (echo >= 0 || matches(latest.current.definition)) return

    latest.current = { ...initialState(value), revision: latest.current.revision + 1 }
    setState(latest.current)
  }, [value])

  // After mount: the server has no draft, and rendering one at once would break hydration.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the draft is read once per key
  useEffect(() => {
    const storage = key ? getBrowserFormDraftStorage() : undefined
    const draft = key && storage ? readFormDraft(storage, key) : undefined
    if (!draft) return

    // A form given by the host wins over the draft; the preview data is not part of it.
    const restored = isMeaningfulDefinition(latest.current.definition)
      ? {}
      : { definition: complete(draft) }
    update({ ...restored, data: draft.data ?? {} }, false)
  }, [key])

  const commit = (definition: FormDefinition, selectedPath = latest.current.selectedPath) => {
    const { definition: current, past } = latest.current
    if (definition.schema === current.schema && definition.uischema === current.uischema) return

    update({
      definition,
      selectedPath,
      past: [...past, current].slice(-HISTORY_LIMIT),
      future: [],
    })
  }

  const commitAdded = (added: InsertedElement | undefined) => {
    if (added) commit(added.definition, added.path)
  }

  const commitUiSchema = (
    uischema: FormDefinition['uischema'],
    selectedPath?: ElementPath | null,
  ) => commit({ schema: latest.current.definition.schema, uischema }, selectedPath)

  /** Runs an edit of the selected element. */
  const editSelected = (
    edit: (definition: FormDefinition, path: ElementPath) => FormDefinition | undefined,
  ) => {
    const { definition, selectedPath } = latest.current
    const next = selectedPath && edit(definition, selectedPath)
    if (next) commit(next)
  }

  return {
    ...state,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,

    select: (selectedPath: ElementPath | null) => update({ selectedPath }),
    setData: (data: unknown) => update({ data }),
    /** Replaces the form and starts a new history. */
    load: (next: Partial<FormDefinition>, data?: unknown) => update(initialState(next, data)),

    drop: ({ payload, parentPath, index }: DropEvent) => {
      const { definition } = latest.current
      if (payload.kind === 'field') {
        commitAdded(addFieldToDefinition(definition, payload.key, parentPath, index, t))
      } else if (payload.kind === 'container') {
        commitAdded(addContainerToDefinition(definition, payload.key, parentPath, index, t))
      } else {
        commitUiSchema(moveElement(definition.uischema, payload.path, parentPath, index), null)
      }
    },

    remove: (path: ElementPath) => {
      const { definition, selectedPath } = latest.current
      const next = removeFromDefinition(definition, path)
      if (!next) return
      const lost = !selectedPath || isAncestorPath(path, selectedPath)
      commit(next, lost ? null : adjustPathAfterRemoval(selectedPath, path))
    },

    /** Moves an element one step among its siblings; the selection follows. */
    shift: (path: ElementPath, delta: number) => {
      const { definition, selectedPath } = latest.current
      const neighbour = [...path.slice(0, -1), path[path.length - 1] + delta]
      const swap = (from: ElementPath, to: ElementPath) =>
        selectedPath && isAncestorPath(from, selectedPath)
          ? [...to, ...selectedPath.slice(from.length)]
          : undefined

      commitUiSchema(
        shiftElement(definition.uischema, path, delta),
        swap(path, neighbour) ?? swap(neighbour, path) ?? selectedPath,
      )
    },

    updateElement: (patch: Record<string, unknown>) =>
      editSelected(({ schema, uischema }, path) => ({
        schema,
        uischema: updateElementAt(uischema, path, patch),
      })),
    updateProperty: (propertyPath: string[], patch: SchemaFragment) =>
      editSelected((definition) => updatePropertyInDefinition(definition, propertyPath, patch)),
    updateControl: (
      propertyPath: string[],
      elementPatch: Record<string, unknown>,
      propertyPatch: SchemaFragment,
    ) =>
      editSelected((definition, path) =>
        updateControlInDefinition(definition, path, propertyPath, elementPatch, propertyPatch),
      ),
    updateScope: (rawPath: string) =>
      editSelected((definition, path) => updateScopeInDefinition(definition, path, rawPath)),
    setRequired: (propertyPath: string[], required: boolean) =>
      editSelected(({ schema, uischema }) => ({
        schema: setSchemaPropertyRequiredAtPath(schema, propertyPath, required),
        uischema,
      })),

    undo: () => {
      const { definition, past, future } = latest.current
      const previous = past[past.length - 1]
      if (!previous) return
      update({
        definition: previous,
        past: past.slice(0, -1),
        future: [definition, ...future],
        selectedPath: null,
      })
    },
    redo: () => {
      const { definition, past, future } = latest.current
      if (!future.length) return
      update({
        definition: future[0],
        past: [...past, definition],
        future: future.slice(1),
        selectedPath: null,
      })
    },
  }
}

export type FormBuilderState = ReturnType<typeof useFormBuilder>
