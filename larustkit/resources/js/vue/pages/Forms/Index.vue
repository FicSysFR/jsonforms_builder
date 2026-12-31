<template lang="pug">
  .flex.flex-col.gap-4
    inertia-head(:title="t('index.title')")

    .flex.flex-wrap.items-center.justify-between.gap-2
      h1.text-xl.font-semibold.text-highlighted(v-text="t('index.title')")
      u-button(
        v-if="can.manage"
        :to="formUrls.create()"
        :label="t('index.create')"
        icon="i-lucide-plus"
      )

    p.rounded-lg.border.border-dashed.border-default.py-10.text-center.text-sm.text-muted(
      v-if="!forms.length"
      v-text="t('index.empty')"
    )

    .overflow-x-auto.rounded-lg.border.border-default(v-else)
      table.w-full.text-left.text-sm
        thead.border-b.border-default.text-muted
          tr
            th.px-4.py-3.font-medium(scope="col" v-text="t('index.name')")
            th.px-4.py-3.font-medium(scope="col" v-text="t('index.description')")
            th.px-4.py-3.font-medium(scope="col" v-text="t('index.updatedAt')")
            th.px-4.py-3(scope="col")
              span.sr-only(v-text="t('index.actions')")
        tbody.divide-y.divide-default
          tr(v-for="form in forms" :key="form.id")
            td.px-4.py-3
              inertia-link.font-medium.text-highlighted(
                :href="formUrls.show(form.id)"
                class="hover:underline"
              ) {{ form.name }}
            td.px-4.py-3.text-muted(v-text="form.description")
            td.px-4.py-3.whitespace-nowrap.text-muted
              time(:datetime="form.updated_at" v-text="formatDate(form.updated_at)")
            td.px-4.py-3
              .flex.justify-end.gap-1
                u-button(
                  :to="formUrls.show(form.id)"
                  :aria-label="`${t('action.open')} ${form.name}`"
                  :title="t('action.open')"
                  icon="i-lucide-eye"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                )
                u-button(
                  v-if="can.manage"
                  :to="formUrls.edit(form.id)"
                  :aria-label="`${t('action.edit')} ${form.name}`"
                  :title="t('action.edit')"
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                )
                u-button(
                  v-if="can.manage"
                  :aria-label="`${t('action.delete')} ${form.name}`"
                  :title="t('action.delete')"
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  size="sm"
                  @click="askDelete(form)"
                )

    u-modal(
      v-model:open="deleteOpen"
      :title="t('delete.title')"
      :description="t('delete.description', { name: deleteTarget?.name ?? '' })"
    )
      template(#footer)
        .flex.w-full.justify-end.gap-2
          u-button(
            :label="t('action.cancel')"
            color="neutral"
            variant="ghost"
            @click="deleteOpen = false"
          )
          u-button(
            :label="t('action.delete')"
            :loading="deleting"
            color="error"
            @click="confirmDelete"
          )
</template>

<script lang="ts">
import { computed, defineComponent, onMounted, ref, type Component, type PropType } from 'vue'
import { Head, Link, router } from '@inertiajs/vue3'
import UButton from '@nuxt/ui/components/Button.vue'
import UModal from '@nuxt/ui/components/Modal.vue'
import { formUrls, type FormAbilities, type FormSummary } from '../../../shared/contract'
import { createPageText, type PageText } from '../../../shared/messages'

export default defineComponent({
  name: 'FormsIndex',
  components: { InertiaHead: Head as Component, InertiaLink: Link, UButton, UModal },
  props: {
    can: { type: Object as PropType<FormAbilities>, required: true },
    locale: { type: String, required: true },
    forms: { type: Array as PropType<FormSummary[]>, required: true },
  },
  setup(props) {
    const t: PageText = (key, values) => createPageText(props.locale)(key, values)

    // UTC until mounted, so that the server and the browser render the same text.
    const timeZone = ref<string | undefined>('UTC')
    onMounted(() => {
      timeZone.value = undefined
    })
    const dateFormat = computed(
      () =>
        new Intl.DateTimeFormat(props.locale.replaceAll('_', '-'), {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: timeZone.value,
        }),
    )
    const formatDate = (date: string) => dateFormat.value.format(new Date(date))

    const deleteTarget = ref<FormSummary | null>(null)
    const deleteOpen = ref(false)
    const deleting = ref(false)

    const askDelete = (form: FormSummary) => {
      deleteTarget.value = form
      deleteOpen.value = true
    }

    const confirmDelete = () => {
      if (!deleteTarget.value) return

      router.delete(formUrls.destroy(deleteTarget.value.id), {
        preserveScroll: true,
        onStart: () => {
          deleting.value = true
        },
        onFinish: () => {
          deleting.value = false
          deleteOpen.value = false
        },
      })
    }

    return {
      t,
      formUrls,
      formatDate,
      deleteTarget,
      deleteOpen,
      deleting,
      askDelete,
      confirmDelete,
    }
  },
})
</script>
