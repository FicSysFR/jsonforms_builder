<template lang="pug">
  .categorization(:class="styles.categorization.root")
    //- Defaults first: `options.accordion` pass-through can override them.
    u-accordion(
      :default-value="defaultValue"
      :unmount-on-hide="false"
      v-bind="uiProps('accordion')"
      :items="accordionItems"
      :type="multiple ? 'multiple' : 'single'"
    )
      template(#body="{ item }")
        div(:class="styles.categorization.panel")
          dispatch-renderer(
            :schema="layout.schema"
            :uischema="item.uischema"
            :path="layout.path"
            :enabled="layout.enabled"
            :readonly="layout.readonly"
            :renderers="layout.renderers"
            :cells="layout.cells"
          )
</template>

<script lang="ts">
import { type JsonFormsRendererRegistryEntry, type Layout, rankWith } from '@jsonforms/core'
import {
  DispatchRenderer,
  rendererProps,
  useJsonFormsCategorization,
  type RendererProps,
} from '@jsonforms/vue'
import { computed, defineComponent } from 'vue'
import UAccordion from '@nuxt/ui/components/Accordion.vue'
import { useUiLayout } from '../utils'
import { isAccordionCategorization, resolveAccordionDefaultValue } from '../composables'
import { get } from '../utils/lang'

/**
 * CategorizationAccordionRenderer
 *
 * Renders `Categorization` marked `options.variant: "accordion"` as a `UAccordion`: one
 * collapsible panel per category, stacked. Unlike tabs, several sections can stay open
 * side by side (`options.multiple: true`), which suits long settings pages read top to
 * bottom; `options.defaultOpen` picks the panels open at first render.
 *
 * Closed panels stay mounted (`unmountOnHide: false`) so their fields keep their local UI
 * state (open menus, text being typed) when a panel is folded.
 */
const layoutRenderer = defineComponent({
  name: 'categorization-accordion-renderer',
  components: {
    DispatchRenderer,
    UAccordion,
  },
  props: {
    ...rendererProps<Layout>(),
  },
  setup(props: RendererProps<Layout>) {
    const renderedProps = useUiLayout(useJsonFormsCategorization(props))

    const multiple = computed(() => renderedProps.appliedOptions.value?.multiple === true)

    /** Visible categories, shaped for `UAccordion` while keeping each uischema. */
    const accordionItems = computed(() =>
      renderedProps.categories
        .map((category, index) => ({ category: category.value, index }))
        .filter(({ category }) => category?.visible !== false)
        .map(({ category, index }) => ({
          value: String(get(category, 'uischema.options.queryId', `${index}`)),
          label: category?.label ?? '',
          icon: get(category, 'uischema.options.icon', undefined) as string | undefined,
          uischema: category?.uischema,
        })),
    )

    /*
     * Read once: `defaultValue` is uncontrolled, so a later rule hiding the first category
     * does not fold the panel the user is reading.
     */
    const defaultValue = resolveAccordionDefaultValue(
      renderedProps.appliedOptions.value?.defaultOpen,
      accordionItems.value.map((item) => item.value),
      multiple.value,
    )

    return {
      ...renderedProps,
      multiple,
      accordionItems,
      defaultValue,
    }
  },
})

export default layoutRenderer

export const entry: JsonFormsRendererRegistryEntry = {
  renderer: layoutRenderer,
  // Above the tabs / stepper categorization (2).
  tester: rankWith(3, isAccordionCategorization),
}
</script>
