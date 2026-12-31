import {
  and,
  categorizationHasCategory,
  isCategorization,
  optionIs,
  type Tester,
} from '@jsonforms/core'

/** A `Categorization` with categories, marked `options.variant: "accordion"`. */
export const isAccordionCategorization: Tester = and(
  isCategorization,
  categorizationHasCategory,
  optionIs('variant', 'accordion'),
)

/**
 * Which panels an accordion categorization opens on first render
 * (`options.defaultOpen`):
 * - `"first"` (default) — the first visible category;
 * - `"all"` — every category, only meaningful with `options.multiple`;
 * - `"none"` — everything collapsed;
 * - an array of category `queryId`s (or indexes as strings).
 *
 * Returns the `UAccordion` default value: a string (or `undefined`) in single mode, a list
 * in multiple mode.
 */
export const resolveAccordionDefaultValue = (
  option: unknown,
  values: readonly string[],
  multiple: boolean,
): string | string[] | undefined => {
  let open: string[]

  if (option === 'none') {
    open = []
  } else if (option === 'all') {
    open = multiple ? [...values] : values.slice(0, 1)
  } else if (Array.isArray(option)) {
    const wanted = option.map(String)
    open = values.filter((value) => wanted.includes(value))
    if (!multiple) {
      open = open.slice(0, 1)
    }
  } else {
    open = values.slice(0, 1)
  }

  return multiple ? open : open[0]
}
