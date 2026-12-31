import type { Translator } from '@jsonforms/core'
import { useJsonForms } from '@jsonforms/react'
import { createContext, useContext, useMemo } from 'react'
import { createUiText, normalizeUiLocale, type UiText } from '../../../../../src/builder/neutral'

/** Translator given by a component rendered outside `<JsonForms>` (`<FormBuilder>`). */
export const UiTranslatorContext = createContext<Translator | undefined>(undefined)

/** Interface texts: the builder's translator, else the one of the enclosing `<JsonForms>`. */
export const useUiText = (): UiText => {
  const provided = useContext(UiTranslatorContext)
  const inherited = useJsonForms().i18n?.translate
  const translate = provided ?? inherited

  return useMemo(() => createUiText(translate), [translate])
}

/** Texts of this package that the shared catalog does not have. */
const EXTRA_TEXTS = {
  fr: {
    unsupportedElement: 'Élément non pris en charge : {{type}}',
    unsupportedMarkdown:
      'L’édition enrichie du Markdown n’est pas disponible ici : modifiez le texte source.',
    unsupportedContent:
      'Ce contenu utilise des éléments que cet éditeur ne gère pas : il est affiché sans pouvoir être modifié.',
    pickColor: 'Choisir une couleur',
    removeTag: 'Retirer {{label}}',
    periodStart: 'Choisissez le début puis la fin de la période.',
  },
  en: {
    unsupportedElement: 'Unsupported element: {{type}}',
    unsupportedMarkdown: 'Rich editing of Markdown is not available here: edit the source text.',
    unsupportedContent:
      'This content uses elements this editor does not handle: it is shown but cannot be edited.',
    pickColor: 'Pick a color',
    removeTag: 'Remove {{label}}',
    periodStart: 'Pick the start of the period, then its end.',
  },
} as const

export const extraText = (
  t: UiText,
  key: keyof (typeof EXTRA_TEXTS)['fr'],
  values: Record<string, string> = {},
): string =>
  EXTRA_TEXTS[normalizeUiLocale(t('jsonformsBuilder.locale'))][key].replace(
    /\{\{(\w+)\}\}/g,
    (match, name: string) => values[name] ?? match,
  )
