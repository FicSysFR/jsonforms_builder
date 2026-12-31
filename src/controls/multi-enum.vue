<template lang="pug">
  control-wrapper(
    v-bind="controlWrapper"
    :styles="styles"
    :ui-props="uiProps"
    :show-description="showDescription()"
    :hide-required-asterisk="!!appliedOptions.hideRequiredAsterisk"
  )
    u-checkbox-group(
      v-bind="uiProps('checkboxGroup')"
      :model-value="selected"
      :items="control.options"
      :class="styles.control.input"
      :disabled="isLocked"
      :orientation="appliedOptions.vertical === false ? 'horizontal' : 'vertical'"
      value-key="value"
      label-key="label"
      @update:model-value="onSelectionChange"
    )
</template>

<script lang="ts">
import {
  type ControlElement,
  type JsonFormsRendererRegistryEntry,
  and,
  rankWith,
  schemaMatches,
  uiTypeIs,
} from '@jsonforms/core'
import { computed, defineComponent } from 'vue'
import { rendererProps, useJsonFormsMultiEnumControl, type RendererProps } from '@jsonforms/vue'
import UCheckboxGroup from '@nuxt/ui/components/CheckboxGroup.vue'
import { ControlWrapper } from '../common'
import { useUiControl } from '../utils'
import { diffSelection, isEnumArraySchema } from '../composables'

/**
 * MultiEnumControlRenderer
 *
 * Renders an array of values chosen from a closed list — `uniqueItems` with
 * `items.oneOf` or `items.enum` — as checkboxes.
 *
 * Without it, these schemas fell back to the array renderer and offered free-text rows,
 * contradicting the schema constraint.
 */
const controlRenderer = defineComponent({
  name: 'MultiEnumControlRenderer',
  components: {
    ControlWrapper,
    UCheckboxGroup,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    const jsonFormsControl = useJsonFormsMultiEnumControl(props)
    const control = useUiControl(jsonFormsControl)

    const selected = computed<unknown[]>(() =>
      Array.isArray(control.control.value.data) ? control.control.value.data : [],
    )

    /**
     * `useJsonFormsMultiEnumControl` exposes `addItem`/`removeItem` rather than a global
     * `handleChange`: we therefore translate the new selection into additions and removals,
     * preserving the existing order of already checked values.
     */
    const onSelectionChange = (next: unknown[]) => {
      // Bypasses `onChange`, so it must honour the read-only lock itself.
      if (control.isLocked.value) {
        return
      }
      const path = control.control.value.path
      const { added, removed } = diffSelection(selected.value, next)

      for (const value of added) {
        jsonFormsControl.addItem?.(path, value)
      }

      for (const value of removed) {
        jsonFormsControl.removeItem?.(path, value)
      }
    }

    return { ...control, selected, onSelectionChange }
  },
})

export default controlRenderer

export const entry: JsonFormsRendererRegistryEntry = {
  renderer: controlRenderer,
  /**
   * Rank 5, above the array renderer (2) and `enum-and-suggestion` (2): an array with
   * constrained values must render as checkboxes, not as free-text entries.
   */
  tester: rankWith(5, and(uiTypeIs('Control'), schemaMatches(isEnumArraySchema))),
}
</script>
