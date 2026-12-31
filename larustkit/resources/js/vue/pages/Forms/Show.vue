<template lang="pug">
  .flex.flex-col.gap-4
    inertia-head(:title="form.name")

    .flex.flex-wrap.items-center.gap-2
      u-button(
        :to="formUrls.index()"
        :aria-label="t('action.back')"
        :title="t('action.back')"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
      )
      h1.min-w-0.flex-1.truncate.text-xl.font-semibold.text-highlighted(v-text="form.name")
      u-button(
        v-if="can.manage"
        :to="formUrls.edit(form.id)"
        :label="t('action.edit')"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
      )

    p.text-sm.text-muted(v-if="form.description" v-text="form.description")

    .grid.items-start.gap-4(class="lg:grid-cols-[1fr_20rem]")
      u-card
        json-forms(
          v-if="mounted"
          :data="data"
          :schema="definition.schema"
          :uischema="definition.uischema"
          :renderers="renderers"
          :i18n="i18n"
          @change="data = $event.data"
        )
      u-card
        h2.mb-2.text-sm.font-medium.text-muted(v-text="t('show.data')")
        pre.overflow-x-auto.text-xs(v-text="JSON.stringify(data, null, 2)")
</template>

<script lang="ts">
import {
  computed,
  defineComponent,
  markRaw,
  onMounted,
  ref,
  type Component,
  type PropType,
} from 'vue'
import { Head } from '@inertiajs/vue3'
import { JsonForms } from '@jsonforms/vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCard from '@nuxt/ui/components/Card.vue'
import { allRenderers } from '@ficsysfr/jsonforms_builder/advanced'
import { createJsonFormsTranslator } from '@ficsysfr/jsonforms_builder/core'
import { formUrls, type FormAbilities, type FormRecord } from '../../../shared/contract'
import { parseDefinition } from '../../../shared/definition'
import { createPageText, type PageText } from '../../../shared/messages'

export default defineComponent({
  name: 'FormsShow',
  components: { InertiaHead: Head as Component, JsonForms, UButton, UCard },
  props: {
    can: { type: Object as PropType<FormAbilities>, required: true },
    locale: { type: String, required: true },
    form: { type: Object as PropType<FormRecord>, required: true },
  },
  setup(props) {
    const t: PageText = (key, values) => createPageText(props.locale)(key, values)

    const definition = computed(() => parseDefinition(props.form.definition))
    const data = ref<unknown>({})

    // JSON Forms gives its controls their ids when mounting: they cannot render on the server.
    const mounted = ref(false)
    onMounted(() => {
      mounted.value = true
    })

    const i18n = computed(() => ({
      locale: props.locale,
      translate: createJsonFormsTranslator({ locale: props.locale }),
    }))

    return { t, formUrls, definition, data, mounted, i18n, renderers: markRaw(allRenderers) }
  },
})
</script>
