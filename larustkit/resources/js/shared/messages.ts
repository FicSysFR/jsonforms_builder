import { normalizeUiLocale } from '../../../../src/i18n/ui/messages'

/** Texts of the module's pages. The builder and its renderers have their own catalog. */
export const PAGE_MESSAGES = {
  fr: {
    'index.title': 'Formulaires',
    'index.create': 'Nouveau formulaire',
    'index.empty': 'Aucun formulaire.',
    'index.name': 'Nom',
    'index.description': 'Description',
    'index.updatedAt': 'Modifié le',
    'index.actions': 'Actions',
    'action.open': 'Ouvrir',
    'action.edit': 'Modifier',
    'action.delete': 'Supprimer',
    'action.cancel': 'Annuler',
    'action.save': 'Enregistrer',
    'action.back': 'Retour aux formulaires',
    'edit.createTitle': 'Nouveau formulaire',
    'edit.title': 'Modifier le formulaire',
    'edit.name': 'Nom',
    'edit.description': 'Description',
    'edit.unsaved': 'Quitter sans enregistrer les modifications ?',
    'show.data': 'Données saisies',
    'delete.title': 'Supprimer ce formulaire ?',
    'delete.description':
      'Le formulaire « {{name}} » sera supprimé. Cette action est irréversible.',
  },
  en: {
    'index.title': 'Forms',
    'index.create': 'New form',
    'index.empty': 'No form yet.',
    'index.name': 'Name',
    'index.description': 'Description',
    'index.updatedAt': 'Updated',
    'index.actions': 'Actions',
    'action.open': 'Open',
    'action.edit': 'Edit',
    'action.delete': 'Delete',
    'action.cancel': 'Cancel',
    'action.save': 'Save',
    'action.back': 'Back to forms',
    'edit.createTitle': 'New form',
    'edit.title': 'Edit form',
    'edit.name': 'Name',
    'edit.description': 'Description',
    'edit.unsaved': 'Leave without saving your changes?',
    'show.data': 'Entered data',
    'delete.title': 'Delete this form?',
    'delete.description': 'The form “{{name}}” will be deleted. This cannot be undone.',
  },
} as const

export type PageMessageKey = keyof (typeof PAGE_MESSAGES)['fr']
export type PageText = (key: PageMessageKey, values?: Record<string, string>) => string

/** Text resolver of the pages: French for a French locale, English otherwise. */
export const createPageText =
  (locale: string): PageText =>
  (key, values) =>
    PAGE_MESSAGES[normalizeUiLocale(locale)][key].replace(
      /\{\{(\w+)\}\}/g,
      (match, name: string) => values?.[name] ?? match,
    )
