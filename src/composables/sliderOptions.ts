import type { UISchemaElement } from '@jsonforms/core'

/* Slider rules without Vue, shared by the scalar and the range sliders. */

/**
 * Truthy `options.slider`: `true` activates the renderer; an object also activates
 * and is spread onto `USlider` via `uiProps('slider')`.
 *
 * Unlike stock JSON Forms `isRangeControl`, we do not require `schema.default`
 * (data can supply the initial value) and we accept object pass-through.
 */
export const isSliderOption = (uischema: UISchemaElement): boolean => {
  const slider = uischema.options?.slider
  return slider === true || (typeof slider === 'object' && slider !== null)
}

export const resolveSliderMin = (schemaMinimum: number | undefined): number => {
  return schemaMinimum ?? 0
}

export const resolveSliderMax = (schemaMaximum: number | undefined): number => {
  return schemaMaximum ?? 100
}

export const resolveSliderStep = (multipleOf: number | undefined, optionStep?: unknown): number => {
  if (typeof optionStep === 'number' && Number.isFinite(optionStep) && optionStep > 0) {
    return optionStep
  }
  return multipleOf ?? 1
}
