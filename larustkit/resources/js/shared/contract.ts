/**
 * Contract between the Rust plugin (`src/`) and its React and Vue pages. Both sides are checked
 * against this file: page names by `tests/pages.rs`, props by the page suites.
 */

/** Larustkit plugin id. Stored by hosts: never rename it. */
export const PLUGIN_ID = 'jsonforms-builder'

/** Prefix of the plugin's `web` routes. */
export const BASE_PATH = `/plugins/${PLUGIN_ID}`

/** Inertia component names, without the `jsonforms-builder::` prefix the server adds. */
export const PAGE_NAMES = ['Forms/Index', 'Forms/Edit', 'Forms/Show'] as const
export type PageName = (typeof PAGE_NAMES)[number]

/** What the current user may do. The server checks each route again. */
export interface FormAbilities {
  manage: boolean
}

/** Props of every page. */
export interface ModulePageProps {
  can: FormAbilities
  /** Application locale (`fr`, `en`, `en-GB`…). */
  locale: string
}

export interface FormSummary {
  id: string
  name: string
  description: string | null
  /** ISO 8601, UTC. */
  updated_at: string
}

export interface FormRecord extends FormSummary {
  /**
   * `{"schema": …, "uischema": …}` as JSON **text**, both ways: Laravel Rust trims strings and
   * turns empty ones into `null` in JSON bodies, which would alter a nested definition.
   */
  definition: string
  /** Incremented by each update; sent back to detect concurrent edits. */
  version: number
}

export interface FormsIndexProps extends ModulePageProps {
  forms: FormSummary[]
}

export interface FormsEditProps extends ModulePageProps {
  /** `null` on the creation page. */
  form: FormRecord | null
}

export interface FormsShowProps extends ModulePageProps {
  form: FormRecord
}

/** Body of `POST /forms` (without `version`) and `PUT /forms/{id}`. */
export interface FormPayload {
  name: string
  description: string | null
  definition: string
  version?: number
}

/** Inertia validation errors. `version`: the form changed since it was opened. */
export type FormErrors = Partial<Record<'name' | 'description' | 'definition' | 'version', string>>

/** URLs of the plugin's routes. */
export const formUrls = {
  index: () => `${BASE_PATH}/forms`,
  create: () => `${BASE_PATH}/forms/create`,
  store: () => `${BASE_PATH}/forms`,
  show: (id: string) => `${BASE_PATH}/forms/${encodeURIComponent(id)}`,
  edit: (id: string) => `${BASE_PATH}/forms/${encodeURIComponent(id)}/edit`,
  update: (id: string) => `${BASE_PATH}/forms/${encodeURIComponent(id)}`,
  destroy: (id: string) => `${BASE_PATH}/forms/${encodeURIComponent(id)}`,
} as const
