/** Shared props read by the layouts. `larustkit.user` is the demo role. */
export interface HostProps {
  larustkit?: { user: { id: string } | null }
  locale?: string
  [key: string]: unknown
}

export const HOME = '/'

const LABELS = {
  fr: { editor: 'Éditeur', reader: 'Lecteur', role: 'Rôle de démonstration' },
  en: { editor: 'Editor', reader: 'Reader', role: 'Demo role' },
}

export const demoLabels = (locale = 'en') => LABELS[locale.startsWith('fr') ? 'fr' : 'en']

export const ROLES = ['editor', 'reader'] as const

export const roleUrl = (role: (typeof ROLES)[number]) => `/demo/${role}`
