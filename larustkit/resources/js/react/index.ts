import type { ComponentType } from 'react'
import { createPluginPages } from '../shared/pages'

/** Pages for `createPageResolver({ pluginPages })`, loaded on demand. */
// Each page has its own props, checked by its component.
// biome-ignore lint/suspicious/noExplicitAny: heterogeneous record
export const pages = createPluginPages<ComponentType<any>, 'tsx'>('tsx', {
  'Forms/Index': () => import('./pages/Forms/Index'),
  'Forms/Edit': () => import('./pages/Forms/Edit'),
  'Forms/Show': () => import('./pages/Forms/Show'),
})

export { FormBuilder, type FormBuilderProps } from './builder/FormBuilder'
export { reactRenderers } from './renderers'
export { formUrls, PLUGIN_ID } from '../shared/contract'
export type {
  FormErrors,
  FormPayload,
  FormRecord,
  FormsEditProps,
  FormsIndexProps,
  FormsShowProps,
  FormSummary,
} from '../shared/contract'
export { parseDefinition, serializeDefinition } from '../shared/definition'
export type { FormDefinition } from '../../../../src/builder/definition'
