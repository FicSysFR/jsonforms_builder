<template lang="pug">
  .flex.flex-col.gap-4
    inertia-head(:title="title")

    //- The builder stays outside: Enter in one of its fields must not save.
    form.flex.flex-col.gap-4(novalidate @submit.prevent="save")
      .flex.flex-wrap.items-center.gap-2
        u-button(
          :to="formUrls.index()"
          :aria-label="t('action.back')"
          :title="t('action.back')"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="ghost"
        )
        h1.min-w-0.flex-1.truncate.text-xl.font-semibold.text-highlighted(v-text="title")
        u-button(
          v-if="can.manage"
          type="submit"
          :label="t('action.save')"
          :loading="draft.processing"
          icon="i-lucide-save"
        )

      u-alert(
        v-if="errors.version"
        :title="errors.version"
        role="alert"
        icon="i-lucide-triangle-alert"
        color="warning"
        variant="subtle"
      )

      .grid.gap-4(class="md:grid-cols-2")
        u-form-field(:label="t('edit.name')" name="name" :error="errors.name" required)
          u-input.w-full(v-model="draft.name" name="name")
        u-form-field(
          :label="t('edit.description')"
          name="description"
          :error="errors.description"
        )
          u-input.w-full(v-model="draft.description" name="description")

    u-alert(
      v-if="errors.definition"
      :title="errors.definition"
      role="alert"
      icon="i-lucide-circle-alert"
      color="error"
      variant="subtle"
    )

    form-builder(v-model="definition" :locale="locale")
</template>

<script lang="ts">
import { computed, defineComponent, shallowRef, type Component, type PropType } from 'vue'
import { Head, useForm } from '@inertiajs/vue3'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { FormBuilder } from '@ficsysfr/jsonforms_builder/builder'
import {
  formUrls,
  type FormAbilities,
  type FormErrors,
  type FormPayload,
  type FormRecord,
  type FormsEditProps,
} from '../../../shared/contract'
import { parseDefinition, serializeDefinition } from '../../../shared/definition'
import { createPageText, type PageText } from '../../../shared/messages'
import { useUnsavedGuard } from '../../useUnsavedGuard'

export default defineComponent({
  name: 'FormsEdit',
  components: { InertiaHead: Head as Component, FormBuilder, UAlert, UButton, UFormField, UInput },
  props: {
    can: { type: Object as PropType<FormAbilities>, required: true },
    locale: { type: String, required: true },
    form: { type: Object as PropType<FormRecord | null>, default: null },
  },
  setup(props) {
    const t: PageText = (key, values) => createPageText(props.locale)(key, values)
    const title = computed(() => t(props.form ? 'edit.title' : 'edit.createTitle'))

    const initial = parseDefinition(props.form?.definition)
    // biome-ignore lint/correctness/useHookAtTopLevel: Vue composable called from setup.
    const draft = useForm({
      name: props.form?.name ?? '',
      description: props.form?.description ?? '',
      definition: serializeDefinition(initial),
    })
    // `version` is not a field of the draft, but the server reports conflicts under that name.
    const errors = computed(() => draft.errors as FormErrors)

    const builderValue = shallowRef(initial)
    const definition = computed({
      get: () => builderValue.value,
      set: (value) => {
        builderValue.value = value
        draft.definition = serializeDefinition(value)
      },
    })

    // biome-ignore lint/correctness/useHookAtTopLevel: Vue composable called from setup.
    const withoutGuard = useUnsavedGuard(
      () => draft.isDirty,
      () => t('edit.unsaved'),
    )

    /**
     * Version the draft is based on. Not read from the props when saving: a conflict brings the
     * latest record along with the error, and sending its version would overwrite that record.
     */
    let version = props.form?.version

    const save = () => {
      if (!props.can.manage || draft.processing) return

      const saved = draft.data()
      const payload: FormPayload = {
        ...saved,
        description: saved.description || null,
        // The same instance goes from creation to edition after the first save.
        ...(props.form ? { version } : {}),
      }

      withoutGuard(() =>
        draft
          .transform(() => payload)
          .submit(
            props.form ? 'put' : 'post',
            props.form ? formUrls.update(props.form.id) : formUrls.store(),
            {
              preserveScroll: true,
              onSuccess: (page) => {
                version = (page.props as Partial<FormsEditProps>).form?.version ?? version
                // Changes typed while the request was running stay unsaved.
                draft.defaults(saved)
              },
            },
          ),
      )
    }

    return { t, title, formUrls, draft, errors, definition, save }
  },
})
</script>
