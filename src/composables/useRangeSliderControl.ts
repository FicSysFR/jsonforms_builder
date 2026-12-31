import { computed } from 'vue'
import { useUiControl } from '../utils'
import {
  createRangeSliderAdaptTarget,
  formatRangeLabel,
  getRangeItemsSchema,
  normalizeRangeValue,
  resolveMinStepsBetweenThumbs,
  resolveRangeThumbCount,
} from './rangeSlider'
import { resolveSliderMax, resolveSliderMin, resolveSliderStep } from './sliderOptions'

export * from './rangeSlider'

type UiControlInput = Parameters<typeof useUiControl>[0]

type UseRangeSliderControlOptions = {
  jsonFormsControl: UiControlInput
  clearValue: unknown
  debounceWait?: number
}

export const useRangeSliderControl = ({
  jsonFormsControl,
  clearValue,
  debounceWait,
}: UseRangeSliderControlOptions) => {
  const adaptTarget = createRangeSliderAdaptTarget(clearValue)
  const control = useUiControl(jsonFormsControl, adaptTarget, debounceWait)

  const itemsSchema = computed(() => getRangeItemsSchema(control.control.value.schema))
  const min = computed(() => resolveSliderMin(itemsSchema.value?.minimum))
  const max = computed(() => resolveSliderMax(itemsSchema.value?.maximum))
  const step = computed(() =>
    resolveSliderStep(itemsSchema.value?.multipleOf, control.appliedOptions.value?.step),
  )
  const thumbs = computed(() => resolveRangeThumbCount(control.control.value.schema))

  const minStepsBetweenThumbs = computed(() =>
    resolveMinStepsBetweenThumbs(control.appliedOptions.value?.minStepsBetweenThumbs),
  )

  const modelValue = computed(() =>
    normalizeRangeValue(control.control.value.data, min.value, max.value, thumbs.value),
  )

  const showValue = computed(() => control.appliedOptions.value?.hideValue !== true)
  const valueLabel = computed(() =>
    formatRangeLabel(modelValue.value, control.appliedOptions.value?.unit),
  )

  return {
    ...control,
    adaptTarget,
    min,
    max,
    step,
    thumbs,
    minStepsBetweenThumbs,
    modelValue,
    showValue,
    valueLabel,
  }
}
