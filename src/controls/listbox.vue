<template lang="pug">
  control-wrapper(
    v-bind="controlWrapper"
    :styles="styles"
    :ui-props="uiProps"
    :show-description="showDescription()"
    :hide-required-asterisk="!!appliedOptions.hideRequiredAsterisk"
  )
    u-listbox(
      v-bind="uiProps('listbox')"
      :id="control.id + '-input'"
      :model-value="modelValue"
      :items="items"
      :multiple="multiple"
      :filter="filter"
      :filter-fields="['label', 'description']"
      :class="styles.control.input"
      :disabled="isLocked"
      :color="control.errors ? 'error' : uiProps('listbox').color"
      :highlight="!!control.errors"
      :ui="{ item: 'items-center', ...uiProps('listbox').ui }"
      value-key="value"
      label-key="label"
      @update:model-value="onListboxChange"
    )
</template>

<script lang="ts">
import {
  type ControlElement,
  type JsonFormsRendererRegistryEntry,
  type Tester,
  isOneOfEnumControl,
  rankWith,
} from '@jsonforms/core'
import { computed, defineComponent } from 'vue'
import {
  rendererProps,
  useJsonFormsEnumControl,
  useJsonFormsMultiEnumControl,
  useJsonFormsOneOfEnumControl,
  type RendererProps,
} from '@jsonforms/vue'
import UListbox from '@nuxt/ui/components/Listbox.vue'
import { ControlWrapper } from '../common'
import { determineClearValue, useJsonForms, useUiControl } from '../utils'
import {
  diffSelection,
  isIgnoredListboxClear,
  isListboxControl,
  isMultipleListboxControl,
  resolveListboxFilter,
  toSelectionArray,
  useRadioGroupControl,
  withOneOfDescriptions,
} from '../composables'

type ListboxProps = RendererProps<ControlElement>

/** Array of enum values: selection changes become `addItem` / `removeItem` calls. */
const setupMultiple = (props: ListboxProps) => {
  const jsonFormsControl = useJsonFormsMultiEnumControl(props)
  const control = useUiControl(jsonFormsControl)
  const modelValue = computed(() => toSelectionArray(control.control.value.data))

  const onListboxChange = (next: unknown) => {
    // Bypasses `onChange`, so it must honour the read-only lock itself.
    if (control.isLocked.value) {
      return
    }
    const path = control.control.value.path
    const { added, removed } = diffSelection(modelValue.value, toSelectionArray(next))

    for (const value of added) {
      jsonFormsControl.addItem?.(path, value)
    }
    for (const value of removed) {
      jsonFormsControl.removeItem?.(path, value)
    }
  }

  return { ...control, modelValue, onListboxChange }
}

/** Single `enum` / `oneOf` value, with the radio-group contract. */
const setupSingle = (props: ListboxProps, context: Parameters<Tester>[2]) => {
  const jsonFormsControl = isOneOfEnumControl(props.uischema, props.schema, context)
    ? useJsonFormsOneOfEnumControl(props)
    : useJsonFormsEnumControl(props)
  const control = useRadioGroupControl({
    jsonFormsControl,
    clearValue: determineClearValue(undefined),
  })

  /*
   * `undefined` makes `UListbox` uncontrolled: it would then keep its own selection, and a
   * click ignored by `onListboxChange` would still clear the check mark. `null` keeps it
   * bound to the stored data.
   */
  const modelValue = computed(() => control.modelValue.value ?? null)

  const onListboxChange = (next: unknown) => {
    if (!isIgnoredListboxClear(next, control.control.value.required)) {
      control.onChange(next)
    }
  }

  return { ...control, modelValue, onListboxChange }
}

/**
 * ListboxControlRenderer
 *
 * Renders enums marked `options.format: "listbox"` as an always-open `UListbox`: every
 * option visible at once, keyboard navigation, and a filter field for long lists.
 * Works for a single value (`enum`, `oneOf` of constants) and for several (an array of
 * those), and shows the `description` of each `oneOf` constant under its label.
 *
 * Between the radio group (few options, no search) and the select menu (search, but
 * options hidden behind a click), it fits lists of ten to fifty entries the user should
 * be able to scan.
 */
const controlRenderer = defineComponent({
  name: 'ListboxControlRenderer',
  components: {
    ControlWrapper,
    UListbox,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    const jsonforms = useJsonForms()
    const context = { rootSchema: jsonforms.core?.schema ?? props.schema, config: undefined }

    /*
     * The JSON Forms bindings differ per shape (multi-enum exposes `addItem` / `removeItem`,
     * enums a `handleChange`), and each registers a field id on mount: the tester is replayed
     * once to call exactly one of them, as `select.vue` does for `oneOf` enums.
     */
    const multiple = isMultipleListboxControl(props.uischema, props.schema, context)
    const listbox = multiple ? setupMultiple(props) : setupSingle(props, context)

    const items = computed(() =>
      withOneOfDescriptions(listbox.control.value.options ?? [], listbox.control.value.schema),
    )
    const filter = computed(() =>
      resolveListboxFilter(listbox.appliedOptions.value?.filter, items.value.length),
    )

    return { ...listbox, multiple, items, filter }
  },
})

export default controlRenderer

export const entry: JsonFormsRendererRegistryEntry = {
  renderer: controlRenderer,
  // Opt-in (`options.format: "listbox"`), above `multi-enum` (5) and the enum menu (2).
  tester: rankWith(20, isListboxControl),
}
</script>
