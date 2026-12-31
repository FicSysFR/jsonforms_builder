import type { JsonFormsSubStates, Translator } from '@jsonforms/core'
import { type InjectionKey, inject } from 'vue'
import { createUiText, type UiText } from './messages'

export * from './messages'

/** Translator provided by a component that renders outside `<json-forms>` (`<FormBuilder>`). */
export const UiTranslatorKey: InjectionKey<Translator | undefined> = Symbol.for(
  'jsonforms-vue-nuxtui:UiTranslator',
)

/**
 * Interface texts inside a component: the translator of the enclosing `<json-forms>` (its
 * `i18n.translate`), or one provided through `UiTranslatorKey`. Call the result in render or
 * computed code so that a locale change re-renders.
 */
export const useUiText = (): UiText => {
  const jsonforms = inject<JsonFormsSubStates | undefined>('jsonforms', undefined)
  const provided = inject(UiTranslatorKey, undefined)
  return (key, values) => createUiText(provided ?? jsonforms?.i18n?.translate)(key, values)
}
