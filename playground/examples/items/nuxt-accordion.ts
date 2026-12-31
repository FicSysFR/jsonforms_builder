import { registerExamples } from '../register'

export const data = {
  company: 'FicSys',
  siret: '12345678900012',
  contactName: 'Camille Martin',
  contactEmail: 'camille@example.com',
  newsletter: true,
  theme: 'system',
}

export const schema = {
  type: 'object',
  properties: {
    company: { type: 'string', title: 'Raison sociale' },
    siret: { type: 'string', title: 'SIRET', pattern: '^\\d{14}$' },
    contactName: { type: 'string', title: 'Nom du contact' },
    contactEmail: { type: 'string', title: 'E-mail', format: 'email' },
    newsletter: { type: 'boolean', title: 'Recevoir la newsletter' },
    theme: { type: 'string', title: 'Thème', enum: ['light', 'dark', 'system'] },
  },
  required: ['company', 'contactEmail'],
}

export const uischema = {
  type: 'Categorization',
  options: {
    variant: 'accordion',
    multiple: true,
    defaultOpen: ['company', 'contact'],
  },
  elements: [
    {
      type: 'Category',
      label: 'Entreprise',
      options: { queryId: 'company', icon: 'i-lucide-building-2' },
      elements: [
        {
          type: 'HorizontalLayout',
          elements: [
            { type: 'Control', scope: '#/properties/company' },
            { type: 'Control', scope: '#/properties/siret' },
          ],
        },
      ],
    },
    {
      type: 'Category',
      label: 'Contact',
      options: { queryId: 'contact', icon: 'i-lucide-user' },
      elements: [
        { type: 'Control', scope: '#/properties/contactName' },
        { type: 'Control', scope: '#/properties/contactEmail' },
      ],
    },
    {
      type: 'Category',
      label: 'Préférences',
      options: { queryId: 'preferences', icon: 'i-lucide-settings' },
      elements: [
        { type: 'Control', scope: '#/properties/newsletter', options: { toggle: true } },
        { type: 'Control', scope: '#/properties/theme', options: { format: 'radio' } },
      ],
    },
  ],
}

registerExamples([
  {
    name: 'nuxt-accordion',
    label: 'Nuxt UI — Accordion',
    data,
    schema,
    uischema,
  },
])
