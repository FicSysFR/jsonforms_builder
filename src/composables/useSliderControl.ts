import { computed } from 'vue'
import { isNumber } from '../utils/lang'
import {
  and,
  or,
  schemaMatches,
  schemaTypeIs,
  uiTypeIs,
  type JsonSchema,
  type Tester,
} from '@jsonforms/core'
import { useUiControl } from '../utils'
import {
  isSliderOption,
  resolveSliderMax,
  resolveSliderMin,
  resolveSliderStep,
} from './sliderOptions'

export * from './sliderOptions'

type UiControlInput = Parameters<typeof useUiControl>[0]

type UseSliderControlOptions = {
  jsonFormsControl: UiControlInput
  clearValue: number
  debounceWait?: number
}

export const isSliderControl: Tester = and(
  uiTypeIs('Control'),
  or(schemaTypeIs('number'), schemaTypeIs('integer')),
  (uischema) => isSliderOption(uischema),
  schemaMatches(
    (schema: JsonSchema) => Object.hasOwn(schema, 'maximum') && Object.hasOwn(schema, 'minimum'),
  ),
)

export const createSliderAdaptTarget = (clearValue: number) => {
  return (value: unknown): number => {
    if (value === null || value === undefined || value === '') {
      return clearValue
    }

    if (isNumber(value)) {
      return value
    }

    const numeric = Number(value)
    return Number.isNaN(numeric) ? clearValue : numeric
  }
}

export const useSliderControl = ({
  jsonFormsControl,
  clearValue,
  debounceWait,
}: UseSliderControlOptions) => {
  const adaptTarget = createSliderAdaptTarget(clearValue)
  const control = useUiControl(jsonFormsControl, adaptTarget, debounceWait)

  const min = computed(() => resolveSliderMin(control.control.value.schema?.minimum))
  const max = computed(() => resolveSliderMax(control.control.value.schema?.maximum))
  const step = computed(() =>
    resolveSliderStep(control.control.value.schema?.multipleOf, control.appliedOptions.value?.step),
  )
  const modelValue = computed(() => {
    const data = control.control.value.data
    return typeof data === 'number' && Number.isFinite(data) ? data : min.value
  })
  const showValue = computed(() => control.appliedOptions.value?.hideValue !== true)

  return {
    ...control,
    adaptTarget,
    min,
    max,
    step,
    modelValue,
    showValue,
  }
}
