import type { DefineComponent } from 'vue'
import { createPluginPages, type PageLoader } from '../shared/pages'

/** Each page declares its own props: the resolver only needs a component. */
const page = (load: () => Promise<{ default: unknown }>) => load as PageLoader<DefineComponent>

/** Lazy pages of the module, for `createPageResolver({ pluginPages })` of `@larustkit/vue`. */
export const pages = createPluginPages('vue', {
  'Forms/Index': page(() => import('./pages/Forms/Index.vue')),
  'Forms/Edit': page(() => import('./pages/Forms/Edit.vue')),
  'Forms/Show': page(() => import('./pages/Forms/Show.vue')),
})

export { FormBuilder } from '@ficsysfr/jsonforms_builder/builder'
export { formUrls, PLUGIN_ID } from '../shared/contract'
export type {
  FormAbilities,
  FormErrors,
  FormPayload,
  FormRecord,
  FormsEditProps,
  FormsIndexProps,
  FormsShowProps,
  FormSummary,
  ModulePageProps,
  PageName,
} from '../shared/contract'
