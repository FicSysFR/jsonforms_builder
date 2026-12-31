<template lang="pug">
  control-wrapper(
    v-bind="controlWrapper"
    :styles="styles"
    :ui-props="uiProps"
    :show-description="showDescription()"
    :hide-required-asterisk="!!appliedOptions.hideRequiredAsterisk"
  )
    .flex.items-center.gap-4
      u-slider.flex-1(
        v-bind="uiProps('slider')"
        :model-value="modelValue"
        :class="styles.control.input"
        :disabled="isLocked"
        :min="min"
        :max="max"
        :step="step"
        :min-steps-between-thumbs="minStepsBetweenThumbs"
        tooltip
        @update:model-value="onChange"
      )
      span.shrink-0.text-right.text-sm.tabular-nums.text-muted(
        v-if="showValue"
        v-text="valueLabel"
      )
</template>

<script lang="ts">
import { type ControlElement, type JsonFormsRendererRegistryEntry, rankWith } from '@jsonforms/core'
import { defineComponent } from 'vue'
import { rendererProps, useJsonFormsControl, type RendererProps } from '@jsonforms/vue'
import USlider from '@nuxt/ui/components/Slider.vue'
import { ControlWrapper } from '../common'
import { determineClearValue } from '../utils'
import { isRangeSliderControl, useRangeSliderControl } from '../composables'

/**
 * RangeSliderControlRenderer
 *
 * Renders an array of numbers marked `options.slider` as a multi-thumb `USlider`: a
 * price range, an age bracket, opening hours. Bounds and step come from `items`
 * (`minimum`, `maximum`, `multipleOf`); `minItems === maxItems` sets the thumb count
 * (two by default).
 *
 * Without it, such an array fell back to the repeatable-cards renderer: one numeric
 * input per bound, with nothing keeping the low bound under the high one.
 */
const controlRenderer = defineComponent({
  name: 'RangeSliderControlRenderer',
  components: {
    ControlWrapper,
    USlider,
  },
  props: {
    ...rendererProps<ControlElement>(),
  },
  setup(props: RendererProps<ControlElement>) {
    const jsonFormsControl = useJsonFormsControl(props)
    const clearValue = determineClearValue(undefined)

    return useRangeSliderControl({
      jsonFormsControl,
      clearValue,
    })
  },
})

export default controlRenderer

export const entry: JsonFormsRendererRegistryEntry = {
  renderer: controlRenderer,
  // Opt-in (`options.slider`), above the array renderer (2) and `multi-enum` (5).
  tester: rankWith(20, isRangeSliderControl),
}
</script>
